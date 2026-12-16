"""Visit graded campuses across the national map at shared clock speed."""
import os,time,subprocess,json
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('LIFE_DIR','/tmp/campus'))
out.mkdir(exist_ok=True,parents=True)
route=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {schools} from './site/city2d-schools.js';
import {travelKm} from './site/city2d-nation.js';
import {coreX,coreY,streetTop} from './site/city2d-grid.js';
let x=coreX+160,y=coreY+200,list=schools.filter(q=>!q.stage&&q.grade===(q.city+Number(process.env.GRADE_OFFSET||0))%3),order=[];
while(list.length){
 list.sort((a,b)=>travelKm(x,y,a)-travelKm(x,y,b));
 const q=list.shift();
 order.push({...q,seconds:Math.ceil(travelKm(x,y,q)*1.2)});
 x=q.i*840+180;y=streetTop(q.j)+320
}
console.log(JSON.stringify(order))
"""],env={**os.environ,'CITY_NATIONAL':'1'}))
print('Projected travel seconds',sum(q['seconds'] for q in route),flush=True)
start=time.monotonic()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    p.set_default_timeout(30000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(os.environ['CITY_URL']+'/open-world')
    p.wait_for_timeout(2300)
    dialog=p.locator('#society')
    try:
        for q in route[:int(os.getenv('COUNT','63'))]:
            p.tap('#civic')
            dialog.get_by_text('学业',exact=True).tap()
            p.select_option('#society form select',str(q['city']))
            dialog.get_by_text(q['name']+' · '+q['rank'],exact=True).wait_for()
            dialog.get_by_text('查看校址',exact=True).nth(q['grade']).tap()
            p.wait_for_selector('#game[data-near="'+q['id']+'"]',timeout=(q['seconds']+150)*1000)
            p.wait_for_timeout(900)
            if os.getenv('CHECK_LIBRARY'):
                start_angle=int(p.get_attribute('#game','data-yaw'))
                angles=set()
                for k in range(16):
                    angles.add(int(p.get_attribute('#game','data-yaw')))
                    p.tap('#turnRight')
                    p.wait_for_function('(k)=>+game.dataset.yaw===k',arg=(start_angle+k+1)%16)
                assert len(angles)==16
                sample=p.evaluate('''() => new Promise(resolve=>{
                  const start=performance.now();
                  const frames=new Set();
                  function read(){
                    frames.add(game.dataset.railPhase);
                    const dt=performance.now()-start;
                    if(dt<3000)return requestAnimationFrame(read);
                    resolve({fps:Math.round(frames.size*10000/dt)/10,people:+game.dataset.people,heap:Math.round((performance.memory?.usedJSHeapSize||0)/1048576)})
                  }
                  read()
                })''')
                print('paint',q['city'],json.dumps(sample),flush=True)
                assert sample['fps']>0
            p.screenshot(path=out/('campus-'+str(q['city'])+'.png'))
            p.tap('#action')
            p.wait_for_selector('#game[data-floor="1"]')
            p.wait_for_timeout(600)
            assert p.get_attribute('#game','data-location')==q['id']
            if os.getenv('CHECK_LIBRARY'):
                def walk(key):
                    p.tap('#places [data-place='+key+']')
                    p.wait_for_function('k=>game.dataset.near===k&&game.dataset.route==="idle"',arg=key)
                    p.tap('#action')
                for n in [2,3]:
                    walk('stairs')
                    p.wait_for_selector('#game[data-floor="'+str(n)+'"]')
                walk('shelf'+str(q['city']%4))
                p.wait_for_selector('#placeNote[open]')
                assert '书架' in p.inner_text('#title')
                p.keyboard.press('Escape')
                for n in [2,1]:
                    walk('exit')
                    p.wait_for_selector('#game[data-floor="'+str(n)+'"]')
            print(round(time.monotonic()-start),q['city'],q['name'],q['rank'],q['id'],flush=True)
            assert not errors,errors[:1]
            p.tap('#places [data-place=exit]')
            p.wait_for_function("game.dataset.near==='exit' && game.dataset.route==='idle'")
            p.tap('#action')
            p.wait_for_function("!game.dataset.floor")
    except Exception:
        print(p.inner_text('#status'),errors[:2],q,flush=True)
        p.screenshot(path=out/'error.png')
        raise
    finally:b.close()
