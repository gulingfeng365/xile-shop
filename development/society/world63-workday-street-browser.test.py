"""Run both actual city clients and the game painter with synthetic packets only."""
from pathlib import Path
from shutil import which
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

site = Path(__file__).resolve().parents[2] / 'site'


def serve(route):
    path = urlparse(route.request.url).path
    if path == '/':
        route.fulfill(content_type='text/html', body='<html data-nation="63"><canvas></canvas></html>')
        return
    source = (site / path.lstrip('/')).resolve()
    if source.parent == site and source.suffix in ('.js', '.mjs') and source.is_file():
        route.fulfill(content_type='text/javascript', body=source.read_bytes())
    else:
        route.abort()


script = """async filename=>{
 const {createFormalLocalSceneOverlay}=await import('/'+filename);
 const {figure}=await import('/city2d-art.js');
 const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
 const user={active:true,actorScope:'viewer',cid:'player',generation:1,readScope:'viewer',worldVersion:7,
  worldMs:8000,x:0,y:0,topology:'map'};
 const scope={worldVersion:7,worldMs:8000,epochId:'fixture',epochAt:1,sceneRevision:2,topologyRevision:3};
 const packet={ok:true,available:true,source:'formal-npc-visual-viewport-v1',formalPresence:false,writes:0,
  actualAttendanceAdded:0,addedPopulation:0,viewerScope:'viewer',viewerCid:'player',viewerGeneration:1,
  scope,viewport:{x:0,y:0},modelPlans:[],workdayWalk:{x:130,y:100,dir:1,ttl:2500}};
 let stamp=0,calls=0;
 const overlay=createFormalLocalSceneOverlay({now:()=>stamp,fetcher:async()=>{
  calls++;return Response.json(packet);
 }});
 async function tick(t){
  stamp=t;overlay.update(user);
  for(let i=0;i<40&&overlay.status().pending;i++)await new Promise(resolve=>setTimeout(resolve,5));
  const actors=overlay.update(user);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  for(const q of actors){
   if(q.interactable||q.formalPresence||q.solid||q.registeredCid)throw Error('identity or authority leaked');
   figure(ctx,q.x,q.y,q.color,q.step,false,q.dir,q);
  }
  const drawn=ctx.getImageData(0,0,canvas.width,canvas.height).data.some(n=>n!==0);
  return [actors.length,drawn];
 }
 const before=await tick(0);
 delete packet.workdayWalk;
 const inside=await tick(1300);
 overlay.clear();
 packet.workdayStreetSource='verified-materialized-street-v1';
 const walker=(x,ttl=2500)=>({x,y:100,dir:-1,ttl});
 packet.workdayWalks=[walker(60,300),walker(80),walker(180),walker(1700),{...walker(230),cid:'private'}];
 const many=await tick(1500);
 const poses=overlay.update(user);
 if(poses.some(q=>q.intent!=='walk'||q.activity!=='街面步行'||q.ordinal!=null||q.registeredCid||
  JSON.stringify(q).includes('private')))throw Error('unverified identity or destination');
 const expired=await tick(1800);
 delete packet.workdayWalks;
 const entered=await tick(2800);
 overlay.clear();
 packet.workdayWalks=[walker(120)];
 packet.workdayStreetSource='invalid';
 const forged=await tick(2900);
 overlay.clear();
 packet.workdayStreetSource='verified-materialized-street-v1';
 const valid=await tick(3000);
 const switched=overlay.update({...user,generation:2}).length;
 const hidden=overlay.update({...user,active:false}).length;
 overlay.clear();
 return {before,inside,calls,many,expired,entered,forged,valid,switched,hidden};
}"""


with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=which('chromium'), headless=True)
    for width, height in [(390, 844), (1280, 800)]:
        page = browser.new_page(viewport={'width': width, 'height': height})
        page.route('**/*', serve)
        page.goto('https://workday.invalid/')
        for client in ['overlay', '1132-single-layer']:
            result = page.evaluate(script, 'city2d-formal-local-scene-' + client + '.js')
            assert result['before'] == [1, True] and result['inside'] == [0, False], result
            assert result['many'] == [2, True] and result['expired'] == [1, True], result
            assert result['entered'] == result['forged'] == [0, False], result
            assert result['valid'] == [1, True] and result['switched'] == result['hidden'] == 0, result
            print(width, client, result)
        page.close()
    browser.close()
