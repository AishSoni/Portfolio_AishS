varying vec3 vLandscapeWorld;
uniform vec2 uSun;
uniform vec3 uWarm, uCool;

vec3 landscapeHaze(vec3 color) {
  vec2 delta = vLandscapeWorld.xz - cameraPosition.xz;
  vec3 haze = mix(uCool, uWarm, smoothstep(-0.4, 1.0, dot(delta / max(length(delta), 0.001), uSun)));
  float air = 1.0 - exp(-0.00044 * length(delta) * exp(-max(0.0, vLandscapeWorld.y + 6.0) / 75.0));
  return mix(color, haze, air);
}
