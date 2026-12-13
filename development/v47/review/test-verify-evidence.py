import json
import tempfile
import unittest
from pathlib import Path
from importlib.machinery import SourceFileLoader
g=SourceFileLoader("verify",str(Path(__file__).with_name("verify-evidence.py"))).load_module()
class Gate(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        self.data={"variant":"a"*64,"worker":"b"*64,"cases":{"N01":{
            "status":"pass","reviewer":"reviewer A","author":"author A","authorVerified":True,"mode":"isolated-workerd-d1",
            "assertions":[{"name":"state committed","passed":True},{"name":"snapshot replay","passed":True}]}}}
    def emit(self,name="proof.json"):
        f=self.root/name
        f.write_text(json.dumps(self.data))
        return {"file":name,"sha256":g.digest(f)}
    def verify(self,claim=None,variant="a"*64,worker="b"*64,key="N01"):
        return g.verified_proof(self.root,claim or self.emit(),variant,worker,key)
    def test_good(self): self.assertTrue(self.verify())
    def test_wrong_candidate(self): self.assertFalse(self.verify(variant="9"*64))
    def test_wrong_worker(self): self.assertFalse(self.verify(worker="9"*64))
    def test_wrong_workflow(self): self.assertFalse(self.verify(key="N02"))
    def test_reviewer_self(self):
        self.data["cases"]["N01"]["reviewer"]=" Author A "
        self.assertFalse(self.verify())
    def test_unknown_author(self):
        self.data["cases"]["N01"]["authorVerified"]=False
        self.assertFalse(self.verify())
    def test_incomplete(self):
        self.data["cases"]["N01"]["assertions"][1]["passed"]=False
        self.assertFalse(self.verify())
    def test_substitution(self):
        claim=self.emit()
        (self.root/"proof.json").write_text("{}")
        self.assertFalse(self.verify(claim))
    def test_aggregate_count_cannot_stand_for_case(self):
        self.data["cases"]={}
        self.assertFalse(self.verify())
    def test_symlink_escape(self):
        with tempfile.TemporaryDirectory() as other:
            t=Path(other)/"fake.json"
            t.write_text(json.dumps(self.data))
            (self.root/"link.json").symlink_to(t)
            self.assertFalse(self.verify({"file":"link.json","sha256":g.digest(t)}))
if __name__=="__main__": unittest.main(verbosity=2)
