// R594 的护理按钮只发送 {type:'clinic', firm, request}，义务清洁另带 op。
// 导诊试点的 op/requestId 和科研试点的 action 都有独立入口。先辨认完整
// 命令，再交给已有办理人校验身份、地点、资源和费用，禁止猜测收费意愿。
const cleaning = ['clean-start', 'clean-finish', 'clean-cancel'];
const fields = ['type', 'firm', 'request'];

export function formalClinicIntent(command) {
  if (command?.type !== 'clinic' || !fields.every(key => Object.hasOwn(command, key))) return null;
  for (const key of Object.keys(command)) {
    if (key !== 'op' && !fields.includes(key)) return null;
  }
  if (!('op' in command)) return 'care';
  return Object.hasOwn(command, 'op') && cleaning.includes(command.op) ? 'sanitation' : null;
}
