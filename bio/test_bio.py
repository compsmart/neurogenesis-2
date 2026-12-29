import unittest
import torch
from cortex import Cortex, strategy

class Plasticity(unittest.TestCase):
    def test_timing_and_feedback(self):
        net=Cortex(16000)
        net.present([1,2],[3,4],reward=[1,0])
        self.assertEqual(net.read([1,2]),[3,-1])
        net.present([1],[3],delay=-1)
        self.assertEqual(net.read([1]),[-1])
        net.present([1],[3],delay=60)
        self.assertEqual(net.read([1]),[-1])
        self.assertFalse(net.weight.requires_grad)
        self.assertGreater(net.stats()['pruned'],0)

    def test_replay_and_damage(self):
        net=Cortex(16000)
        net.present([10],[8])
        self.assertEqual(net.read([10],fast=False),[-1])
        net.sleep([10])
        self.assertEqual(net.read([10],fast=False),[8])
        clone=Cortex(16000)
        clone.restore(net.snapshot())
        self.assertEqual(clone.read([10]),[8])
        clone.silent=True
        self.assertEqual(clone.read([10]),[-1])

    def test_adaptation_and_conflict(self):
        net=Cortex(16000)
        net.present([123,123],[7,9])
        self.assertEqual(net.read([123]),[9])
        a=net.adapt.sum()
        net.present([123],[6])
        self.assertGreater(net.adapt.sum(),a)
        self.assertEqual(net.read([123]),[6])

    def test_strategy(self):
        r=strategy(Cortex(1000000),123)
        self.assertEqual((r['cold'],r['noReward'],r['reversed']),(0,0,0))
        self.assertEqual(r['learned'],r['total'])
        self.assertEqual(r['retrained'],r['total'])

if __name__=='__main__':
    torch.set_num_threads(2)
    unittest.main()
