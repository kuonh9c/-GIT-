#version 300 es
precision highp float;

// ============================================================================
// 落日金沙 · Sunset Sand — Pass 3 半分辨率散景精修（3×3 深度加权）
//   抹平大光斑内部的采样颗粒，同时保持对焦边缘锐利；
//   顺带把超过阈值的 HDR 能量写进 Alpha，供合成通道做多尺度 Bloom。
// ============================================================================

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uBokehTex;   // Pass 2 输出（rgb = 散景 HDR，a = 模糊半径）
uniform sampler2D uSceneTex;   // Pass 1 输出（a = 带符号镜头深度）
uniform vec2 uResolution;
uniform float uMaxBokehRadius;
uniform float uBloomThreshold;

float dofWeight(float centerBlur, float centerLens, float tapBlur, float tapLens) {
  float w = (tapLens < centerLens) ? (tapBlur / max(uMaxBokehRadius, 1e-4) * 3.5) : 1.0;
  if (!(centerBlur > tapBlur + 0.0022)) w = 1.0;
  return clamp(w, 0.0, 1.0);
}

vec3 refineBokeh3x3(vec2 uv) {
  float aspect = uResolution.x / uResolution.y;
  vec4 center = textureLod(uBokehTex, uv, 0.0);
  float cLens = textureLod(uSceneTex, uv, 0.0).a;
  vec3 totalRgb = vec3(0.0);
  float totalWeight = 0.0;
  float stepR = center.a * 0.105;
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      vec2 off = vec2(float(dx) / aspect, float(dy)) * stepR;
      vec2 suv = clamp(uv + off, 0.001, 0.999);
      vec4 nb = textureLod(uBokehTex, suv, 0.0);
      float nbLens = textureLod(uSceneTex, suv, 0.0).a;
      float w = dofWeight(center.a, cLens, nb.a, nbLens);
      totalRgb += nb.rgb * w;
      totalWeight += w;
    }
  }
  return totalRgb / max(totalWeight, 1e-6);
}

void main() {
  vec3 col = refineBokeh3x3(vUv);
  // 把阈值化后的 HDR Bloom 能量存入 Alpha
  vec3 excess = max(col - vec3(uBloomThreshold), vec3(0.0));
  float bloomLum = dot(excess, vec3(0.2126, 0.7152, 0.0722));
  fragColor = vec4(col, bloomLum);
}