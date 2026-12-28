// Deployment template: append this named entrypoint to the existing private
// xile-private-c38-world-origin Worker ONLY after separate approval. Keep all
// existing entrypoints/resources byte-identical. This is not a public route.
import { createC38OriginIdentityRead, parseC38IdentitySourceScope } from './c38-formal-pop-origin-read.mjs';
import { createC38PrivateArchiveReceiptReader } from './c38-formal-pop-origin-read.mjs';
export class C38FormalPopulationIdentityRead extends WorkerEntrypoint {
 async fetch(){return new Response(null,{status:404})}
 async readIdentity(query){const scope=parseC38IdentitySourceScope(this.env.C38_FORMAL_POP_READ_SCOPE);if(!scope)return null;const receipt=await this.readArchiveReceipt(scope);if(!receipt?.verified)return null;return createC38OriginIdentityRead({source,approvedScope:scope}).readIdentity(query)}
 async readArchiveReceipt(scope){return createC38PrivateArchiveReceiptReader({electionDb:this.env.XILE_ELECTION_DB,permanentArchive:this.env.C38_FORMAL_ARCHIVE_READ,approvedScope:this.env.C38_FORMAL_POP_READ_SCOPE})(scope)}
}
