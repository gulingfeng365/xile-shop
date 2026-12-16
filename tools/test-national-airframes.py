"""Exercise production aircraft art across all 16 headings in Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.environ.get('LIFE_DIR','/tmp/flight'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1160,'height':800})
    p.goto(os.environ['CITY_URL']+'/open-world')
    print(p.evaluate("""async()=>{
      const {helicopter,jet}=await import('/city2d-jet.js');
      const sheet=document.createElement('canvas');
      sheet.width=1160;sheet.height=800;
      document.body.replaceChildren(sheet);
      const c=sheet.getContext('2d');
      const frame=document.createElement('canvas');
      frame.width=320;frame.height=244;
      const ctx=frame.getContext('2d',{willReadFrequently:true});
      const timings=[],seen=new Set();
      for(let n=0;n<16;n++)for(let model=0;model<4;model++){
        ctx.clearRect(0,0,320,244);ctx.save();ctx.translate(-62,53);
        const t=performance.now(),heading=n*Math.PI/8;
        if(model===3)jet(ctx,heading,0,false);
        else helicopter(ctx,250,model,heading,0,false);
        timings.push(performance.now()-t);
        ctx.restore();
        const pixels=ctx.getImageData(0,0,320,244).data;
        let hash=0,count=0;
        for(let k=3;k<pixels.length;k+=4){
          if(!pixels[k])continue;
          count++;hash=Math.imul(hash^pixels[k-3]^k,16777619);
          const x=(k>>2)%320,y=(k>>2)/320|0;
          if(!x||!y||x===319||y===243)throw Error('cropped '+[model,n])
        }
        if(count<2000||seen.has(hash))throw Error('blank or duplicated heading '+[model,n]);
        seen.add(hash);
        if(n%4===1){
          const x=(n>>2)*290,y=model*200;
          c.fillStyle=(model+(n>>2))%2?'#ffefd3':'#fff8e8';c.fillRect(x,y,290,200);
          c.drawImage(frame,x+1,y-9,288,220)
        }
      }
      timings.sort((a,b)=>a-b);
      return {unique:seen.size,medianMs:timings[32],p95Ms:timings[60]}
    }"""))
    p.locator('canvas').screenshot(path=out/'airframes.png')
    browser.close()
