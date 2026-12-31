import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [input,output,...rest]=process.argv.slice(2);if(!input||!output||rest.length)throw Error('expected original society UI and isolated output');
let s=readFileSync(input,'utf8');
const edits=[
["import {titleLabel} from './city2d-registered-owner.js';","import {mountOwnerFundedJobOffer} from './city2d-owner-funded-job-offer.js';\nimport {titleLabel} from './city2d-registered-owner.js';"],
["    if(f.mine&&f.open){\n     action(r,'注资 100','invest',{firm});","    if(world63OwnerPlay&&!world63ReadOnly&&f.mine&&f.ownerFundedJobOfferAvailable===true){\n     const captured=data,selectedFirm=firm;mountOwnerFundedJobOffer(r,{firm:selectedFirm,firmState:f,worldNow:data.now,shiftMs,jobAt,sync,paused:data.paused,active:()=>data===captured&&firm===selectedFirm&&tab===2&&dialog.open&&!document.hidden&&!sessionRejected});\n    }\n    if(f.mine&&f.open){\n     action(r,'注资 100','invest',{firm});"]
];
for(const [a,b] of edits){if(s.split(a).length!==2)throw Error('shared UI anchor changed: '+a.slice(0,100));s=s.replace(a,b)}
writeFileSync(output,s);console.log(createHash('sha256').update(s).digest('hex'));
