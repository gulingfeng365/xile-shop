'use strict';
const by=id=>document.getElementById(id),fmt=new Intl.NumberFormat('zh-CN');
let baseline=null;
fetch('/api/bank?view=market',{credentials:'same-origin',cache:'no-store'}).then(async res=>{
 if(res.status===401)throw new Error('请先通过「我的账户」登录。');
 if(res.status===403)throw new Error('市场试算暂仅向最高管理员开放。');
 if(!res.ok)throw new Error('暂时无法读取市场数据。');
 baseline=await res.json();
 if(!['circulation','deposits','players','orders','spending'].every(k=>Number.isSafeInteger(baseline[k])&&baseline[k]>=0))throw new Error('返回数据无效。');
 by('live').textContent=fmt.format(baseline.circulation)+' 联邦币';
 by('bank').textContent=fmt.format(baseline.deposits)+' 联邦币';
 by('orders').textContent=fmt.format(baseline.orders)+' 笔，'+fmt.format(baseline.spending)+' 联邦币';
 by('sample').textContent=baseline.players<10?'当前注册玩家很少，成交仅用来说明基线，不能估计消费意愿或现实价格弹性。':'成交额只用于说明当前基线；消费意愿和供给由你自行设定。';
 by('market-owner').hidden=false;by('market-state').textContent='服务器汇总已载入，仅供试算。';
}).catch(e=>{baseline=null;by('market-state').textContent=e.message;});
by('scenario').addEventListener('submit',event=>{
 event.preventDefault();if(!baseline)return;
 const change=by('cash').valueAsNumber,supply=by('supply').valueAsNumber,velocity=by('velocity').valueAsNumber;
 if(![change,supply,velocity].every(Number.isFinite)||baseline.circulation+change<0){by('result').textContent='流通币不能减到负数。';return;}
 if(!baseline.circulation){by('result').textContent='钱包基准流通为零，无法计算相对物价指数。';return;}
 const money=(baseline.circulation+change)/baseline.circulation;
 const pressure=money*(1+velocity/100)/(1+supply/100)-1;
 const delta=Math.min(20,Math.max(-20,pressure*25));
 by('result').textContent='试算流通 '+fmt.format(baseline.circulation+change)+' 联邦币；指数 '+(100+delta).toFixed(1)+'（'+(delta>=0?'+':'')+delta.toFixed(1)+'%）。';
});
