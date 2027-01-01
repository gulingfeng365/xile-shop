"""Verify the archived patches using a temporary index. Run from a full Git checkout."""
import os,subprocess,tempfile,json,hashlib
from pathlib import Path
here=Path(__file__).resolve().parent
def git(*args):
 return subprocess.check_output(['git',*args],env=env).decode().strip()
with tempfile.TemporaryDirectory() as temp:
 env=dict(os.environ,GIT_INDEX_FILE=temp+'/index')
 for name,row in json.loads((here/'manifest.json').read_text()).items():
  patch=here/(name+'.patch')
  assert hashlib.sha256(patch.read_bytes()).hexdigest()==row['sha256']
  git('read-tree',row['base'])
  git('apply','--cached','--whitespace=nowarn',str(patch))
  assert git('write-tree')==row['tree'],name
  git('apply','--cached','--reverse','--whitespace=nowarn',str(patch))
  assert git('write-tree')==git('rev-parse',row['base']+'^{tree}')
  print(name,'OK')
