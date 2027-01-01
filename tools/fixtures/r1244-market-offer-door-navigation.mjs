// R1244 official modern retail card -> original verified Finder door.
import {createHash} from 'node:crypto';
export const pins=Object.freeze({
 asset:'/city2d-society.js',module:'world63-map296-entry.mjs',
 original:'f44d1c2716b5ee9391db163139a8d9abb6a4cad92d6fb09b1df01e2c80f8120c',
 originalCandidate:'b556a94d151400b2f6f544ebc6ffb6c44c8dc75d8408c364390e3f7249a81a27',
 withIndustry:'733445cea8e4268f19a6fffd77bbed921d13f5fe3dc04d74db93add6917109dd',
 combinedCandidate:'88000c2b301efe19edfecde37bc7bce66b4fd3f91976e5183019eb2b3fdb2581'
});
const changes=[
  [
    "export function renderCityShopOffers(firms,city,{body,card,action,el,originFirm=null}){",
    "export function renderCityShopOffers(firms,city,{body,card,action,el,originFirm=null,navigate=null}){"
  ],
  [
    "   else el(box,'small','当前不可购买，请稍后刷新报价及库存。');",
    "   else el(box,'small','当前不可购买，请稍后刷新报价及库存。');\n   navigate?.(box,q.index);"
  ],
  [
    "    renderCityShopOffers(firms,city,{body,card,action:guardedAction,el,originFirm});",
    "    const navigate=(box,index)=>{\n     const f=ticket.snapshot.firms?.[index];\n     if(!f||f.city!==ticket.city||!isMarketStock(f.sector)||f.open!==true||f.sealed)return;\n     // Original base firm or explicit registered frontage only; the\n     // signed map/Finder still checks actual current doorway and routing.\n     const sites=f.sites==null?[undefined]:Array.isArray(f.sites)?[...new Set(f.sites)]:[];\n     const routes=sites.map(site=>({site,target:currentFirmEntrance(ticket.snapshot,index,site)}))\n      .filter(({target})=>target&&target.city===ticket.city);\n     if(!routes.length){el(box,'small','本店尚无已核实营业入口。');return}\n     el(box,'small','可规划到原登记门址；企业账面报价、库存不代表该分店现场供货。');\n     const ready=()=>cityShopViewCurrent(ticket)&&box.isConnected&&body.contains(box)&&\n      !busy&&!pending&&!commandQueue.length&&sceneClock.ready()&&data.paused===false&&\n      data.firms[index]===f&&f.city===ticket.city&&f.open===true&&!f.sealed;\n     for(const [i,{site,target}] of routes.entries()){\n      const control=button(box,site===undefined?'规划到本店':'规划到登记门址 '+(i+1),()=>{\n       const latest=currentFirmEntrance(data,index,site);\n       if(!ready()||latest?.id!==target.id||latest.city!==target.city||latest.name!==target.name){\n        notice.textContent='本店门址或当前角色已变化，请刷新市集报价后再规划。';return\n       }\n       dialog.close();travel(latest)\n      },!ready());\n      control.type='button';control.style.minHeight='44px';\n     }\n    };\n    renderCityShopOffers(firms,city,{body,card,action:guardedAction,el,originFirm,navigate});"
  ]
];
const digest=s=>createHash('sha256').update(s).digest('hex');
function swap(s,a,b){if(s.split(a).length!==2)throw Error('retail navigation source interval mismatch');return s.replace(a,b)}
export function composeR1244MarketNavigation(parent){
 const hash=digest(parent),expected=hash===pins.original?pins.originalCandidate:hash===pins.withIndustry?pins.combinedCandidate:null;
 if(!expected)throw Error('unverified modern retail owner');
 const candidate=changes.reduce((s,[a,b])=>swap(s,a,b),parent);
 if(digest(candidate)!==expected)throw Error('retail candidate mismatch');
 if(undoR1244MarketNavigation(candidate)!==parent)throw Error('retail inverse mismatch');
 return candidate;
}
export function undoR1244MarketNavigation(candidate){
 const hash=digest(candidate),expected=hash===pins.originalCandidate?pins.original:hash===pins.combinedCandidate?pins.withIndustry:null;
 if(!expected)throw Error('unverified modern retail candidate');
 const parent=changes.slice().reverse().reduce((s,[a,b])=>swap(s,b,a),candidate);
 if(digest(parent)!==expected)throw Error('retail inverse mismatch');
 return parent;
}
