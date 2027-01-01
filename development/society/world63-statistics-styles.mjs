export const statisticsStyles=`
:root{--ink:#132f40;--muted:#516877;--sub:#637682;--line:#dbe4e7;--paper:#fff;--teal:#006e67;--tint:#e7f5ef;--blue:#3865ac;--gold:#e6bf79;--gap:20px;--radius:15px;color-scheme:light;font:15px/1.55 system-ui,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif;color:var(--ink);background:#f3f6f7;font-variant-numeric:tabular-nums;-webkit-text-size-adjust:100%}
*{box-sizing:border-box}
body,h1,h2,h3,p,dl,dd,figure{margin:0}
h1,h2,h3{line-height:1.4;letter-spacing:.015em}h1{font-size:29px}h2{font-size:18px}h3{font-size:16px}
p{color:var(--muted)}small,.fine{font-size:13px;color:var(--muted)}
button,select,input{font:inherit;cursor:pointer;accent-color:var(--teal)}button,a{color:inherit;-webkit-tap-highlight-color:transparent}
button{padding:0;border:0;background:none;font-size:14px;white-space:nowrap}
a{text-decoration:none}button:disabled{opacity:.5;cursor:default}button:not(:disabled),a,summary{touch-action:manipulation}
button:not(:disabled):hover,a:hover,summary:hover{color:var(--teal)}
a:focus-visible,button:focus-visible,summary:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #d38917;outline-offset:3px}h1:focus{outline:none}
svg{display:block;flex-shrink:0}button svg,.symbol svg,.flag svg{height:19px;width:19px;stroke:currentColor;fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.8}
.wrap{width:min(1184px,100% - 72px);margin:auto}
header{background:var(--ink);color:white}
.mast,.brand,nav,.tools,.pair,.seg,.scope,.flag,.panelhead,.headline,footer,.symbol,#trail,.linkbtn,.metric dt,.legend>div{display:flex;align-items:center}
.mast{min-height:78px;gap:65px}
.brand{gap:12px;line-height:1.15}.brand strong{font-size:21px;letter-spacing:.09em}.brand small{margin-top:6px;display:block;color:#bbd0da;font-size:12px;letter-spacing:.07em}.brand .sample{color:#ffd890}
nav{align-self:stretch;gap:34px}nav button{font-weight:550;color:#c6d5dd;height:100%;position:relative;font-size:15px;padding:0 4px}
nav button[aria-current],nav button:not(:disabled):hover,.back:hover{color:white}
nav button[aria-current]::after{content:"";position:absolute;inset:auto 0 0;height:3px;background:var(--gold)}
.back,.offline{margin-left:auto;font-size:14px;color:#dce6ec}.back span{color:var(--gold);margin-left:5px}
.headline{justify-content:space-between;gap:14px;padding:26px 0 22px}
#trail{flex-wrap:wrap;gap:8px;font-size:13px;color:var(--muted);margin-bottom:4px}
#trail button{color:var(--teal);font-size:inherit;font-weight:600;min-height:24px}
#trail button:hover,.linkbtn:hover{text-decoration:underline;text-underline-offset:4px}
.tools,.pair{gap:9px;flex-wrap:wrap}.tools button,.region-picker{border:1px solid #cad8dc;background:white;border-radius:9px;min-height:42px;padding:0 13px;display:flex;align-items:center;font-weight:550}
.tools button[hidden]{display:none}
.tools #export{background:var(--teal);border-color:var(--teal);color:white}.tools #export:hover{background:#035a56}.tools #export svg{margin-right:7px}
#stamp{text-align:right;margin-right:9px;font-size:13px;color:var(--muted)}
#stamp b{font-size:14px;color:var(--ink);font-weight:600;display:block}
#stamp b::before{content:"";display:inline-block;vertical-align:.13em;background:#218b6b;width:7px;height:7px;border-radius:100%;margin-right:7px}
#stamp.paused b::before{background:#b57621}
#notice:not(:empty),.annotation{padding:12px 16px;background:#fff4db;border:1px solid #f1daac;color:#754910;margin-bottom:16px;border-radius:9px;font-size:14px}
#notice button{margin-left:12px;text-decoration:underline}
#content{display:grid;gap:var(--gap);min-width:0}
.panel{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);padding:22px 24px;min-width:0;box-shadow:0 2px 4px #12324503}
.panelhead,.headline,footer{justify-content:space-between}.panelhead{flex-wrap:wrap;gap:12px}
.flag{color:var(--teal);background:var(--tint);font-size:12px;font-weight:600;padding:3px 8px;border-radius:5px;gap:5px;white-space:nowrap}
.flag.blue{color:#325690;background:#edf2fb}.flag.amber{background:#fff3db;color:#81531a}.flag svg{width:14px;height:14px}
.seg{padding:3px;background:#eef2f4;border-radius:9px;gap:2px;width:max-content}
.seg button{border-radius:6px;padding:0 13px;height:32px;color:var(--muted);font-size:13px;font-weight:550}
.seg button[aria-pressed=true]{color:var(--ink);background:#fff;box-shadow:0 1px 4px #1b405526}
.scope{gap:14px;flex-wrap:wrap}.scope .fine b{color:var(--ink);font-size:15px}
.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin:24px 0 20px}
.metric{padding:0 clamp(12px,2.15vw,32px);border-left:1px solid var(--line)}
.metric:first-child{border:0;padding-left:0}.metric:last-child{padding-right:0}
.metric dt{gap:10px;font-weight:600}.metric dd{display:flex;align-items:baseline;gap:8px;line-height:1.1;margin:12px 0 8px}
.big{font-family:Arial,system-ui,sans-serif;font-size:clamp(27px,3vw,40px);font-weight:650;letter-spacing:-.03em;color:var(--ink);overflow-wrap:anywhere}
.metric small{display:block}.symbol{width:34px;height:34px;border-radius:9px;justify-content:center;background:var(--tint);color:var(--teal)}
.work .symbol{color:#365ba6;background:#e9f0fb}.commute .symbol{background:#fcf1dd;color:#9c6017}.walk .symbol{background:#f1ebfc;color:#765aaa}
.coverage{padding:11px 0 2px;border-top:1px solid var(--line)}.coverage+details{border-top:0;padding-top:2px}
.modes{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin:8px 0}
.modes>div{background:#f4f8fa;padding:10px 12px;border-radius:8px}.modes dt{font-size:13px;color:var(--muted)}.modes dd{font-weight:600;font-size:17px}
.trend-body{margin:16px 0 8px}.trend-chart{display:block;width:100%;height:140px;margin-top:12px}
.trend-range{width:100%;accent-color:var(--teal);margin:8px 0}.trend-body output{font-weight:600;color:var(--teal)}
.coverage .compare{font-size:13px}.coverage .comparison{flex:1 0 100%;color:var(--teal);background:var(--tint);padding:9px 12px;border-radius:7px}
.change{display:block;font-size:13px;font-weight:600;color:var(--teal);margin-top:5px;overflow-wrap:anywhere}
details{border-top:1px solid var(--line);padding-top:13px;font-size:13px;color:var(--muted)}
summary{cursor:pointer;font-weight:550;line-height:1.9;color:var(--teal)}
.count-box{margin-top:12px}.count-run{min-height:38px;border:1px solid #aad2c5;color:var(--teal);border-radius:8px;background:var(--tint);font-weight:600;padding:0 14px}
.count-run:not(:disabled):hover{color:white;background:var(--teal)}
.batch-done{margin-top:12px;background:var(--tint);padding:10px 12px;border-radius:8px;color:var(--teal);font-size:13px}
details p{margin-top:9px;max-width:85ch}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:var(--gap);min-width:0}
.intro{margin:7px 0 16px}
.statline{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}
.statline strong{font-size:17px;font-weight:650}.statline em{font-style:normal;font-size:13px;color:var(--muted);min-width:64px;text-align:right;display:inline-block;margin-left:10px}
.progress{display:grid;gap:13px;margin-top:16px}
.coverage-ledger{display:grid;gap:6px;font-size:13px;color:var(--muted);padding:12px 0;margin:14px 0 8px;border-top:1px solid var(--line)}
.coverage-ledger dd{color:var(--ink);font-weight:600}
.progress dt{font-size:14px}
.track{width:100%;height:7px;margin-top:6px;border-radius:3px;overflow:hidden}
.under{margin-top:18px;font-size:13px;color:var(--muted);line-height:1.7}
.donut{display:grid;grid-template-columns:minmax(135px,44%) 1fr;align-items:center;gap:6%;margin:18px auto 0}
.ring{display:grid;place-items:center}.ring>*,.ring figcaption{grid-area:1/1}.ring>svg{width:min(100%,211px)}
.ring figcaption{text-align:center}.ring strong{display:block;font-size:clamp(19px,2.1vw,28px);letter-spacing:-.04em;line-height:1.25}
.legend{display:grid;gap:8px;font-size:14px}.legend>div{justify-content:space-between;gap:10px}
.legend dt>div{display:flex;align-items:center;gap:10px}.legend dd{font-weight:600}
.empty{background:#f5f8f9;padding:22px 18px;font-size:14px;border-radius:10px;margin-top:16px}
.tablewrap{overflow:auto;margin:17px -24px -9px;padding-bottom:5px}
table{width:100%;border-collapse:collapse;white-space:nowrap;text-align:right;font-size:14px}
th,td{padding:10px 15px;border-top:1px solid #e8edef}
th{color:var(--muted);background:#f6f9fa;font-weight:500}
th:first-child,td:first-child{text-align:left;position:sticky;left:0;padding-left:24px;background:white;z-index:1}
th:first-child{background:#f6f9fa}th:last-child,td:last-child{padding-right:24px}
table:not(.observed) td:last-child{width:18%;min-width:155px}.observed td{font-weight:550}.observed td:nth-child(2){font-weight:400;color:var(--muted)}td .track{width:75px;height:5px;margin:0}
td .pair{justify-content:flex-end;gap:12px}tbody tr:hover td{background:#f6faf9}
.linkbtn{min-height:29px;gap:10px;color:var(--teal);font-weight:600}
.region-picker{height:38px;min-height:38px;color:var(--ink);font-size:14px;max-width:100%}
.region-picker:only-child{margin-left:auto}
.eco .big{font-size:32px}
.financial .big{margin:15px 0 8px;display:block}.financial .big small{margin-left:8px;letter-spacing:normal;font-weight:400}
.financial .statline{padding:7px 0;border-bottom:1px solid #e6ecef}
.financial dt{font-size:14px;color:var(--muted)}
.financial dd{font-weight:600}.financial .fine{margin-top:10px}
.breakhead{display:flex;gap:10px;align-items:center;margin-top:5px}
.hist{display:grid;gap:7px;font-size:13px;padding:10px 0 1px}
.hist>div{display:grid;grid-template-columns:92px 1fr auto;gap:10px;align-items:center}
.hist .track{height:9px;margin:0}.hist dd{text-align:right;min-width:66px;font-weight:600}
footer{padding:24px 0 36px;gap:10px;color:var(--muted);font-size:13px;flex-wrap:wrap}
footer label{display:flex;align-items:center;gap:5px}
@media(max-width:980px){
  .wrap{width:calc(100% - 40px)}.mast{gap:32px}.panel{padding:19px}.tablewrap{margin-inline:-19px}
  .metric{padding:0 14px}.metric small{font-size:12px}.donut{gap:4%}.legend{font-size:13px}
  .ring strong{font-size:20px}.scope{gap:9px}
  .metrics .big{font-size:29px}#stamp{margin-right:2px}
}
@media(max-width:800px){
  .grid2{grid-template-columns:minmax(0,1fr)}.metrics{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:22px}
  .metrics .big{font-size:33px}.metric:nth-child(3){border-left:0;padding-left:0}
  .donut{max-width:495px}.legend{font-size:14px}.mast{gap:22px}nav{gap:12px}
  .headline{align-items:flex-start}.tools{justify-content:flex-end}.tools #export span{display:none}
  .scope{flex:1}.headline h1{font-size:25px}
  .metric small{font-size:13px}.metric:nth-child(even){padding-right:0}
}
@media(max-width:660px){
  :root{--gap:14px;--radius:12px}.wrap{width:calc(100% - 28px)}.mast{gap:0;flex-wrap:wrap;padding-top:13px}
  .brand{gap:9px}.brand strong{font-size:18px}.brand svg{width:33px;height:33px}
  nav{order:3;width:100%;height:47px;gap:26px}nav button{font-size:14px;padding:0}
  .brand small{margin-top:3px}.headline{padding:18px 0 14px;gap:10px;flex-wrap:wrap}
  .tools{justify-content:flex-start;gap:8px;flex-wrap:nowrap;width:100%}.tools button{min-height:39px;padding:0 10px}
  #stamp{margin-right:auto;text-align:left;font-size:12px}#stamp b{font-size:13px}
  h2{font-size:17px}.panel{padding:16px}.tablewrap{margin-inline:-16px}
  .metric dt{gap:6px;font-size:14px}.symbol{height:28px;width:28px}.symbol svg{width:17px;height:17px}
  .metric dd{margin-top:8px;gap:5px}.metrics{margin:19px 0;row-gap:19px}
  .metric small{font-size:12px}.metrics .big{font-size:clamp(21px,6.35vw,30px)}
  .metrics .metric{padding-right:7px}.metric:nth-child(even){padding-left:14px;padding-right:0}
  .seg button{height:35px;padding:0 10px}
  .scope{flex:1 0 100%;justify-content:space-between}
  .scope .fine{font-size:12px}.scope .fine b{font-size:13px}
  .panelhead>div.pair{gap:7px}.panelhead{gap:10px}
  .legend{gap:7px;font-size:13px}.legend dt>div{gap:5px}.legend>div{gap:4px}
  .donut{grid-template-columns:minmax(105px,42%) 1fr;gap:5%}
  .ring strong{font-size:17px}.ring small{font-size:12px}
  th:first-child,td:first-child{padding-left:16px}td,th{padding:9px 12px}
  .statline strong{font-size:16px}.statline em{margin-left:3px}
  .region-picker{padding:0 8px}.under{margin-top:14px}
  .hist>div{grid-template-columns:82px 1fr auto;gap:5px}
}
@media(max-width:365px){
  .wrap{width:calc(100% - 20px)}.panel{padding:13px}.tablewrap{margin-inline:-13px}
  .scope{gap:6px}.seg button{padding:0 7px;font-size:12px}.donut{gap:10px}.legend{font-size:12px}
  .tools #export svg{display:none}.metrics .big{font-size:21px}.metric dt{gap:4px}
}
@media print{.mast{min-height:55px}.brand strong,.brand small,.brand .sample{color:var(--ink)}header{background:white}nav,.back,.brand svg,.tools button,footer label,select,.seg button[aria-pressed=false],#notice{display:none!important}.wrap{width:100%}.panel{break-inside:avoid}.tablewrap{overflow:visible}body{background:white}.tools{width:auto}}
`;
