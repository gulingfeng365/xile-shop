// Serialized into the dedicated document. Keep the browser entry self-contained,
// including after Worker bundling. No HTML or URLs come from a statistic.
export function installStatistics(archive,createCounter) {
  const byId=id=>document.getElementById(id);
  const content=byId('content'), notice=byId('notice'), stamp=byId('stamp');
  const download=byId('export'), refresh=byId('refresh'), auto=byId('auto');
  const tabs=[...document.querySelectorAll('[data-section]')];
  const fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
  const percent=new Intl.NumberFormat('zh-CN',{style:'percent',maximumFractionDigits:2});
  const num=v=>Number.isFinite(v)?fmt.format(v):'—';
  const rate=v=>!Number.isFinite(v)?'—':v>0&&v<.0001?'<0.01%':v<1&&v>.9999?'>99.99%':percent.format(v);
  const people=v=>Number.isFinite(v)?num(v)+' 人':'未核验';
  const count=v=>Number.isSafeInteger(v)&&v>=0;
  const fraction=(n,d)=>count(n)&&count(d)&&d>0?n/d:null;
  const duration=ms=>{
    if(!count(ms))return '未知';
    const t=Math.floor(ms/1000);
    if(t>=86400 && t%86400===0)return t/86400+' 天';
    if(t>=3600 && t%3600===0)return t/3600+' 小时';
    if(t>=60 && t%60===0)return t/60+' 分钟';
    return t>=86400 ? Math.floor(t/86400)+' 天 '+Math.floor(t%86400/3600)+' 小时' :
      t>=3600 ? Math.floor(t/3600)+' 小时 '+Math.floor(t%3600/60)+' 分' :
      t>=60 ? Math.floor(t/60)+' 分 '+t%60+' 秒' : t+' 秒';
  };
  const node=(tag,cls,...children)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    n.append(...children.filter(x=>x!=null));
    return n;
  };
  const div=(cls,...items)=>node('div',cls,...items);
  const small=t=>node('small','',t);
  const label=(s,style='')=>node('span','flag '+style,s);
  const note=(s,c='under')=>node('p',c,s);
  const title=s=>node('h2','',s);
  const head=(...xs)=>div('panelhead',...xs);
  const panel=(...xs)=>node('section','panel',...xs);
  const line=(s,v)=>div('statline',node('dt','',s),node('dd','',v));
  const svg=(tag,attrs)=>{
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
    return n;
  };
  const graphic=(box='0 0 24 24')=>svg('svg',{viewBox:box,'aria-hidden':true});
  const icon=key=>{
    const path={
      home:'M3 11 12 3 21 11M5 10v11h5v-7h4v7h5V10',
      work:'M3 7h18v13H3zM8 7V4h8v3M3 11l9 3 9-3M12 13v3',
      commute:'M2 7h17l-4-4m4 4-4 4M22 17H5l4-4m-4 4 4 4',
      walk:'M14 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6 12l2-3 4-1 3 4 4 1M12 8l-2 7 4 2 1 5M10 15l-2 4-4 2'
    };
    const s=graphic();
    s.append(svg('path',{d:path[key]}));
    return s;
  };
  function track(value,color='#00786d') {
    const s=svg('svg',{viewBox:'0 0 100 6',preserveAspectRatio:'none',class:'track','aria-hidden':true});
    s.append(svg('rect',{width:100,height:6,fill:'#edf1f3'}));
    if(Number.isFinite(value))s.append(svg('rect',{width:100*Math.max(0,Math.min(1,value)),height:6,fill:color}));
    return s;
  }

  let current=null, pending=null, atSettlement=false, reference=null;
  function route() {
    const p=new URLSearchParams(location.hash.slice(1));
    if(p.get('section')==='economy' && tabs.length>1)return {section:'economy'};
    const id=p.get('area');
    return {section:'population',area:/^YD(?:-[A-Z0-9]+){0,3}$/.test(id)?id:'YD',
      population:p.get('population')==='index'?'index':'scheduled',
      period:p.get('period')==='day'?'day':'hour'};
  }
  function navigate(changes) {
    const query=new URLSearchParams({...route(),...changes});
    const hash='#'+query;
    if(location.hash!==hash)location.hash=hash;
  }
  function button(text,cls,fn,key) {
    const b=node('button',cls,text);
    if(key)b.dataset.focus=key;
    b.addEventListener('click',fn);
    return b;
  }
  function segment(field,selected,values,aria,select=key=>navigate({[field]:key})) {
    const bar=div('seg');
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label',aria);
    for(const [key,name] of values) {
      const btn=button(name,'',()=>select(key),field+'-'+key);
      btn.setAttribute('aria-pressed',String(selected===key));
      bar.append(btn);
    }
    return bar;
  }
  const drill=id=>navigate({area:id,section:'population'});
  function chooseRegion(r) {
    if(!r.children.length)return null;
    const picker=node('select','region-picker');
    const to={federal:'州',state:'城市',city:'区'}[r.trail.at(-1).tier];
    const prompt='选择'+to;
    picker.setAttribute('aria-label',prompt);
    picker.dataset.focus='region-picker';
    picker.append(new Option(prompt,''));
    for(const c of r.children)picker.append(new Option(c.name,c.territoryId));
    picker.addEventListener('change',()=>{if(picker.value)drill(picker.value)});
    return picker;
  }
  function breadcrumbs(r) {
    const t=byId('trail');
    t.replaceChildren();
    if(r.section==='economy'){
      t.append('全国汇总　/　站长可见');
      byId('heading').textContent='民生与经济';
      return;
    }
    const last=r.trail.at(-1);
    const name=last.tier==='federal'?'全国概览':last.name;
    for(const item of r.trail.slice(0,-1)) {
      t.append(button(item.tier==='federal'?'全国':item.name,'',()=>drill(item.id),item.id),' / ');
    }
    t.append('模型人口 '+people(r.cohort.modelPopulation));
    byId('heading').textContent=name;
  }

  function redraw(r,key) {
    const x=content.querySelector('.tablewrap')?.scrollLeft;
    population(r);
    if(x)content.querySelector('.tablewrap')?.scrollTo(x,0);
    byId('events').querySelector('[data-focus='+key+']')?.focus({preventScroll:true});
  }

  // Keep just one explicit baseline of six aggregate counts, never a
  // history of personal data. Clear it across scopes, resets and logouts.
  const measures=['housed','onDuty','commuted','travelled','commuting','moving'];
  function comparable(r) {
    const b=reference,t=r.asOf;
    return !!b && r.section==='population' && b.area===r.area && b.population===r.population &&
      b.period===r.period && b.covered===r.events.covered &&
      b.multi===Object.hasOwn(r.events,'walked') && t.version>=b.asOf.version &&
      t.worldMs>=b.asOf.worldMs && t.worldMs-t.elapsedMs===b.asOf.worldMs-b.asOf.elapsedMs;
  }
  function differences(r) {
    if(!comparable(r))return null;
    const sameWindow=r.asOf.worldMs-r.fromWorldMs===reference.asOf.worldMs-reference.fromWorldMs;
    const changes={};
    for(const key of measures){
      const x=r.events[key],y=reference.events[key];
      const valid=sameWindow || (key!=='commuted' && key!=='travelled');
      changes[key]=valid && count(x) && count(y)?x-y:null;
    }
    return changes;
  }
  function compareButton(r) {
    if(archive || !count(r.events.covered) || r.events.covered===0)return null;
    const buttonEl=button(reference?'清除对照':'设为对照','linkbtn compare',()=>{
      if(pending || current!==r)return;
      const {area,population:group,period,fromWorldMs,asOf,events}=r;
      reference=reference?null:{area,population:group,period,fromWorldMs,asOf,covered:events.covered,
        multi:Object.hasOwn(events,'walked'),
        events:Object.fromEntries(measures.map(k=>[k,events[k]]))};
      redraw(r,'compare');
    },'compare');
    buttonEl.title=reference?'移除当前页面的对照数据':'在当前页面保留本次人数，刷新统计后查看增减';
    return buttonEl;
  }

  function eventPanel(r) {
    const e=r.events, unit=r.period==='hour'?'近 1 小时':'近 24 小时';
    const scope=segment('population',r.population,[['scheduled','本期准入'],['index','全部编号']],'统计人群');
    const period=segment('period',atSettlement?'settlement':r.period,
      [['settlement','结算时点'],['hour','近 1 小时'],['day','近 24 小时']],'通勤及出行统计时间（游戏时间）',key=>{
        if(pending || current!==r)return;
        // The same response already includes the last step at the saved
        // instant. Preserve a completed batch count and its version.
        const instant=key==='settlement';
        if(!instant && key!==r.period){
          atSettlement=false;
          navigate({period:key});
          return;
        }
        if(instant===atSettlement)return;
        atSettlement=instant;
        redraw(r,'period-'+key);
      });
    const size=div('fine','查询范围 ',node('b','',num(e.covered)),count(e.covered)?' 人':'');
    const metrics=node('dl','metrics');
    const changes=differences(r);
    function metric(key,name,field,caption) {
      const value=e[field],delta=changes?.[field];
      const comparison=!changes?null:node('span','change',delta===null?'无法比较':
        delta===0?'与对照持平':'比对照 '+(delta>0?'+':'−')+num(Math.abs(delta))+' 人');
      metrics.append(div('metric '+key,
        node('dt','',node('span','symbol',icon(key)),name),
        node('dd','',node('strong','big',num(value)),small(count(value)?'人':'待核验')),
        small(caption),comparison));
    }
    metric('home','登记入住','housed','居住与分房记录匹配');
    metric('work','当前在岗','onDuty','已到岗且在有效班次内');
    const multi=Object.hasOwn(e,'walked');
    metric('commute','通勤人数',atSettlement?'commuting':'commuted',(atSettlement?'结算时点':unit)+(multi?' · 已核实上班':' · 步行上班'));
    metric('walk','出行人数',atSettlement?'moving':'travelled',(atSettlement?'结算时点':unit)+(multi?' · 有移动记录':' · 实际步行'));
    const d=node('details','',node('summary','','查看事件依据与覆盖范围'),
      note('每项按 NPC 去重。通勤已计入出行，各项人数可以重叠。0 表示未查到合格记录，横线表示证据不足或数据源尚未接入。地区按初始归属划分。',''),
      note('已核实个人档案 '+people(e.materialized)+'，其中有当前居住记录 '+people(e.recordedHomes)+'。登记入住要求本人、家庭、房间与床位凭证相符，未核实本人是否进入住宅。',''),
      note('有任职记录 '+people(e.appointed)+'，持有效到岗记录 '+people(e.checkedIn)+'。当前在岗还须匹配工作地点与班次，已离岗或下班的人员不计。',''),
      note(multi?'行程须有乘客和实际位移凭证。通勤还须关联工作地点、班次与任命。步行回执另可核对面包店上班行程。':'通勤目前只覆盖能与面包店上班行程、工资预留核对的步行。出行只计正式步行回执。原地停留、初始定位、预计路线和车辆行程不计。',''),
      note('结算时点有移动回执的共 '+people(e.moving)+'，其中有通勤凭证 '+people(e.commuting)+'。时间窗以结算时点为终点。',''));
    const limits=div('panelhead coverage',note(multi?'按人跨方式去重。仅计已接入的行程回执，未接入线路的乘客不在统计内。':(atSettlement?'仅计结算时刻最后一条回执为步行的人。':'出行只计时间窗口内有步行回执的人。')+
      '通勤限于可核实的面包店上班行程。','fine'),compareButton(r));
    if(changes){
      const b=reference.asOf,elapsed=r.asOf.worldMs-b.worldMs;
      const when=b.local || '建档后 '+duration(b.elapsedMs);
      const differentSpan=!atSettlement && r.asOf.worldMs-r.fromWorldMs!==b.worldMs-reference.fromWorldMs;
      const status=note('对照时间 '+when+' · 版本 '+num(b.version)+' · '+
        (elapsed?'相隔 '+duration(elapsed):'同一结算时点')+'。对照仅保留在本页。'+
        (differentSpan?'两次实际覆盖的时长不同，通勤与出行人数暂不比较。':''),'fine comparison');
      status.setAttribute('role','status');
      limits.append(status);
    }
    const result=panel(head(div('scope',scope,size),div('pair',small('游戏时间'),period)),metrics,limits,d);
    if(multi&&!atSettlement){
      const grid=node('dl','modes');
      for(const [name,key,work] of [['步行','walked','commuteWalk'],['汽车','car','commuteCar'],
        ['公交','bus','commuteBus'],['电车','tram','commuteTram']]){
        grid.append(div('',node('dt','',name),node('dd','',people(e[key])),small('其中通勤 '+people(e[work]))));
      }
      d.before(grid,note('同一人换乘时分别计入各方式，分项不可直接相加。','fine'));
    }
    result.id='events';
    if(e.excluded>0)result.append(note('另有 '+num(e.excluded)+' 份档案未通过身份或状态校验，已从登记入住和在岗统计中排除。'));
    if(r.batches)result.append(note('已核对 '+num(r.batches)+' 批，共 '+people(e.covered)+'。自动刷新已暂停，可手动刷新查看最新结算。','batch-done'));
    if(e.limited?.length) {
      const names={members:'人员档案',shifts:'班次',motion:'出行'};
      const action=r.batches?'其余项目已核对，可用完整只读快照复核超限项。':
        createCounter?'可在下方分批核算。':'可请站长分批核算。';
      result.append(note(e.limited.map(k=>names[k]).join('、')+'记录超过本次查询上限。'+action));
    } else if([e.housed,e.onDuty,e.travelled,e.commuted].some(v=>v===null))
      result.append(note(e.covered===0?'所选地区暂无已核验的准入人口，可切换到全部编号。':'带横线的项目暂无可核实的来源，无法确认人数。'));
    if(createCounter && e.covered>0 && !r.batches && count(e.covered)){
      const pages=Math.ceil(e.covered/131072);
      const run=button('分批核算','count-run',()=>runBatches(run,status),'count');
      const status=small('站长可按同一结算版本核对 '+num(pages)+' 批。');
      status.setAttribute('role','status');
      const box=div('pair count-box',run,status);
      if(e.limited?.length)result.append(box);
      else d.append(box);
    }
    return result;
  }

  async function runBatches(run,status){
    if(pending || !current || !createCounter)return;
    const q=route();
    if(q.section!=='population' || !validate(current,q))return;
    const accept=createCounter(q),controller=new AbortController();
    const cancel=button('取消核算','linkbtn',()=>controller.abort(),'cancel-count');
    run.disabled=download.disabled=refresh.disabled=true;
    pending=controller;
    run.after(cancel);
    content.setAttribute('aria-busy','true');
    let tag,timeout;
    try{
      for(let i=1;i<=191;i++){
        const params=new URLSearchParams({feed:'national-statistics',...q,batch:String(i)});
        const headers={Accept:'application/json','X-Xile-Map-Mode':'national-63'};
        if(tag)headers['If-Match']=tag;
        if(i===1)status.textContent='正在核对第 1 批…';
        timeout=setTimeout(()=>controller.abort('timeout'),45000);
        const res=await fetch(location.pathname+'?'+params,{headers,credentials:'same-origin',cache:'no-store',signal:controller.signal});
        if(!res.ok)throw Error(String(res.status));
        const data=await res.json();
        clearTimeout(timeout);
        if(pending!==controller || controller.signal.aborted)throw Error('aborted');
        tag=res.headers.get('ETag');
        const result=accept(data,tag);
        if(result){
          if(!validate(result,q))throw Error('invalid');
          auto.checked=false;
          if(!comparable(result))reference=null;
          current=result;
          showTime(result.asOf);
          population(result);
          notice.replaceChildren();
          return;
        }
        status.textContent='已核对 '+num(i)+' / '+num(data.total)+' 批，全部通过后显示合计。';
      }
      throw Error('incomplete');
    }catch(error){
      if(pending!==controller)return;
      if(['401','403'].includes(error.message)){
        current=reference=null;
        content.replaceChildren();
        stamp.replaceChildren();
        byId('trail').replaceChildren();
        byId('heading').textContent='全国统计局';
        notice.textContent='站长会话已失效，请返回官网重新登录。';
        return;
      }
      const reason=error.message==='412'?'结算版本或凭证有变化，请重新核算。':
        error.message==='422'?'部分人员的历史记录超出分批上限，可使用完整只读快照。':
        controller.signal.aborted?(controller.signal.reason==='timeout'?'本批读取超时。':'已取消核算。'):'分批核验失败。';
      status.textContent=reason+'已丢弃本轮分批数据。';
    }finally{
      clearTimeout(timeout);
      if(pending===controller){
        pending=null;
        run.disabled=refresh.disabled=false;
        download.disabled=!current;
        cancel.remove();
        content.setAttribute('aria-busy','false');
      }
    }
  }

  function progress(c) {
    const stages=node('dl','progress');
    for(const [name,n,color] of [['身份已复核',c.reviewed,'#93aaba'],['模拟已准入',c.admitted,'#507393'],
      ['初始化覆盖',c.initializationCovered,'#2b9390'],['模拟活动人数',c.active,'#00695f']]) {
      const v=fraction(n,c.target);
      const value=node('dd','',node('strong','',num(n)),node('em','',rate(v)));
      stages.append(div('',div('statline',node('dt','',name),value),track(v,color)));
    }
    const result=panel(head(title('本期模拟进度'),label('目标 '+people(c.target),'blue')),
      note('各阶段按本期目标计算，占比独立，人数有重叠。','fine intro'),stages,
      node('dl','coverage-ledger',
        line('独立初始化',people(c.initialized)),
        line('沿用个人档案',people(c.reserved)),
        line('独立初始化时已成年',people(c.initializedAdults))),
      note('已准入 '+num(c.admittedPartitions)+' / '+num(c.targetPartitions)+' 个分区。初始化覆盖人数包含独立初始化和沿用个人档案两类。','fine'));
    if(c.issues.length){
      const stages={review:'身份复核',admission:'模拟准入',initialization:'初始化',activity:'活动',scope:'范围',source:'来源'};
      const reasons={invalid:'存在未通过核验的回执',unavailable:'缺少可核验来源',revoked:'有回执已撤销'};
      const messages=c.issues.map(item=>{
        const [s,v]=item.split('-');
        return (stages[s]||'统计')+(reasons[v]||'需复核');
      });
      result.append(note([...new Set(messages)].join('，')+'。'));
    }
    return result;
  }

  function activity(r) {
    const c=r.cohort;
    const result=panel(head(title('日常活动分布'),label('模拟记录','blue')),
      note('按各分区最新回执统计，计划中的工作与采购不计入实际事件。','fine'),
      node('dl','coverage-ledger',
        line('活动回执覆盖',people(c.activityCovered)),
        line('其中已转入个人档案',people(c.activityExcluded)),
        line('仍待有效回执',people(c.activityPending))));
    if(!c.activities || !c.active) {
      result.append(note(c.active===0?(c.activityCovered>0?'有回执的人员已全部转入个人档案。':'本期暂无模拟活动人数。'):'当前无法核验已保存的活动回执。','empty'));
      return result;
    }
    const categories=[
      ['rest','休息','#236c70'],['self_care','个人照料','#6d9eb0'],['learning','学习','#7a73b2'],
      ['livelihood_planning','生计规划','#385c92'],['provisioning_planning','采购规划','#d99c45'],
      ['social','社交','#c66c55'],['leisure','休闲','#77ad94']
    ];
    const ring=graphic('0 0 200 200'), list=node('dl','legend');
    let offset=0;
    for(const [key,name,color] of categories){
      const n=c.activities[key], size=100*n/c.active;
      if(size>0)ring.append(svg('circle',{cx:100,cy:100,r:84,fill:'none',stroke:color,'stroke-width':25,
        transform:'rotate(-90 100 100)',pathLength:100,'stroke-dasharray':size+' 100','stroke-dashoffset':-offset}));
      offset+=size;
      const dot=graphic('0 0 10 10');
      dot.setAttribute('width',10);dot.setAttribute('height',10);
      dot.append(svg('circle',{cx:5,cy:5,r:5,fill:color}));
      list.append(line(div('',dot,name),num(n)));
    }
    const caption=node('figcaption','',node('strong','',num(c.active)),small('模拟活动人数'));
    const lag=r.asOf.worldMs-c.throughMinMs;
    result.append(div('donut',node('figure','ring',ring,caption),list),
      note('覆盖 '+num(c.activePartitions)+' 个分区。'+(lag>0?'最早一份回执距当前结算 '+duration(lag)+'。':'回执已同步至当前结算时点。')));
    return result;
  }

  let regionalView='events';
  function regions(r) {
    const parent=r.trail.at(-1);
    if(!r.children.length)return null;
    const level={federal:'州',state:'城市',city:'区'}[parent.tier];
    const actual=regionalView==='events',coverage=regionalView==='coverage';
    const names=actual ? ['地区','查询范围','登记入住','当前在岗','通勤人数','出行人数'] :
      coverage ? ['地区','独立初始化','沿用个人档案','初始化时成年','活动回执覆盖','后转个人档案','待有效回执'] :
      ['地区','模型人口','本期目标','已准入','初始化覆盖','模拟活动人数','活动占目标'];
    const body=node('tbody');
    const header=node('tr','',...names.map(n=>node('th','',n)));
    const table=node('table',actual||coverage?'observed':'',node('thead','',header),body);
    table.setAttribute('aria-label',actual?'分地区事件统计':coverage?'分地区回执核对':'分地区模拟统计');
    for(const c of r.children) {
      const b=button(c.name+'　›','linkbtn',()=>drill(c.territoryId),c.territoryId);
      const x=fraction(c.active,c.target);
      const progress=div('pair',track(x),rate(x));
      const e=r.byArea[c.territoryId];
      const values=actual ? [b,num(e.covered),num(e.housed),num(e.onDuty),num(atSettlement?e.commuting:e.commuted),num(atSettlement?e.moving:e.travelled)] :
        coverage ? [b,num(c.initialized),num(c.reserved),num(c.initializedAdults),num(c.activityCovered),num(c.activityExcluded),num(c.activityPending)] :
        [b,num(c.modelPopulation),num(c.target),num(c.admitted),num(c.initializationCovered),num(c.active),progress];
      body.append(node('tr','',...values.map(v=>node('td','',v))));
    }
    const controls=div('seg');
    const box=panel(head(div('pair',title('分地区统计'),small(r.children.length+' 个'+level)),controls),
      note('按初始归属地统计，点击地区查看详情。'+(actual ?
        (r.population==='index'?'全部编号':'本期准入')+(atSettlement?' · 通勤与出行统计结算时点的最后一步。':
          ' · 通勤与出行统计近 '+(r.period==='hour'?'1':'24')+' 个游戏小时。'):
          coverage?'独立初始化人数等于活动回执覆盖人数加待回执人数。已转入个人档案者计入回执覆盖，从模拟活动人数中扣除。':'本期各阶段覆盖人数。'),'fine'),
      div('tablewrap',table));
    for(const [key,name] of [['events','已核实事件'],['simulation','模拟进度'],['coverage','核对回执']]){
      const b=button(name,'',()=>{
        if(key===regionalView)return;
        regionalView=key;
        const next=regions(r);
        box.replaceWith(next);
        next.querySelector('button[aria-pressed=true]').focus({preventScroll:true});
      },'view-'+key);
      b.setAttribute('aria-pressed',String(regionalView===key));
      controls.append(b);
    }
    return box;
  }

  let grain='day',indicator='onDuty';
  function historyPanel(r){
    if(!Object.hasOwn(r,'history'))return null;
    const box=panel();
    box.classList.add('trends');
    const options={onDuty:'在岗人数',housed:'登记入住',commuted:'近 24 小时通勤',travelled:'近 24 小时出行',
      moving:'结算时点出行',commuting:'结算时点通勤',covered:'查询范围',active:'模拟活动',initialized:'初始化覆盖'};
    const selector=node('select','region-picker');
    selector.setAttribute('aria-label','趋势指标');
    selector.dataset.focus='trend-indicator';
    for(const [key,name] of Object.entries(options))selector.append(new Option(name,key));
    selector.value=indicator;
    const periods=div('seg');
    const body=div('trend-body');
    const summary=node('output','fine');
    function draw(){
      for(const b of periods.children)b.setAttribute('aria-pressed',String(b.dataset.grain===grain));
      const rows=r.history?.[grain];
      if(!rows?.length){
        body.replaceChildren(note(r.history?'尚无已核验的历史记录。':'历史档案暂不可用。','fine'));
        return;
      }
      const calendar=stamp=>{
        const [y,m,d]=stamp.slice(0,10).split('-').map(Number);
        return grain==='year'?y:grain==='month'?y*12+m:Date.UTC(y,m-1,d)/86400000;
      };
      const values=rows.map(x=>x[indicator]).filter(count);
      const max=Math.max(1,...values),start=calendar(rows[0].stamp),end=calendar(rows.at(-1).stamp);
      const chart=svg('svg',{viewBox:'0 0 720 140',preserveAspectRatio:'none',class:'trend-chart','aria-hidden':true});
      for(const y of [8,70,132])chart.append(svg('line',{x1:6,x2:714,y1:y,y2:y,stroke:'#e0e9eb'}));
      const pointer=svg('line',{y1:4,y2:136,stroke:'#467788','stroke-dasharray':'4 3'});
      chart.append(pointer);
      const x=v=>start===end?360:6+708*(v-start)/(end-start);
      let last;
      for(const row of rows){
        const value=row[indicator],date=calendar(row.stamp);
        if(!count(value)){last=null;continue}
        const cx=x(date),cy=132-124*value/max;
        if(last && last.date+1===date)
          chart.append(svg('line',{x1:last.cx,x2:cx,y1:last.cy,y2:cy,stroke:'#00786d','stroke-width':2.5}));
        chart.append(svg('circle',{cx,cy,r:4,fill:'#00786d'}));
        last={cx,cy,date};
      }
      const seek=node('input','trend-range');
      seek.type='range';seek.min=0;seek.max=rows.length-1;seek.value=seek.max;
      seek.disabled=rows.length===1;
      seek.setAttribute('aria-label','选择归档日期');
      function inspect(){
        const row=rows[Number(seek.value)];
        pointer.setAttribute('x1',x(calendar(row.stamp)));pointer.setAttribute('x2',pointer.getAttribute('x1'));
        summary.textContent=row.stamp+' · '+options[indicator]+' '+people(row[indicator])+' · 覆盖 '+people(row.covered);
        seek.setAttribute('aria-valuetext',summary.textContent);
      }
      seek.oninput=inspect;
      inspect();
      body.replaceChildren(summary,chart,div('panelhead',small(rows[0].stamp.slice(0,10)),
        small(values.length?'最高 '+people(Math.max(...values)):'未核验'),small(rows.at(-1).stamp.slice(0,10))),seek);
    }
    selector.onchange=()=>{indicator=selector.value;draw()};
    for(const [k,label] of [['day','日'],['month','月'],['year','年']]){
      const b=button(label,'',()=>{grain=k;draw()},'trend-'+k);
      b.dataset.grain=k;
      periods.append(b);
    }
    box.append(head(title('全国历史趋势'),div('pair',selector,periods)),body,
      note('每期取最后一次核验值。未采集的日期断开显示，月、年数据不累加每日人数。','fine'));
    draw();
    return box;
  }

  function population(r) {
    const detail=byId('events')?.querySelector('details')?.open;
    const events=eventPanel(r);
    if(detail)events.querySelector('details').open=true;
    const first=head(div('pair',title('已核实事件'),label('按人去重')),chooseRegion(r));
    const rows=[first,events,historyPanel(r),div('grid2',progress(r.cohort),activity(r)),regions(r)].filter(Boolean);
    content.replaceChildren(...rows);
  }

  function economy(r) {
    const {employment:work,income:pay,housing:homes,vehicles:cars,business:firms,model}=r.economy;
    function financial(name,metric,rows,kind='记录样本') {
      const v=metric.unit==='ratio'?rate(metric.value):num(metric.value);
      const tag=label(kind,metric.model?'blue':'');
      const result=panel(head(node('h3','',name),tag),
        node('strong','big',v,metric.unit==='ratio'?null:small(metric.unit)),
        node('dl','',...rows.map(([k,n])=>line(k,num(n)))),
        note(metric.scope,'fine'));
      result.classList.add('financial');
      if(metric.groups?.length) {
        const hist=node('dl','hist');
        for(const g of metric.groups){
          hist.append(div('',node('dt','',g.name),track(fraction(g.count,metric.denominator),metric.model?'#426c99':'#16766e'),
            node('dd','',num(g.count))));
        }
        result.append(note(metric.model?'按收入水平分组 · 人数':'按实领总额分组 · 联邦币 / 账户数','fine'),hist);
      }
      if(metric.reason)result.append(note(metric.reason,'fine'));
      return result;
    }
    const m=model.employment, inc=model.income,h=homes.public;
    const observed=[];
    if(r.economy.observed){
      const {work:w,vehicles:v,residence:housing,survey:s}=r.economy.observed;
      observed.push(div('breakhead',title('全国 NPC 与住宅核验'),small('仅计有凭证的样本')),
        div('grid2 eco observed-economy',
          financial('成年 NPC 任职占比',w,[['核验成年人数',w.adults],['已任职',w.employed],['无任职',w.withoutJob],['近 7 日领薪账户',w.earners]]),
          financial('NPC 私家车持有率',v,[['核验人数',v.denominator],['自有',v.owned],['租用',v.rented],['明确无车',v.none],['无法核验',v.unknown]]),
          financial('当前登记入住人数',housing,[['已分配且在住登记套数',housing.occupied],['近 7 日迁居人数',housing.relocated],['原住户全部迁出套数',housing.released]]),
          financial('住宅实查空置率',s,[['登记套数',s.registered],['已实查',s.surveyed],['有人常住',s.occupied],['确认空置',s.vacant],['实查常住人数',s.residents]])));
    }
    content.replaceChildren(
      ...observed,
      div('breakhead',title('实际记录与样本'),small('各项分母独立')),
      div('grid2 eco',
        financial('申请后未任职占比',work,[['已核实任职人数',work.employed],['近 7 游戏日申请且仍未任职',work.seeking]]),
        financial('企业累计净盈亏',firms,[['已核验单位',firms.denominator],['盈利',firms.profitCount],['持平',firms.evenCount],['亏损',firms.lossCount],['未核验',firms.unverified],['营业收入',firms.revenue],['成本',firms.costs],['工资',firms.wages]]),
        financial('近 7 游戏日账户平均实领工资',pay,[['领薪账户',pay.recipients],['入账笔数',pay.payments],['实领总额',pay.total]]),
        financial('角色自有车辆占比',cars,[['核验角色',cars.denominator],['自有车辆角色',cars.owned],['租车角色',cars.rented],['无法核验',cars.unverified]]),
        financial('挂牌住房登记空置率',homes,[['挂牌套数',homes.listed],['产权登记',homes.owned],['有效租约',homes.rented],['出生住房保留',homes.birthReserved],['无上述登记',homes.numerator]]),
        financial('公共初始住房未分配率',h,[['已登记套数',h.registered],['已分配套数',h.assigned],['未分配套数',h.unassigned]])),
      div('breakhead',title('全国模型'),small('独立展示模拟账与初始分布')),
      div('grid2 eco',
        financial('模型失业率',m,[['就业人数',m.employed],['求职人数',m.seeking],['未分类人口',m.unclassified]],'就业模型'),
        financial('家庭等价月收入中位数',inc,[['覆盖人数',inc.people],['家庭数',inc.households]],'初始模型')));
  }

  function balanced(c) {
    const parts=(n,a,b)=>n===null || count(a)&&count(b)&&a+b===n;
    return parts(c.initializationCovered,c.initialized,c.reserved) &&
      (c.initializedAdults===null || count(c.initializedAdults)&&count(c.initialized)&&c.initializedAdults<=c.initialized) &&
      parts(c.activityCovered,c.active,c.activityExcluded) &&
      (c.activityPending===null || count(c.activityPending)&&count(c.activityCovered)&&
        c.activityPending+c.activityCovered===c.initialized);
  }
  function validate(r,q) {
    if(!r?.ok || r.schema!=='world63-statistics-v1' || r.readOnly!==true || r.section!==q.section ||
       !count(r.asOf?.worldMs) || !count(r.asOf.version))return false;
    if(q.section==='economy')
      return r.economy?.ok===true && r.economy.worldVersion===r.asOf.version && r.economy.worldMs===r.asOf.worldMs;
    if(q.area!==r.area || q.area!==r.trail?.at(-1)?.id || q.population!==r.population || q.period!==r.period)return false;
    const c=r.cohort,e=r.events;
    const within=(n,d)=>n===null||count(n)&&count(d)&&n<=d;
    const motion=x=>within(x.travelled,x.covered) && within(x.commuted,x.travelled) && within(x.moving,x.travelled) &&
      within(x.commuting,x.moving) && within(x.commuting,x.commuted);
    return balanced(c) && r.children.every(child=>balanced(child)&&motion(r.byArea[child.territoryId])) && c.territoryId===q.area && e.period===q.period && count(c.modelPopulation) && count(c.target) &&
      within(c.target,c.modelPopulation) && within(c.admitted,c.reviewed) && within(c.initializationCovered,c.admitted) &&
      within(c.activityCovered,c.initialized) && (e.covered===null || e.covered===(q.population==='scheduled'?c.admitted:c.modelPopulation)) &&
      within(e.housed,e.materialized) && within(e.onDuty,e.checkedIn) && within(e.checkedIn,e.appointed) &&
      motion(e) &&
      (!c.activities || Object.values(c.activities).reduce((a,b)=>a+b,0)===c.active);
  }

  function archived(q) {
    if(q.section==='economy')return archive.economy;
    const area=archive.reports[q.area];
    if(!area)return null;
    const {variants,...shared}=area;
    return {...shared,...q,...variants[q.population][q.period]};
  }
  function showTime(t) {
    const date=t.local?'游戏时间 '+t.local:'建档后 '+duration(t.elapsedMs);
    const lag=t.lagMs>=1000?' · 结算滞后 '+duration(t.lagMs):'';
    stamp.classList.toggle('paused',Boolean(t.paused||lag||archive));
    stamp.replaceChildren(node('b','',date),(t.paused?'时钟暂停 · ':'')+'结算版本 '+num(t.version)+lag);
  }
  async function load() {
    const q=route(), scroll=Boolean(current?.area!==q.area || current?.section!==q.section);
    pending?.abort();
    const controller=new AbortController();
    pending=controller;
    const timeout=setTimeout(()=>controller.abort(),30000);
    content.setAttribute('aria-busy','true');
    refresh.disabled=true;
    download.disabled=true;
    if(!current)notice.textContent='正在核对统计来源…';
    try {
      let r;
      if(archive)r=archived(q);
      else {
        const params=new URLSearchParams({feed:'national-statistics',...q});
        const res=await fetch(location.pathname+'?'+params,{headers:{Accept:'application/json','X-Xile-Map-Mode':'national-63'},
          cache:'no-store',credentials:'same-origin',signal:controller.signal});
        if(!res.ok)throw new Error(String(res.status));
        r=await res.json();
      }
      if(pending!==controller)return;
      if(!validate(r,q))throw new Error('invalid');
      const focus=document.activeElement?.dataset.focus;
      const x=content.querySelector('.tablewrap')?.scrollLeft;
      if(!comparable(r))reference=null;
      breadcrumbs(r);
      showTime(r.asOf);
      if(q.section==='population')population(r);else economy(r);
      notice.replaceChildren();
      for(const tab of tabs) {
        if(tab.dataset.section===q.section)tab.setAttribute('aria-current','page');
        else tab.removeAttribute('aria-current');
      }
      if(scroll)window.scrollTo(0,0);
      else {
        if(x)content.querySelector('.tablewrap')?.scrollTo(x,0);
        if(focus)[...document.querySelectorAll('[data-focus]')].find(b=>b.dataset.focus===focus)?.focus({preventScroll:true});
      }
      current=r;
      download.disabled=false;
    } catch(error) {
      if(pending!==controller)return;
      current=reference=null;
      content.replaceChildren();
      stamp.replaceChildren();
      byId('trail').replaceChildren();
      byId('heading').textContent='全国统计局';
      const message=error.message==='401'?'登录已失效，请返回官网重新登录。':error.message==='403'?
        '当前账号无权查看这份报表。':'统计来源暂时无法核验。';
      notice.replaceChildren(message,button('返回全国概览','',()=>{if(location.hash)location.hash='';else load()}));
    } finally {
      clearTimeout(timeout);
      if(pending===controller){
        pending=null;
        content.setAttribute('aria-busy','false');
        refresh.disabled=false;
      }
    }
  }
  download.addEventListener('click',()=>{
    if(!current || pending)return;
    const exported={...current};
    if(current.section==='population')exported.displayPeriod=atSettlement?'settlement':current.period;
    if(comparable(current))exported.comparison={reference,changes:differences(current)};
    if(archive?.synthetic)exported.synthetic=true;
    const url=URL.createObjectURL(new Blob([JSON.stringify(exported,null,2)],{type:'application/json'}));
    const a=document.createElement('a');
    a.href=url;
    a.download=(archive?.synthetic?'sample-':'')+'statistics-'+(current.area||'economy')+'-v'+current.asOf.version+'.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  tabs.forEach(tab=>tab.addEventListener('click',()=>navigate({section:tab.dataset.section})));
  refresh.addEventListener('click',load);
  window.addEventListener('hashchange',load);
  if(!archive) {
    // Keep automatic reads bounded even while the user switches tabs.
    let due=Date.now()+60000;
    function update() {
      if(auto.checked && !pending && !document.hidden && Date.now()>=due) {
        due=Date.now()+60000;
        load();
      }
    }
    setInterval(update,60000);
    document.addEventListener('visibilitychange',update);
  }
  load();
}
