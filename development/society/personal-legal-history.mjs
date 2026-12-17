// A private, bounded projection of already-recorded game proceedings. This
// is not a case writer, police dispatch, or a projection of raw case files.
const allowedAt=ms=>Number.isSafeInteger(ms)&&ms>=0;
function status(row){
 const label=typeof row.label==='string'&&row.label.length<=120?row.label:'';
 switch(row.classification){
 case '违法':
  return ['violation',/^[A-Z0-9-]{1,18} 次列车内吸烟$/.test(label)?'rail-smoking':'recorded'];
 case '犯罪':
  return ['criminal','recorded'];
 case '行政处置':
  return ['administrative',label==='行政拘留期满'?'completed':label==='行政拘留'?'detained':'recorded'];
 case '刑事程序':
  return ['procedure',label.startsWith('刑事拘留')?'detained':'recorded'];
 case '刑事判决':
  return ['judgment',label.startsWith('法院宣判')?'decided':
   label==='法院复核后维持判决'?'upheld':label.startsWith('法院复核后减轻')?'adjusted':
   label==='刑期届满，办理出所'?'completed':'recorded'];
 default:
  return null;
 }
}

export function personalLegalHistory(person){
 const records=person?.armory?.records;
 if(!Array.isArray(records))return [];
 return records.slice(0,24).flatMap(row=>{
  if(!allowedAt(row?.at))return [];
  const state=status(row);
  // No original label, coordinates, equipment details, IDs, witnesses, or
  // sentencing factors leave the account-scoped journal.
  return state?[{worldMs:row.at,category:state[0],outcome:state[1]}]:[];
 }).sort((a,b)=>b.worldMs-a.worldMs).slice(0,12);
}

// This is a separate optional read result so a tab already open on the
// previous client can continue showing court and employment records.
export function personalTrafficHistory(person,processedMs){
 const source=person?.tickets;
 if(!Array.isArray(source)||!allowedAt(processedMs))return [];
 const rows=new Map();
 for(const ticket of source.slice(0,24)){
  if(!Number.isSafeInteger(ticket?.id)||ticket.id<=0)continue;
  if(rows.has(ticket.id)||!allowedAt(ticket.at)||ticket.at>processedMs){rows.set(ticket.id,null);continue}
  const paid=allowedAt(ticket.paid)&&ticket.paid>0&&ticket.paid>=ticket.at&&ticket.paid<=processedMs;
  rows.set(ticket.id,{worldMs:paid?ticket.paid:ticket.at,
   outcome:paid?'paid':ticket.paid===undefined?'pending':'recorded',
   ...(Number.isSafeInteger(ticket.fine)&&ticket.fine>0?{fine:ticket.fine}:{})});
 }
 return [...rows.values()].filter(Boolean).sort((a,b)=>b.worldMs-a.worldMs).slice(0,6);
}
