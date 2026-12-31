// Existing owner route handoff: no handler is registered by importing this
// module, and importing it does not create any world or grant a permission.
// A shared owner may dynamically import it AFTER that entry has loaded.
import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readAuthority} from './authority-read.mjs';
import {createGovernmentPublicSafetyReader,governmentPublicSafetyEntryAuthority} from './world63-g10-public-safety-government.mjs';

const read=createGovernmentPublicSafetyReader({authorize:authorizeWorld63,readAuthority});
// This symbol stays server-side; never marshal it in an HTTP or UI response.
export {governmentPublicSafetyEntryAuthority as governmentSafetyOwnerAuthority};
export function readGovernmentSafetyOwnerFeed(request,env,authority){
 return read(request,env,authority);
}
