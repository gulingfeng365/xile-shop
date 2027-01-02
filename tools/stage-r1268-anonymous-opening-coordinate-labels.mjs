// Exact actual R1268 statistics source. Read-only display wording only.
import {createHash} from "node:crypto";
export const originalSHA="d6854186e65705b3eedc62870f7b8d23ca5580ac1b673c853f94a2367e61fff8",candidateSHA="e5b0125780c64bb7ab9ddaa0646b972f0d7c500b84f2f71156b4f9e101bdf82f",originalBytes=553416,candidateBytes=553533;
const sha=s=>createHash("sha256").update(s).digest("hex");
export const replacements=[
  [
    "基线结算版本 / 已过时长",
    "基线结算版本 / 自纪元原记录坐标差"
  ],
  [
    "当前正式结算版本 / 基线滞后",
    "当前正式结算版本 / 与基线原记录坐标差"
  ],
  [
    "未核验的正式活动不补零，不以历史模型或初始化人数替代。",
    "上方均为原记录时间坐标差，未核为权威连续累计游戏经过时长。未核验的正式活动不补零，不以历史模型或初始化人数替代。"
  ]
];
export function stageAnonymousOpeningCoordinateLabels(raw){
 if(typeof raw!=="string"||Buffer.byteLength(raw)!==originalBytes||sha(raw)!==originalSHA)throw Error("wrong actual current statistics source");
 let out=raw;for(const [a,b]of replacements){if(out.split(a).length!==2)throw Error("ambiguous label");out=out.replace(a,b)}
 let back=out;for(const [a,b]of [...replacements].reverse()){if(back.split(b).length!==2)throw Error("ambiguous inverse");back=back.replace(b,a)}
 if(back!==raw||sha(out)!==candidateSHA||Buffer.byteLength(out)!==candidateBytes)throw Error("exact raw inverse mismatch");
 return out;
}
