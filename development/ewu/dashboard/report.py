"""EWU 1.1 local-only materialized views. Only consumes trusted audited reports."""
import argparse
import collections
import datetime as dt
import json
import math
import os
from pathlib import Path
import re
import tempfile

ZONE=dt.timezone(dt.timedelta(hours=8))
METRICS="""seconds added deleted churn retained effective_lines churn_added churn_deleted files_added files_modified files_deleted
effective_files modules commits features refactors bugs_fixed tests_new tests_passed tests_total renders
screenshot_audits agent_tasks agent_seconds agent_completion parallel_utilization retention rework_rate
bug_fix_rate regression_rate deploy_success_rate visual_per_hour functionality_per_hour performance_per_hour
base_ewu effective_ewu ewu_per_hour models_new models_optimized materials_new materials_optimized
textures_new textures_optimized animations_new animations_optimized scenes_new scenes_optimized""".split()
FORBIDDEN=re.compile(r'password|passwd|secret|privatekey|credential|session|authorization|cookie|token|apikey|email|phone(number)?$|player(uid|id|name|data)|ballots?|model(calls?|usage|cost|quota|name|id)|模型调用|额度|口令|手机号|选票',re.I)
SHA=re.compile('[a-f0-9]{40}(?:[a-f0-9]{24})?')

def screen(data):
    if isinstance(data,dict):
        for key,value in data.items():
            if FORBIDDEN.search(re.sub(r'[^a-z0-9一-龥]','',key.lower())): raise ValueError('sensitive field rejected')
            screen(value)
    elif isinstance(data,list):
        for value in data: screen(value)
    elif isinstance(data,float) and not math.isfinite(data): raise ValueError('nonfinite number')
    elif isinstance(data,str) and re.search(r'\S+@\S+\.\w+|Bearer\s+\S+|gh[pousr]_[\w-]{20,}|github_pat_|-----BEGIN .*PRIVATE KEY|https?://[^/ ]*:[^/ ]*@',data,re.I):
        raise ValueError('sensitive value rejected')

def label(s):
    if s is None: return None
    if not isinstance(s,str) or not re.fullmatch(r'[\w\s.:+/·%()（）#-]{1,140}',s) or not s.strip() or not s.isprintable():
        raise ValueError('use short non-identifying labels')
    return s.strip()

def num(x):
    if x is None: return None
    if type(x) not in (int,float) or not math.isfinite(x): raise ValueError('expected finite metric or null')
    return x

def stamp(s):
    v=dt.datetime.fromisoformat(s)
    if v.tzinfo is None: raise ValueError('missing offset')
    return v.astimezone(ZONE)

def safe_sum(xs):
    xs=list(xs)
    return round(sum(xs),8) if xs and None not in xs else None

def ratio(a,b):
    return round(a/b,8) if a is not None and b is not None and b>0 else None

def legacy(h):
    # Explicitly restricted adapter: deployment timestamp is the only available period anchor.
    if h.get('reportedEffectiveEWU') is not None or h.get('published',{}).get('confirmed') is not True:
        raise ValueError('not a historical verified Git comparison')
    files=h['files']
    m={'commits':h['commits'],'features':h.get('verifiedFeatures'),
       'added':safe_sum(f['additions'] for f in files),'deleted':safe_sum(f['deletions'] for f in files)}
    for k in ('added','modified','removed'):
        m['files_'+('deleted' if k=='removed' else k)]=sum(f['status']==k for f in files)
    return dict(schema='ewu-1.1',id=h['roundId'],baseline=h['baseline'],current=h['current'],
                start=None,end=h['finishedAt'],metrics=m,commits=[h['current']] if m['commits']==1 else None,
                quality={},deployment={'status':'published'},tasks=[],agents=[])

def normalize(v):
    screen(v)
    hist='roundId' in v and 'finishedAt' in v and 'schema' not in v
    if hist: v=legacy(v)
    if v.get('schema')!='ewu-1.1': raise ValueError('unsupported report schema')
    for key in ('current','baseline'):
        if not SHA.fullmatch(v[key]): raise ValueError('expected full Git hash')
    end=stamp(v['end']); start=stamp(v['start']) if v['start'] else None
    if start and end<start: raise ValueError('negative reporting interval')
    m={k:num(v['metrics'].get(k)) for k in METRICS}
    q=v.get('quality') or {}; quality={}
    for k in ('visual','functionality','performance'):
        x=q.get(k) or {}
        quality[k]={j:num(x.get(j)) for j in ('before','after')}
        if k=='performance':
            quality[k].update(name=label(x.get('name')),unit=label(x.get('unit')),
                              lower_better=x.get('lower_better') if type(x.get('lower_better')) is bool else None)
    agents=[dict(id=label(a['id']),name=label(a.get('name')),status=label(a.get('status')),seconds=num(a.get('seconds'))) for a in v.get('agents') or []]
    if len({a['id'] for a in agents})!=len(agents): raise ValueError('duplicate agent')
    tasks=[]
    for t in v.get('tasks') or []:
        task={k:label(t.get(k)) for k in ('id','module','kind','outcome')}
        task.update({k:num(t.get(k)) for k in ('base','score','ewu')})
        authors=t.get('authors') or ([t['agent_id']] if t.get('agent_id') else [])
        if not isinstance(authors,list): raise ValueError('invalid authors')
        task['authors']=sorted({label(a) for a in authors if a})
        task['accepted']=t.get('accepted') is True
        if task['accepted']:
            if task['base'] is None or not task['outcome'] or task['base']<0 or task['score'] is None or not 0<=task['score']<=100 or task['ewu'] is None or not math.isclose(task['ewu'],task['base']*task['score']/100,abs_tol=.005001):
                raise ValueError('invalid accepted EWU')
        elif task['ewu'] not in (0,None): raise ValueError('unaccepted EWU')
        tasks.append(task)
    if len({t['id'] for t in tasks})!=len(tasks): raise ValueError('duplicate task')
    if m['effective_ewu'] is not None and not math.isclose(m['effective_ewu'],sum(t['ewu'] or 0 for t in tasks),abs_tol=.005001):
        raise ValueError('inconsistent EWU total')
    dep=v.get('deployment') or {}
    commits=v.get('commits')
    if commits is not None and (not isinstance(commits,list) or any(not SHA.fullmatch(c) for c in commits) or len(set(commits))!=len(commits)):
        raise ValueError('invalid commits')
    return dict(id=label(v['id']),start=start.isoformat() if start else None,end=end.isoformat(),
                baseline=v['baseline'],current=v['current'],day=end.date().isoformat(),
                week=(end.date()-dt.timedelta(days=end.weekday())).isoformat(),month=end.strftime('%Y-%m'),
                historical=hist,metrics=m,quality=quality,agents=agents,tasks=tasks,commits=commits,
                deployment=dict(status=label(dep.get('status')),environment=label(dep.get('environment')),attempts=num(dep.get('attempts')),successes=num(dep.get('successes')),completed=num(dep.get('completed'))))

def summary(rows):
    m={k:None for k in METRICS}
    if len(rows)==1: m.update(rows[0]['metrics'])
    else:
        # Different inputs may be stacked or branched. Never count overlapping Git diffs twice.
        sets=[r['commits'] for r in rows]
        if all(s is not None for s in sets):
            commits=[c for s in sets for c in s]
            m['commits']=len(set(commits)) if rows else None
            if len(set(commits))==len(commits):
                for k in ('churn','churn_added','churn_deleted'):m[k]=safe_sum(r['metrics'][k] for r in rows)
        if all(r['start'] for r in rows):
            spans=sorted((stamp(r['start']),stamp(r['end'])) for r in rows)
            if all(a[1]<=b[0] for a,b in zip(spans,spans[1:])):
                m['seconds']=safe_sum(r['metrics']['seconds'] for r in rows)
        for k in ('base_ewu','effective_ewu','features','refactors','bugs_fixed','renders','screenshot_audits','agent_tasks','agent_seconds'):
            m[k]=safe_sum(r['metrics'][k] for r in rows)
        denom=m['seconds']
        m['ewu_per_hour']=ratio(m['effective_ewu'],denom/3600 if denom else None)
        # Attempts can include pending attempts; numeric ratio cannot be pooled reliably.
        if all('completed' in r['deployment'] for r in rows):
            m['deploy_success_rate']=ratio(*(safe_sum(r['deployment'][k] for r in rows) for k in ('successes','completed')))
    return dict(rounds=len(rows),ids=[r['id'] for r in rows],metrics=m,
                scored_rounds=sum(r['metrics']['effective_ewu'] is not None for r in rows),
                observed_ewu=safe_sum(r['metrics']['effective_ewu'] for r in rows if r['metrics']['effective_ewu'] is not None),
                repeated_outcomes=sum(t['duplicate'] for r in rows for t in r['tasks']))

def groups(rows,dimension):
    result={}
    for row in rows:
        def entry(k):
            return result.setdefault(k,dict(ids=[],tasks=0,accepted=0,shared=0,credits=[],assignments=[]))
        if dimension=='agent':
            for a in row['agents']:
                if not a['id']: raise ValueError('missing agent ID')
                d=entry(a['id'])
                d['assignments'].append(dict(round=row['id'],**a))
                d['ids'].append(row['id'])
        for t in row['tasks']:
            keys=[t['module'] or '未归属'] if dimension=='module' else t['authors'] or ['未归属']
            for k in keys:
                g=entry(k)
                if row['id'] not in g['ids']: g['ids'].append(row['id'])
                g['tasks']+=1
                g['shared']+=int(len(t['authors'])>1)
                g['accepted']+=int(t['accepted'] and not t['duplicate'])
                g['credits'].append(t['credit']/len(keys) if t['credit'] is not None else None)
    for g in result.values():
        g['effective_ewu']=safe_sum(g.pop('credits'))
        g['seconds']=safe_sum(a['seconds'] for a in g['assignments']) if len(g['assignments'])==len(g['ids']) else None
    return result

def aggregate(reports):
    unique={}
    for obj in reports:
        r=normalize(obj)
        if not r['id'] or (r['id'] in unique and r!=unique[r['id']]): raise ValueError('missing/conflicting round ID')
        unique[r['id']]=r
    rows=sorted(unique.values(),key=lambda r:(stamp(r['end']),r['id']))
    if not rows: raise ValueError('no audited reports found')
    seen=set()
    for r in rows:
        m=r['metrics'];r['as_reported_ewu']=m['effective_ewu']
        for t in r['tasks']:
            t['duplicate']=t['accepted'] and t['outcome'].casefold() in seen
            if t['accepted']: seen.add(t['outcome'].casefold())
            t['credit']=None if m['effective_ewu'] is None else (t['ewu'] if t['accepted'] and not t['duplicate'] else 0)
        if any(t['duplicate'] for t in r['tasks']):
            unique_accepted=[t for t in r['tasks'] if t['accepted'] and not t['duplicate']]
            m['base_ewu']=sum(t['base'] for t in unique_accepted)
            m['features']=sum(t['kind'] in ('feature','system') for t in unique_accepted)
            m['bugs_fixed']=sum(t['kind']=='bug' for t in unique_accepted)
            m['refactors']=sum(t['kind']=='refactor' for t in unique_accepted)
            m['modules']=len({t['module'] for t in unique_accepted})
            for k in ('effective_lines','effective_files','bug_fix_rate','retention'):m[k]=None
            m['effective_ewu']=safe_sum(t['credit'] for t in r['tasks'])
            m['ewu_per_hour']=ratio(m['effective_ewu'],m['seconds']/3600 if m['seconds'] else None)
    out={'schema':'ewu-dashboard-1.1','timezone':'UTC+08:00','week_start':'Monday','attribution':'round_end',
         'round':rows,'all':summary(rows),'module':groups(rows,'module'),'agent':groups(rows,'agent')}
    for key in ('day','week','month'):
        buckets=collections.defaultdict(list)
        for r in rows: buckets[r[key]].append(r)
        out[key]={k:summary(rs) for k,rs in buckets.items()}
    return out

def publish(data,target):
    dest=target.resolve()
    def is_checkout(d):
        marker=d/'.git'
        return marker.is_file() or (marker.is_dir() and (marker/'HEAD').is_file())
    if any(is_checkout(d) or d.name.lower() in {'site','www','wwwroot','dist','public','build','public_html','htdocs'} for d in [dest,*dest.parents]):
        raise ValueError('choose a private, non-web directory outside any repository')
    dest.mkdir(mode=0o700,parents=True,exist_ok=True)
    if dest.stat().st_mode&0o077: raise ValueError('output directory must be owner-only (0700)')
    raw=json.dumps(data,ensure_ascii=False,allow_nan=False,indent=2)
    page=Path(__file__).with_name('template.html').read_text(encoding='utf8').replace('@@DATA@@',raw.replace('<','\\u003c').replace('>','\\u003e').replace('&','\\u0026'))
    for name,text in [('aggregate.json',raw),('index.html',page)]:
        with tempfile.NamedTemporaryFile(dir=dest,mode='w',encoding='utf8',delete=False) as tmp: tmp.write(text+'\n')
        os.replace(tmp.name,dest/name)

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--input',type=Path,required=True,action='append')
    p.add_argument('--out',type=Path,required=True)
    args=p.parse_args()
    paths=[f for path in args.input for f in (sorted(path.glob('*.json')) if path.is_dir() else [path])]
    try:
        data=aggregate(json.loads(f.read_text(encoding='utf8')) for f in paths)
        publish(data,args.out)
    except OSError as e:
        p.error('report I/O error: '+str(e.strerror))
    except (KeyError,ValueError,TypeError,OverflowError,AttributeError):
        p.error('invalid, sensitive or contradictory reports, or unsafe output directory; see README')
    print('EWU 1.1:',len(data['round']),'rounds; local aggregate.json + index.html')
if __name__=='__main__': main()
