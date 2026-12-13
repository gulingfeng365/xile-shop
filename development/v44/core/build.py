import argparse, re, shutil, json, zipfile
from hashlib import sha256
from pathlib import Path
a=argparse.ArgumentParser()
a.add_argument('--full',action='store_true')
a.add_argument('--freeze',action='store_true')
a.add_argument('--out',choices=['stage','full-stage','frozen-stage'],default='stage')
args=a.parse_args()
p=Path(__file__).resolve().parent.parent
r=p.parent
base=r/'v40/stage'
stage=p/args.out
if stage.exists():shutil.rmtree(stage)
shutil.copytree(base,stage)
private=stage/'_labs'
private.mkdir()
private_names={
 'civic.html','civic.css','civic.js','work.html','work.css','work.js',
 'occupations.html','occupations.css','occupations.js','occupation-engine.js','occupation-catalog.js',
 'population-lab.html','population-lab.css','population-lab.js','population-lab.json','market.html','market.js',
 'city2d.html','city2d.css','city2d.js','city2d-art.js','city2d-world.js','city2d-fixture.js'}
for name in sorted(private_names):
 s=(stage/name).read_text()
 out='city-scene.html' if name=='city2d.html' else name
 if name.endswith('.html'):
  for link in private_names:
   if link.endswith(('.js','.css','.json')):s=s.replace('"/'+link,'"/_labs/'+link)
  s=s.replace('<head>','<head><base target="_top">',1)
  if name=='civic.html':
   s,n=re.subn(r'<a href="#cv-', '<a target="_self" href="#cv-', s)
   assert n==5,n
 if name=='city2d.js':
  s=re.sub("(['\"])/city2d-",r"\1/_labs/city2d-",s)
 if name=='population-lab.js':
  assert "credentials:'omit'" in s
  s=s.replace("credentials:'omit'","credentials:'same-origin'")
 (private/out).write_text(s)
 (stage/name).unlink()
for n in ('lab.html','lab.js','lab.css','lab-gate-link.js'):
 shutil.copyfile(p/'lab'/n,stage/n)
lab4=['civic','work','occupations','population-lab','market']
for f in list(stage.glob('*.html')):
 if f.name=='lab.html':continue
 s=f.read_text();orig=s
 s=re.sub(r'<a\b[^>]*\bhref="\/(?:'+'|'.join(lab4)+r')(?:\?[^"#]*)?(?:#[^"]*)?"[^>]*>.*?</a>(?:\s*·\s*)?', '', s, flags=re.S)
 if f.name=='city-hall.html':
  s=re.sub(r'<footer>\s*（不计正式票数）\s*</footer>','',s)
 if f.name=='life.html':
  s=s.replace('走街串巷，或者直接打开工作台。2D 街区和职业玩法暂不写入账户；旧地图与 3D 漫游照常开放。','逛街、问候街坊，或安排去其他街区。旧地图与 3D 漫游照常开放。')
  n=re.search(r'<section class="choices"[^>]*>.*?</section>',s,re.S)
  assert n
  cards='''<section class="choices" aria-label="街区活动">
    <article><p class="eyebrow">01 / 交通</p><h2>查班次与换乘</h2><p>从银杏路搭车，查询其他街区与可靠的转乘线路。</p><a href="/transit">打开交通服务 ↗</a></article>
    <article><p class="eyebrow">02 / 街坊</p><h2>认识身边的人</h2><p>看街坊的名片、职业和日常动向。</p><a href="/neighbors">打开街坊名册 ↗</a></article>
    <article><p class="eyebrow">03 / 生活</p><h2>找点日常所需</h2><p>到喜欢的货架看看，从喜乐超市选购商品。</p><a href="/shop#shop">前往超市 ↗</a></article>
  </section>'''
  if not args.full:cards=cards.replace('查班次与换乘','回家看看').replace('从银杏路搭车，查询其他街区与可靠的转乘线路。','打开你的住处，看看家里的布置。').replace('href="/transit">打开交通服务','href="/home">回家')
  s=s[:n.start()]+cards+s[n.end():]
 if f.name=='account.html':
  assert '</head>' in s and '</main>' in s
  s=s.replace('</head>','<script defer src="/lab-gate-link.js?v=44"></script></head>',1)
  assert '<div id="account-tools">' in s
  s=s.replace('<div id="account-tools">','<aside id="xile-lab-slot"></aside><div id="account-tools">',1)
 if s!=orig:f.write_text(s)
# Public city supplied as four independently reviewed assets; no fixture or old stock demo.
city=(p/'city'/'site')
if not city.exists():city=p/'city'
for n in ('city2d.html','city2d.css','city2d.js','city2d-art.js'):
 if (city/n).is_file():shutil.copyfile(city/n,stage/n)
 elif args.freeze:raise SystemExit('Missing public city build: '+n)
if args.full:
 for f in (p/'transit'/'site').glob('*'):
  if f.is_file() and re.fullmatch(r'transit(?:[-][\w-]+)?\.(?:html|js|css|mjs|json)',f.name):shutil.copyfile(f,stage/f.name)
 if args.freeze and not (stage/'transit.html').is_file():raise SystemExit('Missing transit UI')
for f in [stage/'explore.js',stage/'explore-map.js',stage/'three-walk'/'geometry.js']:
 if not f.is_file():continue
 s=f.read_text();old=s
 s=re.sub(r"(['\"])/market\1",r"\1/bank\1",s)
 s=s.replace('联邦市场试算','原耽银行')
 if old!=s:f.write_text(s)
worker=stage/'_worker.js'
src=worker.read_text()
frags=[p/'lab'/'lab-worker.js']
route=''
if args.full:
 frags += [p/'core'/'clock-worker.js',p/'npc-policy'/'npc-policy.js',p/'npc-server'/'npc.js',p/'transit'/'worker-transit.js']
 route='''
  { routePath: "/api/world/clock", mountPath: "/api", method: "", middlewares: [], modules: [worldClockEndpoint] },
  { routePath: "/api/world/transit", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldTransit(request,env)] },
  { routePath: "/api/world/npc", mountPath: "/api", method: "", middlewares: [], modules: [({request,env})=>worldNpc(request,env)] },
'''
assert src.count('// api/assembly.js')==1
src=src.replace('// api/assembly.js','\n'.join(f.read_text() for f in frags)+'\n// api/assembly.js',1)
src=src.replace('var routes = [','var routes = ['+route,1)
find='  async fetch(originalRequest, env, workerContext) {\n'
assert src.count(find)==1
src=src.replace(find,find+'    const privateLabResponse=await xileLabGate(originalRequest,env);\n    if(privateLabResponse)return privateLabResponse;\n',1)
worker.write_text(src)
basefiles={f.relative_to(base).as_posix():f for f in base.rglob('*') if f.is_file()}
files={f.relative_to(stage).as_posix():f for f in stage.rglob('*') if f.is_file()}
sha=lambda f:sha256(f.read_bytes()).hexdigest()
result={ 'full':args.full,'files':len(files),'added':sorted(files.keys()-basefiles.keys()),'removed':sorted(basefiles.keys()-files.keys()),
  'changed':sorted(k for k in files.keys()&basefiles.keys() if sha(files[k])!=sha(basefiles[k])), 'manifest':{n:sha(f) for n,f in sorted(files.items())}}
for n in ('bank.js','supermarket-data.js','neighbors.js','three-walk/assets/ginkgo-walker.glb'):
 assert not (n in basefiles and (n not in files or sha(files[n])!=sha(basefiles[n])))
if args.freeze:
 out=p/('xile-shop-m44.zip' if args.full else 'xile-shop-m44a.zip')
 with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
  for n,f in sorted(files.items()):
   meta=zipfile.ZipInfo(n,(2026,12,13,0,0,0));meta.external_attr=0o100644<<16
   z.writestr(meta,f.read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
 result['zipSHA256']=sha(out);result['zipBytes']=out.stat().st_size
 (p/'core'/'release-manifest.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
print(json.dumps({k:v for k,v in result.items() if k!='manifest'},ensure_ascii=False))
