import {createHash} from 'node:crypto';
import {wageSinkPins as original} from './r891-enterprise-wage-sink-compose.mjs';
// Archived exact R894 active version, NOT authorization or an automatic deployment.
export const currentVersion="e8bf22ad-3096-41ab-9a46-f098007d0a46";
export const currentPins=[
  {
    "name": "pop-service-pilot-runtime.mjs",
    "old": "4818873e368021e40baf370934f36c59a70a49cec95c24ad32543f22a0cf6b4d",
    "next": "356832ed237c688168064ae9a784a0c695600701fe2f03cb12fa6b04272ebd4f",
    "bytes": 1357104
  },
  {
    "name": "pop-retail-pilot-runtime.mjs",
    "old": "f317f47a10df5b6bb42f2e844ccc63c85b6102689635f36c213926beb101173f",
    "next": "f19aba421545775b95eb9f29b6a65a19aed0792b5c26ff53a69ee37aa907a08b",
    "bytes": 1341510
  },
  {
    "name": "worker.js",
    "old": "ce30158b3bce19bcc866a89768477d656b5b60ef62c8aa84a66627a29a96587b",
    "next": "671f8db21a7b9af7cbd184cfaa716fa9e4d7362d0c02c3466078135c804b994d",
    "bytes": 5758211
  }
];
const sha=x=>createHash('sha256').update(x).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique previously reviewed enterprise wage guard anchor');return s.replace(a,b)};
export function composeR894EnterpriseWageSink(name,source){const p=currentPins.find(x=>x.name===name),o=original.find(x=>x.name===name);if(!p||!o||sha(source)!==p.old)throw Error('R894 baseline changed');const next=o.steps.reduce((s,[a,b])=>once(s,a,b),source),prior=[...o.steps].reverse().reduce((s,[a,b])=>once(s,b,a),next);if(prior!==source||sha(next)!==p.next||Buffer.byteLength(next)!==p.bytes)throw Error('R894 candidate exact or inverse mismatch');for(const key of ['case"pay"','case"dutyPay"']){const range=s=>{let i=s.indexOf(key),j=s.indexOf('case',i+key.length);return s.slice(i,j<0?i+1800:j)};if(source.split(key).length!==2||next.split(key).length!==2||range(source)!==range(next))throw Error('worker pay route changed')};return next}
