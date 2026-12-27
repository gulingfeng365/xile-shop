// Offline, source-only #1094 receipt text composer. One existing game
// acknowledgement; it never changes the game action, role, event or law.
const before='已受理，警员出勤',after='游戏事件已受理；本回执不确认警员出勤或到场。';
const escaped=s=>[...s].map(c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
async function sha(s){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('')}
export async function composeG10IncidentCopy(main,{parentSHA}={}){
 if(typeof main!=='string'||await sha(main)!==parentSHA)throw Error('wrong parent');
 const lower=main.toLowerCase(),variants=[before,escaped(before)],newVariants=[after,escaped(after)];
 if(newVariants.some(x=>lower.includes(x.toLowerCase())))throw Error('already applied or ambiguous candidate');
 const occurrences=[];for(let style=0;style<variants.length;style++){const word=variants[style].toLowerCase();let i=-1;while((i=lower.indexOf(word,i+1))>=0)occurrences.push({i,style})}
 if(occurrences.length!==1)throw Error('missing or duplicate receipt');
 const {i,style}=occurrences[0],prior=main.slice(i,i+variants[style].length),nextLiteral=newVariants[style];
 const quote=main[i-1];if(!['"',"'"].includes(quote)||main[i+prior.length]!==quote)throw Error('not a literal');
 const preceding=lower.slice(Math.max(0,i-3400),i-1),anchor=x=>preceding.includes((style===0?x:escaped(x)).toLowerCase());
 const decoded=preceding.replace(/\\u([a-f0-9]{4})/g,(_,v)=>String.fromCharCode(parseInt(v,16)));
 const directReturn=/\breturn\s*$/.test(decoded);
 // Deployed bundlers may express the same checked receipt as a comma
 // expression: return check(...), check(status==="accepted", ...), "...".
 const compiledReturn=/\breturn\b[\s\S]{0,900}\b[a-z_$][\w$]*\([a-z_$][\w$]*===['"]accepted['"],['"]当事人记录不存在['"]\),\s*$/.test(decoded);
 if(!(directReturn||compiledReturn)||!anchor('当事人记录不存在')||!anchor('事件已受理')||!anchor('对应条文已经变更'))throw Error('unexpected legal handler anchor');
 const next=main.slice(0,i)+nextLiteral+main.slice(i+prior.length);
 const rollback=(s)=>{if(s!==next)throw Error('not this candidate');return s.slice(0,i)+prior+s.slice(i+nextLiteral.length)};
 const restored=rollback(next);if(restored!==main)throw Error('bad restoration');
 return {main:next,rollback,report:{parentSHA,candidateSHA:await sha(next),rollbackSHA:await sha(restored),onlyReceiptLiteral:true}};
}
