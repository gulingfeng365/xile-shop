# 银杏路轿车近景修订

运行时仅替换 `site/three-walk/assets/xile-sedan.glb`。基线为 `c10e0da27aa3409e0b88535f81bbe88c248416c6` 中的车辆。车长 4.6675 米，车高 1.4600 米，含后视镜宽 2.1642 米，轴距 2.812 米。此次保留车身尺寸和轮心位置，通过前后唇转角、格栅宽度、轮辐截面和轮拱衬板调整视觉比例。

- 六个投射灯增加分层金属灯杯、内环和发光中心。后灯增加棱格和分段灯带，刹车仍由 `Running Light` 材质控制。
- 轮拱下端沿饰条增加挡板，近景不再从缝隙望见车底背面。轮辐加宽和压平，内圈、轮心与气门嘴随轮毂旋转。轮胎按截面距离重展 UV，拆开周向接缝并绘制胎肩、导水槽和胎侧文字。
- 分开映射侧窗、前风挡和后风挡，玻璃增加渐变、遮阳点阵、淡化的座椅轮廓与后窗加热丝。原车为封闭外壳。玻璃仍使用不透明贴图，无真实内饰或视差。

## 实拍与复核

下列双图左侧为基线车，右侧为修订车。使用 `57f34ff729e7a284669630911252bf968453b7bb` 的 M45 加载器和本地整合场景，两个独立副本仅车辆 GLB 不同。Chromium 141.0.7390.0，SwiftShader，固定 1080×720，原生全屏后读取 `/explore` 的 Three.js 画布。仅在 Playwright 响应中临时增加相机拍摄入口，比较图只做并排与 JPEG 压缩。

| 检查 | 双图 |
| --- | --- |
| 车身和姿态 | [前侧](review/front.jpg) · [后侧](review/rear.jpg) |
| 轮胎和轮拱 | [正侧](review/rim.jpg) · [胎肩](review/tread.jpg) |
| 玻璃 | [侧窗](review/glass.jpg) · [风挡](review/hood.jpg) |
| 灯组、格栅和下唇 | [前灯](review/lamp.jpg) · [尾灯](review/tail.jpg) |

第一轮发现轮辐分组错误导致一处黑斑，已修正分组并对全部法线增加单位长度断言。第二轮发现下唇端部突出，第三轮按原六边截面收尖。最终八个视角复查未见新增明显穿插。原车部分面板仍有棱角和高光断面。

- `verify.py` 核对 39 个节点、17 个网格、12 个材质名称、所有节点变换、包围盒、轮胎截面及两张内嵌 PNG。原车与修订车分别为 1,752,776 和 2,079,840 字节，计入车轮实例的三角面数分别为 115,452 和 126,784。Blender 4.3.2 已重新打开打包工程，四个轴对象各带六个子对象。
- [桌面](review/desktop-chase.jpg)与[触控模拟](review/touch-chase.jpg)均在独立浏览器上下文中用临时街区坐标从车旁进入。车辆控制测试未注入相机。检查全屏前无 GLB 请求、全屏后车辆加载、上车、跟车/车头视角、键盘或摇杆前进、制动、下车、退出全屏。移动端为 390×760 的 Chromium 触控模拟。
- [桌面数据](review/desktop-axles.json)和[触控数据](review/touch-axles.json)使用同页另载的真实 GLTFLoader 模型与 `bindSedan`。对滚转一周及转向角随正弦变化的 257 组姿态，逐轮遍历每个胎面顶点的世界坐标。路面 Y 为 0.017 米，静止间隙 1.000 毫米，采样范围 1.000 至 1.4144 毫米。与基线桌面测量一致，无采样点陷入路面。确认前轮转向、后轮不转向、轮胎滚动、红色卡钳不随轮滚转，刹车发光强度在 1 和 4.5 间切换。
- 未验证实体手机、低内存设备、夜间灯光、长途行驶或所有转角下的整车网格相交。未接生产接口或玩家存档，未修改操作、碰撞和导航代码。

## 来源与许可

沿用仓库基线车辆、车牌、涂装及既有模型设计，原资产说明见 [第一轮说明](../detail/README.md)。仓库没有提供这辆车单独的上游再分发许可，本次不替原权利人作额外授权。新增曲面、几何细节、字形及两张贴图均由本目录脚本生成，无外部字体、商业游戏模型或贴图。`sedan.blend` 是本次实际输出 GLB 导入后打包的可编辑工程，适合查看材质、修改网格与枢轴。自动构建以原 GLB 和 `build.py` 为准。

## 重建、验证和回退

使用 Python 3、NumPy 2.3.5、Pillow 13.0.0、Playwright 和 Blender 4.3.2。命令在仓库根目录运行。脚本校验基线文件哈希，可避免重复应用修改。

```sh
src=authoring/sedan-r2
model=site/three-walk/assets/xile-sedan.glb
base=c10e0da27aa3409e0b88535f81bbe88c248416c6
work=$(mktemp -d)
git show "$base:$model" > "$work/base.glb"
python "$src/build.py" "$work/base.glb" "$work/next.glb"
python "$src/verify.py" "$work/base.glb" "$work/next.glb"
cmp "$work/next.glb" "$model"
blender -b --factory-startup --python-exit-code 1 -P "$src/editable.py" -- "$work/next.glb" "$work/sedan.blend"
```

同机位复测使用本地副本，环境变量 `CHROME` 可指定 Chromium 路径。`review.py` 在回环地址临时提供静态站点。脚本中的 `CAMERAS` 列出相机位置、目标点和垂直视角。回退时只需恢复上述基线的车辆 GLB。

```sh
cp -R site "$work/site"
cp "$work/base.glb" "$work/$model"
python "$src/review.py" "$work/old" --site "$work/site"
cp "$work/next.glb" "$work/$model"
python "$src/review.py" "$work/new" --site "$work/site"
python "$src/review.py" "$work/check" --site "$work/site" --drive
python "$src/review.py" "$work/check" --site "$work/site" --drive --mobile
```
