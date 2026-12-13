(() => {
  'use strict';
  const key='xile-street-door-return';
  const route = value => {
    const u=new URL(value, location.origin);
    if(u.origin!==location.origin)return '';
    return u.pathname.replace(/\.html$/,'').replace(/\/$/,'')+(u.pathname.replace(/\.html$/,'')==='/shop'&&u.searchParams.get('zone')==='arena'?'?zone=arena':'');
  };
  const read = () => {
    try {
      const b=JSON.parse(sessionStorage.getItem(key));
      const age=Date.now()-b?.time;
      // M39 used the offline civic page as the service-centre door.
      if (b?.href==='/civic') b.href='/city-hall';
      return age>=0&&age<1800000&&typeof b.href==='string'&&[b.x,b.z,b.a,b.pitch].every(Number.isFinite)?b:null;
    } catch { return null; }
  };
  window.XileStreetReturn={
    save(href,{x,z,a,pitch},world='legacy'){
      try { sessionStorage.setItem(key, JSON.stringify({href,x,z,a,pitch,world:world==='three'?'three':'legacy',time:Date.now()})); } catch {}
    },
    take(){
      if(new URLSearchParams(location.search).get('return')!=='door')return null;
      const value=read();
      try { sessionStorage.removeItem(key); history.replaceState(history.state,'',location.pathname+(location.hash||'')); } catch {}
      return value;
    },
  };
  const b=read(), nav=document.querySelector('header.xile-nav');
  if(!b||!nav)return;
  const door=route(b.href),here=route(location.href);
  const inHall=door==='/city-hall' && ['/assembly','/elections','/civic'].includes(here);
  if(!door||!(door===here||inHall))return;
  const box=document.createElement('div');
  box.className='xile-return-strip';
  const link=document.createElement('a');
  link.textContent='← 回到门外';
  link.href=b.world==='three'?'/three-walk/?return=door':'/explore-legacy?return=door';
  box.append(link);
  nav.after(box);
})();
