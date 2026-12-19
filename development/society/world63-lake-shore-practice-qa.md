# 湖岸可选练习：唯一手机复验入口

这是本机隔离游戏场景，不是正式开放世界入口，也不代表游戏湖边已有营业设施。
需用本分支和 Mobility 的 c9125fdf1a61e4467e5da9a0caf26868fb904f3a 工作树。
两份代码不互相覆盖，不接官网、真钱或真实角色。

在验收机启动：

```sh
CITY_NATIONAL=1 node --experimental-default-type=module \
  development/society/world63-lake-shore-practice.mjs /path/to/c9125fd-worktree
```

只用启动时打印的 **/practice/lake** 地址，不直接访问 /practice。服务只在回环监听。
如用 USB 连接的授权安卓测试机，运行 `adb reverse tcp:<打印端口> tcp:<打印端口>`，再在安卓浏览器访问同一个回环地址。无需登录真实账号，验收结束移除该反向端口。

1. 打开后是干岸：没有「湖边练习」按钮。
2. 按页面提示的方向按钮（本次可复现路径为三次），走到状态显示「湖边浅水」，出现单个「湖边练习」。不点时页面不自动打开练习。
3. 点「湖边练习」；走完练习区 A、B、终点。点「返回湖岸」后，仍在进入前的浅岸位置，当前角色显示「练习泳资：已确认」。
4. 继续向湖中移动，深水状态不再显示练习入口。练习不扣生命或护盾。

可运行的独立接口与 HTML 接线断言：

```sh
CITY_NATIONAL=1 node --experimental-default-type=module \
  development/society/world63-lake-shore-practice-check.mjs /path/to/c9125fd-worktree
```

接口/HTML 断言不算手机实点验收。关闭本机服务清除该次隔离练习数据。
