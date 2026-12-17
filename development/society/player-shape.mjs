// Shared inert actor shape for the model and the official registration batch.
// No database, authentication, clock, account funding or entitlement side effects.
export function newBlankPlayer(){
 return {bag:{},energy:70,firm:null,role:null,xp:{},work:null,suspended:false,review:[],history:[]}
}
