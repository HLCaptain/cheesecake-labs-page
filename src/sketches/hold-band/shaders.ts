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

export const copy = `
in vec2 uv; out vec4 color; uniform sampler2D image;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() { color = vec4(texture(image, uv).rgb + (hash(gl_FragCoord.xy) - .5) / 128., 1.); }`

/** One bar of light. It belongs to a piece, which can lie at an angle and turn about its upright axis. */
export const barVertex = `
layout(location = 0) in vec4 place;   // piece centre x, y, offset in the piece, angle
layout(location = 1) in vec4 form;    // half width, half height, own radius, radius of the piece
layout(location = 2) in vec4 top;     // rgb, turn
layout(location = 3) in vec4 foot;    // rgb, how much of a card it is
layout(location = 4) in vec2 part;    // where the bar is in the shape it fuses into, and that shape's half width
uniform vec2 size; uniform float pad;
out vec2 at; flat out vec4 shape; flat out vec3 upper, lower; flat out float offset, card, back; flat out vec2 joined;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  at = corner * (form.xy + pad);
  float x = place.z + at.x, turn = top.w;
  float near = 900. / (900. + x * sin(turn) * 1.1);
  vec2 p = vec2(x * cos(turn), at.y) * near;
  float s = sin(place.w), c = cos(place.w);
  p = place.xy + mat2(c, s, -s, c) * p;
  shape = form; upper = top.rgb; lower = foot.rgb; offset = place.z; card = foot.w; joined = part; back = cos(turn);
  gl_Position = vec4(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0., 1.);
}`

export const barFragment = `
in vec2 at; flat in vec4 shape; flat in vec3 upper, lower; flat in float offset, card, back; flat in vec2 joined;
out vec4 color;
uniform float halo, reach, flash, strength; uniform vec3 face, pip;
float box(vec2 p, vec2 half_, float r) {
  vec2 q = abs(p) - half_ + r;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}
void main() {
  float d = max(box(at, shape.xy, shape.z), box(vec2(joined.x + at.x, at.y), vec2(joined.y, shape.y), shape.w));
  float down = clamp(at.y / max(shape.y, 1.) * .5 + .5, 0., 1.);
  vec3 body = mix(upper, lower, down);
  if (halo > .5) {
    float glow = exp(-max(d, 0.) / reach) * smoothstep(reach * 4., reach * 1.5, d);
    float a = glow * strength * (1. + flash);
    color = vec4(mix(body, mix(body, face, .3), 1. - step(0., back * card + 1. - card)) * a, a);
    return;
  }
  if (back < 0. && card > .01) {
    vec2 k = vec2(offset + at.x, at.y);
    float w = fwidth(k.x) + .6;
    float diamond = abs(k.x) / 46. + abs(k.y) / 62. - 1.;
    body = mix(body, mix(face, pip, smoothstep(w / 46., -w / 46., diamond)), card);
  }
  body += flash * .35 * (1. - body);
  float a = clamp(.5 - d / max(fwidth(d), .001), 0., 1.);
  color = vec4(body * a, a);
}`
