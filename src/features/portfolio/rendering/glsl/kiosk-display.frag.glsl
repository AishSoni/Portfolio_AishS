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
uniform vec3 uResponse;
uniform float uIridescenceIntensity;
uniform float uPixelSize;
uniform float uPixelScatter;
uniform float uPixelSubdivision;

float hashCell(vec2 cell) {
  return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vec2 portraitUv = (vUv - uPortrait.xy) / uPortrait.zw;
  float inBounds = step(0.0, portraitUv.x) * step(portraitUv.x, 1.0)
    * step(0.0, portraitUv.y) * step(portraitUv.y, 1.0);
  vec4 natural = texture2D(uNatural, portraitUv);
  // Let the figure fade into the glass before the source's lower crop.
  float subject = natural.a * inBounds * smoothstep(0.0, 0.13, vUv.y);
  vec4 wake = texture2D(uTrail, vUv);
  float strength = wake.r * uWake;
  float scan = 0.5 + 0.5 * cos(vUv.y * 6.2831853 * 105.0);
  vec2 flow = (wake.gb * 2.0 - 1.0) * strength;

  // The same wake samples both effects. Subject alpha keeps the glass sheen off the figure.
  float film = 0.5 + 0.5 * sin(13.0 * strength + 28.0 * vUv.x + 12.0 * vUv.y);
  vec3 iridescence = mix(uPrimary, uSecondary, film);
  vec3 glass = uSurface + iridescence * strength * uIridescenceIntensity * (0.065 + 0.22 * pow(scan, 4.0));

  vec2 cells = floor(vec2(312.0, 456.0) / uPixelSize + 0.5);
  vec2 grid = portraitUv * cells - flow * wake.a * 2.4 * uPixelScatter;
  vec2 cell = floor(grid);
  float seed = hashCell(cell);
  if (seed < uPixelSubdivision) {
    cells *= 2.0;
    grid *= 2.0;
    cell = floor(grid);
    seed = hashCell(cell + 131.0);
  }
  float lifetime = 0.38 + 0.44 * seed;
  float recede = smoothstep(0.12, lifetime, wake.a);
  vec2 edge = abs(fract(grid) - 0.5);
  float tile = 1.0 - smoothstep(0.46, 0.51, max(edge.x, edge.y) / max(0.06, 1.0 - recede));
  vec2 cellUv = (cell + 0.5) / cells;
  vec2 alternateUv = mix(portraitUv, cellUv, smoothstep(0.035, 0.24, wake.a) * 0.80);
  vec4 alternate = texture2D(uSolarpunk, alternateUv);
  float mosaic = smoothstep(0.025, 0.50, strength) * tile * (1.0 - recede) * alternate.a;
  vec3 figure = mix(natural.rgb, alternate.rgb, mosaic);
  figure += vec3(strength * pow(scan, 5.0) * 0.06);
  vec3 color = mix(glass, figure, subject);

  vec4 copy = texture2D(uCopy, vUv);
  color = mix(color, copy.rgb, copy.a * uCopyMix);
  for (int key = 0; key < 3; key++) {
    vec2 point = (vUv - vec2(0.07 + float(key) * 0.026, 0.11)) * vec2(2.07, 1.0);
    float indicator = 1.0 - smoothstep(0.006, 0.009, length(point));
    color += uPrimary * indicator * uResponse[key] * 0.75;
  }
  float reflection = 1.0 - smoothstep(0.015, 0.25, abs(vUv.y - (0.86 - vUv.x * 0.26)));
  color += vec3(reflection * 0.012);
  vec2 corner = abs(vUv - 0.5) * 2.0;
  color *= (0.965 + 0.035 * scan) * (1.0 - 0.15 * smoothstep(0.45, 1.85, dot(corner, corner)));
  gl_FragColor = vec4(color, 1.0);
}
