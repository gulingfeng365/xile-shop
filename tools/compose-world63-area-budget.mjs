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
// The 296 build differs from the older controls only by the module URLs.
// Bind the three digests together so a mixed browser graph cannot pass.
const nationalControls='61c4812da2573b18ff90442f89b5a8acf018df463e2c840384791e690cb7d462';
const nationalPair={
 [panel]:'3ca3e0ee3713fb334f20e4b8c0fcf20313b3c06cb98c7e3f3cf32b92edf102bc',
 [catalogue]:'10b0971f1d939ff13bd5b4ebe234f5cdd18fb93e2fa1234861e8ae6f49145a36'
};
const reviewed={
 [panel]:['d7b6beccc8748447542bb373ace6f84e1f0da008695eef7fafa851bf94d4d7ba',
           'bd168c243e1ceb8c6168c817bc5cf35d503894d3baf2a9b81d2ba180bea2ccc0'],
 [catalogue]:['bb1dea309e9ddd58a4eb9454dd93538973ad04a1ef58c907ca46b88d848b0de0',
              '3c7fec04c044f960ed75809c790c47d95f7557826fcaece96ade3789d1eaf257'],
 [budget]:['47dde2be3ce01f515249718c3b252d89935ce3a7370e26d9f4222ae1bf4bbe1f'],
 [prices]:['4ea9e80577644ce7d52381c33d569f0704870753388d7777a246f85e5cc36b3a'],
 insert:['d22daf9b27ce09a6fda319fee9c11724a71d56d6ce6ae5d50a35d4fb6dad28b8']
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
// Require the exact retained #942 finder, including its own import. Never
// replace the physical catalogue or reinterpret its records as rental offers.
export function inspectBudget(input){
 const script=input[scene],{insert}=input;
 check(typeof script==='string'&&typeof insert==='string','Missing budget input');
 const {body,at}=segment(script);
 const installed=body.endsWith(insert);
 const original=installed?body.slice(0,-insert.length):body;
 const clean=installed?script.slice(0,at-insert.length)+script.slice(at):script;
 check(!/localLivingCosts|city2d-area-(budget|prices)\.js|mountAreaBudget/.test(clean),'Budget marker collision');
 const next=installed?script:script.slice(0,at)+insert+script.slice(at);
 return {original,next,installed};
}
export function checkBudgetHashes(digests){
 const pair=digests.original===nationalControls?nationalPair:digests.original===localControls?localPair:null;
 if(pair){
  for(const k of [panel,catalogue])check(digests[k]===pair[k],'Local fixture mismatch '+k);
  for(const k of [budget,prices,'insert'])check(reviewed[k].includes(digests[k]),'Unreviewed source '+k);
  return;
 }
 check(digests.original===existing,'Unexpected physical apartment controls');
 for(const [k,allowed] of Object.entries(reviewed))check(allowed.includes(digests[k]),'Unreviewed source '+k);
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
function slots(main,installed){
 const out={};
 for(const path of Object.values(budgetFiles)){
  const entry=properties(main,path);
  if(!installed&&(path===budget||path===prices))check(!entry,'Asset collision '+path);
  else check(entry,'Missing asset '+path);
  out[path]=entry;
 }
 return out;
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

// Exact two replacements and two additive asset keys. Inverse restoration
// requires the complete candidate hash, including all unrelated changes.
export async function composeBudgetOverlay(main,{parentSHA,insert,budgetPanel,priceTable}){
 check(typeof main==='string'&&parentSHA&&await hash(main)===parentSHA,'Wrong active parent');
 check([insert,budgetPanel,priceTable].every(s=>typeof s==='string'&&s.length>0),'Missing public inputs');
 check(!/"\/(?:[^"/]+\/)*(?:_?labs?|national-life)(?:[./-]|")/i.test(main.match(/"\/[^"]{1,240}"\s*:\s*"H4sI/g)?.join(' ')||''),'Private asset');
 const before=slots(main,false),texts={insert,[budget]:budgetPanel,[prices]:priceTable};
 for(const k of [panel,catalogue,scene,page])texts[k]=await unpack(before[k].encoded);
 const {original,next,installed}=inspectBudget(texts);
 check(!installed,'Already present');
 const digests={original:await hash(original)};
 for(const k of Object.keys(reviewed))digests[k]=await hash(texts[k]);
 checkBudgetHashes(digests);
 const citySHA=await hash(next);
 const targets={[scene]:next,[page]:pinBudgetPage(texts[page],citySHA),[budget]:budgetPanel,[prices]:priceTable};
 check(texts[page]!==targets[page],'Stale loader');
 const enc={};
 for(const [key,body] of Object.entries(targets))enc[key]=await pack(body);
 const raw=k=>JSON.stringify(k)+':'+JSON.stringify(enc[k]);
 const edits=[
  {...before[scene],value:[raw(scene),raw(budget),raw(prices)].join(',')},
  {...before[page],value:raw(page)}
 ].sort((a,b)=>b.start-a.start);
 let candidate=main;
 for(const {start,stop,value} of edits)candidate=candidate.slice(0,start)+value+candidate.slice(stop);
 const after=slots(candidate,true);
 for(const k of [panel,catalogue])check(before[k].raw===after[k].raw,'Physical lookup changed');
 for(const [k,v] of Object.entries(targets))check(await unpack(after[k].encoded)===v,'Asset readback failed '+k);
 const candidateSHA=await hash(candidate);
 async function rollback(current){
  check(typeof current==='string'&&await hash(current)===candidateSHA,'Candidate changed');
  let restored=current;
  for(const item of [...edits].reverse()){
   const i=single(restored,item.value);
   restored=restored.slice(0,i)+item.raw+restored.slice(i+item.value.length);
  }
  check(await hash(restored)===parentSHA,'Wrong rollback parent');
  return restored;
 }
 const restored=await rollback(candidate);
 check(restored===main,'Inexact rollback');
 return {candidate,rollback,report:{parentSHA,candidateSHA,rollbackSHA:await hash(restored),
  retained:{[panel]:digests[panel],[catalogue]:digests[catalogue]},
  changed:{[scene]:citySHA,[page]:await hash(targets[page])},added:{[budget]:digests[budget],[prices]:digests[prices]}}};
}
