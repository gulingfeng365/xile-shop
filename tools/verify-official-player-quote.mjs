// Run only with two separate, dedicated ordinary QA characters on the official
// site. Keep account creation, credentials, stock and funding outside this tool.
// Each action is explicit. A timeout must be reconciled by reading, never retried.
const site='https://xn--fjqs1p.shop';
const check=(ok,label)=>{if(!ok)throw Error('Listing verification: '+label)};
export function officialListingDesk(page,{dedicated=false}={}){
 check(dedicated&&page.url()===site+'/open-world','dedicated street required');
 const panel=page.locator('#society');
 const button=(name,root=panel)=>root.getByRole('button',{name,exact:true});
 const market=r=>new URL(r.url()).origin===site&&new URL(r.url()).pathname==='/api/world/world63/society';
 let identity=null,posts=0;
 page.on('request',r=>{if(market(r)&&r.method()==='POST')posts++});
 async function read(response){
  check(response.ok(),'original HTTP response '+response.status());
  const d=await response.json();
  check(d.preview===false&&d.me?.cid&&Number.isSafeInteger(d.me.generation)&&Array.isArray(d.offers)&&
   Number.isSafeInteger(d.account?.deposit)&&d.account.deposit>=0,'formal overview');
  const key=JSON.stringify([d.me.cid,d.me.generation,d.visualReturnScope]);
  if(identity===null)identity=key;
  check(key===identity,'role changed');
  return d;
 }
 async function refresh(){
  await page.bringToFront();
  if(await panel.isVisible())await page.keyboard.press('Escape');
  const [response]=await Promise.all([
   page.waitForResponse(r=>market(r)&&r.request().method()==='GET'&&new URL(r.url()).searchParams.has('crew'),{timeout:20000}),
   page.locator('#civic').click({timeout:12000})
  ]);
  const d=await read(response);
  await button('市集').click({timeout:12000});
  await panel.getByText('玩家挂单',{exact:true}).first().waitFor({timeout:12000});
  return d;
 }
 async function act(command,label,{input,amount}={}){
  check(identity!==null&&page.url()===site+'/open-world','fresh dedicated view');
  const sale=command.sale;
  if(command.type==='sell'){
   check(!sale&&Number.isSafeInteger(command.item)&&command.item>=0,'one stock item');
  }else check(Number.isSafeInteger(sale)&&sale>0,'known original listing');
  const card=sale?panel.locator('article').filter({has:page.getByText(new RegExp('^挂单 '+sale+'(?: · 我的)?$'))}):
   panel.locator('article').filter({has:page.getByLabel('挂单单价',{exact:true})});
  check(await card.count()===1,'unique visible listing');
  if(input)await card.getByLabel(input,{exact:true}).fill(String(amount));
  const start=posts;
  const [response]=await Promise.all([
   page.waitForResponse(r=>market(r)&&r.request().method()==='POST'&&r.request().postDataJSON()?.type===command.type,{timeout:16000}),
   button(label,card).click({timeout:12000})
  ]);
  const body=response.request().postDataJSON();
  check(posts===start+1&&Object.keys(command).every(k=>command[k]===body[k]),'single exact command');
  return read(response);
 }
 return {refresh,act,posts:()=>posts};
}
