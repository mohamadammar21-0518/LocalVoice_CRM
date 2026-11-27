"""Fail-closed promotion check for paired local speech evaluations; never deploys."""
import argparse
import json
import math
from pathlib import Path


def compare(baseline, candidate, min_cases=30, max_wer=.2, latency_ratio=1.2):
    failures = []
    def finite(value):
        return isinstance(value, (float, int)) and not isinstance(value, bool) and math.isfinite(value) and value >= 0
    if not baseline.get('normalization') or baseline.get('normalization') != candidate.get('normalization'):
        failures.append('Normalization must match')
    identities = []
    for name, report in [('baseline', baseline), ('candidate', candidate)]:
        rows = report.get('results', [])
        ids = [row.get('sampleId') for row in rows]
        identities.append(sorted(ids) if all(isinstance(i, str) for i in ids) else [])
        if not rows or not all(ids) or len(set(ids)) != len(ids):
            failures.append(f'{name}: missing or duplicate sample identities; rerun evaluation')
        if report.get('errors') != 0 or any('error' in row for row in rows):
            failures.append(f'{name}: incomplete inference')
        if report.get('cases') != len(rows):
            failures.append(f'{name}: case count mismatch')
    if identities[0] != identities[1]:
        failures.append('Reports must use exactly the same audio and reference labels')
    improved = False
    for language in ('en', 'ms'):
        old = baseline.get('byLanguage', {}).get(language, {})
        new = candidate.get('byLanguage', {}).get(language, {})
        for name, metrics in [('baseline', old), ('candidate', new)]:
            if metrics.get('cases', 0) < min_cases or metrics.get('errors') != 0:
                failures.append(f'{language}: {name} needs {min_cases} successful samples')
        for metric in ('corpusWer', 'corpusCer'):
            a, b = old.get(metric), new.get(metric)
            if not finite(a) or not finite(b):
                failures.append(f'{language}: {metric} is unmeasured')
            elif b > a:
                failures.append(f'{language}: {metric} regressed')
            elif b < a and metric == 'corpusWer':
                improved = True
        if not finite(new.get('corpusWer')) or new['corpusWer'] > max_wer:
            failures.append(f'{language}: candidate WER exceeds {max_wer}')
    if not improved:
        failures.append('No language improved in WER')
    a, b = baseline.get('p95Ms'), candidate.get('p95Ms')
    if not finite(a) or not finite(b) or a == 0 or b > a * latency_ratio:
        failures.append('Candidate p95 is unmeasured or exceeds the allowed ratio')
    return {'passed': not failures, 'failures': failures,
            'scope': 'Paired speech gate only; microphone, entity and CRM safety acceptance are separate',
            'policy': {'minCasesPerLanguage': min_cases, 'maxWer': max_wer, 'maxP95Ratio': latency_ratio}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('baseline')
    parser.add_argument('candidate')
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    report = compare(json.loads(Path(args.baseline).read_text()), json.loads(Path(args.candidate).read_text()))
    target = Path(args.output)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))
    raise SystemExit(0 if report['passed'] else 1)


if __name__ == '__main__':
    main()
