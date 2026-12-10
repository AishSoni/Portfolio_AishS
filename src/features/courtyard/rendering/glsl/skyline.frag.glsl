uniform sampler2D uMask;
uniform vec3 uPalette[4];
uniform vec2 uTransitions[3];
uniform vec2 uThresholds, uBottomFade, uSun;
uniform vec3 uWarm, uCool;
uniform float uOpacity, uRimWeight, uRootHaze;
uniform bool uSourceAlpha;
varying vec3 vWorld;
varying vec2 vMaskUv;
layout(location = 1) out vec4 surface;

void main() {
  vec4 mask = texture2D(uMask, vMaskUv);
  float tone = mask.r;
  float coverage = uSourceAlpha ? mask.a : smoothstep(uThresholds.x, uThresholds.y, tone);
  float fade = smoothstep(uBottomFade.x, uBottomFade.y, 1.0 - vMaskUv.y);
  vec3 color = mix(uPalette[0], uPalette[1], smoothstep(uTransitions[0].x, uTransitions[0].y, tone));
  color = mix(color, uPalette[2], smoothstep(uTransitions[1].x, uTransitions[1].y, tone));
  color = mix(color, uPalette[3], smoothstep(uTransitions[2].x, uTransitions[2].y, tone) * uRimWeight);
  vec2 delta = vWorld.xz - cameraPosition.xz;
  vec3 haze = mix(uCool, uWarm, smoothstep(-0.4, 1.0, dot(delta / max(length(delta), 0.001), uSun)));
  float air = 1.0 - exp(-0.00044 * length(delta) * exp(-max(0.0, vWorld.y + 6.0) / 75.0));
  color = mix(color, haze, air + (1.0 - air) * (1.0 - fade) * uRootHaze);
  gl_FragColor = vec4(color, coverage * fade * uOpacity);
  surface = vec4(0.0);
  #include <colorspace_fragment>
}
