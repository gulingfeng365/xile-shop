# V2：原实际街道保真恢复，仅离线可信源码验收

**前一未合入V1的公共runtime策略入口已完全撤回。** `site/city2d-rebuild-ground.js` 与 `site/city2d-rebuild-streets.js` 恢复原Git blob c3feff…/18cd…，公开 `site/city2d-rebuild-road-retention.js` 不存在。当前所有官网及普通运行流程完全不接受此策略；第三参数外部policy对原runtime没有任何作用。旧三参 `turnAllowed(from,to,turn)` 不变。

唯一新增离线 `review-original-street-retention.mjs` 只接受真实原Git 0aa2aa5…（tracked文件全无改动，核心文件blob和原retained compiler rawSHA逐项核）、原签图artifact exact、原候选inventory1a7ec…与原失败source rawSHA e3fd…、实际候选文件路径/raw字节。所有原native graph、原街双向证明及策略都是内部从这些可信源构建；不接受外来回调、caller-frozen伪图/ground/nativeSource、任意策略或伪造原街，绝不返回可供runtime安装的graph/policy。内部私有纯源码兼容Graph只在本进程做精确原geometry验证，不启动替代游戏、运行模式或正式数据。未来若要正式接入，必须另按真实signed district数据/原父和候选digest及原cross/turn白名单合法验收，不可直接复用本证明或启用第三参数。

实际 V2全150区同原exact候选再次执行，rows digest与前一历史测量一致 `4f8ada7ed178e63b8eb455ce294447df9b06b177bdd920cc5b7b52a282d7855c`：
- 768/768原车道、人行道、原cross/turn/restriction及原双向静态路径完整恢复，未证0。
- 2,716邻街、5,972外圈，2,068+2,324原先实际native有效保留，0相邻退化；0新增edge、crossing、turn、非原或prior已有步行graph方向键。
- 28原缺路through错误邻街ID现由同向起终点原signed source真实crossing恢复；44原缺路through和1204候选only的无原签图cross未保，无未解释合法步道丢失。
- prior合法同侧步道路口拼接只使用实际旧path、≤2.5m端缝、同侧和实际current-clear，不制造新过街。
- 10项真实负例/兼容通过：内部策略伪copy、不同view、缺失native、原/候ground同对象、重复edge；公开入口实际伪装frozen graph及外部callback拒绝、改inventory拒绝；原runtime忽略假policy；原及私有源码旧callback实地原street均严格3参。

最终 raw `79cee3416d923655d38e668a5bc1f1a2883375c77d091d0ec98b58d3c157bc59`、gzip `c793c805ba199f4ffad04a21946016ca3d1d90a1fe0cc0da3c293aa73c46de3c`，两part顺次拼接（不要改变字节或额外换行），Git读取逐字等于实际生成；新source代码原字节读回与Node syntax check，实际完整源码工具执行（非仅静态规则推导）。历史状态仅#2530 raw1a7ec…；此后已有新的28区几何候选，必须精准对新父受影响区复查，未变化122历史目标区不重复。

实际重复验证命令：`CITY_NATIONAL=1 node development/map-versioning/rebuild/review-original-street-retention.mjs EXACT_NATIVE_CHECKOUT EXACT_SIGNED_PARENT FINAL_MATERIALIZED_CANDIDATE_ROOT EXACT_2530_INVENTORY EXACT_2535_EFFECTIVE_1390_GZIP_B64`。CLI只读源，不会写文件、签图/发版或操作真实玩家。
