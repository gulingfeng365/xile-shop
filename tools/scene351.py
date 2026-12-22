import json,os,subprocess
from playwright.sync_api import sync_playwright
with subprocess.Popen(['node','tools/scene351.mjs'],env=dict(os.environ,CITY_NATIONAL='1'),stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as db,sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox'])
 pages=[b.new_page(viewport={'width':390,'height':844},is_mobile=True) for i in range(2)]
 def handle(r,i):
  db.stdin.write(json.dumps([i,op])+'\n');db.stdin.flush()
  data=db.stdout.readline()
  if not data:return r.abort()
  status,view=json.loads(data)
  r.fulfill(status=status,json=view)
 for i,p in enumerate(pages):
  p.route('https://trial.invalid/api/world/society',lambda r,request,i=i:handle(r,i))
 for op in ['initial','advance','stale','life']:
  for i,p in enumerate(pages):
   res=p.goto('https://trial.invalid/api/world/society')
   row=res.json()
   if op in ('initial','advance'):
    assert res.ok and row['me']['cid']=='trial-'+str(i) and row['trafficClock']['rate']==1.5
    assert row['trafficClock']['motionMs']==(10000 if op=='initial' else 11000)
   else:assert res.status==409
   print(i,op,res.status)
 b.close()
