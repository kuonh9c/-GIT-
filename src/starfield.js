/* ==========================================================================
   星云叠层「逆世界」v5.4（三排纵深 · 顶天收带 · 视角共视 · 侵蚀造山版）· 冷蓝紫星云 + 星海 / 三排错位倒悬垂脊 + 贴体等高线 / 星座星链
   --------------------------------------------------------------------------
   · 叠层画布从 .hero 顶端（= 网页最顶端）起，高度自动跟随主标题 h1 底部略往下，clamp 到 30%~62% 首屏高
   · v5.1「顶天」：三排垂幕纵向上延到参考 yr 9.5（可见顶端 ≈ 6.45），顶部羽化 featherTop 默认 0（不羽化）、
     上缘淡入 topY 抬到 8.3~9.3（可见范围外）→ 倒悬山脉一直顶到网页最顶端；星链下压到垂尖线正下方（el −0.10~−0.005）
   · v5.2「收带」：三排垂脊整体上移 BAND_Y=4.0 参考单位 → 最深垂尖落在叠层 ≈0.28 处
     （手机 393×852、叠层 366px 时 ≈ 103 css px，正好收在手机截图红区 0~108 css 内），
     山脉带只占网页最顶端→红区底部，红区以下整片留给星云 / 星海 / 星链；
     同时星云（含星尘微点，FS_NEBULA）与星点（FS_STAR）亮度整体 ×1.30（+30%）
   · v5.3「视角共视（远景透视）」：叠层相机不再由鼠标位置（sx/sy）驱动，而是与主场景相机共视 ——
     读取 window.__sunsetSand.state 的 yaw / pitch（拖拽环顾 / 松手回弹 / 双击复位）与呼吸滑行相位 time：
       ① 旋转：主场景 focal=1.65 覆盖整屏 heroH，叠层 fv=1/tan(VIEW_FOV/2) 覆盖叠层画布 cssH →
          tan(δ) = tan(θ)·(focal/fv)·(heroH/cssH) → 主视角转 θ，叠层里的星云 / 星海 / 星链 / 三排垂脊
          在同一屏幕上产生与主场景完全一致的像素横移（像远景一样随视角转动而轻微偏移，不再钉在屏幕上）
       ② 平移：主相机呼吸滑行 baseX=sin(t·0.34)·0.65 / glideZ=(cos(t·0.34)−1)·0.52 同步喂给叠层相机位置 →
          三排垂脊按各自距离 1/dist 产生轻微且符合几何的视差（前 > 中 > 后 > 星海）
       ③ 覆盖：地形上缘抬到 wy 26.4（REF.yTop 11.4 + 非均匀延伸 44 行到 22.4 / EXT、Uint32 索引；顶部淡出 topY 24.3~25.8 + aCut 收边）、
          星海向上 / 向下扩展（el −0.90..0.86，与原星海同密度）→ 抬头 / 低头不露边、不出现空星区、看不到「山的上边」
       ④ 星云 / 星尘微点同样按叠层相机反投影「锁在天球上」（FS_NEBULA 用 uYaw/uPitch/uFoc →
          p = 0.5·fv·(tan az, tan elev)；默认视角构图不变），不再用 0.22 / 0.30 的弱跟随
   · v5.4「侵蚀造山」（造山思路参考 Inigo Quilez《Elevated》/ Hankz__《热门Shader解析06｜高度场步进》）：
     ① 值噪声改「五次平滑插值 + 解析导数」noiseD(x,z) → [val, ∂x, ∂z]；
     ② fBM 每 octave 旋转 36.87° 再 ×2.03+偏移（打破格点轴向对齐）；
     ③ 导数侵蚀：slope 累积各 octave 梯度，damp = 1/(1 + |slope|²·1.15)，高阶幅度 × mix(1, damp, erosion)
        → 陡坡处高频被抹平（崖面光滑）、峰顶 / 脊线保留细节 → 自然侵蚀出来的山脊与沟壑；
        只替换「垂幕浮雕 hangRelief」（4 oct 主脊 + 3 oct 细节，erosion 1.0；按实测 mean/std 做重心平移 / 对比拉伸对齐旧幅度）；
        剪影下缘 ridgeBottom 的主峰 / 次级垂尖 / 大尺度分量保持 v5.3 原式（垂尖位置 / 红区深度完全不变），仅边缘细碎锯齿 jag 换 3 oct 侵蚀
     ④ 横向网格 nx 257 → 513（dx 0.75 → 0.375）承接高 octave 细节；顶点 513×271 = 139 023（Uint32 索引）
   · v5.2 保留：三排垂脊 BAND_Y=4.0 收带；星云 / 星点亮度 ×1.30
   · 融合方式：本脚本把画面渲染到隐藏画布 #starOverlay（线性 HDR 经 sqrt 编码），
     由主场景 Pass 1（scene.frag → renderNightSky）在「夜空底色之后、光束 / 灯塔 / 主峰之前」
     叠加采样 → 天然位于灯塔光束、远景山峰之后，不会穿模压过光束与山峰；
     顶栏导航 / 场景参数 / 左侧文案是 DOM 前景层，永远在本层之上。
   · 三层景深（红框内）：
       后层  冷蓝紫星云底（FS_NEBULA，nebulaMix 控融合度；全屏无边界域扭曲 FBM）+ 细密星点（gl.POINTS）+ 折线星链
       中层  三排错位的连续倒悬垂脊（每排一张横贯全宽的垂幕浮雕，下缘 = 一维连续噪声链、山尖朝下）：
               前排 最近、山尖最低（f 到 0.52）、等高线最清晰、对比稍强
               中排 拉远 1.24×、种子/相位/频率全不同、中等雾化（haze 0.42）
               后排 拉远 1.54×、压暗并融进深空（haze 0.74）
             三排各自按距离（29.5 / 36.5 / 45.5）从主相机呼吸滑行中获得几何视差（前 > 中 > 后）
       前层  4 组星座星链（折线星链 + 少量分叉，不闭环 → 无几何框感），压在星云 ↔ 山脊交界带
   · 渲染顺序（独立 WebGL2 上下文）：
       ① 星云 FBO（半分辨率）→ ② 场景 FBO：星云铺底 → 星点/星链（ONE/ONE 叠加）→ 三排垂脊（后→前，SRC_ALPHA 混合盖住背后的星）
       → ③ 合成到画布：四边线性羽化 + 全局径向羽化 / 文案降权 / 灯芯光束降权 / nebulaOpacity / sqrt 编码
     WebGL2 不可用时降级为 Canvas 2D 简版（同样 3 排剪影）
   · 视角：cameraYawLimit（默认 0.08 rad）限制主场景拖拽偏航（松手阻尼回弹）+ 叠层滚动偏航；
     叠层相机视角 = 主场景 state.yaw / state.pitch 按焦距换算后的共视角度（v5.3）
   · 调参口子：window.__starfield.setParam(key, value) / .params / .reset() / .info()
     面板「星云 · 逆世界」8 项：nebulaOpacity / nebulaMix / ridgeDepth / contourOpacity / fadeHeight /
                                cameraYawLimit / mountainLayers / fogDepth
     （旧名 mountainStrength→ridgeDepth、contours→contourOpacity、nebula→nebulaMix 作为别名兼容）
   ========================================================================== */
(function () {
  'use strict';

  const canvas = document.getElementById('starOverlay');
  const hero = document.getElementById('home') || (canvas && canvas.closest ? canvas.closest('.hero') : null);
  if (!canvas || !hero) return;

  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ==========================================================================
  // 0. 可调参数（面板联动口子）
  // ==========================================================================
  const DEFAULTS = Object.freeze({
    nebulaOpacity: 0.78,   // 叠层整体不透明度 / 亮度 0..1.2（面板「星云不透明度」）
    nebulaMix: 0.92,       // 星云融合度：星云层亮度增益 0..1.6（面板「星云融合度」→ FS_NEBULA uNebGain）
    height: 0,             // 叠层高度：0 = 自动（h1 底部 + gap）；>0 = 占首屏高度的比例
    gap: 0.05,             // 自动模式下，h1 底部往下多留的高度（占首屏高度比例）
    featherTop: 0,         // 顶部羽化高度（0 = 不羽化 → 倒悬山脉直接顶到网页最顶端；>0 时顶部收进深空）
    fadeHeight: 0.58,      // 底部雾气过渡高度（占叠层高度比例；面板「底部雾化高度」）
    featherSide: 0.24,     // 左右 alpha→0 的渐变宽度（占叠层宽度比例；超宽软渐变，无边框感）
    ridgeDepth: 0.85,      // 倒悬山脊起伏 / 剪影强度 0..1.6（面板「山脊起伏」）
    starDensity: 1.00,     // 星点数量倍率 0.3..2.2
    lines: 1.00,           // 星座连线总开关/强度 0..1.5（0 = 关掉连线层）
    lineDensity: 1.00,     // 星座连线保留比例 0..1（1 = 全部 24 条边）
    contourOpacity: 0.80,  // 贴体等高线亮度 0..1.6（面板「等高线亮度」）
    cameraYawLimit: 0.08,  // 左右水平视角上限（弧度，±0.08 ≈ ±4.6°）：鼠标视差 / 滚动偏航 / 主场景拖拽偏航都收在 ±该值内（面板「水平视角上限」）
    mountainLayers: 3,     // 倒悬山脊排数 1..3：1 只留前排 / 2 前+中 / 3 前+中+后（面板「山脊排数」）
    fogDepth: 1.00,        // 雾气纵深 0..1.6：中/后排雾化压暗力度 + 垂尖融雾宽度（面板「雾气纵深」）
    textGuard: 0.80,       // 左侧文案区降权 0..1
    beamGuard: 0.84        // 灯芯 / 光束路径径向降权 0..1
  });
  const PARAM_RANGE = {
    nebulaOpacity: [0, 1.2], nebulaMix: [0, 1.6], height: [0, 0.7], gap: [0, 0.16],
    featherTop: [0, 0.6], fadeHeight: [0.08, 0.95], featherSide: [0, 0.45],
    ridgeDepth: [0, 1.6], starDensity: [0.3, 2.2], lines: [0, 1.5], lineDensity: [0, 1],
    contourOpacity: [0, 1.6], textGuard: [0, 1], beamGuard: [0, 1],
    cameraYawLimit: [0.02, 0.2], mountainLayers: [1, 3], fogDepth: [0, 1.6]
  };
  // 旧参数名（v3 用过）兼容别名 → 映射到 v4 的规范键
  const PARAM_ALIAS = { mountainStrength: 'ridgeDepth', contours: 'contourOpacity', nebula: 'nebulaMix' };
  // 面板「星云 · 逆世界」可见的 8 项（setParam 改了这些就广播 starfield-change，让滑块跟随）
  const PANEL_KEYS = { nebulaOpacity: 1, nebulaMix: 1, ridgeDepth: 1, contourOpacity: 1, fadeHeight: 1, cameraYawLimit: 1, mountainLayers: 1, fogDepth: 1 };
  const params = Object.assign({}, DEFAULTS);

  const heroTitle = hero.querySelector('h1');
  const heroCopy = hero.querySelector('.hero-copy') || heroTitle;

  // 灯芯在首屏里的归一化位置（初始视角，偏移由 snowFraming 同步）
  const LAMP_HERO_UV = [0.5, 0.262];

  // ==========================================================================
  // 1. 公共小工具
  // ==========================================================================
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // 叠层高度（CSS px）：显式 height 优先，否则跟随主标题底部 + gap，再夹到 30%~62% 首屏高
  function boxHeightPx() {
    const heroH = hero.clientHeight || window.innerHeight || 800;
    let h;
    if (params.height > 0) {
      h = params.height * heroH;
    } else {
      const hr = hero.getBoundingClientRect();
      const tr = heroTitle ? heroTitle.getBoundingClientRect() : null;
      const bottom = tr ? (tr.bottom - hr.top) : heroH * 0.46;
      h = Math.min(bottom + params.gap * heroH, heroH * (hero.clientWidth < 740 ? 0.43 : 0.52));
    }
    const lo = Math.min(heroH * 0.30, 150);
    const hi = Math.max(Math.min(heroH, heroH * 0.62), Math.min(heroH, 220));
    return { heroH, h: Math.round(clamp(h, lo, hi)) };
  }

  let cssW = 0, cssH = 0, rw = 0, rh = 0, dpr = 1, heroH = 800, heroW = 1440;
  let time = 0, lastTs = 0, rafId = 0, dirty = true, inView = true, drawn = false;
  let lastViewSig = '';                          // v5.3：上一帧的主场景视角指纹（暂停时检测拖拽 / 回弹引发的视角变化）
  let mx = 0, my = 0, sx = 0, sy = 0;          // 鼠标视差目标 / 平滑值（-1..1）
  let scrollTarget = 0, scrollSeen = 0;         // 首屏滚动进度 0..1（平滑后）
  const textRect = new Float32Array([0, 0, 0.4, 0.6]);
  let guardActive = false;
  let mode = 'none';                            // 'webgl2' | '2d'

  function updateLayout() {
    heroH = hero.clientHeight || window.innerHeight || 800;
    heroW = hero.clientWidth || window.innerWidth || 1440;
    if (!heroCopy) { guardActive = false; return; }
    const cr = canvas.getBoundingClientRect();
    const tr = heroCopy.getBoundingClientRect();
    if (cr.height < 2 || cr.width < 2) { guardActive = false; return; }
    textRect[0] = (tr.left - cr.left) / cr.width;
    textRect[1] = (tr.top - cr.top) / cr.height;
    textRect[2] = (tr.right - cr.left) / cr.width;
    textRect[3] = (tr.bottom - cr.top) / cr.height;
    guardActive = textRect[1] < 1.02 && textRect[2] > 0.02;
  }

  // 星点数量：按叠层面积自适应（v4：细密星海 → 基准 2600~9500，1440 视口约 6520 颗；再乘 starDensity）
  function targetStarCount() {
    return clamp(Math.round(cssW * cssH / 95 * params.starDensity), 2600, 9500);
  }

// ==========================================================================
  // 2. 相机 + 地形：三排错位的连续倒悬垂脊（逆世界 · v4.2「前后纵深」）
  //    · 没有浮岛 / 方块 / 直切侧壁：每一排都是一张横贯全宽的「垂幕浮雕」，下缘 = 一维连续噪声链（山尖朝下）
  //    · 三排各有自己的噪声种子 / 相位 / 频率缩放 / 垂深 / 雾化与压暗：
  //        前排（最近）  山尖最低（f 到 0.52）、等高线最清晰、对比稍强
  //        中排（错位）  拉远 k≈1.24×、相位偏移、中等雾化（haze≈0.42）
  //        后排（最远）  拉远 k≈1.54×、压暗并融合进深空（haze≈0.74）
  //    · 全部在「参考空间」里建模（xr, yr, rel），再按 k = dist/29.5 等比放大到世界：
  //      参考空间与距离无关 → 三排的 f 带（叠层自顶向下占比）可以直接按 yr 排布：
  //        f(yr) = 0.5 + (−0.02 − atan((4.2 + yr) / 29.5)) / 0.7334
  //        前排 yr −5.32..1.70 → f 0.20..0.52；中排 −3.72..2.18 → f 0.18..0.45；后排 −2.68..2.95 → f 0.15..0.41
  //    · 宽度 xr ±96（±73°）远超视口，两端只留包络淡出 → 收紧视角后看不到幕布边界
  // ==========================================================================
  const EYE = { x: 0, y: -4.2, z: 8.0 };
  const CAM = { eyeY: -4.2, eyeZ: 8.0, pitch: -0.02, fov: 42 * Math.PI / 180, advance: 10, rise: 0.8 };
  const VIEW_FOV = CAM.fov;
  // ---- v5.3「视角共视」：主场景相机（page.html → scene.frag）的常量，叠层相机照它换算 ----
  //   scene.frag：ndc = (2·fragCoord − res)/res.y（ndc.y∈[−1,1] 覆盖整屏 heroH），focal = 1.65，
  //   camFwd = normalize(vec3(sin(uCamYaw), 0.045 + uCamPitch, cos(uCamYaw)))；默认姿态 yaw 0 / pitch −0.02（VIEW_DEFAULT）
  //   呼吸滑行：baseX = sin(uTime·0.34)·0.65，glideZ = (cos(uTime·0.34) − 1)·0.52
  const MAIN_FOCAL = 1.65, MAIN_TILT = 0.045, MAIN_PITCH0 = -0.02;
  const MAIN_ELEV0 = Math.atan(MAIN_TILT + MAIN_PITCH0);          // 默认俯仰角（≈ 0.025 rad）
  const GLIDE_W = 0.34, GLIDE_X = 0.65, GLIDE_Z = 0.52, GLIDE_K = 1.0;   // GLIDE_K：主相机滑行 → 叠层相机位移（世界单位 1:1）
  // v5.1「顶天」：垂幕上缘一直抬到叠层 v=0 / 网页最顶端（可见顶端 ≈ 参考 yr 6.45）
  // v5.2「收带」：BAND_Y = 4.0（参考空间竖直上移量）。垂脊形状（ridgeBottom / hangRelief）仍在「垂深局部坐标」里算，
  //   出网格时统一给 yr 加 BAND_Y → 垂尖不再垂到星云 / 灯塔层，而是收在网页最顶端往下 ≈0.28 叠层高
  //   （手机 393×852：叠层 366px → 0.28×366 ≈ 103 css px，正好收在手机截图红区 0~108 css 内；
  //    手机可见窗口实测最深垂尖：中排 d 4.06 → 103 css、前排 d 3.3~3.7 → 91~96 css、后排 2.7~2.95 → 78~84 css；
  //    桌面 1440 宽前排除主峰尖 d 5.62 → ~148 css（仍只占首屏 ~16%）；可见顶端局部 yr≈0.90（+BAND_Y = 4.9），
  //    REF.yTop 4.8 + BAND_Y = 8.8 → 照样顶到网页最顶端）
  //   v5.3「视角共视」：主视角向上抬头（uCamPitch → +0.35）时叠层相机俯仰最多到 +0.40 rad → 叠层画布顶边仰角 ≈ 0.766 rad（43.9°）
  //   → 网格上缘从 4.8 抬到 11.4（+BAND_Y = 15.4；dy 与 v5.2 完全一致 0.0759，所以低处几何不变），
  //     ny 140 → 227；再在 11.4 以上「非均匀加 44 行」（步长 dy→0.43 线性放大，噪声波长 ≈4.7 → 每波 ≥8 采样）铺到 22.4，
  //     网格顶 vW.y = 26.4（仰角 ≈ 0.79 rad，超过最大可视角 0.766）；上缘淡出 topY 抬到 24.3~25.8（可见之外），
  //     FS_TERRAIN 里另用 aCut 保证 vW.y 到网格顶前 alpha 归 0（任何 rel 都不硬切）→ 抬头到极限也看不到「山的上边」
  //   索引改 Uint32（257×271 = 69 647 顶点 > 65535）—— WebGL2 原生支持 UNSIGNED_INT
  //   局部网格下缘仍从各排 yMin（≤ −dMax，保证垂尖被 toEdge 剪影裁出而不是被网格底边切平）
  //   v5.4「侵蚀造山」：nx 257 → 513（dx 0.75 → 0.375 参考单位），接住侵蚀 fBM 的高 octave 细节（法线 / 剪影更锐）；
  //     顶点 513×271 = 139 023、索引 512×270×6 = 829 440（Uint32）
  const BAND_Y = 4.0;
  const REF = { x0: -96, x1: 96, nx: 513, yTop: 11.4, ny: 227, dist: 29.5 };
  const EXT = { yTop: 22.4, ny: 44 };   // v5.3：uniform 段以上的非均匀延伸（44 行 → 22.4）
  const BREF = 3.0;              // 等高线随垂尖剖面弯折的参考深度

  // 三排倒悬垂脊（按「前 → 后」排列；渲染时反序 后 → 前）
  //   f(y) = 0.5 + (−0.02 − atan((4.2 + y)/29.5)) / 0.7334（参考空间 y → 叠层自顶向下的占比；419px 高时 f=0.5 ↔ y≈209px）
  //   topY：上缘淡入区间（参考空间 yr，上移后坐标）——v5.3 抬到 24.3~25.8（可见之外；抬头到极限也只在顶边留极轻的淡出）
  //   toneMul：山体亮度系数（越大对比越低 → 远排淡进深空）；alphaGain：可见度；haze：雾化（融雾宽度 / 雾色）
  const LAYERS = [
    { // 0 前排：最近、山尖最低（f 到 0.55）、等高线最清晰、对比稍强（暗部最深、轮廓最实）
      dist: 29.5, seed: [0.0, 0.0], fMul: 1.00, yMin: -5.75, topY: [24.3, 25.8],
      b0: 1.15, b1: 4.30, b4: 1.00, dMin: 1.00, dMax: 5.62,
      rA: 3.6, rB: 1.1, bulge: 0.85, bulge0: 1.3,
      haze: 0.00, toneMul: 1.00, contGain: 1.00, alphaGain: 1.00
    },
    { // 1 中排：错位半拍（种子 / 相位 / 频率都不同）、拉远 1.24×、中等雾化
      dist: 36.5, seed: [7.3, 2.9], fMul: 1.26, yMin: -4.25, topY: [24.3, 25.8],
      b0: 0.78, b1: 3.30, b4: 0.80, dMin: 0.78, dMax: 4.06,
      rA: 3.1, rB: 0.95, bulge: 0.70, bulge0: 1.1,
      haze: 0.42, toneMul: 1.45, contGain: 0.82, alphaGain: 0.94
    },
    { // 2 后排：拉远 1.54×、压暗并融合进深空（对比最低、可见度最低、垂尖化雾最宽）
      dist: 45.5, seed: [13.7, 6.1], fMul: 1.54, yMin: -3.10, topY: [24.3, 25.8],
      b0: 0.60, b1: 2.35, b4: 0.62, dMin: 0.60, dMax: 2.95,
      rA: 2.6, rB: 0.80, bulge: 0.58, bulge0: 0.95,
      haze: 0.74, toneMul: 2.60, contGain: 0.56, alphaGain: 0.80
    }
  ];

  // ---- 剪影用：旧 fbm2（三次插值值噪声，2 octave）—— v5.3 的形状 / 垂尖位置保持不变（用户已确认「山脉形状位置已经比较合适」）----
  function makeNoise(seed) {
    const perm = new Uint8Array(512), vals = new Float32Array(256);
    const rnd = mulberry32(seed);
    for (let i = 0; i < 256; i++) { perm[i] = i; vals[i] = rnd(); }
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    for (let i = 0; i < 256; i++) perm[256 + i] = perm[i];
    const h2 = (ix, iz) => vals[perm[(perm[ix & 255] + (iz & 255)) & 255]];
    return function (x, z) {
      const ix = Math.floor(x), iz = Math.floor(z);
      let fx = x - ix, fz = z - iz;
      fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
      const a = h2(ix, iz), b = h2(ix + 1, iz), c = h2(ix, iz + 1), d = h2(ix + 1, iz + 1);
      return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
    };
  }
  const noise2 = makeNoise(20261226);
  function fbm2(x, z, oct) {
    let s = 0, a = 0.5, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) { s += a * noise2(x * f + i * 17.3, z * f - i * 9.1); norm += a; a *= 0.5; f *= 2.03; }
    return s / norm;
  }

  // ---- v5.4「侵蚀造山」（造山思路参考 Inigo Quilez《Elevated》/ Hankz__《热门Shader解析06｜高度场步进》）：
  //   只替换「垂幕浮雕 hangRelief」（山体内部的脊 / 沟 / 明暗 / 等高线弯折）；剪影下缘 ridgeBottom 保持 v5.3 原样 →
  //   垂尖位置、疏密、红区深度分布完全不变，只把山体从「圆润的软浮雕」升级成「侵蚀过的岩体」
  //   ① 值噪声改「五次平滑插值 + 解析导数」：noiseD(x, z, out) → out = [val, ∂x, ∂z]（quintic smoothstep，导数连续）
  //   ② fBM 每个 octave 旋转 36.87°（(0.8, −0.6; 0.6, 0.8)）再 ×2.03 + 偏移 → 打破格点轴向对齐，纹理不再「十字花」
  //   ③ 导数侵蚀：slope += 各 octave 的梯度；damp = 1 / (1 + |slope|²·1.15)；高阶幅度 × mix(1, damp, erosion)
  //      → 陡坡处高频被压平（崖面光滑）、山脊 / 峰顶（坡度小）保留细节 → 自然侵蚀出来的山脊与沟壑
  //   ④ 侵蚀 fBM 的分布比旧 fbm2 重心更低、尾部更窄 → 按实测 mean/std 做重心平移 / 对比拉伸（常数见下）
  const ND = new Float64Array(3);
  function makeNoiseD(seed) {
    const perm = new Uint8Array(512), vals = new Float32Array(256);
    const rnd = mulberry32(seed);
    for (let i = 0; i < 256; i++) { perm[i] = i; vals[i] = rnd(); }
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    for (let i = 0; i < 256; i++) perm[256 + i] = perm[i];
    const h2 = (ix, iz) => vals[perm[(perm[ix & 255] + (iz & 255)) & 255]];
    return function (x, z, o) {
      const ix = Math.floor(x), iz = Math.floor(z);
      const fx = x - ix, fz = z - iz;
      const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);   // quintic f(t) = 6t⁵−15t⁴+10t³
      const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
      const dux = 30 * fx * fx * (fx * (fx - 2) + 1);          // f'(t) = 30t²(t−1)²
      const duz = 30 * fz * fz * (fz * (fz - 2) + 1);
      const a = h2(ix, iz), b = h2(ix + 1, iz), c = h2(ix, iz + 1), d = h2(ix + 1, iz + 1);
      const k1 = b - a, k2 = c - a, k4 = a - b - c + d;
      o[0] = a + k1 * ux + k2 * uz + k4 * ux * uz;
      o[1] = dux * (k1 + k4 * uz);
      o[2] = duz * (k2 + k4 * ux);
      return o;
    };
  }
  const noiseD = makeNoiseD(20261226);
  const ROT_C = 0.8, ROT_S = 0.6;   // 每 octave 旋转 36.87°（0.8²+0.6² = 1）
  // 侵蚀 fBM：oct 个 octave（幅度 1, 1/2, 1/4…，旋转 ×2.03 累乘 + 平移），erosion 0..1 控制陡坡高频衰减强度
  function fbmE(x, z, oct, erosion) {
    let px = x, pz = z, amp = 1, sum = 0, sx = 0, sz = 0, norm = 0;
    for (let i = 0; i < oct; i++) {
      noiseD(px, pz, ND);
      sx += ND[1]; sz += ND[2];
      const damp = 1 / (1 + (sx * sx + sz * sz) * 1.15);       // IQ Elevated：octave 局部坐标下的累积梯度平方
      sum += amp * ND[0] * (1 - erosion + erosion * damp);
      norm += amp; amp *= 0.5;
      const nx = ROT_C * px - ROT_S * pz + 3.1, nz = ROT_S * px + ROT_C * pz + 1.7;
      px = nx * 2.03; pz = nz * 2.03;
    }
    return sum / norm;
  }

  // 倒悬山脊剪影下缘 bottom(xr)（参考空间里的垂深，正数）：一维连续噪声链 → 山尖朝下、左右连成片
  //   v5.3 原式保留（主峰 n1 / 次级垂尖 n2 / 大尺度 n4 不变 → 形状、位置、红区深度完全一致）；
  //   v5.4 只把边缘细碎锯齿 jag 换成 3 octave 侵蚀 fBM（−0.366 / ×2.3 对齐旧分布）→ 剪影边缘带一点侵蚀后的碎岩感
  //   每排用不同的 seed（相位）/ fMul（频率缩放）→ 三排的垂尖位置、疏密互不重复
  function ridgeBottom(x, L) {
    const f = L.fMul, p0 = L.seed[0], p1 = L.seed[1];
    const n1 = fbm2(x * 0.086 * f + 2.3 + p0, 0.7 + p1, 2);
    const s1 = Math.pow(smooth(0.41, 0.66, n1), 2.45);          // 取上峰并加幂 → 垂尖更窄、更尖（山尖朝下）
    const n2 = fbm2(x * 0.165 * f - 4.2 + p0 * 1.7, 1.3 + p1 * 0.8, 2);
    const s2 = Math.pow(smooth(0.43, 0.68, n2), 2.70);          // 次级垂尖：挂在主脊之间
    const n4 = fbm2(x * 0.028 * f + 12.0 + p0 * 0.6, 5.1 + p1, 2);
    const jag = (fbmE(x * 0.55 * f + 1.7 + p0 * 2.3, 4.4 + p1 * 1.1, 3, 0.70) - 0.366) * 2.3;
    const d = L.b0 + L.b1 * (s1 + 0.42 * s2 * (0.4 + 0.6 * s1)) + L.b4 * (n4 - 0.5) + 0.34 * jag;
    return clamp(d, L.dMin, L.dMax);
  }
  // 垂幕浮雕（参考空间）：rel(xr, yr) → 垂尖处鼓起 + 侵蚀浮雕（4 oct 主脊 + 3 oct 细节，erosion 1.0）
  //   v5.4：常数 0.411 / 0.335 与系数 1.02 / 1.07 对齐旧 fbm2 的重心与幅度（主脊 0.472/0.142、细节 0.503/0.163）
  function hangRelief(x, y, bottom, L) {
    const f = L.fMul, p0 = L.seed[0], p1 = L.seed[1];
    const n = (fbmE(x * 0.085 * f + 3.1 + p0, y * 0.21 * f + 7.7 + p1, 4, 1.0) - 0.411) * 1.02;
    const n2 = (fbmE(x * 0.21 * f - 1.2 + p1, y * 0.47 * f + 2.9 + p0, 3, 1.0) - 0.335) * 1.07;
    const bulge = smooth(0.0, L.bulge0, bottom + y);
    return n * L.rA + n2 * L.rB + L.bulge * bulge;
  }

  // 生成一排垂幕：属性 aPos(世界) / aNrm / aB(该列 bottom，参考空间) / aE(左右包络) / aRef(xr, yr, rel)
  function buildLayer(L) {
    const { x0, x1, nx, yTop, ny, dist: dRef } = REF;
    const y0 = L.yMin;
    const k = L.dist / dRef;                              // 参考空间 → 世界（拉远 k 倍，投影外观不变）
    const z0 = EYE.z - L.dist;
    // v5.3：y 行 = 均匀段（0..ny−1，yMin..yTop，与 v5.2 完全一致）+ 上方非均匀延伸段（EXT.ny 行，步长 dy→0.43 线性放大铺到 EXT.yTop）
    const nyAll = ny + EXT.ny;
    const ys = new Float64Array(nyAll);
    const dy = (yTop - y0) / (ny - 1);
    for (let j = 0; j < ny; j++) ys[j] = y0 + dy * j;
    const s0 = dy, s1 = 2 * (EXT.yTop - yTop) / EXT.ny - s0;
    let ycur = yTop;
    for (let kk = 1; kk <= EXT.ny; kk++) { ycur += s0 + (s1 - s0) * ((kk - 0.5) / EXT.ny); ys[ny - 1 + kk] = ycur; }
    const N = nx * nyAll;
    const relArr = new Float32Array(N);
    const botArr = new Float32Array(nx);
    const eArr = new Float32Array(N);
    const e3 = (t) => t * t * (3 - 2 * t);
    const dx = (x1 - x0) / (nx - 1);
    for (let i = 0; i < nx; i++) botArr[i] = ridgeBottom(x0 + dx * i, L);
    for (let j = 0; j < nyAll; j++) {
      const yr = ys[j];                                   // 垂深局部坐标（y ∈ [yMin, EXT.yTop]；可见顶端 0.90，v5.3 延伸防抬头露边）
      for (let i = 0; i < nx; i++) {
        const xr = x0 + dx * i, kk = j * nx + i;
        relArr[kk] = hangRelief(xr, yr, botArr[i], L);
        eArr[kk] = e3(clamp((96 - Math.abs(xr)) / 22, 0, 1));   // 左右端包络（±96 参考单位 ≈ ±73°，远超视口）
      }
    }
    const pos = new Float32Array(N * 3);
    const ref = new Float32Array(N * 3);
    const nrm = new Float32Array(N * 3);
    const bArr = new Float32Array(N);
    let p = 0;
    for (let j = 0; j < nyAll; j++) {
      const yr = ys[j];
      for (let i = 0; i < nx; i++) {
        const kk = j * nx + i;
        const xr = x0 + dx * i, rel = relArr[kk];
        const yv = yr + BAND_Y;                           // v5.2：出网格时整排上移 BAND_Y → 垂尖收进网页顶端那一条（红区）
        pos[p] = k * xr; pos[p + 1] = EYE.y + k * (yv - EYE.y); pos[p + 2] = z0 + k * rel;
        ref[p] = xr; ref[p + 1] = yv; ref[p + 2] = rel;
        p += 3;
        // v5.2：aB 也换到「上移后」的参考系（剪影在 vW.y = BAND_Y − d）→ toEdge = aB + vW.y 仍在剪影处为 0
        bArr[kk] = botArr[i] - BAND_Y;
      }
    }
    // 法线（参考空间）：面 z = z0 + rel(x,y) → n ∝ (−∂rel/∂x, −∂rel/∂y, 1)（等比缩放不改变法线方向）
    p = 0;
    for (let j = 0; j < nyAll; j++) {
      const j0 = j > 0 ? j - 1 : j, j1 = j < nyAll - 1 ? j + 1 : j;
      const spanY = Math.max(1e-6, ys[j1] - ys[j0]);
      for (let i = 0; i < nx; i++) {
        const i0 = i > 0 ? i - 1 : i, i1 = i < nx - 1 ? i + 1 : i;
        const rx = (relArr[j * nx + i1] - relArr[j * nx + i0]) / ((i1 - i0) * dx);
        const ry = (relArr[j1 * nx + i] - relArr[j0 * nx + i]) / spanY;
        const l = Math.hypot(rx, ry, 1) || 1;
        nrm[p++] = -rx / l; nrm[p++] = -ry / l; nrm[p++] = 1 / l;
      }
    }
    // v5.4：Uint32 索引（顶点数 513×271 = 139 023）
    const idx = new Uint32Array((nx - 1) * (nyAll - 1) * 6);
    let q = 0;
    for (let j = 0; j < nyAll - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
        idx[q++] = a; idx[q++] = b; idx[q++] = c;
        idx[q++] = b; idx[q++] = d; idx[q++] = c;
      }
    }
    return { pos, nrm, hArr: bArr, eArr, ref, idx };
  }
  const TERRAINS = LAYERS.map(buildLayer);

  // ==========================================================================
  // 3. 星海 + 星座星链（不在深度缓冲里遮挡：先画星 / 线，再由垂脊层用 alpha 混合盖住 → 被山体挡住的自然隐没）
  //    v4.2：4 组折线星链（相邻节点相连 + 少量隔格分叉，不闭环、无大对角线 → 去掉几何框 / 风筝线感），
  //          纵向压在星云 ↔ 山脊交界带（el 0.19~0.29 → f ≈ 0.08~0.22），下缘节点被山脊上缘盖住
  // ==========================================================================
// ==========================================================================
  const CORE_STARS = 10000;      // v5.2 及以前的星海总和（星座节点 22 + 星海 9978，el −0.46..0.40）——保持完全一致
  const EXTRA_STARS = 10450;     // v5.3 扩展带：el 0.40..0.86 与 −0.90..−0.46（同密度、同分布）→ 抬头 / 低头不露空星区
  const MAX_STARS = CORE_STARS + EXTRA_STARS;
  // 星座星链（v4.2）：不再是闭环多边形 + 对角线（会被看成独立几何框 / 风筝线），
  //   改成 4 组「折线星链 + 少量分叉」：节点沿链方向前后错落、法向轻微摆动 → 像真实星座的连线
  //   v5.1：山脊顶到网页最顶端后，天空窗口下移到垂尖线下方 → 星链跟着下压到垂尖线正下方 el −0.10~−0.005（≈ 叠层 y 203~250px，垂尖 y 139~225px），
  //   并横向错开左侧文案区；压在深垂尖后面的上缘节点被山体自然盖住 → 仍卡在「星云 ↔ 山脊交界处」
  const CONSTELLATIONS = [
    { az: -0.36, el: -0.030, ang:  0.34, len: 0.140, n: 6, jit: 0.14, seed: 11, branch: 1, sy: 1.05 },  // 左 · 6 星折链 + 1 分叉
    { az: -0.16, el: -0.042, ang: -0.50, len: 0.112, n: 5, jit: 0.13, seed: 23, branch: 1, sy: 1.02 },  // 左中 · 5 星短链
    { az:  0.10, el: -0.040, ang:  0.56, len: 0.118, n: 5, jit: 0.13, seed: 37, branch: 1, sy: 1.02 },  // 右中 · 5 星短链
    { az:  0.52, el: -0.052, ang: -0.34, len: 0.146, n: 6, jit: 0.14, seed: 53, branch: 2, sy: 1.05 }   // 右 · 6 星折链 + 2 分叉
  ];

  const starPos = new Float32Array(MAX_STARS * 3);
  const starPar = new Float32Array(MAX_STARS * 4);   // size, bright, phase, kind
  const lineVerts = [];                              // 每边 2 顶点：x,y,z, alphaFactor, seed
  let edgesMax = 0;
  let nodeCountActual = 0;

  (function buildSky() {
    const rnd = mulberry32(0x5EED5EA);
    let n = 0;
    const nodes = [];
    const toXYZ = (az, el, dist) => {
      const ce = Math.cos(el);
      return [EYE.x + Math.sin(az) * ce * dist, EYE.y + Math.sin(el) * dist, EYE.z - Math.cos(az) * ce * dist];
    };
    // ---- 星座星链：沿链方向线性推进 + 法向折线摆动 + 节点抖动；不闭环、不做大对角线 → 没有几何框感 ----
    for (let g = 0; g < CONSTELLATIONS.length; g++) {
      const G = CONSTELLATIONS[g];
      const groupIdx = [];
      const xs = 1 / Math.max(0.5, Math.cos(G.az) * Math.cos(G.az));   // 抵消 tan 投影在两侧的横向拉伸
      const ca = Math.cos(G.ang), sa = Math.sin(G.ang);
      for (let k = 0; k < G.n; k++) {
        const t = (k / (G.n - 1) - 0.5) * G.len;
        const sway = (Math.sin(k * 2.15 + g * 1.7) * 0.55 + (rnd() - 0.5) * 1.15) * G.len * 0.085;   // 法向折线摆动
        const az = G.az + (ca * t - sa * sway) * xs;
        let el = G.el + (sa * t + ca * sway) * G.sy + (rnd() - 0.5) * G.jit * 0.03;
        el = clamp(el, -0.100, -0.005);
        const dist = 272 + (rnd() - 0.5) * 34;
        const p = toXYZ(az, el, dist);
        nodes.push(p);
        groupIdx.push(nodes.length - 1);
        starPos[n * 3] = p[0]; starPos[n * 3 + 1] = p[1]; starPos[n * 3 + 2] = p[2];
        starPar[n * 4] = 1.55 + rnd() * 0.80;          // 节点星：比星海里的星大一点，但收小一号（降「节点灯」感）
        starPar[n * 4 + 1] = 0.95 + rnd() * 0.50;      // 也更亮一档 → 能看清星链走向
        starPar[n * 4 + 2] = rnd();                    // phase
        starPar[n * 4 + 3] = 1.0;                      // kind = node
        n++;
      }
      const addEdge = (ia, ib) => {
        const a = nodes[ia], b = nodes[ib];
        const seed = ((ia * 7 + ib * 13) % 97) / 97;
        lineVerts.push(a[0], a[1], a[2], 1.0, seed, b[0], b[1], b[2], 1.0, seed);
      };
      // 链：相邻节点依次相连
      for (let k = 0; k < G.n - 1; k++) addEdge(groupIdx[k], groupIdx[k + 1]);
      // 分叉：从链中间某个节点跨 2 格再连一条（折线支杈，不是闭环）
      for (let b = 0; b < G.branch; b++) {
        const k0 = Math.min(1 + b * 2, G.n - 3);
        addEdge(groupIdx[k0], groupIdx[k0 + 2]);
      }
    }
    nodeCountActual = n;

    // ---- 星海：70% 细碎远星、22% 中星、8% 亮大近星（近亮大、远暗小 → 远近分层）----
    const azMax = 1.06, elLo = -0.46, elHi = 0.40;
    for (; n < CORE_STARS; n++) {
      const az = (rnd() * 2 - 1) * azMax;
      const el = elLo + rnd() * (elHi - elLo);
      const u = rnd();
      let dist, size, bright;
      const k = rnd();
      if (k < 0.70) {                // 细碎远星（暗、小、多）
        dist = 260 + u * 180;
        size = 0.26 + 0.44 * Math.pow(rnd(), 2.2);
        bright = 0.30 + 0.50 * Math.pow(rnd(), 2.2);
      } else if (k < 0.92) {         // 中层星
        dist = 190 + u * 150;
        size = 0.70 + 0.66 * Math.pow(rnd(), 1.8);
        bright = 0.60 + 0.60 * Math.pow(rnd(), 1.6);
      } else {                       // 亮大近星
        dist = 160 + u * 120;
        size = 1.45 + 1.15 * Math.pow(rnd(), 1.4);
        bright = 0.95 + 0.75 * Math.pow(rnd(), 1.2);
      }
      const p = toXYZ(az, el, dist);
      starPos[n * 3] = p[0]; starPos[n * 3 + 1] = p[1]; starPos[n * 3 + 2] = p[2];
      starPar[n * 4] = size; starPar[n * 4 + 1] = bright; starPar[n * 4 + 2] = rnd(); starPar[n * 4 + 3] = 0.0;
    }

    // ---- v5.3 扩展带：同密度、同分布，只把仰角区间向上（0.40..0.86）/ 向下（−0.90..−0.46）延展 ----
    //   默认视角下（可见 el −0.39..0.35）完全在画面外 → 不影响 v5.2 外观；抬头 / 低头时旋入视野
    for (; n < MAX_STARS; n++) {
      const az = (rnd() * 2 - 1) * azMax;
      const el = rnd() < (0.46 / 0.90) ? (0.40 + rnd() * 0.46) : (-0.90 + rnd() * 0.44);
      const u = rnd();
      let dist, size, bright;
      const k = rnd();
      if (k < 0.70) {
        dist = 260 + u * 180;
        size = 0.26 + 0.44 * Math.pow(rnd(), 2.2);
        bright = 0.30 + 0.50 * Math.pow(rnd(), 2.2);
      } else if (k < 0.92) {
        dist = 190 + u * 150;
        size = 0.70 + 0.66 * Math.pow(rnd(), 1.8);
        bright = 0.60 + 0.60 * Math.pow(rnd(), 1.6);
      } else {
        dist = 160 + u * 120;
        size = 1.45 + 1.15 * Math.pow(rnd(), 1.4);
        bright = 0.95 + 0.75 * Math.pow(rnd(), 1.2);
      }
      const p = toXYZ(az, el, dist);
      starPos[n * 3] = p[0]; starPos[n * 3 + 1] = p[1]; starPos[n * 3 + 2] = p[2];
      starPar[n * 4] = size; starPar[n * 4 + 1] = bright; starPar[n * 4 + 2] = rnd(); starPar[n * 4 + 3] = 0.0;
    }

    edgesMax = lineVerts.length / 10;
  })();

  // ==========================================================================
  // 4. 着色器
  // ==========================================================================
  const VS_QUAD = `#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  // ---- ① 星云（线性 HDR）----
  //   v5.3：星云也「锁在天球上」—— 由本像素的屏幕 ndc 按叠层相机（uYaw / uPitch / uFoc）反投影出世界方向，
  //   再取切面坐标 p = 0.5·fv·(tan az, tan elev)（默认视角 yaw=0 / pitch=−0.02 下 = 以前的 p，构图不变）。
  //   这样主视角拖拽 / 回弹时，星云 / 星尘微点与星海 / 星链 / 三排垂脊按同一台相机的几何关系一起转动
  const FS_NEBULA = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uTime, uNebGain, uAspect;
uniform float uYaw, uPitch, uFoc;      // v5.3：叠层相机视角（共视）+ 焦距 fv（= 1/tan(VIEW_FOV/2)）

float hash12(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i), b = hash12(i + vec2(1.0, 0.0)), c = hash12(i + vec2(0.0, 1.0)), d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm3(vec2 p){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++){ s += a * vnoise(p); a *= 0.5; p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(3.1, 1.7); }
  return s / 0.875;
}
float fbm4(vec2 p){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++){ s += a * vnoise(p); a *= 0.5; p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(3.1, 1.7); }
  return s / 0.9375;
}
// 星尘微点：按网格撒细碎星子（让星云里长满星点，而不是孤立几颗大星）
float dustLayer(vec2 p, float density, float seed){
  vec2 g = p * density;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash12(id + seed);
  float on = step(0.885, h);
  vec2 o = (vec2(hash12(id + seed + 1.7), hash12(id + seed + 5.3)) - 0.5) * 0.70;
  float d = length(f - o);
  float br = 0.35 + 1.45 * pow(hash12(id + seed + 9.1), 3.0);
  return on * br * smoothstep(0.34, 0.0, d);
}

void main(){
  float asp = uAspect;
  // v5.3：本像素 ndc → 世界方向（叠层相机 r=(cos y,0,sin y) / u=(−sin y·sin p, cos p, cos y·sin p) / f=(sin y·cos p, sin p, −cos y·cos p)）
  vec2 ndc = vUv * 2.0 - 1.0; ndc.x *= asp;
  float cyw = cos(uYaw), syw = sin(uYaw), cpt = cos(uPitch), spt = sin(uPitch);
  vec3 sdir = vec3(cyw, 0.0, syw) * ndc.x
            + vec3(-syw * spt, cpt, cyw * spt) * ndc.y
            + vec3(syw * cpt, spt, -cyw * cpt) * uFoc;
  // 天球切面坐标 p = 0.5·fv·(tan 方位, tan 仰角)：默认视角下与原 p 一致（+0.006 对齐旧 uPar.y=−0.02 的常数偏移）
  vec2 p = 0.5 * uFoc * vec2(sdir.x / max(0.05, -sdir.z), sdir.y / max(0.05, length(sdir.xz)));
  p.y += 0.006;
  float t = uTime * 0.004;

  // ---- 双层域扭曲 FBM：大团云 + 丝缕 + 中频碎簇（把大团打碎成有筋骨的云）----
  vec2 q = vec2(fbm3(p * 1.55 + vec2(0.0, t * 1.3)), fbm3(p * 1.55 + vec2(5.2, 1.3) - vec2(t, 0.0)));
  vec2 r = vec2(fbm3(p * 2.10 + q * 1.55 + vec2(1.7, 9.2) + t * 0.7), fbm3(p * 2.10 + q * 1.55 + vec2(8.3, 2.8) - t * 0.5));
  float f = fbm4(p * 2.45 + r * 1.85 + vec2(0.0, -t * 0.9));
  float billow = fbm3(p * 3.8 + r * 1.3 + vec2(7.0, 2.0));
  float clump = fbm3(p * 5.6 - r * 0.9 + vec2(2.3, 6.9));
  float band = exp(-pow((p.y - 0.10 - p.x * 0.10) * 1.75, 2.0));   // 横贯画幅中上部的银河亮带
  float cloud = smoothstep(0.30, 0.82, f * 0.60 + billow * 0.46);
  cloud *= 0.55 + 0.45 * smoothstep(0.32, 0.70, clump);
  float wisp = pow(clamp(1.0 - abs(2.0 * fbm3(p * 3.1 + q * 1.15 + vec2(3.3, 6.1)) - 1.0), 0.0, 1.0), 3.0);
  float dust = smoothstep(0.50, 0.80, fbm3(p * 1.9 - r * 1.1 + vec2(11.0, 4.0)));
  float dens = cloud * (0.42 + 0.58 * band);
  dens *= 1.0 - 0.72 * dust * smoothstep(0.18, 0.72, cloud);
  dens = clamp(dens, 0.0, 1.0);

  // ---- 冷蓝紫 / 靛青配色（线性 HDR，交给主场景 ACES 调色）----
  // 亮部「筋骨」：高频碎云纹 → 高光区是拉丝/斑驳的星云，而不是平涂的白团
  float streak = fbm3(p * 6.6 + r * 2.3 + vec2(1.7, 8.1));
  // v4 色表：在 v3 冷靛蓝基础上把底子略微抬亮、往「冷蓝紫」挪半档（R 稍抬、G 略压），仍压住高饱和紫块
  vec3 col = vec3(0.066, 0.086, 0.300);                                       // 冷靛蓝紫底（比 v3 略亮，绝不死黑）
  col += vec3(0.040, 0.052, 0.205) * (0.28 + 0.72 * band);                    // 靛紫薄雾
  col = mix(col, vec3(0.104, 0.128, 0.470), smoothstep(0.02, 0.40, dens) * 0.92);
  col = mix(col, vec3(0.152, 0.176, 0.650), smoothstep(0.18, 0.62, dens) * 0.90);
  col = mix(col, vec3(0.210, 0.232, 0.880), smoothstep(0.40, 0.85, dens) * (0.55 + 0.45 * streak) * 0.86);
  float core = smoothstep(0.64, 0.97, dens + 0.14 * wisp) * (0.50 + 0.62 * streak);
  col += vec3(0.200, 0.290, 1.000) * core * (0.40 + 0.60 * band) * 0.40;      // 冷蓝紫亮核（克制，减少亮紫团）
  col += vec3(0.150, 0.185, 0.760) * wisp * 0.16 * (0.30 + 0.70 * band);
  float tealM = smoothstep(0.56, 0.86, fbm3(p * 1.7 + vec2(21.0, 3.0) + r * 0.7)) * smoothstep(0.25, 0.80, dens);
  col = mix(col, vec3(0.090, 0.380, 0.860), tealM * 0.18);
  // 弥散星云纱：大尺度柔光，避免「深黑底 + 孤立亮团」
  col += vec3(0.028, 0.038, 0.128) * (0.30 + 0.70 * band) * (0.55 + 0.45 * fbm3(p * 1.1 - q * 0.6 + vec2(4.0, 2.0)));
  col *= uNebGain;

  // ---- 星尘微点（细碎、偏冷白）----
  //   v5.3：跟着天球锁定（原来直接取屏幕 uv → 云转了星尘却钉在屏幕上）
  vec2 sp = p + vec2(0.5 * asp, 0.5);
  float ms = dustLayer(sp, 300.0, 0.0) + dustLayer(sp, 165.0, 13.0) * 0.85 + dustLayer(sp, 88.0, 29.0) * 0.55;
  float veil = 0.34 + 0.66 * smoothstep(0.05, 0.60, dens);
  col += vec3(0.56, 0.70, 0.96) * ms * veil * 0.55 * uNebGain;

  // v5.2：星云（含星尘微点）整体亮度 ×1.30（+30%）
  outColor = vec4(col * 1.30, 1.0);
}`;

  // ---- ②a 背景铺底：把半分辨率星云放大到全分辨率场景 FBO ----
  const FS_BG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uNebTex;
void main(){
  outColor = vec4(texture(uNebTex, vUv).rgb, 0.0);
}`;

  // ---- ②c 倒悬垂脊（v4.2「三排垂幕浮雕」：不写深度，SRC_ALPHA 混合 → 盖住身后的星 / 星链，后→前依次叠出纵深）----
  const VS_TERRAIN = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;     // 世界坐标（已按本排距离拉远）
layout(location = 1) in vec3 aNrm;
layout(location = 2) in float aB;      // 该列剪影下缘的垂深 bottom(xr)（参考空间）
layout(location = 3) in float aE;      // 左右端包络
layout(location = 4) in vec3 aRef;     // 参考空间 (xr, yr, rel)
uniform mat4 uVp;
uniform float uZ0;                     // 参考空间里的垂幕基准 z（= EYE.z − 29.5）
out vec3 vW;
out vec3 vN;
out float vB;
out float vE;
void main(){
  // v5.3：不再有整块屏幕平移（uParallax）—— 三排的视差来自「相机位置随主相机呼吸滑行平移」的几何投影（1/dist）
  vec3 P = aPos;
  vW = vec3(aRef.x, aRef.y, uZ0 + aRef.z);
  vN = aNrm;
  vB = aB;
  vE = aE;
  gl_Position = uVp * vec4(P, 1.0);
}`;

  const FS_TERRAIN = `#version 300 es
precision highp float;
in vec3 vW;            // 参考空间坐标 (xr, yr, z0+rel)：三排共用同一套等高线 / 剖面公式
in vec3 vN;
in float vB;
in float vE;
out vec4 outColor;
uniform vec3 uCamPos;                  // 参考空间里的镜头位置
uniform sampler2D uNebTex;
uniform vec2 uRes;
uniform vec2 uTop;                     // 本排上缘淡入区间（参考空间 yr，含 BAND_Y）：v5.3 三排统一 24.3~25.8（可见顶端之外，抬头到极限也只擦到顶边）
uniform float uContourFreq, uContours, uRidge, uZ0, uBRef;
uniform float uHaze;                   // 本排雾化 0..1（0 前排 / 0.42 中排 / 0.74 后排，再乘 fogDepth）
uniform float uToneMul;                // 本排亮度系数（越大对比越低 → 远排淡进深空）
uniform float uContGain;               // 本排等高线权重（前排 1 / 中排 0.80 / 后排 0.56）
uniform float uAlphaGain;              // 本排整体 alpha 权重（前排 1 / 中排 0.94 / 后排 0.82）
uniform float uFogW;                   // 垂尖融雾宽度（乘 fogDepth）

void main(){
  vec3 nebBg = texture(uNebTex, gl_FragCoord.xy / uRes).rgb;
  float rk = clamp(uRidge, 0.0, 1.6);
  float hz = clamp(uHaze, 0.0, 1.0);
  float rel = vW.z - uZ0;                              // 浮雕起伏（参考空间）
  float toEdge = vB + vW.y;                            // 距剪影下缘的参考距离（>0 在垂坠山体内）
  if (toEdge < -0.03) discard;

  // ---- 全宽柔和包络 ----
  //   上缘：y + 0.95*rel → 淡入边界跟着浮雕起伏（像云一样散进星云，绝不出现一条水平的直尺边）
  //   下缘：垂尖剪影保留清楚的边（aBot 很窄），只有尖端 uFogW 范围内化进雾
  //   左右：仅超宽屏可见的包络
  float wy = vW.y + 0.95 * rel;
  float hTop = smoothstep(uTop.x, uTop.y, wy);
  // v5.3：网格物理上缘强制消隐 —— vW.y 到网格顶（uTop.y+0.5 = 26.3 ≈ 网格顶 26.4）之前 alpha 归 0，
  //   不依赖 rel（高起伏列在这里对 vW.y 单独兜底）→ 抬头 / 低头都没有硬切边
  float aCut = 1.0 - smoothstep(uTop.y + 0.15, uTop.y + 0.50, vW.y);
  float aTop = (1.0 - hTop) * aCut;
  float aBot = smoothstep(-0.03, 0.14, toEdge);
  float a = clamp(aTop * aBot * smoothstep(0.0, 1.0, vE) * uAlphaGain, 0.0, 1.0);
  if (a < 0.012) discard;

  vec3 V = normalize(uCamPos - vW);
  vec3 N = normalize(vN);
  if (dot(N, V) < 0.0) N = -N;
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float sideLight = dot(N, normalize(vec3(0.58, 0.72, 0.40)));   // 侧上方掠射的星云漫射（压低 z 分量）→ 浮雕明暗对比更明显

  // ---- 暗部体积：以「背后的星云」为基准压暗一档（不是死黑块）+ 明显的浮雕明暗 + 极弱轮廓边光 ----
  float bodyK = mix(0.70, 0.09, clamp(rk / 1.35, 0.0, 1.0)) * uToneMul;
  vec3 body = nebBg * bodyK * (0.45 + 1.05 * smoothstep(-0.15, 0.75, sideLight));
  body *= 0.90 + 0.10 * smoothstep(-1.2, 1.8, rel);
  body += vec3(0.020, 0.026, 0.090) * (0.40 + 0.60 * smoothstep(-1.4, 1.4, rel)) * (0.35 + 0.45 * rk) * (1.0 - 0.30 * hz);
  body += vec3(0.070, 0.100, 0.300) * pow(1.0 - ndv, 3.0) * 0.10;

  // ---- 贴体等高线：按「高度 y + 随垂尖剖面 / 浮雕弯折」切 4~6 条，只沿山体走，两端随剪影隐入雾 ----
  float wob = 0.080 * sin(vW.x * 0.23 + 1.3 + rel * 0.9) + 0.040 * sin(vW.x * 0.51 - rel * 1.7 + 0.4);
  // v5.2：aB 换成 d − BAND_Y 后，常数项做相位补偿 0.30 − 0.54·BAND_Y = 0.30 − 2.16 = −1.86 → 等高线相位与 v5.1 完全一致（只是随山带上移）
  float c = (vW.y + 0.46 * (vB - uBRef) + rel * 0.16 - 1.86 + wob) * uContourFreq;
  float fw = max(fwidth(c), 1e-4);
  float line = 1.0 - smoothstep(0.0, 0.90 * fw, abs(fract(c + 0.5) - 0.5));
  float pm = 0.5 + 0.5 * sin(vW.x * 0.165 + sin(vW.y * 0.62 + 0.8) * 1.9 + 1.1);
  line *= smoothstep(0.10, 0.44, pm);                   // 断成几段：不拉成横贯全幅的细丝（只留小缺口）
  line *= 1.0 - smoothstep(uTop.y - 0.7, uTop.y, vW.y); // v5.1：去掉原来 y>0.45 的「上端融进星云」截止 → 等高线一直画到网页最顶端（只在网格顶边收）
  line *= smoothstep(0.02, 0.16, toEdge);               // 贴到剪影边（抗锯齿级过渡）
  line *= smoothstep(0.22, 0.65, a);

  float fogEdge = 1.0 - smoothstep(0.0, 0.62 * uFogW * (1.0 + 0.6 * hz), toEdge);
  fogEdge *= fogEdge;                                   // 越靠垂尖越化进雾色（远排融雾更宽）
  float lineK = uContours * line * (1.0 - fogEdge) * uContGain;
  body += vec3(0.32, 0.42, 0.90) * lineK * 0.82;

  vec3 fogCol = mix(nebBg * 0.86, nebBg * 0.78, hz);    // 垂尖化进比星云略暗的雾色；远排更接近深空
  vec3 col = mix(body, fogCol, fogEdge);
  // v5.3：上缘淡出改成直接融进星云本色（旧 fogCol×0.86 偏暗 + 只混 90% → 抬头看到网格上缘时会出现一条暗带）
  float topFade = clamp(max(hTop, 1.0 - aCut), 0.0, 1.0);
  col = mix(col, nebBg, topFade);
  outColor = vec4(col, a);                              // alpha 混合：盖住身后的星 / 星链（上缘 / 垂尖处逐渐透出）
}`;

  // ---- ②c 星点（gl.POINTS，开深度测试、叠加混合）----
  const VS_STAR = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aPar;   // x:size  y:bright  z:phase  w:kind(node=1)
uniform mat4 uVp, uView;
uniform float uTime, uProj;
out float vB;
out float vTw;
out vec3 vCol;
out float vFog;
void main(){
  gl_Position = uVp * vec4(aPos, 1.0);
  float dist = -(uView * vec4(aPos, 1.0)).z;
  gl_PointSize = clamp(aPar.x * uProj / max(dist, 1.0), 1.0, 10.0);
  float sp = 0.5 + fract(aPar.z * 7.3) * 1.7;
  vTw = (0.72 + 0.28 * sin(uTime * sp + aPar.z * 37.0)) * (aPar.w > 0.5 ? 1.12 : 1.0);
  vB = aPar.y;
  float h = fract(aPar.z * 13.7);
  // v3：星色整体收冷（冷白 / 钢蓝 / 青蓝），去掉紫调，暖色星只留极少数
  vec3 c = mix(vec3(0.72, 0.82, 1.00), vec3(0.64, 0.80, 1.00), smoothstep(0.30, 0.62, h));
  c = mix(c, vec3(0.56, 0.88, 1.02), smoothstep(0.70, 0.88, h));
  c = mix(c, vec3(0.98, 0.90, 0.82), smoothstep(0.965, 0.995, h));
  vCol = c;
  vFog = smoothstep(160.0, 430.0, dist);          // 远星略暗（雾气衰减）
}`;

  const FS_STAR = `#version 300 es
precision highp float;
in float vB;
in float vTw;
in vec3 vCol;
in float vFog;
out vec4 outColor;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  float r = length(q) * 2.0;
  float a = smoothstep(1.0, 0.0, r);
  float core = exp(-r * r * 5.5);
  float i = (core + a * 0.32) * vB * vTw * (1.0 - 0.55 * vFog) * 1.30;   // v5.2：星点亮度 ×1.30（+30%，含星链节点星）
  outColor = vec4(vCol * i, 1.0);
}`;

  // ---- ②d 星座连线（gl.LINES，开深度测试 → 被山体挡住的线被裁掉）----
  const VS_LINE = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aPar;   // x: alphaFactor  y: seed
uniform mat4 uVp, uView;
out float vA;
out float vSeed;
out float vFog;
void main(){
  gl_Position = uVp * vec4(aPos, 1.0);
  float dist = -(uView * vec4(aPos, 1.0)).z;
  vA = aPar.x;
  vSeed = aPar.y;
  vFog = smoothstep(160.0, 420.0, dist);
}`;

  const FS_LINE = `#version 300 es
precision highp float;
in float vA;
in float vSeed;
in float vFog;
out vec4 outColor;
uniform float uTime, uLineAlpha;
void main(){
  float flow = 0.82 + 0.18 * sin(uTime * 0.9 + vSeed * 31.0);
  float a = vA * flow * uLineAlpha * (1.0 - 0.45 * vFog);
  outColor = vec4(vec3(0.56, 0.66, 1.00) * a, 1.0);   // 冷蓝紫细线（星座星链：能看出走向与支杈，但不盖灯塔光束）
}`;

  // ---- ③ 合成到画布：羽化 + 文案/光束降权 + sqrt 编码（主场景按 e*e*4 还原线性值）----
  const FS_COMPOSITE = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D uSceneTex;
uniform vec2 uRes;
uniform vec3 uFeather;      // x: 上缘  y: 下缘  z: 左右（占高/宽比例）
uniform vec4 uTextRect;     // 文案区 x0,y0,x1,y1（uv，y 自顶向下）
uniform vec2 uLampUv;       // 灯芯位置（hero 归一化，y 自顶向下）
uniform float uTextGuard, uBeamGuard, uOpacity, uTime, uBoxToHero, uHeroAspect;

void main(){
  vec2 suv = gl_FragCoord.xy / uRes;              // GL：y 向上
  vec2 uv = vec2(suv.x, 1.0 - suv.y);             // 自顶向下
  vec3 col = texture(uSceneTex, suv).rgb;

  // v3 全宽平滑渐变遮罩（不再有边框感）：
  //   · 顶部：featherTop = 0 时不羽化（v5.1：倒悬山脊直接顶到网页最顶端）；>0 时从最顶端 alpha=0 起收进深空
  //   · 底部：fadeHeight 很长的雾气过渡（融进灯塔 / 雪山层）
  //   · 左右：featherSide 很宽的 alpha→0 渐变（延伸到视口外，无硬边、无暗角括号）
  float mt = uFeather.x > 0.0005 ? smoothstep(0.0, uFeather.x, uv.y) : 1.0;
  float mb = 1.0 - smoothstep(1.0 - uFeather.y, 1.0, uv.y);
  float ml = smoothstep(0.0, max(0.02, uFeather.z), uv.x);
  float mr = 1.0 - smoothstep(1.0 - max(0.02, uFeather.z), 1.0, uv.x);
  // v5 全局径向 / 四周羽化：在四边线性羽化之上再叠一层四角收拢 → 任何转角都没有硬边 / 括号感
  vec2 rv = (uv - 0.5) * vec2(1.06, 1.0);
  float mRad = 1.0 - smoothstep(0.50, 0.88, length(rv));
  float m = mt * mb * ml * mr * mix(1.0, mRad, 0.85);

  // 左侧文案区降权（圆角矩形 SDF 软边）
  vec2 d2 = max(uTextRect.xy - uv, uv - uTextRect.zw);
  float sd = max(d2.x, d2.y);
  float guard = 1.0 - smoothstep(-0.10, 0.09, sd);
  m *= 1.0 - uTextGuard * guard * 0.88;

  // 灯芯径向光晕 + 灯芯附近的光束路径降权（沿灯芯向左右渐弱，不做贯穿全屏的暗带）
  vec2 hu = vec2(uv.x, uv.y * uBoxToHero);
  vec2 dl = vec2((hu.x - uLampUv.x) * uHeroAspect, hu.y - uLampUv.y);
  float r = length(dl);
  float halo = exp(-(r * r) / (0.175 * 0.175));
  float bandY = exp(-pow((hu.y - uLampUv.y) / 0.055, 2.0));
  float bandX = exp(-pow((hu.x - uLampUv.x) * uHeroAspect / 0.36, 2.0));
  float bg = clamp(halo + bandY * bandX * 0.35 * (1.0 - 0.5 * halo), 0.0, 1.0);
  m *= 1.0 - uBeamGuard * bg * 0.88;

  col *= m * uOpacity;
  vec3 enc = sqrt(clamp(col * 0.25, 0.0, 1.0));    // CMAX = 4.0
  outColor = vec4(enc, 1.0);
}`;

  // ==========================================================================
  // 5. 矩阵 / 相机
  // ==========================================================================
  function mat4Mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return o;
  }

  // v5.3：读取主场景相机（page.html 写入 window.__sunsetSand.state 的 yaw / pitch / time）—— 拖拽环顾的夹角与呼吸滑行相位
  function sceneView() {
    const s = window.__sunsetSand && window.__sunsetSand.state;
    if (!s) return { yaw: 0, pitch: MAIN_PITCH0, time: time };
    return {
      yaw: isFinite(s.yaw) ? +s.yaw : 0,
      pitch: isFinite(s.pitch) ? +s.pitch : MAIN_PITCH0,
      time: isFinite(s.time) ? +s.time : time
    };
  }
  // 视角指纹（暂停时用于检测主场景拖拽 / 回弹导致的视角变化 → 触发重绘）
  function viewSignature() {
    const sv = sceneView();
    return sv.yaw.toFixed(4) + '|' + sv.pitch.toFixed(4) + '|' + sv.time.toFixed(3) + '|' + scrollSeen.toFixed(3) + '|' + cssH;
  }

  function computeCamera() {
    // v5.3「视角共视（远景透视）」：叠层相机 = 主场景相机（scene.frag）看向远景时的同一台针孔相机
    //   ① 旋转（拖拽环顾 / 松手回弹 / 双击复位）：
    //        主场景：focal = 1.65，ndc.y∈[−1,1] 覆盖整屏 heroH → 偏航 θ 的像移 = focal·tanθ·heroH/2（px）
    //        叠层：  fv = 1/tan(VIEW_FOV/2)，ndc.y∈[−1,1] 覆盖叠层画布 cssH → 偏航 δ 的像移 = fv·tanδ·cssH/2（px）
    //        令两者相等 → tanδ = tanθ·K，K = (MAIN_FOCAL/fv)·(heroH/cssH)
    //        → 主视角转 θ，星云 / 星海 / 星链 / 三排垂脊按与主场景完全一致的角速度整体横移（远景随视角转动而轻微偏移）
    //        pitch 同理：主场景仰角 = atan(0.045 + pitch)，取相对默认姿态的增量 dElev → δpitch = atan(K·tan(dElev))
    //   ② 平移（主相机呼吸滑行 baseX / glideZ 的几何视差）：
    //        主相机沿 x 滑 ±0.65、沿 z 滑 (cos−1)·0.52 → 叠层相机同相位同步平移（GLIDE_K 倍世界单位）
    //        → 三排垂脊（dist 29.5/36.5/45.5）与星海（dist 160~440）按 1/dist 产生轻微且符合几何的视差：前 > 中 > 后 > 星海
    const lim = clamp(params.cameraYawLimit, 0.02, 0.30);
    const scrollYaw = scrollSeen * Math.min(0.03, lim * 0.35);
    const sv = sceneView();
    const fv = 1 / Math.tan(VIEW_FOV * 0.5);
    const K = (MAIN_FOCAL / fv) * (heroH / Math.max(1, cssH));
    const viewYaw = Math.atan(K * Math.tan(clamp(sv.yaw, -0.6, 0.6)));
    const dElev = Math.atan(MAIN_TILT + sv.pitch) - MAIN_ELEV0;
    const viewPitch = Math.atan(K * Math.tan(dElev));
    const yaw = scrollYaw + viewYaw;
    const pitch = CAM.pitch + viewPitch;
    const roll = 0;
    // 主相机呼吸滑行（scene.frag：baseX = sin(t·0.34)·0.65，glideZ = (cos(t·0.34)−1)·0.52）
    //   主场景 +z 为前、叠层世界 −z 为前 → glideZ 映射为叠层 ez 反向；GLIDE_K 控制叠层相机平移幅度
    const ph = sv.time * GLIDE_W;
    const gx = Math.sin(ph) * GLIDE_X * GLIDE_K;
    const gz = (Math.cos(ph) - 1.0) * GLIDE_Z * GLIDE_K;
    const ex = gx, ey = CAM.eyeY + scrollSeen * CAM.rise, ez = CAM.eyeZ - scrollSeen * CAM.advance - gz;

    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sw = Math.sin(yaw);
    const f = [sw * cp, sp, -cy * cp];
    const r0 = [cy, 0, sw];
    const u0 = [r0[1] * f[2] - r0[2] * f[1], r0[2] * f[0] - r0[0] * f[2], r0[0] * f[1] - r0[1] * f[0]];
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const r = [r0[0] * cr + u0[0] * sr, r0[1] * cr + u0[1] * sr, r0[2] * cr + u0[2] * sr];
    const u = [u0[0] * cr - r0[0] * sr, u0[1] * cr - r0[1] * sr, u0[2] * cr - r0[2] * sr];

    const view = new Float32Array([
      r[0], u[0], -f[0], 0,
      r[1], u[1], -f[1], 0,
      r[2], u[2], -f[2], 0,
      -(r[0] * ex + r[1] * ey + r[2] * ez),
      -(u[0] * ex + u[1] * ey + u[2] * ez),
      (f[0] * ex + f[1] * ey + f[2] * ez),
      1
    ]);

    const aspect = rw / Math.max(1, rh);
    const near = 0.8, far = 700;
    const proj = new Float32Array([
      fv / aspect, 0, 0, 0,
      0, fv, 0, 0,
      0, 0, (far + near) / (near - far), -1,
      0, 0, 2 * far * near / (near - far), 0
    ]);
    return { view, vp: mat4Mul(proj, view), pos: [ex, ey, ez], projScale: rh * 0.5 / Math.tan(VIEW_FOV * 0.5), yaw: yaw, pitch: pitch };
  }

  // ==========================================================================
  // 6. WebGL2 实现
  // ==========================================================================
  const GL = {
    gl: null, ok: false, lost: false,
    P: {},
    quadVao: null, terrainVaos: [], starsVao: null, linesVao: null, terrainIdxCount: 0,
    neb: null, scene: null, starPosBuf: null, starParBuf: null, lineBuf: null,
    starCount: 0, activeEdges: 0, coreCount: 0, extraCount: 0
  };

  // v5.3：星海分两段绘制 —— 核心带取 target 颗（与 v5.2 完全一致）；扩展带按同一比例 f = (target−节点)/(CORE−节点) 取
  function updateStarCounts() {
    const target = targetStarCount();
    const core = Math.min(CORE_STARS, Math.max(nodeCountActual, target));
    const f = clamp((core - nodeCountActual) / Math.max(1, CORE_STARS - nodeCountActual), 0, 1);
    GL.coreCount = core;
    GL.extraCount = Math.round(f * EXTRA_STARS);
    GL.starCount = GL.coreCount + GL.extraCount;
  }

  function glCompile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('starfield shader: ' + gl.getShaderInfoLog(sh));
    return sh;
  }
  function glProgram(gl, vs, fs) {
    const p = gl.createProgram();
    const v = glCompile(gl, gl.VERTEX_SHADER, vs), f = glCompile(gl, gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    gl.deleteShader(v); gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('starfield link: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      const name = info.name.replace(/\[0\]$/, '');
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  function glFreeTarget(gl, t) {
    if (!t) return;
    if (t.tex) gl.deleteTexture(t.tex);
    if (t.fbo) gl.deleteFramebuffer(t.fbo);
    if (t.rbo) gl.deleteRenderbuffer(t.rbo);
  }

  // 颜色纹理目标；withDepth=true 时挂深度 renderbuffer
  function glTarget(gl, w, h, withDepth, hdr) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    let rbo = null;
    if (withDepth) {
      rbo = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rbo);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbo);
    }
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    if (!ok) { glFreeTarget(gl, { tex, fbo, rbo }); return null; }
    return { fbo, tex, rbo, w, h };
  }

  function initGL() {
    let gl = null;
    try {
      gl = canvas.getContext('webgl2', {
        alpha: true, antialias: false, depth: false, stencil: false,
        premultipliedAlpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'
      });
    } catch (e) { gl = null; }
    if (!gl) return false;
    GL.gl = gl;
    GL.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));

    const P = GL.P;
    P.neb = glProgram(gl, VS_QUAD, FS_NEBULA);
    P.bg = glProgram(gl, VS_QUAD, FS_BG);
    P.terrain = glProgram(gl, VS_TERRAIN, FS_TERRAIN);
    P.star = glProgram(gl, VS_STAR, FS_STAR);
    P.line = glProgram(gl, VS_LINE, FS_LINE);
    P.comp = glProgram(gl, VS_QUAD, FS_COMPOSITE);

    GL.quadVao = gl.createVertexArray();

    // 倒悬垂脊 VAO（每排一个：pos / nrm / aB / aE / aRef）
    GL.terrainVaos = TERRAINS.map(function (T) {
      const buf = function (data) {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        return b;
      };
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf(T.pos));
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf(T.nrm));
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf(T.hArr));
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf(T.eArr));
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf(T.ref));
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 0, 0);
      // 索引缓冲必须直接建在 ELEMENT_ARRAY_BUFFER 上（经 ARRAY_BUFFER 上传再转绑，WebGL2 会视为非法元素缓冲 → drawElements INVALID_OPERATION）
      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, T.idx, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return vao;
    });
    GL.terrainIdxCount = TERRAINS[0].idx.length;

    // 星点 VAO
    GL.starPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, GL.starPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, starPos, gl.STATIC_DRAW);
    GL.starParBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, GL.starParBuf);
    gl.bufferData(gl.ARRAY_BUFFER, starPar, gl.STATIC_DRAW);
    GL.starsVao = gl.createVertexArray();
    gl.bindVertexArray(GL.starsVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, GL.starPosBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, GL.starParBuf);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // 星座连线 VAO
    const lineArr = new Float32Array(lineVerts);
    GL.lineBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, GL.lineBuf);
    gl.bufferData(gl.ARRAY_BUFFER, lineArr, gl.STATIC_DRAW);
    GL.linesVao = gl.createVertexArray();
    gl.bindVertexArray(GL.linesVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, GL.lineBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.bindVertexArray(null);

    GL.ok = true;
    return true;
  }

  function resizeGL() {
    const gl = GL.gl;
    const nw = Math.max(2, Math.min(rw >> 1, 1024));
    const nh = Math.max(2, Math.round(nw * rh / Math.max(1, rw)));
    if (!GL.neb || GL.neb.w !== nw || GL.neb.h !== nh) { glFreeTarget(gl, GL.neb); GL.neb = glTarget(gl, nw, nh, false, GL.hdr); }
    if (!GL.scene || GL.scene.w !== rw || GL.scene.h !== rh) {
      glFreeTarget(gl, GL.scene);
      GL.scene = glTarget(gl, rw, rh, true, GL.hdr) || glTarget(gl, rw, rh, true, false);
    }
  }

  const CMAX = 4.0;

  function renderGL() {
    const gl = GL.gl;
    if (GL.lost || !GL.neb || !GL.scene) return;
    const P = GL.P;
    const cam = computeCamera();

    // ---- Pass ① 星云（半分辨率；全屏无边界域扭曲 FBM，不随相机平移 → 不会露边）----
    gl.bindFramebuffer(gl.FRAMEBUFFER, GL.neb.fbo);
    gl.viewport(0, 0, GL.neb.w, GL.neb.h);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(P.neb.p);
    gl.uniform1f(P.neb.u.uTime, time);
    gl.uniform1f(P.neb.u.uNebGain, params.nebulaMix);
    gl.uniform1f(P.neb.u.uAspect, GL.neb.w / Math.max(1, GL.neb.h));
    // v5.3：星云按叠层相机视角锁定在天球上（与星海 / 星链 / 垂脊同一台相机 → 默认视图构图不变，转动时一起走）
    gl.uniform1f(P.neb.u.uYaw, cam.yaw);
    gl.uniform1f(P.neb.u.uPitch, cam.pitch);
    gl.uniform1f(P.neb.u.uFoc, 1 / Math.tan(VIEW_FOV * 0.5));
    gl.bindVertexArray(GL.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // ---- Pass ② 场景（全分辨率）：星云铺底 → 星海 + 星链（ONE/ONE 叠加）→ 三排垂脊（后→前，alpha 覆盖）----
    gl.bindFramebuffer(gl.FRAMEBUFFER, GL.scene.fbo);
    gl.viewport(0, 0, rw, rh);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);

    // ②a 星云铺底
    gl.disable(gl.BLEND);
    gl.useProgram(P.bg.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, GL.neb.tex);
    gl.uniform1i(P.bg.u.uNebTex, 0);
    gl.bindVertexArray(GL.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // ②b 星点 + 星座星链（叠加混合；不写深度 → 之后的垂脊用 alpha 盖住它们，越靠上缘 / 垂尖越透出）
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    gl.useProgram(P.star.p);
    gl.uniformMatrix4fv(P.star.u.uVp, false, cam.vp);
    gl.uniformMatrix4fv(P.star.u.uView, false, cam.view);
    gl.uniform1f(P.star.u.uTime, time);
    gl.uniform1f(P.star.u.uProj, cam.projScale);
    gl.bindVertexArray(GL.starsVao);
    // v5.3：核心带（前 coreCount 个顶点，与 v5.2 完全一致）+ 上下扩展带（按同比例 f 取 extraCount 个；默认视角下在画面外）
    gl.drawArrays(gl.POINTS, 0, GL.coreCount);
    if (GL.extraCount > 0) gl.drawArrays(gl.POINTS, CORE_STARS, GL.extraCount);

    const k = GL.activeEdges;
    if (k > 0 && params.lines > 0.001) {
      gl.useProgram(P.line.p);
      gl.uniformMatrix4fv(P.line.u.uVp, false, cam.vp);
      gl.uniformMatrix4fv(P.line.u.uView, false, cam.view);
      gl.uniform1f(P.line.u.uTime, time);
      gl.uniform1f(P.line.u.uLineAlpha, 0.34 * params.lines);
      gl.bindVertexArray(GL.linesVao);
      gl.drawArrays(gl.LINES, 0, k * 2);
    }

    // ②c 倒悬垂脊：后 → 前（后排拉远压暗融进深空 / 中排错位半遮挡 / 前排山尖最低、等高线最清晰、对比稍强）
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(P.terrain.p);
    gl.uniformMatrix4fv(P.terrain.u.uVp, false, cam.vp);
    gl.uniform3f(P.terrain.u.uCamPos, EYE.x, EYE.y, EYE.z);        // 参考空间里的镜头位置（法线朝向 / 边光）
    gl.uniform1f(P.terrain.u.uContourFreq, 1.15);                 // 等高线间距 1/1.15 ≈ 0.87 参考单位 → 垂尖内 4~6 条
    gl.uniform1f(P.terrain.u.uContours, params.contourOpacity);
    gl.uniform1f(P.terrain.u.uRidge, params.ridgeDepth);
    gl.uniform1f(P.terrain.u.uZ0, EYE.z - REF.dist);
    gl.uniform1f(P.terrain.u.uBRef, BREF);
    gl.uniform1f(P.terrain.u.uFogW, 0.55 + 0.45 * clamp(params.fogDepth, 0, 1.6));
    gl.uniform1i(P.terrain.u.uNebTex, 0);
    gl.uniform2f(P.terrain.u.uRes, rw, rh);
    const nLayers = clamp(Math.round(params.mountainLayers), 1, LAYERS.length);
    for (let li = nLayers - 1; li >= 0; li--) {
      const L = LAYERS[li];
      gl.uniform2f(P.terrain.u.uTop, L.topY[0], L.topY[1]);   // topY 用的是「上移后」的可见参考坐标（vW.y = 局部 yr + BAND_Y），无需再加 BAND_Y
      gl.uniform1f(P.terrain.u.uHaze, L.haze * params.fogDepth);
      gl.uniform1f(P.terrain.u.uToneMul, L.toneMul);
      gl.uniform1f(P.terrain.u.uContGain, L.contGain);
      gl.uniform1f(P.terrain.u.uAlphaGain, L.alphaGain);
      gl.bindVertexArray(GL.terrainVaos[li]);
      gl.drawElements(gl.TRIANGLES, GL.terrainIdxCount, gl.UNSIGNED_INT, 0);   // v5.4：Uint32 索引（139 023 顶点）
    }

    // ---- Pass ③ 合成到画布 ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, rw, rh);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.bindVertexArray(GL.quadVao);
    gl.useProgram(P.comp.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, GL.scene.tex);
    gl.uniform1i(P.comp.u.uSceneTex, 0);
    gl.uniform2f(P.comp.u.uRes, rw, rh);
    gl.uniform3f(P.comp.u.uFeather, params.featherTop, params.fadeHeight, params.featherSide);
    gl.uniform4fv(P.comp.u.uTextRect, textRect);
    const shift = window.snowFraming || {x:0,y:0};
    gl.uniform2f(P.comp.u.uLampUv, LAMP_HERO_UV[0] + shift.x, LAMP_HERO_UV[1] + shift.y);
    gl.uniform1f(P.comp.u.uTextGuard, guardActive ? params.textGuard : 0);
    gl.uniform1f(P.comp.u.uBeamGuard, params.beamGuard);
    gl.uniform1f(P.comp.u.uOpacity, params.nebulaOpacity);
    gl.uniform1f(P.comp.u.uTime, time);
    gl.uniform1f(P.comp.u.uBoxToHero, cssH / Math.max(1, heroH));
    gl.uniform1f(P.comp.u.uHeroAspect, heroW / Math.max(1, heroH));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    drawn = true;
  }

  // ==========================================================================
  // 7. Canvas 2D 降级（WebGL2 不可用时；按同样的 sqrt 编码画，主场景解码一致）
  // ==========================================================================
  const D2 = { ctx: null, stars: [], nodes: [], edges: [] };

  function enc(v) { return Math.sqrt(clamp(v * 0.25, 0, 1)); }         // 线性 → 画布编码
  function cssCol(r, g, b, a) {
    return 'rgba(' + Math.round(enc(r) * 255) + ',' + Math.round(enc(g) * 255) + ',' + Math.round(enc(b) * 255) + ',' + clamp(a, 0, 1).toFixed(3) + ')';
  }

  // v4 降级：单条连续倒悬山脊（无浮岛）+ 4 组多边形星座 + 冷蓝紫星海
  // x/y 为叠层内归一化位置（中上部偏两侧）；ox/oy 为相对中心的偏移（以「叠层高度」为单位的圆，渲染时按宽高比换算）
  const D2_GROUPS = [
    { x: 0.300, y: 0.155, n: 5, r: 0.092, spin: 0.35, a2: 2 },
    { x: 0.392, y: 0.205, n: 4, r: 0.075, spin: 0.62, a2: 1 },
    { x: 0.604, y: 0.150, n: 4, r: 0.078, spin: 0.18, a2: 1 },
    { x: 0.700, y: 0.208, n: 5, r: 0.096, spin: 0.74, a2: 2 }
  ];
  const D2_RIDGE = new Float32Array(257);

  function init2D() {
    D2.ctx = canvas.getContext('2d');
    if (!D2.ctx) return false;
    const rnd = mulberry32(0x2D5EED);
    D2.nodes = []; D2.edges = [];
    for (let g = 0; g < D2_GROUPS.length; g++) {
      const G = D2_GROUPS[g], base = D2.nodes.length;
      for (let k = 0; k < G.n; k++) {
        const a = G.spin + (k / G.n) * 6.2832 + (rnd() - 0.5) * 0.10;
        const rr = G.r * (1 + (rnd() - 0.5) * 0.12);
        D2.nodes.push({
          x: clamp(G.x + Math.cos(a) * rr * 0.42, 0.02, 0.98),   // 0.42 ≈ 叠层高/宽（约 1/2.4）→ 横向以高度为单位取圆
          oy: Math.sin(a) * rr * 0.86,
          y: G.y,
          r: 1.2 + rnd() * 1.0
        });
      }
      for (let k = 0; k < G.n; k++) D2.edges.push([base + k, base + (k + 1) % G.n]);         // 闭环
      for (let k = 0; k < G.a2; k++) D2.edges.push([base + k, base + (k + 2) % G.n]);         // 对角线
    }
    D2.stars = [];
    for (let i = 0; i < 760; i++) D2.stars.push({ x: rnd(), y: rnd() * 0.92, r: 0.32 + rnd() * rnd() * 1.15, a: 0.12 + rnd() * 0.30, c: rnd() });
    // 连续低频脊线（多正弦叠加 ≈ 大尺度噪声），底部渐隐
    for (let i = 0; i < D2_RIDGE.length; i++) {
      const u = i / (D2_RIDGE.length - 1);
      let h = 0.34 + 0.13 * Math.sin(u * 5.1 + 1.2) + 0.08 * Math.sin(u * 11.3 + 4.0) + 0.04 * Math.sin(u * 23.7 + 0.6);
      h += 0.05 * Math.sin(u * 41.0 + 2.2) * Math.sin(u * 6.3);
      D2_RIDGE[i] = clamp(h, 0.12, 0.66);
    }
    return true;
  }

  function render2D() {
    const ctx = D2.ctx, W = rw, H = rh, t = time;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    const op = clamp(params.nebulaOpacity, 0, 1);
    const fadeH = clamp(params.fadeHeight, 0.08, 0.95);
    ctx.clearRect(0, 0, W, H);
    // 冷靛蓝 / 钢蓝星云底（v3：亮度较低、无高饱和紫；v5.2：整体亮度 ×1.30）
    const G2 = 1.30;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, cssCol(0.016 * G2, 0.024 * G2, 0.074 * G2, 1));
    g.addColorStop(0.48, cssCol(0.048 * G2, 0.076 * G2, 0.235 * G2, 1));
    g.addColorStop(1, cssCol(0.018 * G2, 0.028 * G2, 0.082 * G2, 1));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const blobs = [
      [0.24, 0.30, 0.42, [0.070, 0.105, 0.340]],
      [0.60, 0.22, 0.46, [0.090, 0.140, 0.430]],
      [0.84, 0.42, 0.32, [0.050, 0.150, 0.350]],
      [0.46, 0.60, 0.34, [0.040, 0.062, 0.200]]
    ];
    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i];
      const bx = (b[0] + Math.sin(t * 0.02 + i) * 0.015 - sx * 0.010) * W, by = (b[1] - sy * 0.012) * H;
      const rg = ctx.createRadialGradient(bx, by, 0, bx, by, b[2] * W);
      rg.addColorStop(0, cssCol(b[3][0] * G2, b[3][1] * G2, b[3][2] * G2, 0.85 * op)); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    }
    // 星海
    ctx.globalCompositeOperation = 'lighter';
    const ox = -sx * W * 0.012, oy = sy * H * 0.012;
    for (let i = 0; i < D2.stars.length; i++) {
      const s = D2.stars[i];
      const a = Math.min(1, s.a * op * G2 * (0.70 + 0.30 * Math.sin(t * 1.1 + i)));
      ctx.fillStyle = s.c < 0.78 ? cssCol(0.62, 0.74, 1.00, a) : (s.c < 0.96 ? cssCol(0.54, 0.82, 1.00, a) : cssCol(0.95, 0.88, 0.80, a));
      ctx.beginPath(); ctx.arc(((s.x + 1) % 1) * W + ox, ((s.y + 1) % 1) * H + oy, s.r * dpr * 0.6, 0, 6.2832); ctx.fill();
    }
    // 倒悬山脊剪影（v5：后 → 前 3 排错位垂脊；每排不同相位 / 缩放 / 雾化；底部用渐变融进雾里）
    const ms = clamp(params.ridgeDepth / 0.85, 0, 1.6);
    const nL2 = clamp(Math.round(params.mountainLayers), 1, LAYERS.length);
    if (ms > 0.001) {
      for (let li = nL2 - 1; li >= 0; li--) {
        const L = LAYERS[li];
        const kk = REF.dist / L.dist;                       // 后排 → 视觉缩小
        const baseY = (0.02 + (2 - li) * 0.035) * H, depth = 0.36 * H * ms * kk;   // v5.2：0.46H→0.36H，2D 降级山带同样收在顶部 ~0.26H 内
        const hz = clamp(L.haze * params.fogDepth, 0, 0.95);
        const off = li * 47, step = Math.max(1, Math.round(1 / L.fMul));
        const ridgeAt = (i) => D2_RIDGE[(i * step + off) % D2_RIDGE.length];
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let i = 0; i < D2_RIDGE.length; i++) ctx.lineTo((i / (D2_RIDGE.length - 1)) * W, baseY + ridgeAt(i) * depth);
        ctx.lineTo(W, 0); ctx.closePath();
        const am = clamp(ms, 0, 1) * (1 - 0.45 * hz);
        const sg = ctx.createLinearGradient(0, 0, 0, baseY + depth * 0.62);
        sg.addColorStop(0, cssCol(0.014 + 0.02 * hz, 0.022 + 0.03 * hz, 0.066 + 0.09 * hz, 0.92 * am));
        sg.addColorStop(0.62, cssCol(0.020 + 0.02 * hz, 0.032 + 0.03 * hz, 0.092 + 0.09 * hz, 0.50 * am));
        sg.addColorStop(1, cssCol(0.020, 0.032, 0.092, 0));
        ctx.fillStyle = sg; ctx.fill();
        // 贴体等高线（只画在山体内部，随山体轮廓起伏；后排更淡）
        if (params.contourOpacity > 0.001) {
          ctx.globalCompositeOperation = 'source-atop';
          ctx.lineWidth = Math.max(1, dpr * 0.5);
          for (let l = 1; l <= 5; l++) {
            const f = l / 6.5;
            ctx.strokeStyle = cssCol(0.30, 0.40, 0.88, 0.30 * params.contourOpacity * L.contGain * (1 - 0.5 * hz) * clamp(1.15 - f, 0, 1));
            ctx.beginPath();
            for (let i = 0; i < D2_RIDGE.length; i++) {
              const yy = (baseY + ridgeAt(i) * depth * f) + Math.sin(i * 0.21 + l) * 2 * dpr;
              ctx[i ? 'lineTo' : 'moveTo']((i / (D2_RIDGE.length - 1)) * W, yy);
            }
            ctx.stroke();
          }
          ctx.globalCompositeOperation = 'lighter';
        }
      }
    }
    // 星座多边形（闭环 + 对角线，节点星更亮）
    if (params.lines > 0.001) {
      const k = Math.min(D2.edges.length, Math.round(D2.edges.length * clamp(params.lineDensity, 0, 1)));
      ctx.strokeStyle = cssCol(0.58, 0.68, 1.00, 0.24 * params.lines * op);
      ctx.lineWidth = Math.max(0.6, dpr * 0.6);
      ctx.beginPath();
      for (let i = 0; i < k; i++) {
        const e = D2.edges[i], a = D2.nodes[e[0]], b = D2.nodes[e[1]];
        ctx.moveTo(a.x * W + ox, (a.y + a.oy) * H + oy); ctx.lineTo(b.x * W + ox, (b.y + b.oy) * H + oy);
      }
      ctx.stroke();
      for (let i = 0; i < D2.nodes.length; i++) {
        const nd = D2.nodes[i];
        ctx.fillStyle = cssCol(0.76, 0.86, 1.0, 0.82 * op);
        ctx.beginPath(); ctx.arc(nd.x * W + ox, (nd.y + nd.oy) * H + oy, nd.r * dpr, 0, 6.2832); ctx.fill();
      }
    }
    // 全宽平滑遮罩（destination-in）：顶部收进深空（featherTop=0 时不羽化 → 山脊顶到最顶端）→ 底部 fadeHeight 雾气过渡 → 左右宽羽化，无硬边框
    ctx.globalCompositeOperation = 'destination-in';
    const top = clamp(params.featherTop, 0.0, 0.9), bot = clamp(params.fadeHeight, 0.0, 0.95);
    const mid = clamp(Math.max(top + 0.03, 1 - bot), 0, 0.97);
    const vg = ctx.createLinearGradient(0, 0, 0, H);
    if (top > 0.002) { vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(top, 'rgba(0,0,0,1)'); }
    else vg.addColorStop(0, 'rgba(0,0,0,1)');
    vg.addColorStop(mid, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    const fs = clamp(params.featherSide, 0.0, 0.48);
    const hg = ctx.createLinearGradient(0, 0, W, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(fs, 'rgba(0,0,0,1)');
    hg.addColorStop(1 - fs, 'rgba(0,0,0,1)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }

  // ==========================================================================
  // 8. 尺寸 / 循环 / 事件 / 对外 API
  // ==========================================================================
  function resize() {
    const box = boxHeightPx();
    cssH = box.h;
    const hs = cssH + 'px';
    if (canvas.style.height !== hs) canvas.style.height = hs;
    cssW = canvas.clientWidth || hero.clientWidth || window.innerWidth;
    if (cssW < 2 || cssH < 2) return;

    if (mode === 'webgl2') {
      const cap = Math.min(window.devicePixelRatio || 1, 2);
      dpr = Math.max(0.5, Math.min(cap, Math.sqrt(2400000 / Math.max(1, cssW * cssH))));
      const nw = Math.max(2, Math.round(cssW * dpr)), nh = Math.max(2, Math.round(cssH * dpr));
      if (nw !== rw || nh !== rh || !canvas.width) {
        rw = nw; rh = nh; canvas.width = rw; canvas.height = rh;
      }
      resizeGL();
    } else if (mode === '2d') {
      dpr = 1;
      rw = Math.max(2, Math.round(cssW)); rh = Math.max(2, Math.round(cssH));
      canvas.width = rw; canvas.height = rh;
    }
    updateStarCounts();
    GL.activeEdges = Math.min(edgesMax, Math.round(edgesMax * clamp(params.lineDensity, 0, 1)));
    updateLayout();
    dirty = true;
  }

  function frame(ts) {
    if (mode === 'none') return;
    rafId = requestAnimationFrame(frame);
    if (!lastTs) { lastTs = ts; return; }
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;

    // 跟首屏「场景参数 → 暂停」联动：暂停时冻结时间，参数/尺寸/视角改动仍即时重绘
    const hs = window.__sunsetSand && window.__sunsetSand.state;
    const extPaused = !!(hs && hs.paused);
    // v5.3：视角指纹 —— 主场景拖拽 / 回弹改变 yaw / pitch（暂停时也能拖），或呼吸滑行相位变化 → 叠层要重绘
    const vSig = viewSignature();
    const viewMoved = vSig !== lastViewSig;
    lastViewSig = vSig;
    if (extPaused) {
      if (dirty || viewMoved) { if (mode === 'webgl2') renderGL(); else render2D(); dirty = false; }
      return;
    }
    if (!inView && !dirty) return;

    if (!reduceMotion) time += dt;
    const ke = 1 - Math.exp(-dt * 5.5);
    sx += (mx - sx) * ke;
    sy += (my - sy) * ke;
    scrollSeen += (scrollTarget - scrollSeen) * (1 - Math.exp(-dt * 4.0));

    if (mode === 'webgl2') renderGL(); else render2D();
    dirty = false;
  }

  function readScroll() {
    const hh = hero.offsetHeight || 1;
    const y = window.pageYOffset || document.documentElement.scrollTop || 0;
    scrollTarget = clamp(y / hh, 0, 1);
  }

  let scrollQueued = false;
  window.addEventListener('scroll', function () {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(function () { scrollQueued = false; readScroll(); });
  }, { passive: true });

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const w = window.innerWidth || 1, h = window.innerHeight || 1;
    mx = clamp((e.clientX / w) * 2 - 1, -1, 1);
    my = clamp((e.clientY / h) * 2 - 1, -1, 1);
  }, { passive: true });
  document.addEventListener('mouseleave', function () { mx = 0; my = 0; });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    } else if (!rafId && mode !== 'none') {
      lastTs = 0;
      rafId = requestAnimationFrame(frame);
    }
  });

  if ('IntersectionObserver' in window) {
    try {
      new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        lastTs = 0;
        if (inView) dirty = true;
      }, { threshold: 0.01 }).observe(hero);
    } catch (e) {}
  }

  let resizeQueued = false;
  function queueResize() {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(function () { resizeQueued = false; resize(); });
  }
  window.addEventListener('resize', queueResize);
  if ('ResizeObserver' in window) {
    try { new ResizeObserver(queueResize).observe(hero); } catch (e) {}
  }

  // ---- 调参 API ----
  function applyDerived() {
    updateStarCounts();
    GL.activeEdges = Math.min(edgesMax, Math.round(edgesMax * clamp(params.lineDensity, 0, 1)));
  }
  function setParam(key, value) {
    if (PARAM_ALIAS[key]) key = PARAM_ALIAS[key];     // v3 旧名（mountainStrength / contours / nebula）→ v4 规范键
    if (!(key in params)) { console.warn('[starfield] 未知参数：' + key); return false; }
    const v = Number(value);
    if (!isFinite(v)) return false;
    const rg = PARAM_RANGE[key] || [0, 1];
    params[key] = clamp(v, rg[0], rg[1]);
    if (key === 'height' || key === 'gap' || key === 'starDensity') resize();
    else if (key === 'lineDensity') applyDerived();
    // 面板「星云 · 逆世界」可见的 5 项：变更后广播，让「场景参数」滑块跟随（console / 测试脚本改参也能同步）
    if (PANEL_KEYS[key]) {
      try { window.dispatchEvent(new CustomEvent('starfield-change', { detail: { key: key, value: params[key] } })); } catch (e) {}
    }
    dirty = true;
    return true;
  }
  function setParams(obj) {
    if (!obj) return;
    for (const k of Object.keys(obj)) setParam(k, obj[k]);
  }
  function reset() {
    Object.assign(params, DEFAULTS);
    resize();
    for (const k in PANEL_KEYS) {
      try { window.dispatchEvent(new CustomEvent('starfield-change', { detail: { key: k, value: params[k] } })); } catch (e) {}
    }
  }

  // ---- 启动 ----
  function boot() {
    readScroll();
    cssH = boxHeightPx().h;
    canvas.style.height = cssH + 'px';
    cssW = canvas.clientWidth || hero.clientWidth || window.innerWidth;

    updateStarCounts();
    GL.activeEdges = edgesMax;

    if (initGL()) {
      mode = 'webgl2';
      canvas.classList.add('is-gl');
      canvas.addEventListener('webglcontextlost', function (e) {
        e.preventDefault();
        GL.lost = true;
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      });
      canvas.addEventListener('webglcontextrestored', function () {
        GL.lost = false;
        if (initGL()) {
          rw = 0; rh = 0; GL.neb = null; GL.scene = null;
          resize();
          lastTs = 0;
          if (!rafId) rafId = requestAnimationFrame(frame);
        }
      });
    } else if (init2D()) {
      mode = '2d';
      canvas.classList.add('is-2d');
    } else {
      mode = 'none';
      return;
    }
    resize();
    if (mode === 'webgl2') renderGL(); else render2D();
    dirty = false;
    lastTs = 0;
    rafId = requestAnimationFrame(frame);
  }

  window.__starfield = {
    params: params,
    defaults: DEFAULTS,
    ranges: PARAM_RANGE,
    setParam: setParam,
    setParams: setParams,
    reset: reset,
    resize: resize,
    render: function () { if (mode === 'webgl2') renderGL(); else if (mode === '2d') render2D(); dirty = false; },
    ready: function () { return drawn && mode === 'webgl2' && !GL.lost; },
    info: function () {
      return {
        mode: mode, cssW: cssW, cssH: cssH, rw: rw, rh: rh, dpr: dpr,
        stars: GL.starCount, edges: GL.activeEdges, edgesMax: edgesMax, nodes: nodeCountActual,
        layers: clamp(Math.round(params.mountainLayers), 1, LAYERS.length), layerCount: LAYERS.length,
        time: time, inView: inView, guard: guardActive, hdr: !!GL.hdr, drawn: drawn
      };
    }
  };

  boot();
})();