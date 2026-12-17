// 팀온 3D 작업실 - 화면(3D) + 패널(할 일, 채팅, 온도, 회의록) + 실시간 연결
import * as THREE from 'three';

// 체험판(GitHub Pages)에서는 demo-backend.js 가 서버 대신 예시 데이터로 대답해요
const DEMO = window.TEAMON_DEMO || null;
const HOME_URL = 'https://xel-seok.github.io/TeamOn/';  // 나가기 → QR 홈 화면
const token = DEMO ? 'demo' : localStorage.teamonToken;
if (!DEMO && (!token || localStorage.teamonRole !== 'student')) location.href = '/';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let S = null;            // 서버에서 받은 현재 상태
let serverOffset = 0;    // 서버 시계 - 내 시계

async function api(path, body) {
  if (DEMO) { const d = await DEMO.api(path, body); if (d.error) toast(d.error); return d; }
  const opt = { headers: { Authorization: 'Bearer ' + token } };
  if (body !== undefined) { opt.method = 'POST'; opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  const res = await fetch(path, opt);
  if (res.status === 401) { localStorage.clear(); location.href = '/'; return; }
  const data = await res.json().catch(() => ({}));
  if (data.error) toast(data.error);
  return data;
}
function toast(text) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = text;
  document.body.appendChild(d); setTimeout(() => d.remove(), 3000);
}
function modal(html, onMount) {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal">${html}</div>`;
  bg.addEventListener('mousedown', (e) => { if (e.target === bg) close(); });
  $('modalRoot').appendChild(bg);
  function close() { bg.remove(); }
  onMount && onMount(bg, close);
  return close;
}
const fmtDate = (ts) => { const d = new Date(ts * 1000); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const fmtDue = (due) => due ? `~${Number(due.slice(5, 7))}/${Number(due.slice(8, 10))}` : '';
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// =====================================================================  3D 장면
const canvas = $('scene');
// 휴대폰·태블릿(터치가 주 입력)이거나 화면이 좁으면 모바일 배치로
const MOBILE = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
document.body.classList.toggle('mobile', MOBILE);
if (MOBILE) $('infoSheet').append($('lanternBox'), $('tempBox'), $('alerts'));

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 2));  // 휴대폰은 화질을 조금 낮춰 부드럽게
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#1e2228');
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

scene.add(new THREE.HemisphereLight('#fff4e0', '#5a4632', 1.1));
const sun = new THREE.DirectionalLight('#ffe9c7', 1.6);
sun.position.set(5, 10, 6); sun.castShadow = true;
sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 });
scene.add(sun);

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}

// 나무 바닥 (판자 무늬를 캔버스로 그려서 붙임)
{
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  for (let i = 0; i < 16; i++) {
    g.fillStyle = i % 2 ? '#c99a63' : '#d2a66e'; g.fillRect(0, i * 32, 512, 32);
    g.fillStyle = 'rgba(80,50,20,.25)'; g.fillRect(0, i * 32, 512, 2);
    g.fillRect((i * 137) % 512, i * 32, 2, 32);
  }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), mat('#ffffff', { map: tex }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
}
// 둥근 러그
{
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.03, 64), mat('#e8dcc4'));
  rug.position.y = 0.015; rug.receiveShadow = true; scene.add(rug);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.04, 8, 96), mat('#b89a6a'));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.04; scene.add(ring);
}
// 벽 (따뜻한 나무색)
box(16, 4.6, 0.3, '#a8754c', 0, 2.3, -8);
box(0.3, 4.6, 16, '#9c6b45', -8, 2.3, 0);
box(0.3, 4.6, 16, '#9c6b45', 8, 2.3, 0);
box(16, 0.5, 0.36, '#7a4f2e', 0, 0.25, -7.9);   // 걸레받이
// 창밖 풍경 (하늘 + 언덕 + 소나무) 을 캔버스로 그려서 창문에 붙임
const outsideTex = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 400;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 400); sky.addColorStop(0, '#bfe0d6'); sky.addColorStop(0.6, '#eef0d8'); sky.addColorStop(1, '#f6ecd2');
  g.fillStyle = sky; g.fillRect(0, 0, 512, 400);
  g.fillStyle = '#9cc7a4'; g.beginPath(); g.moveTo(0, 300); g.quadraticCurveTo(160, 220, 300, 280); g.quadraticCurveTo(420, 240, 512, 270); g.lineTo(512, 400); g.lineTo(0, 400); g.fill();
  const pine = (x, base, h, col) => {
    g.fillStyle = '#5b3a22'; g.fillRect(x - 4, base - 16, 8, 16);
    g.fillStyle = col;
    for (let k = 0; k < 4; k++) {
      const w = h * (0.42 - k * 0.07), y0 = base - 10 - k * h * 0.22;
      g.beginPath(); g.moveTo(x - w, y0); g.lineTo(x + w, y0); g.lineTo(x, y0 - h * 0.38); g.fill();
    }
  };
  [[40, 330, 150], [120, 345, 190], [210, 335, 140], [300, 350, 200], [390, 330, 160], [470, 345, 185]].forEach(([x, b, h], i) => pine(x, b, h, i % 2 ? '#3f8a4f' : '#4f9b5a'));
  g.fillStyle = '#7fb48a'; g.fillRect(0, 370, 512, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
for (let i = -2; i <= 2; i++) {
  const x = i * 3.0;
  const view = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.1), new THREE.MeshBasicMaterial({ map: outsideTex }));
  view.position.set(x, 2.45, -7.84); scene.add(view);
  box(2.8, 0.14, 0.16, '#5b3a22', x, 3.55, -7.78); box(2.8, 0.14, 0.16, '#5b3a22', x, 1.35, -7.78);   // 창틀 위아래
  for (const k of [-1.33, 0, 1.33]) box(0.12, 2.2, 0.16, '#5b3a22', x + k, 2.45, -7.78);               // 창틀 세로
  box(2.6, 0.05, 0.08, '#6b4628', x, 2.45, -7.76);                                                     // 가운데 살
  box(2.9, 0.08, 0.5, '#8a5a36', x, 1.3, -7.6);                                                        // 창턱
}
box(16, 0.3, 0.45, '#5b3a22', 0, 4.45, -7.8);
// 낮은 좌식 탁자 + 방석
box(3.4, 0.14, 1.9, '#b0703f', 0, 0.56, 0);
for (const [x, z] of [[-1.5, -0.8], [1.5, -0.8], [-1.5, 0.8], [1.5, 0.8]]) box(0.16, 0.5, 0.16, '#7b4a28', x, 0.25, z);
box(0.62, 0.03, 0.44, '#f4f4f2', -0.7, 0.645, 0.25); box(0.6, 0.36, 0.03, '#e8e8e6', -0.7, 0.82, 0.03);   // 노트북
box(0.62, 0.03, 0.44, '#f4f4f2', 0.8, 0.645, -0.25); box(0.6, 0.36, 0.03, '#e8e8e6', 0.8, 0.82, -0.47);
box(0.5, 0.01, 0.36, '#fffdf5', 0.1, 0.635, 0.35);                                                       // 종이
{ const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.16, 16), mat('#f2efe8')); cup.position.set(0.35, 0.71, 0.05); cup.castShadow = true; scene.add(cup); }
const cushionColors = ['#d95b5b', '#e7a93b', '#6aa3d9', '#9b7bd1', '#5bb58a', '#d97bb0'];
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2;
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.16, 28), mat(cushionColors[i]));
  c.position.set(Math.sin(a) * 2.7, 0.09, Math.cos(a) * 2.0); c.castShadow = c.receiveShadow = true; scene.add(c);
}
// 화분 (양쪽 구석)
function plant(px, pz) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.8, 24), mat('#b5653b'));
  pot.position.set(px, 0.4, pz); pot.castShadow = true; scene.add(pot);
  for (const [x, y, z, r] of [[0, 1.45, 0, 0.8], [0.45, 1.2, 0.3, 0.55], [-0.45, 1.25, 0.2, 0.55], [0, 2.0, 0, 0.55], [0.1, 1.3, -0.4, 0.5]]) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), mat('#4f9a4f'));
    leaf.position.set(px + x, y, pz + z); leaf.castShadow = true; scene.add(leaf);
  }
}
plant(-6.2, -5.8); plant(6.6, 1.5);
// 등불 10개 (팀 기여로 켜짐) - 창 앞에 매달린 둥근 한지 등
const lanternMeshes = [];
const lanternLight = new THREE.PointLight('#ffb35c', 0, 14);
lanternLight.position.set(0, 3, -6); scene.add(lanternLight);
for (let i = 0; i < 10; i++) {
  const x = -6.75 + i * 1.5, y = 3.55 - (i % 2) * 0.35;
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 4.3 - y), mat('#3a2a1e'));
  cord.position.set(x, (4.3 + y) / 2 + 0.2, -7.0); scene.add(cord);
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 18), mat('#d8d0c0', { emissive: '#000000' }));
  l.scale.set(1, 1.3, 1); l.position.set(x, y, -7.0); scene.add(l);
  for (const dy of [-0.33, 0.33]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 16), mat('#4a2e1c'));
    cap.position.set(x, y + dy, -7.0); scene.add(cap);
  }
  lanternMeshes.push(l);
}
function updateLanterns(lit) {
  lanternMeshes.forEach((l, i) => {
    const on = i < lit;
    l.material.color.set(on ? '#ffe4b0' : '#cbc3b2');
    l.material.emissive.set(on ? '#ff9a2e' : '#000000');
    l.material.emissiveIntensity = on ? 1.3 : 0;
  });
  lanternLight.intensity = lit * 1.2;
}
// 할 일 현황판 (이젤 보드)
const boardCanvas = document.createElement('canvas'); boardCanvas.width = 512; boardCanvas.height = 400;
const boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace;
{
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.03), new THREE.MeshBasicMaterial({ map: boardTex }));
  board.position.set(4.6, 1.8, -3.4); board.rotation.y = -0.6; scene.add(board);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.78, 2.2, 0.08), mat('#5b3a22'));
  frame.position.copy(board.position); frame.rotation.y = -0.6; frame.translateZ(-0.05); scene.add(frame);
  for (const dx of [-1.05, 1.05]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.2, 0.09), mat('#5b3a22'));
    leg.position.copy(board.position); leg.rotation.y = -0.6; leg.translateX(dx); leg.translateZ(-0.06); leg.position.y = 0.4; leg.castShadow = true; scene.add(leg);
  }
}
const FONT = '"Pretendard", "Malgun Gothic", sans-serif', HAND = '"Gaegu", "Pretendard", sans-serif';
function drawBoard(tasks) {
  const g = boardCanvas.getContext('2d');
  g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, 512, 400);
  g.fillStyle = '#23744f'; g.fillRect(0, 0, 512, 62);
  const done = tasks.filter((t) => t.status === 'confirmed').length;
  g.fillStyle = '#fff'; g.font = `800 30px ${FONT}`; g.textBaseline = 'middle'; g.fillText(`할 일 현황판 ${done}/${tasks.length}`, 20, 33);
  const today = todayStr();
  tasks.slice(0, 6).forEach((t, i) => {
    const y = 104 + i * 52;
    g.strokeStyle = t.status === 'confirmed' ? '#2e9b6a' : '#aaa'; g.lineWidth = 3;
    g.fillStyle = t.status === 'confirmed' ? '#2e9b6a' : '#fff';
    g.beginPath(); g.roundRect(18, y - 15, 30, 30, 6); g.fill(); g.stroke();
    if (t.status === 'confirmed') { g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(26, y); g.lineTo(31, y + 6); g.lineTo(41, y - 6); g.stroke(); }
    if (t.status === 'done') { g.fillStyle = '#c9952b'; g.fillRect(27, y - 3, 12, 6); }
    g.fillStyle = '#222'; g.font = `700 31px ${FONT}`; g.fillText(t.title.slice(0, 10), 62, y);
    const dd = t.status === 'todo' && t.due ? dday(t.due, today) : '';
    g.textAlign = 'right';
    if (dd) { g.fillStyle = '#d0453b'; g.font = `700 32px ${HAND}`; g.fillText(`${(t.assignee_name || '').slice(0, 4)} ${dd}`, 495, y); }
    else { g.fillStyle = '#23744f'; g.font = `700 33px ${HAND}`; g.fillText((t.assignee_name || '담당 없음').slice(0, 5), 495, y); }
    g.textAlign = 'left';
  });
  if (!tasks.length) { g.fillStyle = '#888'; g.font = `24px ${FONT}`; g.fillText('아직 할 일이 없어요', 20, 110); }
  boardTex.needsUpdate = true;
}
// 마감까지 남은 날: D-3, D-day, 지나면 D+2
function dday(due, today = todayStr()) {
  const n = Math.round((new Date(due) - new Date(today)) / 86400000);
  return n > 0 ? `D-${n}` : n === 0 ? 'D-day' : `D+${-n}`;
}

// ---- 아바타 (큰 머리의 귀여운 캐릭터)
const avatars = new Map();   // uid -> { group, target, bubble, bubbleUntil, label, name, isMe }
const skin = ['#f6d0b1', '#f0c3a0', '#f8d8be', '#e9b994'];
const shirts = ['#e98b3a', '#6aa8d8', '#b48ad6', '#e0687a', '#5bb58a', '#d8b84a'];
const hairs = ['#3b2618', '#1f1a17', '#5a3a22', '#2b2b2b'];
const hashOf = (id) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7);
const pick = (arr, id) => arr[hashOf(id) % arr.length];

function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function textSprite(text, { bg = 'rgba(28,34,31,.92)', fg = '#fff', size = 34, font = FONT, weight = 800, border = 'rgba(255,255,255,.25)', tail = false } = {}) {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  const f = `${weight} ${size}px ${font}`;
  g.font = f;
  const pad = 24, w = Math.min(900, Math.ceil(g.measureText(text).width) + pad * 2), h = size + 26, th = tail ? 16 : 0;
  c.width = w + 6; c.height = h + th + 6;
  g.font = f;
  g.fillStyle = bg; roundRect(g, 3, 3, w, h, h / 2); g.fill();
  if (border) { g.strokeStyle = border; g.lineWidth = 3; g.stroke(); }
  if (tail) { g.fillStyle = bg; g.beginPath(); g.moveTo(w / 2 - 12, h + 1); g.lineTo(w / 2 + 3, h + th + 2); g.lineTo(w / 2 + 12, h + 1); g.fill(); }
  g.fillStyle = fg; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(text, 3 + w / 2, 3 + h / 2 + 2, w - pad * 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sp.scale.set(c.width / 170, c.height / 170, 1); sp.renderOrder = 10;
  if (tail) sp.center.set(0.5, 0);
  return sp;
}
function nameTag(name, isMe) {
  return textSprite(isMe ? `${name} (나)` : name, isMe ? { bg: '#e8608e', border: 'rgba(255,255,255,.55)' } : {});
}

function makeAvatar(uid, name, isMe) {
  const g = new THREE.Group();
  const h = hashOf(uid), shirt = pick(shirts, uid), sk = pick(skin, uid), hc = pick(hairs, uid + 'h');
  const add = (geo, color, x, y, z, s) => { const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); if (s) m.scale.set(...s); m.castShadow = true; g.add(m); return m; };
  // 몸통 (아래가 넓은 원뿔) + 둥근 어깨 + 손
  add(new THREE.CylinderGeometry(0.26, 0.44, 0.72, 24), shirt, 0, 0.38, 0);
  add(new THREE.SphereGeometry(0.27, 20, 14), shirt, 0, 0.72, 0, [1, 0.55, 1]);
  for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.095, 12, 10), sk, sx * 0.37, 0.5, 0.14);
  // 큰 머리
  add(new THREE.SphereGeometry(0.47, 28, 22), sk, 0, 1.25, 0);
  // 머리카락: 윗머리 + 뒷머리 + (사람마다) 똥머리 / 묶은 머리 / 삐죽 머리
  const cap = add(new THREE.SphereGeometry(0.5, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), hc, 0, 1.27, -0.03);
  cap.rotation.x = -0.32;
  add(new THREE.SphereGeometry(0.48, 24, 18), hc, 0, 1.2, -0.09, [1, 1, 0.92]);
  const style = h % 4;
  if (style === 0) add(new THREE.SphereGeometry(0.17, 16, 12), hc, 0, 1.78, -0.12);
  if (style === 1) { const p = add(new THREE.SphereGeometry(0.15, 14, 12), hc, 0, 1.05, -0.5, [0.9, 1.6, 0.9]); p.rotation.x = 0.3; }
  if (style === 2) for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.2, 14, 12), hc, sx * 0.38, 1.12, -0.05, [0.6, 1.3, 0.9]);   // 옆머리
  // 얼굴: 눈(반짝이 포함), 볼, 웃는 입
  for (const sx of [-1, 1]) {
    add(new THREE.SphereGeometry(0.058, 14, 12), '#221a16', sx * 0.15, 1.25, 0.43, [1, 1.25, 0.6]);
    const hi = add(new THREE.SphereGeometry(0.018, 8, 6), '#ffffff', sx * 0.15 + 0.018, 1.275, 0.47); hi.castShadow = false;
    const ck = add(new THREE.SphereGeometry(0.07, 14, 10), '#f59a9a', sx * 0.26, 1.13, 0.37, [1, 0.6, 0.4]); ck.castShadow = false;
  }
  const mouth = add(new THREE.TorusGeometry(0.06, 0.016, 6, 16, Math.PI), '#9a3b33', 0, 1.13, 0.445);
  mouth.rotation.z = Math.PI; mouth.castShadow = false;
  const label = nameTag(name, isMe);
  label.position.y = 2.1; g.add(label);
  if (isMe) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 48), mat('#ff8fb0', { emissive: '#ff6f91', emissiveIntensity: 0.7 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.05; g.add(ring);
  }
  scene.add(g);
  return { group: g, target: { x: 0, z: 3, ry: Math.PI }, bubble: null, bubbleUntil: 0, label, name, isMe };
}
function showBubble(uid, text) {
  const a = avatars.get(uid); if (!a) return;
  if (a.bubble) a.group.remove(a.bubble);
  a.bubble = textSprite(text.length > 20 ? text.slice(0, 20) + '…' : text, { bg: '#ffffff', fg: '#2a2a2a', size: 40, font: HAND, weight: 700, border: 'rgba(0,0,0,.12)', tail: true });
  a.bubble.position.y = 2.38; a.group.add(a.bubble); a.bubbleUntil = performance.now() + 6000;
}
// 글꼴(Pretendard·Gaegu)이 늦게 받아지면 이름표·현황판을 다시 그려요
Promise.all([document.fonts.load(`800 34px "Pretendard"`), document.fonts.load(`700 40px "Gaegu"`)]).catch(() => {}).then(() => {
  for (const a of avatars.values()) { a.group.remove(a.label); a.label = nameTag(a.name, a.isMe); a.label.position.y = 2.1; a.group.add(a.label); }
  if (S) drawBoard(S.tasks);
});

const positions = {};  // uid -> [x, z, ry] (서버가 알려준 위치)
function syncAvatars() {
  if (!S) return;
  const online = new Set(S.members.filter((m) => m.online).map((m) => m.id));
  online.add(S.me.id);
  for (const m of S.members) {
    if (online.has(m.id) && !avatars.has(m.id)) {
      const a = makeAvatar(m.id, m.name, m.id === S.me.id);
      const p = positions[m.id];
      if (p) { a.group.position.set(p[0], 0, p[1]); a.group.rotation.y = p[2]; a.target = { x: p[0], z: p[1], ry: p[2] }; }
      avatars.set(m.id, a);
    }
  }
  for (const [uid, a] of avatars) if (!online.has(uid)) { scene.remove(a.group); avatars.delete(uid); }
}

// ---- 조작: WASD 이동, 드래그 회전, 휠 확대
const keys = new Set();
const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
addEventListener('keydown', (e) => { if (!typing()) keys.add(e.key.toLowerCase()); });
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
// 시점: 마우스나 손가락 하나로 끌면 회전, 두 손가락 벌리기·휠로 확대/축소
let camYaw = 0, camDist = MOBILE ? 10 : 8;
const clampDist = (d) => Math.max(4, Math.min(14, d));
const pointers = new Map();
let pinchStart = 0, distStart = 0;
const pinchGap = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  document.activeElement?.blur();
  if (pointers.size === 2) { pinchStart = pinchGap(); distStart = camDist; }
  if (MOBILE) closeSheets();
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId); if (!p) return;
  if (pointers.size === 1) camYaw -= (e.clientX - p.x) * (MOBILE ? 0.009 : 0.006);
  p.x = e.clientX; p.y = e.clientY;
  if (pointers.size === 2 && pinchStart) camDist = clampDist(distStart * pinchStart / Math.max(1, pinchGap()));
});
const pointerEnd = (e) => { pointers.delete(e.pointerId); pinchStart = 0; };
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener('wheel', (e) => { camDist = clampDist(camDist + e.deltaY * 0.01); }, { passive: true });

// 휴대폰 조이스틱: 가운데에서 끈 방향·거리만큼 걸어가요
const joy = { x: 0, y: 0 };
if (MOBILE) {
  const base = $('joy'), knob = $('joyKnob');
  let jid = null;
  const jmove = (e) => {
    const r = base.getBoundingClientRect(), R = r.width / 2;
    let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
    const len = Math.hypot(dx, dy);
    if (len > R) { dx *= R / len; dy *= R / len; }
    joy.x = dx / R; joy.y = dy / R;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  base.addEventListener('pointerdown', (e) => { jid = e.pointerId; base.setPointerCapture(jid); jmove(e); });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === jid) jmove(e); });
  const jend = (e) => { if (e.pointerId !== jid) return; jid = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  base.addEventListener('pointerup', jend);
  base.addEventListener('pointercancel', jend);
}

function blocked(x, z) {
  if (Math.abs(x) > 7.3 || Math.abs(z) > 7.3) return true;
  if (Math.abs(x) < 1.75 && Math.abs(z) < 1.05) return true;           // 탁자
  if (Math.hypot(x + 6.2, z + 5.8) < 1.0 || Math.hypot(x - 6.6, z - 1.5) < 1.0) return true;  // 화분
  return false;
}

let lastSent = 0, moved = false;
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const me = S && avatars.get(S.me.id);
  if (me) {
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    let mx = 0, mz = 0;
    if (keys.has('w') || keys.has('arrowup')) { mx += fx; mz += fz; }
    if (keys.has('s') || keys.has('arrowdown')) { mx -= fx; mz -= fz; }
    if (keys.has('d') || keys.has('arrowright')) { mx += -fz; mz += fx; }
    if (keys.has('a') || keys.has('arrowleft')) { mx -= -fz; mz -= fx; }
    const jl = Math.hypot(joy.x, joy.y);
    if (jl > 0.15) { mx += fx * -joy.y + -fz * joy.x; mz += fz * -joy.y + fx * joy.x; }  // 조이스틱 위 = 앞으로
    if (mx || mz) {
      const len = Math.hypot(mx, mz), sp = 3.2 * dt * (jl > 0.15 ? Math.min(1, jl) : 1);
      const p = me.group.position;
      const nx = p.x + (mx / len) * sp, nz = p.z + (mz / len) * sp;
      if (!blocked(nx, p.z)) p.x = nx;
      if (!blocked(p.x, nz)) p.z = nz;
      me.group.rotation.y = Math.atan2(mx, mz);
      me.group.position.y = Math.abs(Math.sin(performance.now() / 110)) * 0.08;  // 걷는 느낌
      moved = true;
    } else me.group.position.y = 0;
    if (moved && performance.now() - lastSent > 100) {
      send({ t: 'move', x: me.group.position.x, z: me.group.position.z, ry: me.group.rotation.y });
      lastSent = performance.now(); moved = false;
    }
    const p = me.group.position;
    camera.position.set(p.x + Math.sin(camYaw) * camDist, camDist * 0.62, p.z + Math.cos(camYaw) * camDist);
    camera.lookAt(p.x, 1, p.z);
  } else { camera.position.set(0, 6, 10); camera.lookAt(0, 1, 0); }

  for (const [uid, a] of avatars) {
    if (S && uid === S.me.id) continue;
    const g = a.group, t = a.target, k = Math.min(1, dt * 8);
    const dist = Math.hypot(t.x - g.position.x, t.z - g.position.z);
    g.position.x += (t.x - g.position.x) * k; g.position.z += (t.z - g.position.z) * k;
    g.position.y = dist > 0.02 ? Math.abs(Math.sin(performance.now() / 110)) * 0.08 : 0;
    let d = t.ry - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * k;
  }
  for (const a of avatars.values()) if (a.bubble && performance.now() > a.bubbleUntil) { a.group.remove(a.bubble); a.bubble = null; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// =====================================================================  실시간 연결 (웹소켓)
let ws = null, sentInitial = false;
function send(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }
function connect() {
  ws = DEMO ? DEMO.socket() : new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?token=${encodeURIComponent(token)}`);
  ws.onmessage = (ev) => {
    const d = JSON.parse(ev.data);
    if (d.t === 'hello') {
      sentInitial = false;
      for (const [uid, p] of Object.entries(d.pos)) {
        if (S && uid === S.me.id && avatars.has(uid)) continue;   // 내 위치는 내가 정함
        positions[uid] = p;
        const a = avatars.get(uid); if (a) a.target = { x: p[0], z: p[1], ry: p[2] };
      }
      refresh();
    } else if (d.t === 'join' || d.t === 'move') {
      positions[d.uid] = d.pos;
      const a = avatars.get(d.uid);
      if (a) a.target = { x: d.pos[0], z: d.pos[1], ry: d.pos[2] };
    } else if (d.t === 'leave') {
      refreshSoon();
    } else if (d.t === 'chat') {
      if (S) {
        S.messages.push(d.msg); renderChat();
        if (MOBILE && openSheet !== 'chat' && d.msg.uid !== S.me.id) { unread++; updateBadges(); }
      }
      showBubble(d.msg.uid, d.msg.text);
    } else if (d.t === 'speech') {
      showBubble(d.uid, '🎙 ' + d.text);
    } else if (d.t === 'consent_cancel') {
      toast(d.text);
    } else if (d.t === 'meeting_started') {
      toast('모두 동의해서 회의 모드를 시작했어요');
    } else if (d.t === 'meeting_ended') {
      toast('회의가 끝났어요. AI가 회의록을 정리하고 있어요');
    } else if (d.t === 'late_consent') {
      askConsent('지금 회의 모드(녹음)가 진행 중이에요. 참여하고 내 발언을 회의록에 남길까요?');
    } else if (d.t === 'refresh') refreshSoon();
  };
  ws.onclose = () => setTimeout(connect, 2000);
}

// =====================================================================  화면 그리기
let refreshTimer = null;
function refreshSoon() { clearTimeout(refreshTimer); refreshTimer = setTimeout(refresh, 120); }
async function refresh() {
  const data = await api('/api/state');
  if (!data || data.error) return;
  S = data; serverOffset = S.now - Date.now() / 1000;
  // 처음 들어왔을 때 자리 정하기 (탁자 둘레 아무 방석 근처)
  if (!positions[S.me.id] || (positions[S.me.id][0] === 0 && positions[S.me.id][1] === 3)) {
    const a = Math.random() * Math.PI * 2;
    positions[S.me.id] = [Math.sin(a) * 2.8, Math.cos(a) * 2.1, a + Math.PI];
  }
  syncAvatars();
  const mine = avatars.get(S.me.id);
  if (mine && !sentInitial && ws && ws.readyState === 1) {   // 내 실제 위치를 팀원에게 알림
    send({ t: 'move', x: mine.group.position.x, z: mine.group.position.z, ry: mine.group.rotation.y });
    sentInitial = true;
  }
  renderAll();
}

function renderAll() {
  $('teamName').textContent = S.team.name;
  $('chatTitle').textContent = S.team.name;
  $('members').innerHTML = S.members.map((m) => `<span><i class="dot ${m.online ? 'on' : ''}"></i>${esc(m.name)}</span>`).join('');
  // 등불
  const L = S.lanterns;
  $('lvl').textContent = `Lv.${L.level}`;
  $('dots').innerHTML = Array.from({ length: 10 }, (_, i) => `<span class="${i < L.lit ? 'on' : ''}"></span>`).join('');
  $('lanternText').textContent = `모두의 기여로 등불 ${L.lit}개가 켜졌어요 · ${10 - L.lit}개 더!`;
  updateLanterns(L.lit);
  // 온도
  const T = S.temp;
  $('tempVal').innerHTML = `${T.value.toFixed(1)}<small>℃</small>`;
  const why = [...new Set(T.events.slice(0, 2).map((e) => e.text))].join(' · ');
  $('tempDelta').innerHTML = (T.week_delta === 0 ? '<span class="muted">이번 주 변화 없음</span>'
    : `이번 주 <b class="${T.week_delta > 0 ? 'up' : 'down'}">${T.week_delta > 0 ? '+' : ''}${T.week_delta.toFixed(1)}℃</b>`)
    + (why ? `<div class="muted">${esc(why)}</div>` : '');
  renderTasks(); renderChat(); renderAlerts(); renderStatus(); renderMap(); drawBoard(S.tasks);
  handleConsent(); handleSTT();
}

function renderStatus() {
  const m = S.live.meeting, c = S.live.consent;
  const online = S.members.filter((x) => x.online).length;
  const btn = $('btnMeeting');
  btn.classList.toggle('rec', !!m); btn.disabled = false;
  btn.querySelector('.i').textContent = m ? '⏹' : '⏺';
  if (m) {
    const sec = Math.max(0, Math.floor(Date.now() / 1000 + serverOffset - m.started));
    const mine = m.attendees.includes(S.me.id);
    $('status').innerHTML = `<div class="line"><span class="rec">회의 모드 녹음 중 ${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}</span><span class="cnt">🌿 ${online}명이 함께 있어요</span></div>
      <div class="muted">${m.attendees.length}명 모두 녹음에 동의했어요 · 방 안 대화는 ${esc(S.team.name)}만 들을 수 있어요 · ${mine ? sttMsg : '나는 녹음에 참여하지 않았어요'}</div>`;
    $('meetingLabel').textContent = '회의 종료';
  } else if (c) {
    $('status').innerHTML = `<div class="line"><span class="vote">🗳 동의 ${c.yes.length}/${c.need.length}</span><span class="cnt">${esc(c.by)}님이 회의를 제안했어요</span></div><div class="muted">모두 동의해야 녹음이 시작돼요</div>`;
    $('meetingLabel').textContent = '동의 대기 중'; btn.disabled = true;
  } else {
    $('status').innerHTML = `<div class="line"><span class="cnt">🌿 ${online}명이 함께 있어요</span></div><div class="muted">'회의 시작'을 누르면 모두의 동의를 받아 녹음해요 · 방 안 대화는 ${esc(S.team.name)}만 볼 수 있어요</div>`;
    $('meetingLabel').textContent = '회의 시작';
  }
}
setInterval(() => S && S.live.meeting && renderStatus(), 1000);

function renderTasks() {
  const me = S.me.id, today = todayStr();
  const done = S.tasks.filter((t) => t.status === 'confirmed').length;
  $('taskCount').textContent = `${done}/${S.tasks.length} 완료`;
  $('taskList').innerHTML = S.tasks.length ? S.tasks.map((t) => {
    const ck = t.status === 'confirmed' ? '✅' : t.status === 'done' ? '⏳' : '⬜';
    const near = t.status === 'todo' && t.due && dday(t.due, today);
    const dd = near && (t.due < today || dday(t.due, today) === 'D-day' || Number(dday(t.due, today).slice(2)) <= 3) ? `<span class="dday">${near}</span>` : '';
    let act = '';
    if (!t.assignee) act = `<button class="small primary" data-act="take" data-id="${t.id}">내가 맡기</button>`;
    else if (t.assignee === me && t.status === 'todo') act = `<button class="small primary" data-act="done" data-id="${t.id}">완료</button>`;
    else if (t.assignee === me && t.status === 'done') act = `<button class="small" data-act="undo" data-id="${t.id}">되돌리기</button>`;
    else if (t.status === 'done') act = `<button class="small primary" data-act="confirm" data-id="${t.id}">확인</button>`;
    const del = t.status !== 'confirmed' && (t.created_by === me || t.assignee === me)
      ? `<button class="small" title="삭제" data-act="delete" data-id="${t.id}">✕</button>` : '';
    const sub = [t.due && t.status === 'todo' ? fmtDue(t.due) : '', t.status === 'done' ? '팀원 확인 대기' : '', t.source ? '회의에서 배정' : '', t.confirmed_by_name ? esc(t.confirmed_by_name) + ' 확인' : ''].filter(Boolean).join(' · ');
    return `<div class="task ${t.status}"><span class="ck">${ck}</span><div class="t"><span class="tt">${esc(t.title)} · ${esc(t.assignee_name || '담당 없음')}</span>${dd}${sub ? `<div class="who">${sub}</div>` : ''}</div>${act}${del}</div>`;
  }).join('') : '<div class="muted">아직 할 일이 없어요. 아래에서 추가하거나, 회의를 하면 AI가 정리해 줘요.</div>';
  const sel = $('addTask').assignee, keep = sel.value;
  sel.innerHTML = '<option value="">담당 없음</option>' + S.members.map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('');
  sel.value = keep;
}
$('taskList').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  if (b.dataset.act === 'delete' && !confirm('이 할 일을 지울까요?')) return;
  await api(`/api/tasks/${b.dataset.id}/${b.dataset.act}`, {});
});
$('btnAddToggle').onclick = () => { const f = $('addTask'); f.classList.toggle('hidden'); if (!f.classList.contains('hidden')) f.title.focus(); };
$('addTask').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const r = await api('/api/tasks', { title: f.title.value, assignee: f.assignee.value, due: f.due.value });
  if (r && r.ok) { f.title.value = ''; f.due.value = ''; }
});

function renderChat() {
  const list = $('chatList');
  const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
  const items = S.messages.map((m) => ({ ts: m.ts, html: chatMsgHTML(m) }));
  for (const m of S.meetings) {
    items.push({ ts: m.started, html: `<div class="sysmsg"><span>🎙 회의 모드 시작 · ${m.attendees.length}명 모두 동의</span></div>` });
    if (m.minutes && (m.status === 'pending' || m.status === 'approved')) items.push({ ts: (m.ended || m.started) + 1, html: aiCardHTML(m) });
  }
  items.sort((x, y) => x.ts - y.ts);
  list.innerHTML = items.map((x) => x.html).join('') || '<div class="muted">첫 메시지를 남겨 보세요.</div>';
  if (atBottom || list.dataset.init !== '1') { list.scrollTop = list.scrollHeight; list.dataset.init = '1'; }
}
function chatMsgHTML(m) {
  let body = esc(m.text);
  if (m.file) {
    const f = m.file;
    body = `📎 <a href="${f.url || `/api/files/${f.id}?token=${encodeURIComponent(token)}`}" target="_blank">${esc(f.name)}</a> <span class="muted">${(f.size / 1048576).toFixed(1)}MB</span>`;
    if (f.confirmed_by_name) body += `<div class="muted">✔ ${esc(f.confirmed_by_name)} 확인</div>`;
    else if (f.uid !== S.me.id) body += ` <button class="small primary" data-file="${f.id}">확인</button>`;
    else body += `<div class="muted">팀원 확인 대기</div>`;
  }
  const me = m.uid === S.me.id;
  return `<div class="msg ${me ? 'me' : ''}"><div class="av" style="background:${pick(shirts, m.uid)}"></div><div class="mb"><div class="n">${esc(m.name)}${me ? ' (나)' : ''} <span class="muted">${fmtDate(m.ts)}</span></div><div class="b">${body}</div></div></div>`;
}
function aiCardHTML(m) {
  const nameOf = (id) => S.members.find((x) => x.id === id)?.name || '담당 없음';
  const d = new Date(m.started * 1000);
  const tasks = m.minutes.tasks.slice(0, 4).map((t) => `<li>${esc(nameOf(t.assignee))}: ${esc(t.title)} ${fmtDue(t.due)}</li>`).join('');
  const act = m.status === 'approved' ? '<span class="muted">✅ 모두 승인했어요</span>' : `<button class="linkbtn" data-open="${m.id}">내용 확인 · 승인</button>`;
  return `<div class="msg"><div class="av ai">AI</div><div class="mb"><div class="n">팀온 회의록</div><div class="b ai">${d.getMonth() + 1}/${d.getDate()} 회의 정리 완료${tasks ? `<ul>${tasks}</ul>` : `<div class="muted">${esc(m.minutes.summary.slice(0, 60))}</div>`}${act}</div></div></div>`;
}
$('chatList').addEventListener('click', async (e) => {
  const o = e.target.closest('button[data-open]'); if (o) return openMinutes(o.dataset.open);
  const b = e.target.closest('button[data-file]'); if (b) await api(`/api/files/${b.dataset.file}/confirm`, {});
});
$('chatForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('chatInput').value.trim(); if (!v) return;
  send({ t: 'chat', text: v }); $('chatInput').value = '';
});

function renderAlerts() {
  const list = S.alerts;
  $('alertList').innerHTML = list.length ? list.map((a, i) => {
    let btn = '';
    if (a.kind === 'recommend') btn = ` <button class="small primary" data-take="${a.task}">내가 맡기</button>`;
    if (a.kind === 'missed' || a.kind === 'approve') btn = ` <button class="small" data-open="${a.meeting}">보기</button>`;
    const text = esc(a.text).replace(/&#39;(.+?)&#39;/g, '<b>\'$1\'</b>');
    return `<div class="alert">${a.kind === 'recommend' ? '💡' : a.kind === 'overdue' ? '⏰' : a.kind === 'due' ? '⏳' : '•'} ${text}${btn}</div>`;
  }).join('') : '<div class="muted">새 알림이 없어요.</div>';
  updateBadges();
}
$('alertList').addEventListener('click', async (e) => {
  const t = e.target.closest('button[data-take]'); if (t) { await api(`/api/tasks/${t.dataset.take}/take`, {}); toast('맡았어요! 할 일 현황판에 들어갔어요'); }
  const o = e.target.closest('button[data-open]'); if (o) openMinutes(o.dataset.open);
});

// 미니맵: 조별 작업실과 지금 들어와 있는 사람 수 (다른 조는 들어갈 수 없어요 🔒)
function renderMap() {
  const rooms = S.rooms || [{ id: S.team.id, name: S.team.name, online: S.members.filter((m) => m.online).length }];
  $('mapGrid').innerHTML = rooms.map((r) => {
    if (r.id === S.team.id) {
      const pips = S.members.filter((m) => m.online).slice(0, 6).map((m) => `<i style="background:${pick(shirts, m.id)}"></i>`).join('');
      return `<div class="room-cell mine">${esc(r.name)} 우리<div class="pips">${pips}</div></div>`;
    }
    return r.online ? `<div class="room-cell">${esc(r.name)} 🔒<div class="n">${r.online}명</div></div>`
      : `<div class="room-cell empty">${esc(r.name)}<div class="n">비어 있음</div></div>`;
  }).join('') + '<div class="room-cell lobby soon" title="준비 중인 기능이에요">로비 <em>준비 중</em></div>';
}

// =====================================================================  회의 모드 (동의 → 녹음 → AI 회의록)
let consentOpen = false;
function askConsent(text) {
  if (consentOpen) return; consentOpen = true;
  modal(`<h2>🎙 회의 모드 녹음 동의</h2><p>${esc(text)}</p>
    <p class="muted">• 내 발언은 이 브라우저의 음성 인식으로 글자로 바뀌어 기록돼요 (크롬 권장, 음성 인식은 브라우저 회사 서버를 거쳐요).<br>
    • 회의 중 채팅도 회의록 재료로 들어가요.<br>• AI가 회의록을 만든 뒤 원본 기록은 바로 지워져요.</p>
    <div class="row"><button id="cNo">동의 안 함</button><button class="primary" id="cYes">동의</button></div>`,
  (bg, close) => {
    bg.querySelector('#cYes').onclick = () => { send({ t: 'consent', agree: true }); consentOpen = false; close(); };
    bg.querySelector('#cNo').onclick = () => { send({ t: 'consent', agree: false }); consentOpen = false; close(); };
  });
}
function handleConsent() {
  const c = S.live.consent;
  if (c && c.need.includes(S.me.id) && !c.yes.includes(S.me.id)) askConsent(`${c.by}님이 회의 모드(녹음)를 시작하려 해요. 동의하시나요? 팀원 모두가 동의해야 시작돼요.`);
}
$('btnMeeting').onclick = () => {
  if (S.live.meeting) {
    if (!S.live.meeting.attendees.includes(S.me.id)) return toast('녹음에 참여한 사람만 회의를 끝낼 수 있어요');
    if (confirm('회의를 끝내고 AI 회의록을 만들까요?')) send({ t: 'meeting_end' });
  } else if (!S.live.consent) send({ t: 'meeting_propose' });
};

// 음성 인식 (브라우저 내장 Web Speech API) - 각자 자기 마이크만 받아쓰므로 누가 말했는지 자동으로 구분돼요
let rec = null, recOn = false, sttMsg = '🎙 음성 기록 중';
function handleSTT() {
  const m = S.live.meeting;
  if (m && m.attendees.includes(S.me.id)) startSTT(); else stopSTT();
}
function startSTT() {
  if (recOn) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { sttMsg = '이 브라우저는 음성 인식이 안 돼요 → 채팅이 회의록에 들어가요'; return; }
  recOn = true; sttMsg = '🎙 음성 기록 중';
  rec = new SR(); rec.lang = 'ko-KR'; rec.continuous = true; rec.interimResults = false;
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) { const t = e.results[i][0].transcript.trim(); if (t) send({ t: 'speech', text: t }); }
    }
  };
  rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { recOn = false; sttMsg = '마이크 권한이 없어요 → 채팅으로 남겨 주세요'; renderStatus(); } };
  rec.onend = () => { if (recOn) setTimeout(() => { try { rec.start(); } catch { } }, 300); };
  try { rec.start(); } catch { }
}
function stopSTT() { if (!recOn) return; recOn = false; try { rec.stop(); } catch { } }

// 회의록 창
const statusLabel = (m) => ({ recording: '🔴 녹음 중', analyzing: '🤖 AI 정리 중…', pending: `✋ 승인 대기 ${m.approvals.length}/${m.attendees.length}`, approved: '✅ 승인됨' }[m.status]);
function minutesHTML(m, editing) {
  const me = S.me.id, mins = m.minutes;
  const head = `<div><b>${fmtDate(m.started)} 회의</b> · ${statusLabel(m)}<div class="muted">참석: ${m.attendee_names.map(esc).join(', ')}${m.approval_names.length ? ' · 승인: ' + m.approval_names.map(esc).join(', ') : ''}</div></div>`;
  if (!mins) return `<div class="meeting" id="m_${m.id}">${head}</div>`;
  const nameOf = (id) => S.members.find((x) => x.id === id)?.name || '담당 없음';
  if (editing) {
    const opts = (sel) => '<option value="">담당 없음</option>' + S.members.map((x) => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
    return `<div class="meeting" id="m_${m.id}">${head}
      <p><b>요약</b></p><textarea class="eSum">${esc(mins.summary)}</textarea>
      <p><b>정한 것</b> <span class="muted">(한 줄에 하나)</span></p><textarea class="eDec">${esc(mins.decisions.join('\n'))}</textarea>
      <p><b>할 일</b></p><div class="eTasks">${mins.tasks.map((t) => `<div class="trow"><input value="${esc(t.title)}"><select>${opts(t.assignee)}</select><input type="date" value="${t.due || ''}"><button class="small" data-rm>✕</button></div>`).join('')}</div>
      <button class="small" data-addrow>+ 할 일 추가</button>
      <div class="row"><button data-cancel>취소</button><button class="primary" data-save="${m.id}">저장 (다시 승인 받기)</button></div></div>`;
  }
  const canAct = m.status === 'pending' && m.attendees.includes(me);
  return `<div class="meeting" id="m_${m.id}">${head}
    ${mins.note ? `<p class="muted">⚠ ${esc(mins.note)}</p>` : ''}
    <p>${esc(mins.summary)}</p>
    ${mins.decisions.length ? `<p><b>정한 것</b></p><ul>${mins.decisions.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
    ${mins.tasks.length ? `<p><b>할 일 배정</b>${m.status === 'approved' ? ' <span class="muted">(현황판에 추가됨)</span>' : ' <span class="muted">(전원 승인 시 현황판에 추가)</span>'}</p><ul>${mins.tasks.map((t) => `<li>${esc(t.title)} · ${esc(nameOf(t.assignee))} ${fmtDue(t.due)}</li>`).join('')}</ul>` : ''}
    ${canAct ? `<div class="row"><button data-edit="${m.id}">고치기</button>${m.approvals.includes(me) ? '<span class="muted">승인했어요</span>' : `<button class="primary" data-approve="${m.id}">내용 확인 · 승인</button>`}</div>` : ''}
  </div>`;
}
let minutesClose = null, minutesEditing = null;
function openMinutes(focusId) {
  minutesClose && minutesClose();
  minutesEditing = null;
  minutesClose = modal(`<h2>📝 회의록</h2><p class="muted">회의에 빠졌어도 여기서 요약을 보고 따라올 수 있어요. 대화 원본은 정리 후 지워져요.</p><div id="mList"></div><div class="row"><button data-close>닫기</button></div>`, (bg, close) => {
    const draw = () => {
      bg.querySelector('#mList').innerHTML = S.meetings.length ? S.meetings.map((m) => minutesHTML(m, minutesEditing === m.id)).join('') : '<p class="muted">아직 회의가 없어요.</p>';
    };
    draw(); bg._draw = draw;
    if (focusId) bg.querySelector('#m_' + focusId)?.scrollIntoView();
    bg.addEventListener('click', async (e) => {
      const t = e.target;
      if (t.dataset.close !== undefined) { close(); minutesClose = null; }
      else if (t.dataset.approve) { await api(`/api/meetings/${t.dataset.approve}/approve`, {}); }
      else if (t.dataset.edit) { minutesEditing = t.dataset.edit; draw(); }
      else if (t.dataset.cancel !== undefined) { minutesEditing = null; draw(); }
      else if (t.dataset.rm !== undefined) t.closest('.trow').remove();
      else if (t.dataset.addrow !== undefined) {
        const box = t.previousElementSibling, row = document.createElement('div'); row.className = 'trow';
        row.innerHTML = `<input placeholder="할 일"><select><option value="">담당 없음</option>${S.members.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><input type="date"><button class="small" data-rm>✕</button>`;
        box.appendChild(row);
      } else if (t.dataset.save) {
        const card = t.closest('.meeting');
        const tasks = [...card.querySelectorAll('.trow')].map((r) => { const [ti, se, du] = r.querySelectorAll('input, select'); return { title: ti.value, assignee: se.value, due: du.value }; });
        await api(`/api/meetings/${t.dataset.save}/edit`, {
          summary: card.querySelector('.eSum').value,
          decisions: card.querySelector('.eDec').value.split('\n'), tasks });
        minutesEditing = null;
      }
    });
    minutesRedraw = () => { if (!minutesEditing && bg.isConnected) draw(); };
  });
}
let minutesRedraw = () => { };
const _renderAll = renderAll;
renderAll = function () { _renderAll(); minutesRedraw(); };   // 회의록 창이 열려 있으면 같이 새로고침
$('btnMinutes').onclick = () => openMinutes();

// =====================================================================  온도 이유 / 이의 제기 / 자료 / 나가기
$('btnWhy').onclick = () => {
  const T = S.temp;
  modal(`<h2>🌡 내 팀플 온도 ${T.value.toFixed(1)}℃</h2>
    <p class="muted">모두 36.5℃에서 시작해 아래 규칙대로 오르내려요. 이 숫자는 나와 교수님만 볼 수 있어요.</p>
    <p><b>규칙</b></p><ul>${T.rules.map((r) => `<li>${esc(r.text)} <b class="${r.delta > 0 ? 'up' : 'down'}">${r.delta > 0 ? '+' : ''}${r.delta}℃</b></li>`).join('')}</ul>
    <p><b>최근 변화</b></p>${T.events.length ? `<ul>${T.events.map((e) => `<li>${fmtDate(e.ts)} ${esc(e.text)} <b class="${e.delta > 0 ? 'up' : 'down'}">${e.delta > 0 ? '+' : ''}${e.delta}℃</b></li>`).join('')}</ul>` : '<p class="muted">아직 변화가 없어요.</p>'}
    <div class="row"><button data-x>닫기</button></div>`, (bg, close) => bg.querySelector('[data-x]').onclick = close);
};
$('btnObj').onclick = () => {
  modal(`<h2>이의 제기</h2><p class="muted">온도가 실제 기여와 다르다고 생각하면 이유를 적어 주세요. 교수님께 전달돼요.</p>
    <textarea id="objText" style="width:100%;min-height:100px" placeholder="예: 11/10 회의는 병원 진료로 미리 말하고 빠졌어요"></textarea>
    <div class="row"><button data-x>취소</button><button class="primary" data-send>보내기</button></div>`, (bg, close) => {
    bg.querySelector('[data-x]').onclick = close;
    bg.querySelector('[data-send]').onclick = async () => {
      const r = await api('/api/objection', { text: bg.querySelector('#objText').value });
      if (r && r.ok) { toast('교수님께 전달했어요'); close(); }
    };
  });
};
// 휴대폰: 할 일·채팅·내 정보는 아래에서 올라오는 시트로 하나씩 열려요
const SHEETS = { tasks: 'tasks', chat: 'chat', info: 'infoSheet' };
const SHEET_BTN = { tasks: 'btnTasks', chat: 'btnChat', info: 'btnInfo' };
let openSheet = null, unread = 0;
function toggleSheet(name) {
  openSheet = openSheet === name ? null : name;
  for (const [k, id] of Object.entries(SHEETS)) {
    $(id).classList.toggle('sheet-open', openSheet === k);
    $(SHEET_BTN[k]).classList.toggle('on', openSheet === k);
  }
  if (openSheet === 'chat') { unread = 0; const l = $('chatList'); l.scrollTop = l.scrollHeight; }
  updateBadges();
}
function closeSheets() { if (openSheet) toggleSheet(openSheet); }
function updateBadges() {
  const set = (id, n) => { const b = $(id); b.querySelector('.tbadge')?.remove(); if (n) b.insertAdjacentHTML('beforeend', `<span class="tbadge">${n}</span>`); };
  set('btnChat', MOBILE ? unread : 0);
  set('btnInfo', MOBILE && S ? S.alerts.length : 0);
}
$('btnTasks').onclick = () => MOBILE ? toggleSheet('tasks') : $('tasks').classList.toggle('hidden');
$('btnChat').onclick = () => toggleSheet('chat');
$('btnInfo').onclick = () => toggleSheet('info');
$('btnUpload').onclick = () => $('fileInput').click();
$('btnClip').onclick = () => $('fileInput').click();
$('fileInput').onchange = async (e) => {
  const file = e.target.files[0]; if (!file) return;
  const fd = new FormData(); fd.append('file', file);
  toast('올리는 중…');
  const data = DEMO ? DEMO.upload(file) : await fetch('/api/upload', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd })
    .then((r) => r.json()).catch(() => ({}));
  toast(data.error || '자료를 올렸어요. 팀원이 확인하면 기여로 기록돼요');
  e.target.value = '';
};
$('btnOut').onclick = () => {
  if (!confirm('작업실에서 나가 홈 화면으로 갈까요?')) return;
  if (DEMO) { location.href = '../'; return; }
  localStorage.clear(); location.href = HOME_URL;
};

refresh().then(connect);
