import re,base64,gzip,json,statistics,os,hashlib
from playwright.sync_api import sync_playwright
raw=open(os.environ['WORLD63_ENGINE_WORKER'],'rb').read()
packed={k.decode():g for k,g in re.findall(rb'"(/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"',raw)}
g=packed['/city2d-engine.mjs'];before=gzip.decompress(base64.b64decode(g+b'='*((4-len(g)%4)%4))).decode()
assert hashlib.sha256(before.encode()).hexdigest()=='6594b4df24c45dd82f11d6ea728c27a76cb0023da0dcc3b5c1d92dda6fc17ea9'
hooks=json.loads("[{\"before\":\"  const verticalRoads = roads.filter(road => road.roadId.startsWith('road-grid-v-'));\\n  let developedCount = 0;\",\"after\":\"  const verticalRoads = roads.filter(road => road.roadId.startsWith('road-grid-v-'));\\n  // Vertical road distance depends only on the plot column, never its row.\\n  const accessByColumn = Array.from({ length: grid.columns }, (_, column) => {\\n    const x = -44 + column * grid.plotSpacingX;\\n    const nearest = verticalRoads.reduce((best, road) => {\\n      const distance = Math.abs(road.points[0][0] - (x + grid.plotWidth / 2));\\n      return !best || distance < best.distance ? { road, distance } : best;\\n    }, null);\\n    return nearest?.road.roadId || 'road-ginkgo';\\n  });\\n  let developedCount = 0;\"},{\"before\":\"      const nearest = verticalRoads.reduce((best, road) => {\\n        const distance = Math.abs(road.points[0][0] - (x + grid.plotWidth / 2));\\n        return !best || distance < best.distance ? { road, distance } : best;\\n      }, null);\\n      const accessRoadId = originalFixture ? (column % 4 < 2 ? 'road-lane-north' : 'road-lane-south') : nearest?.road.roadId || 'road-ginkgo';\",\"after\":\"      const accessRoadId = originalFixture ? (column % 4 < 2 ? 'road-lane-north' : 'road-lane-south') : accessByColumn[column];\"},{\"before\":\"  const buildings = [];\\n  plots.forEach(plot => {\\n    if (plot.developmentState !== 'developed' || plot.landUse === 'park') return;\\n    buildings.push(buildingFor(plot, buildingOrdinal(plots, plot.plotId), startWorldMs, rand));\\n  });\",\"after\":\"  const buildings = [];\\n  // initialPlots supplies unique IDs in order. Count every non-park plot,\\n  // including undeveloped plots, to retain exactly the old building ordinal.\\n  let ordinal = 0;\\n  plots.forEach(plot => {\\n    if (plot.landUse === 'park') return;\\n    ordinal += 1;\\n    if (plot.developmentState !== 'developed') return;\\n    buildings.push(buildingFor(plot, ordinal, startWorldMs, rand));\\n  });\"}]")
after=before
for h in hooks:
 assert after.count(h['before'])==1
 after=after.replace(h['before'],h['after'],1)
check=after
for h in reversed(hooks):check=check.replace(h['after'],h['before'],1)
assert check==before
assert hashlib.sha256(after.encode()).hexdigest()=='c5168ab5374ee9225e82d495c8d3ea29d14b79843932c05414fe95868116e550'
js="""async({sources,reverse})=>{
 const mods={},order=reverse?['after','before']:['before','after'],samples={before:[],after:[]},cold={};
 for(const k of order){
  const url=URL.createObjectURL(new Blob([sources[k]],{type:'application/javascript'}));
  const t=performance.now();
  mods[k]=await import(url);
  cold[k]={importMs:performance.now()-t};
  URL.revokeObjectURL(url);
 }
 const raf=()=>new Promise(requestAnimationFrame);
 for(let i=0;i<6;i++)for(const k of (i%2?order.slice().reverse():order)){
  const first=await raf(),start=performance.now();
  let state=mods[k].generateCity({scope:'region'}); const done=performance.now();
  const next=await raf();
  samples[k].push({taskMs:done-start,frameGap:next-first,plots:state.plots.length,buildings:state.buildings.length});
  state=null;
 }
 const tests=[{scope:'region'},{scope:'region',seed:'isolated-load-proof-v2'},{scope:'urban-core',seed:'isolated-core-proof'}];
 const exact=[];
 for(const opts of tests){
  const a=mods.before.generateCity(opts),b=mods.after.generateCity(opts);
  const jsonA=JSON.stringify(a),jsonB=JSON.stringify(b);
  if(jsonA!==jsonB)throw Error('city output changed '+JSON.stringify(opts));
  exact.push({scope:opts.scope,plots:a.plots.length,buildings:a.buildings.length,bytes:jsonA.length});
 }
 return {samples,cold,exact};
}"""
def stats(values):
 return {'medianMs':round(statistics.median(values),1),'maxMs':round(max(values),1)}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['WORLD63_CHROMIUM'],headless=True,args=['--disable-background-networking','--disable-dev-shm-usage'])
 print(json.dumps({'chromium':b.version,'fixture':'actual engine ESM generation, Blob-local, no network or real account'}),flush=True)
 for i,size in enumerate([{'width':390,'height':844},{'width':320,'height':568},{'width':844,'height':390},{'width':1280,'height':800}]):
  context=b.new_context(viewport=size,service_workers='block')
  context.route(re.compile(r'^https?://'),lambda x:x.abort())
  page=context.new_page();page.set_content('<!doctype html><meta charset="utf-8"><main>engine fixture</main>');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  value=page.evaluate(js,{'sources':{'before':before,'after':after},'reverse':i%2==1})
  assert not errors,errors
  q={k:{'task':stats([a['taskMs'] for a in v]),'frameGap':stats([a['frameGap'] for a in v]),'coldTaskMs':round(v[0]['taskMs'],1),'plots':v[0]['plots'],'buildings':v[0]['buildings']} for k,v in value['samples'].items()}
  print(json.dumps({'viewport':size,'actual':q,'exact':value['exact'],'coldImport':value['cold']},ensure_ascii=False),flush=True)
  context.close()
 b.close()
