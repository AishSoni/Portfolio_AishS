varying vec2 vUv;
varying vec3 vFxWorldPos;
varying vec3 vFxWorldNormal;
uniform vec3 uFxSkyWarm;
uniform vec3 uFxSkyCool;
uniform float uFxTime;
uniform float uFxGlassStrength;
uniform float uFxGlassHighlight;
uniform float uFxGlassEdge;

void main() {
  vec3 normal = normalize(vFxWorldNormal);
  vec3 view = normalize(cameraPosition - vFxWorldPos);
  float fresnel = pow(1.0 - max(dot(normal, view), 0.0), 3.0);
  vec3 reflected = reflect(-view, normal);
  vec3 sky = mix(uFxSkyWarm, uFxSkyCool, smoothstep(-0.25, 0.8, reflected.y));

  // A slight painted bulge bends the two highlight bands without extra geometry.
  vec2 bulgeUv = vUv - 0.5;
  float bulge = 1.0 - dot(bulgeUv, bulgeUv) * 1.7;
  float drift = sin(uFxTime * 0.10) * 0.035 + sin(uFxTime * 0.043 + 1.7) * 0.02;
  float sweep = vUv.x * 0.82 + vUv.y * 0.18 + reflected.x * 0.06 + drift + bulge * 0.055;
  float broadBand = 1.0 - smoothstep(0.025, 0.135, abs(sweep - 0.86));
  float thinBand = 1.0 - smoothstep(0.0, 0.032, abs(sweep - 0.64));
  float highlight = clamp((broadBand * 0.52 + thinBand * 0.24) * uFxGlassHighlight
    + bulge * 0.035, 0.0, 1.0);

  vec2 edgeUv = abs(vUv - 0.5) * 2.0;
  float edge = smoothstep(0.70, 1.0, max(edgeUv.x, edgeUv.y));
  float darkEdge = edge * uFxGlassEdge;

  vec3 highlightTint = mix(vec3(1.0, 0.975, 0.93), sky, 0.18);
  vec3 color = sky * 0.62;
  color = mix(color, highlightTint, highlight);
  color += vec3(0.035, 0.04, 0.045) * bulge * uFxGlassStrength;
  color = mix(color, vec3(0.012, 0.018, 0.026), darkEdge);

  float alpha = (0.055 + highlight + fresnel * 0.14) * uFxGlassStrength + darkEdge * 0.55;
  gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.94));
  surface = vec4(0.0);
}
