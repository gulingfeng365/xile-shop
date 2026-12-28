// Source composer for the existing city2d society asset. Every edit is a
// unique exact anchor, fully invertible; no server code, prices or new route.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const helper=readFileSync(new URL('../../site/city2d-dealer-readiness.js',import.meta.url),'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
export function composeOriginalDealerReadiness(source,expected){
 if(typeof source!=='string'||!expected||sha(source)!==expected)throw Error('exact dealer source parent required');
 const edits=[];
 const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique original dealer anchor: '+a.slice(0,120));edits.push([a,b]);return s.replace(a,()=>b)};
 let s=one(source,'function responseFormat(response){',helper.replace(/export function /g,'function ')+'\nfunction responseFormat(response){');
 const heading=s.includes("计价单位为联邦币。购车含首年保险和上牌。'+rentalTerms)")?'联邦币':'元';
 s=one(s,`    const funds=data.account?.deposit||0;
    card(towns[city]+' · 汽车交易中心','按国内同级车型估价，计价单位为${heading}。购车含首年保险和上牌。'+rentalTerms);`,`    const selectedDealerCity=city,selectedDealerData=data,selectedDealerScope=visualReturnScope;
    const scopedDealerCurrent=()=>!sessionRejected&&!document.hidden&&!visualReturnPending&&dialog.open&&tab===9&&city===selectedDealerCity&&
     data===selectedDealerData&&typeof selectedDealerScope==='string'&&selectedDealerScope===visualReturnScope;
    const dealerReadiness=world63OwnerPlay&&!world63ReadOnly?mountOriginalDealerReadiness({data,city,card,el,button,visit,
     refresh:()=>sync(),active:()=>!busy&&!pending,current:scopedDealerCurrent}):null;
    const funds=data.account?.deposit||0;
    const cannotPay=price=>dealerReadiness?!dealerReadiness.canPay(price):funds<price||!!data.account?.frozen;
    card(towns[city]+' · 汽车交易中心','按国内同级车型估价，计价单位为${heading}。购车含首年保险和上牌。'+rentalTerms);`);
 s=one(s,`action(row,'确认过户 '+yuan(q.total),'buyUsed',{city,listing:car.listing,price:q.total},funds<q.total||!!data.account?.frozen);`,`action(row,'确认过户 '+yuan(q.total),'buyUsed',{city,listing:car.listing,price:q.total},cannotPay(q.total));`);
 s=one(s,`button(row,'购买二手车 '+yuan(q.total),()=>{offer=ref;render()},data.paused||funds<q.total||!!data.account?.frozen)`,`button(row,'购买二手车 '+yuan(q.total),()=>{offer=ref;render()},data.paused||cannotPay(q.total))`);
 s=one(s,`el(row,'p','落地 '+yuan(q.total)+(short>0?'，还差 '+yuan(short):''));`,`el(row,'p','落地 '+yuan(q.total)+(dealerReadiness&&dealerReadiness.view.funds===null?' · 账户待核':short>0?'，还差 '+yuan(short):''));`);
 s=one(s,`if(world63OwnerPlay)el(row,'p',type==='rentCar'?'车主仍为'+address(city,8).name+'，日租只取得使用权。':'购入后登记为本人家庭车辆。');`,`if(world63OwnerPlay)el(row,'p',type==='rentCar'?'车主仍为'+address(city,8).name+'，日租只取得使用权。':'按现有本人登记办理购车；不会自动授权其他家庭成员驾驶。');`);
 s=one(s,`action(row,'确认支付 '+yuan(price),type,{model,price,city},funds<price||!!data.account?.frozen);`,`action(row,'确认支付 '+yuan(price),type,{model,price,city},cannotPay(price));`);
 s=one(s,`},data.paused||funds<price||!!data.account?.frozen)
     }
    });return`,`},data.paused||cannotPay(price))
     }
    });return`);
 let inverse=s;
 for(const [a,b] of [...edits].reverse()){if(inverse.split(b).length!==2)throw Error('nonunique dealer inverse');inverse=inverse.replace(b,()=>a)}
 if(inverse!==source)throw Error('dealer exact inverse failed');
 return Object.freeze({source:s,sha256:sha(s),parent:expected,edits:edits.length,unchangedServer:true});
}
