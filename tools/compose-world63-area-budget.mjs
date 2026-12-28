// Offline only. The controller supplies the exact active parent digest and
// three reviewed public inputs. No auth, routes, bindings or deploy API here.
const scene='/city2d.js',page='/open-world.html',panel='/city2d-urban-apartment-panel.js',
 catalogue='/city2d-urban-apartment-catalogue.js',budget='/city2d-area-budget.js',prices='/city2d-area-prices.js';
export const budgetFiles={scene,page,panel,catalogue,budget,prices};
const entrance=" $('tripIntro').before(controls);\n",end=" $('vehicle').hidden=true;";
const startBudget=" // Load the budget independently.";
const existing='10556e62b8d9553d0e70fe6e6055078f61aa428875ef2cc4161455bfc594831e';
// The local unmodified owner pack rewrites only import version tokens.
// Recognize this fixture as one tuple to avoid mixing incompatible variants.
const localControls='fb06afc4e40f02d2b15749c93efc28a0cf1f1d068e82fa82ef3c13a09c906365';
const localPair={
 [panel]:'96eede68765f70732f02826111733fdf85fd7da5cf48161fc223d0a156cd1586',
 [catalogue]:'ca660315ef73bee7be00e8647a79bf02bdfd87ccdd856f54dbfea430f105adad'
};
const previousInsert='f75bd715ded1d53e27edbcbeb79ec0f0fed07c208d777709f677c14416c1ce88';
const reviewed={
 [panel]:['d7b6beccc8748447542bb373ace6f84e1f0da008695eef7fafa851bf94d4d7ba',
           'bd168c243e1ceb8c6168c817bc5cf35d503894d3baf2a9b81d2ba180bea2ccc0'],
 [catalogue]:['bb1dea309e9ddd58a4eb9454dd93538973ad04a1ef58c907ca46b88d848b0de0',
              '3c7fec04c044f960ed75809c790c47d95f7557826fcaece96ade3789d1eaf257'],
 [budget]:['47dde2be3ce01f515249718c3b252d89935ce3a7370e26d9f4222ae1bf4bbe1f'],
 [prices]:['4ea9e80577644ce7d52381c33d569f0704870753388d7777a246f85e5cc36b3a'],
 insert:['b00d814c8436997ce5c4b7590a634ea454c15dde3606a99f839be8aac11aee72']
};
function check(ok,reason){if(!ok)throw Error(reason)}
function single(source,marker){
 const i=source.indexOf(marker);
 check(i!==-1&&source.lastIndexOf(marker)===i,'Missing or repeated marker '+marker);
 return i;
}
function segment(script){
 const a=single(script,entrance)+entrance.length,b=single(script,end);
 check(b>a&&b-a<16000,'Unexpected finder layout');
 return {body:script.slice(a,b),at:b};
}
export function budgetInsertion(script){
 const {body}=segment(script);
 return body.slice(single(body,startBudget));
}
export function pinBudgetPage(html,sha){
 const token=/(\/world63-assets\/city2d\.js\?v=[A-Za-z0-9_.-]+?)(?:-life-[a-f0-9]{12})?(?=")/g;
 check(html.includes('data-world63-owner-play')&&html.match(token)?.length===1,'Expected one player shell');
 return html.replace(token,(_,v)=>v+'-life-'+sha.slice(0,12));
}
// Accept only a reviewed #942 finder, its #1118 dual-control variant, or
// the current budget-only build. The address UI belongs in the owner lab.
export function inspectBudget(texts,{insert,budgetPanel,priceTable}){
 const script=texts[scene],{body,at}=segment(script);
 const installed=body===insert,split=body.indexOf(startBudget);
 const dual=!installed&&split>0;
 const original=dual?body.slice(0,split):body;
 const next=script.slice(0,at-body.length)+insert+script.slice(at);
 const clean=script.slice(0,at-body.length)+script.slice(at);
 check(!/localLivingCosts|city2d-area-(budget|prices)\.js|mountAreaBudget/.test(clean),'Budget marker collision');
 check(!/city2d-urban-apartment-|mountUrbanApartmentCataloguePanel|住宅实际房号查询/.test(next),'Physical lookup outside finder');
 const verify={insert,[budget]:budgetPanel,[prices]:priceTable};
 if(!installed){
  verify.original=original;
  if(dual)verify.previous=body.slice(split);
 }
 for(const key of [panel,catalogue]){
  check(Object.hasOwn(texts,key)===!installed,'Unexpected or missing physical module '+key);
  if(!installed)verify[key]=texts[key];
 }
 for(const key of [budget,prices]){
  check(Object.hasOwn(texts,key)===(installed||dual),'Missing or conflicting budget key '+key);
  if(installed||dual)check(texts[key]===verify[key],'Inconsistent installed budget '+key);
 }
 return {next,installed,dual,verify};
}
export function checkBudgetHashes(digests){
 for(const k of [budget,prices,'insert'])check(reviewed[k].includes(digests[k]),'Unreviewed source '+k);
 if(!Object.hasOwn(digests,'original'))return;
 if(Object.hasOwn(digests,'previous'))check(digests.previous===previousInsert,'Unreviewed prior budget');
 if(digests.original===localControls){
  for(const k of [panel,catalogue])check(digests[k]===localPair[k],'Local fixture mismatch '+k);
  return;
 }
 check(digests.original===existing,'Unexpected physical apartment controls');
 for(const k of [panel,catalogue])check(reviewed[k].includes(digests[k]),'Unreviewed source '+k);
}
export function checkPlayerAsset(key,body){
 check(!/(?:^|\/)(?:_?labs?|national-life)(?:[./-]|$)/i.test(key),'Private tool in game registry');
 if(!/\.(?:m?js|css|html)$/.test(key))return;
 check(!/_labs\/|national-life/i.test(body),'Private import '+key);
 if(key!==scene&&key!==panel)check(!/city2d-urban-apartment-|mountUrbanApartmentCataloguePanel/.test(body),'Unexpected physical lookup dependency '+key);
 if(key!==scene)check(!body.includes(budget.slice(1)),'Unexpected budget dependency '+key);
}
function properties(main,path){
 const key=JSON.stringify(path),values=[];
 for(let i=main.indexOf(key);i!==-1;i=main.indexOf(key,i+key.length)){
  if(!/^\s*:/.test(main.slice(i+key.length)))continue;
  // A conditional route also names /open-world.html before a colon.
  if(/\?\s*$/.test(main.slice(Math.max(i-80,0),i)))continue;
  check(/[{,]\s*$/.test(main.slice(Math.max(i-80,0),i)),'Unsupported property '+path);
  const match=/^\s*:\s*"([A-Za-z0-9+/=]+)"(?=\s*[,}])/.exec(main.slice(i+key.length));
  check(match,'Invalid asset '+path);
  const stop=i+key.length+match[0].length;
  values.push({start:i,stop,encoded:match[1],raw:main.slice(i,stop)});
 }
 check(values.length<=1,'Duplicate asset '+path);
 return values[0];
}
// One flat JSON registry. Keep the exact spelling of every unrelated
// property and all surrounding Worker code, including conditional routes.
function registry(main){
 const entry=properties(main,scene);
 check(entry,'Missing map');
 const first=main.lastIndexOf('{',entry.start),last=main.indexOf('}',entry.stop);
 check(first>=0&&last>=entry.stop,'Missing registry');
 const raw=main.slice(first+1,last),items=new Map();
 for(const token of raw.split(',')){
  const match=/^\s*"(\/[A-Za-z0-9_./-]+)"\s*:\s*"([A-Za-z0-9+/=]+)"\s*$/.exec(token);
  check(match,'Invalid asset in map registry');
  const [,key,encoded]=match;
  check(!items.has(key),'Duplicate asset '+key);
  items.set(key,{token,encoded});
 }
 for(const key of Object.values(budgetFiles)){
  const slot=properties(main,key);
  check(items.has(key)===!!slot,'Asset outside registry '+key);
 }
 return {items,raw,start:first+1,stop:last};
}
async function hash(text){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}
async function unpack(blob){
 const input=Uint8Array.from(atob(blob),v=>v.charCodeAt(0));
 const stream=new Blob([input]).stream().pipeThrough(new DecompressionStream('gzip'));
 const reader=stream.getReader(),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
 let output='',size=0;
 for(;;){
  const {value,done}=await reader.read();
  if(done)return output+decoder.decode();
  size+=value.length;
  if(size>16000000){await reader.cancel();throw Error('Oversized map asset')}
  output+=decoder.decode(value,{stream:true});
 }
}
async function pack(text){
 const stream=new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
 const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
 let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(raw);
}

// Offline composition against a pinned parent. An existing #1118 budget
// is retained byte for byte. Never return a player package with lookup keys.
export async function composeBudgetOverlay(main,{parentSHA,insert,budgetPanel,priceTable}){
 check(typeof main==='string'&&parentSHA&&await hash(main)===parentSHA,'Wrong active parent');
 check([insert,budgetPanel,priceTable].every(s=>typeof s==='string'&&s.length>0),'Missing public inputs');
 const before=registry(main),texts={};
 for(const [key,{encoded}] of before.items){
  const body=/\.(?:m?js|css|html)$/.test(key)?await unpack(encoded):'';
  checkPlayerAsset(key,body);
  if(Object.values(budgetFiles).includes(key))texts[key]=body;
 }
 const {next,installed,dual,verify}=inspectBudget(texts,{insert,budgetPanel,priceTable});
 const digests={};
 for(const [key,value] of Object.entries(verify))digests[key]=await hash(value);
 checkBudgetHashes(digests);
 check(!installed,'Budget already installed');
 const citySHA=await hash(next);
 const targets={[scene]:next,[page]:pinBudgetPage(texts[page],citySHA)};
 check(texts[page]!==targets[page],'Stale loader');
 if(!dual)Object.assign(targets,{[budget]:budgetPanel,[prices]:priceTable});
 const tokens=new Map([...before.items].map(([key,row])=>[key,row.token]));
 for(const key of [panel,catalogue])tokens.delete(key);
 for(const [key,value] of Object.entries(targets))tokens.set(key,JSON.stringify(key)+':'+JSON.stringify(await pack(value)));
 const replacement=[...tokens.values()].join(',');
 const candidate=main.slice(0,before.start)+replacement+main.slice(before.stop);
 const after=registry(candidate);
 check(after.items.size===tokens.size&&!after.items.has(panel)&&!after.items.has(catalogue),'Unexpected player assets');
 for(const [key,token] of tokens)check(after.items.get(key)?.token===token,'Unexpected asset change '+key);
 for(const [key,body] of Object.entries(targets))check(await unpack(after.items.get(key).encoded)===body,'Asset readback failed '+key);
 const candidateSHA=await hash(candidate);
 async function rollback(current){
  check(typeof current==='string'&&await hash(current)===candidateSHA,'Candidate changed');
  const restored=current.slice(0,after.start)+before.raw+current.slice(after.stop);
  check(await hash(restored)===parentSHA,'Wrong rollback parent');
  return restored;
 }
 const restored=await rollback(candidate);
 check(restored===main,'Inexact rollback');
 const modules={[budget]:digests[budget],[prices]:digests[prices]};
 return {candidate,rollback,report:{parentSHA,candidateSHA,rollbackSHA:await hash(restored),
  removed:{[panel]:digests[panel],[catalogue]:digests[catalogue]},
  changed:{[scene]:citySHA,[page]:await hash(targets[page])},
  added:dual?{}:modules,retained:dual?modules:{}}};
}
