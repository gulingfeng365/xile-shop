import {editionOf} from './national-editions.mjs';
import {check} from './national-roster.mjs';

// Largest district state is processed independently. Position owners are
// stored by rank, so two slots cannot occupy the same post in this format.
// Largest element sizes come first, so every packed view is aligned.
// A signed serving delta is positive for recipients and negative for donors.
export function columns({population:n,households:h,jobs:r,units:u,policy:kind}){
 const version=editionOf(kind);
 check(version>=4,'unknown-checkpoint-edition');
 const entries=[[Float64Array,u,'funds'],[Uint32Array,r,'holders'],[Uint32Array,u,'revenue'],
  [Uint32Array,u,'payroll']];
 if(version>=17)entries.push([Uint32Array,n-h,'openPockets','receipts'],[Uint32Array,n-h,'pockets','receipts']);
 if(version>=8)entries.push([Int32Array,h,'joint','receipts']);
 if(version>=6)entries.push([Uint32Array,r,'relief']);
 if(version>=5)entries.push([Uint32Array,u,'taxByUnit','receipts']);
 if(version>=13)entries.push([Uint16Array,h,'orders','receipts']);
 if(version>=15)entries.push([Uint16Array,h,'insurance','receipts'],[Uint16Array,h,'periodIncome','receipts']);
 if(version>=5)entries.push([Uint16Array,h,'benefits','receipts'],
  [Uint8Array,h,'spent','receipts'],[Uint8Array,h,'packs','receipts'],[Int8Array,h,'shared','receipts']);
 if(version>=13)entries.push([Uint8Array,n,'plates','receipts'],[Uint8Array,h,'aid','receipts']);
 return [...entries,[Uint8Array,u,'loss'],[Uint8Array,n,'experience'],
  [Uint8Array,h,'pantry','self'],[Uint8Array,n,'events','self']];
}
