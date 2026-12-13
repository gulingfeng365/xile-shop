/* 喜乐虚构公共服务。无网络、无账户、无真实案件。 */
(() => {
  'use strict';
  const $=key=>document.getElementById('svc-'+key);
  const schema={
    police:{
      title:'联邦警务署 · 街区服务台',
      roles:{resident:'居民',officer:'服务台办事员',reviewer:'程序复核员'},
      descriptions:{
        resident:'提交便民报事、查看进展。结案后可对处理程序申请复核。',
        officer:'先受理，再核查；记录核查结果并通知居民后才可结案。',
        reviewer:'只核对告知与核查记录，不代替办事员认定事实或处罚。'
      },
      categories:{lost:'遗失招领',sign:'交通标志损坏',obstruction:'人行通道受阻',lighting:'公共路灯故障'},
      places:{crossing:'喜乐街口',market:'便利店前广场',archive:'文学档案馆门外',station:'联邦车站步行口'},
      stages:{filed:'待受理',accepted:'已受理',checking:'核查中',checked:'已有核查记录',closed:'已结案'}
    },
    relief:{
      title:'联邦国防军 · 民事救援处',
      roles:{coordinator:'救援协调员',reviewer:'独立监督员',observer:'居民观察员'},
      descriptions:{
        coordinator:'登记公共物资需求。核对物资与无障碍交接，再记录签收；不得自己批准监督结果。',
        reviewer:'核对实际签收记录、平等领取和申诉渠道。可以通过或退回补正。',
        observer:'查看救灾台账并反馈公共服务问题，不填写或上传任何个人资料。'
      },
      categories:{water:'安置点饮水',food:'避难点应急食品',blanket:'安置点保暖毯',hygiene:'临时清洁用品'},
      places:{north:'喜乐北侧临时安置点',civic:'街区活动中心避难点',school:'联邦社区礼堂物资点'},
      stages:{filed:'待核对',ready:'已核对物资',handed:'已交接 · 待监督',closed:'监督通过'}
    }
  };
  const issueTypes={info:'分配与领取信息不清',access:'无障碍领取不便',appeal:'意见反馈渠道不清'};
  const findings={found:'核查有明确记录，可转交相关设施维护或招领。',unknown:'现有资料不足，已说明未能核实的原因。',outside:'属于其他民事服务范围，已告知正确窗口。'};
  const stock={water:24,food:18,blanket:12,hygiene:15};
  const keys={police:'xile-services-police-v1',relief:'xile-services-relief-v1'};
  const maxRecords=80;
  const dates=new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
  let office='police', role='resident', sessionOnly=false;
  const isOwn=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k);
  const neat=(n,size)=>typeof n==='string' && n.length<=size;
  const rowValid=(stream,r)=>r && neat(r.id,80) && isOwn(schema[stream].categories,r.kind) &&
    isOwn(schema[stream].places,r.place) && isOwn(schema[stream].stages,r.stage) &&
    (r.review===undefined||['pending','done'].includes(r.review)) &&
    Array.isArray(r.events) && r.events.length<=35 && r.events.every(e=>e && neat(e.label,220) && Number.isFinite(e.at)) &&
    (stream==='police'||Array.isArray(r.issues) && r.issues.length<=3 && r.issues.every(i=>i && isOwn(issueTypes,i.kind) && ['open','done'].includes(i.state)));
  function restore(stream){
    try{
      const raw=localStorage.getItem(keys[stream]);
      if(!raw||raw.length>750000)return [];
      const rows=JSON.parse(raw);
      return Array.isArray(rows)?rows.slice(0,maxRecords).filter(r=>rowValid(stream,r)):[];
    }catch(_){sessionOnly=true;return [];}
  }
  const reports={police:restore('police'),relief:restore('relief')};
  const make=(tag,label,cl)=>{
    const e=document.createElement(tag);
    if(label!==undefined)e.textContent=label;
    if(cl)e.className=cl;
    return e;
  };
  const timeLabel=ms=>{try{return dates.format(ms);}catch(_){return '时间未知';}};
  function notify(message,error=false){
    $('status').textContent=sessionOnly ? message+' 此浏览器未能保存台账，刷新后可能丢失。' : message;
    $('status').dataset.tone=error?'error':message?'ok':'';
  }
  function persist(stream){
    try{localStorage.setItem(keys[stream],JSON.stringify(reports[stream]));}
    catch(_){sessionOnly=true;}
  }
  function options(el,values){
    const items=Object.entries(values).map(([value,label])=>{
      const option=make('option',label);option.value=value;return option;
    });
    el.replaceChildren(...items);
  }
  function timeline(item){
    const details=make('details');
    details.append(make('summary','查看流转记录'));
    const list=make('ol',undefined,'svc-events');
    for(const e of item.events){
      const line=make('li');
      line.append(make('span',timeLabel(e.at),'svc-event-time'),make('span',e.label));
      list.append(line);
    }
    details.append(list);
    return details;
  }
  const hasIssue=r=>r.issues?.some(i=>i.state==='open');
  const button=(label,action,cl)=>{
    const b=make('button',label,'svc-button'+(cl?' '+cl:''));
    b.type='button';b.addEventListener('click',action);return b;
  };
  function appendEvent(r,label){
    if(r.events.length>=35)r.events.shift();
    r.events.push({label,at:Date.now()});
  }
  function commit(r,label){
    const wasInRecord=$('list').contains(document.activeElement);
    appendEvent(r,label);persist(office);render();notify(label);
    if(wasInRecord)$('status').focus({preventScroll:true});
  }
  function change(r,who,from,to,label,examine=()=>true){
    if(role!==who||!reports[office].includes(r)||r.stage!==from||!examine())return;
    r.stage=to;commit(r,label);
  }
  function check(label){
    const wrapper=make('label',undefined,'svc-check');
    const input=make('input');
    input.type='checkbox';
    wrapper.append(input,document.createTextNode(label));
    return {wrapper,input};
  }
  function field(label,choices){
    const wrapper=make('label',label,'svc-field'),select=make('select');options(select,choices);
    wrapper.append(select);
    return {wrapper,select};
  }
  function policeControls(r,host){
    if(role==='officer'){
      if(r.stage==='filed')host.append(button('受理报事',()=>change(r,'officer','filed','accepted','已受理，并给出案号供居民查询。'),'svc-primary'));
      if(r.stage==='accepted')host.append(button('开始核查',()=>change(r,'officer','accepted','checking','开始核查街区设施或招领记录，只查看与报事相关的资料。'),'svc-primary'));
      if(r.stage==='checking'){
        const finding=field('核查结果',{
          '':'选择核查结果',found:'有明确核查记录',unknown:'资料不足',outside:'转介其他窗口'
        });
        const identity=check('核查摘要不含真实个人信息，也不推定个人责任。');
        host.append(finding.wrapper,identity.wrapper,button('保存核查结果',()=>change(r,'officer','checking','checked',
          '已记录核查。'+(findings[finding.select.value]||''),()=>{
            if(!isOwn(findings,finding.select.value)||!identity.input.checked){
              notify('请选择核查结果，并勾选隐私及不推定责任声明。',true);return false;
            }
            r.finding=finding.select.value;return true;
          }),'svc-primary'));
      }
      if(r.stage==='checked'){
        const notice=check('已告知模拟居民核查结果、处理结果和申请复核的途径。');
        host.append(notice.wrapper,button('结案',()=>change(r,'officer','checked','closed','已告知处理结果与复核途径，便民事项结案。',()=>{
          if(!notice.input.checked||!isOwn(findings,r.finding)){notify('先确认已告知，并保留核查结果。',true);return false;}return true;
        }),'svc-primary'));
      }
    }
    if(role==='resident'&&r.stage==='closed'&&!r.review){
      host.append(button('申请程序复核',()=>{
        if(office!=='police'||role!=='resident'||r.stage!=='closed'||r.review)return;
        r.review='pending';commit(r,'居民已申请程序复核。');
      }));
    }
    if(role==='reviewer'&&r.stage==='closed'&&r.review==='pending'){
      host.append(button('核对并答复复核',()=>{
        if(office!=='police'||role!=='reviewer'||r.stage!=='closed'||r.review!=='pending')return;
        r.review='done';commit(r,'复核已答复：已核对受理、核查和告知记录。未增加责任认定。');
      },'svc-primary'));
    }
  }
  function reliefControls(r,host){
    if(role==='coordinator'){
      if(r.stage==='filed'){
        const fairness=check('已核对各安置点需求，领取次序按需要安排，提供无障碍协助。');
        host.append(fairness.wrapper,button('核对物资与需求',()=>change(r,'coordinator','filed','ready',
          '已核对本次清单：'+stock[r.kind]+' 份。登记无障碍及平等领取安排。',()=>{
            if(!fairness.input.checked){notify('请先确认平等领取与无障碍安排。',true);return false;}return true;
          }),'svc-primary'));
      }
      if(r.stage==='ready'){
        const receipt=check('安置点已按清单签收，并公开领取信息及反馈方式，不登记个人身份。');
        host.append(receipt.wrapper,button('记录物资交接',()=>change(r,'coordinator','ready','handed',
          '安置点确认签收 '+stock[r.kind]+' 份。台账交给独立监督员核对。',()=>{
            if(!receipt.input.checked){notify('请先确认匿名签收及居民反馈方式。',true);return false;}return true;
          }),'svc-primary'));
      }
    }
    if(role==='observer'&&r.stage!=='closed'){
      const available=Object.fromEntries(Object.entries(issueTypes).filter(([key])=>!r.issues.some(i=>i.kind===key)));
      if(Object.keys(available).length){
        const issue=field('居民监督反馈',available);
        host.append(issue.wrapper,button('提交匿名反馈',()=>{
          if(office!=='relief'||role!=='observer'||r.stage==='closed'||!isOwn(issueTypes,issue.select.value)||r.issues.some(i=>i.kind===issue.select.value))return;
          r.issues.push({kind:issue.select.value,state:'open'});commit(r,'收到匿名反馈：'+issueTypes[issue.select.value]+'。等待独立监督答复。');
        }));
      }
    }
    if(role==='reviewer'){
      for(const issue of r.issues.filter(i=>i.state==='open')){
        host.append(button('答复反馈：'+issueTypes[issue.kind],()=>{
          if(office!=='relief'||role!=='reviewer'||issue.state!=='open')return;
          issue.state='done';commit(r,'已答复“'+issueTypes[issue.kind]+'”，在台账标记为已核对并说明改正。');
        }));
      }
      if(r.stage==='handed'){
        const audit=check('已核对物资签收、平等领取、无障碍协助及意见反馈途径。');
        host.append(audit.wrapper,button('通过独立监督',()=>change(r,'reviewer','handed','closed','独立监督通过，救援演练结束。',()=>{
          if(!audit.input.checked||hasIssue(r)){notify('请完成监督核对，并先答复尚未处理的反馈。',true);return false;}return true;
        }),'svc-primary'),
        button('退回补正',()=>change(r,'reviewer','handed','ready','独立监督退回，须重新核对签收与领取信息后再提交。')));
      }
    }
  }
  function render(){
    const listing=$('list'),data=schema[office],rows=reports[office];
    $('work-title').textContent=data.title;
    $('role-help').textContent=data.descriptions[role];
    $('form').hidden=office==='police'?role!=='resident':role!=='coordinator';
    $('scenario-label').textContent=office==='police'?'非紧急事项':'民事救援物资';
    $('submit').textContent=office==='police'?'递交模拟报事':'登记物资需求';
    $('empty').hidden=!!rows.length;
    $('record-title').textContent=office==='police'?'警务服务台账':'民事救援与独立监督台账';
    $('count').textContent=rows.length+' 条演练记录';
    const frag=document.createDocumentFragment();
    for(const r of rows){
      const li=make('li',undefined,'svc-record'),head=make('div',undefined,'svc-record-head');
      const title=make('h3',data.categories[r.kind]),badge=make('span',data.stages[r.stage],'svc-chip');
      head.append(title,badge);
      li.append(head,make('p',data.places[r.place]+' · '+r.id,'svc-note'));
      if(office==='police'){
        if(isOwn(findings,r.finding))li.append(make('p',findings[r.finding],'svc-note'));
        if(r.review)li.append(make('p',r.review==='pending'?'程序复核待答复':'程序复核已答复','svc-note'));
      }else{
        li.append(make('p','演练清单：'+stock[r.kind]+' 份。'+(hasIssue(r)?' 有居民反馈待答复。':''),'svc-note'));
      }
      li.append(timeline(r));
      const controls=make('div',undefined,'svc-actions');
      if(office==='police')policeControls(r,controls);else reliefControls(r,controls);
      if(controls.childElementCount)li.append(controls);
      frag.append(li);
    }
    listing.replaceChildren(frag);
  }
  function choose(){
    office=isOwn(schema,$('office').value)?$('office').value:'police';
    const data=schema[office];
    options($('role'),data.roles);role=$('role').value;
    options($('scenario'),data.categories);options($('location'),data.places);
    render();notify('');
  }
  $('office').addEventListener('change',choose);
  $('role').addEventListener('change',()=>{if(isOwn(schema[office].roles,$('role').value)){role=$('role').value;render();notify('');}});
  $('form').addEventListener('submit',ev=>{
    ev.preventDefault();
    if((office==='police'&&role!=='resident')||(office==='relief'&&role!=='coordinator'))return;
    const kind=$('scenario').value,place=$('location').value;
    if(!isOwn(schema[office].categories,kind)||!isOwn(schema[office].places,place))return;
    if(reports[office].length>=maxRecords){notify('本地台账已满，不能再登记；原有记录仍可查看和继续办理。',true);return;}
    const epoch=Date.now().toString(36).toUpperCase();
    const r={id:(office==='police'?'警':'援')+'-'+epoch+'-'+(reports[office].length+1),kind,place,stage:'filed',events:[]};
    if(office==='relief')r.issues=[];
    reports[office].unshift(r);
    commit(r,office==='police'?'模拟报事已递交，等待办事员受理。':'物资需求已登记。仅为民事救援演练，没有调拨实际物资。');
  });
  choose();
})();
