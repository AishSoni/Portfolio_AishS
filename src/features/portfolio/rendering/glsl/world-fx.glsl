varying vec3 vFxWorldPos;
varying vec3 vFxWorldNormal;
varying float vFxSway;

uniform float uFxTime;
uniform float uFxDappleStrength;
uniform float uFxDappleScale;
uniform float uFxDappleRadius;
uniform vec3 uFxDappleU;
uniform vec3 uFxDappleV;
uniform vec3 uFxDappleCenter;
uniform vec3 uFxDappleWarm;
uniform vec3 uFxScreenCenter;
uniform vec3 uFxScreenNormal;
uniform vec3 uFxScreenRight;
uniform vec3 uFxScreenUp;
uniform vec2 uFxScreenHalf;
uniform vec3 uFxScreenColor;
uniform float uFxScreenRadius;

float fxHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float fxNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fxHash(cell), fxHash(cell + vec2(1.0, 0.0)), f.x),
    mix(fxHash(cell + vec2(0.0, 1.0)), fxHash(cell + vec2(1.0, 1.0)), f.x), f.y);
}

float fxDappleMask(vec3 worldPos) {
  if (uFxDappleStrength <= 0.0) return 0.0;
  float distanceToKiosk = distance(worldPos, uFxDappleCenter);
  float area = 1.0 - smoothstep(uFxDappleRadius * 0.55, uFxDappleRadius, distanceToKiosk);
  if (area <= 0.0) return 0.0;
  // Project along the sun direction so the moving leaf shadows stay on the world in wind.
  vec2 uv = vec2(dot(worldPos, uFxDappleU), dot(worldPos, uFxDappleV)) * uFxDappleScale;
  uv += vec2(0.055, 0.035) * uFxTime;
  float broad = fxNoise(uv * 0.62 + vec2(4.1, 1.7));
  float detail = fxNoise(uv * 1.63 + vec2(9.2, 3.4) + vec2(0.02, 0.03) * uFxTime);
  float pattern = broad * 0.68 + detail * 0.32;
  return smoothstep(0.46, 0.67, pattern) * area;
}

vec3 fxScreenSpill(vec3 worldPos, vec3 worldNormal) {
  if (dot(uFxScreenColor, vec3(1.0)) <= 0.0001) return vec3(0.0);
  vec3 rel = worldPos - uFxScreenCenter;
  float planeDistance = dot(rel, uFxScreenNormal);
  if (planeDistance < -0.06) return vec3(0.0);
  vec2 planar = vec2(dot(rel, uFxScreenRight), dot(rel, uFxScreenUp));
  vec2 outside = max(abs(planar) - uFxScreenHalf, vec2(0.0));
  float distanceToRect = length(vec3(outside, max(planeDistance, 0.0)));
  float falloff = smoothstep(uFxScreenRadius, 0.0, distanceToRect);
  falloff *= falloff;
  vec3 toLight = -rel;
  float facing = smoothstep(-0.35, 0.35, dot(normalize(worldNormal + vec3(0.0, 0.0001, 0.0)), normalize(toLight + vec3(0.0, 0.0001, 0.0))));
  float front = smoothstep(-0.06, 0.10, planeDistance);
  return uFxScreenColor * (falloff * facing * front);
}
