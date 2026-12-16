"""Read a fetched handoff snapshot, validate it, or append one evidenced event."""
from pathlib import Path
import json,sys,datetime,uuid
root=Path(__file__).resolve().parent
def load(name):
    return json.loads((root/(name+'.json')).read_text())
def require(condition,message):
    if not condition:raise SystemExit(message)
teams={t['id']:t for t in load('TEAM_REGISTRY')['teams']}
book=load('TASK_REGISTRY')
tasks={t['id']:t for t in book['tasks']}
require(len(teams)==6 and len(tasks)==len(book['tasks']),'团队或任务编号异常')
require(set(load('MODULE_OWNERSHIP')['owners'])==set(teams),'属主缺失')
require({e['task'] for e in load('DEPENDENCY_GRAPH')['tasks']}==set(tasks),'依赖表不匹配')
for team,row in teams.items():
    require(len(set(row['queue']))>=6 and all(tasks[k]['team']==team for k in row['queue']),'任务归属异常')
    require(any(all(k in f.read_text() for k in row['queue'][:6]) for f in root.glob('0[1-6]*.md')),'岗位缺失')
events=load('DISPATCH_LOG')['events']
seen=set()
def apply(e):
    require(e['id'] not in seen and e['task'] in tasks and e['by'] in teams,'重复事件或未知任务')
    seen.add(e['id'])
    t=tasks[e['task']]
    require(e['by'] in ('SHARK',t['team']) and e['evidence'].strip(),'团队或证据有误')
    expected=t.get('lastEvent')
    require(e['previous']==expected,
            f"事件版本冲突，请拉取重核：{e['task']} / {e['id']}；"
            f"应接 {expected!r}，实接 {e['previous']!r}")
    state=e['state']
    if state in ('已发送','已送达','发送失败'):
        t['delivery']=state
    else:
        require(state in book['states'],'非法状态')
        if state in ('已整合','已验收','已发布'):
            require(e['by']=='SHARK','仅 SHARK 登记整合与发布')
        t['state']=state
    t['lastEvent']=e['id']
    t['evidence'].append(e['evidence'])
for e in events:apply(e)
if len(sys.argv)>1 and sys.argv[1]=='record':
    require(len(sys.argv)==6,'record 团队 任务 状态 证据')
    _,_,by,key,status,proof=sys.argv
    e=dict(id=uuid.uuid4().hex,by=by,task=key,state=status,evidence=proof,previous=tasks.get(key,{}).get('lastEvent'),at=datetime.datetime.now(datetime.timezone.utc).isoformat())
    apply(e)
    log=load('DISPATCH_LOG')
    log['events'].append(e)
    (root/'DISPATCH_LOG.json').write_text(json.dumps(log,ensure_ascii=False,indent=2)+'\n')
else:
    team=sys.argv[1] if len(sys.argv)>1 else None
    require(team is None or team in teams,'未知团队')
    for t in tasks.values():
        if team in (None,t['team']):print(t['id'],t['priority'],t['state'],t['delivery'],t['goal'],t['evidence'][-1:])
