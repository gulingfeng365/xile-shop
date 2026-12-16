"""Compare real street renders at the same zoom and draw a common ground line."""
import os,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
base=os.getenv('CITY_URL','http://127.0.0.1:3220')
out=Path(os.getenv('SCALE_DIR','/tmp/r70/current'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1320,'height':880})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(base+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#game[data-near=home]')
    def shot(name):
        p.wait_for_timeout(600)
        p.locator('#game').screenshot(path=out/(name+'.png'),timeout=10000)
    shot('street')
    chart=p.evaluate("""async()=>{
      const {figure}=await import('/city2d-art.js');
      const {automobile,transitVehicle,tramSet}=await import('/city2d-vehicles.js');
      const {drawTraffic}=await import('/city2d-traffic.js');
      const sheet=document.createElement('canvas');sheet.width=1160;sheet.height=705;
      const c=sheet.getContext('2d');c.fillStyle='#f6f1dc';c.fillRect(0,0,sheet.width,sheet.height);
      c.textAlign='center';c.font='bold 16px system-ui';
      for(const y of [137,353]){
       c.fillStyle='#cec6a8';c.fillRect(20,y-18,1120,42);
       c.fillStyle='#69766f';c.fillRect(20,y-13,1120,33);
       c.fillStyle='#ffffce';for(let x=21;x<1135;x+=40)c.fillRect(x,y,17,2);
       c.fillStyle='#24483e';
       for(const [u,id,name] of [[76,'人','行人'],[181,'compact','小车'],[311,'sedan','轿车'],[453,'suv','越野车'],[600,'van','面包车'],[758,'truck','货车'],[978,'公交','城市公交']]){
        if(y===353&&u>=181)break;
        if(id==='人')figure(c,u,y,'#2d76a4');
        else if(id==='公交')drawTraffic(c,[{bus:true,x:u,y,angle:0,color:'#397459'}],500);
        else automobile(c,u,y,0,'#c35334',false,id);
        c.fillText(name,u,y+51)
       }
      }
      const x=362,y=353;
      if(tramSet)tramSet(c,x,y,1,'#ad4938',0,1);
      else for(const d of [-52,52]){
       c.save();c.translate(x+d,y);c.scale(.685,.68);
       transitVehicle(c,0,0,0,'有轨电车','#ad4938');c.restore()
      }
      c.fillText('有轨电车',x,y+51);
      figure(c,649,y,'#bd7033',0,true);
      transitVehicle(c,900,y,0,'地铁','#35658c');c.fillText('地铁单节',900,y+51);
      const {followTrain,deckHeight,projectedHeight}=await import('/city2d-terminal.js');
      const {groundPitch}=await import('/city2d-projection.js');
      const level=551;
      c.fillStyle='#cec6a8';c.fillRect(20,level-12,1120,24);
      c.save();c.orbit=Math.PI*2;c.translate(0,level);c.scale(1,groundPitch);
      figure(c,64,0,'#2d76a4');
      automobile(c,153,0,0,'#c35334',false,'sedan');
      transitVehicle(c,335,0,0,'公交','#397459');
      c.beginPath();c.rect(505,-200,632,440);c.clip();
      followTrain(c,{x:820,y:projectedHeight(c.orbit,deckHeight)/groundPitch,
          axis:0,distance:0,color:'#287574',surface:[[-310,310]]},transitVehicle);
      c.restore();
      c.fillStyle='#24483e';
      for(const [x,title] of [[64,'行人'],[153,'轿车'],[335,'公交'],[820,'高铁车头 · 含连接间距 25 米']])
        c.fillText(title,x,level+103);
      c.fillRect(508,678,120,2);c.fillText('5 米',661,684);
      return sheet.toDataURL().split(',')[1]
    }""")
    (out/'lineup.png').write_bytes(base64.b64decode(chart))
    p.click('#mobility')
    for title in ['轨道交通','直达杏林广场']:
        p.locator('#transport').get_by_role('button',name=title,exact=True).first.click()
    p.wait_for_selector('#transport:not([open])',state='attached',timeout=60000)
    shot('square')
    p.click('[data-place^=tram-]')
    p.wait_for_function("game.dataset.near.startsWith('tram-') && game.dataset.route==='idle'")
    p.wait_for_function('performance.now()%16000<1000',timeout=22000)
    shot('platform')
    p.set_viewport_size({'width':390,'height':844})
    shot('platform-mobile')
    p.set_viewport_size({'width':1320,'height':880})
    p.click('[data-place^=metro-]')
    p.wait_for_function("game.dataset.near.startsWith('metro-') && game.dataset.route==='idle'")
    p.click('#action')
    p.wait_for_function('performance.now()%16000<900',timeout=22000)
    shot('subway')
    assert not errors,errors
    b.close()
    print('Scale comparison captured at',out)
