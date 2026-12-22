export const full = `
out vec2 uv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`

/** Four hues that melt into each other and out into the ground colour. */
export const field = `
in vec2 uv; out vec4 color;
uniform vec2 size; uniform float time; uniform vec3 a, b, c, d, ground;
vec2 grid(vec2 p) {
  uvec2 q = uvec2(ivec2(p) + 32768);
  uint h = q.x * 1597334677u ^ q.y * 3812015801u;
  h = (h ^ (h >> 16)) * 2246822519u; h ^= h >> 13;
  float t = float(h & 65535u) / 65535. * 6.28318;
  return vec2(cos(t), sin(t));
}
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i, w = f * f * f * (f * (f * 6. - 15.) + 10.);
  return .5 + .7 * mix(mix(dot(grid(i), f), dot(grid(i + vec2(1, 0)), f - vec2(1, 0)), w.x),
    mix(dot(grid(i + vec2(0, 1)), f - vec2(0, 1)), dot(grid(i + vec2(1, 1)), f - vec2(1, 1)), w.x), w.y);
}
void main() {
  vec2 px = vec2(uv.x, 1. - uv.y) * size;
  vec2 p = px / (500. + size.x * .34); float t = time * .05;
  vec2 q = vec2(noise(p + vec2(t, 0.)), noise(p + vec2(5.2, 1.3 - t)));
  vec2 r = vec2(noise(p + 2.2 * q + vec2(1.7, 9.2 + t)), noise(p + 2.2 * q + vec2(8.3 - t, 2.8)));
  vec3 x = mix(a, b, smoothstep(.3, .7, r.x)), y = mix(c, d, smoothstep(.35, .7, q.y));
  vec3 light = sqrt(mix(x * x, y * y, smoothstep(.34, .68, r.y)));
  color = vec4(mix(light, ground, smoothstep(.7, 1., 1. - uv.y)), 1.);
}`

/**
 * The liquid. New colour is pressed in at a few points, one after the other. Each one pushes everything
 * around it outwards and keeps every area the same size, so what stood on the page is really moved:
 * undoing the pushes, last one first, tells where a point of the old page was.
 */
const push = `
const int COUNT = 14;
uniform vec4 wells[COUNT]; // centre, squared radius
uniform vec4 waves[5]; // direction, waves per pixel, phase
uniform float stir;
// Five slides along themselves, one after the other: they fold the page as a stirred liquid folds, and squeeze nothing.
vec2 slide(vec2 p, float much) {
  for (int i = 0; i < 5; i++) p += vec2(-waves[i].y, waves[i].x) * cos(dot(waves[i].xy, p) * waves[i].z + waves[i].w) * much * .95 / waves[i].z;
  return p;
}
bool undo(inout vec2 p, out float near) {
  p = slide(p, stir);
  near = 1e5;
  for (int i = COUNT - 1; i >= 0; i--) {
    if (wells[i].z <= 0.) continue;
    vec2 d = p - wells[i].xy; float far2 = dot(d, d);
    if (far2 <= wells[i].z) return true;
    near = min(near, sqrt(far2) - sqrt(wells[i].z));
    p = wells[i].xy + d * sqrt(1. - wells[i].z / far2);
  }
  return false;
}`

export const mask = `
in vec2 uv; out vec4 color; uniform vec2 size;${push}
void main() { vec2 p = vec2(uv.x, 1. - uv.y) * size; float near; color = vec4(undo(p, near) ? 1. : 0.); }`

export const blur = `
in vec2 uv; out vec4 color; uniform sampler2D image; uniform vec2 stride;
void main() {
  float sum = 0., weight = 0.;
  for (int i = -5; i <= 5; i++) { float w = exp(-float(i * i) / 10.); sum += texture(image, uv + stride * float(i)).r * w; weight += w; }
  color = vec4(sum / weight);
}`

export const page = `
in vec2 uv; out vec4 color;
uniform vec2 size; uniform float running, settling; uniform sampler2D old, field, words, body;
uniform vec3 shade; uniform float shine;${push}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 fresh(vec2 at, float shown) { vec4 w = texture(words, vec2(at.x, 1. - at.y)); return texture(field, at).rgb * (1. - w.a * shown) + w.rgb * shown; }
void main() {
  if (running < .5) { color = vec4(fresh(uv, running < 0. ? 1. : 0.) + (hash(gl_FragCoord.xy) - .5) / 128., 1.); return; }
  vec2 p = vec2(uv.x, 1. - uv.y) * size, from = p; float near;
  bool inside = undo(from, near);
  // The stir belongs to the liquid: further off, the old page is only pushed.
  from -= (slide(p, stir) - p) * smoothstep(0., .3 * size.x + 60., near);
  vec2 at = vec2(from.x / size.x, 1. - from.y / size.y);
  // Taken here, not in a branch: the picture's sharpness comes from its neighbours.
  at = 1. - abs(1. - abs(at));
  vec2 dx = clamp(dFdx(at), -.05, .05), dy = clamp(dFdy(at), -.05, .05);
  vec3 before = textureGrad(old, at, dx, dy).rgb;
  float h = texture(body, uv).r;
  vec2 step_ = 2.5 / size;
  vec2 slope = vec2(texture(body, uv + vec2(step_.x, 0.)).r - texture(body, uv - vec2(step_.x, 0.)).r, texture(body, uv + vec2(0., step_.y)).r - texture(body, uv - vec2(0., step_.y)).r);
  float under = texture(body, uv + vec2(-6., 12.) / size).r;
  before = mix(before, before * shade, .55 * smoothstep(.0, .9, under));
  float rim = 1. - smoothstep(.55, 1., h);
  vec2 q = slide(p, stir * settling) / size;
  vec3 after = fresh(clamp(vec2(q.x, 1. - q.y) + slope * rim * 60. / size, 0., 1.), 1.);
  float light = dot(slope, normalize(vec2(.5, -.85))) * 3.5;
  after = mix(after, vec3(1.), clamp(light, 0., 1.) * shine);
  after *= 1. - clamp(-light, 0., 1.) * .16;
  color = vec4(mix(before, after, inside ? 1. : 1. - clamp(near / 1.2, 0., 1.)) + (hash(gl_FragCoord.xy) - .5) / 128., 1.);
}`
