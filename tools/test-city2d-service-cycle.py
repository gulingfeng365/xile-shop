"""Run with PORT=3039 in a fresh local test service. Observe 20 real 50x shifts."""
import time, uuid
import os
from playwright.sync_api import sync_playwright
url=os.getenv('CITY_URL','http://127.0.0.1:3039')
api=url+'/api/world/society'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    def actor():
        c=b.new_context(viewport={'width':1280,'height':840})
        c.request.get(url+'/city2d')
        return c
    def get(c):
        ans=c.request.get(api)
        assert ans.ok,ans.text()[:120]
        return ans.json()
    def do(c,action,**params):
        ans=c.request.post(api,headers={'Origin':url},data=dict(type=action,request=str(uuid.uuid4()),**params))
        assert ans.ok,(action,ans.text()[:130])
        return ans.json()
    people=[actor() for _ in range(6)]
    errors=[]
    for i,c in enumerate(people[:3]):
        do(c,'enlist',city=0,branch=i,role=[2,3,3][i])
    def capture(city,tick):
        p=people[1].new_page()
        p.set_default_timeout(12000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(url+'/life')
        p.click('[href="/city2d"]')
        p.wait_for_selector('#pocket')
        p.click('#civic')
        p.wait_for_selector('#society output:has-text("试玩银行")')
        p.locator('#society select').first.select_option(str(city))
        p.locator('#society button:text-is("货运站")').first.click() if p.locator('#society button:text-is("货运站")').count() else p.locator('#society .sectors button').nth(8).click()
        p.wait_for_selector('#game[data-near="district-'+str(city)+'-8"]')
        p.wait_for_timeout(800)
        p.screenshot(path='/tmp/front-'+str(city)+'-'+str(tick)+'.png')
        p.close()
    old=-1
    while True:
        v=get(people[1])
        k=v['tick']
        if k!=old:
            old=k
            q=v['services'][0]['call']
            if not q.get('result'):
                args={'city':0,'call':q['id']}
                if v['me']['unit']['role']==4 and q.get('priority') is None and q['progress'][2]<2:
                    do(people[1],'dispatch',team=2,**args)
                    if not get(people[2])['services'][0]['call'].get('mine'):
                        do(people[2],'decline',**args)
                for i,c in enumerate(people):
                    call=get(c)['services'][0]['call']
                    if not call.get('result') and not call.get('mine') and call['progress'][i%3]<2:
                        do(c,'assist',branch=i%3,**args)
            v=get(people[1])
            if v['me']['record'].get('1',0)>=3 and v['me']['unit']['role']!=4:
                v=do(people[1],'appoint')
            for city,q in enumerate(v['weather']):
                if q['until'] in [4,0,-1]:
                    capture(city,k)
            if k==0: capture(0,k)
            assert not errors,errors
            print('Shift',k,'crew',v['me']['unit']['role'],'merit',v['me']['record'],'weather',[q['sky'] for q in v['weather']],flush=True)
            if k>=20:break
        time.sleep(max(2,min(45,((k+1)*14400000-v['now'])/50000)))
    assert get(people[1])['me']['unit']['role']==4
    b.close()
