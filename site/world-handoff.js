(() => {
  'use strict';
  const key='xile-world-handoff-v1';
  const pairs={legacy:'three',three:'legacy'};
  // Keep the transfer envelope aligned with the current three-walk world.
  // Both renderers consume the same southern lots. The receiver rechecks its
  // actual walkable bounds in case that optional import failed.
  const zones={
    legacy:{left:-33,right:33,south:-75,north:45},
    three:{left:-33,right:33,south:-75,north:45}
  };
  const clean=p=>{
    if(!p||![p.x,p.z,p.a,p.pitch].every(Number.isFinite)||p.x< -33||p.x>33||p.z< -75||p.z>45||p.pitch<-.77||p.pitch>1.39)return null;
    return {x:p.x,z:p.z,a:p.a%(Math.PI*2),pitch:Math.max(-.76,Math.min(.76,p.pitch))};
  };
  const supported=(target,p)=>{
    const zone=zones[target];
    return !!zone&&!!p&&p.x>zone.left&&p.x<zone.right&&p.z>zone.south&&p.z<zone.north;
  };
  window.XileWorldHandoff=Object.freeze({
    inThreeZone(p){return supported('three',clean(p));},
    save(from,to,pose){
      const p=clean(pose);
      if(!p||pairs[from]!==to||!supported(to,p))return false;
      try{sessionStorage.setItem(key,JSON.stringify({from,to,p,at:Date.now()}));return true;}catch{return false;}
    },
    take(to){
      const url=new URL(location.href);
      if(url.searchParams.get('transfer')!=='street')return null;
      let raw;
      try{raw=JSON.parse(sessionStorage.getItem(key));sessionStorage.removeItem(key);}catch{return null;}
      url.searchParams.delete('transfer');
      try{history.replaceState(history.state,'',url);}catch{}
      const elapsed=Date.now()-raw?.at;
      const p=clean(raw?.p);
      return raw?.to===to&&pairs[raw.from]===to&&elapsed>=0&&elapsed<=10*60e3&&supported(to,p)?p:null;
    }
  });
})();
