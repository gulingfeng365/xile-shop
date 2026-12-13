(() => {
  'use strict';
  const get = name => document.getElementById('pl-' + name);
  const fmt = new Intl.NumberFormat('zh-CN');
  const num = n => fmt.format(n);
  const pct = (n,d) => d ? (100*n/d).toFixed(2)+'%' : '—';
  const sum = v => v.reduce((n,x)=>n+x,0);
  const element = (tag,text) => {
    const node = document.createElement(tag);
    if (text!==undefined) node.textContent=text;
    return node;
  };
  const valid = ok => {if(!ok) throw Error('invalid replay');};
  const hash = '5efb8b360a3601e1b2a1a2b5dcef110a5a20a276490cfdbe8d056c1384d20572';
  const parties=['晨光党','丰桥党','新岸党','星辰党'];
  const end=128;
  let data=[], cursor=end, region=0, timer=null;
  const nameOf=d=>d?'第 '+d+' 区':'全国';
  const within=d=>row=>!d || row[0]===d;
  const byDistrict=()=>({roll:0,posted:0,cast:0,invalid:0,votes:[0,0,0,0],seats:[0,0,0,0],counted:0});
  function validate(input){
    valid(input.type==='synthetic-npc-test' && input.population===5000000 &&
      JSON.stringify(input.parties)===JSON.stringify(parties) &&
      Array.isArray(input.rows) && input.rows.length===end);
    const totals=[0,0,0,0,0,0,0], checked=Array(9).fill(0);
    for(const row of input.rows){
      valid(Array.isArray(row) && row.length===8 && row.every(n=>Number.isSafeInteger(n) && n>=0 && n<=5000000));
      valid(row[0]>=1 && row[0]<=8 && row[1]>=row[2] && row[2]===sum(row.slice(3)));
      checked[row[0]]++;
      row.slice(1).forEach((n,k)=>totals[k]+=n);
    }
    valid(checked.slice(1).every(n=>n===16) &&
      totals.join(',')==='2682111,1556614,9301,300709,472872,471784,301948');
  }
  // Exact D'Hondt for the frozen test dataset. No tie at a decisive quotient.
  function allocate(d){
    for(let seat=0;seat<5;seat++){
      let k=0;
      for(let j=1;j<4;j++){
        if(d.votes[j]*(d.seats[k]+1)>d.votes[k]*(d.seats[j]+1)) k=j;
      }
      d.seats[k]++;
    }
  }
  function tally(){
    const areas=Array.from({length:9},byDistrict);
    data.forEach((row,i)=>{
      const [d,reg,cast,invalid,...votes]=row;
      for(const a of [areas[0],areas[d]]){
        a.roll+=reg;
        if(i>=cursor)continue;
        a.counted++; a.posted+=reg; a.cast+=cast; a.invalid+=invalid;
        votes.forEach((v,k)=>a.votes[k]+=v);
      }
    });
    for(const a of areas.slice(1)) if(a.counted===16){
      allocate(a);
      a.seats.forEach((n,k)=>areas[0].seats[k]+=n);
    }
    return areas;
  }
  function drawSeats(seats){
    const chart=get('seats'), colors=seats.flatMap((n,k)=>Array(n).fill(k));
    const points=(region?[[116,5]]:[[64,9],[102,13],[141,18]]).flatMap(([radius,count])=>
      Array.from({length:count},(_,k)=>{
        const angle=Math.PI*(k+.5)/count;
        return {x:160-Math.cos(angle)*radius,y:158-Math.sin(angle)*radius,angle};
      })).sort((a,b)=>a.angle-b.angle);
    chart.setAttribute('aria-label',parties.map((p,i)=>p+' '+seats[i]+' 席').join('，')+'，待分配 '+(points.length-colors.length)+' 席');
    chart.replaceChildren(...points.map((p,k)=>{
      const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
      dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);dot.setAttribute('r',region?21:9);
      dot.dataset.p=colors[k]??5;
      return dot;
    }));
  }
  function renderTable(){
    if(!get('station-details').open) return;
    const rows=[];
    for(let i=cursor-1;i>=0;i--){
      const [d,...counts]=data[i];
      if(region && region!==d)continue;
      const tr=element('tr');
      [i+1,d,...counts].forEach(v=>tr.append(element('td',num(v))));
      rows.push(tr);
    }
    if(!rows.length) {
      const tr=element('tr'), none=element('td','尚无已报站'); none.colSpan=9;tr.append(none);rows.push(tr);
    }
    get('rows').replaceChildren(...rows);
  }
  function render(){
    const areas=tally(), a=areas[region], size=region?16:128;
    const validVotes=a.cast-a.invalid, allocated=sum(a.seats), seatCount=region?5:40;
    get('heading').textContent=nameOf(region)+'汇总';
    get('state').textContent=a.counted===size?'已报齐 '+size+' 站':a.counted+' / '+size+' 站已报';
    get('range').value=cursor;get('step').textContent=cursor+' / 128';
    get('range').setAttribute('aria-valuetext',cursor+' 个站已报，共 128 个站');
    get('prev').disabled=!cursor;get('next').disabled=cursor===end;get('end').disabled=cursor===end;
    get('play').textContent=timer?'暂停回放':cursor===end || !cursor?'开始回放':'继续回放';
    get('play').dataset.play=String(Boolean(timer));
    Array.from(get('tabs').children).forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(i===region));
      b.lastChild.textContent=areas[i].counted+'/'+(i?16:128);
    });
    get('roll').textContent=num(a.roll);
    get('cast').textContent=num(a.cast);
    get('turnout').textContent=pct(a.cast,a.posted);
    get('valid').textContent=num(validVotes);
    get('invalid').textContent=num(a.invalid);
    get('parties').replaceChildren(...parties.map((p,i)=>{
      const li=element('li');li.dataset.p=i;
      const line=element('div');line.className='pl-party-line';
      line.append(element('b',p),element('span',num(a.votes[i])+' 票'),
        element('span',pct(a.votes[i],validVotes)),element('span',a.seats[i]+' 席'));
      const bar=element('progress');bar.max=validVotes || 1;bar.value=a.votes[i];
      bar.setAttribute('aria-label',p+'得票比例');
      li.append(line,bar);return li;
    }));
    drawSeats(a.seats);
    get('seat-total').textContent='已分配 '+allocated+' / '+seatCount+' 席';
    get('pending').textContent=allocated===seatCount?'本次测试分席完毕':'各区报齐 16 站后分席 · '+(seatCount-allocated)+' 席待分配';
    get('dots').dataset.one=String(Boolean(region));
    get('dots').replaceChildren(...data.flatMap((row,i)=>{
      if(!within(region)(row))return [];
      const votes=row.slice(4), max=Math.max(...votes), leading=votes.indexOf(max);
      const dot=element('i');
      dot.dataset.p=i>=cursor?5:votes.lastIndexOf(max)!==leading?4:leading;
      return [dot];
    }));
    renderTable();
  }
  function stop(){if(timer!==null)clearInterval(timer);timer=null;}
  function announce(){
    get('announce').textContent=nameOf(region)+'，'+get('state').textContent+'，已计 '+get('cast').textContent+' 票。';
  }
  function seek(next){
    stop();cursor=Math.max(0,Math.min(end,next));render();
  }
  function init(input){
    data=input.rows;
    for(let d=0;d<=8;d++){
      const b=element('button');
      b.append(element('span',d?d+' 区':'全国'),element('small'));
      b.addEventListener('click',()=>{region=d;render();announce();});
      get('tabs').append(b);
    }
    ['次序','选区','登记','投票','无效',...parties].forEach(label=>get('cols').append(element('th',label)));
    get('station-details').addEventListener('toggle',renderTable);
    get('play').addEventListener('click',()=>{
      if(timer){stop();render();announce();return;}
      if(cursor===end)cursor=0;
      timer=setInterval(()=>{
        cursor++;if(cursor===end)stop();
        render();if(cursor===end)announce();
      },230);
      render();
    });
    get('prev').addEventListener('click',()=>{seek(cursor-1);announce();});
    get('next').addEventListener('click',()=>{seek(cursor+1);announce();});
    get('end').addEventListener('click',()=>{seek(end);announce();});
    get('range').addEventListener('input',e=>seek(+e.target.value));
    get('range').addEventListener('change',announce);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)seek(cursor);});
    render();
    get('body').hidden=false; get('loading').hidden=true;
  }
  (async()=>{
    const res=await fetch('./population-lab.json?v=40',{credentials:'same-origin',redirect:'error',mode:'same-origin'});
    if(!res.ok)throw Error('missing replay');
    const bytes=await res.arrayBuffer();
    if(globalThis.crypto?.subtle){
      const digest=await crypto.subtle.digest('SHA-256',bytes);
      valid(Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')===hash);
    }
    const input=JSON.parse(new TextDecoder().decode(bytes));
    validate(input);init(input);
  })().catch(()=>{get('loading').textContent='测试档案无法读取或核验，请刷新后重试。';});
})();
