#!/usr/bin/env python3
"""EWU 1.1. Read committed objects; never stage, commit, fetch or run project code."""
import argparse, collections, datetime as dt, fnmatch, hashlib, json, math
import os, pathlib, re, subprocess, sys
P = pathlib.Path
SCHEMA = 'ewu-1.1'
WEIGHTS = dict(ui=1,bug=2,asset=3,model=5,feature=8,character=10,refactor=15,system=20,architecture=30)
ASSETS = ('models','textures','materials','scenes','animations')
CODE = set('js cjs mjs jsx ts tsx py css scss sass less html vue svelte gd gdshader glsl vert frag wgsl java cs c cpp h hpp sql sh go rs rb kt swift lua php'.split())
EXCLUDE = set('node_modules vendor third_party third-party __pycache__ dist build target coverage generated .cache .venv .next experiments experimental scratch protos archived archive abandoned .git'.split())
LOCKS = set('package-lock.json shrinkwrap.json yarn.lock pnpm-lock.yaml npm-shrinkwrap.json cargo.lock uv.lock poetry.lock'.split())
sha=lambda b:hashlib.sha256(b).hexdigest()
now=lambda:dt.datetime.now(dt.timezone.utc)
ratio=lambda n,d:None if n is None or not d else round(n/d,8)
def check(cond,msg):
    if not cond:raise ValueError(msg)
def number(n,maxval=None):
    check(type(n) in (int,float) and math.isfinite(n) and n>=0 and (maxval is None or n<=maxval),'invalid measurement')
    return n
def word(s):
    check(type(s)==str and s.strip()==s and s and len(s)<=4096 and not any(ord(c)<32 for c in s),'invalid text')
    return s
def unique(items):
    check(len(items)==len(set(items)),'duplicate identifier')
    return items
def names(items):
    check(type(items)==list,'list required')
    return unique([word(i) for i in items])
def iso(s):
    x=dt.datetime.fromisoformat(word(s).replace('Z','+00:00'))
    check(x.utcoffset() is not None,'timestamp must include UTC offset')
    return x.astimezone(dt.timezone.utc)
def exact(s):
    check(re.fullmatch('(?:[0-9a-f]{40}|[0-9a-f]{64})',word(s)),'full lowercase object id required')
    return s
def dump(x):
    return (json.dumps(x,indent=2,sort_keys=True,ensure_ascii=False,allow_nan=False)+'\n').encode()
def load(b):
    def d(items):
        unique([k for k,v in items]);return dict(items)
    val=json.loads(b,object_pairs_hook=d,parse_constant=lambda x:check(False,'nonfinite'))
    check(type(val)==dict,'expected object')
    return val
def seal(data):
    return {**data,'plan_sha256':sha(dump(data))}
def plan_ok(p):
    check(p['schema']==SCHEMA and p['plan_sha256']==sha(dump({k:v for k,v in p.items() if k!='plan_sha256'})),'plan checksum mismatch')
    exact(p['baseline']);word(p['id']);iso(p['start'])
    check(type(p['tasks'])==list and p['tasks'],'tasks required')
    for t in p['tasks']:
        check(set(t)==set('id outcome expected criteria module kind scope authors'.split()),'unknown task fields')
        for key in ('id','outcome','expected','criteria','module'):word(t[key])
        check(t['kind'] in WEIGHTS,'unknown task kind')
        check(names(t['scope']) and names(t['authors']),'scope/authors required')
        for path in t['scope']:
            check('..' not in P(path).parts and not P(path).is_absolute(),'relative scope only')
    for k in ('id','outcome'):unique([t[k].casefold() for t in p['tasks']])
    unique([(t['expected'].casefold(),t['criteria'].casefold()) for t in p['tasks']])
    return p
def start(spec,baseline,when):
    return plan_ok(seal(dict(schema=SCHEMA,id=spec['id'],start=when,baseline=baseline,tasks=spec['tasks'])))
def import_plan(source,additions):
    tasks=[]
    for t in source['tasks']:
        kind={'bugfix':'bug','large_system':'system'}.get(t['type'],t['type'])
        check(WEIGHTS[kind]==t['basis_ewu'],'weight mismatch')
        extra=additions[t['id']]
        tasks.append(dict(id=t['id'],outcome=extra.get('outcome',t['id']),module=t['module'],kind=kind,scope=extra['scope'],authors=extra['authors'],expected=t['scope'],criteria=t['acceptance']))
    p=start(dict(id=source['round_id'],tasks=tasks),source['baseline_commit'],source['recorded_at'])
    p.pop('plan_sha256');p['import_sha256']=sha(dump(source))
    return seal(p)
class Git:
    def __init__(self,root):
        self.root=root
    def run(self,*args):
        env={k:v for k,v in os.environ.items() if not k.startswith('GIT_')}
        env.update(GIT_OPTIONAL_LOCKS='0',GIT_NO_LAZY_FETCH='1',GIT_NO_REPLACE_OBJECTS='1',LC_ALL='C',GIT_CONFIG_NOSYSTEM='1',GIT_CONFIG_GLOBAL=os.devnull)
        out=subprocess.run(['git','-C',self.root,'-c','core.fsmonitor=false',*args],env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
        check(not out.returncode,'Git operation failed: '+args[0]+'; check repository, SHA and complete first-parent history')
        return out.stdout
    def commit(self,s):
        if s!='HEAD':exact(s)
        result=self.run('rev-parse','--verify',s+'^{commit}').decode().strip()
        check(s=='HEAD' or s==result,'commit object required')
        return exact(result)
    def compare(self,b,c):
        b=self.commit(b);c=self.commit(c)
        self.run('merge-base','--is-ancestor',b,c)
        revs=self.run('rev-list','--reverse',b+'..'+c).decode().splitlines()
        chain=self.run('rev-list','--reverse','--first-parent',b+'..'+c).decode().splitlines()
        if chain:check(self.run('rev-parse',chain[0]+'^1').strip().decode()==b,'baseline is not on the first-parent path')
        flags=['diff','--no-ext-diff','--no-textconv','--no-renames','--ignore-submodules=none','--numstat','-z']
        def diff(a,z):
            rows={}
            for line in self.run(*flags,a,z,'--').split(b'\0'):
                if not line:continue
                plus,minus,path=line.split(b'\t',2)
                rows[path.decode()]=None if plus==b'-' else (int(plus),int(minus))
            return rows
        final=diff(b,c); added=deleted=0
        for a,z in zip([b]+chain,chain):
            for path,num in (final if a==b and z==c else diff(a,z)).items():
                if num and code(path):added+=num[0];deleted+=num[1]
        def tree(rev):
            out={}
            for line in self.run('ls-tree','-r','-z',rev).split(b'\0'):
                if line:
                    meta,path=line.split(b'\t',1)
                    out[path.decode()]=meta.decode().split()
            return out
        old,new=tree(b),tree(c)
        old_ids={x[2] for x in old.values()};moved={new[k][2] for k in new.keys()-old.keys()};seen=set();rows=[]
        for path,num in sorted(final.items()):
            state='added' if path not in old else 'deleted' if path not in new else 'modified'
            pre,post=old.get(path),new.get(path)
            reason=ignore(path)
            if not reason and any(x and x[0] not in ('100644','100755') for x in (pre,post)):reason='special'
            if not reason and post and (post[2] in old_ids or post[2] in seen):reason='copy-or-mode'
            if not reason and pre and not post and pre[2] in moved:reason='moved'
            if post and not reason:seen.add(post[2])
            loc=0
            if num is not None and code(path) and not reason:
                def lines(meta):
                    if not meta:return []
                    b=self.run('cat-file','blob',meta[2])
                    return [v for line in b.splitlines() if (v:=b''.join(line.split()))]
                a,z=lines(pre),lines(post)
                if not pre and any(len(v)>20000 for v in z):reason='generated-or-minified'
                elif b''.join(a)==b''.join(z) or collections.Counter(a)==collections.Counter(z):reason='whitespace-or-reordering'
                else:
                    # Cap to observed Git changes. Credit requires explicit independent validation.
                    loc=min(sum(num),sum((collections.Counter(a)-collections.Counter(z)).values())+sum((collections.Counter(z)-collections.Counter(a)).values()))
            elif not reason and num is not None and not sum(num):reason='empty'
            elif not reason and num is not None:
                def compact(meta):
                    if not meta:return b''
                    return b''.join(self.run('cat-file','blob',meta[2]).split())
                if compact(pre)==compact(post):reason='whitespace'
            rows.append(dict(path=path,status=state,added=num[0] if num else None,deleted=num[1] if num else None,
                candidate_lines=loc,effective_lines=0,excluded=reason,code=code(path),binary=num is None))
        return dict(current=c,commits=revs,files=rows,churn_added=added,churn_deleted=deleted)
def code(path):return P(path).suffix.lower().lstrip('.') in CODE
def ignore(path):
    p=P(path.lower())
    if EXCLUDE.intersection(p.parts) or p.name in LOCKS or p.name.endswith(('.min.js','.min.css','.map','.bundle.js','.generated.js','.generated.ts','.pyc','.lock')):return 'generated-vendored-or-discarded'
    if '.min.' in p.name or '.generated.' in p.name:return 'generated'
    return None
class Evidence:
    def __init__(self,root):
        self.root=P(root).resolve(strict=True)
    def read(self,ref):
        check(set(ref)=={'file','sha256'},'invalid evidence reference')
        rel=P(word(ref['file']));check(not rel.is_absolute() and '..' not in rel.parts,'outside evidence directory')
        target=(self.root/rel).resolve(strict=True)
        check(target.is_relative_to(self.root) and target.is_file(),'unsafe evidence path')
        raw=target.read_bytes();check(raw and sha(raw)==ref['sha256'],'missing or changed evidence')
        return raw
    def receipt(self,ref,plan,current):
        packet=load(self.read(ref))
        check(packet['current']==current and packet['plan_sha256']==plan['plan_sha256'],'stale evidence')
        proofs=packet['proofs'];check(type(proofs)==list and proofs,'supporting evidence required')
        for item in proofs:self.read(item)
        unique([item['sha256'] for item in proofs])
        return packet
def score_tasks(plan,record,git,ev):
    audits={};seen_paths=set();used=set()
    for ref in record.get('audits',[]):
        a=ev.receipt(ref,plan,git['current']);key=word(a['id']);check(key not in audits,'duplicate review')
        check(type(a['accepted'])==bool,'acceptance must be boolean')
        word(a['basis']);word(a['reviewer']);number(a['score'],100);names(a['paths'])
        audits[key]=a
    rows={f['path']:f for f in git['files']};out=[]
    for t in plan['tasks']:
        a=audits.pop(t['id'],None)
        why='no-review';points=None;paths=[];reviewer=None
        if a:
            reviewer=a['reviewer']
            if any(s.casefold() in {'unknown','unverified','待核','未知','不可获取'} for s in (t['authors']+[reviewer])):why='unknown-attribution'
            elif reviewer.casefold() in [s.casefold() for s in t['authors']]:why='not-independent'
            elif not a['accepted']:why='not-accepted';points=a['score']
            elif not a['paths']:why='missing-paths'
            elif not all(path in rows and not rows[path]['excluded'] and any(fnmatch.fnmatchcase(path,g) for g in t['scope']) for path in a['paths']):why='no-valid-diff'
            elif not set(a['paths'])-seen_paths:why='duplicate-deliverable'
            elif not {p['sha256'] for p in a['proofs']}-used:why='duplicate-proof'
            elif t['kind']=='bug' and a.get('regression_passed') is not True:why='missing-regression'
            elif t['kind'] in ('asset','model','character') and a.get('visual_passed') is not True:why='missing-visual'
            else:
                why='accepted';points=a['score'];paths=a['paths'];seen_paths.update(paths);used.update(p['sha256'] for p in a['proofs'])
                for path in paths:rows[path]['effective_lines']=rows[path]['candidate_lines']
        base=WEIGHTS[t['kind']];accepted=why=='accepted'
        out.append({**{k:t[k] for k in ('id','module','kind','outcome','authors')},'base':base,'score':points,
            'accepted':accepted,'reason':why,'agent_id':t['authors'][0],'paths':paths,'reviewer':reviewer,
            'ewu':round(base*points/100,8) if accepted else 0})
    check(not audits,'unplanned review')
    return out
def observations(obs,plan,git,tasks,end):
    tests=[];agents=[];m={};quality={};dep=dict(status='unknown',successes=None,attempts=None)
    for key in ('tests_new','tests_passed','tests_total','renders','screenshot_audits','agent_tasks','agent_seconds','agent_completion','parallel_utilization','rework_rate','regression_rate','deploy_success_rate'):
        m[key]=None
    for label in ASSETS:
        m[label+'_new']=m[label+'_optimized']=None
    def rows(key):
        rows=obs[key];check(type(rows)==list,'expected list: '+key)
        unique([word(i['id']) for i in rows]);return rows
    if 'tests' in obs:
        for t in rows('tests'):
            check(all(type(t[k])==bool for k in ('new','passed')),'invalid test')
            tests.append(dict(id=t['id'],new=t['new'],passed=t['passed']))
        m.update(tests_total=len(tests),tests_new=sum(t['new'] for t in tests),tests_passed=sum(t['passed'] for t in tests))
    for key in ('renders','screenshot_audits'):
        if key in obs:m[key]=len(names(obs[key]))
    if 'assets' in obs:
        approved={path for t in tasks for path in t['paths']}
        paths={f['path']:f['status'] for f in git['files']}
        which=collections.Counter()
        for item in rows('assets'):
            k,change,path=item['type'],item['change'],item['path']
            check(k in ASSETS and change in ('new','optimized') and path in approved and paths[path]!='deleted','asset without approved change')
            check(item['visual_passed'] is True,'asset lacks visual acceptance')
            which[k+'_'+change]+=1
        for label in ASSETS:
            for change in ('_new','_optimized'):m[label+change]=which[label+change]
    if 'agents' in obs:
        for a in rows('agents'):
            check(a['status'] in ('done','failed','pending','blocked'),'invalid agent state')
            secs=a.get('seconds')
            if secs is not None:number(secs,(end-iso(plan['start'])).total_seconds())
            agents.append(dict(id=a['id'],name=word(a['name']),status=a['status'],seconds=secs))
        m.update(agent_tasks=len(agents),agent_seconds=None if any(a['seconds'] is None for a in agents) else sum(a['seconds'] for a in agents),
            agent_completion=ratio(sum(a['status']=='done' for a in agents),len(agents)))
    if 'capacity' in obs:
        # Intervals must cover the round. Denominator excludes dependency waits.
        busy=cap=0;last=iso(plan['start']);check('agents' in obs,'capacity requires agent evidence')
        for w in obs['capacity']:
            start,stop=iso(w['start']),iso(w['end']);check(last==start and start<stop<=end,'capacity gap or overlap')
            last=stop;seconds=(stop-start).total_seconds()
            slots=number(w['slots']);ready=names(w['runnable']);active=names(w['busy'])
            check(type(slots)==int and set(active)<=set(ready)<={a['id'] for a in agents} and len(active)<=slots,'inconsistent capacity')
            busy+=len(active)*seconds;cap+=min(slots,len(ready))*seconds
        check(last==end,'partial capacity history');m['parallel_utilization']=ratio(busy,cap)
    for kind,source in (('rework_rate','rework'),('regression_rate','regression')):
        if source in obs:
            total=names(obs[source]['eligible']);bad=names(obs[source]['affected'])
            check(set(bad)<=set(total),'invalid denominator')
            if source=='rework':check(set(total)=={t['id'] for t in tasks},'incomplete rework denominator')
            m[kind]=ratio(len(bad),len(total))
    if 'deployments' in obs:
        deployments=rows('deployments')
        for d in deployments:
            word(d['environment']);check(d['status'] in ('success','failed','pending'),'invalid deployment')
        ok=sum(d['status']=='success' for d in deployments)
        dep=dict(status=deployments[-1]['status'] if deployments else 'not_deployed',successes=ok,attempts=len(deployments))
        if deployments:dep['environment']=deployments[-1]['environment']
        m['deploy_success_rate']=ratio(ok,sum(d['status']!='pending' for d in deployments))
    hours=(end-iso(plan['start'])).total_seconds()/3600
    for key in ('visual','functionality','performance'):
        x=obs.get('quality',{}).get(key,{})
        q=quality[key]=dict(before=x.get('before'),after=x.get('after'))
        if key=='performance':
            q.update(name=x.get('name'),unit=x.get('unit'),lower_better=x.get('lower_better'))
            if x:
                word(q['name']);word(q['unit']);check(type(q['lower_better'])==bool,'direction required')
        for n in (q['before'],q['after']):
            if n is not None:number(n,None if key=='performance' else 100)
        m[key+'_per_hour']=None
        if None not in (q['before'],q['after']):
            delta=q['after']-q['before']
            m[key+'_per_hour']=ratio(-delta if q.get('lower_better') else delta,hours)
    return m,dict(agents=agents,tests=tests,deployment=dep,quality=quality)
def report(repo,plan,record,evidence_dir,current='HEAD',at=None):
    plan_ok(plan)
    addr=Git(repo);git=addr.compare(plan['baseline'],current)
    check(set(record)<= {'current','audits','observations','end'},'unknown record field')
    if record:check(record.get('current')==git['current'],'record not for measured commit')
    end=iso(record['end']) if 'end' in record else (at or now());start_at=iso(plan['start'])
    check(start_at<=end<=now()+dt.timedelta(seconds=1),'invalid period')
    ev=Evidence(evidence_dir)
    if record.get('audits') and git['commits']:
        # Only first-parent landing times are comparable with the measured round.
        landed=[int(x) for x in addr.run('log','--first-parent','--format=%ct',plan['baseline']+'..'+git['current']).splitlines()]
        check(min(landed)>=int(start_at.timestamp()) and max(landed)<=int(end.timestamp()),'audited landing outside planning window')
    tasks=score_tasks(plan,record,git,ev)
    obs=ev.receipt(record['observations'],plan,git['current']) if 'observations' in record else {}
    m,extra=observations(obs,plan,git,tasks,end)
    files=git['files'];approved=[t for t in tasks if t['accepted']]
    added,deleted=[sum(f[key] or 0 for f in files if f['code']) for key in ('added','deleted')]
    effective=sum(f['effective_lines'] for f in files)
    churn=git['churn_added']+git['churn_deleted'];seconds=(end-start_at).total_seconds()
    units=round(sum(t['ewu'] for t in approved),8)
    bugs=sum(t['kind']=='bug' for t in approved)
    m.update(assets_changed_files=sum(P(f['path']).suffix.lower() in {'.blend','.glb','.gltf','.obj','.fbx','.usdz','.ktx2','.mtl','.anim','.tscn','.hdr','.exr','.dae','.vrm','.basis','.dds','.tga'} for f in files if not f['excluded']),seconds=seconds,added=added,deleted=deleted,churn=churn,churn_added=git['churn_added'],churn_deleted=git['churn_deleted'],
        retained=added+deleted,effective_lines=effective,retention=ratio(effective,churn),
        effective_files=len({p for t in approved for p in t['paths']}),modules=len({t['module'] for t in approved}),
        commits=len(git['commits']),features=sum(t['kind'] in ('feature','system') for t in approved),
        refactors=sum(t['kind']=='refactor' for t in approved),bugs_fixed=bugs,bug_fix_rate=ratio(bugs,sum(t['kind']=='bug' for t in tasks)),
        base_ewu=sum(t['base'] for t in approved),effective_ewu=units,ewu_per_hour=ratio(units,seconds/3600))
    for k in ('added','modified','deleted'):m['files_'+k]=sum(f['status']==k for f in files)
    warnings=['Git first-parent churn; uncommitted and intermediate editor changes unavailable.',
              'Elapsed interval, not measured active labor. Unknown observations are null.',
              'Hashes establish receipt integrity, not identity or originality. Verify authors and evidence independently.']
    if any(not t['accepted'] for t in tasks):warnings.append('Unaccepted scope excluded from EWU and effective lines.')
    return dict(schema=SCHEMA,id=plan['id'],start=start_at.isoformat(),end=end.isoformat(),baseline=plan['baseline'],current=git['current'],
        plan_sha256=plan['plan_sha256'],record_sha256=sha(dump(record)),commits=git['commits'],files=files,
        metrics=m,tasks=tasks,warnings=warnings,**extra)
def cli():
    parser=argparse.ArgumentParser(description=__doc__)
    cmds=parser.add_subparsers(required=True,dest='command')
    for cmd,flags in [('start',['spec']),('import-plan',['source','additions']),('report',['plan','record'])]:
        sub=cmds.add_parser(cmd)
        for name in flags+['out']:sub.add_argument('--'+name,required=True,type=P)
        if cmd!='import-plan':sub.add_argument('--repo',default='.')
        if cmd=='report':
            sub.add_argument('--current',default='HEAD');sub.add_argument('--evidence-dir',type=P)
    a=parser.parse_args()
    if a.command=='start':obj=start(load(a.spec.read_bytes()),Git(a.repo).commit('HEAD'),now().isoformat())
    elif a.command=='import-plan':obj=import_plan(load(a.source.read_bytes()),load(a.additions.read_bytes()))
    else:obj=report(a.repo,load(a.plan.read_bytes()),load(a.record.read_bytes()),a.evidence_dir or a.record.parent,a.current)
    payload=dump(obj)
    with a.out.open('xb') as f:f.write(payload)
if __name__=='__main__':
    try:cli()
    except (ValueError,KeyError,TypeError,OSError,OverflowError) as exc:sys.exit('EWU: '+str(exc))
