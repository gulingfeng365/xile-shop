// R1260 exact actual enterprise UI split, no commercial rental authority or finance changes.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const originalSHA='67df89e572712783615a4f8da73b6fb8f3dfc113524ec881fdfaa1046eb03a01',candidateSHA='521ef9c978bb882235fdf388b083052a5cc247c65b386f1b7454a595893a633e';
export const r1260OpeningPairs=Object.freeze([{"old":"     const box=card('在'+towns[city]+'创办'+s.name+'企业','从个人存款划入公司 500，开业后可直达新店。');","replacement":"    }\n    if(sector>=3&&sector<12&&(f.open||formalCompany)){\n     const box=card('在'+towns[city]+'创办'+s.name+'企业','原新办企业：从个人存款划入公司 500 作为注册资本，并由原登记流程分配地址；实际新地图入口须核实。这不是租赁商铺。');\n     if(formalCompany){\n      el(box,'p','租用空店面：正式商用产权、出租挂牌、空置单元和租金报价尚无已核接口，当前不可办理租铺。停业经营单位、地图中未见商户的建筑或原分配地址均不证明有空铺出租。');\n      el(box,'small','原新办企业、接手经营及增设网点均不是与房东签订租赁合同。不会由此发起对具体出租人的商铺租约扣款或押金；原企业日常经营费用仍按现行系统规则，不从住宅租约推断商业产权。');\n     }"},{"old":"    }else el(body,'p','切换至金融、医疗等行业可注册企业。');","replacement":"    }else el(body,'p','切换至金融、医疗等原允许行业可注册企业。创办企业不等同承租空店面。');"}]);
export function stageR1260CommercialOpening(source,expectedSHA=originalSHA){
 if(typeof source!=='string'||sha(source)!==expectedSHA)throw Error('unexpected original company source');
 let out=source;for(const p of r1260OpeningPairs){if(out.split(p.old).length!==2||out.includes(p.replacement))throw Error('nonunique company opening anchor');out=out.replace(p.old,()=>p.replacement)}
 let inverse=out;for(const p of [...r1260OpeningPairs].reverse()){if(inverse.split(p.replacement).length!==2)throw Error('nonunique company inverse anchor');inverse=inverse.replace(p.replacement,()=>p.old)}
 if(inverse!==source||expectedSHA===originalSHA&&sha(out)!==candidateSHA)throw Error('company inverse mismatch');
 return out;
}
