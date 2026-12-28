import ast,base64,gzip,hashlib,json,re,sys,types,copy
from collections import Counter
OLD='city2d-rural-visit-layout.js'
VISIT='city2d-rural-visit.js'
CITY='city2d.js'
SHELL='open-world.html'
def digest(s): return hashlib.sha256(s.encode()).hexdigest()
def parse_builder(s):
    tree=ast.parse(s)
    compile(tree,'builder.py','exec')
    found=[n for n in tree.body if isinstance(n,ast.For) and isinstance(n.target,ast.Name) and n.target.id=='name' and isinstance(n.iter,ast.Tuple) and isinstance(n.iter.elts[0],ast.Constant) and n.iter.elts[0].value=='city2d-formal-encounter.js']
    assert len(found)==1
    loop=found[0]
    manifest=[x.value for x in loop.iter.elts]
    shellfn=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='map_shell')
    return tree,loop,manifest,shellfn
class Site:
    def __init__(self,rows): self.rows=rows
    def __truediv__(self,name): return types.SimpleNamespace(read_text=lambda:self.rows[name])
def pack_subset(loop,shellfn,manifest,rows,owner):
    n=copy.deepcopy(loop)
    n.iter=ast.Tuple(elts=[ast.Constant(v) for v in manifest if v in rows],ctx=ast.Load())
    env={'site':Site(rows),'assets':{},'gzip':gzip,'base64':base64,'re':re,'namespaced':True,'integrated':False,'scoped_play':owner,'args':types.SimpleNamespace(national_route_candidate=False,world63_play_fixture=False,world63_owner_rollout=owner,world63_motion_pilot_assets=False)}
    code=ast.fix_missing_locations(ast.Module(body=[copy.deepcopy(shellfn),n],type_ignores=[]))
    exec(compile(code,'exact-builder-subset.py','exec'),env)
    return {k:gzip.decompress(base64.b64decode(v)).decode() for k,v in env['assets'].items()}
def assert_imports(rows,manifest):
    valid={'/'+x.replace('city-lab-','city2d-') for x in manifest}
    seen=[]
    for asset,code in rows.items():
        if not asset.endswith(('.js','.mjs')):continue
        for specifier in re.findall(r"""(?:from\s*|import\s*\()\s*['"]([./a-z0-9-]+\.m?js)(?:\?[^'"]*)?['"]""",code):
            needed='/'+specifier.removeprefix('./').removeprefix('/world63-assets/').removeprefix('/')
            if asset=='/'+CITY and needed in ('/city2d-private-motion-ui.js','/city2d-isolated-lake-ui.js','/city2d-isolated-login-ui.js'):
                assert "privatePilotRequested(document.body.hasAttribute('data-world63-private-motion-pilot'),location.search)" in code
                continue
            if needed.startswith('/city2d'):
                assert needed in valid,(asset,needed)
                seen.append([asset,needed])
    return seen
def run(d):
    old,lo,ma,so=parse_builder(d['old']['build'])
    new,ln,mb,sn=parse_builder(d['new']['build'])
    assert len(set(ma))==len(ma) and len(set(mb))==len(mb)
    assert [x for x in mb if x not in (OLD,VISIT)]==ma
    assert Counter(mb)-Counter(ma)=={OLD:1,VISIT:1}
    # AST equality after removing the two intended manifest names proves
    # every existing asset transform, shard/signature guard and entry remains unchanged.
    ln.iter.elts=[x for x in ln.iter.elts if x.value not in (OLD,VISIT)]
    assert ast.dump(old)==ast.dump(new),'non-manifest builder drift'
    # Restore exact new loop for actual packing.
    _,ln,mb,sn=parse_builder(d['new']['build'])
    a=d['old']['city'];b=d['new']['city']
    reverse=b
    for e in reversed(d['edits']):
        assert reverse.count(e['after'])==1,e['id']
        reverse=reverse.replace(e['after'],e['before'],1)
    assert reverse==a
    assert d['new']['shell'].replace(d['new']['suffix'],'',1)==d['old']['shell']
    assert digest(d['new']['layout'])==d['pins']['layout'] and digest(d['new']['visit'])==d['pins']['visit']
    x1={CITY:a,SHELL:d['old']['shell']}
    x2={CITY:b,SHELL:d['new']['shell'],OLD:d['new']['layout'],VISIT:d['new']['visit']}
    proofs=[]
    for owner in (False,True):
        p=pack_subset(lo,so,ma,x1,owner)
        q=pack_subset(ln,sn,mb,x2,owner)
        assert set(q)==set(p)|{'/'+OLD,'/'+VISIT}
        # Rebuilt manifest resolves actual new dependency names with the
        # existing exact regular expression; no new unresolved imports.
        pre=set(map(tuple,assert_imports(p,ma)));post=set(map(tuple,assert_imports(q,mb)))
        assert post-pre=={('/'+CITY,'/'+VISIT),('/'+VISIT,'/'+OLD),('/'+VISIT,'/city2d-streets.js'),('/'+VISIT,'/city2d-geometry.js')}
        assert all(x in q['/'+CITY] for x in ['function ruralVisitAllowed(){','data.readOnly===true&&data.preview===false','function formalFinderMode(','function verifiedRuralVisitDestinations(','entry.ruralVisitPhysical','ruralVisitReturnFoot'])
        for path in ['/'+VISIT,'/'+OLD]:
            origin=x2[path[1:]]
            # The existing builder normalizes cache tokens uniformly. All
            # remaining JavaScript bytes are the exact active module.
            def untoken(s): return re.sub(r'(city2d(?:-[a-z]+)*\.(?:css|js|mjs))(?:\?v=[A-Za-z0-9._-]+)?(?=[\'"])',r'\1',s)
            assert untoken(q[path])==untoken(origin)
        assert len(set(re.findall(r'road-(?:203880457|597308753|128954805|1433848788|1433848789)#101',q['/'+CITY])))==5
        proofs.append({'mode':'owner' if owner else 'readonly','packedActualSubset':len(q),'dependencyEdges':len(post),'newDependencyEdges':sorted(post-pre),'city':digest(q['/'+CITY]),'shell':digest(q['/'+SHELL]),'layout':digest(q['/'+OLD]),'visit':digest(q['/'+VISIT])})
    return {'oldManifest':len(ma),'newManifest':len(mb),'oldAssetOrderPreserved':True,'builderASTOnlyTwoNames':True,'cityEdits':len(d['edits']),'cityInverseExact':True,'runtimeModuleHashesExact':True,'actualBuilderLoopSubset':proofs,'fullBuildExecuted':False,'productionWrites':0}
if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1]=='--local':
        from pathlib import Path
        import subprocess
        root=Path(__file__).resolve().parents[2]
        proof=json.loads((Path(__file__).parent/'rural-visitor-source-build-proof.json').read_text())
        oldrefs={'city':'site/city2d.js','shell':'site/open-world.html','build':'tools/build-city2d-worker.py'}
        sourcebase=sys.argv[2] if len(sys.argv)>2 else proof['sourceBase']
        old={k:subprocess.check_output(['git','show',sourcebase+':'+v],cwd=root,text=True) for k,v in oldrefs.items()}
        paths={**oldrefs,'layout':'site/city2d-rural-visit-layout.js','visit':'site/city2d-rural-visit.js'}
        new={k:(root/v).read_text() for k,v in paths.items()}
        new['suffix']=proof['suffix']
        data={'old':old,'new':new,'edits':proof['edits'],'pins':proof['pins']}
    else:
        data=json.load(sys.stdin)
    print(json.dumps(run(data),ensure_ascii=False))
