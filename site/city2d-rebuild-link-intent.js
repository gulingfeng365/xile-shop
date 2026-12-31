// A previous tab can suggest where to walk. Its payload is not a location,
// a ticket, a free transfer or evidence of having boarded. The original
// client retains all storage access. Nothing from this hint is submitted.
const text=s=>typeof s==='string'&&s.length>0&&s.length<=96&&s.trim()===s&&!/[\u0000-\u001f:]/.test(s);
const route=s=>typeof s==='string'&&s.length<=126&&
  (s==='silver-bus:01'||/^city-physical-bus:[a-zA-Z0-9._:-]+$/.test(s));
const acceptable=q=>route(q?.service)&&text(q.from)&&text(q.to)&&q.from!==q.to&&
  (q.via===undefined||text(q.via)&&q.via!==q.from&&q.via!==q.to);

export function legacyBusIntent(saved,scope){
  if(typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||saved?.scope!==scope||saved.version!==1||
    !route(saved.key)||!text(saved.from)||!text(saved.to)||saved.to===saved.from||
    saved.line?.route!=null&&saved.line.route!==saved.key||saved.line?.mode!=null&&saved.line.mode!=='公交')return null;
  const end=saved.line?.throughTo??saved.to;
  const hint={from:saved.from,to:end,service:saved.key};
  if(end!==saved.to){
    if(!saved.line?.throughVehicle||saved.key==='silver-bus:01')return null;
    hint.via=saved.to;
  }
  return acceptable(hint)?hint:null;
}

export function oldStopPair(stations,intent){
  if(!acceptable(intent)||!Array.isArray(stations))return null;
  const prefix=intent.service==='silver-bus:01'?'silver-right:':'regional:city-physical-bus:';
  const matching=stations.filter(s=>s.kind==='bus'&&s.siteId.startsWith(prefix)&&s.siteId.endsWith(':'+s.name));
  const pairs=[];
  for(const from of matching){
    if(from.name!==intent.from)continue;
    const id=from.siteId.slice(0,-from.name.length)+intent.to;
    for(const to of matching)if(to.siteId===id&&to.name===intent.to&&to.city===from.city)pairs.push({from,to});
  }
  if(pairs.length!==1)return null;
  return {...pairs[0],service:intent.service,via:intent.via};
}

// A corridor can use a different public key on the next section. Require
// the actual first leg AND through destination in the current directory.
export function sameOldStops(pair,live){
  if(!pair||live?.siteId!==pair.from.siteId||live.name!==pair.from.name||live.kind!=='bus')return false;
  const choices=live.options.filter(q=>q.mode==='bus'&&q.service===pair.service&&q.from===pair.from.name);
  const first=choices.filter(q=>q.stops===1&&q.to===(pair.via??pair.to.name));
  return first.length===1&&(!pair.via||choices.filter(q=>q.stops>1&&q.to===pair.to.name).length===1);
}
