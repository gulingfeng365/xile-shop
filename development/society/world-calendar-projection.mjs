// Display only. An authoritative clock sample and an explicitly supplied
// calendar revision determine the label; this module owns no clock or state.
const MAX_DATE_MS=8640000000000000n;
const UTC8_MS=28800000n;

/**
 * @param {number} worldMs authoritative clock sample, integer milliseconds
 * @param {{version:1,revision:string,anchorWorldMs:number,anchorDisplayMs:number}} config
 * anchorDisplayMs is an absolute UTC instant, not a local-epoch millisecond value.
 * Return null for an unknown revision schema or invalid input; callers can keep
 * their existing calendar label rather than guessing a new epoch.
 * @returns {{revision:string,displayInstantMs:number,localIso:string}|null}
 */
export function projectWorldCalendar(worldMs,config){
 if(!config||typeof config!=='object'||Array.isArray(config)||config.version!==1||
    typeof config.revision!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(config.revision)||
    ![worldMs,config.anchorWorldMs,config.anchorDisplayMs].every(Number.isSafeInteger))return null;
 const anchor=BigInt(config.anchorDisplayMs);
 const instant=anchor+BigInt(worldMs)-BigInt(config.anchorWorldMs);
 const local=instant+UTC8_MS;
 if([anchor,anchor+UTC8_MS,instant,local].some(x=>x < -MAX_DATE_MS||x > MAX_DATE_MS))return null;
 return {revision:config.revision,displayInstantMs:Number(instant),
  localIso:new Date(Number(local)).toISOString().slice(0,-1)+'+08:00'};
}
