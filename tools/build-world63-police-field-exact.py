#!/usr/bin/env python3
"""Apply the field-response delta to a VERIFIED R463-compatible live Worker.
No network, upload, credentials or database. Refuses unrelated backend / asset
changes instead of replacing the broader production bundle with Git's build.
Run with the exact current Worker module and a local output filename.
"""
from pathlib import Path
import argparse
import base64
import gzip
import hashlib
import json
import re

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("base",type=Path)
parser.add_argument("out",type=Path)
args=parser.parse_args()
root=Path(__file__).resolve().parent.parent
base=args.base.read_bytes().decode()
rx=re.compile(r'"(/[^"\n]+)":"(H4sI[A-Za-z0-9+/=]+)"')
sha=lambda b:hashlib.sha256(b if isinstance(b,bytes) else b.encode()).hexdigest()
def masked(c):return rx.sub(lambda m:'"'+m[1]+'":"ASSET"',c)
assert sha(masked(base))=='ea99f886bda3f148083607c34b229ae4666cb9f6c950e94adf11b519fbd1c9f7', 'Unrecognized live backend. Rebase and review rather than replacing it.'
src=(root/'development/society/legal.mjs').read_text()
start=src.index('const reviewLease=')
end=src.index('export function legalAction(',start)
block=src[start:end].replace('export async function ','async function ').replace('export function ','function ')
assert 'export ' not in block
prefix='''const _xilePoliceFieldResponseV1=(()=>{
 const national=k,column=p2,row=V0,coreI=r2,coreJ=J0,areaAt=M2,inCustody=P,shiftMs=F,address=e0,walkingPresenceSince=u4,codeView=J5,invitations=F5,publicCases=U5;
'''
suffix='return {caseDesk,recordPoliceCall,handleReview,handleField,policeFieldAttendance,policeHasFieldAssignment};})();\n'
edits=[]
def add(old,new):
 assert base.count(old)==1, 'non-unique backend anchor'
 edits.append((old,new))
a=base.index('async function R7(');b=base.index('var B8=',a)
add(base[a:b],'async function R7(...args){return _xilePoliceFieldResponseV1.caseDesk(...args)}')
old='function ac(e,t,n,r,o,i,s,a,A=!1){if(r.op==="call")return bh(e,n,r,o,s,A);if(r.op==="reviewCall"||r.op==="finishCallReview")return gh(e,t,r,o,s,A);'
new=prefix+block+suffix+'''function ac(e,t,n,r,o,i,s,a,A=!1,clock=null){if(r.op==="call")return _xilePoliceFieldResponseV1.recordPoliceCall(e,t,n,r,o,s,A);if(["reviewCall","finishCallReview","dispatchCall"].includes(r.op))return _xilePoliceFieldResponseV1.handleReview(e,t,r,o,s,A);if(["departCall","arriveCall","resolveCall","releaseCall"].includes(r.op))return _xilePoliceFieldResponseV1.handleField(e,t,r,o,s,A,clock);'''
add(old,new)
add('function Je(e,t,n,r){if(e.done)return!1;let o=e.post,i=o&&o.until>r','function Je(e,t,n,r,verifiedFieldDuty=false){if(e.done)return!1;let o=e.post,i=verifiedFieldDuty===true||o&&o.until>r')
add('if(c.effort?.running&&n.type!=="pulse"&&f6(c,e.now,!1,runningClock),m&&!m.done&&["pulse","duty","backup","handover","cancel"].includes(n.type)&&Je(m,u,o,e.now))',
    'if(c.effort?.running&&n.type!=="pulse"&&f6(c,e.now,!1,runningClock),l&&(["duty","backup"].includes(n.type)||n.type==="traffic"&&n.op!=="pay")&&Y(!_xilePoliceFieldResponseV1.policeHasFieldAssignment(e,t),"请先完成或退回当前现场勤务"),m&&!m.done&&["pulse","duty","backup","handover","cancel"].includes(n.type)&&Je(m,u,o,e.now,l&&_xilePoliceFieldResponseV1.policeFieldAttendance(e,t,o)))')
add('ac(e,t,c,n,o,i,Y,t0,l);','ac(e,t,c,n,o,i,Y,t0,l,runningClock);')
add('H.caravan=caravan}H.sceneCondition','H.caravan=caravan}if(H.work?.policeDispatch){const{policeDispatch,...work}=H.work;H.work=work}H.sceneCondition')
s=base
for old,new in edits:s=s.replace(old,new,1)
assert sha(masked(s))=='39fad693247245760d39995ca3d311ebb1c873680cd772decda1bab0fee37fc1'
expected={'city2d.js':'b44e839ff57a76f59cb12d94297f45d306c47ee662b8f05521b1a86363d950f2',
 'city2d-pocket.js':'9d3f0ccb906d6e90366b9859de9c4a967e73174a8f0985f8c461b63671bc269e'}
assets={};assetChanges=[]
for name in expected:
 hit=re.search(r'"/'+re.escape(name)+r'":"(H4sI[A-Za-z0-9+/=]+)"',s)
 prior=hit[1];old=gzip.decompress(base64.b64decode(prior)).decode()
 assert sha(old)==expected[name],'Target production asset changed; rebase and review'
 gitNew=(root/'site'/name).read_text()
 if name=='city2d.js':
  marker=' refreshPosition:()=>online.refresh(),\n'
  end=' submit:command=>society?.live()===true?society.compete(command):null,'
  i=gitNew.index(marker+' navigateField:');j=gitNew.index(end,i)
  assert old.count(marker+end)==1
  new=old.replace(marker+end,gitNew[i:j]+end,1)
 else:
  start='export const mapPoliceReasons=';end='// Only disclosure and UI focus.'
  oi=old.index(start);oj=old.index(end,oi);ni=gitNew.index(start);nj=gitNew.index(end,ni)
  oldpart=old[oi:oj];newpart=gitNew[ni:nj]
  assert old.count(oldpart)==1
  new=old.replace(oldpart,newpart,1)
  needle="import {parcel} from './city2d-everyday.js?v=w63owner2-r149-pr71';\n"
  assert new.count(needle)==1
  new=new.replace(needle,needle+"import {cityNames} from './city2d-cities.js?v=w63owner2-r149-pr71';\n",1)
 nxt=base64.b64encode(gzip.compress(new.encode(),mtime=0)).decode()
 oldPair=hit[0];newPair='"/'+name+'":"'+nxt+'"'
 assert s.count(oldPair)==1
 s=s.replace(oldPair,newPair,1);assetChanges.append((oldPair,newPair))
 assets[name]={'oldSha':sha(old),'newSha':sha(new)}
am={m[1]:m[2] for m in rx.finditer(base)};bm={m[1]:m[2] for m in rx.finditer(s)}
assert len(am)==len(bm)==177 and set(am)==set(bm)
assert {k for k in am if am[k]!=bm[k]}=={'/city2d.js','/city2d-pocket.js'}
rev=s
for old,new in reversed(assetChanges):
 assert rev.count(new)==1;rev=rev.replace(new,old,1)
for old,new in reversed(edits):
 assert rev.count(new)==1;rev=rev.replace(new,old,1)
assert rev==base
args.out.write_bytes(s.encode())
print(json.dumps({'baseSha':sha(base),'candidateSha':sha(s),'maskedCandidate':sha(masked(s)),'assets':assets,'backendEdits':len(edits),'otherAssetsUnchanged':175,'reverseExact':True}))
