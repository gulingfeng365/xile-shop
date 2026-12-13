// Solely for fictional NPCs. Random streams are public and reproducible, NOT
// suitable for human ballot secrecy or actual election security.
import { createHash } from 'node:crypto';

export const parties = Object.freeze(['晨光党', '丰桥党', '新岸党', '星辰党']);
export const positions = Object.freeze([-75, -25, 25, 75]);
export const modelVersion = 'npc-civic-1';
export const nonvoter = -2, invalid = -1;
export const sha = x => createHash('sha256').update(x).digest('hex');
export const cid = who => 'PN' + String(who).padStart(9, '0');

function integer(n,min,max,label) {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw Error('bad '+label);
  return n;
}
function string(s,label) {
  if (typeof s !== 'string' || s.trim() !== s || !s || s.length > 160) throw Error('bad '+label);
  return s;
}

export function rules({population:p, id, seed, kind='election', worldMs, district=null,
                       seatsPerDistrict=5, question, quorumBp=2500, ...rest}) {
  if (Object.keys(rest).length) throw Error('unsupported options: '+Object.keys(rest).join(','));
  if (kind !== 'election' && kind !== 'referendum') throw Error('bad kind');
  if (kind !== 'referendum' && question != null) throw Error('question requires referendum');
  const n = integer(p.districtCount,1,4096,'districtCount');
  return {
    model:modelVersion, scope:'npc-only', minimumAge:18, excludedTiers:['background'], id:string(id,'id'), seed:string(seed,'seed'),
    kind, worldMs:integer(worldMs,integer(p.epochMs,0,253402271999999,'epochMs'),253402271999999,'worldMs'),
    populationSize:integer(p.size,1,99_999_999,'size'), fingerprint:string(p.fingerprint,'fingerprint'),
    districtCount:n, district:district===null ? null : integer(district,0,n-1,'district'),
    seatsPerDistrict:kind==='election'?integer(seatsPerDistrict,1,200,'seatsPerDistrict'):0,
    question:kind==='referendum'?string(question,'question'):null,
    quorumBp:kind==='referendum'?integer(quorumBp,0,10000,'quorumBp'):null,
    choices:kind==='election'?parties:['同意','不同意'], positions:kind==='election'?positions:null,
    invalidBp:60
  };
}

// Counter RNG using an independent domain salt per lane; iteration order and
// process restarts have no effect. Each ticket is in [0, 2^24).
const R = 1<<24;
function ticket(who,salt) {
  let x = who ^ salt;
  x = Math.imul(x^(x>>>16),0x7feb352d);
  x = Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>8;
}
export function derive(m) {
  const salt = lane => parseInt(sha(JSON.stringify([m.model,m.id,m.seed,lane])).slice(0,8),16);
  const t=salt('turnout'), b=salt('invalid'), p=salt('choice');
  const explain = (who,turnout,pref,party) => {
    const draws=[ticket(who,t),ticket(who,b),ticket(who,p)];
    const weights=m.kind==='referendum' ? [110+pref,110-pref]
      : m.positions.map((position,j)=>40+(200-Math.abs(pref-position))**2+(party===j?15000:0));
    const sum=weights.reduce((s,w)=>s+w,0);
    let pick=nonvoter;
    if (draws[0]*10000 < turnout*R) {
      pick=invalid;
      if (draws[1]*10000 >= m.invalidBp*R) {
        let remaining=draws[2]*sum;
        for(let i=0;i<weights.length;i++) {
          remaining-=weights[i]*R;
          if(remaining<0){pick=i; break;}
        }
      }
    }
    return {draws,weights,pick};
  };
  const stationOrder = Array.from({length:16*m.districtCount},(_,i)=>i)
    .filter(i=>m.district===null || (i>>>4)===m.district);
  const orderKeys = stationOrder.map(i=>[ticket(i+1,salt('station')),i]);
  orderKeys.sort(([x],[y])=>x-y);
  const tied = Array.from({length:m.districtCount},(_,d)=>
    m.choices.map((_,j)=>ticket(j+1,salt('tie:'+d))));
  return {explain,stationOrder:orderKeys.map(row=>row[1]),tied};
}

// D'Hondt by integer cross-products, ties decided by frozen district permutation.
export function allocate(votes,amount,ties) {
  const seats=votes.map(()=>0);
  for(let k=0;k<amount;k++) {
    let win=-1;
    for(let i=0;i<votes.length;i++) {
      if(!votes[i]) continue;
      if(win<0){win=i;continue;}
      const diff = votes[i]*(1+seats[win])-votes[win]*(1+seats[i]);
      if(diff>0 || (!diff && (ties[i]<ties[win] || ties[i]===ties[win] && i<win))) win=i;
    }
    if(win<0) break;
    seats[win]++;
  }
  return seats;
}
