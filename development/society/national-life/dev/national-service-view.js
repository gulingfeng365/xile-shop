// Only rendered in the owner lab. Trial inputs override a single mapped
// site's next model day. They can never mark a capacity as verified.
const ages=['0 至 5 岁','6 至 11 岁','12 至 14 岁','15 至 17 岁','18 至 22 岁','23 至 64 岁','65 岁以上'];
export function cityServiceDetails(ctx,rows,sites,{head,chip,table,numbers,sum,fmt,tags}){
 if(ctx.network==='planned')return '';
 const school=sites.filter(f=>f.kind==='school'),hospital=sites.filter(f=>f.kind==='medical');
 const stats=numbers([
   ['原校留读',sum(school,f=>f.retained)],['转校安置',sum(school,f=>f.transferred)],['候学转入',sum(school,f=>f.admitted)],
   ['当日就诊',sum(hospital,f=>f.sameDay)],['此前排队就诊',sum(hospital,f=>f.fromQueue)],
   ['已接诊平均等候',hospital.some(f=>f.used)?fmt(sum(hospital,f=>f.waitDays)/sum(hospital,f=>f.used))+' 天':'—']
 ]);
 const exercise=ctx.state[ctx.network].facilities.find(f=>f.source==='trial');
 const visible=exercise&&(ctx.city===null||ctx.city===exercise.city);
 const report=visible?'<p id="trialReadout" role="status">'+exercise.name+' · '+
  (exercise.kind==='school'?'本日设定 '+fmt(exercise.capacity)+' 个学位，实际使用 '+fmt(exercise.used)+' 个。':
   '本日限额 '+fmt(exercise.visitLimit)+' 人，物资 '+fmt(exercise.stock)+' 份，接诊 '+fmt(exercise.used)+
   ' 人，剩余 '+fmt(exercise.stockRemaining)+' 份。')+'下一天恢复常规设置。</p>':'';
 const opening='<article id="serviceToday">'+head('今日入学与接诊',chip(ctx.label))+stats+report;
 if(ctx.city===null)return opening+'<p class="note">选择城市后可按居住区查看具体去向。单日容量调整在“地图网点”设置，原图和补建情景都将应用本次设置。</p></article>';
 const byId=new Map(sites.map(f=>[f.id,f.name]));
 const district=new Map(ctx.data.cities[ctx.city].districts.map(r=>[r.district,r.name]));
 const enrollments=rows.flatMap(r=>r.stages.flatMap(c=>c.placements.map(p=>[
   district.get(r.district),tags[c.stage],byId.get(p.id),p.distanceKm??'—',p.retained,p.transferred,p.admitted,p.students])));
 const waiting=rows.flatMap(r=>r.stages.map(c=>[district.get(r.district),tags[c.stage],c.demand,c.enrolled,
   c.displaced,c.waiting,c.queue.length?ctx.state.day-c.queue[0][0]:0]));
 const visits=rows.flatMap(r=>r.visits.placements.map(p=>[district.get(r.district),byId.get(p.id),p.distanceKm??'—',
   p.sameDay,p.fromQueue,p.treated,p.treated?p.waitDays/p.treated:0]));
 const form=ctx.network==='mapped'?'<form id="serviceTrial" class="quote-controls">'+
   '<label>次日调整的网点<select id="trialSite">'+sites.map(f=>'<option value="'+f.id+'">'+f.name+'</option>').join('')+'</select></label>'+
   '<label><span id="trialUnit">学位数</span><input type="number" id="trialCapacity" min="0" max="25000000" required></label>'+
   '<label id="trialSupply">门诊物资（份）<input type="number" id="trialStock" min="0" max="25000000" required></label>'+
   '<button class="primary" id="runTrial" type="submit">按此设置推进一天</button></form>'+
   '<p class="note" id="trialHint"></p>':'';
 return opening+form+'</article>'+
   '<article id="serviceSchools">'+head('学生去向',chip('按居住区与学段'))+
   (enrollments.length?table(['居住区','学段','学校','直线距离 km','留读','转校','新入学','合计'],enrollments):
    '<p>本日没有学生在校。</p>')+
   '<p class="note">优先保留原校席位。原校缩减名额后先在同一学段转校，再从候学队列录取。距离按区中心到网点所在街区中心估算，仅用来安排席位。</p>'+
   '<details><summary>各区候学与转校未安置人数</summary>'+
   table(['居住区','学段','需求','在校','今日重回队尾','候学','最长候学天数'],waiting)+'</details></article>'+
   '<article id="servicePatients">'+head('门诊接诊去向',chip('先到先服务'))+
   table(['居住区','新增就医','当日就诊','此前排队就诊','候诊','最长候诊天数'],rows.map(r=>[
     district.get(r.district),r.medicalDemand,r.visits.sameDay,r.visits.fromQueue,r.waitingMedical,r.oldestWaitDays]))+
   (visits.length?table(['居住区','接诊网点','直线距离 km','当日就诊','此前排队就诊','合计','平均等候天数'],visits):'<p>今日尚无接诊记录。</p>')+
   '<p class="note">先按排队日期分配接诊名额，再优先安排本区网点。距离按居住区中心至网点街区中心估计。</p>'+
   '<h3>各年龄段候诊人数</h3>'+table(['年龄','今日接诊','仍在候诊'],ages.map((label,k)=>
     [label,sum(rows,r=>r.visits.byAge[k]),sum(rows,r=>r.pending[k])]))+'</article>';
}

export function mountServiceTrial(ctx,run){
 const el=id=>document.getElementById(id);
 const form=el('serviceTrial');
 if(!form)return;
 const select=el('trialSite'),capacity=el('trialCapacity'),stock=el('trialStock');
 const sites=ctx.state.mapped.facilities.filter(f=>f.city===ctx.city);
 if(sites.some(f=>f.id===ctx.selectedSite))select.value=ctx.selectedSite;
 const current=()=>sites.find(f=>f.id===select.value);
 function update(){
   const f=current(),medical=f.kind==='medical';
   ctx.selectedSite=f.id;
   el('trialUnit').textContent=medical?'接诊上限（人）':'学位数';
   el('trialSupply').hidden=stock.disabled=!medical;
   capacity.value=f.visitLimit??f.capacity;
   stock.value=medical?(f.stock??f.capacity):0;
   el('trialHint').textContent=(medical?'每位患者消耗一份物资。上限或物资设为 0 可推演停诊。':'学位数设为 0 可推演停课。')+
     '调整只持续一天，在原图和补建情景中同时生效。';
 }
 select.onchange=update;
 form.onsubmit=event=>{
   event.preventDefault();
   const f=current();
   if(!f||!form.reportValidity())return;
   const trial={id:f.id,capacity:capacity.valueAsNumber};
   if(f.kind==='medical')trial.stock=stock.valueAsNumber;
   run(trial);
 };
 update();
}
