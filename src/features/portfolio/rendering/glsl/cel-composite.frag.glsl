uniform sampler2D uColor, uSurface, uDepth, uBloom;
uniform vec2 uPixel, uClip;
uniform bool uUseBloom, uOrtonOutput;
uniform vec3 uBloomTint, uInkTint;
uniform float uBloomIntensity, uCelStrength, uBands, uBandThreshold, uBandSoftness;
uniform float uSaturation, uRimStrength, uInkDensity, uInkLight;
uniform float uSilhouetteWidth, uCreaseWidth, uSilhouetteStrength, uCreaseStrength;
uniform float uDepthThreshold, uDepthSoftness, uCreaseThreshold, uCreaseSoftness, uWobble;
uniform int uView;
varying vec2 vUv;

const vec3 lumaWeights = vec3(0.2126, 0.7152, 0.0722);

float viewDepth(vec2 uv) {
  float depth = texture2D(uDepth, uv).r;
  return uClip.x * uClip.y / (uClip.y - (uClip.y - uClip.x) * depth);
}

vec3 decodeNormal(vec2 encoded) {
  vec2 xy = encoded * 2.0 - 1.0;
  vec3 n = vec3(xy, 1.0 - abs(xy.x) - abs(xy.y));
  n.xy -= clamp(-n.z, 0.0, 1.0) * mix(vec2(-1.0), vec2(1.0), step(vec2(0.0), xy));
  return normalize(n);
}

vec2 contour(vec4 center, float depth, vec2 offset) {
  vec4 neighbor = texture2D(uSurface, vUv + offset * uSilhouetteWidth);
  float discontinuity = abs(depth - viewDepth(vUv + offset * uSilhouetteWidth)) / max(depth, 0.2);
  float separation = smoothstep(uDepthThreshold, uDepthThreshold + max(uDepthSoftness, 0.001), discontinuity);
  float silhouette = max(separation, (1.0 - neighbor.a) * uSilhouetteStrength);
  vec2 creaseNormal = neighbor.rg;
  if (uCreaseWidth != uSilhouetteWidth) {
    creaseNormal = texture2D(uSurface, vUv + offset * uCreaseWidth).rg;
  }
  float fold = length(center.rg - creaseNormal);
  float crease = smoothstep(uCreaseThreshold, uCreaseThreshold + max(uCreaseSoftness, 0.001), fold);
  return vec2(silhouette * step(0.001, uSilhouetteWidth), crease * uCreaseStrength);
}

void main() {
  vec3 color = texture2D(uColor, vUv).rgb;
  vec4 center = texture2D(uSurface, vUv);
  vec3 glow = vec3(0.0);
  if (uUseBloom) glow = texture2D(uBloom, vUv).rgb * uBloomTint * uBloomIntensity;

  vec2 edges = vec2(0.0);
  float band = 0.0;
  vec3 normal = vec3(0.0);
  if (center.a > 0.01) {
    if (uInkDensity > 0.0 || uView == 3 || uView == 4 || uView == 5) {
      float depth = viewDepth(vUv);
      vec2 radius = uPixel;
      if (uWobble > 0.0) {
        vec2 cell = floor(gl_FragCoord.xy / 3.0);
        vec2 hash = fract(52.9829189 * fract(vec2(dot(cell, vec2(0.06711, 0.00584)),
                                                dot(cell, vec2(0.01313, 0.05381)))));
        radius *= max(vec2(0.0), 1.0 + (hash - 0.5) * uWobble);
      }
      edges = max(contour(center, depth, vec2(radius.x, 0.0)), contour(center, depth, vec2(-radius.x, 0.0)));
      edges = max(edges, max(contour(center, depth, vec2(0.0, radius.y)), contour(center, depth, vec2(0.0, -radius.y))));
    }
    float luma = dot(color, lumaWeights);
    float shade = sqrt(max(0.0, luma)) * uBands;
    float bandStart = max(0.0, uBandThreshold - uBandSoftness);
    float bandEnd = min(1.0, uBandThreshold + uBandSoftness);
    band = (floor(shade) + smoothstep(bandStart, bandEnd, fract(shade))) / uBands;
    color *= mix(1.0, band * band / max(0.008, luma), center.a * uCelStrength);
    color = max(vec3(0.0), mix(vec3(dot(color, lumaWeights)), color, mix(1.0, uSaturation, center.a)));
    if (uRimStrength > 0.0 || uView == 1) {
      normal = decodeNormal(center.rg);
      float rim = 1.0 - abs(normal.z);
      color += vec3(rim * rim * uRimStrength * center.a);
    }
    float ink = max(edges.x, edges.y) * center.a * uInkDensity;
    color = mix(color, color * uInkLight + uInkTint, ink);
  }
  color += glow;

  if (uView == 1) color = (normal * 0.5 + 0.5) * center.a;
  else if (uView == 2) color = vec3(exp(-viewDepth(vUv) * 0.1) * center.a);
  else if (uView == 3) color = vec3(max(edges.x, edges.y));
  else if (uView == 4) color = vec3(edges.x);
  else if (uView == 5) color = vec3(edges.y);
  else if (uView == 6) color = vec3(band * band);
  else if (uView == 7) color = vec3(center.b);
  else if (uView == 8) color = glow;

  gl_FragColor = vec4(color, 1.0);
  if (uOrtonOutput) {
    // Store display RGB for later full-screen post passes (Orton Effect and Vignette).
    gl_FragColor = sRGBTransferOETF(vec4(clamp(color, 0.0, 1.0), 1.0));
  } else {
    #include <colorspace_fragment>
  }
}
