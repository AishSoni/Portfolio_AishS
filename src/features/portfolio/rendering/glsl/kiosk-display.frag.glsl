varying vec2 vUv;
uniform sampler2D uTrail;
uniform sampler2D uNatural;
uniform sampler2D uSolarpunk;
uniform sampler2D uCopy;
uniform vec4 uPortrait;
uniform vec3 uSurface;
uniform vec3 uPrimary;
uniform vec3 uSecondary;
uniform float uWake;
uniform float uCopyMix;
uniform float uPortraitMix;
uniform float uDisplayAspect;
uniform vec2 uSweep;
uniform vec2 uSyncGlitch;
uniform vec3 uRaster;
uniform float uIridescenceIntensity;
uniform float uPixelSize;
uniform float uPixelScatter;
uniform float uPixelSubdivision;

float hashCell(vec2 cell) {
  return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
}

vec4 portraitAt(vec2 uv, float portraitMix) {
  if (portraitMix <= 0.0) return texture2D(uNatural, uv);
  if (portraitMix >= 1.0) return texture2D(uSolarpunk, uv);
  vec4 natural = texture2D(uNatural, uv);
  vec4 solarpunk = texture2D(uSolarpunk, uv);
  float alpha = mix(natural.a, solarpunk.a, portraitMix);
  vec3 rgb = mix(natural.rgb * natural.a, solarpunk.rgb * solarpunk.a, portraitMix);
  return vec4(rgb / max(alpha, 0.0001), alpha);
}

void main() {
  vec2 portraitUv = (vUv - uPortrait.xy) / uPortrait.zw;
  float inBounds = step(0.0, portraitUv.x) * step(portraitUv.x, 1.0)
    * step(0.0, portraitUv.y) * step(portraitUv.y, 1.0);
  vec4 wake = texture2D(uTrail, vUv);
  float strength = wake.r * uWake;
  float wakeAge = wake.a;
  vec2 flow = (wake.gb * 2.0 - 1.0) * strength;
  if (uSweep.y > 0.0) {
    // Work in screen-height units so the wave stays round on the wide display.
    vec2 fromCorner = vUv * vec2(uDisplayAspect, 1.0);
    float distanceFromCorner = length(fromCorner);
    float sweepRadius = uSweep.x * (length(vec2(uDisplayAspect, 1.0)) + 0.36);
    float behind = sweepRadius - distanceFromCorner;
    float ring = smoothstep(-0.10, 0.03, behind) * (1.0 - smoothstep(0.045, 0.36, behind));
    float sweepStrength = uSweep.y * (uSweep.x < 0.0 ? 1.0 : ring);
    if (sweepStrength > strength) {
      strength = sweepStrength;
      wakeAge = uSweep.x < 0.0 ? 0.16 : 0.57 * clamp(behind / 0.36, 0.0, 1.0);
      flow = uSweep.x < 0.0 ? vec2(0.0) : fromCorner * (0.36 * strength / max(distanceFromCorner, 0.001));
    }
  }
  // Wider bands stay visible when the display is projected at mobile size.
  // A slow sync band bends the raster without shifting the underlying image.
  float roll = 1.0 - smoothstep(0.0, 0.15, abs(vUv.y - uRaster.y));
  float beam = vUv.y * 54.0 + uRaster.x + roll * (0.25 + 0.8 * uRaster.z);
  if (uSyncGlitch.y > 0.0) {
    float band = (1.0 - smoothstep(0.025, 0.24, abs(vUv.y - uSyncGlitch.x))) * uSyncGlitch.y;
    float jitter = hashCell(vec2(floor(vUv.y * 108.0), 19.0)) - 0.5;
    beam += band * (1.45 * sin(vUv.x * 14.0 + vUv.y * 22.0) + 2.2 * jitter);
  }
  float scan = 0.5 + 0.5 * cos(beam * 6.2831853);

  // The same wake samples both effects. Subject alpha keeps the glass sheen off the figure.
  float film = 0.5 + 0.5 * sin(13.0 * strength + 28.0 * vUv.x + 12.0 * vUv.y);
  vec3 iridescence = mix(uPrimary, uSecondary, film);
  vec3 glass = uSurface + iridescence * strength * uIridescenceIntensity * (0.065 + 0.22 * pow(scan, 4.0));

  vec2 cells = floor(vec2(312.0, 456.0) / uPixelSize + 0.5);
  bool swapping = uPortraitMix > 0.0 && uPortraitMix < 1.0;
  // Keep the swap's tile order fixed while a pointer wake or sweep passes across it.
  vec2 grid = portraitUv * cells - (swapping ? vec2(0.0) : flow * wakeAge * 2.4 * uPixelScatter);
  vec2 cell = floor(grid);
  float seed = hashCell(cell);
  if (seed < uPixelSubdivision) {
    cells *= 2.0;
    grid *= 2.0;
    cell = floor(grid);
    seed = hashCell(cell + 131.0);
  }
  float lifetime = 0.38 + 0.44 * seed;
  float recede = smoothstep(0.12, lifetime, wakeAge);
  vec2 edge = abs(fract(grid) - 0.5);
  float tile = 1.0 - smoothstep(0.46, 0.51, max(edge.x, edge.y) / max(0.06, 1.0 - recede));
  vec2 cellUv = (cell + 0.5) / cells;
  float mixInCell = uPortraitMix;
  vec2 baseUv = portraitUv;
  if (swapping) {
    float tileOrder = mix(0.12, 0.88, seed);
    mixInCell = smoothstep(tileOrder - 0.1, tileOrder + 0.1, uPortraitMix);
    float pixelate = 1.0 - smoothstep(0.08, 0.26, abs(uPortraitMix - tileOrder));
    baseUv = mix(portraitUv, cellUv, 0.9 * pixelate);
  }
  vec4 base = portraitAt(baseUv, mixInCell);
  // Let the active figure fade into the glass before the source's lower crop.
  float subject = base.a * inBounds * smoothstep(0.0, 0.13, vUv.y);
  vec2 alternateUv = mix(portraitUv, cellUv, smoothstep(0.035, 0.24, wakeAge) * 0.80);
  vec4 alternate = portraitAt(alternateUv, 1.0 - mixInCell);
  float mosaic = smoothstep(0.025, 0.50, strength) * tile * (1.0 - recede) * alternate.a;
  vec3 figure = mix(base.rgb, alternate.rgb, mosaic);
  figure += vec3(strength * pow(scan, 5.0) * 0.06);
  vec3 color = mix(glass, figure, subject);

  vec4 copy = texture2D(uCopy, vUv);
  color = mix(color, copy.rgb, copy.a * uCopyMix);
  float reflection = 1.0 - smoothstep(0.015, 0.25, abs(vUv.y - (0.86 - vUv.x * 0.26)));
  color += vec3(reflection * 0.012);
  vec2 corner = abs(vUv - 0.5) * 2.0;
  color = color * mix(0.68, 1.0, scan) + vec3((0.006 + 0.009 * roll) * scan);
  color *= 1.0 - 0.15 * smoothstep(0.45, 1.85, dot(corner, corner));
  gl_FragColor = vec4(color, 1.0);
}
