# 七个模型联合验收

在主线 57f34ff 的全屏入口测试，替换行人、轿车、超市及四套手持 GLB。未修改 JavaScript、位置或相机。通过回环地址提供静态资源，拦截 API 并仅提供虚构背包。每个视口使用独立浏览器上下文。

- [结果](entry/result.json)记录键盘、摇杆持物移动前后的坐标、资源加载顺序和退出。两个视口均确认全屏前没有 GLB，四件商品逐一按需加载、拿出和收回。返回普通地图时无浏览器错误。
- 桌面 960 × 640 实拍 [街口](entry/desktop-street.jpg)、[行人](entry/desktop-walker.jpg)、[气泡饮](entry/desktop-soda.jpg)、[汤面](entry/desktop-noodles.jpg)。
- 触屏模拟 390 × 760 实拍 [街口](entry/touch-street.jpg)、[行人](entry/touch-walker.jpg)、[气泡饮](entry/touch-soda.jpg)、[汤面](entry/touch-noodles.jpg)。
- [模型校验](models.json)记录文件散列和 Khronos 校验器结果。全部贴图内嵌，7 项均为 0 错误。行人有两条、超市有一条运行时生成切线的警告，其余为信息。未覆盖真机、Safari、生产数据、购买或消费行为。

复测需 Python Playwright、支持 WebGL 的 Chromium、Node.js 22。以下命令不向项目写入依赖。

```sh
t=$(mktemp -d)
npm install --prefix "$t" --ignore-scripts gltf-validator@2.0.0-dev.3.10
NODE_PATH="$t/node_modules" node authoring/review-r2/validate.cjs
CHROME=/usr/bin/chromium python authoring/review-r2/smoke.py "$t/entry"
```
