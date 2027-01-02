// Standalone statistics client extension. No network, storage or global
// listeners. The parent replaces this subtree on every new verified read.
export function mountMacro(content,projection,scenario=null){
  if(!projection?.available||projection.schema!=='xl5_macro_view_1'||projection.area!=='YD')return;
  const enabled=projection.synthetic===true&&scenario?.synthetic===true;
  const fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
  const n=x=>Number.isFinite(x)?fmt.format(x):'—';
  const cash=x=>Number.isFinite(x)?n(x/100):'—';
  const el=(tag,cls,...values)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    node.append(...values);
    return node;
  };
  const div=(cls,...values)=>el('div',cls,...values);
  const label=t=>el('small','',t);
  const metric=(title,value,unit='')=>div('xm-value',label(title),el('b','',value),label(unit));
  function select(title,entries,start,change){
    const input=el('select');
    input.setAttribute('aria-label',title);
    for(const [key,text] of entries){
      const o=el('option','',text);o.value=key;input.append(o);
    }
    input.value=String(start);
    input.addEventListener('change',()=>change(input.value));
    return el('label','xm-field',label(title),input);
  }
  const body=div('xm-body'),tabs=div('xm-tabs'),controls=div('xm-tools');
  const heading=div('xm-head',el('h2','','宏观经济'),
    el('span','xm-stamp',projection.synthetic?'隔离测试 · 未发布':'站长只读'));
  const root=el('section','xl5_macro_panel',div('xm-header',heading,tabs),controls,body);
  root.setAttribute('aria-label','宏观经济');
  body.setAttribute('aria-live','polite');
  function monthly(){
    const groups=[['activity','实际活动'],['registered','固定编号人口'],['approved-model','获准模型估算']];
    const place=div('xm-place');
    function cohort(key){
      const months=projection.groups[key].months;
      if(!months.length){
        place.replaceChildren();
        body.replaceChildren(el('p','','没有可核验的已结算月份。缺少的金额、人数和价格均保留为空。'));
        return;
      }
      function show(period){
        const q=months.find(e=>e.period===period);
        const rows=div('xm-values',
          metric(q.sample?'样本价格指数':'固定篮子指数',n(q.index),'基期 100'),
          metric('净销售额',cash(q.netSales),'联邦币'),
          metric('工资总额',cash(q.payroll),'联邦币'),
          metric('期末就业',n(q.employed),'人'),
          metric('新增 / 关闭企业',n(q.entries)+' / '+n(q.closures),'家'),
          metric('当月 GDP',cash(q.gdp),'联邦币'));
        const note='覆盖 '+q.coverage.reported+' / '+q.coverage.expected+' 区 · 修订 '+q.revision+
          (q.sampleBreak?' · 首期或样本断点，暂停环比':' · 指数环比 '+(Number.isFinite(q.indexChange)?n(100*q.indexChange)+'%':'—'));
        const volumes=el('details','xm-more',el('summary','','查看销量、期末库存和价格'));
        for(const v of q.volumes)volumes.append(div('xm-line',el('b','',v.product),
          el('span','','售出 '+n(v.units)+' · 库存 '+n(v.stock)+' '+v.unit+' · 单价 '+cash(v.price))));
        body.replaceChildren(rows,label(note+'。缺项显示为 —。'),volumes);
      }
      const last=months.at(-1).period;
      place.replaceChildren(select('结算月',months.map(m=>[m.period,m.period]),last,show));
      show(last);
    }
    controls.replaceChildren(select('统计范围',groups,'activity',cohort),place);
    cohort('activity');
  }

  function graphic(basis,trial,month){
    const svg=(name,attrs,word)=>{
      const e=document.createElementNS('http://www.w3.org/2000/svg',name);
      for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
      if(word!==undefined)e.textContent=word;
      return e;
    };
    const axis=svg('svg',{viewBox:'0 0 550 188',role:'img','aria-label':'全国月度不变价增加值曲线，单位为亿联邦币'});
    const all=[...trial,...basis].map(a=>a[1]/1e8);
    const floor=10*Math.floor(Math.min(...all)/10);
    const gap=Math.max(10,Math.ceil((Math.max(...all)-floor)/30)*10);
    const x=i=>53+482*i/(trial.length-1),y=value=>151-42*(value-floor)/gap;
    for(let i=0;i<=3;i++){
      const v=floor+i*gap;
      axis.append(svg('path',{d:'M53 '+y(v)+'h482',stroke:'#d5e1e4'}),
        svg('text',{x:44,y:y(v)+4,'text-anchor':'end'},n(v)));
    }
    for(const i of [0,Math.round(trial.length/2)-1,trial.length-1]){
      axis.append(svg('text',{x:x(i),y:179,'text-anchor':i===0?'start':i===trial.length-1?'end':'middle'},trial[i][0]));
    }
    axis.append(svg('path',{d:'M'+x(month-1)+' 12V154',stroke:'#8a9aa3','stroke-dasharray':'3 4'}));
    for(const [data,colour] of [[basis,'#007166'],[trial,'#b74d25']]){
      const line=data.map((q,i)=>(i?'L':'M')+x(i)+' '+y(q[1]/1e8)).join(' ');
      axis.append(svg('path',{d:line,stroke:colour,fill:'none','stroke-width':2.5,
        'stroke-dasharray':data===trial?'6 3':'none','stroke-linejoin':'round'}),
        svg('circle',{cx:x(month-1),cy:y(data[month-1][1]/1e8),fill:colour,r:4,stroke:'white'}));
    }
    return axis;
  }
  function projectionView(){
    let shock='demand',limit=12,month=6;
    const choose=div('xm-place');
    function render(){
      const base=scenario.scenarios.baseline.slice(0,limit);
      const trial=scenario.scenarios[shock].slice(0,limit);
      const b=base[month-1],q=trial[month-1];
      const name=shock==='demand'?'需求下降':'供应中断';
      const legend=div('xm-legend',el('b','','不变价增加值 · 亿联邦币'),el('span','xm-base','无冲击'),el('span','xm-shock',name));
      const figure=el('figure','xm-plot',legend,graphic(base,trial,month));
      const values=div('xm-values',
        metric('相对无冲击月',n((q[1]/b[1]-1)*100)+'%','不变价增加值差异'),
        metric('期末就业',n(q[2]),'人'),
        metric('企业利润',n(q[3]/1e8),'亿联邦币'),
        metric('消费样本指数',n(q[4]),'基期 100'));
      const note=shock==='demand'?'家庭和资本下单额降低 28%':'农业和工业产能降至 63%，材料成本提高 26%';
      body.replaceChildren(div('xm-split',figure,values),
        label('模拟预测 · 第 4 至 8 月'+note+'。按接续项目和税后预算核算，基期为 2026 年 1 月。样本指数覆盖参考支出的 63.1%。'));
    }
    function periods(){
      month=Math.min(limit,month);
      const dates=scenario.scenarios.baseline.slice(0,limit).map(([date],i)=>[i+1,date]);
      choose.replaceChildren(select('查看月份',dates,month,x=>{month=Number(x);render()}));
      render();
    }
    controls.replaceChildren(
      select('对照情景',[['demand','需求下降'],['supply','供应中断']],shock,x=>{shock=x;render()}),
      select('时长',[[12,'1 年'],[60,'5 年'],[120,'10 年']],limit,x=>{limit=Number(x);periods()}),choose);
    periods();
  }
  const accountLine=(k,v)=>div('xm-line',label(k),el('b','',v));
  const hundredMillion=x=>n(x/1e10)+' 亿';
  function annualView(){
    const {periods,byArea,reference}=scenario.accounts;
    let level='federal',current=byArea.find(q=>q[0]==='YD'),year=0;
    const layers=[['federal','全国'],['state','12 州'],['city','63 市'],['district','296 区']];
    const lookup=new Map(byArea.map(r=>[r[0],r]));
    const location=div('xm-place');
    function render(){
      const [id,name,,,history]=current;
      const [nominal,real,per,constant,wage,profit,jobs,active,exits,ag,industry,services,build,people,gap]=history[year];
      const last=history[year-1];
      const [baseYear,plBasic,plMarket,netTax]=reference;
      const local=div('xm-city',el('h3','',name+' · '+periods[year]+' 年'),
        accountLine('年均人口',n(Math.round(people))+' 人'),
        accountLine('期末在职',n(jobs)+' 人'),
        accountLine('税前工资',hundredMillion(wage)),accountLine('税后利润',hundredMillion(profit)),
        accountLine('期末企业 / 当年退出',n(active)+' / '+n(exits)+' 家'),
        accountLine('经营资金缺口',cash(gap)));
      const parts=div('xm-city',el('h3','','行业贡献 · 现价增加值'),
        ...[['农业',ag],['工业',industry],['服务业',services],['建筑业',build]].map(([key,x])=>
          accountLine(key,hundredMillion(x)+' · '+n(100*x/nominal)+'%')),
        accountLine('工资占增加值',n(100*wage/nominal)+'%'),
        accountLine('实际增速',last?n((real/last[1]-1)*100)+'%':'基期'));
      const stats=div('xm-values xm-annual',
        metric('现价增加值',hundredMillion(nominal),'联邦币'),metric('不变价增加值',hundredMillion(real),'联邦币'),
        metric('人均现价',cash(per),'联邦币 / 人'),metric('人均不变价',cash(constant),'联邦币 / 人'));
      body.replaceChildren(stats,div('xm-columns xm-cash',local,parts),
        ...(id==='YD'?[el('p','xm-bank-note','波兰 '+baseYear+' 年人均增加值 '+n(plBasic)+' 兹罗提，加人均产品净税 '+
          n(netTax)+' 后，市场价 GDP 为每人 '+n(plMarket)+' 兹罗提。')]:[]),
        label('模拟预测 · 2026 年 1 月基价，按生产地归属。产品税和补贴尚未接入，按增加值比较。工资采用标准 44 班。'));
    }
    function chooseArea(){
      const list=byArea.filter(r=>r[2]===level);
      current=list[0];
      location.replaceChildren(...(level==='federal'?[]:[select('核算地区',list.map(r=>[r[0],
        level==='district'?lookup.get(r[3])[1]+' · '+r[1]:r[1]]),current[0],v=>{current=lookup.get(v);render()})]));
      render();
    }
    controls.replaceChildren(select('核算层级',layers,level,v=>{level=v;chooseArea()}),location,
      select('核算年份',periods.map((v,i)=>[i,v]),year,v=>{year=Number(v);render()}));
    chooseArea();
  }
  function capitalView(){
    const {funding,reference}=scenario.accounts;
    const labels=[['operating','税后预算 · 接续项目'],['continuing','税前预算 · 接续项目'],['staged','税前预算 · 无前期项目']];
    let policy='operating',month=1;
    const where=div('xm-place');
    function update(){
      const list=funding.find(r=>r[0]===policy)[1];
      month=Math.min(month,list.length-1);
      function render(){
        const [period,start,orders,paid,unfilled,credits,end,profit,fixed,interest,held]=list[month];
        const last=list[month-1];
        const change=last?n(100*(paid/last[3]-1))+'%':'首期';
        const row=(key,v)=>accountLine(key,hundredMillion(v));
        const left=div('xm-city',el('h3','',period+' · 资金进出'),
          row('期初余额',start),row('本期转入',credits),row('实际付款',paid),row('期末余额',end));
        const right=div('xm-city',el('h3','','本期转入来源'),
          row('企业转出利润',profit),row('固定费用',fixed),row('利息',interest),
          row('另列 · 延至下期的计划资金',held));
        const note=policy==='operating'?'首年付款资金的 '+n(100*reference[6])+'% 来自企业转出利润。初始预算已扣除应缴税款，前期项目按进度结转。':
          policy==='continuing'?'开局按税前利润安排采购，后续按税后可用资金结算。':'首月没有前期项目可结转，延后的项目资金使次月下单额减少。';
        body.replaceChildren(div('xm-values xm-annual',metric('下单额',hundredMillion(orders),'联邦币'),
          metric('实际成交',hundredMillion(paid),'联邦币'),
          metric('未成交',cash(unfilled),'联邦币'),
          metric('成交环比',change,last?'上月成交 '+hundredMillion(last[3]):'没有上期数据')),
          div('xm-columns xm-cash',left,right),el('p','xm-bank-note',note),
          label('模拟预测 · 资金按联邦币核算。采购用途尚未逐笔确认，不能全部计为固定资本形成。'));
      }
      where.replaceChildren(select('采购月份',list.map((r,i)=>[i,r[0]]),month,v=>{month=Number(v);render()}));
      render();
    }
    controls.replaceChildren(select('开局方案',labels,policy,v=>{policy=v;update()}),where);
    update();
  }
  function burden(){
    const {areas,wages}=scenario;
    let id=areas[0].id,group='low';
    const profiles=[['low','最低工资单亲户'],['single','单身租户'],['parents','双职工带孩'],['rural','乡村家庭'],['upper','较高收入户']];
    function render(){
      const c=areas.find(a=>a.id===id);
      const [net,rent,needs,left,extra,children]=c.incomes[group];
      const row=(k,v)=>div('xm-line',label(k),el('b','',v));
      const local=div('xm-city',el('h3','',c.name+' · 2026 模拟年'),
        row('现价增加值（亿联邦币）',n(c.nominal/1e10)),
        row('人均不变价增加值（联邦币）',cash(c.perCapita)),row('年末就业人数',n(c.employed)),
        row('基期月租（联邦币）',cash(rent)));
      const family=div('xm-city',el('h3','','波兰扣缴参照 · 月度联邦币'),
        row('家庭到手工资',cash(net)),row('必要支出（含租金）',cash(needs)),
        row('无补贴结余',cash(left)),row('儿童均获批 800+ 后结余',children?cash(extra):'不适用'));
      body.replaceChildren(div('xm-columns',local,family),
        label('2026 年 1 月基期情景 · 全职最低 '+cash(wages[0])+'，估算到手 '+cash(wages[1])+
          '。中位 '+cash(wages[2])+'，估算到手 '+cash(wages[3])+'。按波兰日常购买力比较，未核定任何家庭的补贴资格。'));
    }
    controls.replaceChildren(select('城市',areas.map(c=>[c.id,c.name]),id,x=>{id=x;render()}),
      select('家庭类型',profiles,group,x=>{group=x;render()}));
    render();
  }
  function salaryView(){
    const {banks,regions}=scenario.banking;
    const brands=new Map(banks.map(row=>[row[0],row]));
    const tiers={national:'全国性商业银行',state:'州银行',city:'城市银行',cooperative:'地方合作银行'};
    const options=Object.entries(tiers);
    const choose=div('xm-place');
    let current=regions[0],tier='national',bank='yuandan';
    const row=(name,txt)=>div('xm-line',label(name),el('b','',txt));
    const money=x=>x>=1e10?n(x/1e10)+' 亿':cash(x);
    function render(){
      const [id,name,branches,all,records]=current;
      const q=records.find(r=>r[0]===bank);
      const [,title,,branchesAll,source,service]=brands.get(bank);
      const share=100*q[4]/all[4];
      const progress=el('progress','xm-pct');
      progress.setAttribute('aria-label',title+'占本地区模拟净薪比例');
      progress.max=100;progress.value=share;
      const area=div('xm-city',el('h3','',name+' · 30 个游戏日'),
        row('领薪人数',n(all[1])),row('税前工资',money(all[2])),
        row('代扣款',money(all[3])),row('实际出勤净薪',money(all[4])),
        label('联邦币 · 此情景按工资总额代扣 20%'));
      const note=source==='existing-account'?'原有收款行':source==='directory-only'?'原名录品牌，未开通代发':'候选机构，未开通代发';
      const detail=div('xm-city',el('h3','',title+' · '+tiers[tier]),
        ...(service?[row('服务州',service.join('、'))]:[]),
        row('全国估计网点',n(branchesAll)),row(name+'估计领薪人数',n(q[1])),
        row('估计净薪',money(q[4])),row('占当地净薪',n(share)+'%'),progress,label(note));
      const employees=el('section','xm-staff',
        el('h3','',title+'在'+name+'的用工 · 第 30 天'),
        div('xm-values',metric('工作单位',n(q[5]),'处'),metric('任职员工',n(q[6]),'人'),
          metric('当天出勤',n(q[7]),'人'),metric('当天轮休',n(q[8]),'人'),
          metric('带薪班次',n(q[9]),'班'),metric('未占用岗位',n(q[12]-q[6]),'个')),
        label('按候选网点归属统计原单位排班。'+(q[10]?'其中代班 '+n(q[10])+' 人。':'')+
          (q[11]?n(q[11])+' 处全天无人出勤。':'每处均有员工出勤。')));
      body.replaceChildren(div('xm-columns',area,detail),employees,
        el('p','xm-bank-note',name+'有 '+n(branches)+' 个候选网点，覆盖 '+n(records.length)+' 家银行。中央银行另列。'),
        el('p','xm-bank-note',options.map(([key,text])=>text+' '+records.filter(r=>brands.get(r[0])[2]===key).length+' 家').join(' · ')),
        label('隔离推演 · 工资按出勤核算。收款行按原网点岗位分布估计，不代表已开户或已跨行支付。'));
    }
    function bankSelect(){
      const choices=current[4].map(r=>brands.get(r[0])).filter(r=>r[2]===tier);
      bank=choices[0][0];
      choose.replaceChildren(select('银行名称',choices.map(r=>r.slice(0,2)),bank,k=>{bank=k;render()}));
      render();
    }
    controls.replaceChildren(select('银行地区',regions.map(r=>r.slice(0,2)),current[0],k=>{
      current=regions.find(r=>r[0]===k);
      bankSelect();
    }),select('银行类型',options,tier,k=>{tier=k;bankSelect()}),choose);
    bankSelect();
  }
  function familyView(){
    const groups=scenario.familyCash;
    const locations=[['YD','全国'],...scenario.areas.map(c=>[c.id,c.name])];
    let detail='family',period=groups[0].months[0].period,area='YD';
    const line=(title,value)=>div('xm-line',label(title),el('b','',value));
    const money=x=>Math.abs(x)>=1e10?n(x/1e10)+' 亿':cash(x);
    function render(){
      const i=locations.findIndex(r=>r[0]===area);
      const month=groups.find(g=>g.policy==='operating')?.months.find(q=>q.period===period);
      if(!month?.records[i]){
        body.replaceChildren(el('p','','本期家庭收支尚未核对。'));return;
      }
      const [homes,people,income,paid,food,bills,opening,closing,short,shortFood,draws,empty]=month.records[i];
      if(detail==='payments'){
        const [adults,workers,gross,tax,net,transfers,purchases,off,offPaid,offEmpty,zero,below,minimum,shifts]=month.payments[i];
        const wages=div('xm-city',el('h3','',locations[i][1]+' · 工资到账'),
          line('用人单位扣款',money(gross)),line('代扣缴费',money(tax)),
          line('本人实收工资',money(net)),line('养老金与补助',money(transfers)),
          line('家庭总收入',money(income)));
        const personal=div('xm-city',el('h3','','成年人个人账户'),
          line('消费扣款',money(purchases)),line('月末轮休且有薪',n(offPaid)+' 人'),
          line('轮休且零余额',n(offEmpty)+' 人'),line('月末零余额',n(zero)+' 人'),
          line('月末低于 1 联邦币',n(below)+' 人'));
        body.replaceChildren(div('xm-values xm-annual',
          metric('工资到账',n(workers)+' 人',n(shifts)+' 个带薪班次'),
          metric('成年人',n(adults)+' 人','逐人核对余额'),
          metric('月末轮休',n(off)+' 人','只计当月末日'),
          metric('最低月末余额',cash(minimum),'联邦币')),
          div('xm-columns xm-cash',wages,personal),
          label('隔离银行回执 · 每 30 个游戏日核算，薪资只发给当月实际工作者。轮休不扣除已完成班次的工资。'),
          el('p','xm-bank-note','金额为联邦币。沿用原银行的隔离账户，不含市场租金。未开通候选银行代发。'));
        return;
      }
      const balance=closing-opening,ratio=income?paid/income:null;
      const summary=div('xm-city',el('h3','',locations[i][1]+' · 家庭资金'),
        line('期初结余',money(opening)),line('当期收入',money(income)),
        line('当期消费',money(paid)),line('期末结余',money(closing)),
        line(balance<0?'净动用积蓄':'新增积蓄',money(Math.abs(balance))));
      const uses=div('xm-city',el('h3','','发薪前的生活费'),
        line('基本支出预算',money(bills)),line('其中食品预算',money(food)),
        line('基本支出不足',n(short)+' 户'),line('其中食品预算不足',n(shortFood)+' 户'),
        line('发薪前余额为零',n(empty)+' 户'));
      const totals=div('xm-values xm-annual',
        metric('家庭数',n(homes),'共 '+n(people)+' 人'),
        metric('消费占收入',ratio===null?'—':n(100*ratio)+'%','按本期总额计算'),
        metric('动用积蓄',n(draws)+' 户',n(100*draws/homes)+'% 的家庭'),
        metric('全国收入基尼',month.gini.toFixed(4),'按家庭等价收入'));
      body.replaceChildren(totals,div('xm-columns xm-cash',summary,uses),
        label('隔离推演 · 单位为联邦币，按 30 个游戏日核算。先按各户期初资金下单，再计入到手工资、养老金和补助。未发利润不列入家庭收入。'),
        el('p','xm-bank-note','基本预算包括食品、水电、日用品、通信和通勤，未计市场租金。缺口按预算估算，不能据此判定实际缺餐。'));
    }
    controls.replaceChildren(
      select('收支地区',locations,area,v=>{area=v;render()}),
      select('收支月份',groups[0].months.map(q=>[q.period,q.period]),period,v=>{period=v;render()}),
      select('收支明细',[['family','家庭预算'],['payments','个人到账']],detail,v=>{detail=v;render()}));
    render();
  }
  function housingView(){
    const data=scenario.rent;
    const locations=[['YD','全国'],...scenario.areas.map(c=>[c.id,c.name])];
    const [own,free,market,reference]=data.pl;
    let id='YD',mode='paid',share=data.share;
    const ratio=div('xm-place');
    const people=x=>n(Math.round(x))+' 人';
    function render(){
      const i=locations.findIndex(c=>c[0]===id);
      const [all,tenants,short,lo,hi,early,kids,homes,before,after,gap,base]=data.regions[i];
      const area=locations[i][1];
      const note=el('p','xm-bank-note','波兰 '+data.year+' 年调查按人统计，自有住房 '+n(own)+
        '%，低租或免租 '+n(free)+'%，市场租住 '+n(market)+'%。');
      const income=div('xm-city',el('h3','','全国等价收入基尼'),
        accountLine('游戏 · 90 天累计',data.gini.toFixed(4)),
        accountLine('波兰 · 年度调查',reference.toFixed(3)),
        label('统计期不同。游戏按家庭规模折算，再按人数加权。'));
      if(mode==='paid'){
        const chosen=data.paidViews.find(r=>r.share===share);
        const [paid,full,reduced,freeCount,unmet,lowShort,children]=chosen.rows[i];
        const status={within:'在参考区间内',below:'低于参考区间',above:'高于参考区间'}[chosen.status];
        const goal=n(data.goal.min/10000)+' 万至 '+n(data.goal.max/10000)+' 万人';
        const result=div('xm-city',el('h3','',area+' · 90 天预算估计'),
          accountLine('付租居民中预算不足',people(unmet)),
          accountLine('其中低租金居民',people(lowShort)),
          accountLine('其中儿童',people(children)));
        const criteria=div('xm-city',el('h3','','全国付租人口参考'),
          accountLine('后续优化区间',goal),
          accountLine('本次全国估计',people(chosen.rows[0][0])),
          accountLine('与目标比较',status));
        body.replaceChildren(div('xm-values xm-annual',
          metric('付租居民',people(paid),area+' · 约占 '+n(100*paid/all)+'%'),
          metric('市场价租住',people(full),'计入付租人口'),
          metric('低租金居民',people(reduced),'按市场价的 '+n(100*data.price)+'% 试算'),
          metric('免租居民',people(freeCount),'不计入付租人口')),
          div('xm-columns xm-cash',result,criteria),note,
          label('游戏假设 · 低租或免租合并组中 '+n(100*share)+'% 付租。按全体居住者计，含随家庭居住的儿童。未建立租约或调整个人余额。'));
        return;
      }
      if(mode==='all'){
        body.replaceChildren(div('xm-values xm-annual',metric('全部家庭',n(homes)+' 户',area+' · '+people(all)),
          metric('第三次发薪前不足',n(before)+' 户','前两个月的收入已计入'),
          metric('季末预算不足',n(after)+' 户','计入三个月全部收入'),
          metric('季末不足户占比',n(100*after/homes)+'%','占所选地区全部家庭')),
          div('xm-columns xm-cash',div('xm-city',el('h3','',area+' · 预算压力'),
            accountLine('不计租金时不足',n(base)+' 户'),
            accountLine('全租房累计缺口',cash(gap)+' 联邦币'),
            accountLine('预算不足户均缺口',after?cash(gap/after)+' 联邦币':'无缺口')),income),
          note,label('压力测试 · 假设每户均按当地市场价租房，预留基本生活费，取消其他可选消费。未从个人账户扣租金。'));
        return;
      }
      const detail=div('xm-city',el('h3','',area+' · 估计人数'),
        accountLine('至少一次发薪前不足',people(early)),
        accountLine('季末缺口涉及儿童',people(kids)),
        ...(i===0?[accountLine('统一按 '+n(market)+'% 估计季末不足',people(data.flat))]:[]));
      body.replaceChildren(div('xm-values xm-annual',metric('市场租户',people(tenants),area+' · 约占 '+n(100*tenants/all)+'%'),
        metric('季末预算不足',people(short),'按组内租住率估算'),
        metric('可行范围',n(Math.floor(lo))+' – '+n(Math.ceil(hi)),'季末预算不足人数'),
        metric('预算不足占比',tenants?n(100*short/tenants)+'%':'—','占估计市场租户')),
        div('xm-columns xm-cash',detail,income),note,
        label('统计估算 · 同一季度，两档收入和七类家庭。估计时假设同组居民租房的可能性相同。若组内租房情况有别，实际人数可能在所列范围内变化。未核实租约和补贴资格。'));
    }
    function update(){
      ratio.replaceChildren(...(mode==='paid'?[select('合并组付租比例',
        data.paidViews.map(r=>[r.share,n(100*r.share)+'%']),share,v=>{share=Number(v);render()})]:[]));
      render();
    }
    controls.replaceChildren(select('居住地区',locations,id,v=>{id=v;render()}),
      select('租住假设',[['paid','全部付租居民'],['adjusted','仅市场价租户'],['all','每户租房压力测试']],
        mode,v=>{mode=v;update()}),ratio);
    update();
  }
  const options=enabled?[['全国推演',projectionView],
    ...(scenario.accounts?[['年度核算',annualView],['资本订单',capitalView]]:[]),['63 城与购买力',burden],
    ...(scenario.banking?[['工资与银行',salaryView]]:[]),
    ...(scenario.familyCash?.length?[['家庭收支',familyView]]:[]),
    ...(scenario.rent?[['居住压力',housingView]]:[]),['月结来源',monthly]]:[['月结来源',monthly]];
  function show(active){
    for(const [i,b] of [...tabs.children].entries())b.setAttribute('aria-pressed',String(i===active));
    options[active][1]();
  }
  for(const [i,[text]] of options.entries()){
    const b=el('button','',text);
    b.type='button';
    b.addEventListener('click',()=>show(i));
    tabs.append(b);
  }
  show(0);
  content.prepend(root);
}

export const macroStyles=`
.xl5_macro_panel{min-width:0;border:1px solid var(--line);border-radius:var(--radius);background:white;padding:20px 25px;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.xm-header,.xm-head,.xm-tools,.xm-legend,.xm-field,.xm-tabs,.xm-line{display:flex;align-items:center;gap:13px;flex-wrap:wrap}
.xm-header{justify-content:space-between;border-bottom:1px solid var(--line);padding-bottom:14px}
.xm-head{gap:12px}.xm-stamp{color:#885012;background:#fff1d8;font-size:12px;font-weight:650;padding:4px 9px;border-radius:5px}
.xm-tabs{gap:5px}.xm-tabs button{font-weight:600;font-size:14px;padding:8px 14px;border-radius:6px;color:var(--muted)}
.xm-tabs button[aria-pressed=true]{color:white;background:#11695f}
.xm-pct{display:block;width:100%;height:9px;margin:2px 0 12px;accent-color:#11695f}
.xm-staff{margin-top:16px}.xm-staff h3{margin:0 0 8px}.xm-staff .xm-values{grid-template-columns:repeat(6,minmax(0,1fr))}
@media(max-width:1000px){.xm-staff .xm-values{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:670px){.xm-staff .xm-values{grid-template-columns:repeat(2,minmax(0,1fr))}}
.xm-bank-note{font-size:14px;margin:12px 0 3px}
.xm-tools{margin:16px 0 20px;gap:10px 22px}
.xm-field{gap:8px}.xm-field select{max-width:100%;padding:6px 7px;border:1px solid #becfd4;color:var(--ink);border-radius:6px;font-size:14px;background:white}
.xm-body>small{display:block;margin-top:12px}
.xm-split,.xm-columns,.xm-values{display:grid;min-width:0;gap:14px}
.xm-split{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:30px}
.xm-columns,.xm-split .xm-values{grid-template-columns:repeat(2,minmax(0,1fr))}
.xm-values{grid-template-columns:repeat(3,minmax(0,1fr))}
.xm-value,.xm-city{background:#f2f7f8;border-radius:9px;padding:14px 18px}
.xm-value{display:flex;flex-direction:column;justify-content:center}
.xm-value b{display:block;font-size:clamp(19px,1.8vw,26px);letter-spacing:-.02em;margin:.15em 0}
.xm-plot{min-width:0}.xm-plot svg{width:100%;max-height:220px}
.xm-plot text{font:13px system-ui;fill:#475f6d}
.xm-legend{font-size:13px;margin-bottom:8px}.xm-legend b{margin-right:auto;font-size:14px}
.xm-legend span:before{content:'';display:inline-block;width:18px;border-bottom:3px solid #007166;margin:0 6px 3px 0}
.xm-legend .xm-shock:before{border-color:#b74d25;border-bottom-style:dashed}
.xm-city h3{margin:4px 0 10px}.xm-more{margin-top:13px}.xm-more summary{color:var(--teal);cursor:pointer}
.xm-line{justify-content:space-between;border-top:1px solid var(--line);padding:8px 0}
.xm-line:last-child{padding-bottom:0}
.xm-cash{margin:14px 0}
.xm-annual{grid-template-columns:repeat(4,minmax(0,1fr))}
@media (max-width:900px){
 .xl5_macro_panel{padding:18px}.xm-split{grid-template-columns:minmax(0,1fr);gap:10px}
 .xm-split .xm-values{grid-template-columns:repeat(4,minmax(0,1fr))}.xm-value{padding:10px 13px}
}
@media (max-width:670px){
 .xl5_macro_panel{padding:14px}.xm-columns{grid-template-columns:minmax(0,1fr)}
 .xm-values,.xm-split .xm-values{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
 .xm-tabs{width:100%;gap:2px}.xm-tabs button{flex:auto;padding:10px 2px;font-size:13px}
 .xm-legend{font-size:11px;gap:6px}.xm-legend b{font-size:12px}
 .xm-header{gap:10px;padding-bottom:10px}.xm-field{display:grid;gap:3px;flex:auto}
 .xm-place{flex:auto}.xm-place:empty{display:none}.xm-tools{gap:6px;margin:12px 0 17px}.xm-field select{padding:6px 0;font-size:13px;min-height:38px}
 .xm-city{padding:9px 14px}.xm-plot text{font-size:16px}
 .xm-value b{font-size:18px}.xm-value small{font-size:12px}
}
`;
