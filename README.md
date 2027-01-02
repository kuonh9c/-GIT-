# kani · 个人主页 · 雪山版（雪夜灯塔）

双击 `index.html` 即可离线打开。编辑 `src` 下的文件后，在项目根目录运行 `node src/build.mjs`，成品会重新生成。

## 本次视觉调整

- 横屏把主峰、灯光和反射移至画面右侧，竖屏将文案置于山脚下方。`page.html` 中的 `updateFraming()` 同时控制场景着色器的 `uFraming` 和星空的灯芯保护区。窄屏山体投影以 0.98 为最小宽高比。
- `src/land.webp` 与 `src/port.webp` 是本项目渲染的两张静帧，构建时内联。载入时先展示静帧，缺少 WebGL2 时隐藏场景控件并保留页面内容。系统要求减少动态效果时默认暂停，可手动播放。
- 右下角可暂停或进入纯景模式，按 Esc 退出。P 开合参数面板，R 复位视角。点击作品插画可放大，用左右方向键切换，Esc 关闭。
- 六件作品和示例邮箱沿用原项目。发布前请在 `src/page.html` 里核实作品、个人介绍、邮箱及 mailto 地址，并重新构建。

## 文件

- `index.html` —— 成品（单文件自包含，直接双击打开）
- `src/page.html` —— 页面模板源码（HTML + CSS + 交互脚本 + 着色器占位符）
- `src/build.mjs` —— 构建脚本：把 5 份 GLSL、两张 WebP 静帧、`mountain.png` 与 `starfield.js` 内联进模板，输出到上一级的 `index.html`
- `src/{vert.glsl, scene.frag, bokeh.frag, refine.frag, composite.frag}` —— 首屏「雪夜灯塔」四通道渲染管线
- `src/starfield.js` —— 首屏上半区叠加层「深空星云 · 倒悬逆世界山体 · 星座连线」（独立原生 WebGL2，带 Canvas 2D 降级；由 build.mjs 注入 `@@STARFIELD_JS@@`）
- `src/mountain.png` —— 远景雪山素材（1280×300 RGBA，从确认草图裁出的山体 + 远坡 + 乳白丝带区，A 通道是逐列检测到的真实山脊蒙版）
- `构图草图-夜雪山灯塔.png` —— 确认过的构图草图（对照基准）
- `preview.png` —— 桌面首屏预览（1440×900，t=0，含 v5.5：叠层侵蚀造山 + 主峰雪山侵蚀浮雕）

- `preview-mobile.png` —— 竖屏预览（393×852）

## 原始场景技术记录（v4.1）

以下是原版取景和着色器的开发记录，其中中心坐标、星空层高度、截图尺寸和颜色值为历史数据。当前版本的取景、界面和交互请以上方说明与源码为准。

### 画面构成（实时雪原 + 远景贴图）

1. **夜空**：单一藏蓝色系渐变，地平线略亮、天顶最深，没有光团。
2. **雪山**：实时渲染时采样 `mountain.png`（SRGB8_ALPHA8，覆盖山体带 2047×480 的草图区域），用 `slopeToBg()` 按**视口宽高比等比映射**——参考视口（1424×805）下与草图背景 2047×1152 逐像素 1:1 对位，横向不压缩；任何宽高比下贴图都铺满全宽，两侧的远脊、暗坡与雪坡和主峰同源、同一柔度。再用 `inverseSnowDisplay()` 反推回 HDR，使最终合成后的亮度和草图一致（山脚不再额外压暗，贴图自带的雾感保留）；山脊边缘用贴图 alpha 羽化。**贴图范围之外必须把蒙版收成 0**（`mEdge`）：不能只靠 clamp 采样——否则贴图边缘那一行像素会被无限拉长铺满整个下方画面，在竖屏 / 抬头时形成一条条「竖向光幕」（曾误以为光晕错误）；窄屏（竖屏）时整张贴图都会入画，下缘与左右各留一段长渐隐（`narrow→0 时 yBot=0.74`），山脚慢慢融进云海而不是一条硬切口；宽屏时下缘本来就被近景雪丘挡住，只留很窄的收边。贴图未就绪时退回程序化山体（`mountainElev`）与程序化余脉（`farRidgeElev`）。**v5.5：贴图山体之上再叠一层程序化侵蚀浮雕 snowErodedShade（岩脊 / 沟壑 / 缓坡积雪），见上节。**
3. **山顶灯塔（站在山脊之后）**：2D 距离场画出的古典灯塔——下粗上细略内收的塔身、牛腿挑檐、薄而宽的观景台、护栏、灯室、外挑檐口的钟形帽、细杆尖顶与小圆球——整座塔取并集后**作为一个失焦的纯黑剪影**：边缘柔化宽度 `soft = 0.0009 + uAperture * 0.050`，随「散景光圈」滑块变化。绘制顺序是**先画塔、后画主峰剪影**：塔基埋进山脊线以下（`TOWER_BOT = -0.026`，整体上提 `TOWER_LIFT = 0.012`），山脊 alpha 覆盖上来把塔身下段遮住，只露出山脊线以上的短塔身、观景台与灯室——「山脊在前、灯塔在后」的纵深关系，不再是浮在山峰前面的贴纸。
4. **失焦灯球**：灯芯是饱和白色光球（椭圆感）+ 贴身强光晕 + 向外渐散柔光 + 一圈被雾散射开的大柔光；光束扫过镜头的一瞬（`face→1`）灯芯周围再轻轻晕开一圈镜头辉光（`0.030·e^(-11·dl) + 0.010·e^(-4.2·dl)`）。
5. **旋转白色探照灯**：两束绕竖轴旋转的纯白光锥（16 秒一圈），按针孔投影成屏幕上的直线段解析求值，近灯端更亮、越远越宽越淡（光锥世界半径 `1.7 + s·0.036`，扩散角收窄，远端不再糊成宽光幕）；先画在天空上、再被主峰剪影遮住——像绕到山后。**光束正对镜头时**（`heading = dot(axis, toCam) → 1`）投影会退化成一根通天光柱（看着像渲染错误），因此光束本体随对准程度淡出（`headFade = 1 - 0.88·smoothstep(0.68, 0.99, heading)`），能量改由灯芯辉光承接——像探照灯扫过镜头的一瞬。
6. **雪原**：把「落日金沙」的沙丘高度场移植成 `snowDuneHeight`（warp / sCurve 脊线 / swells / 蜿蜒 / 缓升），相机同样做金沙式的微幅滑行；84 步步进 + 8 步软阴影（`snowSoftShadow`）读出雪丘起伏。
7. **明暗分布**：深蓝暗部 + 冷白受光，`farDim` 随距离压暗中景；近景 8m 内另有雪面反光、颗粒噪声（`nearGrain`）与细雪粒（`speck`），呈现近处看得清颗粒、远处慢慢变暗的层次。
8. **光河与雪晶**：迎光反射走廊里雪晶最密——双层 Voronoi 雪粒微法线 + 天空/灯塔两组高斯波瓣；近景整片雪面铺开细碎霜晶，中远段的乳白丝带与暗坡由 `mountain.png` 下半部接管（9~24 m 交叉淡化）。散射后的散景、Bloom、色散、ACES 沿用原管线。
9. **左右两侧虚焦**：`frostGlint()` 给两侧雪坡铺一层不挑法线朝向的随机碎闪（越近越密、微微闪烁），再配合近摄 CoC 的侧向加权 `sideBoost = 1 + 0.70 * smoothstep(0.30, 1.20, |ndc.x|)`（只放大近景负 CoC），两侧的霜点经散景通道化成一颗颗失焦的圆形光斑，和雪河一样有近摄景深。
10. **体积云雾（参考「山体被翻涌云团包裹」的实拍雾景）**：雾是画在山体**前面**的一层介质，和山体共用斜率坐标 `(tx, ty)`，三组云团再用 `gMtnCover`（本次像素的山体覆盖率）挂到山体上，山脊以上的开阔夜空自然散成薄纱——全宽同一套雾系。云团噪声 `fogBillow()` 是两级域扭曲的 4 倍频 fbm（大团翻涌 + 中频起伏 + 碎絮边），整体被风推着向画面右侧流动（`wind / windHi` 位移单调增、带阵风起伏，云丝顺风拉长）：
    - **L1 山脚雾海**：自雪面尽头升起的浓雾，顶缘被大团云噪推挤成蓬松起伏（`seaTop` 基准抬到 0.062，雾海顶缘刚好托住山脚、吞没贴图下缘，竖屏也不露接缝），雾体有浓淡团块与受光亮边（`seaRim`），雾色从雾腹蓝灰（显示 ≈ 34,48,76）到雾顶受光（≈ 82,102,140）；
    - **L2 山腰翻涌云团**：横向拉长的大团云挂在半山腰（垂直窗中心 ty≈0.108），向右翻滚爬升，云隙间露出山体；
    - **L3 高处雾丝**：贴着山肩与塔基飘过的薄云，更碎更快，只贴着山体（山脊以上权重降到 2%）。
    灯塔正下方的雾被灯光/雪光映亮（`glow = exp(-azF²·2.4)`）；贴镜头的近景雪面（`hitDist < 36m` 渐出）不罩雾。雾层与山体一样走散景通道的远景 CoC，天然带出镜头柔化。
    另保留：**贴地雾幔**（`mistSheet` 两层顺风漂移的水平雾）、**底层风雾**（`lowWindMist` 两层贴着雪面横扫的低雾丝）、**风吹雪**（贴雪面掠过的雪烟）与远景大气透视（`fogBank` 成片起伏）。
11. **远景虚化与色阶**：远景物（山体、云雾）的正 CoC 再乘 `farBoost = 1 + 1.10 * smoothstep(16, 60, hitDist)`，和贴图山体柔度看齐；`composite.frag` 末尾加 1 LSB 三角抖动，打散暗部雾面与夜空的 8bit 色阶带。
12. **冷色主题（适配雪夜蓝调）**：全站配色从「落日金沙」的暖棕底 + 琥珀强调统一改为雪夜藏蓝底 + 冰蓝强调——`--bg #050e16`、`--ink #deeafd`、`--amber #64a4fa`（强调/按钮/滑块）、卡片与面板为半透明navy、首屏标题冰白配深蓝文字阴影，favicon 也换成冰白灯芯 + 蓝晕；作品配图里「落日金沙」「Liminal Blur」两张原画（CSS 插画与内联 SVG）**保持原色不动**，其余占位配图随主题转为冷蓝。

### v5.5 主峰雪山：侵蚀浮雕（主场景）

按「雪山部分也需要修改一下」把叠层 v5.4 的「侵蚀造山」思路用到主场景主峰雪山（`scene.frag`），贴图 `mountain.png` / 轮廓 / 灯塔 / 云雾 / 构图全部不动：

- **位置**：`renderNightSky()` 贴图山体分支里 `mCol = inverseSnowDisplay(texM.rgb)` 之后调用 `snowErodedShade(mCol, tx, ty, mElev)`。
- **新 GLSL 函数**：`noiseD5(x)` 五次插值值噪声 + 解析导数（`u = f³(f(6f−15)+10)`、`du = 30f²(f−1)²`，复用 `hash1/hashCell(i, 91u)`）→ `vec3(val, ∂x, ∂y)`；`fbmErode(p, oct, erosion)` 每 octave 旋转 17.5°（`mat2(0.9537, 0.3007, −0.3007, 0.9537)`）再 ×2.03 + (3.1, 1.7)，`slope += n.yz`、`damp = 1/(1 + 1.15·|slope|²)`、高阶幅度 × `mix(1, damp, erosion)`、按幅度和归一化 → 返回 `vec3(val, grad)`（grad 为简化导数，不含 damp 的导数项，视觉等价）。
- **顺坡放射坐标**：`F = normalize(vec2(tx, ty − 0.266))`（从峰顶 (0, 0.266) 向外的顺坡方向）、`U = (−F.y, F.x)`（等高线方向）；`u = dot(P, U)·30`、`v = dot(P, F)·7.5`（横向细密、纵向拉长 → 沿坡放射的岩脊 / 冲沟）；`u` 加低频 fbm 弯曲（`(fbmErode(u·0.22, v·0.30) − 0.36) · 9`）；3 oct、erosion 0.9。
- **着色**：局部梯度 `gl = ev.yz · (30, 7.5) · 0.95` → 转回斜率空间梯度 `g = U·gl.x + F·gl.y` → 法线 `normalize(vec3(−g.x, −g.y, 1))`，光向 `normalize(vec3(−0.42, 0.58, 0.70))`（左上偏前）；`steep = |g|` → 缓坡积雪 `snow = 1 − smoothstep(0.30, 1.05, steep)`、陡坡暗岩；`shade = mix(0.66, 1.38, smoothstep(0.18, 0.82, lit))` 乘到 `mCol`，再叠冷白积雪高光 `+(0.024, 0.034, 0.056)·snow·smoothstep(0.40, 0.95, lit)·w`；`w = smoothstep(0.010, 0.055, ty)`（山脚以下、贴图下半的远雪原 / 丝带不叠）× `0.62 + 0.38·patchK`（patchK = 低频 2 oct fbmErode 的成片权重 → 有的坡面侵蚀出沟壑、有的仍是平滑雪被）。
- **调参踩坑**：梯度系数 0.50 太弱几乎看不出；各向同性 `(9, 15)` 会变成云涡纹、纯拉伸 `(26, 9)` 会成均匀的百褶竖条 —— 最终版用「顺坡放射坐标 + 轻微弯曲 + 成片权重」。
- **实测**：1440×900 默认视图山顶新增放射状岩脊 / 沟壑明暗（`_tmp_test/mtn_zoom54.png` v5.4 → `mtn_zoom55d.png` v5.5、`pk54.png` → `pk55d.png`）；手机 393×852 同样可见（`_tmp_test/outSf55_probe4/mob_clean.png`）；FPS 142.9（RTX 4070 SUPER）；0 pageErrors。

## 首屏上半区叠层：冷蓝紫星云 · 细密星海 · 三排错落倒悬「逆世界」垂脊剪影 · 贴体等高线 · 折线星座星链（v5.5 三层纵深 · 顶天收带 · 视角共视 · 侵蚀造山）

> 融合方式：`starfield.js` 把整幅叠层渲染到隐藏画布 `<canvas id="starOverlay">`（CSS `visibility: hidden; pointer-events: none`，`z-index: 2`，只用于尺寸测量与 Canvas2D 降级兜底），`page.html` 每帧 Pass 1 把它上传成纹理 `uStarTex`，`scene.frag` 的 `renderNightSky()` 在**夜空底色之后、灯光/灯塔/主峰（`addBeacons`）之前**采样叠加（编码 `enc = sqrt(col·0.25)`，解码 `enc²·4`）。于是叠层天然「在灯塔光束、远景山峰之后」，顶栏导航 / 场景参数 / 左侧文案按钮是 DOM 前景层，天然在它之上——**任何情况下都不会穿模压过光束或文字/导航**。
>
> 版本沿革：v2 的 11 个浮岛簇 / 直切侧壁被否 → v3 减法过猛（只剩几根线）→ v4 把连续倒悬山脊、贴体等高线、三层景深拉回来 → v4.1「**垂幕浮雕**」单层地形（下缘 = 一维连续噪声链垂尖剪影，内部 = 二维浮雕）→ **v5 纵深与视角收紧**：地形从 1 排垂幕扩成**前 / 中 / 后 3 排错落垂幕**（各用不同噪声种子、相位、频率倍率；前排垂尖最低、等高线最清晰、对比稍强；中排错位 + 中等雾化；后排拉远、压暗、融进深空）；左右视角全部收进 `cameraYawLimit`（默认 ±0.08 rad ≈ ±4.6°）并加阻尼回弹；顶部星座从「闭合几何框」改成藏在星云↔山脊交界带的**折线星链**；新增 `cameraYawLimit / mountainLayers / fogDepth` 三个「场景参数」滑块 → **v5.1「顶天」**：三排垂幕纵向从参考 yr 1.7 抬到 9.5（叠层 v=0 / 网页最顶端 ≈ yr 6.45，留足俯仰/滚转/视差余量），顶部羽化 `featherTop` 默认 0（不羽化）、上缘淡入 `topY` 全部抬到 8.3~9.3（可见范围外）、等高线去掉 y>0.45 的「上端截止」→ **倒悬山脊与等高线一直铺到网页最顶端（y=0，导航栏背后）**；星链随天空窗口下移到垂尖线正下方 el −0.10~−0.005，仍压在星云 ↔ 山脊垂尖交界带 → **v5.2（本版）「收带 + 提亮」**：手机验收时用户用红框标出山脉应只占的范围（网页最顶端往下 ~108 css px）并要求星云/星光 +30% —— 三排垂脊整体沿参考 yr 上移 `BAND_Y = 4.0`（网格出顶点 / aRef / aB 都换到上移后的参考系，`aB = d − BAND_Y`，等高线常数项做相位补偿 0.30−0.54·4.0 = −1.86，形状 / 层次不变，只是整条山带收到网页顶端那一条里）：手机 393×852（叠层 366px）垂尖最深 ≈103 css（红区 0~108 内），桌面 1440 宽前排除主峰尖 ≈148 css（约占首屏 16%）；`FS_NEBULA` 输出与 `FS_STAR` 星点亮度各 ×1.30（含星尘微点 / 星链节点星 / 2D 降级），纯天空区实测线性亮度比 1.300 → **v5.3（本版）「视角共视（远景透视）」**：用户反馈「山脉像贴在屏幕上、随视角转动跟着转，应该像在远处、随视角转动只有轻微偏移、整体有几何透视关系」—— 叠层相机不再由鼠标位置（`sx/sy`）驱动，改为**与主场景相机共视**：读 `window.__sunsetSand.state` 的 `yaw / pitch / time`（拖拽环顾 / 松手回弹 / 双击复位 + 呼吸滑行相位），按焦距换算 `tan δ = tan θ·K`（`K = (1.65/fv)·(heroH/cssH)`）→ 主视角的旋转在屏幕上产生的像素位移与主场景完全一致；主相机呼吸滑行（`baseX=sin(t·0.34)·0.65 / glideZ=(cos(t·0.34)−1)·0.52`）同步进叠层相机位置 → 三排垂脊 / 星海按 `1/dist` 出现轻微几何视差；星云 / 星尘微点也改为按相机反投影「锁在天球上」；移除旧的 `uParallax` 屏幕平移与 `parX/parY`，地形网格向上延伸到 wy 26.4（Uint32 索引）、星海向上下扩展 10450 颗 → 抬头 / 低头到 ±0.35 rad 极限也不露边、不出现「山的上边」。 → **v5.4（本版）「侵蚀造山」**：造山思路取自 B 站《热门Shader解析06｜高度场步进》（Hankz__，Inigo Quilez《Elevated》/ Shadertoy MdX3Rr 的「周期值噪声 + 旋转 fBM + 导数侵蚀」）：把垂幕浮雕的噪声换成「五次插值 + 解析导数」的 
oiseD(x,z) → [val,∂x,∂z]，fBM 每 octave 旋转 36.87° 再 ×2.03+平移，并累加各 octave 梯度 slope 做侵蚀衰减 damp = 1/(1+1.15·|slope|²)（高阶幅度 × mix(1,damp,erosion)）→ 陡坡被抹平（崖面光滑）、山脊 / 峰顶保留细节；只替换 hangRelief（4 oct 主脊 + 3 oct 细节，erosion 1.0）并把剪影边缘的细碎锯齿 jag 换成 3 oct 侵蚀噪声，主剪影 
idgeBottom（主峰 / 次级垂尖 / 大尺度）保持 v5.3 原式 → 垂尖位置 / 深度 / 红区分布不变；横向网格 
x 257 → 513 承接高 octave 细节（顶点 513×271 = 139 023）。

- **层级**：`#starOverlay` 仍在 `.hero` 内 `z-index: 2`（高于 `#scene` / `.hero-shade` / `.hero-fade`，低于 `.hero-inner(3)` / `.panel(35)` / `.nav(40)`），`pointer-events: none`；WebGL2 正常路径下它是隐藏的离屏源，可见的混合发生在主场景着色器内部。
- **区域与软羽化（全宽平滑渐变 + 全局径向羽化，无矩形/括号黑框）**：高度 = 「`h1` 底部 + `gap × 首屏高`（`gap 0.05`）」，夹在首屏 30%~62%（1440×900 下 435px ≈ 48vh）。合成 pass 的遮罩只用全宽 `smoothstep` 渐变：`mt = featherTop > 0.0005 ? smoothstep(0, featherTop, v) : 1`（**`featherTop` 默认 0 = 顶部不羽化 → 山脊直接顶到网页最顶端**；>0 时顶部收进深空）、`mb = 1 − smoothstep(1 − fadeHeight, 1, v)`（底部超长雾气过渡，`fadeHeight 0.58`）、`ml/mr = smoothstep(0, max(0.02, featherSide), ·)`（左右 `alpha→0` 延伸到视口外，`featherSide 0.24`），再叠**全局径向羽化** `mRad = 1 − smoothstep(0.50, 0.88, length((uv−0.5)·(1.06,1.0)))`，`m = mt·mb·ml·mr·mix(1, mRad, 0.85)`；再叠文案区 SDF 降权（`textGuard 0.80`，标题区压到 0.30）与灯芯径向 + 光束带降权（`beamGuard 0.84`）。同一组羽化值传给主场景（`uStarFeather` → `gStarMask`，`cocAdj *= 1 − 0.95 · gStarMask · (1 − step(0.5, hit))` 让叠层区域保持合焦锐利）。
- **后层 · 星云与细密星点（无边界，不随相机平移露边）**
  - **星云**（pass ①，半分辨率 FBO，`FS_NEBULA`）：域扭曲 FBM（大团云 + 团块 + 云丝 + 暗尘）+ 极慢漂移，程序噪声本身无边界（不采样任何有界纹理）；色表偏**冷蓝紫 / 钢蓝**（底 `(0.066,0.086,0.300)`、三段团块 `(0.104,0.128,0.470)/(0.152,0.176,0.650)/(0.210,0.232,0.880)`、core `+(0.200,0.290,1.000)·0.40`、teal `(0.090,0.380,0.860)·0.18`、星尘 `+(0.56,0.70,0.96)·0.55`），交给主场景 ACES；亮度增益 `uNebGain = params.nebulaMix`（默认 0.92），叠层整体再乘 `nebulaOpacity`（默认 0.78）。
  - **星海**（pass ②，`gl.POINTS`，`blendFunc(ONE, ONE)`、不写深度）：`MAX_STARS 10000`，目标数 `clamp(round(cssW·cssH/95·starDensity), 2600, 9500)`（1440×900 = 6520 颗，宽屏封顶 9500，手机 2600）；三档 70% / 22% / 8% + 近亮大星 + 星链节点星；星色冷白 / 钢蓝 / 青蓝。
- **中层 · 三排错落连续倒悬「逆世界」垂脊**（pass ②；**先铺星云不写深度 → 三排垂脊按 后→前 用 `SRC_ALPHA / ONE_MINUS_SRC_ALPHA` 混合（不写深度）→ 星点 / 星链为 先画 再由山体 alpha 自然覆盖隐没**）
  - **3 排垂幕共用同一参照网格**：`REF = { x0: −96, x1: 96, nx: 257, yTop: 4.8, ny: 140, dist: 29.5 }`（局部「垂深坐标」`(xr, yr, rel)`，yr ∈ [yMin, 4.8]；`BAND_Y = 4.0` 在出顶点时统一加到 yr 上 → 上移后的参考坐标 yr' ∈ [yMin+4, 8.8]，网页最顶端 ≈ 6.45（+ 俯仰/视差余量 < 8.8 ✓ 照样顶天）；±96 ↔ ±73°，给极限视差留余量；257×140 = 35 980 顶点 < Uint16 上限，仍用 Uint16 索引）+ `eArr = e3(clamp((96−|xr|)/22, 0, 1))` 两端包络。`buildLayer(L)` 按 `k = L.dist / 29.5` 把参考网格等比放大到世界：`x = k·xr`、`y = EYE.y + k·((yr + BAND_Y) − EYE.y)`、`z = (EYE.z − dist) + k·rel`；顶点属性 `aPos(0) / aNrm(1) / aB(2) = d − BAND_Y（上移后参考系里的垂深）/ aE(3) 包络 / aRef(4) 参考坐标（y 已是 yr + BAND_Y）`；`TERRAINS = LAYERS.map(buildLayer)`，`mountainLayers` 决定画几排（渲染反序 后→前）。**v5.2 要点：局部网格只覆盖「可见那一截」—— yMin 仍 ≤ −dMax（垂尖由 `toEdge` 剪影裁出，不是被网格底边切平），上缘 4.8 + BAND_Y = 8.8 仍高于可见顶端。** **v5.3 要点：`REF = { x0: −96, x1: 96, nx: 257, yTop: 11.4, ny: 227 }`（低处 dy = 0.0759 与 v5.2 完全一致 → 默认画面几何不变）+ 上方 `EXT = { yTop: 22.4, ny: 44 }` 非均匀延伸行（步长 0.0759 → 0.43 线性放大，`ys[]` 行坐标数组，法线按 `ys` 差分）；顶点 257×271 = 69 647 → 索引改 `Uint32Array` + `drawElements(…, UNSIGNED_INT, 0)`；网格顶 vW.y = 26.4（仰角 ≈ 0.79 rad > 主 scene 极限 pitch 0.35 + 叠层底 0.025 的 0.766 rad）→ 抬头到顶也看不到网格上界。** **v5.4：
x 257 → 513（dx 0.75 → 0.375 参考单位）承接侵蚀 fBM 的高 octave 细节（法线 / 剪影边缘更锐）→ 顶点 513×271 = 139 023、索引 512×270×6 = 829 440（仍 Uint32Array + UNSIGNED_INT）；dy 不变 → 低处几何与 v5.3 完全一致。**
  - **`LAYERS` 表（前 → 后）**：

    | 层 | dist | seed | fMul | topY | b0 / b1 / b4 | dMin~dMax | haze | toneMul | contGain | alphaGain | 旧 parX / parY（v5.3 已移除） |
    | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
    | 前排 | 29.5 | `[0.0, 0.0]` | 1.00 | 24.3~25.8 | 1.15 / 4.30 / 1.00 | 1.00~5.62 | 0.00 | 1.00 | 1.00 | 1.00 | —（视差改由共视相机 1/dist 产生） |
    | 中排 | 36.5 | `[7.3, 2.9]` | 1.26 | 24.3~25.8 | 0.78 / 3.30 / 0.80 | 0.78~4.06 | 0.42 | 1.45 | 0.82 | 0.94 | — |
    | 后排 | 45.5 | `[13.7, 6.1]` | 1.54 | 24.3~25.8 | 0.60 / 2.35 / 0.62 | 0.60~2.95 | 0.74 | 2.60 | 0.56 | 0.80 | — |

    前排垂深最深（垂尖最低）、等高线 `contGain 1.0` 最亮、`haze 0`；中排垂深少 ~28%、频率 ×1.26、整体上移、`haze 0.42` 中等雾化；后排再上移、频率 ×1.54、`haze 0.74 + toneMul 2.60` 压暗融进深空；每排 `seed` 同时作 `ridgeBottom` / `hangRelief` 的相位偏移 → 三排不平行、不复制。**v5.1：三排 `topY` 统一为 8.3~9.3（可见范围 yr≤7.2 之外）→ `hTop = 0`、`aTop = 1`，上缘不再淡出，三排一起铺到网页最顶端。** **v5.2：`topY` 仍用「上移后」的参考坐标，不加 `BAND_Y`；整条山带随 `BAND_Y = 4.0` 上移 → 最深垂尖收到叠层 ≈0.28（手机 366px 叠层 ≈103 css，桌面 419px 叠层 ≈148 css，后排 0.17~0.18 / 中排 0.22~0.23）。** **v5.3：三排 `topY` 统一为 24.3~25.8（`EXT` 延伸后可见范围之外）→ 上缘 `hTop = 0`、`aTop = 1`；同时 `FS_TERRAIN` 增加 `aCut = 1 − smoothstep(uTop.y+0.15, uTop.y+0.50, vW.y)` 对网格顶兜底，上缘色 `topFade = max(hTop, 1 − aCut)` 直接 `mix(col, nebBg, topFade)` 融进星云本色（不再用偏暗的 `fogCol×0.86`，杜绝「山的上边」露暗带）。**
  - **剪影下缘 `ridgeBottom(x, L)`**（一维连续噪声链，山尖朝下、左右连成片，无浮岛 / 方块 / 直切侧壁）：频率全部乘 `L.fMul`、相位加 `L.seed`；`s1 = smooth(0.41, 0.66, n1)^2.45`（主垂脊，更窄更尖）＋ `0.42·s2·(0.4+0.6·s1)`（次级垂尖）＋ `L.b4·(n4−0.5)`（整体高低）＋ `0.34·jag`（细碎锯齿），`d = clamp(L.b0 + L.b1·(…) , L.dMin, L.dMax)`；三排垂尖在屏幕上的落点互相错开，形成前排最低、中排居中、后排最高的三层钟乳石式纵深剪影。**v5.4：主峰 
1 / 次级 
2 / 大尺度 
4 三项保持 v5.3 原式（bm2）不变 → 垂尖位置 / 深度分布（红区）完全一致；只有细碎锯齿 jag 换成 (fbmE(…, 3 oct, erosion 0.70) − 0.366) × 2.3（对齐旧 jag 的均值 0.501 / std 0.131）→ 剪影边缘带一点侵蚀后的碎岩感。**
  - **体积浮雕 `hangRelief(x, y, bottom, L)`**：**v5.4 侵蚀造山**——两级都换成 bmE（五次插值 + 解析导数值噪声，每 octave 旋转 36.87° 再 ×2.03 + 平移；累加各 octave 梯度 slope，damp = 1/(1 + 1.15·|slope|²)，高阶幅度 × mix(1, damp, erosion)）：主脊 bmE(x·0.085·f+3.1+p0, y·0.21·f+7.7+p1, 4 oct, erosion 1.0)、细节 bmE(x·0.21·f−1.2+p1, y·0.47·f+2.9+p0, 3 oct, erosion 1.0)，按实测 mean/std 做重心平移 / 对比拉伸 (n − 0.411)·1.02、(n − 0.335)·1.07 对齐旧 fbm2 的重心与幅度（主脊 0.472/0.142、细节 0.503/0.163）；再加 L.bulge 朝镜头鼓起（smooth(0, bulge0, bottom + y)）；法线逐顶点求好 → 片元 sideLight = dot(N, normalize(vec3(0.58, 0.72, 0.40))) 掠射光给出浮雕明暗。侵蚀后浮雕梯度更强（mean|∇rel| 0.30 → 0.49，p90 0.53 → 0.91）→ 明暗对比 / 脊线 / 沟壑更明显，等高线随侵蚀后的 terrain 起伏弯折；顶 band 平均亮度实测 35.93 → 35.51（−1%）几乎不变。
  - **`FS_TERRAIN` 关键公式**：`rel = vW.z − uZ0`（`uZ0 = EYE.z − REF.dist = −21.5`）；`wy = vW.y + 0.95·rel`；`hTop = smoothstep(uTop.x, uTop.y, wy)`、`aTop = 1 − hTop`（**上缘随浮雕起伏，杜绝三排叠加出「直尺状」水平直边**；v5.1 起 `uTop = 8.3~9.3`，可见范围内 `hTop = 0`、`aTop = 1`，山脊直接顶到网页最顶端）；上端用 `col = mix(col, fogCol, hTop·0.90)` 淡进雾色（可见范围内为 0）；`aBot = smoothstep(−0.03, 0.14, toEdge)`（`toEdge = vB + vW.y`，距剪影下缘；**v5.2：`vB = d − BAND_Y`、`vW.y` 已含 `BAND_Y` → 剪影仍精确落在 `toEdge = 0`**）；`a = aTop·aBot·smoothstep(0,1,vE)·uAlphaGain`，`a < 0.012 discard`；`bodyK = mix(0.70, 0.09, clamp(rk/1.35,0,1)) · uToneMul`（rk = `ridgeDepth`；中/后排 `toneMul > 1` 即压暗一档，永远不会是死黑块）；`body = nebBg·bodyK·(0.45 + 1.05·smoothstep(−0.15, 0.75, sideLight))`，再 `×= 0.90 + 0.10·smoothstep(−1.2, 1.8, rel)`；`+ vec3(0.020,0.026,0.090)·…·(1 − 0.30·hz)` 紫蓝内雾（`hz` = `uHaze`）+ `vec3(0.070,0.100,0.300)·(1−ndv)^3·0.10` 极弱边光。
  - **底部完全融进雾气**：`fogEdge = (1 − smoothstep(0, 0.62·uFogW·(1+0.6·hz), toEdge))²`（`uFogW = 0.55 + 0.45·clamp(fogDepth, 0, 1.6)`，`fogDepth` 越大垂尖越早隐进雾）；`fogCol = mix(nebBg·0.86, nebBg·0.78, hz)`；`col = mix(mix(body, fogCol, fogEdge), fogCol, hTop·0.90)`；`outColor = vec4(col, a)`——垂尖底部完全化进雾里，看不到悬空底面。
  - **贴体等高线**（只沿倒悬山脊坡面走，绝不横贯全屏）：`c = (vW.y + 0.46·(vB − uBRef) + rel·0.16 + 0.30 + wob) · uContourFreq`（`uContourFreq 1.15`、`uBRef 3.0`，`0.46·vB` 让线随每列垂尖剖面整体下垂，深垂尖里切出 3~6 条、浅谷里 0~2 条；`0.16·rel` 让线随浮雕弯折；**v5.2：常数项做相位补偿 `0.30 − 0.54·BAND_Y` → 常数 `−1.86`**，相对剪影 / 浮雕的线位与 v5.1 一致）；`line = 1 − smoothstep(0, 0.90·fw, |fract(c+0.5)−0.5|)`；门控：`pm` 缺口 `smoothstep(0.10, 0.44, pm)`、`1 − smoothstep(uTop.y − 0.7, uTop.y, vW.y)`（**v5.1：原来 `y>0.45` 的「上端不画」截止已去掉 → 等高线一直画到网页最顶端，只在网格顶边收**）、`smoothstep(0.02, 0.16, toEdge)` 两端随山体隐入雾、`smoothstep(0.22, 0.65, a)`；强度 = `contourOpacity · line · (1−fogEdge) · uContGain`，颜色 `vec3(0.32, 0.42, 0.90)`——前排 `contGain 1.0` 最清晰，中排 0.82，后排 0.56 并在 `hz` 下随雾淡出。
  - **视差（每排不同速率）**：**v5.3 起已移除屏幕平移视差**（旧：`uParallax = (−sx·L.parX, −sy·L.parY)`，前 1.80/0.50 → 中 1.35/0.36 → 后 0.90/0.22 —— 鼠标一移整片跟着平移，观感像贴在屏幕上）。现在视差来自**共视相机的真实位置平移** `ex = gx, ez = CAM.eyeZ − scrollSeen·10 − gz`（主场景呼吸滑行同步）：三排 dist 29.5 / 36.5 / 45.5 与世界坐标 z 不变 → 同一平移下屏幕位移按 `K·Δex / dist` 与 `Δez·x / dist` 自动错开（前排 > 中排 > 后排，星海 1~3px），加上主视角旋转时的透视差异（远端仰角/方位角按 `tan` 非线性 + 越远位移越小的 `1/dist`），得到远景的几何透视关系。
- **前层 · 折线星座星链**（pass ②，`gl.LINES` + 节点星 `kind=1`，`ONE/ONE` 叠加）：`CONSTELLATIONS` 4 组沿链向延伸的**开放折线**（沿 `t` 走 + 法向 `sway` 抖动，允许分叉，**无闭合多边形 / 无对角线几何框**）：`{az,el,ang,len,n,jit,seed,branch,sy}` = `{−0.36,−0.030,0.34,0.140,6,0.14,11,1,1.05}`（左·6 星折链+1 分叉）、`{−0.16,−0.042,−0.50,0.112,5,0.13,23,1,1.02}`、`{0.10,−0.040,0.56,0.118,5,0.13,37,1,1.02}`、`{0.52,−0.052,−0.34,0.146,6,0.14,53,2,1.05}`（右·6 星折链+2 分叉）；`el = clamp(el, −0.100, −0.005)`（≈ 叠层 y 203~250px，**v5.1 随山脊顶天后下压到垂尖线正下方**：上缘节点被深垂尖盖住、其余露在星云窗口里；横向错开左侧文案区，仍卡在**星云 ↔ 山脊交界处**）；共 **23 条边、22 个节点**；节点星 size `1.55 + rnd·0.80`、bright `0.95 + rnd·0.50`；线色 `vec3(0.56, 0.66, 1.00)`、`uLineAlpha = 0.34 · params.lines`（`lines: 0` 整层关掉）；`lineDensity` 0~1 → `activeEdges = round(23·lineDensity)`；星链在山体之后绘制，被前排垂脊 alpha 自然覆盖隐没。
- **星云 / 星光亮度（v5.2，+30%）**：`FS_NEBULA` 末尾 `outColor = vec4(col * 1.30, 1.0)`（星云底 + 星尘微点一起提亮）；`FS_STAR` 星点强度 `(core + 0.32·a)·vB·vTw·(1 − 0.55·vFog) · 1.30`（含星链节点星）；`FS_LINE` 线亮度未改；纯天空区实测叠层画布线性亮度比 v5.1 = **1.300**（`_tmp_test/outSf52/` vs `outSf52e/` 原始画布 enc² 均值比）。
- **合成**（pass ③，`FS_COMPOSITE`）：全宽羽化（顶 / 底 / 左右）+ 全局径向羽化 → 文案 SDF 降权 `1 − textGuard·guard·0.88` → 灯芯 + 光束带降权 `1 − beamGuard·bg·0.88` → `uOpacity`（= `nebulaOpacity`）→ `enc = sqrt(clamp(col·0.25, 0, 1))`。
- **视角收紧 + 阻尼回弹（消除左右断层）**：**v5.3 起叠层相机不再由 `sx/sy` / `sway` 驱动——`computeCamera()` 改为与主场景相机共视（见上「v5.3 视角共视」）；下面这段是 v5 时代的旧描述，保留作历史记录（主场景拖拽 / 回弹逻辑本身未变）**：`computeCamera()` 取 `lim = clamp(params.cameraYawLimit, 0.02, 0.30)`；`sway = sin(t·0.05)·min(0.035, lim·0.22)`；`yaw = clamp(sway + scrollSeen·min(0.03, lim·0.35) + sx·lim·0.52, −lim, lim)`；`pitch = CAM.pitch + sin(t·0.041)·0.008 − sy·min(0.045, lim·0.32)`；`roll = −sx·lim·0.13`；`ex = sx·lim·9.0`。星云 yaw/pitch 偏移乘 0.22/0.30（原本就无边界）；地形 3 排 ±96（±73°）远超视口，极限视差也看不到垂幕侧边；合成端左右羽化 + 径向羽化兜底 → 不再出现遮罩断层。**主场景拖拽**：`pointermove` → `state.yaw = clamp(state.yaw + dx·0.004, −lim, lim)`（不再 wrapAngle 自由旋转）；`endDrag` 若 `|state.yaw| > 0.0004` 则设 `easeTo = { yaw: 0, pitch: state.pitch }`，由 `stepViewEase` 每帧 0.14 阻尼回弹归零；`stepViewEase` 内也 clamp；改 `cameraYawLimit` 滑块立即 `clampYaw()` 夹紧当前视角。
- **WebGL2 不可用时的 2D 降级**：`render2D` 按 `mountainLayers` 叠 1~3 排剪影（每排错开、按 `haze` 与后层云雾混色、等高线乘 `L.contGain·(1−0.5·hz)`）+ 折线星链 + 星点，回退到 DOM 画布 `mix-blend-mode: screen`。**v5.2 同步：星云渐变 / 光斑 RGB 与星点 alpha 乘 `G2 = 1.30`；山带高度 `depth = 0.46·H → 0.36·H`（收带）。**（2D 降级不做视角共视，仍用 `sx/sy` 小幅视差。）
- **v5.3 视角共视（远景透视）——「山脉在远处，随视角转动只轻微偏移」**：
  - **视角来源**：`sceneView()` 读 `window.__sunsetSand.state`（`page.html` 已有：`yaw` 初始 0、`pitch` 初始 −0.02，拖拽 `yaw += dx·0.004`（clamp ±`cameraYawLimit`）、`pitch −= dy·0.003`（clamp ±0.35），松手 `easeTo {yaw:0, pitch}` 每帧 0.14 回弹，双击复位）；没有主脚本时退回默认视角。
  - **旋转换算**：主场景 `scene.frag` 用 `focal = 1.65`、`ndc.y ∈ [−1,1]` 覆盖整屏 `heroH`，`camFwd = normalize(sin(yaw), 0.045 + pitch, cos(yaw))`；叠层用 `fv = 1/tan(VIEW_FOV/2) = 2.605`、`ndc.y ∈ [−1,1]` 覆盖叠层画布 `cssH`。像素位移相等 → `tan δyaw = tan(state.yaw)·K`、`tan δpitch = tan(atan(0.045 + pitch) − atan(0.025))·K`，**`K = (1.65 / fv)·(heroH / cssH)`**（桌面 1414×805：heroH 805 / cssH 419 → K 1.217；手机 393×852：852 / 366 → K 1.474）。`yaw = scrollSeen·min(0.03, lim·0.35) + δyaw`（`scrollSeen` 滚动偏航保留）、`pitch = CAM.pitch + δpitch`、`roll = 0`。
  - **平移视差（几何透视）**：`phase = state.time·0.34`；`gx = sin(phase)·0.65·GLIDE_K`、`gz = (cos(phase)−1)·0.52·GLIDE_K`（`GLIDE_K = 1.0`）；叠层相机 `ex = gx`、`ez = CAM.eyeZ − scrollSeen·10 − gz`（叠层世界 −z 为前，与主场景 +z 相反）。三排垂脊 dist 29.5 / 36.5 / 45.5、星海 160~440 → 同一相机平移下按 `1/dist` 错开：星点仅 1~3 px、前排垂脊最多十几 px → 真正的「远景轻微偏移 + 前中后视差」。
  - **已移除**：`uParallax` uniform 与 `VS_TERRAIN` 里的整块平移、`LAYERS.parX/parY`、`sway` 自转、鼠标 `sx/sy` 驱动的 yaw/pitch/roll/ex（WebGL 路径彻底不用鼠标位置；鼠标事件保留给 2D 降级）。
  - **星云天球锁定**：`FS_NEBULA` 改用 `uYaw / uPitch / uFoc`：由 `vUv` 的 ndc → 世界方向（`r=(cos y,0,sin y)`、`u=(−sin y·sin p, cos p, cos y·sin p)`、`f=(sin y·cos p, sin p, −cos y·cos p)`）→ 切面坐标 `p = 0.5·fv·(tan az, tan elev)`（+0.006 常数与旧 `uPar.y=−0.02` 对齐）→ 默认视角构图与 v5.2 一致，转动时与星海 / 星链 / 垂脊同一台相机；`dustLayer` 的星尘微点从屏幕 uv 改成 `p + (0.5·asp, 0.5)` 一起锁定（原来会钉在屏幕上）。
  - **竖向覆盖（不再出现「山的上边」）**：`REF = { …, yTop: 11.4, ny: 227 }`（低处 dy 与 v5.2 完全一致 0.0759，默认画面几何不变）+ `EXT = { yTop: 22.4, ny: 44 }`：上方 44 行按步长 dy → 0.43 线性放大铺到 22.4（`buildLayer` 改为 `ys[]` 行坐标数组，法线按 `ys[j1]−ys[j0]` 求导），网格顶 `vW.y = 26.4`（仰角 ≈ 0.79 rad > 极限可视角 0.766 rad）；索引改 `Uint32Array` + `drawElements(…, UNSIGNED_INT, 0)`（257×271 = 69 647 顶点 > 65535）；三排 `topY = 24.3~25.8`（可见之外）；`FS_TERRAIN` 新增 `aCut = 1 − smoothstep(uTop.y+0.15, uTop.y+0.50, vW.y)` 兜底（任何 rel 都不硬切），上缘色 `topFade = max(hTop, 1−aCut)` 直接 `mix(col, nebBg, topFade)`（融进星云本色，不再是偏暗的 `fogCol×0.86`）。
  - **星海上下扩展**：核心带 `CORE_STARS = 10000`（22 节点 + 9978 星，随机序列与 v5.2 完全相同，`el −0.46..0.40`）＋扩展带 `EXTRA_STARS = 10450`（`el 0.40..0.86` 与 `−0.90..−0.46`，同密度同分布）；`updateStarCounts()`：核心带取 `targetStarCount()` 颗（≤9500，与 v5.2 一致），扩展带按同一比例 `f = (target−节点)/(CORE−节点)` 取 `round(f·10450)`（桌面 1414×419：核心 6240 + 扩展 6482 → `info().stars ≈ 12744`）→ 默认视角外、抬头 / 低头旋入视野。`renderGL` 两次 `drawArrays(POINTS, 0, coreCount)` + `drawArrays(POINTS, CORE_STARS, extraCount)`。
  - **暂停联动**：`frame()` 每帧取 `viewSignature()`（yaw / pitch / state.time / scrollSeen / cssH）；主场景「暂停」时也会因拖拽改视角 → `dirty || viewMoved` 即重绘（原来暂停时只认 `dirty`，拖拽视角叠层不会动）。
- **v5.4 侵蚀造山（参考《热门Shader解析06｜高度场步进》/ Inigo Quilez《Elevated》）**：
  - **思路来源**：视频拆的是 IQ 的《Elevated》高度场步进地形，其中「程序造山」一段的核心是 ① 周期值噪声（五次平滑插值）② fBM 多尺度旋转叠加 ③ **导数侵蚀**：用每层噪声的解析梯度累加当坡度，坡度越大的地方越高阶的细节幅度越小（`damp = 1/(1+1.15·slope²)`，`sum += amp·n·mix(1, damp, erosion)`）→ 陡坡被「冲刷」成光滑崖面、峰顶和山脊线保持细碎 → 不用模拟水流也能雕出侵蚀山脊。
  - **落到本项目的实现**（`starfield.js` 地形段）：`noiseD(x, z, out)` 五次插值 + 解析导数（`u = f³(f(6f−15)+10)`，`du = 30f²(f−1)²`；`o = [val, ∂x, ∂z]`）；`fbmE(x, z, oct, erosion)`：每 octave 后 `p = ROT·p·2.03 + (3.1, 1.7)`，`ROT = (0.8, −0.6; 0.6, 0.8)`（36.87° 旋转，打破格点轴向对齐），`slope += grad`，`damp = 1/(1 + (sx²+sz²)·1.15)`，`sum += amp·val·(1 − erosion + erosion·damp)`，归一化后返回。**只有 `hangRelief` 换成侵蚀 fBM**（4 oct 主脊 erosion 1.0 + 3 oct 细节 erosion 1.0）+ 剪影 `jag` 3 oct er 0.70；`ridgeBottom` 的 n1 / n2 / n4 保持 v5.3 原式（保持已经确认的垂尖位置 / 深度 / 红区分布）。
  - **分布标定**（旧 fbm2 → 新 fbmE，x∈[−40,40] 实测 mean/std）：relief 主脊 0.472/0.142 → fbmE 0.383/0.139（`(n − 0.411)·1.02`）；relief 细节 0.503/0.163 → 0.338/0.152（`(n − 0.335)·1.07`）；jag 0.501/0.131 → 0.366/0.111（`(n − 0.366)·2.3`）→ 沿用原有阈值与系数，剪影深度 / 亮度量纲不变。
  - **网格加密**：`REF.nx 257 → 513`（dx 0.75 → 0.375）+ 顶点 / 索引 Uint32（513×271 = 139 023 顶点、829 440 索引）——主脊最高 octave 波长 ≈1.4 参考单位，dx 0.375 → 每波 ≈3.7 采样，不混叠；dy 不变。
  - **效果 & 实测**：浮雕梯度 mean|∇rel| 0.300 → 0.490（p90 0.532 → 0.912）、sideLight p10/p90 0.162/0.673 → −0.067/0.743 → 明暗对比、脊线、沟壑和等高线弯折都更明显（`_tmp_test/cmp53_z.png` vs `cmp54b_z.png` 局部放大对比）；顶带平均亮度 35.93 → 35.51（−1%，`_tmp_test/outSf53_check/raw_def.png` vs `outSf54_probe3/desk_raw.png`）；yaw ±0.08 / pitch ±0.35 位移、手机 393×852 位移 113 设备px、真实拖拽回弹与 v5.3 完全相同（`sf_v53_check.mjs`、`sf_v53_measure.mjs`、`sf_v53_mobile_measure.mjs` 对 v5.4 复跑一致）；FPS 144.1（RTX 4070 SUPER）；页面 0 报错。
- **调参 API + 「场景参数」面板联动**：
  - 面板分组「**星云 · 逆世界**」**8 个滑块**（`id` / `data-param` 同名）：**星云不透明度 `nebulaOpacity`**（0~1.20，默认 0.78）、**星云融合度 `nebulaMix`**（0~1.60，默认 0.92）、**山脊起伏 / 剪影 `ridgeDepth`**（0~1.60，默认 0.85）、**等高线亮度 `contourOpacity`**（0~1.60，默认 0.80）、**底部雾化高度 `fadeHeight`**（0.10~0.95，默认 0.58）、**山脊排数 `mountainLayers`**（1~3，step 1，默认 3，显示「N 排」）、**雾气纵深 `fogDepth`**（0~1.60，默认 1.00）、**水平视角上限 `cameraYawLimit`**（0.02~0.20 rad，step 0.01，默认 0.08，显示如「4.6°」）；滑块 → `window.__starfield.setParam` 实时生效；`setParam` 广播 `starfield-change` 让滑块反同步；「重置参数」双侧一起复位。
  - 旧名别名兼容：`mountainStrength → ridgeDepth`、`contours → contourOpacity`、`nebula → nebulaMix`。

```js
window.__starfield.params                 // 当前参数（见下表）
window.__starfield.defaults               // 默认参数
window.__starfield.setParam(k, v)         // 改单个参数，立即生效（越界自动 clamp；未知键返回 false；旧名走别名）
window.__starfield.setParams({ mountainLayers: 2, fogDepth: 1.3, cameraYawLimit: 0.05 })
window.__starfield.reset()                // 恢复默认（并回写 8 个面板滑块）
window.__starfield.ranges                 // 每项 [min, max]
window.__starfield.info()                 // { mode, cssW, cssH, rw, rh, dpr, stars, edges, edgesMax, nodes, time, inView, guard, hdr, drawn, layers }
```

| 参数 | 默认 | 范围 | 面板 | 含义 |
| --- | --- | --- | --- | --- |
| `nebulaOpacity` | 0.78 | 0~1.2 | ✔ 星云不透明度 | 叠层整体不透明度 / 亮度 |
| `nebulaMix` | 0.92 | 0~1.6 | ✔ 星云融合度 | 星云层亮度增益 `uNebGain`（0 → 几乎只剩星点，1.6 → 明显冷蓝紫云团） |
| `ridgeDepth` | 0.85 | 0~1.6 | ✔ 山脊起伏 / 剪影 | 垂脊剪影实度：alpha 系数与压暗 `bodyK mix(0.70, 0.09, rk/1.35)`（0 → 剪影几乎消失，只剩等高线） |
| `contourOpacity` | 0.80 | 0~1.6 | ✔ 等高线亮度 | 贴体等高线强度（0 → 关掉等高线） |
| `fadeHeight` | 0.58 | 0.10~0.95 | ✔ 底部雾化高度 | 下缘过渡高度（占叠层高；同时影响主场景 `gStarMask`） |
| `mountainLayers` | 3 | 1~3 (step 1) | ✔ 山脊排数 | 倒悬山脊排数：1 只留前排 / 2 前+中 / 3 前+中+后（渲染反序 后→前；2D 降级同步） |
| `fogDepth` | 1.00 | 0~1.6 | ✔ 雾气纵深 | 中/后排雾化压暗力度 + 垂尖融雾宽度 `uFogW = 0.55 + 0.45·fogDepth`（0 → 垂尖更实，1.6 → 更早隐入雾） |
| `cameraYawLimit` | 0.08 (4.6°) | 0.02~0.20 rad | ✔ 水平视角上限 | 主场景横向拖拽偏航的水平上限 ±rad（v5.3 起叠层相机与主视角共视，直接跟随该拖拽 yaw；不再有独立的鼠标视差/叠层自转）；松手后阻尼回弹到 0 |
| `height` | 0（自动） | 0~0.7 | | 叠层高度占首屏比例；0 = 自动跟 `h1` 底部（手动档仍夹在 0.30~0.62） |
| `gap` | 0.05 | 0~0.16 | | 自动高度时，比 `h1` 底部再往下多留的首屏比例 |
| `featherTop` | 0（v5.1 起，原 0.21） | 0~0.6 | | 顶部「收进深空」的渐变高度（占叠层高）；**0 = 不羽化 → 山脊直接顶到网页最顶端**（主场景 `uStarFeather` → `gStarMask` 同步：`mt = featherTop > 0.0005 ? smoothstep(...) : 1`） |
| `featherSide` | 0.24 | 0~0.45 | | 左右 `alpha→0` 的渐变宽度（占叠层宽） |
| `starDensity` | 1.00 | 0.3~2.2 | | 星点数量倍率：核心带 `target = clamp(round(cssW·cssH/95·starDensity), 2600, 9500)`；v5.3 起核心带外再按同比例追加扩展带（上下抬头/低头区，桌面默认总数 ≈12744） |
| `lines` | 1.00 | 0~1.5 | | 星座星链总开关/强度（0 = 关掉连线层；线宽透明度基数 `uLineAlpha = 0.34·lines`） |
| `lineDensity` | 1.00 | 0~1 | | 星链保留比例（1.0 → 23/23 条；0.35 → 8 条） |
| `textGuard` | 0.80 | 0~1 | | 左侧文案区降权强度（保证主标题对比度） |
| `beamGuard` | 0.84 | 0~1 | | 灯芯 / 光束路径降权强度（不抢主光） |

> 验收口径（v5，`_tmp_test/sf_v5_check.mjs` 全项 PASS + 1440×900 / 2571×971 超宽 / 393×852 手机三档实机核对）：
> - API：8 个面板默认值（nebulaOpacity 0.78 / nebulaMix 0.92 / ridgeDepth 0.85 / contourOpacity 0.80 / fadeHeight 0.58 / cameraYawLimit 0.08 / mountainLayers 3 / fogDepth 1.00）全部命中；`info().layers === 3`、`layerCount === 3`，星链 **23 边 / 22 节点**；面板共 14 个滑块，3 个新滑块双向联动（setParam → 滑块、滑块 input → params）均通过；
> - 三排纵深：`mountainLayers 1→2→3`（`_tmp_test/outSf5/raw_layers1/2/3.png`、`cmp_layers.png`）逐级增加山脊排数与层次；`fogDepth 0 / 1 / 1.6`（`cmp_fog.png`）垂尖融雾宽度不同；`ridgeDepth 0 / 1.6`、`contourOpacity 1.6` 均有可见响应；
> - 视角收紧：拖拽到最右 `state.yaw` 停在 `+0.08`（约 4.6°），松手后阻尼回弹，6 帧时仍在回弹中，146 帧后回到 0；鼠标极限 `sx = ±1` 截图（`view_right.png / view_left.png`）与拖拽保持 `drag_hold_right.png` 均无左右硬边、无遮罩断层；宽屏 `wide_clean.png` 全宽渐变收边，手机 `mob_full.png` 正常压缩在标题上方；
> - 星链：4 组折线星链位于星云 ↔ 山脊交界带，无闭合几何框；灯芯 / 光束 / 标题在所有层之上；三视口 0 页面报错（`pageErrors` 为空）。
> - **v5.1「顶天」**（`_tmp_test/sf_v5_check.mjs` 全项 PASS（含 `featherTop === 0` 断言）+ `sf_v51_diag.mjs` / `sf_v5_raw.mjs` 产物在 `outSf51/`）：`REF.yTop 9.5 / ny 209`、三排 `topY 8.3~9.3`；`full_t0.png / clean_def.png` 中三排山脊与等高线从 **y=0（网页最顶端）** 一直垂到垂尖（y 139~225），星云窗口落在 y≈220..435；`wide_clean.png`（2545×456）与 `mob_full.png`（490×326）同样顶到最顶端、无断层；星链下压后（`diff_lines.png` 差分：raw_def vs raw_nolines）在 y 207~251 露出 4 组折线（上缘节点被垂尖盖住）；1440×900 粗测 ~127 FPS（RTX 4070 SUPER），无页面报错。
> - **v5.2「收带 + 提亮」**（`sf_v5_check.mjs` 全项 PASS + `sf_v52_probe.mjs` 真手机 393×852@dpr2 产物 `outSf52e/`、桌面/宽屏 `outSf52_check/`）：`BAND_Y = 4.0`；三排山脊与等高线仍顶到网页最顶端 y=0（导航栏背后），手机叠层（366px）三排最深垂尖 ≈100~103 css（`raw_top_zoom.png` 上 100 / 104 / 108 css 参考线全在垂尖下方，红区 0~108 内）、后排 ≈80、前排 ≈91~96；桌面 1440×900 前排除主峰尖 ≈148 css（≈首屏 16%）；宽屏 2545×456 正常；星云 + 星点（含星链节点星）亮度 ×1.30，纯天空区实测比 v5.1 = **1.300**；14 滑块 / 默认值 / 视差回弹 / 星链 23 边 22 节点均未变；三视口 0 页面报错。星座星链位置未动（仍 el −0.03~−0.052，手机 y≈160~220 css，在新山带下方）。
> - **v5.3「视角共视 · 远景透视」**（`sf_v53_check.mjs` / `sf_v53_measure.mjs` / `sf_v53_views.mjs` / `sf_v53_mobile_measure.mjs`；产物 `outSf53_check/`、`outSf53_views3/`、`outSf53e/`，基线 `outSf52_check/`）：①默认视图（1440×900，t=0）与 v5.2 视觉几乎一致（`outSf53_check/def_clean.png` vs `outSf52_check/clean_def.png` 核对，`outSf53e/phone_393x852_full.png` 手机垂尖仍在红区 y≤108 css）；②`state.yaw = ±0.08` 时叠层内容位移实测：桌面 ≈53.2 css px、手机 ≈113 设备 px（= 理论值 `tan(0.08)·K·cssH/2`，即与主场景旋转完全同步、不再是整片跟手平移）；`pitch +0.35 / −0.35` 极限视图（`outSf53_views3/up_035.png / down_012.png`）山幕铺满叠层区无上边界、不露「山的上边」；③暂停态下改 `state.yaw` 不手动 `render()` → 帧循环经 `viewSignature` 检测到变化自动重绘（位移实测 52 px @ yaw 0.06）；④真实鼠标拖拽 120 px → `state.yaw 0→0.08`，松手 1.4 s 回 0；每帧渲染 FPS ≈143（RTX 4070S）；⑤三档 0 页面报错。
> - **v5.4「侵蚀造山」**（sf_v54_probe.mjs、sf_v53_check.mjs、sf_v53_measure.mjs、sf_v53_mobile_measure.mjs、sf_v51_fps.mjs；产物 _tmp_test/outSf54_probe3/、outSf54_check/、outSf54_measure/、outSf54e/）：① 默认视图（1440×900，t=0）垂尖位置 / 剪影与 v5.3 完全一致（idgeBottom n1/n2/n4 未改），顶带平均亮度 35.93 → 35.51（−1%）；② 侵蚀浮雕生效：浮雕梯度 mean|∇rel| 0.300 → 0.490、p90 0.532 → 0.912，cmp53_z.png vs cmp54b_z.png 局部放大可见更多脊线 / 沟壑、等高线随侵蚀地形弯折；③ 视角共视回归：yaw ±0.08 顶带 +58 / 下带 +62、−0.08 −62 / −66，pitch +0.35 vShift 219，手机 393×852 位移 113 设备px（预期 112.7），真实拖拽 yaw 0→0.08 松手回 0；④ info()：stars 12744（桌面）/ 5300（手机）、layers 3、mode webgl2；FPS 144.1（RTX 4070 SUPER，1440×900）；0 pageErrors。
>
>
> 踩坑备忘：
> 1. 内联 `<script>@@STARFIELD_JS@@</script>` 必须放在「雪夜灯塔」那段 800KB+ 主着色器 `<script>` **之前** —— 否则 `window.__starfield` 为 undefined；
> 2. 旧版 `buf()` 助手曾把 index buffer 先上传到 `ARRAY_BUFFER` 再 `bindBuffer(ELEMENT_ARRAY_BUFFER, …)` → 本机 Chrome 里 EAB 绑定实际为 null，三排 `drawElements` 全部 `INVALID_OPERATION (1282)`、地形完全不可见 → 索引 buffer 必须直接 `createBuffer + bufferData` 到 `ELEMENT_ARRAY_BUFFER`（`sf_diag3/8.mjs` 已验证）；
> 3. 三排 aTop 叠加曾出现横贯全宽的「直尺状」暗带顶边 → 改用 `wy = y + 0.95·rel` 起伏 + `col = mix(col, fogCol, hTop·0.90)` 淡进雾色；
> 4. 星链/星点不再用深度缓冲遮挡：按「星云 → 星点+星链 → 三排垂脊 后→前」的 alpha 混合顺序，让山体自然盖住它们 → 不需要 DEPTH24 FBO，也不再有深度精度问题；
> 5. 主场景 `sampleWithChromatic` 的散景会把天空像素都当负 CoC 糊掉 19px —— 叠层「像半透明玻璃」时先查 `gStarMask` 是否生效；`cameraYawLimit` 改小后要立即 `clampYaw()`，否则当前 yaw 会短暂超出新上限；
> 6. v5.1「山脊顶天」三件套缺一不可：①`REF.yTop` 9.5 / ny 209（网格上延） ②三排 `topY` 抬到 8.3~9.3（可见范围外 → aTop=1） ③`FS_TERRAIN` 等高线上端截止由 `−smoothstep(−0.25,0.45,vW.y)` 改为 `1 − smoothstep(uTop.y − 0.7, uTop.y, vW.y)`、`featherTop` 默认 0（`FS_COMPOSITE` / `scene.frag` `gStarMask` / `render2D` 三处都要有 `≤0 → 不羽化` 分支）—— 只抬网格不改等高线截止，顶部会变成没有等高线的「纯天空」；立起来了之后原 el 0.142~0.242 的星链会被垂尖盖没，必须把星链下压到垂尖线下方（el −0.100~−0.005）。
> 7. v5.2 收带不能只给局部 `yr` 统一加偏移：①局部网格下缘若高于某些列的剪影垂尖，`toEdge` 剪影失效，山带会被网格底边裁出一条**横贯的直切平底**（中间版 `outSf52d/raw_top_zoom.png`）；局部网格必须仍从 `yr ≤ −dMax` 起（前/中/后排 yMin −5.75 / −4.25 / −3.10），只给「出顶点那一刻」加 `BAND_Y`，`REF.yTop` 4.8 → 可见参考顶 8.8 > 6.45 仍顶天。②`aB`（垂深）必须换成**上移后参考系** `bArr = d − BAND_Y`，否则 `toEdge = vB + vW.y` 会把剪影整体再下推 BAND_Y；等高线常数项同步 `0.30 − 0.54·BAND_Y`（= −1.86），`uTop` 直接用 `L.topY`（不再加 `BAND_Y`）。`BAND_Y = 4.0` 来自 `ridge_stats.mjs`：手机可见 xr 窗 ±12 内中排 d 4.06 最深 → 103 css，前排 3.3~3.7 → 91~96，后排 2.7~2.95 → 78~84。
> 8. v5.3 视角共视的坑：①叠层必须**每帧**读 `window.__sunsetSand.state`（不能只在自己 `pointermove` 里算）——主场景拖拽、松手回弹、双击复位、呼吸滑行都在改 state，暂停时也在改 yaw/pitch → `frame()` 里要加 `viewSignature` 比对，且 `dirty || viewMoved` 才重绘（否则暂停态拖拽叠层「冻住」）；②主场景相机 z 正方向朝前、叠层世界 −z 朝前，`glideZ` 进叠层要取反（`ez = CAM.eyeZ − gz`），否则呼吸滑行视差方向相反；③旋转换算必须按「屏幕上像素位移相等」：`tan δ = tan θ·(MAIN_FOCAL/fv)·(heroH/cssH)`，直接拿 θ 当叠层相机角会因两个管线 focal / 视口高不同而错位（桌面 K 1.217、手机 K 1.474）；④地形上延到顶后顶点数 69 647 超 Uint16 → 必须 `Uint32Array` + `UNSIGNED_INT`；且网格顶的收边不能再用 `fogCol×0.86`（比星云底色暗，抬头看就是一道暗带），要 `mix(col, nebBg, topFade)` 融进星云本色；⑤星云若仍锁屏幕 uv，转动时星云不动、山和星动 → 穿帮，必须按相机反投影锁天球（`p = 0.5·fv·(tan az, tan elev)`），星尘微点也一样；⑥星点总数变多后，旧脚本里对 `info().stars <= 9500` 的断言不再成立（现在是 核心带 + 扩展带 ≈12744）。
> 9. v5.4 侵蚀造山的坑：① bmE 的导数侵蚀会压低整体数值分布（erosion=1 时 mean 0.47→0.38、p95 0.69→0.63），直接套旧阈值 (0.41~0.66) 会大片「无峰」→ 必须按 mean/std 做重心平移 / 对比拉伸后再沿用原系数；② 不要顺手把 idgeBottom 的主峰 n1 / n2 也换成 erosion=1 的 fbmE —— 一维剖面陡处被抹平 + 原 clamp 会把垂尖变成「平底台地 / 直切侧壁」观感（早期版 outSf54_views/），而且垂尖位置全部移位（与已确认的形状位置不符）；③ 侵蚀 fBM 的高 octave 需要横向采样跟上：nx 257（dx 0.75）时 4 oct 主脊最高频 λ≈1.4 → 只有 1.9 采样/波会混叠，所以 nx 提到 513（3.7 采样/波）；④ 侵蚀后浮雕梯度变大（mean 0.30→0.49），sideLight 均值会略降（0.43→0.35）→ 若觉得山体偏暗，调 ody 的 0.45 基数或 smoothstep(−0.15, 0.75, sideLight) 区间，不要减 rA（会抹掉侵蚀感）。

## 怎么改

```powershell
# 1. 编辑 src/page.html（文案、作品、联系方式、颜色变量都在里面，带中文注释）
#    或编辑 src/scene.frag（雪山轮廓 mountainElev、灯塔/光束 addBeacons、雪面渲染 renderSnowBeacon）
#    或编辑 src/starfield.js（星云/倒悬山体/星海/星座连线/合成）
# 2. 重新构建
node "E:\个人主页制作\雪山版\src\build.mjs"
```

> GLSL 会被模板字符串内联，着色器文件里不要出现反引号或 `${`。
> 调试入口沿用 `window.__sunsetSand`（`info() / openPanel() / closePanel() / state / renderFrame()`），可定帧截图对比参数。

## 交互

- 首屏横向拖拽环顾（水平视角上限 ±`cameraYawLimit`，松手阻尼回弹）、双击复位；**v5.3 起星云叠层（星云 / 星海 / 星链 / 三排垂脊）与主场景相机共视**——拖拽、回弹、双击复位、呼吸滑行时叠层同步转动，三排垂脊 / 星海按距离 `1/dist` 产生远景轻微视差；右上角「场景参数」面板 6 个场景滑块（雪晶锐度 / 闪烁感、雪光强度、对焦距离、散景光圈、Bloom 辉光、曝光）+「星云 · 逆世界」8 个叠层滑块（星云不透明度 / 星云融合度 / 山脊起伏 · 剪影 / 等高线亮度 / 底部雾化高度 / 山脊排数 / 雾气纵深 / 水平视角上限），`P` 开合、`Esc` 关闭；暂停 / 复位视角 / 重置参数按钮。
- 保留滚动视差、跑马灯、工具箱与移动导航。
- 光束转速为常量 `BEAM_PERIOD = 16.0`（秒/圈）与 `BEAM_TILT = 0.105`（仰角），在 `scene.frag` 顶部改。

## 注意

本页为**示例站点**：文案、作品、邮箱（`hello@kani.example`）均为演示内容，正式使用前请替换为你的真实信息。