import {placeBlock,anchors} from './city2d-grid.js';
// Public-service posts are secondments. Employment and shift payroll are separate.
export const branches=[
 {name:'警察局',sector:1,posts:['社区民警','交通警察','寻人专员','警务联络员','值班警长'],names:['沈知秋','冯悦','王小满']},
 {name:'驻军营区',sector:0,posts:['工程兵','卫生员','运输兵','通信员','营区主官'],names:['丁望远','徐桐','乔云溪']},
 {name:'消防救援站',sector:4,posts:['救援员','急救员','装备管理员','消防宣传员','救援站长'],names:['孙晴','郭迟','宋林']}
];
export const calls=[
 {name:'寻找走散的家人',story:'一位旅客在换车时和家人走散了，最后一次见面是在车站。',sector:8,
  actions:['核对寻人登记','帮忙联系家人','陪同失主等候'],experts:[2,8,13]},
 {name:'安置滞留乘客',story:'末班车没有接上，外地客人正在等临时住宿。',sector:9,
  actions:['联系临时床位','送去折叠床','引导乘客入住'],experts:[3,7,10]},
 {name:'护送急需的药品',story:'医院刚刚收治一批患者，社区志愿者正在协调当天的药品。',sector:4,
  actions:['疏导院门交通','登记药品批次','协助分诊'],experts:[1,6,11]},
 {name:'校园开放日',story:'校门口来了许多家长，学校需要人手帮忙维持秩序。',sector:5,
  actions:['安排放学接送','搭建遮雨棚','开展安全课堂'],experts:[0,5,13]},
 {name:'汛期疏散',story:'低洼街区进水，居民在等临时接驳车。',sector:8,
  actions:['登记安置名单','修复临时便道','接应受困居民'],experts:[1,5,10]},
 {name:'保护社区粮仓',story:'农场仓库漏水，需要登记录入、转运和检查储存条件。',sector:10,
  actions:['现场清点物资','运送备用粮袋','检查仓库屋顶'],experts:[3,7,12]}
];
export function post(city,branch){
 // An entrance at a fixed city block without replacing the original Ginkgo Road.
 const [i,j]=city>=3?[anchors[city][0]-29,anchors[city][1]-26]:placeBlock(city,...[[63,5],[425,175],[212,81]][city]);
 return {city,i,j,id:'post-'+city+'-'+branch,branch,name:branches[branch].name}
}
