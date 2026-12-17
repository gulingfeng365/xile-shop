// Presentation scope: a single authenticated server projection in this map
// instance. This composite binds a local marker to its projected vehicle;
// it does not identify a global car, grant ownership or reserve a bay.
export function activeDepotTitle(snapshot, mayDrive, requested) {
 const title=snapshot?.me?.caravan, now=snapshot?.now;
 if (!title||snapshot.me.ride||!Number.isSafeInteger(now)||now<0||
     !Number.isSafeInteger(title.model)||title.model<0||
     !Number.isSafeInteger(title.city)||title.city<0||title.city>=63||
     !Number.isSafeInteger(title.purchased)||title.purchased<0||title.purchased>now||
     typeof title.plate!=='string'||!title.plate||typeof mayDrive!=='function'||!mayDrive(title.model)||
     requested!==undefined&&title.model!==requested)return null;
 const rental=title.rentedUntil!==undefined;
 const expires=rental?title.rentedUntil:title.insuredUntil;
 if(!Number.isSafeInteger(expires)||expires<=now)return null;
 return {city:title.city,model:title.model,key:JSON.stringify([title.city,title.model,title.purchased,title.plate,rental?expires:null])};
}
