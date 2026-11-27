import copy
import unittest
from compare_speech import compare


def report(wer=.1):
    return dict(normalization='lowercase-whitespace', cases=60, errors=0, p95Ms=1000,
                results=[dict(sampleId=str(i)) for i in range(60)],
                byLanguage={lang: dict(cases=30, errors=0, corpusWer=wer, corpusCer=wer / 2) for lang in ('en', 'ms')})


class PromotionTests(unittest.TestCase):
    def test_improvement_passes(self):
        self.assertTrue(compare(report(.15), report())['passed'])

    def test_english_regression_is_not_hidden_by_malay_gain(self):
        candidate = report(.08)
        candidate['byLanguage']['en']['corpusWer'] = .16
        self.assertFalse(compare(report(.15), candidate)['passed'])

    def test_changed_sample_fails(self):
        candidate = report()
        candidate['results'][0]['sampleId'] = 'changed'
        self.assertFalse(compare(report(.15), candidate)['passed'])

    def test_missing_duplicate_nan_error_and_latency_fail(self):
        for edit in ('missing', 'duplicate', 'nan', 'error', 'latency'):
            candidate = copy.deepcopy(report())
            if edit == 'missing': candidate['results'][0].pop('sampleId')
            if edit == 'duplicate': candidate['results'][0]['sampleId'] = '1'
            if edit == 'nan': candidate['byLanguage']['ms']['corpusWer'] = float('nan')
            if edit == 'error': candidate['errors'] = 1
            if edit == 'latency': candidate['p95Ms'] = 1500
            with self.subTest(edit=edit):
                self.assertFalse(compare(report(.15), candidate)['passed'])

    def test_equal_or_still_inaccurate_candidate_fails(self):
        self.assertFalse(compare(report(), report())['passed'])
        self.assertFalse(compare(report(.5), report(.4))['passed'])


if __name__ == '__main__': unittest.main()
