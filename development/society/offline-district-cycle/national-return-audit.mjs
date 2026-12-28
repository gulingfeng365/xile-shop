// Independent check of the local two-coin allowance order. Each household
// has a strictly increasing series of possible grants, one at each balance
// B, B+2, ... below 200. All granted entries must precede all ungranted
// entries. Only the last paid and first unpaid entry per home are needed.
export function returnOrderCheck(day,homes){
 const ceiling=200,step=2,scale=256*ceiling*homes;
 if(!Number.isSafeInteger(day)||day<1||!Number.isSafeInteger(homes)||homes<1||
    !Number.isSafeInteger((ceiling+step)*scale))throw new RangeError('household audit: return scope');
 const start=(Math.imul(day,2654435761)>>>0)%homes;
 let last=-1,next=Infinity;
 return function check(h,initial,paid,hunger){
  if(initial>=ceiling)return; // The separate wallet check forbids a grant here.
  // At equal balances, higher prior hunger comes first. At equal hunger
  // a household starting in the bucket precedes households re-entering
  // it from below. Among those, earlier arrivals started higher, with
  // daily rotation breaking ties. Pack these keys without bit truncation.
  const rotation=(h+homes-start)%homes;
  const tie=((255-hunger)*ceiling+(ceiling-1-initial))*homes+rotation;
  const balance=initial+paid,key=balance*scale+tie;
  if(paid)last=Math.max(last,key-step*scale);
  if(balance<ceiling)next=Math.min(next,key);
  if(last>=next)throw new Error('household audit: return order');
 };
}
