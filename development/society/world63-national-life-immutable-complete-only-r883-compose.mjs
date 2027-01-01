import {createHash} from 'node:crypto';
const EXPECT='068a6a2d22fed7419075d8e716af446a80f013731e8cbf1ab1a40ea2fb2378fe',sha=s=>createHash('sha256').update(s).digest('hex'),anchor='async scheduled(e,t){let r=await Q(t,f2);',replacement='async scheduled(e,t){let r=await Q(t,__g10ImmutableScheduledStep);';
const append=`
async function __g10ImmutableScheduledStep(env){
 if(env?.WORLD63_NATIONAL_LIFE_QUEUE!=='disabled')return f2(env);
 const m=await import('./world63-national-life-immutable-complete-only.mjs');
 return m.stepWithImmutableNationalLifeReads(env,f2);
}
`;
export function composeImmutableScheduledOwner(host){if(sha(host)!==EXPECT||host.split(anchor).length!==2||host.includes('__g10ImmutableScheduledStep'))throw Error('wrong exact owner host');const candidate=host.replace(anchor,replacement)+append;if(undoImmutableScheduledOwner(candidate)!==host)throw Error('inverse');return candidate}
export function undoImmutableScheduledOwner(s){if(!s.endsWith(append)||s.split(replacement).length!==2)throw Error('wrong candidate');const h=s.slice(0,-append.length).replace(replacement,anchor);if(sha(h)!==EXPECT)throw Error('wrong inverse baseline');return h}
