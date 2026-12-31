import {createHash} from 'node:crypto';
import {composePlayerMarketScope} from './compose-world63-g10-formal-player-market-quote-scope.mjs';
// The R838 composer is deliberately retained unmodified for its original
// pinned tests. R849 already declares marketCity for the separate formal
// nationwide seller interface in the same lexical scope. Rename only the
// two injected anchors, never the pre-existing host variable.
export const hostHashR849='d177396e343c0e3e5a27262b76c7c0f70226b2db3229360846ab16239f391407';
export const candidateHashR849='3a72e6bc9f3f087c5e8078784406ebacb43f60958a5da75ce02ec34526d18d95';
const sha=s=>createHash('sha256').update(s).digest('hex');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique R849 player-market correction');return s.replace(a,()=>b)};
export function composePlayerMarketScopeR849(host, expected=hostHashR849){
 if(sha(host)!==expected)throw Error('wrong exact market host');
 const previous=composePlayerMarketScope(host,expected);
 let output=one(previous.output,'marketRole=volunteerScope(),marketSnapshot=data,marketCity=city;','marketRole=volunteerScope(),marketSnapshot=data,g10PlayerMarketCity=city;');
 output=one(output,'marketSnapshot===data&&marketCity===city&&','marketSnapshot===data&&g10PlayerMarketCity===city&&');
 const after=sha(output);
 if(expected===hostHashR849&&after!==candidateHashR849)throw Error('unexpected R849 market result');
 return {output,before:expected,after};
}
