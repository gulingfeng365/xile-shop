// 三个回环浏览器测试共用正式背包和导航。等待新文档完成进入，避免旧地图的
// 坐标和已返回服务器、尚未应用到新页面的响应误判为刷新成功。
export function officialMapTest({origin,call,evalIn,until}){
 const gear="document.querySelector('#armory[open] #kitTools:not([hidden]) [data-backpack-equipment=super-walk] button')";
 async function enter(reload=false){
  const previous=await evalIn('performance.timeOrigin');
  if(reload)await call('Page.reload',{ignoreCache:true});
  else await call('Page.navigate',{url:origin+'/open-world'});
  await until(()=>evalIn('performance.timeOrigin!=='+JSON.stringify(previous)+
   "&&document.readyState==='complete'&&!!document.querySelector('#game')?.dataset.x&&!!document.querySelector('#armory')"),
   '新地图文档未就绪',90000)
 }
 return {
  enter,toggle:gear+'.click()',
  button:()=>evalIn(gear+'?.textContent??null'),
  opened:()=>evalIn("document.querySelector('#pocket').click();document.querySelector('#armory').open&&!document.querySelector('#inventory').open"),
  closed:()=>evalIn("document.querySelector('#armory').close();true"),
  noSeparate:()=>evalIn("document.querySelector('#armoryOpen').hidden&&!Array.from(document.querySelectorAll('#tools button')).some(b=>b.textContent.includes('超级跑'))"),
  verifyShell:()=>evalIn("document.querySelector('#pocket').textContent==='背包'")
 }
}
