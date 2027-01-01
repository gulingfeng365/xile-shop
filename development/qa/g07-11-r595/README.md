# G07–11 隔离验收归档

仅供离线复核。历史基线 R595 6f53cee0d0dbc9922880ec98c2a1bdfeb25a4a04。此目录不参与官网构建、部署或存档恢复。

- workers.tar.gz 保留 R594 基线、归队候选、门店恢复候选，以及 R595 组合前后 owner.mjs 和 joint.mjs 的原始字节。
- images 收录 23 张合成现场截图。g09-firm-old 为修复前的刷新失败对照。logs 收录 13 份运行记录，包括 archive595-recheck.log 的再构建验证。
- replay.tar.gz 含 #819 至 #823 五组固定提交差异、原脚本和独立重建脚本。联合件固定 #821 的 3692b56，后续 44d2df5 不在这次历史验收内。家庭和医疗各自以暂存源码测试，归队用联合件测试。
- 临时 SQLite 和本地 D1 运行结束后释放。归档保留合成夹具、建库逻辑与测试代码，不含可恢复的运行时会话、正式库或玩家存档。家庭 workerd 运行记录另见 native 日志，未计入 16 项。

## 复核

在有 R595 Git 对象的本仓库根目录执行。测试机使用 Node 24.22.3、esbuild-service 0.28.2、Playwright 1.62.1 和 Miniflare 5.20261217.1。依赖目录默认位于仓库上一级，可用 NODE_MODULES 指定绝对路径。

```bash
a=development/qa/g07-11-r595
d=$(mktemp -d)
(cd "$a" && sha256sum -c SHA256SUMS)
tar xzf "$a/workers.tar.gz" -C "$d"
tar xzf "$a/replay.tar.gz" -C "$d"
(cd "$d" && sha256sum -c "$OLDPWD/$a/WORKERS.sha256")
bash "$d/replay/check.sh"
```

附加 --touch 可复测 390 宽传媒分店，需要本机 Chromium。回退只需移除本归档目录。
