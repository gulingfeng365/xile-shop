'use strict';
// CHROMIUM_BIN=/path/to/chromium node tools/render-sport-thumbnails.cjs [--check] [range-...]
// Render the exact game meshes. No live site, account, texture service or game state.
const {chromium}=require('playwright');
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..','site'), width=960, height=660;
const args=process.argv.slice(2), check=args.includes('--check');
const requested=new Set(args.filter(s=>s!=='--check'));
const origin='http://xile-render.test';
const model=fs.readFileSync(path.join(root,'three-walk','sport-art.js'));
const provenance='<!-- sport-art.js sha256 '+createHash('sha256').update(model).digest('hex')+' -->';
const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

async function render(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,
    args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage();
    await page.route('**/*',route=>{
      const url=new URL(route.request().url()),file=url.pathname;
      if(url.origin!==origin)return route.abort();
      if(file==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><script src="/prop-data.js"></script>'});
      if(file==='/three-walk/sport-art.js')return route.fulfill({contentType:'application/javascript',body:model});
      if(!/^\/(?:prop-data|three-walk\/vendor\/three\.(?:core|module)\.min)\.js$/.test(file))return route.abort();
      return route.fulfill({contentType:'application/javascript; charset=utf-8',path:path.join(root,file)});
    });
    await page.goto(origin);
    const items=await page.evaluate(()=>window.XileRangeProps.filter(p=>p.section==='range'&&p.id.startsWith('range-')));
    assert.ok(items.length>0&&new Set(items.map(p=>p.id)).size===items.length,'bad display catalog');
    for(const key of requested)assert.ok(items.some(p=>p.id===key),'unlisted id '+key);
    const selection=items.filter(p=>!requested.size||requested.has(p.id));
    if(!check)await page.evaluate(async({width,height})=>{
      const T=await import('/three-walk/vendor/three.module.min.js');
      const {buildSportArt}=await import('/three-walk/sport-art.js');
      const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
      renderer.setSize(width*2,height*2,false);
      renderer.toneMapping=T.ACESFilmicToneMapping;
      renderer.toneMappingExposure=.94;
      const scene=new T.Scene(), cam=new T.OrthographicCamera(-1,1,1,-1,.1,8);
      cam.position.z=3;
      const strip=(color,intensity,x,y,z)=>{
        const source=new T.DirectionalLight(color,intensity);
        source.position.set(x,y,z);scene.add(source);
      };
      scene.add(new T.HemisphereLight(0xe8f0ff,0xffdfbf,.78));
      strip(0xffeddb,2.46,-2,3,2.3);
      strip(0xceeaff,3.2,1,2,-2);
      strip(0xdaeeff,.86,2,-1,2);
      // Broad studio cards define the metal edges without a photographic source.
      const sheet=document.createElement('canvas');
      sheet.width=512;sheet.height=256;
      const c=sheet.getContext('2d');
      const g=c.createLinearGradient(0,0,0,256);
      for(const [p,color] of [[0,'#a7c1d6'],[.44,'#627c94'],[.5,'#263347'],[.64,'#31313a'],[1,'#9c8975']])g.addColorStop(p,color);
      c.fillStyle=g;c.fillRect(0,0,512,256);
      for(const [x,y,w,h] of [[16,60,117,15],[198,9,113,48],[312,99,32,52],[409,22,91,87],[91,166,162,9]]){
        c.fillStyle='#fffdf5';c.fillRect(x,y,w,h);
      }
      const env=new T.CanvasTexture(sheet);
      env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;
      scene.environment=env;scene.environmentIntensity=.85;
      const small=Object.assign(document.createElement('canvas'),{width,height});
      const ctx=small.getContext('2d');
      ctx.imageSmoothingQuality='high';
      window.snapshot=id=>{
        const object=buildSportArt(id);
        const size=new T.Vector3(),center=new T.Vector3();
        const bounds=new T.Box3().setFromObject(object,true);
        bounds.getSize(size);
        object.rotation.set(.245,.325,size.y<.43?-.205:-.087,'XYZ');
        bounds.setFromObject(object,true);
        bounds.getCenter(center);bounds.getSize(size);
        object.position.sub(center);
        const half=Math.max(size.x/.88,(size.y/.83)*width/height)*.5;
        cam.left=-half;cam.right=half;cam.top=half*height/width;cam.bottom=-cam.top;
        cam.updateProjectionMatrix();
        scene.add(object);
        renderer.render(scene,cam);
        ctx.clearRect(0,0,width,height);
        ctx.drawImage(renderer.domElement,0,0,width,height);
        const data=small.toDataURL('image/webp',.87);
        scene.remove(object);
        const resources=new Set();
        object.traverse(mesh=>{
          if(!mesh.isMesh)return;
          resources.add(mesh.geometry);
          for(const material of [].concat(mesh.material)){
            resources.add(material);
            for(const v of Object.values(material))if(v?.isTexture)resources.add(v);
          }
        });
        for(const r of resources)r.dispose();
        return data;
      };
    },{width,height});
    const outputs=new Map(), images=new Set();
    for(const {id,name} of selection){
      assert.match(id,/^range-[a-z0-9-]+$/);
      const file=path.join(root,'item-art',id+'.svg');
      const data=check?null:await page.evaluate(key=>window.snapshot(key),id);
      const title='<title id="title">'+xml(name)+' · 喜乐街区</title>';
      const svg=check?fs.readFileSync(file,'utf8'):
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title">\n${title}\n${provenance}\n<image width="${width}" height="${height}" href="${data}"/>\n</svg>\n`;
      assert.ok(svg.includes(title),id+' mismatched label');
      assert.ok(svg.includes(provenance),id+' out of date, rerun renderer');
      const image=svg.match(/href="data:image\/webp;base64,([A-Za-z0-9+/=]+)"/)?.[1];
      assert.ok(image&&!images.has(image),id+' missing or duplicate bitmap');
      images.add(image);
      // Decode as a nested image exactly as in the shop. Some SVGs parse successfully
      // even when the inner WebP is missing, so also check content and alpha margins.
      const stats=await page.evaluate(async svg=>{
        const img=new Image();
        img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
        await img.decode();
        const w=img.naturalWidth,h=img.naturalHeight;
        const canvas=Object.assign(document.createElement('canvas'),{width:w,height:h});
        const ctx=canvas.getContext('2d');
        ctx.drawImage(img,0,0);
        const data=ctx.getImageData(0,0,w,h).data;
        let x0=w,x1=0,y0=h,y1=0,count=0;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>125){
          count++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
        }
        return {w,h,count,margin:Math.min(x0/w,1-(x1+1)/w,y0/h,1-(y1+1)/h)};
      },svg);
      assert.ok(stats.w===width&&stats.h===height&&stats.count>width*height*.06&&stats.margin>.045,id+' empty or clipped '+JSON.stringify(stats));
      outputs.set(file,svg);
      console.log(id,Buffer.byteLength(svg)+' B',Math.round(100*stats.margin)+'% clear');
    }
    if(!check)for(const [file,svg] of outputs)fs.writeFileSync(file,svg);
    console.log(check?'Verified':'Rendered and verified',outputs.size,'thumbnails');
  }finally{await browser.close();}
}
render().catch(e=>{console.error(e);process.exitCode=1;});
