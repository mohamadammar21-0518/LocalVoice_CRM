"""Compare English or Malay ASR configurations with one reproducible manifest.

Manifest JSONL fields: audio (path), text (reference), language, entities (optional list).
The target must expose the LocalVoice /transcribe multipart endpoint.
"""
import argparse
import json
import os
import pathlib
import statistics
import time
import urllib.request
import uuid
import unicodedata


def normalize_text(value, punctuation=False):
    value = value.lower()
    if punctuation:
        value = "".join(" " if unicodedata.category(c).startswith("P") else c for c in value)
    return " ".join(value.split())


def count_entities(hypothesis, entities, punctuation=False):
    words = normalize_text(hypothesis, punctuation).split()
    hits = 0
    for entity in entities:
        parts = normalize_text(entity, punctuation).split()
        hits += bool(parts) and any(words[i:i+len(parts)] == parts for i in range(len(words)-len(parts)+1))
    return hits


def distance(left, right):
    row = list(range(len(right) + 1))
    for i, a in enumerate(left, 1):
        diagonal, row[0] = row[0], i
        for j, b in enumerate(right, 1):
            previous = row[j]
            row[j] = min(row[j] + 1, row[j - 1] + 1, diagonal + (a != b))
            diagonal = previous
    return row[-1]


def multipart(audio, filename, language):
    boundary = "----localvoice" + uuid.uuid4().hex
    body = bytearray()
    for name, value in [("language", language)]:
        body.extend(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n{value}\r\n".encode())
    body.extend(f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\nContent-Type: audio/wav\r\n\r\n".encode())
    body.extend(audio); body.extend(f"\r\n--{boundary}--\r\n".encode())
    return bytes(body), boundary


def percentile(values, fraction):
    if not values: return None
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, max(0, int(len(ordered) * fraction + 0.999) - 1))]


def summarize(cases):
    measured = [c for c in cases if "wer" in c]
    def ratio(numerator, denominator):
        total = sum(c.get(denominator, 0) for c in measured)
        return sum(c.get(numerator, 0) for c in measured) / total if total else None
    return {"cases": len(cases), "errors": len(cases) - len(measured),
            "corpusWer": ratio("wordErrors", "referenceWords"),
            "corpusCer": ratio("characterErrors", "referenceCharacters"),
            "entityAccuracy": ratio("entityHits", "entityTotal"),
            "successRate": sum(c["wer"] <= .2 and c["entityHits"] == c["entityTotal"] for c in measured) / len(cases) if cases else None}


def load_manifest(filename, public_fleurs=False):
    import hashlib
    manifest = pathlib.Path(filename).resolve()
    cases = [json.loads(line) for line in manifest.read_text(encoding="utf-8").splitlines() if line.strip()]
    if not cases: raise ValueError("Manifest must not be empty")
    seen = set()
    for case in cases:
        public = public_fleurs and case.get("source") == "google/fleurs" and case.get("license") == "CC-BY-4.0" and case.get("revision") and case.get("split") == "test"
        if case.get("consent") is not True and not public: raise ValueError("Recording requires consent or attributed public FLEURS test data")
        if case.get("language") not in ("en", "ms"): raise ValueError("Language must be en or ms")
        if not isinstance(case.get("text"), str) or not any(c.isalnum() for c in case["text"]): raise ValueError("Reference text must contain words")
        entities = case.get("entities", [])
        if not isinstance(entities, list) or any(not isinstance(e, str) or not e.strip() for e in entities): raise ValueError("Entities must be nonempty strings")
        for field in ("accent", "noise"):
            if not isinstance(case.get(field, "unspecified"), str): raise ValueError(f"{field} must be a string")
        path = pathlib.Path(case["audio"])
        if not path.is_absolute(): path = manifest.parent / path
        if not path.is_file() or not 0 < path.stat().st_size <= 16 * 1024 * 1024: raise ValueError("Audio must be an existing file of 1 byte to 16 MB")
        case["audio"] = str(path)
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if case.get("sha256") and case["sha256"] != digest:
            raise ValueError("Audio does not match the manifest SHA-256")
        if digest in seen:
            raise ValueError("Duplicate audio would bias the evaluation")
        seen.add(digest)
        identity = {key: case.get(key) for key in ("text", "language", "entities", "accent", "noise")}
        identity["audioSha256"] = digest
        case["sampleId"] = hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()
    return cases


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("manifest")
    parser.add_argument("--url", default="http://127.0.0.1:8001/transcribe")
    parser.add_argument("--token", default=os.getenv("VOICE_SERVICE_TOKEN"), help="Prefer VOICE_SERVICE_TOKEN in the environment")
    parser.add_argument("--output", default="evaluation/speech-bakeoff.json")
    parser.add_argument("--public-fleurs", action="store_true", help="Evaluate attributed CC-BY-4.0 FLEURS data instead of private consented recordings")
    parser.add_argument("--normalize-punctuation", action="store_true", help="Use the Colab benchmark punctuation normalization")
    parser.add_argument("--max-wer", type=float, help="Optional maximum corpus WER, enforced separately for each language")
    parser.add_argument("--max-p95-ms", type=float, help="Optional maximum request p95 latency")
    args = parser.parse_args()
    if not args.token: parser.error("Set VOICE_SERVICE_TOKEN in the environment")
    for value in (args.max_wer, args.max_p95_ms):
        if value is not None and (not __import__('math').isfinite(value) or value < 0): parser.error("Quality thresholds must be finite nonnegative numbers")
    try: manifest = load_manifest(args.manifest, args.public_fleurs)
    except (ValueError, KeyError, OSError, TypeError) as error: parser.error(str(error))
    cases, latencies, errors, entity_hits, entity_total = [], [], 0, 0, 0
    for case in manifest:
        path = pathlib.Path(case["audio"])
        body, boundary = multipart(path.read_bytes(), path.name, case.get("language", "ms"))
        request = urllib.request.Request(args.url, body, {"Content-Type": f"multipart/form-data; boundary={boundary}", "X-Service-Token": args.token})
        started = time.perf_counter()
        try:
            with urllib.request.urlopen(request, timeout=180) as response: result = json.load(response)
            elapsed = round((time.perf_counter() - started) * 1000); latencies.append(elapsed)
            reference_text = normalize_text(case["text"], args.normalize_punctuation)
            hypothesis_text = normalize_text(result.get("text", ""), args.normalize_punctuation)
            reference, hypothesis = reference_text.split(), hypothesis_text.split()
            wer = distance(reference, hypothesis) / max(1, len(reference))
            character_errors = distance(reference_text, hypothesis_text)
            entities = [value.lower() for value in case.get("entities", [])]
            hits = count_entities(hypothesis_text, entities, args.normalize_punctuation); entity_hits += hits; entity_total += len(entities)
            cases.append({"audio": str(path), "language": case["language"], "accent": case.get("accent", "unspecified"), "noise": case.get("noise", "unspecified"), "wordErrors": distance(reference, hypothesis), "referenceWords": len(reference), "characterErrors": character_errors, "referenceCharacters": len(reference_text), "wer": round(wer, 4), "cer": round(character_errors / max(1, len(reference_text)), 4), "entityHits": hits, "entityTotal": len(entities), "latencyMs": elapsed, "hypothesis": result.get("text", "")})
        except Exception as error:
            errors += 1; cases.append({"audio": str(path), "language": case["language"], "accent": case.get("accent", "unspecified"), "noise": case.get("noise", "unspecified"), "error": type(error).__name__})
    report = {"normalization": "lowercase-whitespace-punctuation" if args.normalize_punctuation else "lowercase-whitespace", "cases": len(cases), "errors": errors, "meanWer": round(statistics.mean([item["wer"] for item in cases if "wer" in item]), 4) if len(cases) > errors else None,
              "entityAccuracy": round(entity_hits / entity_total, 4) if entity_total else None, "p50Ms": percentile(latencies, .5), "p95Ms": percentile(latencies, .95), "results": cases}
    for measured, original in zip(cases, manifest):
        measured["sampleId"] = original["sampleId"]
    output = pathlib.Path(args.output); output.parent.mkdir(parents=True, exist_ok=True)
    report.update(summarize(cases))
    report["byLanguage"] = {lang: summarize([c for c in cases if c["language"] == lang]) for lang in sorted({c["language"] for c in cases})}
    report["byCohort"] = {"/".join(key): summarize([c for c in cases if (c["language"], c["accent"], c["noise"]) == key]) for key in sorted({(c["language"], c["accent"], c["noise"]) for c in cases})}
    report["gateFailures"] = []
    if args.max_wer is not None:
        for lang, metrics in report["byLanguage"].items():
            if metrics["corpusWer"] is None or metrics["corpusWer"] > args.max_wer: report["gateFailures"].append(f"{lang} WER exceeds threshold or is unmeasured")
    if args.max_p95_ms is not None and (report["p95Ms"] is None or report["p95Ms"] > args.max_p95_ms): report["gateFailures"].append("p95 exceeds threshold or is unmeasured")
    output.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps({key: value for key, value in report.items() if key != "results"}))
    if errors or report["gateFailures"]: raise SystemExit(1)


if __name__ == "__main__": main()
