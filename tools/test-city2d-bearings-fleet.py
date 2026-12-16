"""Exercise actual canvas renderers after loading the walking map."""
from playwright.sync_api import sync_playwright
import os,base64
from pathlib import Path
out=Path(os.getenv('LIFE_DIR','/tmp'))/'world'
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1280,'height':844})
    p.goto(os.environ['CITY_URL']+'/life')
    p.click('[href="/city2d"]')
    p.wait_for_selector('#game[data-near=home]')
    result=p.evaluate("""async()=>{
      const {automobile,transitVehicle,transitSize,models}=await import('/city2d-vehicles.js');
      const {fleet}=await import('/city2d-fleet.js');
      const c=document.createElement('canvas'),board=document.createElement('canvas');
      c.width=240;c.height=220;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      const selected=['sedan','suv','truck','fire','公交','有轨电车','高铁','航空'];
      const bodies=[...new Set(fleet.map(q=>q[4]))];
      if(!bodies.includes('fire'))selected[3]=bodies[bodies.length-1];
      board.width=1960;board.height=selected.length*126+76;
      const b=board.getContext('2d'),bad=[];
      b.fillStyle='#fff8e8';b.fillRect(0,0,board.width,board.height);
      b.fillStyle='#204940';b.font='bold 27px sans-serif';b.fillText('银杏路   /   车辆转向',20,40);
      b.font='17px sans-serif';
      for(let i=0;i<16;i++)b.fillText((i*22.5)+'°',151+i*112,68);
      const t=performance.now();
      for(const id of [...bodies,...Object.keys(transitSize)]){
       const hashes=new Set(),type=transitSize[id],row=selected.indexOf(id);
       if(row>=0){
        b.fillStyle=row%2?'#ebe6d3':'#f7efd9';b.fillRect(0,76+row*126,1960,126);
        b.fillStyle='#204940';b.fillText(fleet.find(q=>q[4]===id)?.[0]||id,14,146+row*126,110)
       }
       for(let i=0;i<16;i++){
        ctx.clearRect(0,0,c.width,c.height);ctx.save();
        const a=i*Math.PI/8,scale=type?Math.min(.95,200/(type[0]+type[1]*.35)):Math.min(1.7,93/models[id][0],135/models[id][3]);
        ctx.translate(120,130);ctx.scale(scale,scale);
        if(type)transitVehicle(ctx,0,0,a,id,'#22767a',260);
        else automobile(ctx,0,0,a,['#3375aa','#b25633','#48846a','#be4335'][Math.max(0,row)],false,id,{time:260});
        ctx.restore();
        let hash=0,ink=0;
        const pix=new Uint32Array(ctx.getImageData(0,0,240,220).data.buffer);
        for(const v of pix){if(v)ink++;hash=Math.imul(hash^v,16777619)}
        if(ink<100)bad.push([id,i,'empty']);
        hashes.add(hash);
        if(row>=0)b.drawImage(c,132+112*i,83+126*row,117,109)
       }
       if(hashes.size!==16)bad.push([id,hashes.size])
      }
      return {marks:16*(bodies.length+Object.keys(transitSize).length),models:bodies.length,transit:Object.keys(transitSize).length,ms:performance.now()-t,bad,data:board.toDataURL()}
    }""")
    (out/'fleet.png').write_bytes(base64.b64decode(result.pop('data').split(',')[1]))
    print(result,flush=True)
    assert not result['bad'],result
    browser.close()
