export const VERT = `#version 300 es
const vec2 verts[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(verts[gl_VertexID], 0.0, 1.0);
}
`;

export const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec2 uPointer;
uniform vec2 uSpot;
uniform float uTime;
uniform float uMorph;
uniform float uScale;
uniform int uFrom;
uniform int uTo;
uniform vec3 uJelly;
uniform vec3 uMilk;
out vec4 fragColor;

float sdSphere(vec3 p, float r) { return length(p) - r; }

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float mold(int id, vec3 p) {
  float wobble = sin(p.y * 3.0 + uTime * 2.2) * 0.025;
  if (id == 1) return sdRoundBox(p, vec3(0.62, 0.82, 0.16), 0.14) + wobble;
  if (id == 2) return sdRoundBox(p, vec3(0.78, 0.56, 0.18), 0.16) + wobble;
  if (id == 3) {
    float body = sdSphere(p, 0.78);
    float tool = sdRoundBox(p - vec3(0.42, 0.18, 0.0), vec3(0.12, 0.42, 0.12), 0.08);
    return min(body, tool) + wobble;
  }
  return sdSphere(p, 0.92 + sin(uTime * 1.8) * 0.025) + wobble;
}

float frontZ(int id) {
  if (id == 1) return 0.27;
  if (id == 2) return 0.31;
  if (id == 3) return 0.7;
  return 0.84;
}

float mapScene(vec3 p) {
  vec3 q = p;
  q.x -= (uPointer.x - 0.5) * 0.18;
  q.y -= (uPointer.y - 0.5) * 0.12;
  float a = mold(uFrom, q);
  float b = mold(uTo, q);
  return mix(a, b, smoothstep(0.0, 1.0, uMorph));
}

vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.002, 0.0);
  return normalize(vec3(
    mapScene(p + e.xyy) - mapScene(p - e.xyy),
    mapScene(p + e.yxy) - mapScene(p - e.yxy),
    mapScene(p + e.yyx) - mapScene(p - e.yyx)
  ));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec2 spot = (uSpot - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  vec3 ro = vec3(0.0, 0.0, 3.4);
  vec3 rd = normalize(vec3(uv - spot, -1.55));
  float t = 0.0;
  float hit = -1.0;
  for (int i = 0; i < 72; i++) {
    vec3 p = ro + rd * t;
    p /= max(uScale, 0.2);
    float d = mapScene(p) * uScale;
    if (d < 0.002) { hit = t; break; }
    t += d;
    if (t > 8.0) break;
  }

  vec3 milk = uMilk;
  float vignette = smoothstep(1.25, 0.2, length(uv));
  vec3 col = mix(milk * 0.92, milk, vignette);

  if (hit > 0.0) {
    vec3 p = (ro + rd * hit) / max(uScale, 0.2);
    vec3 n = normalAt(p);
    vec3 light = normalize(vec3(-0.45, 0.8, 0.55));
    float diff = clamp(dot(n, light), 0.0, 1.0);
    float fres = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
    vec3 jelly = uJelly;
    col = jelly * (0.42 + 0.58 * diff);
    col += vec3(1.0) * pow(clamp(dot(reflect(-light, n), -rd), 0.0, 1.0), 28.0) * 0.55;
    col = mix(col, milk, fres * 0.28);
    col += jelly * 0.12;

    vec3 q = p;
    q.x -= (uPointer.x - 0.5) * 0.18;
    q.y -= (uPointer.y - 0.5) * 0.12;
    vec3 look = vec3((uPointer.x - 0.5) * 0.08, (uPointer.y - 0.5) * 0.05, 0.0);
    float eyeZ = mix(frontZ(uFrom), frontZ(uTo), smoothstep(0.0, 1.0, uMorph));
    vec3 eyeL = vec3(-0.22, 0.12, eyeZ) + look;
    vec3 eyeR = vec3(0.22, 0.12, eyeZ) + look;
    float eyes = min(sdSphere(q - eyeL, 0.16), sdSphere(q - eyeR, 0.16));
    if (eyes < 0.0) {
      float pupil = min(sdSphere(q - eyeL - vec3(0.025, -0.012, 0.05), 0.075), sdSphere(q - eyeR - vec3(0.025, -0.012, 0.05), 0.075));
      col = pupil < 0.0 ? vec3(0.08, 0.05, 0.06) : vec3(1.0);
    }
  }

  fragColor = vec4(pow(col, vec3(0.92)), 1.0);
}
`;
