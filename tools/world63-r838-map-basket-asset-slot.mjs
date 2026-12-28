import {createHash} from 'node:crypto';
export const basketProof={
  "/city2d-official-backpack.js": {
    "before": "30ffd5313386616ce76f72c228863ba069e9d8ae0cafe7b56a8a8520553dd0ff",
    "after": "5286a0b396dcded706d1f04f7cdecd22b7959cf76cbdd4ec3c180fd9badadb9b",
    "inverse": true
  },
  "/city2d-pocket.js": {
    "before": "0ed40cfc4bc7be31a7e137c59a66a512bce2f1c36bccc826d86eb3627d10c54a",
    "after": "33767f72ae0969313f488ff6a60789b15eb8330a545f308855409b503d5ced2a",
    "inverse": true
  },
  "market": {
    "sha": "b90aa65cd1364e5e69361291b165599189b7dd8f63538dfa4d28dcf2b9f8d9b4",
    "counters": "export const counters=[\n {x:350,y:249,label:'时蔬',goods:['小白菜','油菜','番茄','青椒']},\n {x:664,y:225,label:'果品',goods:['青梨','苹果','蜜橘','桃子']},\n {x:167,y:416,label:'田货',goods:['土豆','芋头','南瓜','玉米']},\n {x:664,y:416,label:'粮豆',goods:['黄豆','红豆','小米','糯米']}\n];\n"
  }
};
export const basketPatches={
  "/city2d-official-backpack.js": [
    [
      "export function mapBackpackRows(snapshot,products){\n const bag=snapshot?.me?.bag;\n if(!bag||typeof bag!=='object'||Array.isArray(bag))return [];\n return Object.entries(bag).flatMap(([id,qty])=>{\n  const n=Number(id),product=String(n)===id&&Number.isSafeInteger(n)&&n>=0?products[n]?.product:null;\n  return product&&Number.isSafeInteger(qty)&&qty>0?[{name:product,quantity:qty}]:[]\n })\n}\n",
      "export function mapBackpackRows(snapshot,products,basketGoods=[]){\n const bag=snapshot?.me?.bag;\n const rows=bag&&typeof bag==='object'&&!Array.isArray(bag)?Object.entries(bag).flatMap(([id,qty])=>{\n  const n=Number(id),product=String(n)===id&&Number.isSafeInteger(n)&&n>=0?products[n]?.product:null;\n  return product&&Number.isSafeInteger(qty)&&qty>0?[{name:product,quantity:qty}]:[]\n }):[];\n // The market's produce and farm harvest already share a separate persisted\n // basket. Present it distinctly; do not merge counts, create assets or\n // attach the ordinary bag's consumption controls to these ingredient rows.\n const basket=snapshot?.me?.basket;\n if(basket&&typeof basket==='object'&&!Array.isArray(basket)){\n  const allowed=new Set(basketGoods);\n  for(const [name,quantity] of Object.entries(basket)){\n   if(allowed.has(name)&&Number.isSafeInteger(quantity)&&quantity>0)\n    rows.push({name:'菜篮 · '+name,quantity})\n  }\n }\n return rows\n}\n\n"
    ]
  ],
  "/city2d-pocket.js": [
    [
      "import {counters,towns,industries,cabinetVisit,cabinetTools,cabinetTool,loanItemName} from './city2d-jobs.js?v=w63owner2-r149-pr71';",
      "import {counters,towns,industries,cabinetVisit,cabinetTools,cabinetTool,loanItemName} from './city2d-jobs.js?v=w63owner2-r149-pr71';\nimport {counters as marketBasketStands} from './city2d-market.js?v=w63owner2-r149-pr71';\nconst marketBasketGoods=Object.freeze(marketBasketStands.flatMap(stand=>stand.goods));"
    ],
    [
      "counts(mapItems,mapBackpackRows(data,industries),",
      "counts(mapItems,mapBackpackRows(data,industries,marketBasketGoods),"
    ]
  ]
};
const digest=s=>createHash('sha256').update(s).digest('hex');
export function patchMapBasketAsset(path,source,{exact=true,reverse=false}={}){
 const proof=basketProof[path],pairs=basketPatches[path];
 if(!proof||!pairs)throw Error('unknown scoped basket asset');
 if(exact&&digest(source)!==(reverse?proof.after:proof.before))throw Error('R838 basket input pin');
 let result=source;
 for(const [a,b] of (reverse?[...pairs].reverse().map(([x,y])=>[y,x]):pairs)){
  if(result.split(a).length!==2)throw Error('basket unique anchor');
  result=result.replace(a,b)
 }
 if(exact&&digest(result)!==(reverse?proof.before:proof.after))throw Error('R838 basket output pin');
 return result;
}
