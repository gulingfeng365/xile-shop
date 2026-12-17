import {projectWorldCalendar} from './world-calendar-projection.mjs';

/**
 * Attach display metadata to one already-sampled, authoritative clock feed.
 * The caller owns the anchor revision. The feed's worldMs, pause state, rate,
 * and every other existing field remain authoritative, without conversion.
 * An unsupported display revision yields calendar:null, not a guessed epoch.
 */
export function attachWorldCalendar(sample,config){
 if(!sample||typeof sample!=='object'||Array.isArray(sample)||!Number.isSafeInteger(sample.worldMs))return null;
 return {...sample,calendar:projectWorldCalendar(sample.worldMs,config)};
}
