"""Local-only acceptance tests. Git writes are restricted to a disposable fixture."""
import datetime as dt
import pathlib, subprocess, tempfile, unittest
import ewu as e
class Meter(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp=tempfile.TemporaryDirectory(dir='/tmp')
        cls.addClassCleanup(cls.temp.cleanup)
        root=pathlib.Path(cls.temp.name);cls.repo=root/'src';cls.repo.mkdir()
        cls.ev=root/'evidence';cls.ev.mkdir()
        def g(*argv):
            return subprocess.check_output(['git','-C',str(cls.repo),'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','-c','core.hooksPath=/dev/null',*argv],text=True).strip()
        def write(name,s):
            path=cls.repo/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(s if isinstance(s,bytes) else s.encode())
        def commit(name):
            g('add','-A');g('commit','-qm',name);return g('rev-parse','HEAD')
        g('init','--quiet','-b','main');write('old.py','pass\n');write('a.py','a=0\n');write('b.js','let z=1;\n')
        write('unicode 文件.css','body { color: red; }\n');write('keep.js','return 42;\n')
        cls.base=commit('start');write('a.py','a=1\n');write('discard.py','def scratch(): return 0\n')
        cls.mid=commit('intermediate');write('a.py','a=2\n');(cls.repo/'discard.py').unlink();(cls.repo/'old.py').unlink()
        write('unicode 文件.css','body{color:red;}\n');write('b.js','let z=2;\n')
        write('copied.js','return 42;\n');write('dist/auto.js','out();\n');write('experiments/grow.js','no();\n')
        write('asset.glb',b'glTF\0test');write('package-lock.json','{}');cls.current=commit('current')
        write('untracked.py','not measured\n')
    def setUp(self):
        self.end=e.now();self.start=self.end-dt.timedelta(seconds=3600)
        self.spec=dict(id='fixture-only',tasks=[dict(id=k,module=k,kind=k,outcome='fixture-'+k,authors=['worker'],scope=['*'],expected=k+' result',criteria=k+' tested') for k in ('feature','bug','refactor','model')])
        self.plan=e.start(self.spec,self.base,self.start.isoformat())
        self.record=dict(current=self.current,audits=[],end=self.end.isoformat())
    def receipt(self,name,body):
        raw=e.dump(body)
        (self.ev/name).write_bytes(raw)
        return dict(file=name,sha256=e.sha(raw))
    def packet(self,name,**kwargs):
        raw=dict(plan_sha256=self.plan['plan_sha256'],current=self.current,proofs=[self.receipt('proof-'+name,dict(test=name))]);raw.update(kwargs)
        return self.receipt(name,raw)
    def audit(self,key,path,**kwargs):
        x=dict(id=key,reviewer='independent',score=80,paths=[path],basis='fixture QA only',accepted=True)
        x.update(kwargs)
        self.record['audits'].append(self.packet('audit-'+key,**x))
    def run_report(self):
        return e.report(self.repo,self.plan,self.record,self.ev)
    def test_exact_git(self):
        out=self.run_report();m=out['metrics'];self.assertEqual(out['commits'],[self.mid,self.current])
        self.assertEqual(m['churn']-m['retained'],4);self.assertEqual(m['effective_ewu'],0)
        self.assertEqual(m['effective_lines'],0);self.assertIsNone(m['agent_tasks']);self.assertIsNone(m['tests_total'])
        files={f['path']:f for f in out['files']}
        self.assertNotIn('discard.py',files);self.assertNotIn('untracked.py',files)
        for path in ('unicode 文件.css','dist/auto.js','copied.js','experiments/grow.js','package-lock.json'):
            self.assertTrue(files[path]['excluded'])
    def test_weighted(self):
        self.audit('feature','a.py');self.audit('bug','b.js',score=70,regression_passed=True)
        self.audit('refactor','old.py',score=90);self.audit('model','asset.glb',score=85,visual_passed=True)
        self.record['observations']=self.packet('obs',tests=[dict(id='test-1',new=True,passed=True)],
            assets=[dict(id='asset',type='models',change='new',path='asset.glb',visual_passed=True)],
            deployments=[dict(id='p',environment='fixture',status='success')],renders=['view1'],
            agents=[dict(id='worker',name='Test',seconds=3600,status='done'),dict(id='b',name='Test2',seconds=0,status='blocked')],
            capacity=[dict(start=self.start.isoformat(),end=self.end.isoformat(),slots=3,runnable=['worker','b'],busy=['worker'])],
            quality=dict(performance=dict(name='duration',unit='ms',lower_better=True,before=36,after=31)))
        out=self.run_report();m=out['metrics']
        self.assertEqual(m['base_ewu'],30);self.assertEqual(m['effective_ewu'],25.55)
        self.assertEqual(m['ewu_per_hour'],25.55);self.assertEqual(m['effective_lines'],5)
        self.assertEqual(m['parallel_utilization'],.5);self.assertEqual(m['performance_per_hour'],5)
        self.assertEqual(m['models_new'],1);self.assertEqual(m['deploy_success_rate'],1)
    def test_ineligible(self):
        self.audit('feature','a.py',reviewer='Worker');self.audit('bug','b.js')
        self.audit('refactor','old.py',accepted=False);self.audit('model','asset.glb')
        self.assertEqual(self.run_report()['metrics']['effective_ewu'],0)
    def test_dup(self):
        self.audit('feature','a.py');self.audit('refactor','a.py')
        self.assertEqual(self.run_report()['metrics']['effective_ewu'],6.4)
    def test_stale(self):
        self.audit('feature','a.py',current=self.mid)
        with self.assertRaises(ValueError):self.run_report()
    def test_receipt_integrity(self):
        self.audit('feature','a.py');(self.ev/'proof-audit-feature').write_text('mutated')
        with self.assertRaises(ValueError):self.run_report()
    def test_escape(self):
        self.record['observations']=dict(file='../bad',sha256='0'*64)
        with self.assertRaises(ValueError):self.run_report()
    def test_tampering(self):
        self.plan['tasks'][0]['kind']='architecture'
        with self.assertRaises(ValueError):self.run_report()
    def test_duplicate_outcome(self):
        self.spec['tasks'][1]['outcome']=self.spec['tasks'][0]['outcome']
        with self.assertRaises(ValueError):e.start(self.spec,self.base,self.start.isoformat())
    def test_illegal_score(self):
        self.audit('feature','a.py',score=101)
        with self.assertRaises(ValueError):self.run_report()
    def test_short_or_inverted(self):
        with self.assertRaises(ValueError):e.Git(self.repo).compare(self.base[:8],self.current)
        with self.assertRaises(ValueError):e.Git(self.repo).compare(self.current,self.base)
    def test_abstain(self):
        self.audit('feature','copied.js');self.audit('refactor','dist/auto.js')
        out=self.run_report();self.assertEqual(out['metrics']['effective_files'],0)
    def test_double_test(self):
        entry=dict(id='same',new=True,passed=True);self.record['observations']=self.packet('obs',tests=[entry,entry])
        with self.assertRaises(ValueError):self.run_report()
    def test_capacity_gap(self):
        self.record['observations']=self.packet('obs',agents=[],capacity=[])
        with self.assertRaises(ValueError):self.run_report()
if __name__=='__main__':unittest.main(verbosity=2)
