// Only insert the new own-caravan observation in the existing protected
// household response and its already same-session UI. No SQL, routes, auth,
// cash-week, housing, transaction or lifecycle changes.
export function composeOwnCaravanHouseholdModule(source,projectOwnCaravanSlot,{reverse=false}={}){
 if(typeof source!=='string'||typeof projectOwnCaravanSlot!=='function')throw TypeError('source and projector required');
 const header="export function formalHouseholdProjection(row){";
 const insert=projectOwnCaravanSlot.toString()+'\n'+header;
 const before="  residence:personalResidence(p,row.tick),\n  own:{deposit:";
 const after="  residence:personalResidence(p,row.tick),\n  ownCaravan:projectOwnCaravanSlot(p,row.now,housingCatalogue.cities),\n  own:{deposit:";
 const renderAnchor=" add('p','本人银行存款：'+num(data.own.deposit)";
 const renderInsert=` const vehicle=data.ownCaravan;
 const vehicleLabels={'slot-not-recorded':'未见登记记录（未知，并非无车）','slot-explicitly-empty':'本人的该登记栏明确为空','slot-record-unverified':'存在记录，字段或车籍待核验','slot-own-record':'有标注自有的登记记录','slot-rental-record':'有未到期租用登记记录','slot-expired-rental-record':'有已到期租用登记记录','unverified':'待核验'};
 if(vehicle?.scope==='authenticated-self-native-caravan-slot'){
  add('p','本人车辆登记栏：'+(vehicleLabels[vehicle.status]??'待核验')+'。');
  add('p','仅核对本人当前原登记栏；未核验全家庭车辆、独立产权、车位、共享驾驶及地图实车，不能据此授予权利。');
 }
`+renderAnchor;
 const edits=[[header,insert],[before,after],[renderAnchor,renderInsert]];
 let result=source;
 for(const pair of edits){
  const [from,to]=reverse?[pair[1],pair[0]]:pair;
  if(result.split(from).length!==2)throw Error('household vehicle insertion anchor missing or ambiguous');
  result=result.replace(from,to)
 }
 if(result===source)throw Error('empty household vehicle change');
 return result
}
