#!/usr/bin/env python3
"""Exact deployed #528 UI response hotfix; only four gzip asset fields.
No service bindings, D1 queries or production access; output delta offsets are JS UTF-16.
"""
import argparse,base64,gzip,hashlib,json,pathlib,re

def hash(data):return hashlib.sha256(data).hexdigest()
def pack(text):return base64.b64encode(gzip.compress(text.encode(),mtime=0)).decode()
def unpack(b64):return gzip.decompress(base64.b64decode(b64)).decode()
def assets(text):
    rows=re.findall(r'"/([\w.-]+)":"([A-Za-z0-9+/=]+)"',text)
    assert len(rows)==len(dict(rows))
    return dict(rows)
def one(text,b,a):assert text.count(b)==1, ('duplicate anchor',b[:80]);return text.replace(b,a,1)
def rotate(text,name,child):
    candidates=re.findall(re.escape(name)+r'\?v=[\w.-]+',text)
    assert len(candidates)==1,name
    return one(text,candidates[0],candidates[0]+'-catalog-response-'+hash(child.encode())[:12])
ap=argparse.ArgumentParser();ap.add_argument('source');ap.add_argument('target');ap.add_argument('ui');ap.add_argument('--sha',required=True);ap.add_argument('--delta',required=True);ap.add_argument('--manifest',required=True);a=ap.parse_args()
old=pathlib.Path(a.source).read_bytes();assert hash(old)==a.sha,'unexpected exact input';old=old.decode()
pre=assets(old);panel='world63-pop-catalog-staffing-ui.js';society='city2d-society.js';city='city2d.js';page='open-world.html'
assert hash(unpack(pre[panel]).encode())=='aea82c8ee879fc519b6efb5be43068af18504cd3efdf3cea738c231996608388','old UI intentionally pinned'
newPanel=pathlib.Path(a.ui).read_text()
newSociety=rotate(unpack(pre[society]),panel,newPanel)
newCity=rotate(unpack(pre[city]),society,newSociety)
newPage=rotate(unpack(pre[page]),city,newCity)
changed={panel:newPanel,society:newSociety,city:newCity,page:newPage}
out=old;deltas=[]
for k,v in changed.items():
    original='"'+pre[k]+'"';replacement='"'+pack(v)+'"';assert old.count(original)==1
    at=old.index(original);deltas.append([at,len(original),replacement])
    out=one(out,original,replacement)
post=assets(out);assert set(pre)==set(post)
assert {k for k in pre if pre[k]!=post[k]}==set(changed)
inverse=out
for k in changed:inverse=one(inverse,'"'+post[k]+'"','"'+pre[k]+'"')
assert inverse==old
deltas.sort(reverse=True)
jsDeltas=[[len(old[:i].encode('utf-16-le'))//2,len(old[i:i+n].encode('utf-16-le'))//2,r] for i,n,r in deltas]
replay=old
for i,n,r in deltas:replay=replay[:i]+r+replay[i+n:]
assert replay==out
manifest={'source':a.sha,'target':hash(out.encode()),'changed':{k:{'before':hash(unpack(pre[k]).encode()),'after':hash(v.encode())} for k,v in changed.items()},'unchanged':len(pre)-4,'reverseVerified':True,'databaseWrites':0,'bindingsChanged':0}
for path,data in [(a.target,out),(a.delta,json.dumps(jsDeltas,ensure_ascii=False,separators=(',',':'))),(a.manifest,json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')]:
 with pathlib.Path(path).open('x') as f:f.write(data)
print(json.dumps(manifest,ensure_ascii=False))
