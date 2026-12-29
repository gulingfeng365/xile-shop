// These are the original entry and clock readers. Bundling selects only
// their dependencies and the national server scene, never a test shim.
import {authorizeWorld63} from '../../../society/world63-auth-entry.mjs';
import {readClock} from '../../../society/worker.mjs';
export {nationalCombat} from './combat-runtime.mjs';
import {wrapNational} from './entry.mjs';
export function attachNational(previous,options) {
 return wrapNational(previous,{...options,authorize:authorizeWorld63,readClock});
}
