// Extend the existing generation-scoped household without changing civil
// relationships or adding legal heirs. Keys stay stable within one generation.
export const extraFamilyPlans={
 mother:{kin:'母亲',given:'秋宁',ageOffset:26,gender:'女',
  plan:['锅里还炖着汤，有空来吃饭吗？','一起吃家常饭','下次你挑菜，我掌勺。',5]},
 father:{kin:'父亲',given:'远山',ageOffset:29,gender:'男',
  plan:['旧收音机不响了，想和你一起看看。','修好旧收音机','刚买它那年，咱们还没搬家。',7]},
 aunt:{kin:'姨妈',given:'春禾',ageOffset:21,gender:'女',
  plan:['几本旧书要整理，你要不要挑一本？','归整旧书','读完了记得说说最喜欢哪篇。',4]},
 uncle:{kin:'舅舅',given:'启舟',ageOffset:23,gender:'男',
  plan:['那局棋还没下完，来续上？','下完那盘棋','这回你赢得堂堂正正。',6]},
 cousin:{kin:'堂亲',given:'子乔',ageOffset:2,gender:null,
  plan:['想练一张街景速写，陪我画会儿？','一起画速写','以后把这张画放家里的墙上。',0]}
};
export function extendedFamilyKeys(actor,generation){
 if(typeof actor!=='string'||!actor||!Number.isSafeInteger(generation)||generation<1)return [];
 let n=2166136261;
 for(const c of actor+'#'+generation)n=Math.imul(n^c.codePointAt(0),16777619);
 n>>>=0;
 const keys=Object.keys(extraFamilyPlans),count=1+(n>>>8)%4,start=n%keys.length;
 return Array.from({length:count},(_,i)=>keys[(start+i)%keys.length])
}
