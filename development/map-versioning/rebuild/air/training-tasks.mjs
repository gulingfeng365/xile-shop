// All exercises are confined to the airport trainer. Physical positions
// and motion are public. Only this private module grades the response.
import {jet,jetDispatch,jetSeat} from '../../../../site/city2d-rebuild-air-plane.js';
import {crewWalkMs,stableTrim,rejectMs} from '../../../../site/city2d-rebuild-air-practice.js';

const move=(first,last=first,durationMs=0,control=null)=>({first,last,durationMs,control});
const choice=(id,label,target,reason=null)=>({id:'jet-'+id,label,target,reason});
const yes=(id,label,next)=>choice(id,label,next);
const no=(id,label,why)=>choice(id,label,null,why);
const task=(title,prompt,preview,...buttons)=>({title,prompt,preview,buttons});
const rejected='教练已接管。本轮模拟要先确认跑道状态。';
const earlyGear='先确认正爬升，起落架仍在承重。';
const dispatch=(p,heavy)=>jetDispatch(p.from,p.to,p.airborneM,{extraKg:heavy?900:0});
const headingTask=(p,landing,next)=>{
  const field=landing?p.to:p.from;
  const answer=(id,name)=>id===field.designator?yes(id,name,next):no(id,name,'跑道编号与当前起降方向不符。');
  return task('复诵跑道',field.name+' · '+(landing?'落地':'起飞')+'方向 '+
    (field.sign===1?'向东':'向西')+'，复诵跑道号。',landing?move('aisleMs','finalMs',5800):move('standMs'),
    answer('09','09 号 · 090°'),answer('27','27 号 · 270°'));
};

function captain(q,p){
  const {node,variant,trim}=q;
  if(node==='start'){
    const heavy=variant%2===1,d=dispatch(p,heavy);
    const message='计划起飞 '+d.startKg+' kg，限重 '+jet.mass.max+' kg。跑道可用 '+d.usableM+
      ' m，中止需 '+d.stopM+' m。';
    return task('机长签派',message,move('standMs'),
      d.ok?yes('release','核准滑行','taxi'):no('release','核准滑行','超重不能放行。先退回额外货载。'),
      heavy?yes('unload','退回额外货载并复核','taxi'):no('unload','退回额外货载','本次已按标准配载核验。'));
  }
  if(node==='taxi')return task('等待放行','配载复核通过。中线对正后，推进油门进入起飞滑跑。',
    move('standMs','rollMs',4200),yes('power','推起飞油门','decision'),no('rotate','抬轮','先加速至抬轮速度。'));
  if(node==='decision'){
    const caution=variant%2===0&&!q.rejected;
    return task('决断点',caution?'模拟跑道告警。尚在中止距离内。':'跑道占用灯熄灭，参数正常。决断速度 43 m/s。',
      move('rollMs','decisionMs',6300),
      caution?no('continue','继续加速',rejected):yes('continue','继续加速','rotate'),
      yes('reject','收油并中止起飞','reject'));
  }
  if(node==='reject')return task('中止起飞','检查剩余跑道。停稳后回到上一模拟检查点，重做放行。',
    move('decisionMs','decisionMs',rejectMs,'reject'),yes('again','重做起飞检查','taxi'));
  if(node==='rotate')return task('抬轮','抬轮速度 49 m/s。保持跑道中线，达到速度后抬轮。',
    move('decisionMs','liftMs',2300),no('gear','先收起落架',earlyGear),yes('rotate','向后带杆抬轮','positive'));
  if(node==='positive')return task('正爬升','查看高度和升降率。正爬升后收起落架。',
    move('liftMs','positiveMs',3300),yes('gear','收起落架','departure'),no('idle','收油门','爬升阶段须保持动力。'));
  if(node==='departure')return task('离场','已脱离跑道，继续原地模拟。下一练习从 '+p.to.name+' 最后进近开始。',
    move('positiveMs','climbingMs',4700),yes('final','载入进近练习','configure'));
  if(node==='configure')return task('进近准备','模拟距离接地点 750 m。先做着陆构型检查。',
    move('finalMs','finalMs',0,'configure'),
    no('flare','提前拉平','距接地尚远，须先放下起落架。'),yes('down','放下起落架','align'));
  if(node==='align'){
    const lateral=trim.y+trim.steer,vertical=trim.z+trim.pitch;
    return task('对正下滑道','按方向键调节杆量。预计横偏 '+signed(lateral)+' m，高差 '+signed(vertical)+
      ' m。右和高为正，目标误差不超过 1.5 m。',move('finalMs','finalMs',1200,'gear'),
      ...[['left','向左',trim.steer>-8],['right','向右',trim.steer<8],
        ['raise','抬高',trim.pitch<8],['lower','压低',trim.pitch>-8]]
        .filter(r=>r[2]).map(([id,name])=>yes(id,name+' 2 m','adjust')),
      yes('fly','执行修正','stable'));
  }
  if(node==='stable'){
    const ok=stableTrim(trim);
    return task('稳定检查',ok?'已进入稳定进近范围，保持到拉平点。':'进近不稳。请复飞后重新对正。',
      move('finalMs','stableMs',6000,'trim'),
      ok?yes('hold','保持下滑','flare'):no('hold','保持下滑','横偏或高度超限，须复飞。'),
      yes('around','加推力复飞','around'));
  }
  if(node==='around')return task('复飞','恢复正爬升后重新载入进近练习。',move('stableMs','stableMs',5700,'go-around'),
    yes('final','重做进近','configure'));
  if(node==='flare')return task('拉平点','对正中线，在拉平点缓慢带杆。',move('stableMs','flareMs',3800,'lock'),
    yes('flare','收油拉平','touch'),no('brake','轮上制动','尚未接地。'));
  if(node==='touch')return task('减速','确认主轮接地、留足减速距离。',move('flareMs','touchMs',1200),
    no('gear','收起落架','起落架已承重，禁止收起。'),yes('brake','制动并滑回机位','secure'));
  if(node==='secure')return task('停稳','沿滑行道进位。停妥后交出操纵权。',move('touchMs','completeMs',5400),
    yes('shutdown','驻车并关车','passed'));
}

function signed(n){return (n>0?'+':'')+n}
function officer(q,p){
  const {node,variant}=q;
  if(node==='start'){
    const full=variant%2===0,load=full?jet.capacity+1:jet.capacity;
    return task('配载复核','模拟登机单 '+load+' 人，客舱四排，每排两座。核对可用座位。',
      move('standMs'),
      full?no('manifest','通过配载','乘客席已超出 8 个。不能占用机组席。'):yes('manifest','通过配载','heading'),
      full?yes('reduce','退单重新配载','heading'):no('reduce','退单重新配载','客舱人数在核定范围内。'));
  }
  if(node==='heading')return headingTask(p,false,'decision');
  if(node==='decision')return task('速度监控','滑跑至 43 m/s 时复诵决断点，49 m/s 时报告抬轮。',
    move('standMs','decisionMs',7000),yes('v1','报告决断点','rotate'),no('vr','报告抬轮','未到抬轮速度。'));
  if(node==='rotate')return task('抬轮报告','查看空速表。机长正在等待下一声提示。',
    move('decisionMs','liftMs',2200),no('positive','报告正爬升',earlyGear),yes('vr','报告抬轮','positive'));
  if(node==='positive')return task('起落架','核对正爬升，执行收轮。',
    move('liftMs','positiveMs',3100),yes('gear','正爬升，收轮','cruise'),no('down','保持放轮','舵面正常，按程序收轮。'));
  if(node==='cruise')return task('航路检查','对照航路卡选择本班目的地。',move('positiveMs','aisleMs',6800),
    ...[p.from,p.to].sort((a,b)=>a.city-b.city).map(s=>s===p.to?yes('field-'+s.city,s.name,'arrival'):
      no('field-'+s.city,s.name,'这是起飞机场，请核对另一端的机场名。')));
  if(node==='arrival')return headingTask(p,true,'final');
  if(node==='final')return task('进近复核','飞机进入最后进近，检查起落架指示。',
    move('finalMs','stableMs',4700),yes('locked','放下锁定','touch'),no('gear','收轮','着陆前必须放下并锁定起落架。'));
  if(node==='touch')return task('跑道脱离','等机身完全离开跑道再报告。',move('stableMs','runwayOutMs',6500),
    yes('clear','报告脱离跑道','parked'),no('doors','通知开门','飞机还在滑行。'));
  if(node==='parked')return task('完成复核','机位停妥后结束副驾驶检查。',move('runwayOutMs','completeMs',3200),
    yes('stopped','复核驻车','passed'));
}

function cabin(q,p){
  const {node,variant}=q;
  const walk=(a,b,marker='standMs')=>({...move(marker,marker,crewWalkMs(p.from,'cabin',a,b)),a,b});
  const position=(first,last,duration)=>({...move(first,last,duration),a:'jump',b:'jump'});
  const seat=jetSeat(variant%8+1),row='row'+seat.label[0];
  const rows=()=>[1,2,3,4].map(i=>yes('row-'+i,'第 '+i+' 排','inspect'));
  if(node==='start')return task('客舱迎客','模拟登机结束。核对出口后广播安全须知。',walk('jump','door'),
    yes('brief','演示安全带和出口','call'),no('leave','离开客舱','迎客后还需安全演示。'));
  if(node==='call')return task('客舱巡检',seat.label+' 座的安全带指示灯亮起。前往对应座位。',walk('door','door'),...rows());
  if(node==='inspect'){
    if(q.spot!==row)return task('继续巡检','所在排未见告警，目标为 '+seat.label+' 座。',walk(q.prior,q.spot),
      ...rows().filter(r=>r.id!=='jet-row-'+q.spot.slice(-1)));
    return task('安全带检查','已到 '+seat.label+' 座。核对安全带、靠背和小桌板。',walk(q.prior,q.spot),
      no('ignore','直接报告就绪','须先确认异常已经解除。'),yes('verify','协助固定并复查','jump'));
  }
  if(node==='jump')return task('起飞准备','回到乘务员座位，确认舱门与设备。',walk(row,'jump'),
    yes('arm','预位并报告就绪','departure'),no('service','开始分发饮品','滑行和起飞阶段禁止离座服务。'));
  if(node==='departure')return task('滑行和起飞','起飞阶段保持乘务席就座。',position('standMs','positiveMs',6800),
    no('service','起身服务','安全带灯亮着，请保持就座。'),yes('secure','系好安全带','cruise'));
  if(node==='cruise')return task('巡航服务','安全带灯已灭。前舱第一排发出呼叫。',position('positiveMs','aisleMs',4800),
    yes('respond','前往第一排','assist'),no('doors','开启舱门','飞行中舱门必须关闭。'));
  if(node==='assist')return task('座席服务','完成呼叫并收好随身物品。',walk('jump','row1','aisleMs'),
    yes('stash','整理客舱返回乘务席','arrival'));
  if(node==='arrival')return task('进近准备','回座后复核设备并报告客舱安全。',walk('row1','jump','aisleMs'),
    yes('ready','报告客舱安全','parked'));
  if(node==='parked')return task('抵达','待停稳、解除预位，确认舷梯对接再开门。',position('aisleMs','completeMs',7800),
    yes('disarm','解除预位并检查舷梯','passed'),no('doors','直接开门','请先解除预位。'));
}

function ground(q,p){
  const {node,variant}=q;
  const walk=(a,b)=>({...move('standMs','standMs',crewWalkMs(p.from,'ground',a,b)),a,b});
  const fuel=p.dispatch.fuelKg;
  if(node==='start')return task('机位检查','从安全线前往机头侧检查。保持停机和挡轮。',walk('gate','nose'),
    no('remove','撤轮挡','先按顺序完成地面保障。'),yes('chocks','核实挡轮和停机','fuel'));
  if(node==='fuel')return task('油量复核','按签派单核对本次模拟所需燃油 '+fuel+' kg，含备用油。',walk('nose','cart'),
    ...[fuel-180,fuel,fuel+100].sort((a,b)=>variant%2?a-b:b-a).map(n=>
      n===fuel?yes('fuel-'+n,n+' kg','cargo'):no('fuel-'+n,n+' kg','数值与签派单不符。')));
  if(node==='cargo')return task('装载','额外模拟货载 900 kg，会超过核定起飞重量。',walk('cart','cart'),
    yes('unload','卸下额外货载并封舱','clear'),no('accept','直接放行','超载须先复核处理。'));
  if(node==='clear')return task('机坪净空','确认服务车撤离，回到轮挡旁。',walk('cart','nose'),
    no('move','引导滑行','轮挡仍在。'),yes('remove','按令撤轮挡','line'));
  if(node==='line')return task('机位放行','退到安全线后，再发出滑行手势。',walk('nose','line'),
    yes('move','引导飞机滑出','departure'));
  if(node==='departure')return task('送机','确认客机滑离机位。工作人员留在原机坪。',{...move('standMs','rollMs',5500),a:'line',b:'line'},
    yes('report','交接机位','passed'));
}

export function exercise(q){
  return ({captain,'first-officer':officer,cabin,ground})[q.role](q,q.plan);
}
