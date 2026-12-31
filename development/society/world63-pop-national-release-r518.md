# R518 独立全国 POP #624 精确部署候选（不执行发布）

- 已直接读取当前正式 Worker content/v2。R518 Worker527 deployment/version e09d7a55-201d-4f6e-8a00-b48cc14c1b83; source release Git cdad03352ea5d70acfc393b02af6863b9e67fedd.
- 主模块 SHA256 292cfab6b52fa64445e4ac6c93348d66e005917834f2b0849ee839fbc7884451，3,216,209 UTF-8 bytes；六旧辅助 SHA/字节均等 R516 收据。
- 仅在唯一 `if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);` 后插入已有 #624 release composer 中的 298 bytes（UTF8 offset 1427690）；候选主 SHA256 51397b7143b03d3e1bbfc361d9e761e0aa7fcc2f0891358e0cc18cd884cd48fb，3,216,507 bytes。逆向删除该插入：原主逐字相同。未重新编译/篡改其他路径。
- R518 实际 `A2` 至后接 `async function Bc` 585 chars SHA256 206ec04acdfb1dc65e79c5342eb806b92777fcb891d448486fd9bf3494be0915 与 R516 签名 HTTP 已通过的候选完全一致；`qc` dispatcher 至插入点399 chars SHA256 e5545590080282ae51a94087e6f670d393b647659facc8daeab2d82f31978193 亦完全一致。
- 原独立 runtime SHA256 c15034a59602231443c866a8591dafa4511a27d4b939a2ab63cc4fbff59d51ce, 967072 bytes；继承 #624 六压缩分片（整 gzip SHA256 dcd8203e13650d4b409e3af94f381982ab3710d6ae61551e7acc33ebbbcf6693）。不二次导入/重播。独立 D1 ec51b7bb-d53d-453a-bfff-8be5f4626e64。
- R516 exact signed-session Workerd regression 已通过 1/1，六 auxiliary 保全、合法模拟 cookie 和 HTML/JS、未 seed API 409、禁未授权和伪造会话、0写入和正式 fixture 未改变。R518 新同类测试文件已保存，当前新完整原生 HTTP 尚未执行（本地依赖/旧模块临时目录已消失）；不得将 R516 结果冒充新实测。
- 发布须保持原45绑定全部元数据，增加已经明确批准的原独立 D1、active/id/epoch 与 QA3 专权帐号绑定（不披露账号凭据）；保留既有七模块，添加第八模块。三条 /occupation-national-pilot、/occupation-national-pilot/api、/occupation-national-pilot/panel.js 的 https://xn--fjqs1p.shop 精确 Workers routes 当前均未设置，应由统一发布者创建，不扩大通配符。正式主版本核对、合法发布锁、回退点、QA3保护、D1状态和物理隔离仍需原发布者核验。无账号官网登录、无年度推进、无正式接入或验收声明。
- 该分支从完整 #624 source HEAD 76fd7ab896389d57f5630d9480a0fab6a46ad761 继承原候选实现，仅加本收据和特定测试；部署仍以 Cloudflare 在线精确 R518 字节作为唯一构建基准，不把旧分支主代码当作在线基准。
