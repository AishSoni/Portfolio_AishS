uniform float uFxTime;
uniform float uFxWindStrength;
uniform vec3 uFxWindDir;
uniform vec3 uFxPetalCenter;
attribute vec4 aSeed;
attribute float aPhase;
varying vec2 vUv;
varying float vFade;
varying float vTint;

void main() {
  float time = uFxTime;
  float speed = 0.55 + aSeed.w * 0.75;
  float fall = fract(aSeed.y - time * speed * 0.055);
  vec3 base = uFxPetalCenter + vec3((aSeed.x - 0.5) * 7.2, -1.5 + fall * 5.2, (aSeed.z - 0.5) * 5.6);

  // Each petal drifts in a loose loop rather than travelling outside the courtyard.
  float gust = sin(time * 0.55 + aPhase) * 0.65 + 0.25 * sin(time * 1.4 + aPhase * 2.7);
  float wind = 0.75 + uFxWindStrength * 14.0;
  base.x += uFxWindDir.x * gust * wind + sin(time * 1.15 + aPhase * 3.1) * 0.24;
  base.z += uFxWindDir.z * gust * wind + cos(time * 0.95 + aPhase * 2.1) * 0.24;
  base.y += sin(time * 0.9 + aPhase * 4.0) * 0.10;

  float spin = sin(time * (1.2 + aSeed.w) + aPhase * 5.0);
  float size = 0.042 + 0.032 * aSeed.w;
  vec2 corner = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * position.xy;
  corner.x *= 0.72;
  vec4 viewCenter = viewMatrix * vec4(base, 1.0);
  viewCenter.xy += corner * size;
  gl_Position = projectionMatrix * viewCenter;
  vUv = uv;
  vTint = aSeed.w;
  vFade = smoothstep(0.0, 0.12, fall) * (1.0 - smoothstep(0.88, 1.0, fall));
}
