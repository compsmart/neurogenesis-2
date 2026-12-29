import unittest
import torch
from cortex import Cortex
from education import Reader, TEXT, tutoring

class Education(unittest.TestCase):
    def test_read_reverse_and_cycle(self):
        net=Cortex(1000000)
        r=Reader(net)
        keys,bad=r.read(TEXT+'\nIs a glorp teal?')
        self.assertEqual(len(bad),1)
        self.assertEqual(r.explain('poodle'),['poodle','dog','mammal','animal'])
        net.sleep(keys)
        r.read('A poodle is a fox. A fox is a poodle.')
        self.assertEqual(r.explain('poodle'),['poodle','fox'])
        self.assertEqual(r.explain('animal'),['animal'])

    def test_active_vs_coverage(self):
        scores=tutoring(Cortex(1000000),51)
        self.assertEqual(scores['active']['corrected'],24)
        self.assertEqual(scores['active']['after'],scores['coverage']['after'])
        self.assertGreater(scores['active']['after'],scores['random']['after'])

if __name__=='__main__':
    torch.set_num_threads(2)
    unittest.main()
