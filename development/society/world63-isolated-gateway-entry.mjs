// Standalone narrow same-origin route for the isolated pilot. No formal DB
// binding and no fallback proxy into the public world are needed or allowed.
import {withProvisionedIsolatedGateway} from './world63-isolated-login.mjs';
export default withProvisionedIsolatedGateway({fetch(){return new Response('not-open',{status:404,headers:{'Cache-Control':'no-store'}})}});
