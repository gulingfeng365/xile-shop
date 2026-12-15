"""Visible geometry and input checks. Use an isolated local server."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1280,'height':850})
    issues=[]
    p.on('pageerror',lambda e:issues.append(str(e)))
    p.set_default_timeout(8000)
    p.goto(os.getenv('CITY_URL','http://localhost:3000')+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#game[data-near=home]')
    def hit(label):
        p.locator('#transport').get_by_role('button',name=label,exact=True).click()
    def shot(name):
        if os.getenv('ART_CHECK'):p.screenshot(path='/tmp/auto-'+name+'.png')
    models=['海蓝轿车','云雀小车','山野越野车','远行旅行车','松果面包车','云埠小货车']
    for i,model in enumerate(models):
        if i==3:p.set_viewport_size({'width':375,'height':820})
        p.click('#mobility')
        hit('私家车')
        hit(model)
        hit(['蓝','橙','绿','黄','红','米白'][i])
        screen=p.locator('#transport canvas')
        for caption in ['正面','侧面','车尾','斜前']:
            hit(caption);p.wait_for_timeout(120)
            if os.getenv('ART_CHECK'):screen.screenshot(path='/tmp/render-'+str(i)+'-'+caption+'.png')
        shot('garage'+str(i))
        bounds=screen.bounding_box()
        p.mouse.move(bounds['x']+3,bounds['y']+20)
        p.mouse.down();p.mouse.move(bounds['x']+bounds['width']*.45,bounds['y']+20);p.mouse.up()
        assert float(screen.get_attribute('data-angle'))>2
        hit('调车并驾驶')
        p.wait_for_selector('#game[data-car=true]')
        p.click('#headlamp');p.click('#horn')
        start=int(p.get_attribute('#game','data-x'))
        p.keyboard.down('ArrowRight')
        p.wait_for_function('Number(game.dataset.x)>'+str(start+60))
        p.keyboard.up('ArrowRight')
        p.click('#jump')
        p.click('#reverse')
        end=int(p.get_attribute('#game','data-x'))
        p.keyboard.down('ArrowRight')
        p.wait_for_function('Number(game.dataset.x)<'+str(end-35))
        p.keyboard.up('ArrowRight')
        p.click('#jump');p.click('#reverse')
        shot('street'+str(i))
        p.click('#vehicle')
        p.wait_for_selector('#game[data-car=false]')
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not issues,issues
        print(model,'ok',flush=True)
    b.close()
