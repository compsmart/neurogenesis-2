import unittest
import torch
from cortex import Cortex
from world import Explorer, Island, assess, search, explore, GOAL

class Worlds(unittest.TestCase):
    def test_no_peeking(self):
        n=Cortex(160000)
        a=Explorer(n,0,1)
        world=Island(602)
        self.assertIsNone(search(a.recall(),0,lambda s:s==GOAL))
        a.live(world,60)
        n.silent=True
        self.assertEqual(assess(a,world)['unknown'],8)

    def test_execution(self):
        a,w,s=explore(Cortex(160000),911,0,320)
        self.assertEqual(s['curious']['success'],8)
        self.assertEqual(s['silenced']['success'],0)
        self.assertGreater(s['relearned']['surprises'],0)
        self.assertGreaterEqual(s['relearned']['success'],s['changed']['success'])

if __name__=='__main__':
    torch.set_num_threads(2)
    unittest.main()
