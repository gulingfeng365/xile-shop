// Exercise the same recruitment flow as a player in the isolated test stores.
import {requirements} from '../../site/city2d-schools.js';
import {industries} from '../../site/city2d-jobs.js';
export function answerFor(question,duty){
 const correct=['一次告知缺项','申报并回避','按职权和必要范围处理','核验凭据和用途',duty,'180','5','25%','1/4','随机分组','保留并解释'];
 const answer=question.choices.findIndex(x=>correct.includes(x));
 if(answer<0)throw Error(question.title);
 return {ticket:question.ticket,answer}
}
export async function qualify(view,go,firm,role){
 const f=view.firms[firm],job=industries[f.sector].jobs[role];
 if(job.requires||!requirements(f,role,view.me).pass)return;
 let v=await go('exam',{firm,role,op:'begin'});
 while(v.me.exam)v=await go('exam',{firm,role,op:'answer',...answerFor(v.me.exam.question,job.duty)})
}
