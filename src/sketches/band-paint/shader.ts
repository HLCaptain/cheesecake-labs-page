/**
 * One pass draws the whole band: paint, the laps between weeks, the wet front, the
 * bare surface after it and the objects that come up through the paint.
 */
export const bandVertex = `
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`

export const bandFragment = `
out vec4 color;
uniform highp sampler2D noise, columns, weeks, glyphs;
uniform vec2 size; uniform float ratio, time, top, bottom, start, front, reach, reachY, count, unit, night;
uniform vec3 ink, paper, yes, near, off, you, ben, hush;

// The position is folded back by hand: far along the band a phone's texture unit runs out of digits.
vec4 wave(vec2 p) { vec2 q = p / 8.; return textureGrad(noise, fract(q), dFdx(q), dFdy(q)); }
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float line(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
float heart(vec2 p) {
  p.x = abs(p.x); p.y = -p.y + .5;
  if (p.y + p.x > 1.) return sqrt(dot(p - vec2(.25, .75), p - vec2(.25, .75))) - .35355;
  vec2 a = p - vec2(0., 1.), b = p - .5 * max(p.x + p.y, 0.);
  return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y);
}
float spade(vec2 p) { return min(heart(vec2(p.x, -p.y - .1)), max(abs(p.x) - .045 - max(p.y - .3, 0.) * .45, abs(p.y - .36) - .2)); }
float glyph(int i, vec2 p) {
  vec2 q = clamp(p + .5, .02, .98);
  return (.5 - texture(glyphs, vec2((float(i) + q.x) / 9., q.y)).r) * .5;
}
float rough(float y) { return (wave(vec2(y * 5., 3.3)).r + wave(vec2(y * 17., 1.7)).r * .4) * .03; }

const int word[15] = int[15](5, 6, 0, 3, 4, 0, 1, 5, 3, 4, 0, 1, 2, 3, 4);
const int mark[15] = int[15](0, 0, 1, 2, 2, 2, 2, 0, 2, 2, 2, 2, 2, 2, 2);

ivec2 tile(vec2 u) { return ivec2(clamp(floor(u / .2 + vec2(.5)), vec2(-2., -1.), vec2(2., 1.))); }
float landed(ivec2 c, float done) { return smoothstep(0., .22, done * 1.25 - float((c.y + 1) * 5 + c.x + 2) / 15.); }
vec2 half2(vec2 u, float side, float done) { return turn(side * .06 * done) * (u - vec2(side * .06 * done, .01 * side * done)); }
vec2 card(vec2 u, float side) { return turn(-side * .1) * (u - vec2(side * .215, -.03 * side)); }

// How far from the object's outline, in object widths; negative inside.
float shape(int kind, vec2 u, float done) {
  if (kind == 0) return box(u, vec2(.27, .49), .075);
  if (kind == 1) { ivec2 c = tile(u); float s = mix(.9, 1., landed(c, done)); return box(u - vec2(c) * .2, vec2(.09 * s), .026); }
  if (kind == 2) {
    vec2 b = card(u, 1.); float w = max(abs(cos(3.14159 * (1. - done))), .06);
    return min(box(card(u, -1.), vec2(.205, .3), .035), box(b, vec2(.205 * w, .3), .035 * w));
  }
  if (kind == 3) {
    float d = 9.;
    for (float s = -1.; s < 2.; s += 2.) {
      vec2 p = half2(u, s, done);
      float teeth = abs(fract(p.x * 16.) - .5) * .035;
      float sheet = max(box(p, vec2(.38, .48), .012), p.y - .48 + teeth);
      d = min(d, max(sheet, -s * (p.x - rough(p.y))));
    }
    return d;
  }
  // Something is there, but it has not come up yet.
  vec2 a = vec2(sin(time * .43) * .17, cos(time * .37) * .1), b = vec2(cos(time * .31) * .2, sin(time * .53) * .12);
  float d1 = length(u - a) - .21, d2 = length(u - b) - .17, h = clamp(.5 + .5 * (d2 - d1) / .2, 0., 1.);
  return mix(d2, d1, h) - .2 * h * (1. - h);
}

float ink01(float d, float soft) { return smoothstep(soft, -soft, d); }

vec3 dress(int kind, vec2 u, float done, float soft) {
  vec3 c = paper;
  if (kind == 0) {
    c = mix(ink, paper, ink01(box(u, vec2(.232, .452), .045), soft));
    vec2 p = u - vec2(0., -.23);
    c = mix(c, mix(paper, off, .75), ink01(length(p) - .13, soft));
    c = mix(c, ben, max(ink01(abs(length(p) - .13) - .016, soft), ink01(line(p, vec2(-.09, -.09), vec2(.09, .09)) - .016, soft)));
    for (int i = 0; i < 3; i++) {
      vec2 r = u - vec2(0., .04 + float(i) * .145);
      float on = i == 0 ? smoothstep(.55, .95, done) : 0.;
      float b = box(r - vec2(-.135, 0.), vec2(.046), .016);
      c = mix(c, mix(paper, yes, on), ink01(b, soft));
      c = mix(c, mix(off, yes, on), ink01(abs(b) - .007, soft));
      vec2 k = r - vec2(-.135, 0.);
      float tick = min(line(k, vec2(-.024, .002), vec2(-.007, .02)), line(k, vec2(-.007, .02), vec2(.026, -.02))) - .008;
      c = mix(c, paper, ink01(tick, soft) * on);
      c = mix(c, mix(off, ink, .2), ink01(box(r - vec2(i == 1 ? .03 : .055, 0.), vec2(i == 1 ? .085 : .115, .017), .017), soft));
    }
  } else if (kind == 1) {
    ivec2 t = tile(u); int i = (t.y + 1) * 5 + t.x + 2;
    float on = landed(t, done);
    c = mix(paper, mark[i] == 2 ? yes : mark[i] == 1 ? near : off, on);
    c = mix(c, mark[i] == 1 ? ink : paper, ink01(glyph(word[i], (u - vec2(t) * .2) / .15) * .15, soft) * on);
  } else if (kind == 2) {
    vec2 b = card(u, 1.); float w = max(abs(cos(3.14159 * (1. - done))), .06);
    if (box(b, vec2(.205 * w, .3), .035 * w) < 0.) {
      b.x /= w;
      if (done > .5) {
        c = mix(c, ink, ink01(glyph(8, (b - vec2(-.13, -.2)) / .15) * .15, soft));
        c = mix(c, ink, ink01(spade((b - vec2(.02, .06)) / .25) * .25, soft));
      } else {
        vec2 g = abs(fract((b * turn(.785)) * 11.) - .5);
        c = mix(yes, paper, ink01(abs(box(b, vec2(.165, .26), .02)) - .007, soft));
        c = mix(c, mix(yes, paper, .4), step(box(b, vec2(.15, .245), .01), 0.) * smoothstep(.3, .36, max(g.x, g.y)));
      }
    } else {
      vec2 a = card(u, -1.);
      c = mix(c, ben, ink01(glyph(7, (a - vec2(-.13, -.2)) / .15) * .15, soft));
      c = mix(c, ben, ink01(heart((a - vec2(-.02, .07)) / .25) * .25, soft));
    }
  } else if (kind == 3) {
    float s = u.x < 0. ? -1. : 1.;
    vec2 p = half2(u, s, done);
    for (int i = 0; i < 4; i++) {
      vec2 r = p - vec2(0., -.34 + float(i) * .125);
      float length1 = i == 1 ? .08 : i == 2 ? .125 : .105;
      c = mix(c, mix(ink, paper, .25), ink01(min(box(r - vec2(-.32 + length1, 0.), vec2(length1, .016), .016), box(r - vec2(.265, 0.), vec2(.055, .016), .016)), soft));
    }
    c = mix(c, s < 0. ? you : ben, ink01(abs(p.y - .235) - .1, soft));
    c = mix(c, ink, ink01(box(p - vec2(s * .23, .235), vec2(.075, .022), .02), soft));
    c = mix(c, vec3(1.), ink01(abs(p.x - rough(p.y)) - .014, .006));
  }
  return c;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x / ratio, size.y - gl_FragCoord.y / ratio);
  float column = clamp(px.x / size.x, 0., 1.) * 1023.; int at = int(column);
  float w = mix(texelFetch(columns, ivec2(at, 0), 0).r, texelFetch(columns, ivec2(min(at + 1, 1023), 0), 0).r, fract(column));
  float tall = bottom - top, y01 = (px.y - top) / tall;
  vec2 p = vec2(w * unit, y01 * 330.);

  // Weeks run into each other like wet strokes: the join wanders, the later week lies on top.
  // Each join has its own line, the same at every width.
  vec4 broad = textureLod(noise, fract(vec2(floor(w + .5) * 2.31 + .37, p.y / 105. + 3.) / 8.), 0.);
  float w2 = w + broad.r * .17 + broad.g * .05;
  int i = int(clamp(floor(w2), 0., count - 1.));
  float within = clamp(w2 - float(i), 0., 1.);
  vec4 me = texelFetch(weeks, ivec2(i, 0), 0);
  float wet = step(3.5, me.w);
  float flow = wet * time;

  // Brush marks: long, lengthwise and shared by all weeks. The wet week has none.
  vec2 hair = vec2(p.x / 260., px.y / 7.5);
  float bristle = wave(hair).a, bristleDown = wave(hair + vec2(0., .16)).a;
  float dry = 1. - wet * smoothstep(0., .16, within);

  float seed = float(i) * 2.37;
  vec2 q = wave(p / 230. + vec2(seed, flow * .035)).rg;
  vec2 g = p / 270. + 1.15 * q + vec2(-flow * .03, seed);
  vec4 mixr = wave(g);
  vec3 a = texelFetch(weeks, ivec2(i, 1), 0).rgb, b = texelFetch(weeks, ivec2(i, 2), 0).rgb, c = texelFetch(weeks, ivec2(i, 3), 0).rgb;
  // Thinner than the screen can show: plain weeks close up into one tint instead of flickering. An app's week never is.
  float hairline = me.w >= 0. ? 0. : smoothstep(5., 2., me.y);
  if (hairline > 0.) {
    vec3 one = mix(a, hush, .8);
    a = mix(a, one, hairline); b = mix(b, one, hairline); c = mix(c, one, hairline);
  }
  float m1 = smoothstep(-.4, .4, mixr.r + bristle * .1 * dry), m2 = smoothstep(0., .5, mixr.g + bristle * .12 * dry);
  vec3 paint = sqrt(mix(mix(a * a, b * b, m1), c * c, m2));

  float light = (bristle - bristleDown) * mix(.13, .1, night) * dry;
  float gone = within * me.y, before = (1. - within) * me.y;
  float narrow = smoothstep(4., 40., me.y);
  if (i > 0) light += (smoothstep(3.2, 0., gone) * .1) * narrow;
  if (i < int(count) - 1) light -= exp(-before / 5.) * .13 * narrow;

  // Wet paint is smooth and catches the light in slow, broad folds.
  float fold = wave(g * 1.2 + .4).b, foldX = wave(g * 1.2 + .4 + vec2(.05, 0.)).b, foldY = wave(g * 1.2 + .4 + vec2(0., .05)).b;
  float slope = (fold - foldX) * .7 + (fold - foldY);
  float sheen = 0.;
  light += slope * .7 * (1. - dry);
  sheen += pow(clamp(slope * 4.2 + .1, 0., 1.), 3.) * .5 * (1. - dry);

  // The band's outline.
  float stand = me.w >= 0. ? (1. - narrow) * 11. : 0.;
  float edge = mix(wave(vec2(p.x / 60., 2.)).r * 3.5 + wave(vec2(p.x / 90., px.y < (top + bottom) * .5 ? 5. : 6.)).g * 5., 0., 1. - dry);
  float yd = min(px.y - top, bottom - px.y) + edge + stand - 6.;
  float lastWide = texelFetch(weeks, ivec2(int(count) - 1, 0), 0).y;
  float give = min(1., lastWide / 200.);
  float finger = wave(vec2(px.y / 46., time * .05)).r * 20. + wave(vec2(px.y / 21., 4. - time * .04)).g * 7.;
  float tongue = exp(-pow((px.y - reachY) / (46. + 50. * exp(-abs(reach) / 60.)), 2.));
  float fd = front + finger * give + reach * (.22 + .78 * tongue) - px.x;
  float round1 = 54. * give + 4.;
  vec2 corner = vec2(round1) - vec2(fd, yd);
  float inside = corner.x > 0. && corner.y > 0. ? round1 - length(corner) : min(fd, yd);
  float begin = px.x - start + (wave(vec2(1.5, px.y / 9.)).a * 16. + wave(vec2(3., px.y / 60.)).r * 10.) - 8.;
  float cover = smoothstep(-.6, .6, min(inside, begin));
  // The wet edge stands up from the surface.
  float rim = (1. - dry) * smoothstep(17., 0., inside);
  float below = inside == yd && px.y > (top + bottom) * .5 ? 1. : fd < yd ? .5 : -1.;
  light -= rim * rim * .22 * max(below, 0.);
  sheen += (1. - dry) * smoothstep(5., 9., inside) * smoothstep(15., 9., inside) * (below < 0. ? .5 : .12);

  vec3 col = paint;

  // The object of the week under this pixel; not the warped one, so an object is never cut by a join.
  int o = int(clamp(floor(w), 0., count - 1.));
  vec4 him = texelFetch(weeks, ivec2(o, 0), 0), how = texelFetch(weeks, ivec2(o, 4), 0);
  float rise = him.z, body = 0.;
  int kind = int(him.w + .5);
  vec3 skin = vec3(0.);
  if (him.w >= 0. && rise > .01) {
    float scale = how.x; vec2 u = (px - vec2(him.x, how.y)) / scale; float done = how.z, soft = .8 / ratio / scale;
    if (abs(u.x) < .95 && abs(u.y) < .95) {
      float sunk = (1. - min(rise, 1.)) * .16;
      float d = shape(kind, u, done) + sunk, h = 1.5 / scale;
      vec2 slope2 = vec2(shape(kind, u + vec2(h, 0.), done) + sunk - d, shape(kind, u + vec2(0., h), done) + sunk - d) / h;
      float facing = dot(slope2, vec2(-.45, -.9));
      if (kind == 4) {
        float swell = smoothstep(.12, -.16, d) * smoothstep(-.22, -.05, d) ;
        light += facing * swell * .2 * rise;
        sheen += pow(max(facing, 0.), 4.) * smoothstep(.02, -.05, d) * smoothstep(-.15, -.05, d) * .22 * rise;
      } else {
        // The film of paint is lifted all around the object before it lets go.
        float far = max(d, 0.) * scale;
        light += facing * exp(-far / 9.) * .2 * min(rise, 1.) * step(0., d);
        float under = shape(kind, u - vec2(.02, .055) * rise, done) + sunk;
        light -= smoothstep(.09, -.02, under) * mix(.3, .4, night) * min(rise, 1.) * step(0., d);
        body = ink01(d, soft);
        if (body > 0.) {
          float free = smoothstep(.5, .95, rise + mixr.b * .3);
          skin = mix(paint, dress(kind, u, done, soft), free);
          float bevel = smoothstep(-.022, 0., d);
          skin *= 1. + facing * bevel * .16 + (1. - free) * facing * smoothstep(-.09, 0., d) * .25;
        }
      }
    }
  }
  col = col * (1. + light) + sheen * mix(1., .45, night);

  // After this week: the same strip, unpainted, running on past the edge of the screen.
  float bareY = min(px.y - top, bottom - px.y) - 6.;
  float bare = smoothstep(-.6, .6, bareY) * step(0., px.x - start - 20.);
  float grain = wave(px / 5.).a;
  float line1 = smoothstep(1.6, .4, abs(bareY)) * .3;
  float fade = smoothstep(26., 0., -inside) * .16 * smoothstep(0., -1., inside);
  float tone = (bare * (.055 + grain * .02) + line1 * step(front, px.x) + fade * bare * (1. - night));
  vec4 surface = vec4(mix(ink, paper, night) * tone, tone);
  vec4 result = mix(surface, vec4(col, 1.), cover);
  color = mix(result, vec4(skin, 1.), body);
}`
