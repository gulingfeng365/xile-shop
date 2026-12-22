// Changes only the pinned official logic. Never rebase the following
// identifiers onto a new minifier output without a new isolated review.
export async function installMarket352(out,source,digest){
 const end=out.indexOf('var fp=');
 if(end<0||await digest(out.slice(0,end))!=='8d78e559f953826c3a053ab11c474fc6a5ac51dad6dc53a7185a6caf4f0f9be4')throw Error('core drift');
 let core=out.slice(0,end);
 function edit(before,after){
  if(core.split(before).length!==2)throw Error('guard '+before.slice(0,40));
  core=core.replace(before,()=>after)
 }
 const gate='if(e[u2]&&n?.type==="attemptSpecial")';
 edit(gate,'if(e[u2]&&n?.type==="homeMarket"){const scope=await H3(A,t,f.state.people[t]);if(!scope||scope!==n.scope)throw new d0("角色已变化，请重新核对住房报价")}'+gate);
 edit('case"lease":{Y(Number.isInteger(n.unit)', 'case"homeMarket":Y(l,"本环境未开放公寓交易");[b,w]=Housing352.settleHome(e,t,n,Y);break;case"lease":{Y(!l&&!c.homeTitle,"请按公寓交易页的新报价办理");Y(Number.isInteger(n.unit)');
 edit('x=>x.lease?.unit===n.unit&&x.lease.until>e.tick','x=>x.homeTitle?.unit===n.unit||x.lease?.unit===n.unit&&x.lease.until>e.tick');
 edit('!m&&!c.assignment&&(c.lease?.until>e.tick','!m&&!c.assignment&&(!!c.homeTitle||c.lease?.until>e.tick');
 edit('let T=k7(h,t,r);','let T=k7(h,t,r);if(t&&e[u2])T.homeMarket=Housing352.homeMarketView(h,t);');
 edit('worldVersion:c,...o?{officialBackpackAvailable','worldVersion:c,...b?{homeMarket:Housing352.homeMarketView(l,t)}:{},...o?{officialBackpackAvailable');
 edit('Object.values(e.people).filter(l=>l.lease?.until>e.tick).map(l=>l.lease.unit)','Object.values(e.people).flatMap(l=>l.homeTitle?[l.homeTitle.unit]:l.lease?.until>e.tick?[l.lease.unit]:[])');
 edit('let H=k&&t.lease?.until>e.tick&&M1(t.lease.unit);','let residence=t.homeTitle??(t.lease?.until>e.tick?t.lease:null),H=k&&residence&&M1(residence.unit);');
 const family='H&&r.room===H.id+":1"';
 if(core.split(family).length!==3)throw Error('family');
 core=core.replaceAll(family,'H&&r.room===H.id+":"+(residence.floor??1)');
 edit('i(c==="shelter"&&n.lease?.until>e.tick&&n.lease.until>=A.due&&n.lease.city===A.city),n.lease.sharedUntil=A.due','Housing352.share(n,A,e.tick,c,i)');
 edit('i=o?.people?.[t],s=i?.lease;', 'i=o?.people?.[t],s=Housing352.housingAccess(i);');
 edit('!p4(s.until)||s.until<=Math.max(o.tick,Math.floor(n.worldMs/F))','(!i.homeTitle&&(!p4(s.until)||s.until<=Math.max(o.tick,Math.floor(n.worldMs/F))))');
 edit('unit:l.id+":1",city:l.city','unit:l.id+":"+(s.floor??1),city:l.city');
 const code=source.replace(/^import .*?;$/gm,'').replace(/^export /gm,'');
 return core+';const Housing352=((wards,apartment)=>{\n'+code+'\nreturn {share,settleHome,homeMarketView,housingAccess}})(X0,M1);\n'+out.slice(end)
}
