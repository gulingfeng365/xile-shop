# 银杏路街具

基于 M45 主线 `57f34ff729e7a284669630911252bf968453b7bb`。只增加 [xile-props.glb](../../site/three-walk/assets/xile-props.glb) 和本目录。原场景的长椅、花箱、树干、树冠、灯具、碰撞体和门口触发区都保留。附加模型覆盖原有方盒，沿用原投影。分支没有修改运行代码，单独签出后需用下方复查脚本才能看到新增街具。

| 部件 | 游戏坐标 X、Z（米） | 处理 |
| --- | --- | --- |
| 双面长椅 | (-3.57, 9.80)、(3.53, 13.22) | 木条倒角、卷弯扶手、铸件脚座、铜钉和银杏叶徽记 |
| 陶土花箱 | (-3.74, 4.38)、(3.74, 4.38)、(-3.74, 14.20) | 釉带、竖肋、土层、碎石、花枝与折叶，补齐原植物下方空隙 |
| 树池 | [layout.py](layout.py) 中六处 | 带弧度的放射栅条、内外翻边和固定件，保留树干中心 |

GLB 采用 Three.js 世界坐标 `(X, 高度, -Z)`，单位米。场景与所有节点均为单位变换，无骨骼或动画依赖。单独接入时，在原生全屏后用站点的 GLTFLoader 加载一次，将 `gltf.scene` 直接加入现有场景。勿平移、缩放、镜像或再套一层坐标转换。卸载后原场景仍完整。需回滚本提交时可单独撤销这两个路径的新增文件。

## 实拍与复查

左图为 M45 原版，右图在同一机位加载新 GLB。JPEG 取自实际 /explore 的 WebGL 画布，左右拼接，无替换背景或补画。两次独立运行中路人、车辆和光照可能变化。第一轮发现低叶穿出箱沿，已抬高叶片弧线，同时补上椅侧封板。背面机位改到灯柱侧方后补拍原版。

![西侧长椅](review/west-seat.jpg)

![西侧花箱](review/planter.jpg)

![树池](review/tree-base.jpg)

[长椅背面](review/reverse.jpg) · [东侧长椅](review/east-seat.jpg) · [花箱与灯座](review/east-plant.jpg) · [整树](review/tree.jpg) · [街景](review/street.jpg) · [手机长椅](review/seat-mobile.jpg) · [手机花箱](review/plant-mobile.jpg)

- Chromium 141、SwiftShader、Playwright 1.62。桌面 1080 × 720 和触控模拟 390 × 760 各跑原版与新版。点击进入前无 GLB 请求，确认原生全屏及行人、车、超市加载成功后才在测试页面挂入模型。W 键和触控摇杆均能改变玩家位置，回正按钮可点击，能退出全屏，无页面脚本异常。
- [check.py](check.py) 直接读取 GLB 的三角形。长椅半宽 0.6715 米，半深 0.2505 米。花箱最远顶点距中心 0.2943 米。均在既有移动限制范围内。树池内缘最小半径 0.19059 米，外径 0.62 米。按 daylight.js 的灯座和灯柱各高度最大半径保守计算，新模型最近间距 9.37 毫米，位置在 (3.81, 4.02) 的路灯。
- Khronos glTF Validator 2.0.0-dev.3.10 检查为 0 错误、0 警告。共 45,636 个三角形、7 个不透明材质批次、2 张内嵌 512 × 256 PNG。1,919,556 字节，SHA-256 为 `88d31ea18c0157aca32626d5174b9daad351f0b103c64669e81b620647a22f85`。
- **保留项**。原版 (3.74, 14.20) 的花箱与 (3.81, 14.30) 的路灯已重叠，该处未加新模型。更北面两张椅子不在现有长椅阻挡区，保留原样。未做实体手机、夜景、低端 GPU 或整条街的全时段测试。未接入其他分支的树冠和外墙，效果图保留 M45 方树干。

## 复现

项目根目录运行。生成器用 Python 3.12、NumPy 2.3.5 和 Pillow 13.0.0。几何参数与原始纹理算法在 [build.py](build.py)。[xile-props.blend](xile-props.blend) 为 Blender 4.3.2 从交付 GLB 回读的可编辑网格，按材质分物体、按 11 个位置分顶点组，两张纹理均已打包。重新打开检查通过。重建前请先保留手工修改的副本。

```sh
p=authoring/street-props
asset=site/three-walk/assets/xile-props.glb
python "$p/build.py" /tmp/props-review.glb
cmp "$asset" /tmp/props-review.glb
python "$p/check.py" "$asset"
blender -b --factory-startup --python-exit-code 1 -P "$p/editable.py" -- "$asset" /tmp/props-review.blend
```

[review.py](review.py) 用本机临时静态服务器打开 /explore。Playwright 只在测试浏览器内拦截 renderer.js，为原渲染器提供定机位拍摄和 GLB 挂载入口。使用已安装的 Chromium 或用 CHROME 环境变量指定可执行文件。以下步骤在未集成加载器的 M45 基线运行，避免叠加两份道具。

```sh
python "$p/review.py" /tmp/props-before --base
python "$p/review.py" /tmp/props-before --base --mobile
python "$p/review.py" /tmp/props-after
python "$p/review.py" /tmp/props-after --mobile
```

## 素材与许可

本次街具几何、铜色银杏徽记、木纹与陶土底色均由本目录脚本为喜乐.shop 原创生成，未引入外部模型、图片、字体或 GTA 商业资产。所有新增素材随项目交付，项目可直接使用和修改，不涉及新增第三方素材许可。坐标和尺寸参照仓库已有的 geometry.js、walk.js 和 daylight.js。对照图中的旧街景和其他资产沿用各自原有许可，不在本次新增素材范围内。
