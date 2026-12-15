"""Render every chassis at the same paint, then drive it via the actual garage."""
import base64,os,uuid
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1180,'height':840})
    errors=[]
    p.set_default_timeout(27000)
    p.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
    p.goto(os.getenv('CITY_URL','http://127.0.0.1:3035')+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#game[data-near=home]')
    items=p.evaluate("""async()=>{
     const {specialPermit,fleet,modelGroup,stockPaint,colors}=await import('/city2d-fleet.js');
     const {automobile}=await import('/city2d-vehicles.js');
     const {workingKits,catalog}=await import('/city2d-catalog.js');
     const b=document.createElement('canvas');b.width=180;b.height=130;
     const c=b.getContext('2d',{willReadFrequently:true});
     const out=new Set(),same=new Set();
     const sheet=document.createElement('canvas');sheet.width=7*194;sheet.height=18*133;
     const s=sheet.getContext('2d');
     s.textAlign='center';s.font='bold 14px system-ui';
     const results=[];
     for(const [i,[name,,,,style]] of fleet.entries()){
      const col=i%7*194,row=Math.floor(i/7)*133;
      const work=workingKits.includes(catalog[style]?.kit);
      s.fillStyle=(i%2)?'#f7f2dc':'#e3edd4';s.fillRect(col,row,194,133);
      for(const angle of [0,Math.PI/2,-1.94,.58]){
       c.clearRect(0,0,180,130);
       automobile(c,90,84,angle,'#357c89',false,style,{time:320});
       if(angle===.58){
        const key=b.toDataURL();
        if(same.has(key))throw Error('duplicate shape '+style);
        same.add(key);
        c.clearRect(0,0,180,130);
        automobile(c,90,84,angle,colors[stockPaint(i)],false,style,{time:320});
        s.drawImage(b,col+7,row-3);
       }
       const data=c.getImageData(0,0,180,130).data;
       let n=0;
       for(let j=3;j<data.length;j+=4)if(data[j])n++;
       if(n<600)throw Error('empty '+style);
       out.add(style)
      }
      s.fillStyle='#214139';s.fillText(name,col+97,row+118);
      results.push([name,style,modelGroup(i),work,specialPermit(i)])
     }
     window.contactSheet=sheet.toDataURL().split(',')[1];
     return results
    }""")
    assert len(items)>=100
    Path('/tmp/catalog.png').write_bytes(base64.b64decode(p.evaluate('window.contactSheet')))
    print('Unique rendered models',len(items),'x four angles',flush=True)
    if os.getenv('SHEET_ONLY'):
        b.close()
        raise SystemExit()
    sector=branch=None
    url=os.environ['CITY_URL']
    def post(action,**args):
        res=p.request.post(url+'/api/world/society',headers={'Origin':url},data=dict(type=action,request=str(uuid.uuid4()),**args))
        assert res.ok,res.text()[:130]
    for i,(title,style,group,works,required) in enumerate(items):
        if required and not (sector!=None and sector==required.get('sector') or branch!=None and branch==required.get('branch')):
            if 'sector' in required:
                sector=required['sector']
                post('apply',firm=sector,role=0)
            else:
                if branch!=None:post('resign')
                branch=required['branch']
                post('enlist',city=0,branch=branch,role=0)
            p.reload()
            p.wait_for_selector('#pocket')
        if i==66:p.set_viewport_size({'width':390,'height':830})
        p.click('#mobility')
        p.locator('#transport nav').get_by_role('button',name='私家车',exact=True).click()
        sel=p.locator('#transport .catalog select')
        if sel.input_value()!=str(group):sel.select_option(str(group))
        p.locator('#transport button[data-model="'+style+'"]').click()
        p.wait_for_selector('#transport canvas[data-model="'+style+'"]')
        if works:p.click('#transport button:has-text("演示作业")')
        if i in [15,66,78,91,100,115]:p.screenshot(path='/tmp/vehicle-'+str(i)+'.png')
        p.click('#transport button:has-text("调车并驾驶")')
        p.wait_for_selector('#game[data-car=true][data-model="'+style+'"]')
        if works:
            p.click('#operate')
            p.wait_for_selector('#game[data-working=true]')
        x=int(p.get_attribute('#game','data-x'))
        p.keyboard.down('ArrowRight')
        p.wait_for_function('Number(game.dataset.x)>'+str(x+13))
        p.keyboard.up('ArrowRight')
        assert p.get_attribute('#game','data-working')=='false'
        p.click('#vehicle')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors,errors
        print(i+1,title,'ok',flush=True)
    b.close()
