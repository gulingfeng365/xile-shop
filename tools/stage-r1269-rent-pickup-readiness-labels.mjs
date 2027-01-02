// Exact R1269 public-modern society leaf, via exact immutable release lineage.
import {createHash} from "node:crypto";
export const originalSHA="8be5677395b29613f89832b6ca3a87b372b7454ce6a0a20c934042ff2a8be390",candidateSHA="a6bc736da1aac7a205667307eef429c215265af6f0db690012e5a4879b2d5397",originalBytes=423677,candidateBytes=423881;
const sha=x=>createHash("sha256").update(x).digest("hex");
export const replacements=[
  [
    "使用现有原耽银行、原汽车业务报价和原登记车位。不会自动开户、扣款或召唤汽车。",
    "使用现有原耽银行和原汽车业务报价；本页未核实正式提车位或车辆位置。不会自动开户、扣款或召唤汽车。"
  ],
  [
    "日租仅取得使用权；全款购车走原本人车辆登记。交车、实际到场、提车和停车仍由原服务端核验。家庭成员共享、驾照和自动购车是另行验证的权限。",
    "日租仅取得使用权；全款购车走原本人车辆登记。支付成功不代表已有可提车的正式车位，交车、实际到场、提车和停车仍由原服务端核验。家庭成员共享、驾照和自动购车是另行验证的权限。"
  ],
  [
    "'车主仍为'+address(city,8).name+'，日租只取得使用权。'",
    "'车主仍为'+address(city,8).name+'，日租只取得使用权。本页未核实正式提车位或车辆实际位置；即使到达货运站公共入口，也不保证立即可提车。'"
  ]
];
export function stageRentPickupReadinessLabels(raw){
 if(typeof raw!=="string"||Buffer.byteLength(raw)!==originalBytes||sha(raw)!==originalSHA)throw Error("wrong actual current society source");
 let out=raw;for(const[a,b]of replacements){if(out.split(a).length!==2)throw Error("ambiguous original label");out=out.replace(a,b)}
 let back=out;for(const[a,b]of [...replacements].reverse()){if(back.split(b).length!==2)throw Error("ambiguous candidate label");back=back.replace(b,a)}
 if(back!==raw||sha(out)!==candidateSHA||Buffer.byteLength(out)!==candidateBytes)throw Error("exact inverse or candidate mismatch");
 return out;
}
