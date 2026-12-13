"""Fictitious local fixtures. Never copy these test rows to history."""
import unittest, tempfile, json, copy
from pathlib import Path
from report import aggregate,publish

def fixture(n=1):
    return dict(schema='ewu-1.1',id='synthetic-round-'+str(n),start='2026-12-13T15:00:00Z',
     end='2026-12-13T16:00:00Z',baseline='0'*40,current=str(n)*40,commits=[str(n)*40],
     agents=[dict(id='alice',name='Engineer',status='done',seconds=151)],
     metrics=dict(seconds=3600,effective_ewu=6,base_ewu=8,churn=10,commits=1,features=1),
     tasks=[dict(id='feature',authors=['alice','bob'],score=75,accepted=True,kind='feature',
        module='city',base=8,ewu=6,outcome='one-delivery')],
     quality={'performance':dict(before=15,after=16,unit='ms',name='frame',lower_better=True)})

class Reports(unittest.TestCase):
    def test_boundary(self):
        r=fixture()
        a=aggregate([r,r])
        self.assertEqual(a['all']['rounds'],1)
        self.assertEqual(list(a['day']),['2026-12-14'])
        self.assertEqual(list(a['week']),['2026-12-14'])
        self.assertEqual(list(a['month']),['2026-12'])
        self.assertEqual(a['agent']['bob']['effective_ewu'],3)
        self.assertIsNone(a['agent']['bob']['seconds'])
        self.assertEqual(a['module']['city']['effective_ewu'],6)
        self.assertEqual(a['round'][0]['quality']['performance']['after'],16)

    def test_overlap(self):
        r,s=fixture(),fixture(2)
        s['commits']=r['commits'];s['current']=r['current']
        s['tasks'][0]['outcome']='ONE-delivery'
        a=aggregate([s,r])
        self.assertEqual(a['all']['metrics']['commits'],1)
        self.assertIsNone(a['all']['metrics']['churn'])
        self.assertIsNone(a['all']['metrics']['ewu_per_hour'])
        self.assertEqual(a['all']['metrics']['effective_ewu'],6)
        self.assertEqual(a['all']['metrics']['base_ewu'],8)
        self.assertEqual(a['all']['metrics']['features'],1)

    def test_cross_period(self):
        r,s=fixture(),fixture(2)
        s.update(start='2026-12-31T15:00:00Z',end='2026-12-31T16:00:00Z')
        a=aggregate([s,r])
        self.assertEqual(a['month']['2027-01']['metrics']['effective_ewu'],0)
        self.assertEqual(a['all']['metrics']['ewu_per_hour'],3)
        self.assertEqual(a['all']['metrics']['churn'],20)

    def test_invalid(self):
        for k,v in [('private_key','test'),('raw_email','x'),('id','</script>'),('id','test@example.invalid'),('end','2026-01-10')]:
            r=fixture();r[k]=v
            with self.assertRaises(ValueError):aggregate([r])
        r=fixture();r['tasks'][0]['score']=99
        with self.assertRaises(ValueError):aggregate([r])
        s=fixture();s['agents'][0]['seconds']=90
        with self.assertRaises(ValueError):aggregate([fixture(),s])

    def test_history(self):
        sample=dict(baseline='0'*40,current='1'*40,published={'confirmed':True},
          finishedAt='2025-12-31T17:10:00Z',roundId='synthetic-legacy',commits=1,
          files=[dict(status='added',additions=3,deletions=0)])
        a=aggregate([sample,fixture(2)])
        self.assertIsNone(a['all']['metrics']['effective_ewu'])
        self.assertEqual(a['all']['observed_ewu'],6)
        self.assertEqual(a['month']['2026-01']['metrics']['added'],3)

    def test_local(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            a=aggregate([fixture()])
            publish(a,root)
            self.assertEqual((root/'aggregate.json').stat().st_mode & 0o777,0o600)
            self.assertEqual(json.loads((root/'aggregate.json').read_text()),a)
            self.assertNotIn('@@DATA@@',(root/'index.html').read_text())
            with self.assertRaises(ValueError):publish(a,root/'public')
            (root/'.git').mkdir()
            (root/'.git'/'HEAD').write_text('ref: refs/heads/main\n')
            with self.assertRaises(ValueError):publish(a,root/'other')
if __name__=='__main__':unittest.main()
