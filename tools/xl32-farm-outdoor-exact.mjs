// Applies the formal outdoor farm delta to an exact current Worker main module.
// No credentials, upload, binding changes, or database migration. Inspect and serialize through #32.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const [file,out,expected]=process.argv.slice(2),sha=s=>createHash('sha256').update(s).digest('hex');
const input=readFileSync(file,'utf8');
if(!expected||sha(input)!==expected||!input.includes('const _farm63='))throw Error('unrecognized exact Worker');
const replacements={
 "site/city2d-farm-crops.js": [
  [
   "export const cropInfo=",
   "// The existing mapped, walkable field; only city 0 currently has this verified outdoor site.\nexport const outdoorFarm=Object.freeze({id:'plot-ginkgo-1440',city:0,room:'street',minX:7893185,maxX:7893395,minY:8350937,maxY:8351048});\nexport const farmLotSite=plot=>plot?.site===undefined?'indoor':plot.site;\nexport const atOutdoorFarm=spot=>Boolean(spot&&!spot.vehicle&&spot.room===outdoorFarm.room&&Number.isFinite(spot.x)&&Number.isFinite(spot.y)&&spot.x>=outdoorFarm.minX&&spot.x<=outdoorFarm.maxX&&spot.y>=outdoorFarm.minY&&spot.y<=outdoorFarm.maxY);\nexport const cropInfo="
  ]
 ],
 "development/society/world63-farm-trade.mjs": [
  [
   "farmDesk,farmTime}",
   "farmDesk,farmTime,outdoorFarm,farmLotSite,atOutdoorFarm}"
  ],
  [
   " check(spot?.room===roomOf(city)&&!spot.vehicle&&Number.isFinite(spot.x)&&Number.isFinite(spot.y)&&\n  Math.hypot(spot.x-farmDesk.x,spot.y-farmDesk.y)<=farmDesk.radius,'请步行到本市农场一楼展示台旁');",
   " const site=a.site===undefined?'indoor':a.site,outside=site===outdoorFarm.id;\n check(site==='indoor'||(outside&&city===outdoorFarm.city),'农场田块位置无效');\n check(outside?atOutdoorFarm(spot):spot?.room===roomOf(city)&&!spot.vehicle&&Number.isFinite(spot.x)&&Number.isFinite(spot.y)&&\n  Math.hypot(spot.x-farmDesk.x,spot.y-farmDesk.y)<=farmDesk.radius,'请步行到对应农场田块或柜台旁');\n // Outdoor farming uses owned seeds. The formal buyback/seed-sale counter remains indoors.\n check(!outside||op==='reap'||(op==='plant'&&a.source==='basket'),'请到农场柜台办理购种或收购');"
  ],
  [
   "plots[slot]={city,item,startedAt:s.now,readyAt,batch:revision+1};",
   "plots[slot]={city,item,startedAt:s.now,readyAt,batch:revision+1,...(outside?{site}:{})};"
  ],
  [
   "record(lot)&&lot.city===city&&lot.item===item&&count(lot.batch)",
   "record(lot)&&lot.city===city&&farmLotSite(lot)===site&&lot.item===item&&count(lot.batch)"
  ]
 ],
 "site/city2d-farm-panel.js": [
  [
   "farmTime,farmSeedSource}",
   "farmTime,farmSeedSource,outdoorFarm,farmLotSite}"
  ],
  [
   "scope,button,card,el,dialog,travel,online,sync,current,reading})",
   "scope,button,card,el,dialog,travel,online,sync,current,reading,fieldMode=false})"
  ],
  [
   " const farm=data.firms",
   " const outside=fieldMode&&city===outdoorFarm.city;\n const site=outside?outdoorFarm.id:'indoor';\n const farm=data.firms"
  ],
  [
   "towns[city]+'农场 · 种植与收购','在农场一楼展示台旁操作。作物按游戏时间生长，离开后仍可回原农场收获。'",
   "towns[city]+(outside?'室外农田 · 种植与收获':'农场 · 种植与收购'),outside?'在实际田边使用菜篮种子，回原田收获。购种和收购仍在农场柜台。':'在农场一楼展示台旁操作。作物按游戏时间生长，离开后仍可回原农场收获。'"
  ],
  [
   "button(box,'去本市农场',()=>visit(city));",
   "button(box,'去本市农场柜台',()=>visit(city));"
  ],
  [
   "...params,city,revision,...(scope?{scope}:{})",
   "...params,city,revision,...(outside?{site}:{}),...(scope?{scope}:{})"
  ],
  [
   "  if(plot.city!==city)button(row,'回'+towns[plot.city]+'农场',()=>visit(plot.city));\n  else if(!t.left)action(row",
   "  if(plot.city!==city)button(row,'回'+towns[plot.city]+'农场',()=>visit(plot.city));\n  else if(farmLotSite(plot)!==site)el(row,'p',farmLotSite(plot)===outdoorFarm.id?'请到室外农田收获':'请回农场一楼收获');\n  else if(!t.left)action(row"
  ],
  [
   "   action(buttons,'购种并播种",
   "   if(!outside)action(buttons,'购种并播种"
  ],
  [
   " for(const c of crops){\n  const held=basket[c.name];",
   " if(!outside)for(const c of crops){\n  const held=basket[c.name];"
  ]
 ],
 "site/city2d-society.js": [
  [
   "let selectedStand,data,city=0",
   "let selectedStand,fieldMode=false,data,city=0"
  ],
  [
   "farmPanel({city,data,scope:visualReturnScope,",
   "farmPanel({city,data,fieldMode,scope:visualReturnScope,"
  ],
  [
   " function open(c,k,index,section=1,stand){",
   " function open(c,k,index,section=1,stand,outdoor=false){\n  fieldMode=outdoor===true;"
  ],
  [
   "citySelect.onchange=()=>{selectedStand=undefined;",
   "citySelect.onchange=()=>{selectedStand=undefined;fieldMode=false;"
  ]
 ],
 "site/city2d.js": [
  [
   "society?.tradeSnapshot()?.farmTrial?.outdoor||society?.officialFarm()",
   "society?.tradeSnapshot()?.farmTrial?.outdoor||society?.tradeSnapshot()?.farmAccess||society?.officialFarm()"
  ],
  [
   " const pending=await society.refreshResidents(),data=pending?.farmTrial?pending:society?.tradeSnapshot();",
   " const pending=await society.refreshResidents(),data=pending?.farmTrial?pending:society?.tradeSnapshot();\n if(data?.farmAccess&&outdoorFarmNearby()){society.open(0,10,undefined,5,undefined,true);return}"
  ],
  [
   "const b=button(outdoorFarmTrial.name,()=>outdoorFarmNearby()?outdoorFarmDialog():walkToOutdoorFarm());",
   "const b=button(society?.tradeSnapshot()?.farmAccess?'室外农田 · 种植与收获':outdoorFarmTrial.name,()=>outdoorFarmNearby()?outdoorFarmDialog():walkToOutdoorFarm());"
  ]
 ]
};
function edit(s,a,b,n=1){if(s.split(a).length!==n+1)throw Error('anchor count changed: '+a.slice(0,90));return s.split(a).join(b)}
function changes(s,list,skip=0){for(const [i,[a,b]] of list.entries()){if(i<skip)continue;s=edit(s,a,b)}return s}
const crop=replacements['site/city2d-farm-crops.js'][0].map(s=>s.replace(/^export /gm,''));
let server=edit(input,...crop);
server=changes(server,replacements['development/society/world63-farm-trade.mjs'],1);
const assets=s=>new Map([...s.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
const packed=assets(input),read=k=>gunzipSync(Buffer.from(packed.get(k),'base64')).toString('utf8');
let soc=edit(read('/city2d-society.js'),...crop);
soc=changes(soc,replacements['site/city2d-farm-panel.js'],1);
for(let [a,b] of replacements['site/city2d-society.js']){if(a.startsWith('farmPanel(')){a=a.replace('farmPanel(','_farm63panel(');b=b.replace('farmPanel(','_farm63panel(')}soc=edit(soc,a,b)}
let city=read('/city2d.js');
for(const [a,b] of replacements['site/city2d.js'])city=edit(city,a,b,a.includes('society?.tradeSnapshot()?.farmTrial?.outdoor||society?.officialFarm()')?2:1);
function rotate(source,name,changed){const token=source.match(new RegExp(name.replace('.','\\.')+'\\?v=[a-zA-Z0-9_.-]+'))?.[0];if(!token)throw Error('missing asset version '+name);return edit(source,token,token+'-outdoorfarm-'+sha(changed).slice(0,12))}
city=rotate(city,'city2d-society.js',soc);
const html=rotate(read('/open-world.html'),'city2d.js',city);
for(const [k,v] of [['/city2d-society.js',soc],['/city2d.js',city],['/open-world.html',html]])server=edit(server,packed.get(k),gzipSync(v,{level:9}).toString('base64'));
const result=assets(server),changed=[...packed].filter(([k,v])=>result.get(k)!==v).map(([k])=>k);
if(changed.length!==3||packed.size!==result.size||!changed.includes('/city2d.js')||!changed.includes('/city2d-society.js')||!changed.includes('/open-world.html'))throw Error('asset drift');
writeFileSync(out,server,{flag:'wx'});
console.log(JSON.stringify({baseline:sha(input),candidate:sha(server),changed,unchanged:packed.size-changed.length,city:sha(city),society:sha(soc),html:sha(html)}));
