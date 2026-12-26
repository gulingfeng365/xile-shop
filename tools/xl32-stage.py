"""Generate an isolated integration candidate and a reviewable patch. Never edits the checkout."""
from pathlib import Path
import difflib,shutil,tempfile
root=Path(__file__).resolve().parents[1]
stage=Path(tempfile.mkdtemp(prefix='xl32-'))
for folder in ['site','database','development','tools','tests']:
    shutil.copytree(root/folder,stage/folder)
patch=[]
def edit(file, changes):
    path=stage/file
    old=new=path.read_text()
    for anchor,replacement in changes:
        if new.count(anchor)!=1: raise ValueError(anchor)
        new=new.replace(anchor,replacement)
    path.write_text(new)
    patch.extend(difflib.unified_diff(old.splitlines(True),new.splitlines(True),'a/'+file,'b/'+file))
edit('development/society/model.mjs',[
 ("import {railAction,metro2Action}", "import {cabAction} from './xl32-cab.mjs';\nimport {railAction,metro2Action}"),
 (" case 'metro2':", """ case 'xl32Cab':[delta,message]=cabAction(s,p,a,check,spot,authorityClock);break;
 case 'metro2':"""),
 (" check(!p.tram||!['start'", """ check(p.cabJourney?.state!=='riding'||!(a.type==='flight'||a.type==='takeLine'||(['metro2','railLife'].includes(a.type)&&a.op==='board')),'请先结束叫车行程');
 check(!p.tram||!['start'""")])
edit('development/society/world63-owner-entry.mjs',[('WORLD63_DUAL_PHASE:env.WORLD63_DUAL_PHASE,','WORLD63_DUAL_PHASE:env.WORLD63_DUAL_PHASE,XL32_CAB:env.XL32_CAB,')])
edit('development/society/worker.mjs',[
 ("const projected=view(s,user,focus);","const projected=view(s,user,focus);if(env.XL32_CAB==='isolated-v1')projected.xl32CabAvailable=true;"),
 (" if(command?.type==='farmTrial'", """ if(command?.type==='xl32Cab'&&env.XL32_CAB!=='isolated-v1')throw new RuleError('试点未开放');
 if(command?.type==='farmTrial'"""),
 ("['metro2','traffic','association'", "['xl32Cab','metro2','traffic','association'")])
edit('tools/build-city2d-worker.py',[
 ("for name in ('open-world.html',","for name in ('city2d-cab-host.js','city2d-cab-panel.js','city2d-cab-route.js','city2d-population-lifecycle-pilot.js','city2d-occupation-market-pilot.js','open-world.html',")])
edit('site/city2d.js',[
 ("import {tramCab,peerTram}", "import {installCab} from './city2d-cab-host.js';\nimport {tramCab,peerTram}"),
 ("function invalidateTravel(){travelEpoch++}", """function invalidateTravel(){travelEpoch++}
if(world63OwnerPlay)installCab({travel:$('travel'),snapshot:()=>society?.tradeSnapshot(),
 send:a=>society.tramPost(a),now:()=>society?.trafficTime(),feet:()=>canPlanAtFeet()?[x,y]:null,
 canLand:p=>canPlanAtFeet()&&walkable(p.x,p.y,0)&&!occupiedLanding(roadBodies,p.x,p.y),
 land:p=>{x=p.x;y=p.y;stop();rememberStreetView(true)}});""")])
(stage/'xl32.patch').write_text(''.join('\n' if line==' \n' else line for line in patch))
print(stage)
