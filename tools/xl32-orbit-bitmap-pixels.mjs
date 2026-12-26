// Actual isolated Chromium Canvas vs immutable ImageBitmap pixel equivalence.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=process.env.PLAYWRIGHT_TEST_MODULE?await import(pathToFileURL(process.env.PLAYWRIGHT_TEST_MODULE).href):require('playwright');
const extra=process.env.CHROMIUM_ARGS_MODULE?(await import(pathToFileURL(process.env.CHROMIUM_ARGS_MODULE).href)).default.args.filter(x=>!['--disable-web-security','--allow-running-insecure-content','--single-process'].includes(x)):[];
const b=await chromium.launch({executablePath:process.argv[2]||'/usr/bin/chromium',headless:true,args:[...extra,'--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{
 const page=await b.newPage();
 const out=await page.evaluate(async()=>{
  const source=document.createElement('canvas');source.width=562;source.height=703;const s=source.getContext('2d');
  const grad=s.createLinearGradient(0,0,562,703);grad.addColorStop(0,'rgba(22,128,234,.2)');grad.addColorStop(1,'rgba(113,42,27,.85)');s.fillStyle=grad;s.fillRect(0,0,561,702);
  s.font='32px sans-serif';s.fillStyle='#e6dec3';s.fillText('真实投影视觉',20,55);s.beginPath();s.strokeStyle='rgba(20,110,208,.6)';s.moveTo(1,1);s.lineTo(342,612);s.stroke();
  const bmp=await createImageBitmap(source);
  function render(image,mask=false){const dst=document.createElement('canvas');dst.width=420;dst.height=508;const d=dst.getContext('2d');d.drawImage(image,0,0,562,703,4,5,411,491);
   if(mask){d.globalCompositeOperation='destination-out';const g=d.createRadialGradient(150,200,30,150,200,114);g.addColorStop(0,'rgba(0,0,0,.98)');g.addColorStop(1,'transparent');d.fillStyle=g;d.fillRect(0,0,420,508)}return d.getImageData(0,0,420,508).data}
  const result=[];for(const mask of [false,true]){const a=render(source,mask),b=render(bmp,mask);let altered=0,max=0;for(let i=0;i<a.length;i++){if(a[i]!==b[i])altered++;max=Math.max(max,Math.abs(a[i]-b[i]))}result.push({mask,bytes:a.length,altered,max})}
  bmp.close();return result;
 });
 console.log(JSON.stringify(out));assert.ok(out.every(x=>x.altered===0),'pixel drift')
}finally{await b.close()}
