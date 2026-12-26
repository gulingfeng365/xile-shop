#!/usr/bin/env python3
# Apply only to known composed owner worker, all anchors checked exactly once.
# No network, binding changes or remote writes.
import argparse, base64, gzip, hashlib, json, pathlib, re
ap=argparse.ArgumentParser()
ap.add_argument('source')
ap.add_argument('target')
ap.add_argument('ui')
ap.add_argument('--compose',action='store_true',help='allow subsequent target with the same exact structural anchors')
args=ap.parse_args()
src=pathlib.Path(args.source).read_bytes()
baseline='c290eed40a2e34158b95970b652410b3e4c51048971667c2366b5cce57864553'
assert args.compose or hashlib.sha256(src).hexdigest()==baseline,'R489 main mismatch'
p=src.decode()
assert 'pop-catalog-staffing-runtime.mjs' not in p
def inject(old,new):
 global p
 assert p.count(old)==1, ('worker anchor',old,p.count(old))
 p=p.replace(old,new)
api='/api/world/world63/pop-catalog-staffing'
gate='if(i.pathname==="'+api+'"){if(!o.POP_CATALOG_STAFFING_DB?.prepare||o.WORLD63_POP_CATALOG_ACTIVE!=="isolated-nonplayer-v1")return cp();try{const U=await A2(r,o);if(typeof U!=="string"||U!==o.WORLD63_POP_CATALOG_UID)return cp();const M=await import("./pop-catalog-staffing-runtime.mjs");return await M.createProtectedCatalogStaffing({authorize:A2})(r,o)}catch{return j0("独立招聘试点暂不可用。",503)}}'
a='if(i.pathname==="/api/world/world63/pop-named-market")'
inject(a,gate+a)
# Insert after page's existing variables, using the exact authentication hook.
a='if(h)try{let D=await A2(u,m);if(typeof D!="string")return D;'
inject(a,'let _xlCatalogPage=!1;'+a)
# Use the runtime predicate for auth and all mixed pop-* flags. As the older
# teacher page predates server attributes, suppress both old CSP and host below.
a='y=f&&D8(m,D);let v=await m2(m);'
inject(a,'if(p.searchParams.has("pop-catalog-staffing")){_xlServiceKind=null;_xlRetailPage=_xlMarketPage=_xlLifecyclePage=!1;const M=await import("./pop-catalog-staffing-runtime.mjs");_xlCatalogPage=M.catalogStaffingPage(p,m,D)}'+a)
a='${_xlMarketPage?" "+G+"/api/world/world63/pop-named-market":""}'
inject(a,a+'${_xlCatalogPage?" "+G+"'+api+'":""}')
a='p.searchParams.get("pop-pilot")==="1"&&m?.WORLD63_POP_PILOT_ACTIVE'
inject(a,'!p.searchParams.has("pop-catalog-staffing")&&'+a)
a='if(E&&h&&_xlMarketPage)'
inject(a,'if(E&&h&&_xlCatalogPage)E=(await new Response(E).text()).replace(/<body(?=\\s)/,\'<body data-world63-pop-catalog-staffing="1"\');'+a)
# Actual packaged scene module under /world63-assets/. Reuse persistent host,
# including stale-import generation guard; do not build a second panel.
m=list(re.finditer(r'"/city2d-society.js":"([^"]+)"',p));assert len(m)==1
orig=m[0][1];s=gzip.decompress(base64.b64decode(orig)).decode()
begin=s.index(' const marketPilotRequested=')
end=s.index(' const retailPilotRequested=',begin)
host=s[begin:end]
host=host.replace('marketPilotRequested','catalogStaffingRequested').replace('occupationMarket','occupationCatalog').replace('marketPanelAdmitted','catalogPanelAdmitted').replace('appendOccupationMarketPilot','appendCatalogStaffing').replace('world63PopMarketPilot','world63PopCatalogStaffing').replace('pop-market-pilot','pop-catalog-staffing').replace('city2d-occupation-market-pilot.js?v=world63-pop-market-v2','world63-pop-catalog-staffing-ui.js?v=catalog-staffing-v1').replace('mountNamedMarketPilot','mountCatalogStaffing').replace('独立劳动市场','独立招聘').replace('重新加载劳动市场','重新加载招聘市场')
host=host.replace("&&!['pop-pilot','pop-service-pilot','pop-clinic-pilot','pop-cleaning-pilot','pop-lifecycle-pilot'].some(k=>popPilotQuery.has(k))","&&Array.from(popPilotQuery.keys()).every(k=>k==='pop-catalog-staffing'||!k.startsWith('pop-'))")
assert "Array.from(popPilotQuery.keys())" in host
s=s[:end]+host+s[end:]
old='    appendOccupationMarketPilot(box);'
assert s.count(old)==1
s=s.replace(old,old+'\n    appendCatalogStaffing(box);')
old=' const popPilotRequested=world63OwnerPlay&&'
assert s.count(old)==1
s=s.replace(old,old+"!popPilotQuery.has('pop-catalog-staffing')&&")
def packed(s):
 return base64.b64encode(gzip.compress(s,mtime=0)).decode()
inject(orig,packed(s.encode()))
a='"/city2d-occupation-market-pilot.js":'
inject(a,'"/world63-pop-catalog-staffing-ui.js":'+json.dumps(packed(pathlib.Path(args.ui).read_bytes()))+','+a)
pathlib.Path(args.target).write_text(p)
print(json.dumps({"sourceSha256":hashlib.sha256(src).hexdigest(),"outputSha256":hashlib.sha256(p.encode()).hexdigest(),"societySha256":hashlib.sha256(s.encode()).hexdigest(),"size":len(p.encode())}))

