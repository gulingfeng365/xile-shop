// CHROMIUM_BIN=/usr/bin/chromium node tools/sport-view.cjs
// Optional SPORT_SHOTS=/tmp/... captures the real dialogs and fullscreen hands.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.join(__dirname,'..','site');
const catalog={};
require('node:vm').runInNewContext(fs.readFileSync(path.join(root,'prop-data.js'),'utf8'),{window:catalog});
const visuals=catalog.XileRangeProps.filter(p=>p.id.startsWith('range-'));
const ids=visuals.map(p=>p.id);
assert.equal(new Set(ids).size,19);
const inventory=ids.map((id,index)=>({id,name:'测试道具'+index,quantity:1}));
inventory.push({id:'range-chart-retired',name:'无库存',quantity:0});
const sample=process.env.SPORT_ALL?ids:[ids[0],ids[1],ids[3],ids[4],ids[9],ids[18]];

const user={id:'fixture',username:'虚构测试用户',balance:0};
const data={
  '/api/orders':{user,inventory},
  '/api/session':{user},
  '/api/practice-rounds':{remaining:2},
  '/api/nutrition':{status:{satiation:87,thirst:93}},
  '/api/store':{products:[]}
};
const writes=[],errors=[];
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.glb':'model/gltf-binary','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(req.method!=='GET'){writes.push(pathname);res.writeHead(405);return res.end();}
  if(pathname.startsWith('/api/')){
    res.writeHead(200,{'Content-Type':'application/json'});
    return res.end(JSON.stringify(data[pathname]||{}));
  }
  const file=path.resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':path.extname(pathname)?'':'.html'));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
    res.writeHead(404);return res.end();
  }
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  res.end(fs.readFileSync(file));
});
const shots=process.env.SPORT_SHOTS;
if(shots)fs.mkdirSync(shots,{recursive:true});
const snap=async(node,name)=>{if(shots)await node.screenshot({path:path.join(shots,name+'.png')});};
const frame=async page=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
(async()=>{
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium',
    args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
  async function open(width=1100){
    const page=await browser.newPage({viewport:{width,height:width<500?860:820},hasTouch:width<500,isMobile:width<500,deviceScaleFactor:1});
    await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
    page.on('pageerror',e=>{errors.push(String(e));console.warn(e);});
    return page;
  }
  try{
    // PAD_ONLY=1 exercises two genuine pointer IDs, rotation and the free
    // challenge using the same isolated site and synthetic inventory.
    if(process.env.PAD_ONLY){
      for(const legacy of [false,true]){
        const page=await open(390);
        const mode=legacy?'legacy':'three';
        const world=legacy?'#exp-canvas':'#world';
        await page.setViewportSize({width:844,height:390});
        await page.addInitScript(old=>{
          sessionStorage.setItem('xile-world-handoff-v1',JSON.stringify({
            from:old?'three':'legacy',to:old?'legacy':'three',p:{x:0,z:19,a:0,pitch:0},at:Date.now()
          }));
          window.calls=[];
          screen.orientation.lock=async requested=>{
            calls.push(requested);
            if(old)throw new DOMException('locked by device','NotSupportedError');
          };
          screen.orientation.unlock=()=>calls.push('unlock');
        },legacy);
        await page.goto(base+(legacy?'/explore-legacy':'/explore')+'?transfer=street&people=off&noCar');
        await page.locator(legacy?'#legacy-enter':'#enter').click();
        await page.waitForSelector('#pad-jump');
        assert.ok(await page.evaluate(()=>document.fullscreenElement?.id==='exp-view'));
        assert.deepEqual(await page.evaluate(()=>calls),['landscape']);
        const toggle=async(id,state)=>assert.equal(await page.getAttribute('#pad-'+id,'aria-pressed'),String(state),id);
        await toggle('rotate',!legacy);
        await page.locator('#pad-rotate').tap();
        if(legacy)assert.match(await page.textContent('#pad-hint'),/横屏/);
        else{
          await toggle('rotate',false);
          assert.deepEqual(await page.evaluate(()=>calls),['landscape','unlock']);
          await page.locator('#pad-rotate').tap();
          await toggle('rotate',true);
        }
        await page.locator('#pad-crouch').tap();await toggle('crouch',true);
        await page.locator('#pad-jump').tap();await toggle('crouch',false);
        const point=async(selector,id)=>{
          const r=await page.locator(selector).boundingBox();
          return {x:Math.round(r.x+r.width*.5),y:Math.round(r.y+r.height*.5),id};
        };
        const session=await page.context().newCDPSession(page);
        const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
        const left=await point('#exp-stick',1),right=await point('#pad-sprint',2);
        await touch('touchStart',left);
        left.y-=30;
        await touch('touchMove',left);
        await touch('touchStart',left,right);
        // CDP ends the supplied contact. Keep the original thumb on the
        // stick when the other finger leaves sprint and begins a turn.
        await touch('touchEnd',right);
        await frame(page);
        const moving=()=>page.evaluate(()=>{
          const {active,forward}=window.XileWalkStick.read();
          return active&&forward>0;
        });
        assert.equal(await moving(),true,mode+' lost the held movement pointer');
        await toggle('sprint',true);
        await touch('touchStart',left,{x:410,y:220,id:3});
        await touch('touchMove',left,{x:476,y:226,id:3});
        await page.waitForFunction(selector=>{
          const {viewYaw,worldZ}=document.querySelector(selector).dataset;
          return Math.abs(+viewYaw)>.01&&+worldZ>19;
        },world,{timeout:8000});
        assert.equal(await moving(),true,mode+' movement stopped while turning');
        await touch('touchEnd');
        assert.equal(await page.evaluate(()=>window.XileWalkStick.read().active),false);
        await page.locator('#pad-zoom').tap();await toggle('zoom',true);
        await page.locator('#exp-bag-open').tap();
        await page.locator('[aria-label="拿出测试道具3"]').tap();
        const canvas=page.locator('#exp-held-stage canvas[data-surface="three"]');
        await canvas.waitFor();
        await toggle('sprint',false);await toggle('zoom',false);
        for(const [width,height] of [[844,390],[390,844],[667,320],[320,568],[844,390]]){
          await page.setViewportSize({width,height});await frame(page);
          const issues=await page.evaluate(()=>{
            const bad=[];
            for(const node of document.querySelectorAll('#pad-actions button,#pad-tools button,#exp-stick,#exp-bag-open,#exp-put-away,#exp-fullscreen,#exp-open-map,#exit,#walk-route,#exp-phone,#level,#reset,#exp-practice-action')){
              const r=node.getBoundingClientRect();if(!r.width)continue;
              const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
              if(!node.contains(hit)||r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)bad.push([node.id,hit?.id,r.x,r.y]);
            }
            const hand=document.querySelector('#exp-held-view'),stage=hand.querySelector('canvas');
            if(!stage||Math.abs(stage.getBoundingClientRect().width-hand.getBoundingClientRect().width)>1)bad.push('canvas');
            if([...hand.querySelectorAll('.sport-hand,.exp-hand-range')].some(n=>n.getBoundingClientRect().width))bad.push('flat');
            return bad;
          });
          assert.deepEqual(issues,[],mode+' '+width+' '+JSON.stringify(issues));
          await snap(page,mode+'-pad-'+width);
        }
        await page.locator('#pad-practice').tap();
        const game=page.frameLocator('#pad-challenge iframe');
        const active=()=>game.locator('.range-cell[tabindex="0"]').getAttribute('aria-label');
        await game.locator('#range-fire').waitFor();await snap(page,mode+'-play');
        const cell=await active();
        await game.locator('#range-prev').tap();assert.notEqual(await active(),cell);
        await game.locator('#range-next').tap();assert.equal(await active(),cell);
        await game.locator('#range-fire').tap();await game.locator('#range-accuracy').filter({hasText:'1 / 1'}).waitFor();
        await page.locator('#pad-challenge form button').tap();
        await page.waitForSelector('#pad-challenge iframe',{state:'detached'});
        assert.equal(await canvas.count(),1);
        await page.evaluate(()=>document.exitFullscreen());
        await page.waitForSelector('#pad-actions',{state:'detached'});
        await page.close();
        console.log(mode,'rotation, two-finger run + turn, glove and quick challenge OK');
      }
      assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
      return;
    }
    for(const width of [1100,390]){
      const page=await open(width);
      await page.goto(base+'/props');
      const gallery=width>500?ids:sample;
      for(const id of gallery){
        await page.locator('#product-query').fill(visuals.find(p=>p.id===id).name);
        const card=page.locator('.product-card').filter({has:page.locator('[data-cart-add="'+id+'"]')});
        await card.locator('img.stock-thumbnail').evaluate(async img=>{
          img.loading='eager';
          await img.decode();
          if(img.naturalWidth<900||img.height>img.parentElement.clientHeight)throw Error('商品图异常 '+img.src);
        });
        await card.locator('.view-product').click();
        await page.locator('#story-dialog').getByText('检视商品',{exact:true}).click();
        const canvas=page.locator('#inspect-dialog canvas[data-sku="'+id+'"][data-surface="three"]');
        await canvas.waitFor();
        const pixels=()=>canvas.evaluate(c=>c.toDataURL());
        const initial=await pixels();
        assert.ok(initial.length>8000);
        await snap(page.locator('#inspect-dialog'),id+'-'+width);
        await canvas.press('ArrowLeft');await frame(page);
        assert.notEqual(await pixels(),initial);
        await page.locator('.turntable-controls').getByText('复位',{exact:true}).click();
        await frame(page);assert.equal(await pixels(),initial);
        await page.locator('.turntable-controls').getByText('拉近',{exact:true}).click();
        await frame(page);assert.notEqual(await pixels(),initial);
        await page.locator('#inspect-dialog .dialog-close').click();
        await page.waitForSelector('#inspect-dialog canvas',{state:'detached'});
      }
      console.log('store rotation/zoom/reset',gallery.length,'models at',width);
      await page.close();
    }
    const account=await open();
    await account.goto(base+'/account');
    await account.locator('[aria-label="检视物品：测试道具1"]').click();
    await account.locator('#inspect-dialog canvas[data-surface="three"]').waitFor();
    await account.locator('.inspect-actions').getByText('查看大图',{exact:true}).click();
    assert.equal(await account.locator('#inspect-dialog canvas').count(),0);
    await account.close();
    const fallback=await open();
    await fallback.route('**/sport-view.js*',route=>route.abort());
    await fallback.goto(base+'/account');
    await fallback.locator('[aria-label="检视物品：测试道具1"]').click();
    const illustrated=fallback.locator('#inspect-dialog canvas[data-surface="illustration"]');
    await illustrated.waitFor();await frame(fallback);
    assert.ok(await illustrated.evaluate(c=>c.toDataURL().length>8000));
    await fallback.locator('#inspect-dialog .dialog-close').click();
    await fallback.locator('[aria-label="检视物品：测试道具18"]').click();
    const catalogArt=fallback.locator('#inspect-dialog canvas[data-surface="catalog"]');
    await catalogArt.waitFor();
    assert.ok(await catalogArt.evaluate(c=>c.toDataURL().length>8000));
    await fallback.goto(base+'/range');
    await fallback.selectOption('#range-equipment',ids[4]);
    await fallback.locator('img.range-portrait').evaluate(img=>img.decode());
    await fallback.goto(base+'/duel');
    await fallback.locator('img#duel-portrait').evaluate(img=>img.decode());
    await fallback.close();
    console.log('account detail, switch to photo and fallback');
    const range=await open(390);
    await range.goto(base+'/range');
    await range.waitForSelector('#range-equipment');
    assert.equal(await range.locator('#range-equipment option').count(),ids.length+1);
    assert.equal(await range.locator('.range-portrait').count(),0);
    for(const id of ids){
      await range.selectOption('#range-equipment',id);
      await range.locator('canvas.range-portrait[data-sku="'+id+'"]').waitFor();
      assert.equal(await range.locator('.range-portrait').count(),1);
    }
    await snap(range.locator('#range-game'),'range');
    await range.selectOption('#range-equipment','');
    assert.equal(await range.locator('.range-portrait').count(),0);
    await range.close();
    console.log('arcade selection and free mode');
    const duel=await open();
    await duel.goto(base+'/duel');
    await duel.locator('#duel-portrait').waitFor();
    assert.equal(await duel.locator('#duel-player-gear option').count(),ids.length+1);
    for(const id of sample){
      await duel.selectOption('#duel-player-gear',id);
      await duel.locator('canvas#duel-portrait[data-sku="'+id+'"]').waitFor();
    }
    await snap(duel.locator('.duel-switch'),'duel');
    await duel.close();
    console.log('duel selection');

    for(const legacy of [true,false]){
      const page=await open(910);
      const to=legacy?'legacy':'three',from=legacy?'three':'legacy';
      await page.addInitScript(({from,to})=>sessionStorage.setItem('xile-world-handoff-v1',
        JSON.stringify({from,to,p:{x:0,z:19,a:0,pitch:0},at:Date.now()})),{from,to});
      await page.goto(base+(legacy?'/explore-legacy':'/explore')+'?transfer=street&people=off&noCar');
      await page.locator(legacy?'#legacy-enter':'#enter').click();
      await page.waitForFunction(legacy=>document.fullscreenElement&&
        Number(document.getElementById(legacy?'exp-canvas':'world')?.dataset.worldZ)>=15,legacy);
      for(const id of sample){
        const i=ids.indexOf(id);
        await page.locator('#exp-bag-open').click();
        await page.locator('[aria-label="拿出测试道具'+i+'"]').waitFor();
        assert.equal(await page.locator('[aria-label="拿出无库存"]').count(),0);
        assert.equal(await page.locator('#exp-bag-items button:not(:disabled)').count(),ids.length);
        await page.locator('[aria-label="拿出测试道具'+i+'"]').click();
        const held=page.locator('#exp-held-stage canvas[data-surface="three"]');
        await held.waitFor();
        assert.equal(await held.getAttribute('data-sku'),ids[i]);
        await snap(page,to+'-'+i);
        if(!legacy&&id===sample[0]){
          const live=await page.evaluate(()=>(navigator.hardwareConcurrency||4)>=4&&(navigator.deviceMemory||4)>=4);
          assert.equal(await held.getAttribute('data-motion'),live?'live':'still');
          if(live){
            // Count real paints on the visible hand, not the world or HUD.
            await held.evaluate(c=>{
              const ctx=c.getContext('2d'),paint=ctx.drawImage.bind(ctx);
              c.paints=0;c.lastImage=c.toDataURL();
              ctx.drawImage=(...args)=>{c.paints++;return paint(...args);};
            });
            const changed=()=>page.waitForFunction(()=>{
              const c=document.querySelector('#exp-held-stage canvas');
              if(!c.paints||c.toDataURL()===c.lastImage)return false;
              c.lastImage=c.toDataURL();c.paints=0;return true;
            });
            await page.mouse.move(390,460);await page.mouse.down();
            await page.mouse.move(465,433);await page.mouse.up();
            await changed();await frame(page);
            assert.equal(await held.evaluate(c=>c.paints),0);
            await snap(page,'held-live');
            await page.keyboard.down('d');await changed();await page.keyboard.up('d');
            await page.emulateMedia({reducedMotion:'reduce'});
            await page.locator('#exp-held-stage canvas[data-motion="still"]').waitFor();
            await page.emulateMedia({reducedMotion:'no-preference'});
            console.log('live hand turn, idle, step and reduced motion fallback');
          }
        }
        if(id!==sample.at(-1))await page.locator('#exp-put-away').click();
      }
      await page.keyboard.down('s');
      await page.waitForFunction(legacy=>Number(document.getElementById(legacy?'exp-canvas':'world').dataset.worldZ)<15,legacy);
      await page.keyboard.up('s');
      await page.locator('#exp-held-stage canvas').waitFor({state:'detached'});
      await page.locator('#exp-bag-open').click();
      await page.waitForSelector('[aria-label="拿出测试道具0"]:disabled');
      assert.equal(await page.locator('#exp-bag-items button:disabled').count(),ids.length);
      await page.close();
      console.log(to,'inventory, visual-only carry, zone stow');
    }
    assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
    console.log('OK. Synthetic fixtures only, zero writes, no page errors.');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>server.close());
