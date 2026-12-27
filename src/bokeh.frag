#version 300 es
precision highp float;

// ============================================================================
// 落日金沙 · Sunset Sand — Pass 2 半分辨率散景（64 点 Shirley 同心圆盘）
//   输入：Pass 1 的 HDR 颜色 + 带符号 CoC (Alpha)
//   输出：半分辨率散景 HDR，Alpha 记录等效模糊半径
// ============================================================================

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSceneTex;
uniform vec2 uResolution;
uniform float uMaxBokehRadius; // 以屏幕高度为单位的 UV 半径，如 0.024

const float PI = 3.14159265359;

// Shirley 同心映射：[0,1]² → 单位圆盘
vec2 concentricDisk(vec2 unitSquare) {
  float x = 2.0 * unitSquare.x - 1.0;
  float y = 2.0 * unitSquare.y - 1.0;
  if (x == 0.0 && y == 0.0) {
    return vec2(0.0);
  }
  float radius;
  float angle;
  if (x * x > y * y) {
    radius = x;
    angle = PI * 0.25 * (y / x);
  } else {
    radius = y;
    angle = PI * 0.5 - PI * 0.25 * (x / y);
  }
  return vec2(cos(angle), sin(angle)) * radius;
}

float blurOf(float lens) {
  return clamp(abs(lens), 0.0001, 1.0) * uMaxBokehRadius;
}

// 深度感知防串色权重：避免清晰前景的光渗进虚化背景
float dofWeight(float centerBlur, float centerLens, float tapBlur, float tapLens) {
  float w = (tapLens < centerLens) ? (tapBlur / max(uMaxBokehRadius, 1e-4) * 3.5) : 1.0;
  if (!(centerBlur > tapBlur + 0.0022)) w = 1.0;
  return clamp(w, 0.0, 1.0);
}

void main() {
  float aspect = uResolution.x / uResolution.y;
  vec4 center = textureLod(uSceneTex, vUv, 0.0);
  float centerLens = center.a;
  float centerBlur = blurOf(centerLens);

  // 半分辨率 8×8 = 64 点 Shirley 同心圆盘，与 Pass 3 的 3×3 精修配对
  vec4 total = vec4(0.0);
  float totalWeight = 0.0;

  float gatherR = max(centerBlur, uMaxBokehRadius * 0.16);
  const int GRID = 8;
  for (int row = 0; row < GRID; row++) {
    for (int col = 0; col < GRID; col++) {
      vec2 diskPos = concentricDisk((vec2(float(col), float(row)) + 0.5) / float(GRID));
      float tapDist = length(diskPos) * gatherR;
      vec2 sampleUv = vUv + vec2(diskPos.x / aspect, diskPos.y) * gatherR;
      if (any(lessThan(sampleUv, vec2(0.0))) || any(greaterThan(sampleUv, vec2(1.0)))) continue;

      float tapLens = textureLod(uSceneTex, sampleUv, 0.0).a;
      float tapBlur = blurOf(tapLens);

      float effectiveR = (tapLens < centerLens) ? tapBlur : min(tapBlur, centerBlur);
      float feather = max(uMaxBokehRadius * 0.07, 0.0010);
      float cover = smoothstep(tapDist - feather, tapDist + feather, effectiveR);
      if (cover <= 0.0001) continue;

      float w = cover * dofWeight(centerBlur, centerLens, tapBlur, tapLens);
      // 按取景半径平滑匹配 mip，最大的远处光斑也保持无环纹的玻璃质感
      float lod = clamp(effectiveR * 52.0, 0.0, 1.75);
      vec3 tapRgb = textureLod(uSceneTex, sampleUv, lod).rgb;

      total += vec4(tapRgb, tapBlur) * w;
      totalWeight += w;
    }
  }

  if (totalWeight > 1e-6) {
    vec4 blurred = total / totalWeight;
    float focusBlend = smoothstep(0.0004, 0.0028, max(centerBlur, blurred.a));
    fragColor = vec4(mix(center.rgb, blurred.rgb, focusBlend), blurred.a);
  } else {
    fragColor = vec4(center.rgb, centerBlur);
  }
}