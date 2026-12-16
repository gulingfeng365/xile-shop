"""Render both directions of the live rail renderer in Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import base64
import os

class Assets(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args, directory=str(Path(__file__).resolve().parents[1]/'site'),**kwargs)

out=Path(os.getenv('LIFE_DIR','/tmp/r75'))
out.mkdir(exist_ok=True,parents=True)
with ThreadingHTTPServer(('127.0.0.1',0),Assets) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page()
    page.goto(f'http://127.0.0.1:{server.server_port}/city2d-terminal.js')
    count,image=page.evaluate("""async ()=>{
      const {followTrain}=await import('/city2d-terminal.js');
      const {transitVehicle}=await import('/city2d-vehicles.js');
      const {railAxes,railProfile}=await import('/city2d-hubs.js');
      const {runningPoint}=await import('/city2d-alignment.js');
      const alignment=railAxes.find(r=>r.name==='G102');
      const at=3.5*24000,origin=alignment.at(at);
      const profile=railProfile(alignment,[],at-1700,at+1700);
      const canvas=document.createElement('canvas'),grid=document.createElement('canvas');
      canvas.width=900;canvas.height=400;grid.width=1600;grid.height=1440;
      const frames=new Set();
      for(let n=0;n<32;n++){
        const reverse=n>=16;
        const c=canvas.getContext('2d'),a=(n%16)*Math.PI/8;
        c.resetTransform();c.fillStyle='#b8cc81';c.fillRect(0,0,900,400);
        c.translate(450,345);c.scale(.72,.4464);c.rotate(a);c.orbit=a||2*Math.PI;
        // Hold the actual right of way still. Reversing the entire scene
        // would be equivalent to rotating the camera through eight steps.
        c.translate(-origin.x,-origin.y);
        const direction=reverse?-1:1,p=runningPoint(alignment,at,direction);
        followTrain(c,{...profile,alignment,at,direction,x:p.x,y:p.y,
          axis:p.axis+(reverse?Math.PI:0),distance:at*direction,color:'#287574'},transitVehicle);
        frames.add(canvas.toDataURL());
        grid.getContext('2d').drawImage(canvas,n%4*400,Math.floor(n/4)*180,398,178)
      }
      return [frames.size,grid.toDataURL().split(',')[1]]
    }""")
    assert count==32,count
    (out/'train-angles.png').write_bytes(base64.b64decode(image))
    print('16 camera positions x two travel directions, 32 distinct frames')
    browser.close()
    server.shutdown()
