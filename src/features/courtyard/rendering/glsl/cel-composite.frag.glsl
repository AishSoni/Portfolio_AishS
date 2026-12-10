uniform sampler2D uColor, uSurface, uDepth, uBloom;
uniform vec2 uPixel, uClip;
uniform bool uUseBloom;
varying vec2 vUv;

float viewDepth(vec2 uv) {
  float depth = texture2D(uDepth, uv).r;
  return uClip.x * uClip.y / (uClip.y - (uClip.y - uClip.x) * depth);
}

float contour(vec4 center, float depth, vec2 uv) {
  vec4 neighbor = texture2D(uSurface, uv);
  float fold = length(center.rg - neighbor.rg);
  float discontinuity = abs(depth - viewDepth(uv)) / max(depth, 0.2);
  float crease = smoothstep(0.09, 0.24, fold) * 0.66;
  float separation = smoothstep(0.017, 0.075, discontinuity);
  return max(max(crease, separation), (1.0 - neighbor.a) * 0.86);
}

void main() {
  vec3 color = texture2D(uColor, vUv).rgb;
  vec4 center = texture2D(uSurface, vUv);
  if (center.a > 0.01) {
    float depth = viewDepth(vUv);
    float edge = max(contour(center, depth, vUv + vec2(uPixel.x, 0.0)),
                     contour(center, depth, vUv - vec2(uPixel.x, 0.0)));
    edge = max(edge, max(contour(center, depth, vUv + vec2(0.0, uPixel.y)),
                         contour(center, depth, vUv - vec2(0.0, uPixel.y))));
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    float shade = sqrt(luma) * 7.0;
    float band = (floor(shade) + smoothstep(0.25, 0.72, fract(shade))) / 7.0;
    color *= mix(1.0, band * band / max(0.008, luma), center.a * 0.45);
    color = mix(color, color * 0.26 + vec3(0.012, 0.010, 0.016), edge * center.a * 0.69);
  }
  if (uUseBloom) color += texture2D(uBloom, vUv).rgb * 0.40;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
