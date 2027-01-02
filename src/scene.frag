#version 300 es
precision highp float;

// ============================================================================
// 雪夜灯塔 · Snow Beacon — Pass 1 场景通道
//   解析雪丘高度场光线步进（沿用「落日金沙」的沙丘骨架与 8 步软阴影）
//   → 单一藏蓝夜空 → 主峰剪影 + 山顶全黑灯塔 + 绕竖轴旋转的白色探照灯
//   → 双层 LOD Voronoi 雪晶微闪 → 夜光雪河 → 输出 HDR + 带符号弥散圆 (Alpha)
//   渲染管线与「落日金沙」同源：scene → bokeh → refine → composite
//   v5.5：主峰雪山叠「侵蚀浮雕」（snowErodedShade：五次插值值噪声 + 解析导数 + 旋转 fBM + 导数侵蚀，
//         与星云叠层 v5.4 同一套造山思路；贴图山形 / 轮廓 / 灯塔构图不变，只给山体加岩脊 / 沟壑 / 缓坡积雪明暗）
// ============================================================================

in vec2 vUv;
out vec4 fragColor;

uniform vec2  uResolution;
uniform vec2  uFraming; // 相对屏幕中心的光轴偏移，正方向为右、下
uniform float uTime;
uniform float uCamYaw;
uniform float uCamPitch;
uniform float uSparkle;        // 0..1 雪晶锐度 / 闪烁感
uniform float uGlintIntensity; // 雪光强度
uniform float uFocusDist;      // 对焦距离（米）
uniform float uAperture;       // 散景光圈
uniform sampler2D uMountainTex; // 雪山远景贴图（mountain.jpg：由确认草图裁出的山体带，sRGB 纹理）
uniform float uMountainReady;   // 贴图是否已上传（0 → 退回程序化山体）
// 首屏上半区星云叠层（starfield.js 渲染 → 页面每帧上传成纹理；在夜空底色之后、光束/灯塔/主峰之前叠加）
uniform sampler2D uStarTex;     // sqrt 编码的线性叠加色（解码：e*e*4）
uniform float uStarH;           // 叠层占首屏高度的比例（0 = 关闭）；采样时把屏幕 uv 映射进叠层贴图
uniform vec3 uStarFeather;      // 叠层四边羽化（上、下、左右）→ 用于让这片区域保持接近合焦（不被散景糊掉）

const float PI  = 3.14159265359;
const float TAU = 6.28318530718;

// 远景贴图在草图背景 bg-h（2047×1152）里的裁切范围：山体带 + 远坡/乳白丝带区
const vec2  TEX_ORIGIN = vec2(0.0, 321.0);
const vec2  TEX_SIZE   = vec2(2047.0, 480.0);

// 本次像素的主峰/远山覆盖率（renderNightSky 里写入，体积云雾据此把云团「挂」在山体上）
float gMtnCover = 0.0;
// 本次像素的星云叠层遮罩（renderNightSky 里写入；>0 = 叠层生效区域 → 压低 CoC 保持清晰）
float gStarMask = 0.0;

// 地平线雾幔的仰角（sin 仰角）分段：下缘渐入 → 薄平台 → 上缘线性减薄到 0
const float VEIL_BOT     = -0.060;
const float VEIL_FULL    = -0.016;
const float VEIL_PLATEAU =  0.016;
const float VEIL_TOP     =  0.090;

// ---- 灯塔与探照灯常量（天空部分全部使用「斜率坐标」：x/z、y/z）----
// 灯塔立在峰脊之后：塔基埋到山脊线以下（TOWER_BOT < 0），主峰剪影随后覆盖上去，
// 形成「山脊在前、灯塔在后」的遮挡关系；可见段比例对齐草图（短塔身 + 宽观景台 + 大灯室）
const float BEACON_AZ    = 0.0;      // 灯塔所在世界方位（正前方）
const float TOWER_LIFT   = 0.0120;   // 整座塔相对山脊线整体上提（让可见段比例与草图一致）
const float TOWER_BOT    = -0.0260;  // 塔基（藏在山脊后面，被山峰遮住）
const float TOWER_TOP    = 0.0345;   // 塔身顶（观景台底）
const float CORBEL_Y0    = 0.0295;   // 观景台下牛腿挑檐的起点
const float DECK_Y0      = 0.0345;   // 观景台底
const float DECK_Y1      = 0.0390;   // 观景台顶
const float DECK_HW      = 0.0200;   // 观景台半宽（薄而宽的圆盘）
const float RAIL_Y1      = 0.0422;   // 观景台护栏顶
const float RAIL_HW      = 0.0182;   // 护栏半宽
const float LANTERN_Y1   = 0.0605;   // 灯室顶（灯房宽大，灯芯在中部）
const float LANTERN_HW   = 0.0104;   // 灯室半宽（上略收）
const float ROOF_Y1      = 0.0670;   // 塔顶（钟形帽尖）
const float ROOF_HW      = 0.0112;   // 塔顶檐口半宽（略外挑）
const float FINIAL_TOP   = 0.0745;   // 尖顶最高点
const float FINIAL_HW    = 0.0012;   // 尖顶细杆半宽
const float FINIAL_BALL_Y = 0.0702;  // 尖顶小球中心
const float FINIAL_BALL_R = 0.0028;  // 尖顶小球半径
const float LAMP_LOCAL_Y = 0.0500;   // 灯芯中心（相对山顶，落在灯室中部）
const float BEAM_TILT    = 0.105;    // 光束上仰角
const float BEAM_PERIOD  = 16.0;     // 旋转一圈用时（秒）
const float BEAM_END     = 400.0;    // 光束建模长度（米）
const float BEAM_DECAY   = 280.0;    // 沿光束的能量衰减尺度（米）
const float BEACON_DIST  = 420.0;    // 灯塔水平距离（米）

// 雪面主光：来自灯塔方向的冷白光，仰角取和「落日金沙」夕阳相同的 0.195；
// 方位略偏右 0.05rad，让反射走廊（雪河）落在画面中线略偏左，对齐草图构图
const float LIGHT_ELEV   = 0.195;
const float LIGHT_AZ     = 0.0;

// ---------------------------------------------------------------------------
// 确定性整数哈希
// ---------------------------------------------------------------------------
uint hashU(uint v) {
  v ^= 0xa3c59ac3u;
  v *= 0x9e3779b9u;
  v ^= v >> 16u;
  v *= 0x9e3779b9u;
  v ^= v >> 16u;
  v *= 0x9e3779b9u;
  return v;
}

float hash1(uint v) {
  return float(hashU(v)) * (1.0 / 4294967296.0);
}

uint hashCell(ivec2 c, uint salt) {
  return hashU(uint(c.x) * 0x8da6b343u ^ uint(c.y) * 0xd8163841u ^ salt);
}

vec2 rnd2(uint seed, uint lane) {
  uint h = (seed ^ lane * 0x9e3779b9u) * 0x85ebca6bu;
  h ^= h >> 16u;
  return vec2(h & 0xffffu, h >> 16u) * (1.0 / 65536.0);
}

// 值噪声 + 解析导数（雪纹扭曲用）
vec3 noiseSlope(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 du = 6.0 * f * (1.0 - f);
  float a = hash1(hashCell(i + 32768, 0u));
  float b = hash1(hashCell(i + ivec2(1, 0) + 32768, 0u));
  float c = hash1(hashCell(i + ivec2(0, 1) + 32768, 0u));
  float d = hash1(hashCell(i + ivec2(1, 1) + 32768, 0u));
  return vec3(
    a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y,
    du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)
  );
}

// 2x2 抖动 Voronoi 晶面查找：得到有机的微晶颗粒，不出现方块拼贴
void voronoiCrystal(vec2 p, uint salt, out uint bestHash, out float bestDist) {
  ivec2 base = ivec2(floor(p));
  vec2 f = fract(p);
  bestDist = 1e9;
  bestHash = 0u;
  for (int dy = 0; dy <= 1; dy++) {
    for (int dx = 0; dx <= 1; dx++) {
      ivec2 cell = base + ivec2(dx, dy) - ivec2(step(f, vec2(0.5)));
      uint h = hashCell(cell, salt);
      vec2 site = vec2(cell) + 0.12 + 0.76 * rnd2(h, 0u);
      vec2 diff = p - site;
      float d2 = dot(diff, diff);
      if (d2 < bestDist) {
        bestDist = d2;
        bestHash = h;
      }
    }
  }
  bestDist = sqrt(bestDist);
}

// ---------------------------------------------------------------------------
// 正交基与 GGX 微表面分布
// ---------------------------------------------------------------------------
mat3 buildTBN(vec3 n) {
  vec3 up = abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t = normalize(cross(up, n));
  vec3 b = cross(n, t);
  return mat3(t, b, n);
}

float ggxD(float ndh, float alpha) {
  float a2 = alpha * alpha;
  float d = ndh * ndh * (a2 - 1.0) + 1.0;
  return a2 / (PI * d * d + 1e-6);
}

float schlickFresnel(float cosTheta, float f0) {
  return f0 + (1.0 - f0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
}

// ===========================================================================
// 一、解析雪丘高度场
//   骨架沿用「落日金沙」：宽幅斜向主雪丘 + 中央 S 形雪谷 + 前景雪浪，
//   保证同一套起伏层次与光带汇聚方式（只把配色与材质换成雪夜）
// ===========================================================================
float snowDuneHeight(vec2 xz) {
  float zPos = max(xz.y, 0.0);
  float warp = 1.25 * sin(xz.x * 0.042 + xz.y * 0.024) + 0.75 * cos(xz.x * 0.028 - xz.y * 0.034 + 1.1);

  // 1) 宽幅斜向主雪丘
  float p1 = xz.x * 0.072 + xz.y * 0.028 + warp * 0.85;
  float r1 = 1.0 - sqrt(sin(p1) * sin(p1) + 0.16);
  float p2 = xz.x * 0.050 - xz.y * 0.032 + warp * 0.52 + 1.4;
  float r2 = 1.0 - sqrt(sin(p2) * sin(p2) + 0.18);
  float macro = 1.28 * r1 + 0.90 * r2;

  float farSmooth = exp(-max(zPos - 24.0, 0.0) * 0.038);

  // 2) S 形雪坡与浅盆：让光河自然汇聚、收窄
  float sCurve = (sin(zPos * 0.14 + 0.55) * 0.175 + cos(zPos * 0.072 - 0.8) * 0.095) * (0.20 + 0.80 * farSmooth);
  float crossSlope = sCurve * xz.x * exp(-abs(xz.x) * 0.048) * (0.50 + 0.50 * smoothstep(0.0, 10.0, zPos));
  float ridgeSpine = 0.44 * sin(xz.x * 0.13 + sin(zPos * 0.095 + 0.6) * 2.05) * farSmooth;

  // 3) 前景与中景的起伏雪浪：让光路自然聚散
  float wPhaseA = xz.x * 0.19 + xz.y * 0.17 + 0.85 * sin(xz.x * 0.09 - xz.y * 0.06);
  float waveA = sin(wPhaseA) + 0.16 * sin(2.0 * wPhaseA + 0.35);
  float waveB = cos(xz.x * 0.27 - xz.y * 0.15 + 0.60 * cos(xz.y * 0.10 + xz.x * 0.09));
  float microSwell = sin(xz.x * 0.44 + xz.y * 0.24 + 0.45 * sin(xz.x * 0.20 - xz.y * 0.14));
  float swells = (0.40 * waveA + 0.26 * waveB + 0.080 * microSwell) * farSmooth;

  float meander = sin(xz.y * 0.028 + 0.4) * 3.6;
  float sideLift = smoothstep(2.8, 19.5, abs(xz.x - meander));
  float nearEase = smoothstep(-2.0, 9.0, xz.y);
  float farGrow = smoothstep(26.0, 145.0, zPos);

  float gentleRise = 0.024 * zPos + 0.000095 * zPos * zPos;
  float h = macro * (mix(0.32, 1.05, sideLift) * (0.40 + 0.60 * nearEase) + farGrow * 0.78)
          + (swells + ridgeSpine * 0.55) * (0.70 + 0.30 * nearEase)
          + crossSlope
          + gentleRise;
  return h;
}

vec3 terrainNormal(vec2 xz, float dist) {
  float eps = max(0.03, dist * 0.0025);
  float hL = snowDuneHeight(xz - vec2(eps, 0.0));
  float hR = snowDuneHeight(xz + vec2(eps, 0.0));
  float hD = snowDuneHeight(xz - vec2(0.0, eps));
  float hU = snowDuneHeight(xz + vec2(0.0, eps));
  return normalize(vec3(hL - hR, 2.0 * eps, hD - hU));
}

// 8 步解析软阴影：夜色下明暗交错的雪丘体积感
float snowSoftShadow(vec3 ro, vec3 lightDir) {
  float res = 1.0;
  float t = 0.45;
  for (int i = 0; i < 8; i++) {
    vec3 p = ro + lightDir * t;
    float h = p.y - snowDuneHeight(p.xz);
    res = min(res, 4.2 * h / t);
    if (res < 0.02) return 0.0;
    t += clamp(h * 0.72, 0.55, 4.5);
    if (t > 28.0) break;
  }
  return clamp(res, 0.0, 1.0);
}

// 距离自适应 84 步高度场步进 + 5 步二分精修，可直达 220m 地平线
float marchHeightfield(vec3 ro, vec3 rd, out float hitDist) {
  float t = 0.15;
  float maxT = 220.0;
  float prevT = t;
  for (int i = 0; i < 84; i++) {
    vec3 p = ro + rd * t;
    float h = p.y - snowDuneHeight(p.xz);
    if (h < 0.004 * t) {
      float lo = prevT;
      float hi = t;
      for (int j = 0; j < 5; j++) {
        float mid = 0.5 * (lo + hi);
        vec3 pm = ro + rd * mid;
        if (pm.y - snowDuneHeight(pm.xz) < 0.0) hi = mid;
        else lo = mid;
      }
      hitDist = 0.5 * (lo + hi);
      return 1.0;
    }
    prevT = t;
    float minStep = 0.10 + 0.032 * t;
    float maxStep = 0.90 + 0.11 * t;
    t += clamp(h * 0.78, minStep, maxStep);
    if (t > maxT) break;
  }
  hitDist = maxT;
  return 0.0;
}

// ===========================================================================
// 二、双层 LOD Voronoi 雪晶：沸腾的冰晶颗粒与星芒闪点
// ===========================================================================
void evalVoronoiGranular(
  vec2 worldUV, vec3 macroNormal, vec3 lightDir, vec3 viewDir, float dist,
  out vec3 granulatedSpec, out vec3 starGlints
) {
  mat3 tbn = buildTBN(macroNormal);
  vec3 halfVec = normalize(lightDir + viewDir);
  vec3 skyHalf = normalize(normalize(vec3(lightDir.x * 0.25, 0.90, lightDir.z * 0.25)) + viewDir);

  vec2 fw = fwidth(worldUV);
  // 各向异性限幅：掠射角下 Voronoi 胞元不会被拉成横向虚线
  float fpMax = max(fw.x, fw.y);
  float fpMin = min(fw.x, fw.y);
  float fp = max(min(fpMax, fpMin * 2.2 + 0.012), 1e-5);
  float contLod = max(log2(fp * 155.0 * 1.05), 0.0);
  float lod0 = floor(contLod);
  float lodF = fract(contLod);

  const float NORMAL_TILT = 0.47;
  float microRough = mix(0.085, 0.032, uSparkle);

  granulatedSpec = vec3(0.0);
  starGlints = vec3(0.0);

  for (int lv = 0; lv < 2; lv++) {
    float weight = (lv == 0) ? (1.0 - lodF) : lodF;
    float scale = 155.0 / exp2(lod0 + float(lv));
    vec2 p = worldUV * scale + ((lv == 1) ? vec2(37.4, 81.9) : vec2(0.0));

    uint vHash;
    float vDist;
    voronoiCrystal(p, 0x2c1b3c6du + uint(lv) * 97u, vHash, vDist);

    vec2 r1 = rnd2(vHash, 1u);
    vec2 r2 = rnd2(vHash, 2u);
    float r3 = hash1(vHash ^ 5u);

    // 1) 有机的 Voronoi 微法线：把镜面高光打碎成闪烁的雪粒
    vec2 grainTilt = (r1 + r2 - 1.0) * NORMAL_TILT;
    vec3 microN = normalize(tbn * normalize(vec3(grainTilt.x, grainTilt.y, 1.0)));

    float ndhGran = max(dot(microN, halfVec), 0.0);
    float ndlGran = max(dot(microN, lightDir), 0.0);
    float granLobe = ggxD(ndhGran, 0.195) * (0.20 + 0.80 * ndlGran);
    float granLobeTight = ggxD(ndhGran, 0.092) * (0.25 + 0.75 * ndlGran);
    granulatedSpec += weight * vec3(granLobe * 0.22 + granLobeTight * 0.19);

    // 2) 晶胞核心处的锐利星芒闪点
    float coreMask = smoothstep(0.46, 0.08, vDist);
    vec2 starTilt = (rnd2(vHash, 3u) + rnd2(vHash, 4u) - 1.0) * (NORMAL_TILT * 1.55);
    vec3 starN = normalize(tbn * normalize(vec3(starTilt.x, starTilt.y, 1.0)));
    float sNdh = max(dot(starN, halfVec), 0.0);
    float spike = ggxD(sNdh, microRough);
    float peak = smoothstep(3.0, 38.0, spike) * spike * 0.25;

    float skyNdh = max(dot(starN, skyHalf), 0.0);
    float skyPeak = smoothstep(8.5, 55.0, ggxD(skyNdh, microRough * 0.85)) * 1.15;

    // 雪晶的冷白高光：偏冰蓝 → 纯白
    vec3 tint = mix(vec3(0.78, 0.88, 1.06), vec3(1.02, 1.04, 1.08), r3);
    starGlints += weight * coreMask * tint * (peak + skyPeak * 0.18);
  }

  starGlints *= exp(-dist * 0.0055);
}

// ===========================================================================
// 三、夜空、雪山剪影、灯塔与旋转的白色探照灯
// ===========================================================================
float farRidgeElev(float az) {
  float a = abs(az);
  // 只在主峰贴图区（|tx|<0.6）以外升起，避免和贴图山脊重影；越往外越成片、越低缓
  float grow = smoothstep(0.58, 0.90, a);
  float base = 0.010 + 0.0030 * sin(az * 2.1 + 0.4);
  // 两侧各是三重退远的缓脊（多重山包叠在一起，没有平顶也没有直角）
  float l1 = 0.019 * exp(-pow((az + 0.76) * 2.4, 2.0));
  float l2 = 0.031 * exp(-pow((az + 1.02) * 2.7, 2.0));
  float l3 = 0.019 * exp(-pow((az + 1.42) * 1.9, 2.0));
  float r1 = 0.016 * exp(-pow((az - 0.78) * 2.5, 2.0));
  float r2 = 0.024 * exp(-pow((az - 1.08) * 2.2, 2.0));
  float r3 = 0.014 * exp(-pow((az - 1.52) * 1.8, 2.0));
  float jag = 0.0022 * sin(az * 13.0 + 0.9) + 0.0012 * sin(az * 27.0 - 0.7);
  return max(base + (l1 + l2 + l3 + r1 + r2 + r3 + jag) * grow, 0.0);
}

float seg(float x, float l, float h) { return clamp(x - l, 0.0, h - l); }

// 雪山剪影（斜率坐标 az=tx）：
//   |az|<0.06 是托着灯塔的圆润峰顶；左翼分段缓降（中间带一级肩台），一直铺到画面左缘；
//   右翼“陡—缓—鞍—远处雪坡平台”，一路降到画面右缘——整座山是一条连贯的雪脊线。
float mountainElev(float az) {
  float a = az - BEACON_AZ;
  float flank;
  if (a < 0.0) {
    float d = -a;
    flank = 0.266 - 0.40 * seg(d, 0.05, 0.10) - 0.80 * seg(d, 0.10, 0.15) - 0.34 * seg(d, 0.15, 0.20)
                  - 0.14 * seg(d, 0.20, 0.26) - 0.24 * seg(d, 0.26, 0.85);
    flank *= 1.0 - smoothstep(0.85, 1.02, d);
  } else {
    flank = 0.266 - 0.31 * seg(a, 0.05, 0.133) - 0.65 * seg(a, 0.133, 0.223) - 0.50 * seg(a, 0.223, 0.283)
                  - 0.29 * seg(a, 0.283, 0.358) - 0.38 * seg(a, 0.358, 0.434) - 0.26 * seg(a, 0.434, 0.524)
                  - 0.085 * seg(a, 0.524, 0.614) - 0.19 * seg(a, 0.614, 0.735) - 0.150 * seg(a, 0.735, 0.886);
    flank = max(flank, 0.021);                          // 远处雪坡平台
    flank *= 1.0 - smoothstep(1.02, 1.16, a);           // 收进画面右缘
  }
  float P = 0.263;
  float x = P - flank;
  float e = P - 0.5 * (x + sqrt(x * x + 0.00009));      // 圆润峰顶（平滑截断）
  // 山脊小起伏（多频叠加，让脊线有岩石感）
  float jag = 0.0018 * sin(az * 23.0 + 0.7) + 0.0009 * sin(az * 49.0 - 1.3);
  jag += 0.0007 * sin(az * 131.0 + 2.1) * smoothstep(0.10, 0.30, abs(a));
  e += jag * exp(-pow(a / 0.35, 2.0)) * smoothstep(0.04, 0.11, abs(a));
  return max(e, 0.0);
}

// ===========================================================================
// v5.5 雪山侵蚀浮雕（主场景主峰）：与星云叠层 v5.4 同一套「侵蚀造山」思路
//   参考 Inigo Quilez《Elevated》/ Hankz__《热门Shader解析06｜高度场步进》：
//   ① 五次插值值噪声 + 解析导数 noiseD5 → vec3(val, ∂x, ∂y)；
//   ② fBM 每 octave 旋转 36.87° 再 ×2.03 + 平移（打破格点轴向对齐）；
//   ③ 导数侵蚀：slope 累积各 octave 梯度，damp = 1/(1 + 1.15·|slope|²)，高阶幅度 × mix(1, damp, erosion)
//      → 陡坡被抹平（崖面）、脊线保留细节 → 在雪山贴图上叠出一层侵蚀岩脊 / 沟壑
// ===========================================================================
vec3 noiseD5(vec2 x) {
  ivec2 i = ivec2(floor(x));
  vec2 f = fract(x);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = hash1(hashCell(i, 91u));
  float b = hash1(hashCell(i + ivec2(1, 0), 91u));
  float c = hash1(hashCell(i + ivec2(0, 1), 91u));
  float d = hash1(hashCell(i + ivec2(1, 1), 91u));
  float k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  return vec3(a + k1 * u.x + k2 * u.y + k4 * u.x * u.y,
              du * vec2(k1 + k4 * u.y, k2 + k4 * u.x));
}

// 侵蚀 fBM：返回 vec3(val, ∂val/∂x≈, ∂val/∂y≈)（按幅度和归一化）
vec3 fbmErode(vec2 p, int oct, float erosion) {
  mat2 R = mat2(0.9537, 0.3007, -0.3007, 0.9537);   // 每 octave 旋转 17.5°（列主序）——保持坡向拉长的各向异性
  float amp = 1.0, sum = 0.0, norm = 0.0;
  vec2 slope = vec2(0.0), grad = vec2(0.0);
  for (int i = 0; i < oct; i++) {
    vec3 n = noiseD5(p);
    slope += n.yz;
    float damp = 1.0 / (1.0 + dot(slope, slope) * 1.15);
    float w = mix(1.0, damp, erosion);
    sum += amp * n.x * w;
    grad += amp * w * n.yz;                    // 近似梯度（不含 damp 的导数，视觉等价）
    norm += amp; amp *= 0.5;
    p = R * p * 2.03 + vec2(3.1, 1.7);
  }
  return vec3(sum, grad) / norm;
}

// 把侵蚀浮雕叠到雪山贴图色上：按坡度分「缓坡积雪 / 陡坡暗岩」，并按光照方向出明暗
//   采样坐标跟着山形走：F = 从峰顶向外的顺坡方向、U = 等高线方向（横向细密、纵向拉长 → 沿坡放射的岩脊 / 冲沟）
vec3 snowErodedShade(vec3 col, float tx, float ty, float mElev) {
  float w = smoothstep(0.010, 0.055, ty);      // 山脚以下（贴图下半的远雪原 / 丝带）不叠
  if (w <= 0.001) return col;
  vec2 P = vec2(tx, ty - 0.266);                // 相对峰顶（mountainElev 峰位 ≈ (0, 0.266)）
  vec2 F = normalize(vec2(tx, P.y) + vec2(1e-4, 0.0));   // 顺坡向下（从峰顶向外放射）
  vec2 U = vec2(-F.y, F.x);                     // 沿等高线
  float u = dot(P, U) * 30.0;
  float v = dot(P, F) * 7.5;
  u += (fbmErode(vec2(u * 0.22, v * 0.30) + 11.0, 2, 0.6).x - 0.36) * 9.0;   // 冲沟轻微弯曲，不是直线
  vec3 ev = fbmErode(vec2(u, v), 3, 0.9);
  vec2 gl = ev.yz * vec2(30.0, 7.5) * 0.95;    // 局部梯度（u 等高线向、v 顺坡向）
  vec2 g = U * gl.x + F * gl.y;                 // → 斜率空间 (tx, ty) 梯度
  vec3 nr = normalize(vec3(-g.x, -g.y, 1.0));
  float lit = clamp(dot(nr, normalize(vec3(-0.42, 0.58, 0.70))), 0.0, 1.0);
  // 成片出现：有的坡面被侵蚀出沟壑、有的坡面仍是平滑雪被
  float patchK = smoothstep(0.24, 0.44, fbmErode(vec2(tx * 4.0, ty * 5.0), 2, 0.7).x);
  w *= 0.62 + 0.38 * patchK;
  float steep = length(g);
  float snow = 1.0 - smoothstep(0.30, 1.05, steep);    // 缓坡挂雪、陡坡露暗岩
  float shade = mix(0.66, 1.38, smoothstep(0.18, 0.82, lit));
  vec3 outc = col * mix(1.0, shade, w);
  outc += vec3(0.024, 0.034, 0.056) * (snow * smoothstep(0.40, 0.95, lit) * w);
  return outc;
}

// 单一藏蓝色系渐变：地平线略亮，越往天顶越深
vec3 nightSkyGradient(float az, float elev) {
  vec3 hor = vec3(0.040, 0.066, 0.150);
  vec3 mid = vec3(0.026, 0.044, 0.106);
  vec3 top = vec3(0.019, 0.030, 0.070);
  vec3 sky = mix(hor, mid, smoothstep(-0.01, 0.20, elev));
  sky = mix(sky, top, smoothstep(0.14, 0.62, elev));
  // 两侧低空稍亮一点（画面边缘的天空更亮）
  sky += vec3(0.007, 0.012, 0.026) * smoothstep(0.05, 0.60, abs(az)) * smoothstep(0.42, 0.02, elev);
  // 主峰背后极弱的冷色大气光（保持“单一颜色过渡”，不成光团）
  float halo = exp(-az * az * 3.8) * exp(-pow((elev - 0.09) * 4.4, 2.0));
  sky += vec3(0.007, 0.014, 0.032) * halo;
  return sky;
}

// 斜率坐标 → 草图背景 bg-h（2047×1152）像素。
// 等比映射：缩放只跟视口宽度走（s = 宽/2047 px），山脊锚在固定的仰角高度（ndcY≈0.389 ↔ bg 352）——
// 这样任何宽高比下，远景贴图都按同一比例、同一构图铺满整个画面宽度（不会两侧露白/露出程序化山）
vec2 slopeToBg(float tx, float ty) {
  const float FY = 0.024992;                 // 参考视角 camFwd.y
  float denom = 1.0 + FY * ty;
  float ndcX = 1.65 * tx / denom;
  float ndcY = 1.65 * (ty - FY) / denom;
  float aspect = max(0.98, uResolution.x / uResolution.y);
  float bgX = (0.5 + 0.5 * ndcX / aspect) * 2047.0;
  float bgY = 352.2 + (2047.0 / aspect) * (0.19425 - 0.5 * ndcY);
  return vec2(bgX, bgY);
}

// 把「显示色」反推回 HDR：与 composite.frag 的 ACES → 中调提亮 → 线性化 链路互逆，
// 使贴图走完整合成管线后在默认参数下还原成素材本色（曝光滑块仍统一驱动整个场景）
vec3 inverseSnowDisplay(vec3 srgbLinear) {
  // 反中调提亮：y = mix(l, l^0.86, 0.48)
  vec3 target = srgbLinear;
  vec3 l = target;
  for (int i = 0; i < 5; i++) {
    vec3 lifted = clamp(mix(l, pow(max(l, vec3(0.0)), vec3(0.86)), 0.48), 0.0, 1.0);
    l = max(l - (lifted - target) * 0.70, vec3(0.0));
  }
  // 反 ACES Filmic：回到 mapped 空间 → 逐通道反解有理曲线 → 回到场景线性光
  mat3 M1 = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  mat3 M2 = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  vec3 mapped = inverse(M2) * clamp(l, 0.0, 0.995);
  vec3 qa = 1.0 - 0.983729 * mapped;
  vec3 qb = 0.0245786 - 0.432951 * mapped;
  vec3 qc = -(0.000090537 + 0.238081 * mapped);
  vec3 curveInv = max((-qb + sqrt(max(qb * qb - 4.0 * qa * qc, 0.0))) / (2.0 * qa), 0.0);
  vec3 hdr = inverse(M1) * curveInv;
  return max(hdr / 1.08, vec3(0.0));
}

// 把世界向量投影到屏幕 ndc（与主相机完全一致的针孔投影）
vec2 projectToNdc(vec3 w, vec3 camRight, vec3 camUp, vec3 camFwd, float focal) {
  float dz = dot(w, camFwd);
  return focal * vec2(dot(w, camRight), dot(w, camUp)) / max(dz, 1e-3);
}

// 白色探照灯：两束绕竖轴旋转的光锥。3D 光束在针孔相机里仍然是直线段：
// 把灯芯与光束远端投影到 ndc，像素到线段的距离决定横向衰减，越远越宽越淡。
vec3 addBeacons(vec3 col, vec2 ndc, vec3 camPos, vec3 camRight, vec3 camUp, vec3 camFwd, float focal, float theta) {
  float lampSlope = mountainElev(BEACON_AZ) + TOWER_LIFT + LAMP_LOCAL_Y;
  vec3 lampPos = vec3(BEACON_AZ, lampSlope, 1.0) * BEACON_DIST;
  vec3 wL = lampPos - camPos;
  vec2 a = projectToNdc(wL, camRight, camUp, camFwd, focal);
  vec3 beamCol = vec3(0.87, 0.93, 1.00);   // 白光，微微偏冷
  vec3 toCamN = normalize(camPos - lampPos);
  float sum = 0.0;
  for (int b = 0; b < 2; b++) {
    float ang = theta + float(b) * PI;
    vec3 axis = normalize(vec3(cos(BEAM_TILT) * sin(ang), sin(BEAM_TILT), cos(BEAM_TILT) * cos(ang)));
    // 光束正对镜头时（heading→1）它在屏幕上的投影会退化成一根通天光柱（像渲染错误）：
    // 让光束本体随对准程度淡出，能量改由灯芯的爆闪光晕承接（探照灯扫过镜头的一瞬）
    float heading = max(dot(axis, toCamN), 0.0);
    float headFade = 1.0 - 0.88 * smoothstep(0.68, 0.990, heading);
    vec3 wE = lampPos + axis * BEAM_END - camPos;
    if (dot(wE, camFwd) > 8.0) {
      vec2 e = projectToNdc(wE, camRight, camUp, camFwd, focal);
      vec2 ab = e - a;
      float L2 = dot(ab, ab);
      if (L2 > 1e-7) {
        float t = clamp(dot(ndc - a, ab) / L2, 0.0, 1.0);
        vec2 c = a + ab * t;
        float d = length(ndc - c);
        float s = t * BEAM_END;
        float rad = 1.7 + s * 0.036;                    // 光锥世界半径（收窄扩散角，远端不再糊成宽光幕）
        float dist = length(wL + axis * s);
        float w = focal * rad / max(dist, 1.0);         // 当前截面的屏幕半宽（ndc）
        float x = (d * d) / (w * w);
        float g = exp(-x * 1.55) + 0.28 * exp(-x * 0.36);
        float fade = exp(-s / BEAM_DECAY) * (1.0 - smoothstep(BEAM_END * 0.72, BEAM_END, s)) * smoothstep(0.0, 4.0, s);
        fade *= 1.0 + 3.2 * exp(-s / 20.0);            // 近灯端更亮，向外渐隐
        fade *= headFade;
        sum += g * fade * (0.55 + 0.45 * exp(-s / 60.0));
      }
    }
  }
  return col + beamCol * sum * 0.205;
}

// ---- 雾气工具：三倍频柔和雾噪声（值噪声叠加）& 贴地漂移的雾幔 ----
float mistNoise(vec2 p) {
  float n = noiseSlope(p).x * 0.58;
  n += noiseSlope(p * 2.03 + vec2(11.7, 5.3)).x * 0.28;
  n += noiseSlope(p * 4.11 + vec2(3.1, 17.9)).x * 0.14;
  return n;
}

// 云雾团噪声：两级域扭曲的 fbm（大团翻涌 + 中频起伏 + 细碎絮边）。
// 先让两层低频 mistNoise 把坐标扭出团块弧度，再叠四倍频值噪声——
// 出来的是一团团有体积感的软云，而不是均匀的线性雾纱
float fogBillow(vec2 p) {
  vec2 w = vec2(mistNoise(p * 0.55 + vec2(0.0, 2.3)),
                mistNoise(p * 0.55 + vec2(4.1, -1.7)));
  vec2 q = p * 1.55 + (w - 0.5) * 2.6;
  float n = noiseSlope(q).x * 0.50;
  n += noiseSlope(q * 2.07 + vec2(5.3, 1.9)).x * 0.27;
  n += noiseSlope(q * 4.21 + vec2(-1.7, 7.4)).x * 0.15;
  n += noiseSlope(q * 8.40 + vec2(3.3, -4.1)).x * 0.08;
  return n;
}

// 一层贴着雪面漂移的雾幔：把视线打到高度 planeY 的水平面上，取随风流动的雾噪声
// 返回 0..1 的雾浓度；近处（<1m）与极远处自然淡出，只在雪丘之间成片流动
float mistSheet(vec3 ro, vec3 rd, float planeY, float scale, vec2 flow, float lo, float hi) {
  if (rd.y > -0.006) return 0.0;
  float t = (planeY - ro.y) / rd.y;
  if (t <= 0.2) return 0.0;
  vec2 p = (ro.xz + rd.xz * t) * scale + flow;
  float n = mistNoise(p);
  // 顺风拉丝的细纹：让雾幔不是一层均匀的纱，而是有一缕缕被风吹散的边缘
  float wisp = noiseSlope(vec2(p.x * 4.4, p.y * 1.25)).x;
  n += (wisp - 0.5) * 0.20;
  float a = smoothstep(lo, hi, n);
  float fade = exp(-t * 0.026) * smoothstep(0.9, 3.4, t);
  return a * fade;
}

// 底层风雾：贴着雪面被风吹着跑的一层低雾。噪声沿风向拉长（顺风成条、横向成丝），
// 向前景连续推进——画面底部能看见一缕缕雾丝从雪面上横扫而过
float lowWindMist(vec3 ro, vec3 rd, float planeY, vec2 flow, float near0, float near1, float lo, float hi) {
  if (rd.y > -0.006) return 0.0;
  float t = (planeY - ro.y) / rd.y;
  if (t <= 0.1) return 0.0;
  vec2 q = ro.xz + rd.xz * t;
  vec2 wd = normalize(vec2(0.90, -0.36));
  vec2 wp = vec2(dot(q, wd), dot(q, vec2(-wd.y, wd.x)));
  float n1 = noiseSlope(vec2(wp.x * 0.040, wp.y * 0.36) + flow).x;
  float n2 = noiseSlope(vec2(wp.x * 0.105, wp.y * 0.82) + flow * 1.9 + vec2(5.0, 13.0)).x;
  float n3 = noiseSlope(vec2(wp.x * 0.021, wp.y * 0.15) + flow * 0.45 + vec2(17.0, 3.0)).x;
  float n = n1 * 0.44 + n2 * 0.26 + n3 * 0.30;
  float a = smoothstep(lo, hi, n);
  float fade = exp(-t * 0.042) * smoothstep(near0, near1, t);
  return a * fade;
}

// 近景散落霜晶：与宏观法线朝向无关的随机碎闪，让左右两侧雪坡上也铺满霜点
// （这些亮点进入散景通道后会化成一颗颗失焦的圆形光斑）
float frostGlint(vec2 xz) {
  float c1 = noiseSlope(xz * 40.0 + vec2(3.7, 1.3)).x;
  float c2 = noiseSlope(xz * 63.0 + vec2(-2.1, 7.9)).x;
  float tw = 0.66 + 0.34 * sin(uTime * 1.6 + xz.x * 3.1 + xz.y * 2.7 + c2 * 18.0);
  return (pow(c1, 9.0) * 1.25 + pow(c2, 12.0) * 1.05) * tw;
}

vec3 renderNightSky(vec3 rd, vec2 ndc, vec3 camPos, vec3 camRight, vec3 camUp, vec3 camFwd, float focal) {
  float theta = PI * 0.5 + uTime * (TAU / BEAM_PERIOD);

  float azAtan = atan(rd.x, rd.z);
  float elevGrad = rd.y / max(rd.z, 0.16);
  vec3 col = nightSkyGradient(azAtan, elevGrad);

  // --- 首屏上半区星云叠层（逆世界）：星云 / 星海 / 星座连线 / 倒悬山体 ---
  //   在这里（夜空底色之后、光束 / 灯塔 / 主峰剪影 / 灯芯之前）叠加：
  //   之后 addBeacons 的白色光束加色、塔身与主峰的 mix 遮盖都会自然压在它上面 →
  //   整套效果永远位于灯塔光束与远景山峰「之后」，不会穿模压过光束或山体。
  gStarMask = 0.0;
  if (uStarH > 0.001) {
    vec2 suv = vec2(gl_FragCoord.x / uResolution.x, 1.0 - gl_FragCoord.y / uResolution.y);
    suv.y /= uStarH;
    if (suv.y < 0.9995) {
      vec3 enc = texture(uStarTex, vec2(suv.x, suv.y)).rgb;
      col += enc * enc * 4.0;                 // 解码 sqrt 编码的线性色（CMAX = 4.0）
      // 与叠层合成同款的四边羽化 → 交给 CoC：该区域保持接近合焦，星点 / 等高线 / 倒悬山体不被散景糊成半透明雾团
      // 顶部 featherTop = 0 时不羽化（v5.1 山脉顶到网页最顶端）
      float mt = uStarFeather.x > 0.0005 ? smoothstep(0.0, uStarFeather.x, suv.y) : 1.0;
      float mb = 1.0 - smoothstep(1.0 - uStarFeather.y, 1.0, suv.y);
      float ml = smoothstep(0.0, max(0.02, uStarFeather.z), suv.x);
      float mr = 1.0 - smoothstep(1.0 - max(0.02, uStarFeather.z), 1.0, suv.x);
      gStarMask = mt * mb * ml * mr;
    }
  }

  // 天空剪影使用斜率坐标：屏幕位置与针孔投影完全一致
  bool front = rd.z > 0.06;
  float tx = front ? rd.x / rd.z : 0.0;
  float ty = front ? rd.y / rd.z : -1.0;
  gMtnCover = 0.0;

  // --- 远山余脉：两侧低矮的山脊（仅在没有远景贴图时作为程序化退路；有贴图时由贴图铺满全宽）---
  if (front && uMountainReady < 0.5) {
    float rFar = farRidgeElev(tx);
    float farMask = smoothstep(rFar + 0.0130, rFar - 0.0105, ty);
    float farGrad = smoothstep(rFar + 0.008, rFar - 0.055, ty);
    vec3 farCol = mix(vec3(0.024, 0.038, 0.078), vec3(0.036, 0.052, 0.098), farGrad);
    farCol = mix(farCol, col, 0.24);
    col = mix(col, farCol, farMask * 0.92);
  }

  // --- 旋转的白色光束（先画在天空上，稍后被主峰剪影遮住 → 像是绕到山后）---
  col = addBeacons(col, ndc, camPos, camRight, camUp, camFwd, focal, theta);

  if (front) {
    // --- 山顶灯塔（先画，藏在山脊之后）---
    //   灯塔立在峰脊后面：塔基埋进山脊线以下（TOWER_BOT 为负），紧接着主峰剪影覆盖上来，
    //   塔身下半段被山脊遮住，只露出山脊线以上的短塔身与灯室 —— 「山脊在前、灯塔在后」的纵深关系
    float eBase = mountainElev(BEACON_AZ) + TOWER_LIFT;
    vec2 p = vec2(tx - BEACON_AZ, ty - eBase);
    // 灯塔在景深之外：整座塔按光圈 uAperture 柔化边缘（像镜头失焦的黑色剪影，而非硬边贴纸）
    float soft = 0.0009 + uAperture * 0.050;

    // 塔身：下粗上细、略内收的弧线（下段埋在山脊后）
    float tT = clamp((p.y - TOWER_BOT) / (TOWER_TOP - TOWER_BOT), 0.0, 1.0);
    float towerHalf = mix(0.0168, 0.0134, pow(tT, 0.80));
    float dTower = max(abs(p.x) - towerHalf, max(TOWER_BOT - p.y, p.y - TOWER_TOP));

    // 牛腿挑檐：从塔顶向两侧斜挑出去托住观景台（让观景台不再像一根横插的黑棍）
    float corbT = clamp((p.y - CORBEL_Y0) / max(TOWER_TOP - CORBEL_Y0, 1e-4), 0.0, 1.0);
    float corbelHalf = mix(0.0126, DECK_HW - 0.0008, corbT * corbT);
    float dCorbel = max(abs(p.x) - corbelHalf, max(CORBEL_Y0 - p.y, p.y - TOWER_TOP));

    // 观景台：薄而宽的一圈圆盘
    vec2 deckC = vec2(0.0, 0.5 * (DECK_Y0 + DECK_Y1));
    vec2 deckH = vec2(DECK_HW, 0.5 * (DECK_Y1 - DECK_Y0));
    vec2 deckD = abs(p - deckC) - deckH;
    float dDeck = max(deckD.x, deckD.y);

    // 观景台护栏：台面上立起的一圈薄栏板
    vec2 railC = vec2(0.0, 0.5 * (DECK_Y1 + RAIL_Y1));
    vec2 railH = vec2(RAIL_HW, 0.5 * (RAIL_Y1 - DECK_Y1));
    vec2 railD = abs(p - railC) - railH;
    float dRail = max(railD.x, railD.y);

    // 灯室：比观景台窄一圈的灯房（上略收）
    float lanT = clamp((p.y - DECK_Y1) / max(LANTERN_Y1 - DECK_Y1, 1e-4), 0.0, 1.0);
    float lanHalf = mix(LANTERN_HW * 1.10, LANTERN_HW, lanT);
    float dLantern = max(abs(p.x) - lanHalf, max(DECK_Y1 - p.y, p.y - LANTERN_Y1));

    // 塔顶：微微外挑檐口的钟形帽，向下圆润过渡、向上收成尖
    float roofT = clamp((p.y - LANTERN_Y1) / max(ROOF_Y1 - LANTERN_Y1, 1e-4), 0.0, 1.0);
    float roofHalf = ROOF_HW * pow(1.0 - roofT, 0.80) + ROOF_HW * 0.10 * (1.0 - smoothstep(0.0, 0.22, roofT));
    float dRoof = max(abs(p.x) - roofHalf, max(LANTERN_Y1 - p.y, p.y - ROOF_Y1));

    // 尖顶：细杆 + 小圆球
    vec2 rodC = vec2(0.0, 0.5 * (ROOF_Y1 + FINIAL_TOP));
    vec2 rodH = vec2(FINIAL_HW, 0.5 * (FINIAL_TOP - ROOF_Y1));
    vec2 rodD = abs(p - rodC) - rodH;
    float dRod = max(rodD.x, rodD.y);
    float dBall = length(p - vec2(0.0, FINIAL_BALL_Y)) - FINIAL_BALL_R;

    // 所有部件先取并集再做一次柔边：整座塔作为一个失焦的黑色剪影
    float dBody = min(min(dTower, dCorbel), min(min(dDeck, dRail), min(min(dLantern, dRoof), min(dRod, dBall))));
    float bodyMask = 1.0 - smoothstep(-soft, soft, dBody);
    col = mix(col, vec3(0.0), bodyMask);                 // 全黑剪影 + 虚焦柔边

    // --- 中央主峰剪影（后画：盖在塔基之上 → 灯塔站在峰脊后面，塔基被山脊遮住）---
    float mElev = mountainElev(tx);
    vec3 mCol;
    float mMask;
    if (uMountainReady > 0.5) {
      // --- 远景雪山：采样 mountain.png（草图山体带 + 逐列检测并清洗过的真实山脊 alpha 蒙版）---
      vec2 bg = slopeToBg(tx, ty);
      vec2 muvR = (bg - TEX_ORIGIN) / TEX_SIZE;
      // 贴图范围之外必须把蒙版收成 0：不能只靠 clamp 采样——否则贴图边缘那一行像素会被
      // 无限拉长铺满整个下方画面（竖屏 / 抬头时尤其明显，形成一条条竖向光幕）。
      // 窄屏（竖屏）时整张贴图都会入画：下缘 & 左右各留一段长渐隐，让山脚慢慢融进云海，
      // 不出现一条硬切的「贴纸边」；宽屏时下缘本来就被近景雪丘挡住，只留很窄的收边
      float narrow = 1.0 - smoothstep(0.92, 1.32, uResolution.x / uResolution.y);
      float xEdge = mix(0.018, 0.060, narrow);
      float yBot = mix(0.975, 0.74, narrow);
      float mEdge = smoothstep(0.0, xEdge, muvR.x) * smoothstep(1.0, 1.0 - xEdge, muvR.x)
                  * smoothstep(0.0, 0.022, muvR.y) * smoothstep(1.0, yBot, muvR.y);
      vec2 muv = clamp(muvR, vec2(0.002), vec2(0.998));
      vec4 texM = texture(uMountainTex, muv);                 // SRGB8_ALPHA8 纹理：硬件已把 RGB 解码成线性光
      mCol = inverseSnowDisplay(texM.rgb);                    // 反推回 HDR → 合成后还原素材本色
      mCol = snowErodedShade(mCol, tx, ty, mElev);            // v5.5：叠一层程序化侵蚀浮雕（岩脊 / 沟壑 / 缓坡积雪）
      // 贴图本身已带草图的雾感（山脚有雾带、两侧远脊退远变淡），这里不再额外压暗，
      // 整幅远景（含左右远脊）保持统一柔度，再交给画面末尾的雾层统一罩雾
      mMask = texM.a * mEdge;                                 // 山脊边缘的 2px 羽化已烘在 alpha 里
    } else {
      // --- 程序化山体（贴图未就绪时的退路）---
      mMask = smoothstep(mElev + 0.0026, mElev - 0.0020, ty);
      float inner = clamp(ty / max(mElev, 0.04), 0.0, 1.0);       // 0 山脚 → 1 峰顶
      float side = smoothstep(-0.55, 0.45, tx);
      mCol = mix(vec3(0.017, 0.026, 0.056), vec3(0.054, 0.072, 0.138), smoothstep(0.08, 0.92, inner));
      mCol *= 0.82 + 0.28 * side;
      float st1 = sin((tx + 0.55 * ty) * 60.0 + 2.0 * sin((tx - 0.42 * ty) * 13.0 + 0.8));
      float st2 = sin((tx - 0.68 * ty) * 104.0 + 1.4 * sin((tx + 0.30 * ty) * 21.0));
      float blotch = sin(tx * 17.0 + 2.2 * sin(ty * 21.0 + tx * 6.0)) * sin(ty * 29.0 - tx * 8.0 + 1.7 * sin(tx * 14.0));
      float texMask = smoothstep(0.06, 0.40, inner) * (1.0 - smoothstep(0.82, 0.97, inner));
      mCol += vec3(0.0068, 0.0108, 0.0210) * (0.62 * st1 + 0.38 * st2) * texMask;
      mCol += vec3(0.0052, 0.0080, 0.0158) * blotch * texMask;
      mCol += vec3(0.016, 0.024, 0.044) * smoothstep(0.55, 0.95, inner) * (0.45 + 0.55 * st1);
      float footFade = smoothstep(0.095, 0.010, ty);
      mCol = mix(mCol, vec3(0.026, 0.040, 0.086), footFade * 0.88);
    }
    col = mix(col, mCol, mMask);
    gMtnCover = mMask;
  }

  // ---- 白色灯芯与失焦光球（在屏幕空间里，与光束起点严格重合）----
  float lampSlope = mountainElev(BEACON_AZ) + TOWER_LIFT + LAMP_LOCAL_Y;
  vec3 lampPos = vec3(BEACON_AZ, lampSlope, 1.0) * BEACON_DIST;
  vec2 lampNdc = projectToNdc(lampPos - camPos, camRight, camUp, camFwd, focal);
  float dl = length(ndc - lampNdc);
  float face = pow(max(0.5 - 0.5 * cos(theta), 0.0), 3.0);
  float glowPulse = 0.88 + 0.12 * face;                  // 光束朝向镜头时灯芯略亮
  // 失焦的灯：饱和的白色光球（椭圆感来自像素宽高比）+ 贴身强光晕 + 向外渐散的柔光
  vec2 orbD = (ndc - lampNdc) * vec2(1.0, 1.14);
  float orb = smoothstep(0.0170, 0.0098, length(orbD));
  float core = smoothstep(0.0074, 0.0026, dl);
  float haloA = exp(-dl * 74.0);
  float haloB = exp(-dl * 25.0);
  float haloC = exp(-dl * 10.5);                        // 雾里被散射开的一圈大柔光
  col += vec3(1.18, 1.01, 0.81) * (orb * 12.0 + core * 7.0 + haloA * 0.90 * glowPulse + haloB * 0.21 * glowPulse + haloC * 0.052 * glowPulse);
  // 光束正扫过镜头的一瞬（face→1）：灯芯周围轻轻晕开一圈镜头辉光（克制，不抢画面）
  col += vec3(0.97, 0.99, 1.00) * face * (0.030 * exp(-dl * 11.0) + 0.010 * exp(-dl * 4.2));

  return col;
}

// ===========================================================================
// 四、主渲染：相机微幅滑行 → 步进雪丘 → 夜色雪丘着色 → 夜雾 → 输出 HDR + CoC
// ===========================================================================
vec4 renderSnowBeacon(vec2 fragCoord) {
  // 相机在雪丘间呼吸式滑行（与「落日金沙」同一条云台轨迹）：真实视差驱动雪晶闪动
  float phase = uTime * 0.34;
  float baseX = sin(phase) * 0.65;
  float glideZ = (cos(phase) - 1.0) * 0.52;
  float groundY = snowDuneHeight(vec2(baseX, glideZ));
  vec3 camPos = vec3(baseX, groundY + 1.58, glideZ);
  vec3 camFwd = normalize(vec3(sin(uCamYaw), 0.045 + uCamPitch, cos(uCamYaw)));
  vec3 camRight = normalize(cross(vec3(0.0, 1.0, 0.0), camFwd));
  vec3 camUp = cross(camFwd, camRight);
  float focal = 1.65;

  // 雪面主光：灯塔方向的冷白光
  vec3 lightDir = normalize(vec3(
    sin(LIGHT_AZ) * cos(LIGHT_ELEV),
    sin(LIGHT_ELEV),
    cos(LIGHT_AZ) * cos(LIGHT_ELEV)
  ));

  vec2 ndc = (2.0 * fragCoord - uResolution) / uResolution.y;
  // 偏轴取景，让雪晶、灯芯、光锥和山峰保持相同的透视。
  ndc += 2.0 * vec2(-uFraming.x * uResolution.x / uResolution.y, uFraming.y);
  vec3 rayDir = normalize(camRight * ndc.x + camUp * ndc.y + camFwd * focal);

  float hitDist = 220.0;
  float hit = marchHeightfield(camPos, rayDir, hitDist);
  vec3 skyCol = renderNightSky(rayDir, ndc, camPos, camRight, camUp, camFwd, focal);

  // （山脚/山腰的团状云雾在画面末尾按斜率坐标叠加：fogBillow 域扭曲云团 + 风推动 -> 见下方「体积云雾」块）

  vec3 hdrColor = skyCol;

  if (hit > 0.5) {
    vec3 pos = camPos + rayDir * hitDist;
    vec3 macroN = terrainNormal(pos.xz, hitDist);
    vec3 viewDir = -rayDir;

    // 表面微细节：风蚀雪纹只在命中点求值一次
    vec3 normal = macroN;
    float ripFade = exp(-hitDist * 0.024);
    float driftFade = exp(-hitDist * 0.020);
    float driftX = 0.100 * sin(pos.z * 0.26 + sin(pos.x * 0.18) * 1.1)
                 + 0.058 * cos(pos.z * 0.44 - pos.x * 0.21 + 0.9);
    float driftZ = 0.055 * cos(pos.z * 0.34 + pos.x * 0.16 + 0.7 * sin(pos.x * 0.14 - pos.z * 0.12))
                 + 0.030 * sin(pos.z * 0.62 - pos.x * 0.28);
    vec3 driftOff = vec3(driftX, 0.0, driftZ) * driftFade;

    float warpN = noiseSlope(pos.xz * 0.26).x * 3.6;
    float rPhase = pos.z * 5.0 + pos.x * 2.2 + warpN;
    vec3 rOff = vec3(cos(rPhase) * 0.020, 0.0, cos(rPhase) * 0.030) * ripFade;

    // 近景霜晶颗粒：一层高频微法线给雪面铺上细碎的「雪粒感」（草图中近处雪坡的颗粒质感）
    float grainFade = exp(-hitDist * 0.115);
    vec3 grainN = noiseSlope(pos.xz * 13.0);
    vec3 gOff = vec3(grainN.y, 0.0, grainN.z) * (0.10 * grainFade);
    normal = normalize(macroN + driftOff + rOff + gOff);

    float ndv = max(dot(normal, viewDir), 0.0);
    float fresnel = schlickFresnel(ndv, 0.04);

    // 雪晶微闪（前景 12m 内 2 次旋转超采样，更远处 1 次）
    vec3 granSpecSum;
    vec3 starGlintSum;
    if (hitDist < 12.0) {
      vec2 dPosDx = dFdx(pos.xz);
      vec2 dPosDy = dFdy(pos.xz);
      vec3 gSpecA, gStarA, gSpecB, gStarB;
      evalVoronoiGranular(pos.xz - dPosDx * 0.22 - dPosDy * 0.30, normal, lightDir, viewDir, hitDist, gSpecA, gStarA);
      evalVoronoiGranular(pos.xz + dPosDx * 0.22 + dPosDy * 0.30, normal, lightDir, viewDir, hitDist, gSpecB, gStarB);
      granSpecSum = 0.5 * (gSpecA + gSpecB);
      starGlintSum = 0.5 * (gStarA + gStarB);
    } else {
      evalVoronoiGranular(pos.xz, normal, lightDir, viewDir, hitDist, granSpecSum, starGlintSum);
    }

    // ---- 夜色雪丘：深蓝暗部 + 冷白受光，叠 8 步软阴影读出起伏 ----
    float duneShadow = snowSoftShadow(pos + normal * 0.06, lightDir);
    vec3 crossLight = normalize(vec3(lightDir.x + 0.44, lightDir.y + 0.26, lightDir.z));
    float wrapNdl = clamp(dot(normal, lightDir) * 0.52 + 0.48, 0.0, 1.0);
    float reliefNdl = clamp(dot(normal, crossLight) * 0.58 + 0.42, 0.0, 1.0);
    float slopeShade = pow(mix(wrapNdl, reliefNdl, 0.48), 1.48);
    float litTerm = slopeShade * (0.28 + 0.72 * duneShadow);

    // 远处夜色更沉：中景随距离压暗，只留近景与雪河发亮（对照草图的明暗分布）
    float farDim = mix(0.26, 1.0, exp(-max(hitDist - 4.4, 0.0) * 0.23));
    vec3 deepSnowShadow = vec3(0.007, 0.011, 0.028);
    vec3 coolSnowLit = vec3(0.062, 0.082, 0.130);
    vec3 diffuse = mix(deepSnowShadow, coolSnowLit, litTerm) * farDim;
    diffuse += vec3(0.010, 0.015, 0.030) * (0.35 + 0.65 * normal.y) * mix(0.35, 1.0, farDim);

    // 近景雪面：贴着镜头的雪被雪河与夜空反光照亮，并浮出草图中那种发灰的颗粒雪地
    float nearLift = smoothstep(8.5, 1.8, hitDist);
    float nearGrain = noiseSlope(pos.xz * 34.0).x;
    diffuse += vec3(0.085, 0.108, 0.155) * nearLift * (0.45 + 0.55 * duneShadow) * (0.50 + 1.00 * nearGrain);
    // 密密的细雪粒：近景雪面上的一层碎亮（比散景光斑小一个量级）
    float speck = pow(noiseSlope(pos.xz * 52.0).x, 3.0);
    diffuse += vec3(0.40, 0.52, 0.82) * speck * nearLift * (0.35 + 0.65 * duneShadow) * 0.55;

    float lightForward = pow(max(dot(rayDir, lightDir), 0.0), 2.5);
    // 雪丘脊线上的一层冷白丝绒边光
    float rim = pow(1.0 - ndv, 2.4) * (0.20 + 0.80 * lightForward) * (0.35 + 0.65 * duneShadow);
    vec3 rimGlow = vec3(0.52, 0.66, 0.98) * rim * 0.46 * mix(0.45, 1.0, farDim);

    // 夜光雪河：迎光反射走廊里雪晶最密，越远越窄越淡（像草图里一条向山脚收细的光带）
    float nearGranFade = smoothstep(105.0, 26.0, hitDist);
    float farSheenFade = smoothstep(175.0, 48.0, hitDist);
    vec3 halfVecSnow = normalize(lightDir + viewDir);
    float farSilkySheen = ggxD(max(dot(normal, halfVecSnow), 0.0), 0.26) * 0.20 * (1.0 - nearGranFade) * farSheenFade;

    float corridorRaw = pow(max(dot(reflect(rayDir, normal), lightDir), 0.0), 2.6);
    float corridor = 0.42 + 2.55 * corridorRaw;
    float riverCore = smoothstep(0.16, 0.62, corridorRaw);
    float corridorBin = 0.10 + 0.90 * riverCore;
    float riverNearFade = smoothstep(1.4, 3.8, hitDist);
    float riverMask = (0.42 + 0.58 * fresnel) * smoothstep(-0.34, 0.16, dot(normal, lightDir))
                    * (0.38 + 0.62 * duneShadow) * corridorBin * riverNearFade;
    float riverDistFade = exp(-max(hitDist - 6.0, 0.0) * 0.028);

    vec3 iceRiver = vec3(0.62, 0.74, 0.98) * (granSpecSum * (0.24 * farSheenFade + 0.76 * nearGranFade) + vec3(farSilkySheen))
                  * riverMask * (1.0 + 0.68 * uGlintIntensity) * 1.42 * riverDistFade;

    vec3 stars = starGlintSum * (0.18 * farSheenFade + 0.82 * nearGranFade) * corridor * corridorBin * uGlintIntensity * 1.85
               * (0.40 + 0.60 * duneShadow) * riverDistFade * (0.40 + 0.60 * riverNearFade);

    // 近景整片雪面的细碎霜晶：贴镜头的雪地上铺开成一片银蓝碎闪（远处由雪河自己散开）
    float fieldFade = exp(-hitDist * 0.150);
    vec3 fieldIce = vec3(0.70, 0.82, 1.00) * (granSpecSum * 0.95 + starGlintSum * 0.95 * uGlintIntensity)
                  * fieldFade * (0.25 + 0.75 * smoothstep(-0.12, 0.30, dot(normal, lightDir)));

    // 左右两侧雪坡的散落霜晶：不挑法线朝向的碎闪，越近越密——经散景通道后变成失焦光斑
    float sideZone = smoothstep(11.0, 1.0, hitDist);
    float sideGlint = frostGlint(pos.xz);
    vec3 frostIce = vec3(0.80, 0.90, 1.06) * sideGlint * sideZone * 3.6
                  * (0.55 + 0.45 * duneShadow) * (0.55 + 0.45 * uGlintIntensity)
                  * (1.0 - 0.55 * corridorBin * riverNearFade);     // 雪河正中间已经够亮，两侧为主

    hdrColor = diffuse + rimGlow + iceRiver + stars + fieldIce + frostIce;

    // 风吹雪：贴着雪面掠过的细长雪烟（顺风拉丝、随风速向画面右侧飘走，像沙丘上的流沙）
    {
      vec2 wDir = normalize(vec2(0.94, -0.34));
      vec2 wPerp = vec2(-wDir.y, wDir.x);
      vec2 wp = vec2(dot(pos.xz, wDir), dot(pos.xz, wPerp));
      float spinN = noiseSlope(vec2(wp.x * 0.045 - uTime * 0.20, wp.y * 0.60)).x * 0.60
                  + noiseSlope(vec2(wp.x * 0.11 - uTime * 0.36, wp.y * 1.25 + 7.0)).x * 0.40;
      float spinA = smoothstep(0.52, 0.84, spinN);
      float spinFade = smoothstep(2.6, 8.0, hitDist) * exp(-hitDist * 0.030);
      vec3 spinCol = mix(vec3(0.052, 0.068, 0.104), vec3(0.095, 0.120, 0.170), corridorRaw);
      hdrColor += spinCol * spinA * spinFade * (0.45 + 0.55 * duneShadow) * (0.60 + 0.55 * uGlintIntensity);
    }

    // 夜色大气透视：远景丝滑融进夜空，地平线没有硬切口；雾密度随贴地雾团成片起伏
    float fogBank = mistNoise(pos.xz * 0.048 + vec2(uTime * 0.030, -uTime * 0.012));
    float bankAmt = smoothstep(0.38, 0.72, fogBank);
    float distFog = 1.0 - exp(-hitDist * 0.0145 * (0.62 + 1.05 * bankAmt));
    float horizonFade = smoothstep(75.0, 205.0, hitDist);
    vec3 nightHaze = vec3(0.010, 0.017, 0.042) + vec3(0.016, 0.026, 0.052) * lightForward;
    nightHaze += vec3(0.016, 0.023, 0.042) * bankAmt;
    vec3 haze = mix(nightHaze, skyCol, smoothstep(42.0, 165.0, hitDist) * 0.90);
    hdrColor = mix(hdrColor, haze, distFog * 0.90);
    hdrColor = mix(hdrColor, skyCol, horizonFade);

    // 远景（>14m 渐入到 34m 完全接管）：改用贴图下半部自带的暗色远坡与乳白丝带，
    // 近景实时雪丘在 14~34m 之间与它交叉淡化，融为一体
    if (uMountainReady > 0.5 && rayDir.z > 0.05) {
      vec2 bgT = slopeToBg(rayDir.x / rayDir.z, rayDir.y / rayDir.z);
      vec2 uvT = (bgT - TEX_ORIGIN) / TEX_SIZE;
      float edgeX = smoothstep(0.0, 0.05, uvT.x) * smoothstep(1.0, 0.95, uvT.x);
      float edgeY = smoothstep(0.0, 0.03, uvT.y) * smoothstep(1.0, 0.955, uvT.y);
      float fb = smoothstep(9.0, 24.0, hitDist) * edgeX * edgeY;
      if (fb > 0.001) {
        vec4 farT = texture(uMountainTex, clamp(uvT, vec2(0.002), vec2(0.998)));
        vec3 farCol = inverseSnowDisplay(farT.rgb);
        hdrColor = mix(hdrColor, farCol, fb);
      }
    }
  }

  // ---- 贴地雾幔：两层不同高度/尺度的雾在雪丘之间缓缓漂移，被灯塔方向的天光染成银蓝 ----
  {
    vec2 wind = normalize(vec2(0.90, -0.36));
    float t = uTime;
    float a1 = mistSheet(camPos, rayDir, camPos.y - 0.40, 0.080,
                         wind * t * 0.050 + vec2(0.0, 3.0), 0.40, 0.67);
    float a2 = mistSheet(camPos, rayDir, camPos.y - 0.95, 0.140,
                         wind * t * 0.105 + vec2(9.0, 1.0), 0.44, 0.72);
    // 底层风雾：贴近雪面的低雾被风吹着向画面右侧跑（底部一缕缕横扫的雾丝）
    float a3 = lowWindMist(camPos, rayDir, camPos.y - 1.06,
                           vec2(t * 0.085, t * 0.018) + vec2(2.0, 0.0), 0.50, 1.75, 0.415, 0.64);
    float a4 = lowWindMist(camPos, rayDir, camPos.y - 0.78,
                           vec2(t * 0.060, t * 0.012) + vec2(7.0, 4.0), 0.42, 1.5, 0.45, 0.67);
    float lowA = clamp(a3 * 0.72 + a4 * 0.52, 0.0, 0.62);
    float mistA = clamp(1.0 - (1.0 - a1 * 0.62) * (1.0 - a2 * 0.50)
                            * (1.0 - lowA), 0.0, 0.80);
    if (mistA > 0.001) {
      float azR = atan(rayDir.x, rayDir.z);
      float swath = exp(-azR * azR * 2.6);                      // 灯塔正下方的雾被灯光映亮
      vec3 mistCol = vec3(0.032, 0.046, 0.085) + skyCol * 0.24
                   + vec3(0.045, 0.060, 0.095) * swath
                   + vec3(0.012, 0.016, 0.024) * lowA;          // 底层风雾略亮一点，读得出流动的雾丝
      hdrColor = mix(hdrColor, mistCol, mistA);
    }
  }

  // ---- 体积云雾（参考图式的柔软团状云雾）：山脚雾海 + 山腰翻涌云团 + 高处飘散雾丝 ----
  //   与山体共用斜率坐标 (tx,ty)：雾是「山前」的一层介质——山脚被浓雾吞没，山腰被大团云
  //   翻涌缠绕，山脊与灯塔从云里露出来；整体被风推着向画面右侧流动（带阵风起伏）。
  //   全宽同一套雾系（不按方位角截断），左右两侧远山与主峰罩在同一片雾里；贴脸近景不罩雾
  {
    bool frontF = rayDir.z > 0.06;
    float txF = frontF ? rayDir.x / rayDir.z : 0.0;
    float tyF = frontF ? rayDir.y / rayDir.z : -1.0;
    float depthW = (hit > 0.5) ? smoothstep(11.0, 36.0, hitDist) : 1.0;   // 贴脸的近景雪面不罩雾
    if (frontF && depthW > 0.001) {
      float t = uTime;
      // 风：向右吹，风速带阵风起伏（位移单调增、时快时慢）
      float wind = t * 0.055 + 0.22 * sin(t * 0.25);
      float windHi = t * 0.088 + 0.30 * sin(t * 0.31 + 0.8);
      float azF = atan(rayDir.x, rayDir.z);
      float glow = exp(-azF * azF * 2.4);                // 灯塔正下方的雾被灯光/雪光映亮
      float mtnW = smoothstep(0.0, 0.65, gMtnCover);     // 云团挂在山体上：山脊以上自然散成薄纱

      // --- L1 山脚雾海：自雪面尽头升起的浓雾，顶缘被大团云噪推挤成蓬松起伏 ---
      float seaN = fogBillow(vec2(txF * 3.1 - wind * 0.60, tyF * 7.6));
      float seaBig = mistNoise(vec2(txF * 1.7 - wind * 0.45, 3.1)) - 0.5;
      float seaTop = 0.062 + 0.075 * seaBig + 0.058 * (seaN - 0.52);   // 雾海顶缘抬到山脚：云雾托住山体、吞没贴图下缘
      float seaEdge = tyF - seaTop;                      // <0 在雾里，>0 在雾上
      float seaA = smoothstep(0.030, -0.022, seaEdge);   // 蓬松顶缘（羽化约 17px）
      seaA *= 0.78 + 0.30 * smoothstep(0.03, -0.06, tyF); // 越贴地越厚
      seaA *= 0.70 + 0.50 * (seaN - 0.40);                // 雾体本身有浓淡团块
      seaA = clamp(seaA, 0.0, 0.96);
      float seaRim = exp(-pow((seaEdge + 0.020) / 0.026, 2.0));   // 雾海顶缘被雪光打亮的亮边
      float seaShade = clamp(0.46 + 1.55 * (seaN - 0.44) + 0.26 * smoothstep(0.02, -0.06, tyF) + 0.55 * seaRim, 0.0, 1.0);
      vec3 seaCol = mix(vec3(0.0408, 0.0619, 0.1202), vec3(0.1150, 0.1660, 0.3000), seaShade);   // 雾腹(34,48,76) → 雾顶受光(~82,102,140)
      seaCol += vec3(0.0400, 0.0520, 0.0800) * glow * (0.35 + 0.65 * seaShade);

      // --- L2 山腰翻涌云团：横向拉长的大团云挂在半山腰，向右翻滚爬升，山脊从云隙露出 ---
      float midWin = exp(-pow((tyF - 0.108) / 0.062, 2.0));
      float midN = fogBillow(vec2(txF * 2.7 - wind * 0.95, (tyF - 0.108) * 7.8 - wind * 0.10));
      float midStreak = noiseSlope(vec2(txF * 6.0 - windHi * 2.4, tyF * 40.0)).x;   // 顺风拉长的云丝
      float midN2 = midN + 0.10 * (midStreak - 0.5);
      float midA = smoothstep(0.47, 0.70, midN2) * midWin * mix(0.25, 1.0, mtnW) * 0.85;
      float midShade = clamp(0.20 + 1.75 * (midN2 - 0.38), 0.0, 1.0);
      vec3 midCol = mix(vec3(0.0550, 0.0800, 0.1500), vec3(0.1450, 0.2100, 0.3800), midShade);   // 云腹 → 云顶亮边
      midCol += vec3(0.0450, 0.0580, 0.0900) * glow * (0.35 + 0.65 * midShade);

      // --- L3 高处雾丝：贴着山肩与塔基飘过的薄云，更碎更快，给山脊罩一层流动的纱 ---
      float hiWin = exp(-pow((tyF - 0.188) / 0.046, 2.0));
      float hiN = fogBillow(vec2(txF * 4.6 - windHi * 1.25, (tyF - 0.188) * 16.0 - windHi * 0.14));
      float hiStreak = noiseSlope(vec2(txF * 8.5 - windHi * 3.4, tyF * 70.0)).x;
      float hiA = smoothstep(0.52, 0.78, hiN + 0.12 * (hiStreak - 0.5)) * hiWin * mix(0.02, 1.0, mtnW) * 0.38;
      vec3 hiCol = vec3(0.0900, 0.1260, 0.2280) + vec3(0.0400, 0.0500, 0.0760) * glow;

      // 由远到近叠上去：高层雾丝 → 山腰云团 → 山脚雾海
      hdrColor = mix(hdrColor, hiCol, clamp(hiA * depthW, 0.0, 0.60));
      hdrColor = mix(hdrColor, midCol, clamp(midA * depthW, 0.0, 0.90));
      hdrColor = mix(hdrColor, seaCol, seaA * depthW);
    }
  }

  // 带符号弥散圆：近景为负、远处为正，写入 Alpha 交给散景通道
  float cocRaw = ((hitDist - uFocusDist) / max(hitDist, 0.45)) * uAperture;
  // 近景两侧雪坡再补一点近摄虚化（越靠画面左右越虚），让两侧的霜点也化成失焦光斑
  float sideBoost = 1.0 + 0.70 * smoothstep(0.30, 1.20, abs(ndc.x));
  // 远景（山体、远脊、雾带）同样带一点镜头外柔化，和贴图山体的柔度看齐
  float farBoost = 1.0 + 1.10 * smoothstep(16.0, 60.0, hitDist);
  float cocAdj = (cocRaw < 0.0) ? cocRaw * sideBoost : cocRaw * farBoost;
  // 星云叠层区域：按遮罩把虚化量压到接近合焦（羽化边平滑过渡回原有天空虚化）→ 星点 / 等高线保持清晰锐利
  cocAdj *= 1.0 - 0.95 * gStarMask * (1.0 - step(0.5, hit));
  float signedCoc = clamp(cocAdj, -1.0, 1.0);
  return vec4(max(hdrColor, vec3(0.0)), signedCoc);
}

void main() {
  fragColor = renderSnowBeacon(gl_FragCoord.xy);
}