// R837 source-only release composer for #1306. No deployment, bindings or DB calls.
import {createHash} from 'node:crypto';
import {composeCampusRevocation,reverseCampusRevocation} from './compose-world63-g10-campus-session-revocation.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const pin=Object.freeze({
 version:'b4d0f67f-f4ed-47a2-ab1b-156af42959aa',
 deployment:'ac51a1e9-66d2-4ec3-81c7-f7a91a2b8ce6',
 society:['28d0189ad250874ff5380019e8507d5de7554bda6256db93deec6680a3ffc047','327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101'],
 panel:'25029acf5b9b7f7c394311947ea1de7e0dcd7c2e577946295556ac66983c4fee',
 city:['c3f99d3cbf40c00c0efe7992c4f23ed1112c364bb136d30374e29f685390b052','781da3cb1c5efe358707ed030b4c80ae1782f8d3aeac8cedcec473bff3b9572e'],
 shell:['a3b8160579ddd80edd58ea9127937ffc26267e766d531cc0f7c2588f460247c7','cabf01660631e605465ffc294701f8f7d4bab96556f5f52c51bb1e3134acfa47']
});
const cityRx=/\/city2d-society\.js\?v=[A-Za-z0-9-]+-g10-six-campus-v1-clinic-availability-v1/g;
const shellRx=/\/city2d\.js\?v=[A-Za-z0-9-]+-r834-user-ui-c3f99d3cbf40/g;
function check(s,h){if(typeof s!=='string'||sha(s)!==h)throw Error('R837 exact release asset mismatch')}
function append(s,rx,suffix){if([...s.matchAll(rx)].length!==1||s.includes(suffix))throw Error('nonunique R837 cache anchor');return s.replace(rx,x=>x+suffix)}
export function composeR837Campus({society,panel,city,shell}){
 check(society,pin.society[0]);check(panel,pin.panel);check(city,pin.city[0]);check(shell,pin.shell[0]);
 const next=composeCampusRevocation(society,pin.society[0]).output;
 const c=append(city,cityRx,'-g10campusrev-'+pin.society[1].slice(0,12));
 const h=append(shell,shellRx,'-g10campusrev-'+pin.city[1].slice(0,12));
 check(next,pin.society[1]);check(c,pin.city[1]);check(h,pin.shell[1]);
 if(reverseCampusRevocation(next,pin.society[1],pin.society[0])!==society||
 c.replace('-g10campusrev-'+pin.society[1].slice(0,12),'')!==city||
 h.replace('-g10campusrev-'+pin.city[1].slice(0,12),'')!==shell)throw Error('R837 inverse mismatch');
 return {society:next,panel,city:c,shell:h};
}
// Certification: actual Cloudflare R837 100% packed source read and decompressed.
// Society and panel equal #1306 tested R833 inputs byte-for-byte (native 2/2).
// Exact anchors found once each, candidate SHA confirmed; city/shell cache-only
// anchors found once each and output + reverse SHA confirmed from actual R837.
// Other packed assets/modules, D1, bindings, routes, and QA session untouched.
// Official browser result remains pending root-owned release/acceptance.
