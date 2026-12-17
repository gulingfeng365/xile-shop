// A status-only presentation for in-world injuries; no imagery, blood,
// physical detail or client-supplied HTML. Do not display episode identifiers.
const kinds=Object.freeze({bruise:'挫伤',sprain:'扭伤',fracture:'骨折',concussion:'脑震荡',submersion:'溺水伤害'});
const regions=Object.freeze({torso:'躯干',upper:'上身',limbs:'四肢',whole:'全身'});
const stages=Object.freeze({active:'尚未恢复',recovering:'恢复中',recovered:'已恢复',ended:'角色生命已结束'});
const grades=Object.freeze({minor:'轻伤',moderate:'中度伤',severe:'重伤',terminal:'危重'});
const own=(o,key)=>typeof key==='string'&&Object.hasOwn(o,key)?o[key]:null;
export function injuryLabel(entry){
 const a=own(kinds,entry?.kind),b=own(regions,entry?.zone),c=own(grades,entry?.severity),d=own(stages,entry?.stage);
 return a&&b&&c&&d?{name:b+'：'+a,status:c+' · '+d}:null;
}
export function parseInjuryLabels(history){
 return Array.isArray(history)?history.slice(0,16).map(injuryLabel).filter(Boolean):[];
}
