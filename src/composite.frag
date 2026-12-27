#version 300 es
precision highp float;

// ============================================================================
// 落日金沙 · Sunset Sand — Pass 4 合成
//   全分辨率焦带 × 半分辨率散景融合 → 径向色散 → 多尺度平滑 Bloom
//   → 暗角 → ACES 色调映射 → 中调提亮曲线 → sRGB
// ============================================================================

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uBaseTex;    // Pass 1 清晰 HDR（全分辨率，带 mip）
uniform sampler2D uBokehTex;   // Pass 3 精修散景 HDR（半分辨率，带 mip）
uniform vec2 uResolution;
uniform float uBloomStrength;
uniform float uBloomThreshold;
uniform float uChromaticAberration;
uniform float uExposure;

vec3 extractBright(vec3 hdr, float threshold) {
  float lum = dot(hdr, vec3(0.2126, 0.7152, 0.0722));
  float knee = threshold * 0.45;
  float soft = clamp(lum - threshold + knee, 0.0, 2.0 * knee);
  soft = (soft * soft) / (4.0 * knee + 1e-5);
  float contrib = max(lum - threshold, soft) / max(lum, 1e-5);
  return hdr * contrib;
}

// 平滑的径向色散：画面外缘的镜头彩虹边（散景光斑上尤其明显）
vec3 sampleWithChromatic(sampler2D tex, vec2 uv, float strength) {
  vec3 base = textureLod(tex, uv, 0.0).rgb;
  if (strength <= 0.0001) return base;
  vec2 towardCenter = vec2(0.5) - uv;
  float red = 0.0;
  float blue = 0.0;
  for (int i = 0; i < 6; i++) {
    float disp = (float(i) * 2.0 + 0.5) * 0.00032 * strength;
    red += textureLod(tex, clamp(uv - towardCenter * disp, 0.001, 0.999), 0.0).r;
    blue += textureLod(tex, clamp(uv + towardCenter * disp, 0.001, 0.999), 0.0).b;
  }
  return vec3(red / 6.0, base.g, blue / 6.0);
}

// 按 1 纹素步长做 3×3 帐篷滤波 → 丝滑无网格的多尺度 Bloom
vec3 sampleSmoothMipBloom(sampler2D tex, vec2 uv, float mipLevel, float threshold) {
  vec2 d = (exp2(mipLevel) / uResolution) * 1.05;
  vec3 c  = extractBright(textureLod(tex, uv, mipLevel).rgb, threshold);
  vec3 n  = extractBright(textureLod(tex, clamp(uv + vec2(0.0,  d.y), 0.002, 0.998), mipLevel).rgb, threshold);
  vec3 s  = extractBright(textureLod(tex, clamp(uv + vec2(0.0, -d.y), 0.002, 0.998), mipLevel).rgb, threshold);
  vec3 e  = extractBright(textureLod(tex, clamp(uv + vec2( d.x, 0.0), 0.002, 0.998), mipLevel).rgb, threshold);
  vec3 w  = extractBright(textureLod(tex, clamp(uv + vec2(-d.x, 0.0), 0.002, 0.998), mipLevel).rgb, threshold);
  vec3 ne = extractBright(textureLod(tex, clamp(uv + vec2( d.x,  d.y), 0.002, 0.998), mipLevel).rgb, threshold);
  vec3 nw = extractBright(textureLod(tex, clamp(uv + vec2(-d.x,  d.y), 0.002, 0.998), mipLevel).rgb, threshold);
  vec3 se = extractBright(textureLod(tex, clamp(uv + vec2( d.x, -d.y), 0.002, 0.998), mipLevel).rgb, threshold);
  vec3 sw = extractBright(textureLod(tex, clamp(uv + vec2(-d.x, -d.y), 0.002, 0.998), mipLevel).rgb, threshold);
  return (c * 4.0 + (n + s + e + w) * 2.0 + (ne + nw + se + sw)) * (1.0 / 16.0);
}

// 细腻的大气 Wide Bloom：只用高 mip，避免把锐利的小闪点抹成白色胖团
vec3 sampleMultiScaleBloom(sampler2D tex, vec2 uv) {
  vec3 b2 = sampleSmoothMipBloom(tex, uv, 3.4, uBloomThreshold);
  vec3 b3 = sampleSmoothMipBloom(tex, uv, 4.8, uBloomThreshold * 0.90);
  vec3 b4 = sampleSmoothMipBloom(tex, uv, 6.0, uBloomThreshold * 0.80);
  return b2 * 0.32 + b3 * 0.36 + b4 * 0.30;
}

// ACES Filmic 色调映射
vec3 acesToneMap(vec3 color) {
  color = max(color, vec3(0.0));
  vec3 a = vec3(
    dot(vec3(0.59719, 0.35458, 0.04823), color),
    dot(vec3(0.07600, 0.90834, 0.01566), color),
    dot(vec3(0.02840, 0.13383, 0.83777), color)
  );
  vec3 mapped = (a * (a + 0.0245786) - 0.000090537) / (a * (0.983729 * a + 0.432951) + 0.238081);
  return clamp(vec3(
    dot(vec3( 1.60475, -0.53108, -0.07367), mapped),
    dot(vec3(-0.10208,  1.10813, -0.00605), mapped),
    dot(vec3(-0.00327, -0.07276,  1.07602), mapped)
  ), 0.0, 1.0);
}

vec3 linearToSrgb(vec3 c) {
  return mix(
    1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055,
    c * 12.92,
    lessThanEqual(c, vec3(0.0031308))
  );
}

void main() {
  vec2 sampleUv = vUv;
  float caEff = uChromaticAberration;

  // 全分辨率对焦带 + 半分辨率奶油散景：焦内保持 100% 锐利，焦外自然过渡成圆形光斑
  float cocAbs = abs(textureLod(uBaseTex, sampleUv, 0.0).a);
  float bokehBlend = smoothstep(0.025, 0.16, cocAbs);
  vec3 sharpHdr = sampleWithChromatic(uBaseTex, sampleUv, caEff * 0.5);
  vec3 bokehHdr = sampleWithChromatic(uBokehTex, sampleUv, caEff);
  vec3 hdrScene = mix(sharpHdr, bokehHdr, bokehBlend);
  vec3 bloom = sampleMultiScaleBloom(uBokehTex, sampleUv);

  vec3 finalHdr = (hdrScene + bloom * uBloomStrength) * uExposure;

  // 轻微的光学暗角，让外缘的散景保持明亮通透
  vec2 centered = sampleUv - 0.5;
  float vignette = 1.0 - dot(centered, centered) * 0.11;
  finalHdr *= vignette;

  vec3 ldr = acesToneMap(finalHdr);
  // 中调提亮曲线：托起暖金中间调，同时压住高光肩部
  ldr = clamp(mix(ldr, pow(max(ldr, vec3(0.0)), vec3(0.86)), 0.48), 0.0, 1.0);
  vec3 srgb = linearToSrgb(ldr);
  // 1 LSB 抖动：打散暗部大面积平滑渐变（雾、夜空）里的 8bit 色阶带
  vec2 dq = gl_FragCoord.xy;
  float dn1 = fract(sin(dot(dq, vec2(12.9898, 78.233))) * 43758.5453);
  float dn2 = fract(sin(dot(dq + vec2(17.0, 31.0), vec2(12.9898, 78.233))) * 43758.5453123);
  srgb += (dn1 - dn2) * (1.0 / 255.0);

  fragColor = vec4(srgb, 1.0);
}