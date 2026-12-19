layout(location = 1) out vec4 surface;

vec2 encodeSurfaceNormal(vec3 n) {
  n /= abs(n.x) + abs(n.y) + abs(n.z);
  vec2 wrapped = (1.0 - abs(n.yx)) * mix(vec2(-1.0), vec2(1.0), step(vec2(0.0), n.xy));
  return (n.z >= 0.0 ? n.xy : wrapped) * 0.5 + 0.5;
}
