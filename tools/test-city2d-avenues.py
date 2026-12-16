"""Drive all 432 blocks of the six wide roads and both ends of their tapers."""
import os,time
from playwright.sync_api import sync_playwright
plans=[(60,'杏林广场','文昌快速路'),(360,'海港会展中心','临海货运路'),(175,'松溪花园','环湖公路')]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':980,'height':720})
    p.set_default_timeout(25000)
    issues=[]
    p.on('pageerror',lambda e:issues.append(str(e)))
    p.goto(os.getenv('CITY_URL','http://127.0.0.1:3035')+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#game[data-near=home]')
    def hit(label):
        p.locator('#transport').get_by_role('button',name=label,exact=True).first.click()
    start=time.monotonic()
    sequence=0
    for left,station,express in plans:
        for title in ['直达'+station,'六车道 · '+express]:
            p.click('#mobility');hit('轨道交通');hit(title)
            p.wait_for_selector('#game:not([data-passenger])',timeout=180000)
            p.click('#mobility');hit('私家车');hit('驶向西方')
            p.wait_for_selector('#game[data-car=true]')
            sequence+=1
            yaw=sequence%4 if os.getenv('TURN_CHECK') else 0
            p.keyboard.press('x')
            for _ in range(yaw*4):p.keyboard.press('c')
            p.wait_for_selector(f'#game[data-yaw="{yaw*4}"]')
            east=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'][yaw]
            west=['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'][yaw]
            p.keyboard.down(west)
            try:
                p.wait_for_function('Number(game.dataset.x)<'+str(left*840-410),timeout=40000)
            except Exception:
                p.screenshot(path='/tmp/artery-west.png')
                print(title,p.evaluate('({...game.dataset})'),issues,flush=True)
                raise
            print('West exit passed',title,flush=True)
            p.keyboard.up(west)
            p.click('#vehicle')
            # Start on the ordinary, two-lane street. No direct trips after this.
            p.click('#vehicle')
            p.wait_for_selector('#game[data-car=true]')
            p.keyboard.down(east)
            last=0
            while True:
                p.wait_for_timeout(1700)
                x=int(p.get_attribute('#game','data-x'))
                if x==last:
                    p.screenshot(path='/tmp/artery-blocked.png')
                    raise AssertionError((title,x,p.get_attribute('#game','data-y'),issues))
                if x>(left+72)*840+165:break
                last=x
            p.keyboard.up(east)
            p.click('#vehicle')
            print(title,'both tapers and 72 blocks passed at',round(time.monotonic()-start,1),flush=True)
            assert not issues,issues
    b.close()
