uniform sampler2D uInput, uSurface;
uniform vec2 uStep;
uniform bool uExtract;
uniform float uThreshold, uKnee;
varying vec2 vUv;

vec3 tap(vec2 uv) {
  vec3 color = texture2D(uInput, uv).rgb;
  if (!uExtract) return color;
  float emission = texture2D(uSurface, uv).b;
  return color * smoothstep(uThreshold, uThreshold + max(uKnee, 0.001), emission);
}

void main() {
  vec3 glow = tap(vUv) * 0.227027;
  glow += (tap(vUv + uStep * 1.384615) + tap(vUv - uStep * 1.384615)) * 0.316216;
  glow += (tap(vUv + uStep * 3.230769) + tap(vUv - uStep * 3.230769)) * 0.070270;
  gl_FragColor = vec4(glow, 1.0);
}
