import {createHash} from 'node:crypto';
export const wageSinkPins=[
  {
    "name": "pop-service-pilot-runtime.mjs",
    "old": "4818873e368021e40baf370934f36c59a70a49cec95c24ad32543f22a0cf6b4d",
    "next": "356832ed237c688168064ae9a784a0c695600701fe2f03cb12fa6b04272ebd4f",
    "bytes": 1357104,
    "steps": [
      [
        "),D9(c,{baselinePrice:d.price,tick:e.tick??null}),o.op===\"buy\")retu",
        "),o.op===\"payWages\"||D9(c,{baselinePrice:d.price,tick:e.tick??null}),o.op===\"buy\")retu"
      ],
      [
        "case\"payWages\":{let m=Number.isInteger(o.amount)?o.amount:Number.isInteger(o.price)?o.price:Qp;i(m>0&&c.cash>=m,\"\\u5DE5\\u8D44\\u8D44\\u91D1\\u4E0D\\u8DB3\"),c.cash-=m,M9(c,{wages:m,tick:e.tick??null}),P0(c,\"\\u53D1\\u653E\\u5DE5\\u8D44 \"+m+\" \\u5143\");break}",
        "case\"payWages\":i(!1,\"工资暂不可发放：缺少已核验收款人和工资到账回执，未扣款\");break;"
      ]
    ]
  },
  {
    "name": "pop-retail-pilot-runtime.mjs",
    "old": "f317f47a10df5b6bb42f2e844ccc63c85b6102689635f36c213926beb101173f",
    "next": "f19aba421545775b95eb9f29b6a65a19aed0792b5c26ff53a69ee37aa907a08b",
    "bytes": 1341510,
    "steps": [
      [
        "),G9(c,{baselinePrice:d.price,tick:e.tick??null}),o.op===\"buy\")retu",
        "),o.op===\"payWages\"||G9(c,{baselinePrice:d.price,tick:e.tick??null}),o.op===\"buy\")retu"
      ],
      [
        "case\"payWages\":{let p=Number.isInteger(o.amount)?o.amount:Number.isInteger(o.price)?o.price:Dm;i(p>0&&c.cash>=p,\"\\u5DE5\\u8D44\\u8D44\\u91D1\\u4E0D\\u8DB3\"),c.cash-=p,v9(c,{wages:p,tick:e.tick??null}),P0(c,\"\\u53D1\\u653E\\u5DE5\\u8D44 \"+p+\" \\u5143\");break}",
        "case\"payWages\":i(!1,\"工资暂不可发放：缺少已核验收款人和工资到账回执，未扣款\");break;"
      ]
    ]
  },
  {
    "name": "worker.js",
    "old": "6c9d036dbfd72d339e72824caadbf9e2a451db094f16f3f95312c77643d9d64e",
    "next": "d5c25772db59d5a55a10091d915ec277f2ff5d4015d56af39ce4674deee69b9f",
    "bytes": 5755295,
    "steps": [
      [
        "),a4(c,{baselinePrice:d.price,tick:e.tick??null}),r.op===\"buy\")retu",
        "),r.op===\"payWages\"||a4(c,{baselinePrice:d.price,tick:e.tick??null}),r.op===\"buy\")retu"
      ],
      [
        "case\"payWages\":{let p=Number.isInteger(r.amount)?r.amount:Number.isInteger(r.price)?r.price:fm;i(p>0&&c.cash>=p,\"\\u5DE5\\u8D44\\u8D44\\u91D1\\u4E0D\\u8DB3\"),c.cash-=p,ve(c,{wages:p,tick:e.tick??null}),x2(c,\"\\u53D1\\u653E\\u5DE5\\u8D44 \"+p+\" \\u5143\");break}",
        "case\"payWages\":i(!1,\"工资暂不可发放：缺少已核验收款人和工资到账回执，未扣款\");break;"
      ]
    ]
  }
];
const sha=x=>createHash('sha256').update(x).digest('hex');
function once(x,a,b){if(x.split(a).length!==2)throw Error('nonunique exact wage sink anchor');return x.replace(a,b)}
export function composeEnterpriseWageSink(name,source){let p=wageSinkPins.find(x=>x.name===name);if(!p||sha(source)!==p.old)throw Error('module base changed');let next=p.steps.reduce((s,[a,b])=>once(s,a,b),source);let prior=[...p.steps].reverse().reduce((s,[a,b])=>once(s,b,a),next);if(prior!==source||sha(next)!==p.next||Buffer.byteLength(next)!==p.bytes)throw Error('inverse or candidate pin mismatch');return next}
