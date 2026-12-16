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
    if name not in default+['rail-tour','letter','ramps','bearings-fleet','habits','spontaneous','shift-event','term','invites','daylife','frontier','ten','terminals','city-days','footfall','leisure','equipment-day','equipment','commute','outings','attendance','follow','life-perf','illicit','law-phone','combat','eye','armory','lesson','everyday','meals','release','occlusion','platform','thumb','assist','witnesses','passing','trades','ride','controls','competition','bearings','orbit','condition','scale','permits','dealer','paints','incidents','network','tram','catalog','avenues','endurance','service-cycle']:
        raise ValueError(name)
    with tempfile.TemporaryDirectory() as folder:
        with socket.socket() as s:
            s.bind(('127.0.0.1',0))
            port=s.getsockname()[1]
        url=f'http://127.0.0.1:{port}'
        env=dict(os.environ,PORT=str(port),CITY_URL=url,TRIAL_DB=folder+'/trial.sqlite')
        if name in ('fleet','paints','incidents'):env['TRIAL_DEPOSIT']='500000'
        server_cmd=['node']
        if name=='term' and env.get('TERM_SKIP_DAYS')=='1':
            offset=Path(folder)/'days'
            offset.write_text('0')
            env['TERM_OFFSET']=str(offset)
            fixture=Path(folder)/'advance-days.mjs'
            fixture.write_text("import {readFileSync} from 'node:fs'; const now=Date.now; Date.now=()=>now()+1728000*Number(readFileSync(process.env.TERM_OFFSET,'utf8')); ")
            server_cmd+=['--import',str(fixture)]
        if name in ('permits','assist') or name=='incidents' and env.get('INCIDENT_OUTCOME')=='legacy':
            # Preload only into this disposable local preview. Keep the driver
            # and production code free of deterministic gameplay rolls.
            fixture=Path(folder)/'legacy.mjs'
            fixture.write_text("import {webcrypto} from 'node:crypto';\n"
                               "Object.defineProperty(webcrypto,'getRandomValues',{value:a=>a.fill(0)});")
            server_cmd.append('--import='+fixture.as_uri())
        server=subprocess.Popen(server_cmd+['tools/city2d-release-fixture.mjs' if name=='release' else 'development/society/preview.mjs'],cwd=root,env=env)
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
