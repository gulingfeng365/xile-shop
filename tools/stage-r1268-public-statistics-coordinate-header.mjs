// R1268 exact current public national-statistics header display only.
import {createHash} from "node:crypto";
export const originalSHA="d6854186e65705b3eedc62870f7b8d23ca5580ac1b673c853f94a2367e61fff8",candidateSHA="926de419a9c608b60f38e4fd1cbf616c0c95cf22f79271a11e6460642319c11e",originalBytes=553416,candidateBytes=553432;
const sha=x=>createHash("sha256").update(x).digest("hex");
export const replacements=[
  [
    "function w0(s){let d=s.local?\"\\u6E38\\u620F\\u65F6\\u95F4 \"+s.local:\"\\u5EFA\\u6863\\u540E \"+A(s.elapsedMs),g=s.lagMs>=1e3?\" \\xB7 \\u7ED3\\u7B97\\u6EDE\\u540E \"+A(s.lagMs):\"\";r.classList.toggle(\"paused\",!!(s.paused||g||e)),r.replaceChildren(_(\"b\",\"\",d),(s.paused?\"\\u65F6\\u949F\\u6682\\u505C \\xB7 \":\"\")+\"\\u7ED3\\u7B97\\u7248\\u672C \"+p(s.version)+g)}",
    "function w0(s){let d=s.local?\"记录显示日期 \"+s.local:\"建档原时标差（非累计） \"+A(s.elapsedMs),g=s.lagMs>=1e3?\" · 结算原时标差（非累计） \"+A(s.lagMs):\"\";r.classList.toggle(\"paused\",!!(s.paused||g||e)),r.replaceChildren(_(\"b\",\"\",d),(s.paused?\"\\u65F6\\u949F\\u6682\\u505C \\xB7 \":\"\")+\"\\u7ED3\\u7B97\\u7248\\u672C \"+p(s.version)+g)}"
  ]
];
export function stagePublicStatisticsCoordinateHeader(raw){
 if(typeof raw!=="string"||Buffer.byteLength(raw)!==originalBytes||sha(raw)!==originalSHA)throw Error("wrong current statistics source");
 let out=raw;for(const[a,b]of replacements){if(out.split(a).length!==2)throw Error("ambiguous original header");out=out.replace(a,b)}
 let back=out;for(const[a,b]of [...replacements].reverse()){if(back.split(b).length!==2)throw Error("ambiguous candidate header");back=back.replace(b,a)}
 if(back!==raw||sha(out)!==candidateSHA||Buffer.byteLength(out)!==candidateBytes)throw Error("exact inverse/candidate hash mismatch");
 return out
}
