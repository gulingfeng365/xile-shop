// This template is assembled as official-pages-config.mjs; the catalog module
// is emitted into the private worker graph after offline ECDSA/pin verification.
import source from './verified-c38-origin-catalog.mjs';
import {createOfficialPagesRuntime} from './official-pages-runtime.mjs';
const resolve=createOfficialPagesRuntime(source);
export async function resolveNationalPages(env){return resolve(env);}
