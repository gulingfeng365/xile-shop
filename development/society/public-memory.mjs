// Legacy saves may still hold detailed help outcomes in the public NPC roster.
// Keep those private while leaving unrelated public memories visible.
export function publicMemory(npc){
 const result=npc?.thanks?.startsWith('谢谢帮忙，')?npc.thanks.slice('谢谢帮忙，'.length,-1):undefined;
 return result&&npc.memory===result?'今天有件家事办妥了。':npc?.memory
}
