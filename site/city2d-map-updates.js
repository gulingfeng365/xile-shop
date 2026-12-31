import {mapKey,expectRevision,requireId,sameRevision,rectangle} from './city2d-map-contract.js';
import {overlaps} from './city2d-rebuild-block.js';

// Include the old and the new frontage. A closed bridge, moved platform or
// changed turn also alters the set of reachable shops and workplaces.
const listenersByLayer={
  buildings:['navigation','physics','population','economy','assets','transit','scene'],
  interiors:['navigation','physics','population','economy','assets','scene'],
  streets:['navigation','physics','population','economy','transit','assets','scene'],
  terrain:['navigation','physics','population','economy','transit','scene'],
  transit:['transit','navigation','population','economy','scene'],
  administrative:['geography','navigation','physics','population','economy','assets','transit','scene']
};
const systems=new Set(Object.values(listenersByLayer).flat());
const freeze=Object.freeze;
function snapshot(pin) {
  const {world,major,minor,frame,unitsPerMetre,revision,manifestDigest}=pin;
  return freeze({world,major,minor,frame,unitsPerMetre,revision,manifestDigest});
}
const sorted=set=>freeze([...set].sort());
function keys(ids) {
  if(!Array.isArray(ids))throw Error('invalid map dependencies');
  return new Set(ids.map(requireId));
}

// Keep disjoint edits separate. A district envelope alone can invalidate
// every tile on the stretch between two otherwise unrelated shops.
function districtScope(district,parts) {
  const plots=new Set(),streets=new Set(),layers=new Set(),systems=new Set(),objects=new Set();
  let west=Infinity,north=Infinity,east=-Infinity,south=-Infinity;
  for(const p of parts){
    for(const id of p.plots)plots.add(id);
    for(const id of p.streets)streets.add(id);
    objects.add(p.object);layers.add(p.layer);
    for(const sys of listenersByLayer[p.layer])systems.add(sys);
    const [x,y,w,h]=p.bounds;
    west=Math.min(west,x);north=Math.min(north,y);
    east=Math.max(east,x+w);south=Math.max(south,y+h);
  }
  return freeze({district,plots:sorted(plots),streets:sorted(streets),objects:sorted(objects),
    layers:sorted(layers),systems:sorted(systems),bounds:freeze([west,north,east-west,south-north]),
    parts:freeze(parts)});
}
function compare(a,b){
  if(a.object!==b.object)return a.object<b.object?-1:1;
  // At most two versions of a single object. A rollback covers the same
  // data in the same order, regardless of which side was the original.
  const x=JSON.stringify(a),y=JSON.stringify(b);
  return x===y?0:x<y?-1:1;
}

// This is an invalidation message, not an activation request. Neither private
// addresses nor asset, ticket, household or position data leave the owner.
export function mapUpdate(previous,current,changes) {
  if(sameRevision(previous,current)||previous.revision===current.revision)throw Error('revision already used');
  if(!Array.isArray(changes)||!changes.length)throw Error('empty map change');
  const ids=new Set(),scopes=new Map();
  for(const {kind,id,layer,before,after} of changes) {
    const object=mapKey(kind,id);
    if(typeof layer!=='string'||!Object.hasOwn(listenersByLayer,layer)||(!before&&!after)||ids.has(object))
      throw Error('invalid map change');
    ids.add(object);
    for(const side of [before,after]) {
      if(!side)continue;
      if(!rectangle(side.bounds))throw Error('missing map change extent');
      const areas=keys(side.dependencies??[]);
      areas.add(requireId(side.district));
      const part=freeze({object,layer,plots:sorted(keys(side.plots)),streets:sorted(keys(side.streets)),
        bounds:freeze([...side.bounds])});
      for(const district of areas){
        if(!scopes.has(district))scopes.set(district,[]);
        scopes.get(district).push(part);
      }
    }
  }
  const districts=sorted(scopes.keys()).map(id=>districtScope(id,scopes.get(id).sort(compare)));
  return freeze({type:'map.changed',previous:snapshot(previous),current:snapshot(current),districts:freeze(districts)});
}

// Only public dependencies are needed. A reader can follow a plot and
// its access streets across districts without subscribing with a person ID.
function select(scope) {
  if(scope==null)return null;
  const plots=keys(scope.plots??[]),streets=keys(scope.streets??[]);
  if(scope.bounds!=null&&!rectangle(scope.bounds))throw Error('invalid map extent');
  const bounds=scope.bounds?[...scope.bounds]:null;
  if(!bounds&&!plots.size&&!streets.size)throw Error('empty map scope');
  return p=>p.layer==='administrative'||p.plots.some(id=>plots.has(id))||
    p.streets.some(id=>streets.has(id))||bounds&&overlaps(bounds,p.bounds);
}

// Only the verified release reader calls apply after acquiring the next
// complete snapshot. A stale notification cannot overwrite a newer map.
export function createMapUpdates(initial) {
  expectRevision(initial,initial);
  let current=snapshot(initial),notifying=false;
  const subscribers=new Set();
  return freeze({
    pin:()=>current,
    subscribe(system,callback,districts=null,scope=null){
      if(!systems.has(system)||typeof callback!=='function')throw Error('invalid map listener');
      const sub={system,callback,areas:districts===null?null:keys(districts),matches:select(scope)};
      subscribers.add(sub);
      return ()=>subscribers.delete(sub);
    },
    apply(next,changes,expected){
      if(notifying)throw Error('nested map update');
      expectRevision(current,expected);
      const event=mapUpdate(current,next,changes),failures=[];
      current=event.current;
      notifying=true;
      try {
        for(const {system,callback,areas,matches} of [...subscribers]){
          const rows=[];
          for(const row of event.districts){
            if(!row.systems.includes(system)||areas&&!areas.has(row.district))continue;
            const parts=row.parts.filter(p=>listenersByLayer[p.layer].includes(system)&&(!matches||matches(p)));
            if(parts.length)rows.push(parts.length===row.parts.length?row:districtScope(row.district,parts));
          }
          if(rows.length){
            try{callback(freeze({...event,districts:freeze(rows)}))}
            catch{failures.push(system)}
          }
        }
      } finally {notifying=false}
      return {event,failures};
    }
  });
}
