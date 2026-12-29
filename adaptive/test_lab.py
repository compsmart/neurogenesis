"""Run with python -m unittest -v in this directory."""
import unittest
import torch
import experiment as lab


class Mechanisms(unittest.TestCase):
    def setUp(self):
        self.x, self.y, self.q, self.m = lab.worlds(24, 4, 514)
        self.bank, self.cues, self.targets, self.curve = lab.acquire(self.x,self.y,4)

    def test_ring_and_long_gap(self):
        for lag in (1, 4, 40, 128, 511):
            self.assertTrue(torch.equal(self.bank.read(self.cues,lag),self.targets))
        self.assertTrue((self.bank.read(self.cues,128,False)==-1).all())

    def test_frozen_probe_and_unknown(self):
        old = {k:v.clone() for k,v in vars(self.bank).items() if torch.is_tensor(v)}
        self.assertTrue((self.bank.read(self.cues+10)==-1).all())
        for k,v in old.items():
            self.assertTrue(torch.equal(v, getattr(self.bank,k)))

    def test_eligibility_and_no_answer_key(self):
        mem = lab.Memory(2,2,4)
        pulse = torch.zeros(2,dtype=torch.long)
        a, trace = mem.choose(pulse,pulse)
        self.assertEqual(int(mem.w.count_nonzero()),0)
        mem.reinforce(trace,torch.tensor([1.,-1.]))
        self.assertEqual(int(mem.w.count_nonzero()),2)
        b,_ = mem.choose(pulse,pulse)
        self.assertEqual(a[0],b[0])
        self.assertNotEqual(a[1],b[1])

    def test_growth(self):
        mem = lab.Memory(24,2,4,limit=6)
        mem.train(self.cues,self.targets,4)
        self.assertEqual(mem.slots,6)
        self.assertTrue((mem.evicted==0).all())
        self.assertTrue(torch.equal(mem.read(self.cues),self.targets))
        mem.train(self.cues+7,self.targets,4)
        self.assertTrue((mem.evicted==6).all())
        self.assertTrue((mem.read(self.cues)==-1).all())
        self.assertTrue(torch.equal(mem.read(self.cues+7),self.targets))

    def test_reversal(self):
        shifted = (self.targets+1)%4
        curve = self.bank.train(self.cues,shifted,4)
        self.assertEqual(float(curve[0]),0.)
        self.assertTrue(torch.equal(self.bank.read(self.cues),shifted))

    def test_hidden_answer_invariance(self):
        # A conflicting world has identical observations and a different private target.
        x,y,q,m = lab.worlds(24,4,514,'exception')
        self.assertTrue(torch.equal(x,self.x) and torch.equal(y,self.y) and torch.equal(q,self.q))
        self.assertTrue((m.gather(1,q[:,None]) != self.m.gather(1,q[:,None])).all())
        self.assertTrue((x!=q[:,None]).all())

    def test_permutation_equivariance(self):
        link = lab.graph(self.x,self.y,4)
        p = torch.tensor([2,0,3,1])
        for net in [lab.Local(), lab.Local(False), 'solver', 'lookup']:
            a = lab.dist(net,link,self.q)
            b = lab.dist(net,link[:,:,p],self.q)
            torch.testing.assert_close(a[:,p], b)

    def test_replay_needs_synapses(self):
        self.assertTrue(torch.equal(lab.replay(self.bank.read(self.cues),4),
                                    lab.graph(self.x,self.y,4)))
        self.bank.w.zero_()
        self.assertEqual(int(lab.replay(self.bank.read(self.cues),4).count_nonzero()),0)

    def test_finite_surrogate_gradient(self):
        model=lab.Local()
        model(lab.graph(self.x,self.y,4),self.q).sum().backward()
        for p in model.parameters():
            self.assertTrue(torch.isfinite(p.grad).all() and p.grad.abs().sum()>0)


if __name__ == '__main__':
    unittest.main()
