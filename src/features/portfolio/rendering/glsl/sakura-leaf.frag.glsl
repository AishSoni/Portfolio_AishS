varying vec2 vUv;
varying float vFade;
uniform float uGlow;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float edge = length(vec2(p.x * 1.65, p.y));
  float heart = (1.0 - smoothstep(0.49, 0.69, edge))
    * (1.0 - smoothstep(0.41, 0.65, p.y) * (1.0 - smoothstep(0.0, 0.20, abs(p.x))));
  float haze = (1.0 - smoothstep(0.25, 0.99, length(p))) * 0.36 * uGlow;
  float alpha = max(heart * 0.94, haze) * vFade;
  if (alpha < 0.004) discard;
  vec3 pink = mix(vec3(0.96, 0.21, 0.44), vec3(1.0, 0.62, 0.76), heart);
  gl_FragColor = vec4(pink, alpha);
  #include <colorspace_fragment>
  // The existing bloom prefilter reads emission from the surface attachment.
  surface = vec4(0.5, 0.5, 1.0, alpha * 0.33 * uGlow);
}
