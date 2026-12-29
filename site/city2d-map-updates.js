import {mapKey,expectRevision,requireId,sameRevision,rectangle} from './city2d-map-contract.js';

// What a local edit can invalidate. Actual affected objects and cross-border
// readers come from BOTH snapshots, never from the new centre point alone.
const listenersByLayer={
  buildings:['navigation','physics','population','economy','assets','transit','scene'],
  interiors:['navigation','physics','population','economy','assets','scene'],
  streets:['navigation','physics','population','transit','assets','scene'],
  terrain:['navigation','physics','population','transit','scene'],
  transit:['transit','navigation','population','scene'],
  administrative:['geography','navigation','physics','population','economy','assets','transit','scene']
};
const systems=new Set(Object.values(listenersByLayer).flat());
function snapshot(pin) {
  const {world,major,minor,frame,unitsPerMetre,revision,manifestDigest}=pin;
  return Object.freeze({world,major,minor,frame,unitsPerMetre,revision,manifestDigest});
}
const sorted=set=>Object.freeze([...set].sort());
function addAll(set,ids) {
  if(!Array.isArray(ids))throw Error('invalid map dependencies');
  for(const id of ids)set.add(requireId(id));
}

// This is an invalidation message, not an activation request. Neither private
// addresses nor asset, ticket, household or position data leave the owner.
export function mapUpdate(previous,current,changes) {
  if(sameRevision(previous,current)||previous.revision===current.revision)throw Error('revision already used');
  if(!Array.isArray(changes)||!changes.length)throw Error('empty map change');
  const ids=new Set(),scopes=new Map();
  for(const {kind,id,layer,before,after} of changes) {
    const key=mapKey(kind,id),affected=listenersByLayer[layer];
    if(!Array.isArray(affected)||(!before&&!after)||ids.has(key))throw Error('invalid map change');
    ids.add(key);
    for(const side of [before,after]) {
      if(!side)continue;
      if(!rectangle(side.bounds))throw Error('missing map change extent');
      const areas=new Set([requireId(side.district)]);
      addAll(areas,side.dependencies??[]);
      for(const district of areas){
        if(!scopes.has(district))scopes.set(district,{
          plots:new Set(),streets:new Set(),layers:new Set(),systems:new Set(),objects:new Set(),
          west:Infinity,north:Infinity,east:-Infinity,south:-Infinity
        });
        const row=scopes.get(district);
        addAll(row.plots,side.plots);
        addAll(row.streets,side.streets);
        row.objects.add(key);row.layers.add(layer);
        for(const sys of affected)row.systems.add(sys);
        const [x,y,w,h]=side.bounds;
        row.west=Math.min(row.west,x);row.north=Math.min(row.north,y);
        row.east=Math.max(row.east,x+w);row.south=Math.max(row.south,y+h);
      }
    }
  }
  const districts=sorted(scopes.keys()).map(district=>{
    const {plots,streets,layers,systems,objects,west,north,east,south}=scopes.get(district);
    return Object.freeze({district,plots:sorted(plots),streets:sorted(streets),objects:sorted(objects),
      layers:sorted(layers),systems:sorted(systems),bounds:Object.freeze([west,north,east-west,south-north])});
  });
  return Object.freeze({type:'map.changed',previous:snapshot(previous),current:snapshot(current),
    districts:Object.freeze(districts)});
}

// Only the verified release reader calls apply after acquiring the next
// complete snapshot. A stale notification cannot overwrite a newer map.
export function createMapUpdates(initial) {
  expectRevision(initial,initial);
  let current=snapshot(initial),notifying=false;
  const subscribers=new Set();
  return Object.freeze({
    pin:()=>current,
    subscribe(system,callback,districts=null){
      if(!systems.has(system)||typeof callback!=='function')throw Error('invalid map listener');
      const areas=districts===null?null:new Set(districts.map(requireId));
      const sub={system,callback,areas};
      subscribers.add(sub);
      return ()=>subscribers.delete(sub);
    },
    apply(next,changes,expected){
      if(notifying)throw Error('nested map update');
      expectRevision(current,expected);
      const event=mapUpdate(current,next,changes);
      const failures=[];
      current=event.current;
      notifying=true;
      try {
        for(const {system,callback,areas} of [...subscribers]){
          const rows=event.districts.filter(d=>d.systems.includes(system)&&(!areas||areas.has(d.district)));
          if(rows.length){
            try{callback(Object.freeze({...event,districts:Object.freeze(rows)}))}
            catch{failures.push(system)}
          }
        }
      } finally {notifying=false}
      return {event,failures};
    }
  });
}
