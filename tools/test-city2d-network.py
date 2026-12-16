"""Drive the nine entire city spines in Chromium. No teleport between their ends."""
import os,time
from playwright.sync_api import sync_playwright
plans=[('学林路 中央大道 文昌东路',-30),('西港路 船坞大道 临港路',130),('茶山路 湖心大道 松泉路',52)]
def origin(j):
    return 720*j-(160 if j>0 else 0)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1200,'height':820})
    p.set_default_timeout(25000)
    issues=[]
    p.on('pageerror',lambda e:issues.append(str(e)))
    p.goto(os.getenv('CITY_URL','http://127.0.0.1:3020')+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#game[data-near=home]')
    def hit(label):
        p.locator('#transport').get_by_role('button',name=label,exact=True).first.click()
    def shot(name):
        if os.getenv('ART_CHECK'):p.screenshot(path='/tmp/axis-'+name+'.png')
    def drive(south,limit):
        p.click('#mobility');hit('私家车');hit('驶向南方' if south else '驶向北方')
        p.wait_for_selector('#game[data-car=true]')
        # Rotate the actual input vector to keep the route in world coordinates.
        yaw=sequence%4 if os.getenv('TURN_CHECK') else 0
        p.keyboard.press('x')
        for _ in range(yaw*4):p.keyboard.press('c')
        p.wait_for_selector(f'#game[data-yaw="{yaw*4}"]')
        key=['ArrowDown','ArrowLeft','ArrowUp','ArrowRight'][(yaw+(0 if south else 2))%4]
        p.keyboard.down(key)
        old=int(p.get_attribute('#game','data-y'))
        X=int(p.get_attribute('#game','data-x'))
        tunnel=False
        while True:
            p.wait_for_timeout(1250 if tunnel or not south else 180)
            y=int(p.get_attribute('#game','data-y'))
            assert abs(int(p.get_attribute('#game','data-x'))-X)<2
            if not tunnel and p.get_attribute('#game','data-tunnel')=='true':
                shot(name+'-underpass')
                tunnel=True
            if (y>=limit if south else y<=limit):break
            if old==y:
                p.wait_for_timeout(1250)
                if int(p.get_attribute('#game','data-y'))==old:
                    shot(name+'-blocked')
                    raise AssertionError((name,y,issues))
            old=y
        p.keyboard.up(key)
        shot(name+('-south' if south else '-north'))
        p.click('#vehicle')
        if south:assert tunnel,name
        assert not issues,issues
        print(name,'south' if south else 'north',y,'at',round(time.monotonic()-start,1),flush=True)
    start=time.monotonic()
    sequence=0
    for names,top in plans:
        for name in names.split():
            sequence+=1
            p.click('#mobility');hit('轨道交通');hit('南北 · '+name)
            p.wait_for_selector('#game:not([data-passenger])',timeout=180000)
            shot(name+'-street')
            drive(False,origin(top)+150)
            drive(True,origin(top+60)-140)
    b.close()
