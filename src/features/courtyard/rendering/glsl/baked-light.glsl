varying vec2 vBakedLightUv;
uniform sampler2D uBakedSun;
uniform sampler2D uBakedLamps;
uniform float uBakedLampGain;

vec3 bakedDirectLight() {
  // glTF UVs point down; the authored EXR rows with flipY=false point up.
  vec2 uv = vec2(vBakedLightUv.x, 1.0 - vBakedLightUv.y);
  // Each RGB pass already includes its own cast shadows.
  return texture2D(uBakedSun, uv).rgb + texture2D(uBakedLamps, uv).rgb * uBakedLampGain;
}
