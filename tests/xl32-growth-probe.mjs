// Independent reproduction, no passenger, command, persisted state or policy change.
import {create,advance} from '../development/society/model.mjs';
import {world63LifeSnapshot,world63LifeUnchanged} from '../development/society/world63-life-policy.mjs';
const start=1700000000000,state=create(start),snapshot=world63LifeSnapshot(state);
const before=state.npcs.length;
advance(state,start+21273000);
console.log({before,after:state.npcs.length,accepted:world63LifeUnchanged(snapshot,state)});
