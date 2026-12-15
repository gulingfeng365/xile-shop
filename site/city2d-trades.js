import {industries} from './city2d-jobs.js';
// All routes connect an existing supplier to a real consumer of its output.
// The on-site interaction, material and recipient vary by trade.
export const trades=[
 ['社区联络员','整理经营许可','送交治安窗口','folder','街道名册','经营许可','出勤表'],
 ['档案助理','归档巡查记录','交给监察接待员','folder','餐券','施工图','巡查记录'],
 ['乡村办事员','整理合规意见','送到农场办公室','folder','合规意见','车票','宣传画'],
 ['信贷助理','核对建设信贷','交给营造社','folder','工资收据','建设信贷','病历夹'],
 ['校园健康助理','分装健康证明','送往学校医务室','case','课表','健康证明','新闻稿'],
 ['就业辅导员','封存人才档案','送交银行人事部','folder','人才档案','排班表','入场券'],
 ['配餐员','打包营养餐','送到医院配餐台','meal','种子','运单','营养餐'],
 ['粮品分拣员','分装面粉','送到面包房后厨','sack','面粉','棉花','木屑'],
 ['仓储理货员','核对到站麦粮','送往加工厂','crate','客票','到站麦粮','快递袋'],
 ['场务专员','装订场地租约','送到报社活动组','folder','简报','证明','场地租约'],
 ['收粮员','称重装袋','送到货运站','sack','小麦','苗木','苹果'],
 ['民意采编员','校对民情简报','交给市政窗口','folder','校刊','民情简报','海报']
].map(([title,prepare,deliver,prop,...options],sector)=>({
 title,prepare,deliver,prop,options,receiver:industries.findIndex(x=>x.input===sector)
}));
export function tagChoices(q){
 const row=trades[q.source%12].options;
 return row.map((_,i)=>row[(i+q.number)%row.length])
}
