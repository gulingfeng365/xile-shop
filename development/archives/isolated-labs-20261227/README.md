# 隔离联调归档

仅用于独立工作区复现历史结果。不要将补丁直接应用到当前集成分支，不连接正式账号、数据库或部署服务。

| 文件 | 范围 |
| --- | --- |
| health.patch | 医院、诊所、排班、工位、转诊与模拟结算，含建表 SQL、测试夹具和浏览器工具 |
| family.patch | 家庭用车、车位和通勤联调，含建表及模拟数据生成器 |
| transit.patch | 铁路、出租车与交通试点 |
| pilot.patch | #412 基础上的独立世界后端和配套界面 |
| shore.patch | 包含 pilot 和湖岸试点、操作员、缓存拒绝测试 |
| dispatch.patch | 包含 pilot 和调度测试 |

后三份从同一个 #412 提交出发，三选一，不叠加。完整克隆中如果缺少该基线，可执行 `git fetch origin refs/pull/412/head`。其他基线见 manifest.json。运行 `python3 verify.py` 可用临时 Git 索引验证六份补丁的摘要、目标树和反向恢复。脚本不修改工作区文件。

复现单项时，在仓库根目录使用 manifest.json 中对应的 base 创建临时工作区。将 PATCH 替换为所选补丁绝对路径。

```sh
git worktree add --detach ../lab BASE
git -C ../lab apply --index PATCH
git -C ../lab write-tree
```

将输出与 manifest.json 中的 tree 比对。数据库仅用临时空库和对应的 fixture。五份 gz 是本地家庭车辆模块及依赖，复制到空目录后执行 `gzip -dk *.gz` 并在同一目录运行 `sha256sum -c build.sha256`。保留原权限检查，没有提供真实绑定。

results.tsv 是历史测试日志的计数摘要，含早期失败与后续复测，不能相加作为一次验收。两张 PNG 来自本地合成导诊场景。未收录真实存档、临时库文件、会话、原始请求日志或私有部署包。
