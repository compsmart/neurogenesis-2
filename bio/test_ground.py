import torch
from cortex import Cortex
from world import explore
from ground import pair, lesson, interpret, meaning, test_commands, teach_alias
import unittest

class Grounding(unittest.TestCase):
    def test_no_language_without_pairing(self):
        net=Cortex(160000)
        e,w,_=explore(net,108,1,280)
        self.assertEqual(test_commands(net,e,w)['ordered'],0)
        pair(net,lesson())
        score=test_commands(net,e,w)
        self.assertEqual(score['ordered'],54)
        self.assertEqual(score['reverse'],54)
        self.assertEqual(score['synonym'],0)
        self.assertTrue(teach_alias(net,'pier','harbour'))
        self.assertEqual(test_commands(net,e,w)['synonym'],1)

    def test_reversing_perceptual_teacher_changes_interpretation(self):
        net=Cortex(160000)
        pair(net,lesson())
        cmd='visit mill then garden'
        self.assertEqual(interpret(cmd,meaning(net,cmd.split())),('goals',[2,3]))
        pair(net,[('mill',3),('garden',2)])
        self.assertEqual(interpret(cmd,meaning(net,cmd.split())),('goals',[3,2]))
        self.assertIsNone(interpret('visit wibble',{}))

if __name__=='__main__':
    torch.set_num_threads(2)
    unittest.main()
