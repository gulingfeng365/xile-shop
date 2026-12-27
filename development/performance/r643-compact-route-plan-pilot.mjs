// Prototype only: no production import, state writes, or live authority.
export function compactCrosstownCities({oldBook,survey,materialize,stations}){
 if(!Array.isArray(oldBook?.list)||!survey||typeof materialize!=='function'||typeof stations?.has!=='function')throw TypeError('invalid static inputs');
 const groups=new Map(),rows=new Map(),stems=new Map(),byNumber=new Map(),cache=new Map();
 const oldList=oldBook.list;
 for(const source of oldList){
  const {city,number}=source,id=city+'|'+number;
  if(byNumber.has(id))throw Error('duplicate number '+id);
  byNumber.set(id,source);
  if(!groups.has(city))groups.set(city,[]);
  groups.get(city).push(source);
  if(!city&&(number===5||number>=7&&number<=13))continue;
  const [j,first,deltas]=survey[id]??[];
  if(!Number.isSafeInteger(j)||!Number.isSafeInteger(first)||typeof deltas!=='string')throw Error('missing survey '+id);
  const stem=source.hub.replace(/站$/u,'');
  if(!rows.has(j))rows.set(j,[]);
  rows.get(j).push({city,first,deltas});
  if(!stems.has(stem))stems.set(stem,new Set());
  stems.get(stem).add(city);
 }
 function forCity(city){
  if(!groups.has(city))return null;
  if(!cache.has(city)){
   const added=new Map();
   const overlay={has:name=>stations.has(name)||added.has(name),set:(name,stop)=>{added.set(name,stop);return overlay;}};
   const adapter=materialize({list:groups.get(city)},overlay);
   cache.set(city,{adapter,added});
  }
  return cache.get(city);
 }
 // Same compact row membership as original: do not move or materialize the
 // actual world, and never use these planning hints as boarding proof.
 function fringe(i,j){
  if(rows.has(j))return null;
  for(const offset of [-1,1,-2,2])for(const row of rows.get(j+offset)??[]){
   let col=row.first;
   if(Math.abs(col-i)<=2)return {city:row.city,distance:Math.abs(offset)===1?.79:.92};
   for(const v of row.deltas){
    col+=v.charCodeAt(0)-84;
    if(Math.abs(col-i)<=2)return {city:row.city,distance:Math.abs(offset)===1?.79:.92};
   }
  }
  return null;
 }
 const ownerOf=key=>{const m=/^ct329\/(\d+)\|(\d+)\/-?1\/\d+$/.exec(key);return m&&byNumber.has(m[1]+'|'+m[2])?Number(m[1]):null};
 function route(key){
  const city=ownerOf(key);
  if(city===null)return null;
  const a=forCity(city)?.adapter;
  return a?.owns(key)?a:null;
 }
 function lookup(name){
  if(typeof name!=='string')return undefined;
  const pos=name.lastIndexOf('·');
  if(pos<0)return undefined;
  for(const city of stems.get(name.slice(0,pos))??[]){
   const found=forCity(city).adapter.lookup(name);
   if(found)return found;
  }
  return undefined;
 }
 function numbered(city,number){return byNumber.has(city+'|'+number)?forCity(city)?.adapter.book.numbers.get(city+'|'+number):undefined;}
 return {forCity,fringe,route,lookup,numbered,cities:[...groups.keys()],materializedCount:()=>cache.size};
}
