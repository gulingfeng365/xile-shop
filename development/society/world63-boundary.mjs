// Trusted server context, never read from HTTP input or a Worker setting.
// The existing legacy entry does not receive this marker.
export const existingWorld63 = Symbol('world63-existing-world-only');
export const validWorld63 = state => Array.isArray(state?.firms)&&state.firms.length>=63*12&&
 Array.from({length:63*12},(_,i)=>state.firms[i]).every((firm,i)=>
  firm?.city===Math.floor(i/12)&&firm.sector===i%12);
