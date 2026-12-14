"""Check Access rejects unauthenticated requests and the exact protected build is live."""
import json,os,re,sys,time,urllib.request,urllib.error,urllib.parse
from concurrent.futures import ThreadPoolExecutor,wait,FIRST_COMPLETED
from pathlib import Path
from guard import NoRedirect,require,HOST
BRANCH='https://preview.'+HOST
USER_AGENT='xile-preview-smoke/1.0 (GitHub Actions)'
PATHS=('/api/preview-health','/','/api/preview-governance/status','/preview-governance','/preview-station-replay')

def req(base,path,headers,method="GET",timeout=15):
    op=urllib.request.build_opener(NoRedirect)
    try:
        with op.open(urllib.request.Request(base+path,headers={**headers,'User-Agent':USER_AGENT},method=method),timeout=timeout) as f:
            return f.status,f.headers,f.read(4096)
    except urllib.error.HTTPError as z:
        return z.code,z.headers,z.read(4096) if path in ('/api/preview-c38-worker-d1-chain','/api/preview-c38-cloud-all500') and z.code==503 else b''

def access_redirect(status,headers,team):
    loc=urllib.parse.urlsplit(headers.get('Location',''))
    return (status in (301,302,303,307,308) and loc.scheme=='https'
            and loc.netloc==team and loc.path.startswith('/cdn-cgi/access/login/'))

def health_ready(status,body,sha):
    if status!=200:
        return False
    try:
        return json.loads(body)=={'build':sha,'scope':'isolated-preview-only','databases':3}
    except (ValueError,UnicodeError):
        return False

def home_ready(status,headers,body):
    content_type=headers.get('Content-Type','').split(';',1)[0].strip().lower()
    return (status==200 and content_type=='text/html'
            and body.lower().lstrip().startswith(b'<!doctype html')
            and b'xile-nav-brand' in body)

def shard_witness(alias,creds,sha):
    root=os.environ.get('RUNNER_TEMP')
    if not root:
        return
    path=Path(root)/'xile-preview-witness.token'
    if not path.exists():
        require(not (Path(__file__).resolve().parent.parent/'v47/live-tally/npc-v2-preview-witness.mjs').is_file(), 'CI witness token missing')
        return
    token=path.read_text(encoding='ascii')
    path.unlink()
    require(re.fullmatch('[a-f0-9]{64}',token),'invalid CI witness token')
    endpoint='/api/preview-npc-v2-witness'
    c,_,_=req(alias,endpoint,creds,'POST')
    require(c==404,'guarded witness must reject a missing token')
    start=time.perf_counter()
    c,headers,body=req(alias,endpoint,{**creds,'X-Xile-Witness-Token':token},'POST')
    millis=round((time.perf_counter()-start)*1000)
    require(c==200,f'Cloudflare synthetic shard did not complete (HTTP {c})')
    expected={'scope':'isolated-preview-only','build':sha,'part':0,'processed':50000,
              'registered':47580,'yes':14555,'no':14892,'abstain':18133,
              'evidenceHash':'ccf00d761d137ff54bed7039a601ec957b12184ca7271bebab207fb65778b565'}
    if (Path(__file__).resolve().parent/'c38-preview-witness.mjs').is_file():
        expected['c38Baseline']={'scope':'signed-fictional-census-baseline-only','processed':50000,
          'eligibleByBaseline':38162,'worldMs':1798271819092,
          'evidenceHash':'df7f2a7eee3a79393ffaf077cbe47a5f2017ab94005bdface31292e8e16ae6f8'}
    require(json.loads(body)==expected,'Cloudflare synthetic shard or signed C38 baseline does not match the local receipt')
    ray=headers.get('CF-Ray','')
    print(json.dumps({'cloudflarePreviewShard':expected,'requestElapsedMs':millis,
                      'cpuMs':None,'peakMemoryBytes':None,
                      'cfRay':ray if re.fullmatch('[a-f0-9]+-[A-Z]+',ray) else None},sort_keys=True))

    if (Path(__file__).resolve().parent/'c38-worker-d1-chain.mjs').is_file():
        endpoint='/api/preview-c38-worker-d1-chain'
        blocked,_,_=req(alias,endpoint,creds,'POST')
        require(blocked==404,'CI chain endpoint must reject a missing token')
        start=time.perf_counter()
        c,h,body=req(alias,endpoint,{**creds,'X-Xile-Witness-Token':token},'POST',timeout=45)
        took=round((time.perf_counter()-start)*1000)
        witness=json.loads(body) if body else {}
        hint=witness.get('stage','unknown')
        require(c==200,f'Worker → D1 chain did not complete (HTTP {c}, stage {hint})')
        keys={'processedNpc':200000,'eligibleNpc':190000,'npcShards':4,'proofs':5,'encryptedNpcArchives':4,
              'publishedCertificates':1,'withheldUntilAllShards':True,'duplicateReceiptsIgnored':True}
        require(witness.get('ok') is True and witness.get('build')==sha and witness.get('cleanup')==0
            and witness.get('scope')=='isolated-preview-only' and isinstance(witness.get('evidence'),dict)
            and all(witness['evidence'].get(k)==v for k,v in keys.items()),'Worker → D1 chain evidence mismatch')
        station=witness['evidence'].get('stationWitness',{})
        shown=station.get('stationResults',[])
        require(type(station.get('firstStationMs')) is int and 0<=station['firstStationMs']<=took
            and station.get('stationSteps')==[0,1,1,3]
            and station.get('belowThresholdHidden') is True and station.get('precloseHidden') is True
            and [x.get('id') for x in shown]==['north-station','south-station']
            and [x.get('turnoutBp') for x in shown]==[6094,6021]
            and [x.get('yesShareBp') for x in shown]==[4975,5010]
            and sum(x['valid'] for x in shown)+2==witness['evidence']['combinedValid'],
            'station progress, turnout, vote-share or privacy mismatch')
        d1=witness.get('d1',{})
        require(d1.get('rowReadStatements',0)>0 and d1.get('rowWriteStatements',0)>0,
                'D1 counters are unavailable; do not infer row charges from time')
        ray=h.get('CF-Ray','')
        print(json.dumps({'cloudflareC38WorkerD1Chain':witness,'requestElapsedMs':took,
              'cpuMs':None,'peakMemoryBytes':None,'cfRay':ray if re.fullmatch('[a-f0-9]+-[A-Z]+',ray) else None},sort_keys=True))

    flag=Path(root)/'xile-preview-full500.enabled'
    if flag.is_file():
        require(flag.read_text(encoding='ascii')==sha,'full-suite marker mismatch')
        flag.unlink()
        full_cloud_tally(alias,creds,token,sha)

def full_cloud_tally(alias,creds,token,sha):
    endpoint='/api/preview-c38-cloud-all500'
    start=time.perf_counter()
    d1={'read':0,'written':0,'statements':0}
    def call(step,part=None):
        headers={**creds,'X-Xile-Witness-Token':token,'X-Xile-Full-Step':step}
        if part is not None:
            headers['X-Xile-Full-Batch']=str(part)
        c,h,body=req(alias,endpoint,headers,'POST',timeout=55)
        result=json.loads(body) if body else {}
        require(c==200 and result.get('scope')=='isolated-preview-only' and result.get('ok') is True
          and result.get('step')==step and result.get('build')==sha,
          f'Cloud full suite stage {step} failed ({c} {result.get("stage","unavailable")})')
        return result
    def meter(row):
        r=row.get('d1',{})
        for k in d1:
            value=r.get(k,0)
            require(type(value) is int and value>=0,'invalid query metering')
            d1[k]+=value
    actual=[]
    try:
        initial=call('init')
        require(initial.get('planned')==500 and initial.get('population')==25000000,'cloud roster mismatch')
        meter(initial)
        with ThreadPoolExecutor(max_workers=4) as pool:
            queue=iter(range(125))
            active={pool.submit(call,'batch',i):i for i in [next(queue) for _ in range(4)]}
            while active:
                done,_=wait(active,return_when=FIRST_COMPLETED)
                for future in done:
                    i=active.pop(future)
                    witness=future.result()
                    meter(witness)
                    require(witness.get('batchIndex')==i and len(witness.get('parts',[]))==4,'cloud batch mismatch')
                    actual.extend(p[0] for p in witness['parts'])
                    require(d1['read']<=10000000 and d1['written']<=100000 and time.perf_counter()-start<=420,
                      'bounded full-suite budget or runtime exceeded')
                    if len(actual)%100==0:
                        print(f'Cloudflare Worker and isolated D1 reconciled {len(actual)}/500 NPC batches',flush=True)
                    next_item=next(queue,None)
                    if next_item is not None:
                        active[pool.submit(call,'batch',next_item)]=next_item
        require(sorted(actual)==list(range(500)),'every cloud shard must be covered once')
        result=call('finish')
        meter(result)
        require(result.get('parts')==500 and result.get('archives')==500 and result.get('population')==25000000
          and result.get('outcome')=='does-not-pass'
          and result.get('orderedRoot')=='4a44f5e65d439b5ef48517d60c75e1379c17b4f7b9963580301ec3ea76abd209',
          'cloud certificate did not match sealed tally')
    finally:
        clean=call('cleanup')
        require(clean.get('cleanup')==0,'full-suite test objects remained')
        meter(clean)
    print(json.dumps({'cloudflareFull500':result,'cleanup':0,'countedShards':len(actual),
      'elapsedSeconds':round(time.perf_counter()-start,3),'d1PartialMeter':d1},sort_keys=True))

def main():
    alias,team,sha=sys.argv[1:]
    require(re.fullmatch(r'https://[a-f0-9]{6,32}\.xile-shop\.pages\.dev',alias),'invalid immutable Preview URL')
    require(re.fullmatch(r'[a-z0-9-]+\.cloudflareaccess\.com',team),'invalid Access team')
    require(re.fullmatch(r'[a-f0-9]{40}',sha),'invalid commit')
    creds={'CF-Access-Client-Id':os.environ.get('XILE_PREVIEW_ACCESS_CLIENT_ID',''),'CF-Access-Client-Secret':os.environ.get('XILE_PREVIEW_ACCESS_CLIENT_SECRET','')}
    require(all(creds.values()),'Access preview smoke credentials not configured')
    # Validate both the guarded health route and the site players actually open.
    for base in [alias,BRANCH]:
        ready=False
        diag={}
        for attempt in range(12):
            blocked=[]
            for path in PATHS:
                status,headers,_=req(base,path,{})
                require(not 200<=status<300,f'{base}{path}: unauthenticated access unexpectedly succeeded')
                redirect_ok=access_redirect(status,headers,team)
                blocked.append(redirect_ok)
                diag[f'guest {path}']=str(status)+(' expected Access redirect' if redirect_ok else '')
            if all(blocked):
                c,health_headers,health=req(base,PATHS[0],creds)
                verified=health_ready(c,health,sha)
                hint=health_headers.get('x-xile-preview-stage','')
                stages={'environment','access-assertion','access-algorithm','access-key-format','access-issuer','access-audience','access-expiry','access-not-before','access-key-fetch','access-key-network','access-key-json','access-key-import','access-key-id','access-key-bundle','access-signature','access-verification','database-marker','database-check','method'}
                diag['CI health']=str(c)+(' exact build' if verified else (' '+hint if hint in stages else ''))
                if verified:
                    c,h,home=req(base,PATHS[1],creds)
                    visible=home_ready(c,h,home)
                    diag['CI homepage']=str(c)+(' expected homepage' if visible else '')
                    if visible:
                        gs,_,gov=req(base,'/api/preview-governance/status',creds)
                        diag['CI governance']=str(gs)
                        if gs==200:
                            witness=json.loads(gov)
                            if witness.get('scope')=='test' and witness.get('phase')=='certified' and witness.get('combined',{}).get('yes')==4 and witness.get('combined',{}).get('no')==2:
                                pc,ph,pbody=req(base,'/preview-governance',creds)
                                diag['CI governance panel']=str(pc)
                                if pc==200 and 'text/html' in ph.get('Content-Type','') and b'/preview-governance.js' in pbody:
                                    ready=True
                                    break
            if attempt<11:
                time.sleep(4)
        require(ready,f'{base}: protected preview checks did not pass ({diag})')
        sc,sh,sbody=req(base,'/preview-station-replay',creds)
        require(sc==200 and 'text/html' in sh.get('Content-Type','') and b'/preview-station-replay.js' in sbody,
                'protected station replay unavailable')
        for asset in ('/preview-station-replay.js','/referendum-count.js'):
            ac,ah,abody=req(base,asset,creds)
            require(ac==200 and 'javascript' in ah.get('Content-Type','') and b'createStationView' in abody,
                    'protected station renderer unavailable')
    shard_witness(alias,creds,sha)
    print('Both protected Preview URLs matched the exact commit and three sandbox bindings, and served the homepage.')
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,KeyError) as e:sys.exit('Preview not confirmed: '+str(e))
