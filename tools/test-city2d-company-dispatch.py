"""Boot a live isolated world, fulfill one actual supply order, verify owner displays."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base=os.environ['CITY_URL']
assert base.startswith('http://127.0.0.1:')
out=Path(os.getenv('LIFE_DIR','/tmp/xile-company-dispatch-shots'))
out.mkdir(parents=True,exist_ok=True)
buyer_name,seller_name='桂香卫生站','晨曦面包社'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    seller=browser.new_page(viewport={'width':1240,'height':820})
    buyer=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    employee=browser.new_page(viewport={'width':1240,'height':820})
    def post(p,request,path=''):
        r=p.request.post(base+'/api/world/society'+path,data=request,headers={'origin':base,'content-type':'application/json'})
        assert r.ok,(request,r.text())
        return r.json()
    def press(p,x):
        (x.tap if p==buyer else x.click)()
    def company(p,firm):
        p.reload(wait_until='domcontentloaded')
        press(p,p.locator('#civic'))
        dialog=p.locator('#society')
        press(p,dialog.get_by_role('button',name='企业',exact=True))
        dialog.locator('section > select').first.select_option(str(firm))
        return dialog
    salary=lambda p:p.request.get(base+'/api/world/society').json()['account']['deposit']
    try:
        for p in [seller,buyer,employee]:
            p.set_default_timeout(22000)
            p.goto(base+'/open-world',wait_until='domcontentloaded')
        a=post(seller,{'type':'found','city':0,'sector':6,'name':seller_name,'request':'browser-inc-supplier'})
        left=next(i for i,f in enumerate(a['firms']) if f['name']==seller_name)
        mark=a['firms'][left]['sites'][0]
        a=post(buyer,{'type':'found','city':0,'sector':4,'name':buyer_name,'request':'browser-inc-buyer'})
        right=next(i for i,f in enumerate(a['firms']) if f['name']==buyer_name)
        post(buyer,{'type':'contract','firm':right,'source':left,'request':'browser-inc-contract'})
        post(employee,{'type':'apply','firm':left,'role':0,'request':'browser-inc-apply'})
        building=employee.evaluate("(site) => import('/city2d-jobs.js').then(m=>m.frontage(0,site).id)",mark)
        post(employee,{'room':building+':1','x':166,'y':236},'/presence')
        post(employee,{'type':'start','request':'browser-inc-start'})
        post(employee,{'type':'duty','request':'browser-inc-duty'})
        balances=[salary(p) for p in [seller,buyer,employee]]
        response=post(employee,{'type':'deliver','firm':right,'request':'browser-inc-dispatch'})
        assert response['me']['work']['delivered']
        assert [salary(p) for p in [seller,buyer,employee]]==balances
        supply=company(seller,left)
        expect(supply.get_by_text('供货收据',exact=True)).to_be_visible()
        expect(supply.get_by_text('公司收款 +30 元',exact=False)).to_be_visible()
        seller.screenshot(path=out/'desktop-company-sent.png')
        receipt=company(buyer,right)
        expect(receipt.get_by_text('公司支出 −32 元',exact=False)).to_be_visible()
        buyer.screenshot(path=out/'touch-company-received.png')
        expect(company(employee,left).get_by_text('供货收据',exact=True)).to_have_count(0)
        print('confirmed actual firm delivery; desktop seller and touch buyer see different private receipts, employee does not')
    except Exception:
        for label,p in [('seller',seller),('buyer',buyer),('employee',employee)]:
            p.screenshot(path=out/(label+'-error.png'))
        raise
    finally:
        browser.close()
