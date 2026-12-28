import {createHash} from 'node:crypto';
export const hostHash='0ed40cfc4bc7be31a7e137c59a66a512bce2f1c36bccc826d86eb3627d10c54a';
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique phone admission anchor');return s.replace(a,()=>b)};
export function composePhoneFirstRead(host,expected=hostHash){
 if(sha(host)!==expected)throw Error('wrong verified phone host');
 let s=once(host,"  if(!same(n)){status.textContent='登录并进入正式世界后才能使用游戏接警台。';return false}","  if(!same(n)){status.textContent='正在等待确认正式登录与当前角色；确认后会自动读取接警记录。若一直未确认，请关闭手机并重新进入正式地图。';return false}");
 s=once(s," return ()=>{if(dialog.open&&openedScope&&openedScope!==scope())dialog.close()};",` return ()=>{
  if(!dialog.open)return;
  const current=scope();
  // The first opening may precede the accepted map/role snapshot.
  // Only an initially unbound window may adopt the first verified scope.
  // Bound role changes or loss still close; do not repurpose a private view.
  if(openedScope){if(openedScope!==current)dialog.close();return}
  if(!current)return;
  openedScope=current;
  // The existing map reconciliation invokes this. Latch before reading,
  // so repeated frame calls cannot repeat the GET or send any command.
  void read(posting?'已有请求尚待确认，请勿重复提交；以下以正式记录为准。':'')
 };`);
 return {output:s,before:expected,after:sha(s)};
}
