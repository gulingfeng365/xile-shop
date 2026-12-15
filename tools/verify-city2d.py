"""Run each Chromium scenario against an isolated temporary local world."""
from pathlib import Path
import os
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request

root=Path(__file__).resolve().parents[1]
default=['seams','zoom','rail','towers','vehicles','roam','transit','market','community','pocket','fleet','society','duty']
fail=[]
for name in sys.argv[1:] or default:
    if name not in default+['network','tram','endurance','service-cycle']:
        raise ValueError(name)
    with tempfile.TemporaryDirectory() as folder:
        with socket.socket() as s:
            s.bind(('127.0.0.1',0))
            port=s.getsockname()[1]
        url=f'http://127.0.0.1:{port}'
        env=dict(os.environ,PORT=str(port),CITY_URL=url,TRIAL_DB=folder+'/trial.sqlite')
        server=subprocess.Popen(['node','development/society/preview.mjs'],cwd=root,env=env)
        start=time.monotonic()
        try:
            while time.monotonic()-start<20:
                if server.poll() is not None:raise RuntimeError('Preview exited')
                try:
                    with urllib.request.urlopen(url+'/life',timeout=2) as r:
                        if r.status==200:break
                except OSError:
                    time.sleep(.15)
            print('Start',name,flush=True)
            cmd=[sys.executable,'tools/test-city2d-'+name+'.py']
            if name=='society':cmd.append('--full-shift')
            code=subprocess.run(cmd,cwd=root,env=env).returncode
            if code:fail.append(name)
            print('Failed' if code else 'Passed',name,round(time.monotonic()-start,1),'s',flush=True)
        finally:
            server.terminate()
            server.wait()
if fail:sys.exit('Failed '+', '.join(fail))
