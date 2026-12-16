# 63 城交通验收期间的预览负载复盘

## 现象与原因

在 traffic-junctions-63 分支固定路口摄像头验收期间，多次为获取新内存数据库更换端口。浏览器退出后，手工启动的 Node 服务仍然存活。工作区累计 59 个预览，其中 51 个属于本轮。每个实例保存独立世界和 SQLite 数据，每隔 30 秒调用一次 processWorld。即使页面关闭，定时器仍在运行。并行浏览器渲染及回归测试还会竞争 CPU。

隔离容器限额为 4 核和 16 GiB。以下是整个容器的瞬时读数，包含其他进程及缓存，不能用于估算官网负载或单实例成本。

|阶段|预览数|memory.current|
|---|---:|---:|
|发现积压|59|约 10.0 GiB|
|停止 49 个已用完的实例|10|约 1.8 GiB|
|停止最后两个临时实例，保留原有服务|8|约 1.2 GiB|

清理后空闲采样 10 秒，CPU 用量占配额约 2.6%。驾驶采样曾达 69.5%，100 个调度周期中 34 个发生限流。两次工作量不同，不能直接归因于某项优化。移动端曾漏抓拍，串行测试也曾超时，负载与漏拍之间的因果关系尚未证实。

## 默认操作

在仓库根目录执行。启动器分配回环地址的空闲端口，通过 CITY_URL 交给测试。每次使用独立内存库，无需递增端口或清理数据库。测试退出时启动器关闭 IPC，预览进程随之退出。父进程被强制终止时同样生效。需要共享状态的多人测试在同一个命令内开多个浏览器上下文。

```sh
CITY_NATIONAL=1 node tools/with-society-preview.mjs python tools/test-traffic-desk.py
CITY_NATIONAL=0 CITY_PATH=/city2d node tools/with-society-preview.mjs python tools/test-traffic-desk.py
node --test tools/society-preview.test.mjs
```

手动调试时优先在前台运行，结束按 Ctrl+C。仅手动启动的 TRIAL_DB=:memory: 服务默认连续 900 秒无 HTTP 请求就退出，内存世界随之丢弃。长时间无请求的模拟应使用托管命令，或显式设置 TRIAL_IDLE_SECONDS 为足够长的正整数。持续轮询会刷新计时，不能靠超时替代主动回收。文件数据库、正式世界和线上时钟不受影响。

## 每轮前后检查

```sh
ps -eo pid,ppid,etime,rss,args | grep '[s]ociety/preview.mjs'
# Linux cgroup v2 环境
cat /sys/fs/cgroup/{cpu.max,cpu.stat,memory.current,memory.max}
```

- 开始时记录现有实例和端口，结束时对照启动器打印的 PID 和 URL。用 ss -ltnp 核对监听，或用 curl --max-time 2 访问对应回环地址确认已关闭。
- 如果启动器或测试卡住，先中断本次命令。核实 PID、启动时间、工作目录和本轮日志后才向自己启动的残留进程发送 SIGTERM。不要停止其他人的服务。不要把环境变量、登录信息或数据库上传到仓库。
- 若数量仍增长，暂停新测试，检查是否有未结束的浏览器、测试命令或定时器。先恢复基线，再单独运行性能采样。记录测试并发、CPU 限额和采样时长。
