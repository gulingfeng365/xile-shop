from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
    for name in ['legacy-panel.html','bureau-v1.html']:
        page=b.new_page(viewport={'width':1280,'height':800})
        page.on('pageerror',lambda e: print(str(e)[:250]))
        page.on('console',lambda m: print(m.type,m.text[:215]))
        page.route('https://browser-check.invalid/**',lambda route: route.fulfill(content_type='text/html; charset=utf-8',body=Path('/workspace/scratch',name).read_text()) if route.request.url.endswith('.html') else route.abort())
        page.goto('https://browser-check.invalid/'+name)
        if name=='legacy-panel.html':
            page.wait_for_timeout(1500)
        print(page.locator('body').inner_text()[:250])
        if page.locator('#result').count():
            print("legacy",page.locator('#result').text_content()[:350])
        page.close()
    b.close()
