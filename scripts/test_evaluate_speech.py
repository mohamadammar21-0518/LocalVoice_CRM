import json
from pathlib import Path
import tempfile
import unittest
import io
from contextlib import redirect_stdout
from unittest.mock import patch
from evaluate_speech import summarize, load_manifest, main, count_entities


class SpeechEvaluationTests(unittest.TestCase):
    def test_audio_integrity_and_duplicates_are_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root/'clip.wav').write_bytes(b'fixture')
            manifest = root/'test.jsonl'
            row = dict(audio='clip.wav', text='hello', language='en', consent=True)
            manifest.write_text(json.dumps({**row, 'sha256': 'incorrect'}))
            with self.assertRaisesRegex(ValueError, 'SHA-256'): load_manifest(manifest)
            manifest.write_text('\n'.join([json.dumps(row)] * 2))
            with self.assertRaisesRegex(ValueError, 'Duplicate'): load_manifest(manifest)

    def test_identity_changes_when_reference_changes(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root/'clip.wav').write_bytes(b'fixture')
            manifest = root/'test.jsonl'
            row = dict(audio='clip.wav', text='hello', language='en', consent=True)
            manifest.write_text(json.dumps(row))
            first = load_manifest(manifest)[0]['sampleId']
            manifest.write_text(json.dumps({**row, 'text': 'different'}))
            self.assertNotEqual(first, load_manifest(manifest)[0]['sampleId'])

    def test_entities_require_whole_words(self):
        self.assertEqual(count_entities('Joanna works at Acme, Inc.', ['Ann', 'Acme Inc'], True), 1)
    def test_failure_is_in_success_denominator(self):
        good = dict(wer=0, wordErrors=0, referenceWords=2, characterErrors=0,
                    referenceCharacters=5, entityHits=0, entityTotal=0)
        report = summarize([good, {'error': 'TimeoutError'}])
        self.assertEqual(report['errors'], 1)
        self.assertEqual(report['successRate'], .5)
        self.assertIsNone(report['entityAccuracy'])

    def test_no_measurements_are_not_perfect_scores(self):
        for rows in ([], [{'error': 'TimeoutError'}]):
            report = summarize(rows)
            self.assertIsNone(report['corpusWer'])
            self.assertIsNone(report['corpusCer'])
            self.assertIsNone(report['entityAccuracy'])

    def test_preflight_rejects_empty_and_missing_audio(self):
        with tempfile.TemporaryDirectory() as folder:
            manifest = Path(folder) / 'test.jsonl'
            manifest.write_text('')
            with self.assertRaises(ValueError): load_manifest(manifest)
            manifest.write_text(json.dumps(dict(audio='missing.wav', text='hello', language='en', consent=True)))
            with self.assertRaises(ValueError): load_manifest(manifest)

    def test_public_data_requires_explicit_mode(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root/'clip.wav').write_bytes(b'fixture')
            manifest = root/'test.jsonl'
            manifest.write_text(json.dumps(dict(audio='clip.wav', text='hello', language='en',
                source='google/fleurs', license='CC-BY-4.0', revision='abc', split='test')))
            with self.assertRaises(ValueError): load_manifest(manifest)
            self.assertEqual(len(load_manifest(manifest, True)), 1)

    def test_failed_request_preserves_cohort_and_fails_gate(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root/'clip.wav').write_bytes(b'fixture')
            manifest, output = root/'test.jsonl', root/'report.json'
            manifest.write_text(json.dumps(dict(audio='clip.wav', text='hello world', language='ms', consent=True, accent='test', noise='quiet')))
            with patch('sys.argv', ['evaluate', str(manifest), '--token', 'fixture', '--output', str(output)]), patch('urllib.request.urlopen', side_effect=TimeoutError), redirect_stdout(io.StringIO()):
                with self.assertRaises(SystemExit) as error: main()
            self.assertEqual(error.exception.code, 1)
            report = json.loads(output.read_text())
            self.assertEqual(report['byCohort']['ms/test/quiet']['successRate'], 0)
            self.assertEqual(report['byLanguage']['ms']['errors'], 1)
            self.assertIsNone(report['corpusWer'])

    def test_accuracy_gate_fails_even_when_http_succeeds(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root/'clip.wav').write_bytes(b'fixture')
            manifest, output = root/'test.jsonl', root/'report.json'
            manifest.write_text(json.dumps(dict(audio='clip.wav', text='hello world', language='en', consent=True)))
            with patch('sys.argv', ['evaluate', str(manifest), '--token', 'fixture', '--max-wer', '.2', '--output', str(output)]), patch('urllib.request.urlopen', return_value=io.BytesIO(b'{"text":"wrong words"}')), redirect_stdout(io.StringIO()):
                with self.assertRaises(SystemExit): main()
            self.assertTrue(json.loads(output.read_text())['gateFailures'])


if __name__ == '__main__': unittest.main()
