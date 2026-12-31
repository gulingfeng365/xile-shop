# 银杏路整合实拍与回退

> #11 历史证据。旧版隔离命令已停用。现行游戏运行只允许从喜乐.shop 官网进入，本次整合只做源码和模型静态核对。

本地检出 `work/model-overhaul-integration`，从现有 `/explore` 入口点击进入。与主线 57f34ff 相比，运行时改动仅限十个 GLB 和下列四个脚本。此分支包含资产 PR 的所有改动。仅检出资产分支会看到新版行人、车、超市和握持模型，但不会加载新增的三个街景包或取放动效。

## 实际入口前后对比

左图为主线 57f34ff，右图为整合版。原生全屏后点击界面拍摄，没有注入相机或替换脚本。固定行人初始状态，浏览器拦截 API 并仅给出虚构背包。持物行走由真实键盘和模拟触摸驱动，步行后的截图位置会有少量出入。两版都完成拿放循环。

| 视口 | 街口 | 查看行人 | 罐装饮料 | 双手端碗 |
| --- | --- | --- | --- | --- |
| 桌面 960 × 640 | [街口](review/desktop-street.jpg) | [行人](review/desktop-walker.jpg) | [饮料](review/desktop-soda.jpg) | [汤面](review/desktop-noodles.jpg) |
| 触屏模拟 390 × 760 | [街口](review/touch-street.jpg) | [行人](review/touch-walker.jpg) | [饮料](review/touch-soda.jpg) | [汤面](review/touch-noodles.jpg) |

![桌面行人及超市](review/desktop-walker.jpg)

![触屏端碗](review/touch-noodles.jpg)

## 固定相机核对新增街景

第二组仅对比三个街景包。两边都是新版行人、车和超市。左侧未加载立面、树木及街具，右侧全部加载。通过 Playwright 临时挂载固定相机，从全屏 WebGL 画布取帧。两侧 960 × 640，镜头参数见 [capture.py](../canopy/capture.py)。双图只并排和编码，没有补画。

[主路](review/avenue.jpg) · [街口](review/street.jpg) · [路牌](review/signs.jpg) · [邮局](review/post.jpg) · [街角](review/ginkgo.jpg) · [档案馆侧窗](review/walkway.jpg) · [市民服务处](review/civic.jpg) · [远街树冠](review/green.jpg) · [转角](review/corner.jpg)

![邮局](review/post.jpg)

## 共享代码单独评审

- [renderer.js](../../site/three-walk/renderer.js) 在原有全屏启动成功并取得超市 GLB 后异步加载街景，记录旧树冠的实例范围。使用 `/explore?asset=legacy` 或原超市加载失败时，保持 M45 的旧街景。
- [district-assets.js](../../site/three-walk/district-assets.js) 分别检查三个包的节点、网格和贴图数量。验证通过才添加场景。根据 GLB 的树位只替换对应原树冠，保留老树干内部几何、未转换的树和盆栽。退出时现有场景统一释放已挂载模型，退出后迟到的模型单独释放。
- [hand-poses.js](../../site/three-walk/hand-poses.js) 在原有离屏渲染上增加阴影、碗左侧画幅、已解码图片复用，维持加载失败时的旧图。
- [grip-motion.js](../../site/three-walk/grip-motion.js) 用独立的位移和旋转做整体拿放，不重写走路时的摆动。匹配系统的减少动态效果选项。另见[握持实拍及中断测试](../grip-motion/README.md)。手部没有逐指关节动画。
- 未改路径、门口位置、碰撞、手机、银行、购物车、账号、消费或数据库。回退共享代码时将 `renderer.js`、`hand-poses.js` 恢复为资产 PR 中版本，撤下两个新增模块即可。单独撤出一种街景只需从 packs 表去除对应名称。模型分组回退见资产 PR。

## 已通过和遗留项

- [联合操作](entry/result.json)使用 Chromium 141 和 SwiftShader。两个视口均在全屏前零 GLB 请求，确认全屏后依次检查街景、行人、车、拿出与收回四种商品、持物移动，以及退出全屏返回普通地图。正常路径的脚本和网络错误数均为 0。
- [异常场景](fallback.json)覆盖全屏禁用、旧外观参数、用街具文件冒充树冠文件以及损坏的立面响应。禁用全屏时没有请求模型，另三项均可移动和退出。后两项各保留另外两包与原有备用模型。
- [桌面驾驶](drive/desktop-chase.jpg)和[触屏模拟驾驶](drive/touch-chase.jpg)使用临时街道坐标测试上车、切视角、移动、刹车、下车。另用相同 Three.js 绑定逐轮核对 257 组姿态。[桌面](drive/desktop-axles.json)及[触屏](drive/touch-axles.json)轮胎间隙均为 1.000 至 1.4144 毫米。
- [Blender 交叉检查](overlap.json)将超市按现有引擎偏移后，对 4 组静态网格逐对建立三角面 BVH。首轮立面与新树木有 568 对相交面，调整两处枝叶、树根和市民服务处一侧窗框后，6 对模型的表面相交均为 0。这里只覆盖四组 GLB 之间的表面，不证明整座城不存在穿模。
- [10 个 GLB 的文件校验](models.json)总计 28,916,696 字节，含 4 个按需加载的握持文件。均内嵌贴图，0 错误，3 条生成切线的警告来自行人和超市。素材许可及 Blender 工程按品类放在各自制作目录。没有导入商业游戏模型。
- 未测实体手机、Safari、低内存设备、长期运行和全部昼夜条件。老地图的一棵树、重叠花箱和没有现成阻挡区的长椅维持原状。保留其他街区、远景建筑和店内平面展示。车内仍为贴图。未接生产数据库、合并或部署。

## 复测

用 Python Playwright、Node.js 22、Blender 4.3.2 和带 WebGL 的 Chromium。从仓库根目录运行。下面测试会重写当前工作副本内的复查 JSON。基线测试可在临时 M45 副本上拷入相同的复测脚本，省略 `--district` 参数。

```sh
export CHROME=/usr/bin/chromium
d=authoring/district-integration
t=$(mktemp -d)
python authoring/review-r2/smoke.py "$t/entry" --district
python "$d/fallback.py"
python authoring/canopy/capture.py "$t/views" canopy,facades,props
python authoring/sedan-r2/review.py "$t/car" --site site --drive
python authoring/sedan-r2/review.py "$t/car" --site site --drive --mobile
blender -b --factory-startup --python-exit-code 1 -P "$d/overlap.py"
npm install --prefix "$t" --ignore-scripts gltf-validator@2.0.0-dev.3.10
NODE_PATH="$t/node_modules" node authoring/review-r2/validate.cjs
```
