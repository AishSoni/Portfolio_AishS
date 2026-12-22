varying vec2 vUv;
varying float vFade;
varying float vTint;
uniform vec3 uFxPetalColor;
uniform vec3 uFxPetalAccent;
uniform float uFxPetalAmount;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  // A soft notched petal silhouette, cut procedurally so no atlas draw is needed.
  float lobe = length(vec2(abs(p.x) - 0.22, p.y - 0.10));
  float body = 1.0 - smoothstep(0.36, 0.52, lobe);
  float base = 1.0 - smoothstep(0.16, 0.42, length(vec2(p.x, p.y + 0.38)));
  float petal = clamp(max(body, base * 0.9), 0.0, 1.0);
  petal *= smoothstep(-0.86, -0.45, p.y) * (1.0 - smoothstep(0.72, 0.98, abs(p.x)));
  if (petal < 0.02) discard;
  vec3 color = mix(uFxPetalColor, uFxPetalAccent, vTint * 0.22);
  color *= 0.86 + 0.22 * (1.0 - p.y * 0.5);
  float alpha = petal * vFade * clamp(uFxPetalAmount, 0.0, 1.0) * 0.92;
  gl_FragColor = vec4(color, alpha);
  surface = vec4(0.0);
}
