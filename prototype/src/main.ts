import { makeBot, PolicyName, Bot } from './bots';
import { BUILD, CFG } from './config';
import { Hd2dRenderer } from './hd2d';
import { Renderer } from './render';
import { branchCells, BranchId, ClassId, CLASSES, END_PICKS, Input, KEY_PICKS, Look, LOOKS, NO_INPUT, Pick, RunLog, Setting, Sim, STAT_KEYS, StatKey, TREE_PICKS, UPGRADES, UpgradeKind } from './sim';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

/** proto-0.4: two ways to draw the same game. Only the active one consumes the simulation's visual events. */
interface View {
  readabilityPass: boolean;
  consume(sim: Sim): void;
  update(dt: number, sim: Sim): void;
  draw(sim: Sim, out: CanvasRenderingContext2D, ow: number, oh: number): { ox: number; oy: number; scale: number; w: number; h: number };
  /** proto-0.6: the world point under a window point (canvas pixels), as last drawn */
  toWorld(sim: Sim, sx: number, sy: number): { x: number; y: number } | null;
}
const flatView = new Renderer();
let hdView: Hd2dRenderer | null = null;
const viewFor = (l: Look): View => (l === 'hd2d' ? (hdView ??= new Hd2dRenderer()) : flatView);
const LOOK_NAME: Record<Look, string> = { flat: '평평한 그림', hd2d: 'HD-2D 그림' };
const STEP = 1 / 60;
const FONT = "'Pretendard', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";

const SETTING_NAME: Record<Setting, string> = { none: '특수 이동 없음', jump: '점프', teleport: '순간이동' };
const CLASS_DESC: Record<ClassId, string> = { warrior: '튼튼함 · 마우스 쪽 베기(검·도끼·창) · 점프', mage: '약함 · 마법 탄(얼음·불·전기) · 순간이동' };
const UPGRADE_TEXT: Record<UpgradeKind, { name: string; desc: string }> = {
  range: { name: '범위', desc: `공격 범위 +${Math.round((CFG.upgrades.range - 1) * 100)}%` },
  speed: { name: '발동 속도', desc: `대기 시간 -${Math.round((1 - CFG.upgrades.speed) * 100)}%` },
  damage: { name: '피해', desc: `공격 피해 +${Math.round((CFG.upgrades.damage - 1) * 100)}%` },
};

/**
 * proto-0.5: free play to try the warrior's front slash. The slash is a tuning, not a hypothesis
 * (design/content/classes.md), so there is no play order and no post-run question: pick a class and
 * a look and play. Runs are still saved (L downloads them) so the player can say what they saw.
 */
interface Question { id: string; hypothesis: string; text: string; options: string[] }
const activeQuestions: Question[] = [];

// ---------- storage
const STORE = 'hordeweave.runs.v1';
function loadRuns(): RunLog[] {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '[]') as RunLog[];
  } catch {
    return [];
  }
}
function saveRun(log: RunLog) {
  const runs = loadRuns();
  runs.push(log);
  try {
    localStorage.setItem(STORE, JSON.stringify(runs));
  } catch (e) {
    console.error('could not save run', e);
  }
}
function download(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

// ---------- state
/** proto-0.8: 'weapon' picks the class's weapon between the title and the run */
type Screen = 'title' | 'weapon' | 'play' | 'pause' | 'questions' | 'end' | 'tryout' | 'grow';
const params = new URLSearchParams(location.search);
const botParam = params.get('bot') as PolicyName | null;
const settingParam = params.get('setting') as Setting | null;
const lookParam = params.get('look') as Look | null;

let screen: Screen = 'title';
let sim: Sim;
let bot: Bot | null = null;
let selected: ClassId = 'warrior';
let look: Look = lookParam && LOOKS.includes(lookParam) ? lookParam : 'flat';
let lastLog: RunLog | null = null;
let qIndex = 0;
let answers: Record<string, string> = {};
let message = '';
let messageT = 0;

const runsDone = () => loadRuns().filter((r) => r.policy === 'human' && r.result !== 'quit' && r.build === BUILD);
/** each class walks through seeds 1..20 on its own */
const nextSeed = (c: ClassId) => (runsDone().filter((r) => r.cls === c).length % 20) + 1;

function newDemo() {
  sim = new Sim(99, 'none', 'demo');
  bot = makeBot('circle', 99);
}

function startRun(weapon: BranchId | null = null) {
  if (botParam) {
    const clsParam = params.get('cls') as ClassId | null;
    const weaponParam = params.get('weapon') as BranchId | null;
    sim = new Sim(Number(params.get('seed') ?? 1), settingParam ?? 'none', botParam, clsParam && CLASSES.includes(clsParam) ? clsParam : null, weaponParam);
    bot = makeBot(botParam, sim.seed);
  } else {
    sim = new Sim(nextSeed(selected), CFG.classes[selected].move, 'human', selected, weapon);
    bot = null;
    if (god) sim.setGod(true);
  }
  sim.log.look = look;
  viewFor(look).consume(sim);
  screen = 'play';
}

function toast(text: string) {
  message = text;
  messageT = 2.5;
}

// ---------- input
const held = new Set<string>();
let specialQueued = false;
/** proto-0.9: key skill presses waiting for the next step (0: right mouse, 1: Q) */
const keyQueued: [boolean, boolean] = [false, false];
/** proto-0.13: invincibility for trying things out (G), kept for the next runs until turned off */
let god = false;
window.addEventListener('keydown', (ev) => {
  const k = ev.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) ev.preventDefault();
  if (ev.repeat && k !== ' ') {
    held.add(k.toLowerCase());
    return;
  }
  held.add(k.toLowerCase());
  // proto-0.9: Q by its place on the keyboard, so it also works with the Korean input method (ㅂ)
  // proto-0.13: G by its place on the keyboard too (ㅎ with the Korean input method)
  if (ev.code === 'KeyG' && !bot && ['title', 'weapon', 'play', 'pause'].includes(screen)) {
    god = !god;
    if (screen === 'play' || screen === 'pause') sim.setGod(god);
    toast(god ? '무적 켬 (G로 끄기) · 이 판 기록에 해 보기로 남습니다' : '무적 끔');
    return;
  }
  // proto-0.17: Tab opens and closes the growth window (the run waits only while it is open); Z X C put stat points
  if (ev.code === 'Tab') {
    ev.preventDefault();
    if (!bot && sim.grows && (screen === 'play' || screen === 'grow')) screen = screen === 'play' ? 'grow' : 'play';
    return;
  }
  if (screen === 'grow' && ['KeyZ', 'KeyX', 'KeyC'].includes(ev.code)) {
    sim.spendStat(STAT_KEYS[['KeyZ', 'KeyX', 'KeyC'].indexOf(ev.code)]);
    return;
  }
  // proto-0.13: T (ㅅ) opens and closes the try-out switches for the key skills; the run waits meanwhile
  if (ev.code === 'KeyT' && !bot && (screen === 'play' || screen === 'tryout') && sim.keySkills && sim.pendingLevelUps <= 0) {
    screen = screen === 'play' ? 'tryout' : 'play';
    return;
  }
  if (ev.code === 'KeyQ' && screen === 'play' && !bot && sim.pendingLevelUps <= 0) {
    keyQueued[1] = true;
    return;
  }
  onKey(k);
});
// proto-0.9: the right mouse button is key skill slot 0; no browser menu over the game
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
canvas.addEventListener('mousedown', (ev) => {
  if (ev.button !== 2) return;
  pointer = toCanvas(ev);
  if (screen === 'play' && !bot && sim.pendingLevelUps <= 0) keyQueued[0] = true;
});
window.addEventListener('keyup', (ev) => held.delete(ev.key.toLowerCase()));
window.addEventListener('blur', () => {
  held.clear();
  if (screen === 'play' && !bot) screen = 'pause';
});

/** proto-0.6: the last mouse position in canvas pixels (null until the mouse moves over the page) */
let pointer: { x: number; y: number } | null = null;
const toCanvas = (ev: MouseEvent) => {
  const r = canvas.getBoundingClientRect();
  return { x: ((ev.clientX - r.left) * canvas.width) / r.width, y: ((ev.clientY - r.top) * canvas.height) / r.height };
};
window.addEventListener('mousemove', (ev) => {
  pointer = toCanvas(ev);
});

function readInput(): Input {
  const x = (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0);
  const y = (held.has('s') || held.has('arrowdown') ? 1 : 0) - (held.has('w') || held.has('arrowup') ? 1 : 0);
  const special = specialQueued;
  specialQueued = false;
  const keys: [boolean, boolean] = [keyQueued[0], keyQueued[1]];
  keyQueued[0] = keyQueued[1] = false;
  const aim = pointer ? viewFor(look).toWorld(sim, pointer.x, pointer.y) : null;
  return aim ? { x, y, special, aim, keys } : { x, y, special, keys };
}

function onKey(k: string) {
  if (screen === 'title') {
    if (k === 'f' || k === 'F') look = 'flat';
    else if (k === 'h' || k === 'H') look = 'hd2d';
    else if (k === '1') selected = 'warrior';
    else if (k === '2') selected = 'mage';
    else if (k === 'Enter') screen = 'weapon';
    else if (k === 'l' || k === 'L') {
      const runs = loadRuns();
      if (runs.length) download(`hordeweave-runs-${stamp()}.json`, runs);
      else toast('저장된 기록이 없습니다');
    } else if (k === 'Delete') {
      if (confirm('브라우저에 저장된 판 기록을 모두 지울까요? 먼저 L로 내려받아 두세요.')) {
        localStorage.removeItem(STORE);
        toast('기록을 지웠습니다');
      }
    }
    return;
  }
  // proto-0.8: the weapon is picked before the run and kept to its end
  if (screen === 'weapon') {
    const i = ['1', '2', '3'].indexOf(k);
    if (i >= 0) startRun(CFG.classes[selected].branches[i]);
    else if (k === 'Escape') screen = 'title';
    return;
  }
  if (screen === 'play') {
    if (sim.pendingLevelUps > 0 && !bot) {
      // proto-0.13: 6 to 9 take the end cells of the key skills
      const i = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].indexOf(k);
      const offer = sim.offer();
      if (i >= 0 && i < offer.length) sim.choose(offer[i]);
      return;
    }
    if (k === ' ') specialQueued = true;
    if (k === 'Escape' || k === 'p' || k === 'P') screen = 'pause';
    if (k === 'F2') viewFor(look).readabilityPass = !viewFor(look).readabilityPass;
    return;
  }
  if (screen === 'grow') {
    const i = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].indexOf(k);
    if (i >= 0) sim.spendSkill([...TREE_PICKS, ...KEY_PICKS, ...END_PICKS][i]);
    else if (k === 'Escape') screen = 'play';
    return;
  }
  if (screen === 'tryout') {
    const i = ['1', '2', '3', '4', '5', '6', '7', '8'].indexOf(k);
    if (i >= 0) sim.tryToggle(i >> 2, TRY_CELLS[i & 3]);
    else if (k === 'Escape') screen = 'play';
    return;
  }
  if (screen === 'pause') {
    if (k === 'Escape' || k === 'p' || k === 'P') screen = 'play';
    else if (k === 'q' || k === 'Q') {
      sim.quit();
      sim.log.deviation = [sim.log.deviation, 'quit by player'].filter(Boolean).join('; ');
      if (!bot) saveRun(sim.log);
      lastLog = sim.log;
      screen = 'end';
    }
    return;
  }
  if (screen === 'questions') {
    const q = activeQuestions[qIndex];
    const i = Number(k) - 1;
    if (i >= 0 && i < q.options.length) {
      answers[q.id] = q.options[i];
      qIndex++;
      if (qIndex >= activeQuestions.length) {
        sim.log.answers = answers;
        saveRun(sim.log);
        lastLog = sim.log;
        screen = 'end';
      }
    }
    return;
  }
  if (screen === 'end') {
    if (k === 'Enter') {
      screen = 'title';
      newDemo();
    } else if ((k === 'd' || k === 'D') && lastLog) download(`hordeweave-run-${lastLog.look ?? lastLog.setting}-s${lastLog.seed}-${stamp()}.json`, lastLog);
    else if (k === 'l' || k === 'L') download(`hordeweave-runs-${stamp()}.json`, loadRuns());
  }
}

canvas.addEventListener('click', (ev) => {
  if (screen === 'grow') {
    const m = toCanvas(ev);
    const inR = (c: { x: number; y: number; w: number; h: number }) => m.x >= c.x && m.x <= c.x + c.w && m.y >= c.y && m.y <= c.y + c.h;
    const st = statRects.find(inR);
    if (st) sim.spendStat(st.k);
    const cr = cardRects.find(inR);
    if (cr) sim.spendSkill(cr.kind);
    return;
  }
  if (screen === 'tryout') {
    const m = toCanvas(ev);
    const hit = tryRects.find((c) => m.x >= c.x && m.x <= c.x + c.w && m.y >= c.y && m.y <= c.y + c.h);
    if (hit) sim.tryToggle(hit.slot, hit.cell);
    return;
  }
  if (screen === 'weapon') {
    const m = toCanvas(ev);
    const hit = weaponRects.find((c) => m.x >= c.x && m.x <= c.x + c.w && m.y >= c.y && m.y <= c.y + c.h);
    if (hit) startRun(hit.weapon);
    return;
  }
  if (screen !== 'play' || sim.pendingLevelUps <= 0 || bot) return;
  // card rectangles are in canvas pixels (proto-0.6: the click is converted too, so it also works on high-DPI screens)
  const m = toCanvas(ev);
  for (const c of cardRects) {
    if (m.x >= c.x && m.x <= c.x + c.w && m.y >= c.y && m.y <= c.y + c.h) {
      sim.choose(c.kind);
      return;
    }
  }
});

// ---------- loop
let acc = 0;
let last = performance.now();
let cardRects: { x: number; y: number; w: number; h: number; kind: Pick }[] = [];
let weaponRects: { x: number; y: number; w: number; h: number; weapon: BranchId }[] = [];
/** proto-0.13: the try-out switches (T) in key order: open, change, end 퍼뜨리기, end 모으기, for slot 0 then slot 1 */
const TRY_CELLS = ['open', 'change', 0, 1] as const;
let tryRects: { x: number; y: number; w: number; h: number; slot: number; cell: (typeof TRY_CELLS)[number] }[] = [];

function tick(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  messageT = Math.max(0, messageT - dt);
  const speed = botParam ? Number(params.get('speed') ?? 1) : 1;
  while (acc >= STEP) {
    acc -= STEP;
    for (let i = 0; i < speed; i++) advance();
  }
  render();
  requestAnimationFrame(tick);
}

function advance() {
  const demo = screen === 'title';
  if (!demo && screen !== 'play') return;
  if (sim.over) {
    if (demo) newDemo();
    else if (screen === 'play') {
      if (bot) {
        lastLog = sim.log;
        screen = 'end';
      } else if (activeQuestions.length === 0) {
        saveRun(sim.log);
        lastLog = sim.log;
        screen = 'end';
      } else {
        qIndex = 0;
        answers = {};
        screen = 'questions';
      }
    }
    return;
  }
  if (sim.pendingLevelUps > 0) {
    if (bot) sim.choose(bot.choose(sim));
    return;
  }
  sim.step(STEP, bot ? bot.act(sim, STEP) : readInput());
  const view = viewFor(look);
  view.consume(sim);
  view.update(STEP, sim);
}

// ---------- drawing
function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function text(s: string, x: number, y: number, size: number, color = '#eef3ff', align: CanvasTextAlign = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(5, 6, 14, 0.8)';
  ctx.fillText(s, x + Math.max(1, size / 14), y + Math.max(1, size / 14));
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function bar(x: number, y: number, w: number, h: number, k: number, fg: string, bg = 'rgba(10, 12, 26, 0.7)') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fg;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, k)), h - 2);
}

function panel(x: number, y: number, w: number, h: number) {
  ctx.fillStyle = 'rgba(10, 13, 30, 0.86)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(140, 200, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function render() {
  // proto-0.6: a crosshair while playing, so the pointer reads as the aim
  const cursor = screen === 'play' && !bot ? 'crosshair' : 'default';
  if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
  const view = viewFor(look).draw(sim, ctx, canvas.width, canvas.height);
  const u = view.h / 360; // UI unit relative to the game view
  const { ox, oy, w } = view;
  cardRects = [];
  weaponRects = [];
  tryRects = [];
  statRects = [];

  if (screen === 'title') {
    ctx.fillStyle = 'rgba(6, 8, 20, 0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const cxm = ox + w / 2;
    text('HORDEWEAVE', cxm, oy + 70 * u, 34 * u, '#bff4ff', 'center', 800);
    text('성장 해 보기: 레벨업에 멈추지 않고 포인트가 모임 · Tab 창에서 능력치와 스킬 칸 찍기 · 넓은 야외 전장(설원)', cxm, oy + 98 * u, 11 * u, '#cbd6ee', 'center', 500);
    const done = runsDone();
    CLASSES.forEach((c, i) => {
      const y = oy + (128 + i * 26) * u;
      const on = c === selected;
      text(`${on ? '▶ ' : '   '}[${i + 1}] ${CFG.classes[c].name}`, cxm - 160 * u, y, 13 * u, on ? '#ffe9a8' : '#dfe6f6', 'left', on ? 800 : 500);
      text(CLASS_DESC[c], cxm + 160 * u, y, 9.5 * u, on ? '#ffe9a8' : '#9aa6c4', 'right', 500);
    });
    LOOKS.forEach((l, i) => {
      const y = oy + (190 + i * 22) * u;
      const on = l === look;
      text(`${on ? '▶ ' : '   '}[${l === 'flat' ? 'F' : 'H'}] ${LOOK_NAME[l]}`, cxm - 160 * u, y, 11 * u, on ? '#bff4ff' : '#9aa6c4', 'left', on ? 800 : 500);
    });
    text(`Enter: 무기 고르기   (시드 ${nextSeed(selected)} · 이 빌드 기록 ${done.length}판)`, cxm, oy + 250 * u, 12 * u, '#ffffff', 'center', 700);
    text('이동 WASD/방향키 · 마우스 쪽을 바라봄(베기·마법 탄·점프) · 특수 이동 Space · 우클릭 공격 스킬 · Q 보조 스킬 · 성장 창 Tab · 일시정지 Esc', cxm, oy + 290 * u, 9.5 * u, '#b8c4df', 'center', 500);
    text('L: 기록 모두 내려받기 · Delete: 기록 지우기', cxm, oy + 308 * u, 9 * u, '#8d99b8', 'center', 500);
    text(`해 보기용: G 무적${god ? '(켜짐)' : ''} · 판 안에서 T 스킬 켜고 끄기 (쓴 판은 기록에 해 보기로 남음)`, cxm, oy + 324 * u, 9 * u, god ? '#ffe9a8' : '#8d99b8', 'center', god ? 800 : 500);
    text(BUILD, ox + w - 8 * u, oy + 350 * u, 8 * u, '#6f7a99', 'right', 500);
  } else if (screen === 'weapon') {
    drawWeapons(u, ox, oy, w);
  } else {
    drawHud(u, ox, oy, w);
  }

  if (screen === 'play' && sim.pendingLevelUps > 0 && !bot) drawLevelUp(u, ox, oy, w);
  if (screen === 'pause') {
    ctx.fillStyle = 'rgba(6, 8, 20, 0.6)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    text('일시정지', ox + w / 2, oy + 150 * u, 22 * u, '#ffffff', 'center', 800);
    text('Esc: 계속 · Q: 이 판 그만두기(기록에 중단으로 남음)', ox + w / 2, oy + 185 * u, 11 * u, '#cbd6ee', 'center', 500);
  }
  if (screen === 'tryout') drawTryout(u, ox, oy, w);
  if (screen === 'grow') drawGrow(u, ox, oy, w);
  if (screen === 'questions') drawQuestions(u, ox, oy, w);
  if (screen === 'end') drawEnd(u, ox, oy, w);
  if (messageT > 0) text(message, ox + w / 2, oy + 340 * u, 11 * u, '#ffe9a8', 'center', 700);
}

function drawHud(u: number, ox: number, oy: number, w: number) {
  const p = sim.player;
  bar(ox, oy, w, 6 * u, sim.xp / sim.xpNeeded, '#6fe36a');
  text(`Lv ${sim.level}`, ox + 10 * u, oy + 16 * u, 10 * u, '#c8ffc0', 'left', 800);
  bar(ox + 10 * u, oy + 26 * u, 110 * u, 9 * u, p.hp / p.maxHp, '#ff5a64');
  text(`${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp}`, ox + 65 * u, oy + 30.5 * u, 7.5 * u, '#ffffff', 'center', 700);
  if (sim.god) text('무적 (G로 끄기)', ox + 126 * u, oy + 33.5 * u, 8.5 * u, '#ffe9a8', 'left', 800);
  text(`${mmss(sim.t)} / ${mmss(CFG.runSeconds)}`, ox + w / 2, oy + 18 * u, 13 * u, '#ffffff', 'center', 800);
  text(`처치 ${sim.kills}`, ox + w / 2, oy + 33 * u, 8.5 * u, '#cbd6ee', 'center', 500);
  // proto-0.17: banked points, until spent in the growth window (Tab)
  if (sim.grows && !bot && (sim.skillPoints > 0 || sim.statPoints > 0)) {
    const blink = 0.65 + 0.35 * Math.sin(performance.now() / 180);
    text(`포인트 남음: 스킬 ${sim.skillPoints} · 능력치 ${sim.statPoints} — Tab으로 찍기`, ox + w / 2, oy + 47 * u, 9.5 * u, `rgba(255, 233, 168, ${blink})`, 'center', 800);
  }
  const tag = bot ? `봇: ${bot.name}` : `시드 ${sim.seed}`;
  const who = sim.cls ? `${CFG.classes[sim.cls].name}${sim.branch ? ` · ${CFG.branches[sim.branch].name}` : ''}` : SETTING_NAME[sim.setting];
  text(`${LOOK_NAME[look]} · ${who} · ${tag}`, ox + w - 10 * u, oy + 18 * u, 8.5 * u, '#9aa6c4', 'right', 500);
  if (sim.setting !== 'none') {
    const ready = p.moveCd <= 0 && !p.jump;
    const k = 1 - p.moveCd / sim.moveCooldown;
    const x = ox + 12 * u;
    const y = oy + 330 * u;
    bar(x, y, 70 * u, 8 * u, k, ready ? '#8ff3ff' : '#4c6a8a');
    text(`Space ${SETTING_NAME[sim.setting]}${ready ? '' : ''}`, x, y - 9 * u, 8.5 * u, ready ? '#bff4ff' : '#8d99b8', 'left', 700);
  }
  // proto-0.9: the two key skill slots (right mouse, Q): not opened yet, cooling down, or ready
  const ks = sim.keySkills;
  if (ks) {
    ks.forEach((skill, slot) => {
      // proto-0.10: wider apart, the attack skill names are longer (불꽃 터뜨리기)
      const x = ox + (96 + slot * 175) * u;
      const y = oy + 330 * u;
      const open = sim.keyOpen[slot];
      const ready = sim.keyReady(slot);
      const k = open ? 1 - sim.keyCd[slot] / skill.cooldown : 0;
      bar(x, y, 80 * u, 8 * u, k, ready ? '#ffd27a' : '#7a6440');
      const label = `${skill.key} ${skill.name}`;
      // proto-0.10: the support skill shows how many it would count now, or how strong it is while on
      // proto-0.14 drain_store: how many it gathered and when the big bolt goes
      const storing = sim.boosted && sim.boost.store && !sim.boost.fired;
      const on = storing ? ` · 모음 ${sim.boost.count} · 큰 탄 ${Math.ceil(sim.boost.until - sim.t)}초` : ` · 켜짐 +${Math.round(sim.boost.bonus * 100)}%`;
      const support = slot === 1 && open ? (sim.boosted ? on : ` · 모인 적 ${sim.supportCount}`) : '';
      const state = open ? support : sim.grows ? (sim.keyLocked(slot) ? ` · Lv ${CFG.growGates.key[slot][0]}부터` : ' · Tab에서 열기') : sim.keyLocked(slot) ? ' · 잠김' : ' · 트리에서 열기';
      text(`${label}${state}`, x, y - 9 * u, 8.5 * u, ready ? '#ffe9a8' : '#8d99b8', 'left', 700);
    });
    if (!bot) text('T 스킬 켜고 끄기 · G 무적', ox + w - 10 * u, oy + 340 * u, 7.5 * u, '#8d99b8', 'right', 600);
  }
}

/** proto-0.13: the try-out switches (T): every cell of both key skills, on or off at no point cost */
function drawTryout(u: number, ox: number, oy: number, w: number) {
  ctx.fillStyle = 'rgba(6, 8, 20, 0.6)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  text('스킬 켜고 끄기 (해 보기용 · 판은 멈춰 있음)', ox + w / 2, oy + 62 * u, 14 * u, '#ffe9a8', 'center', 800);
  const cw = 236 * u;
  const rh = 46 * u;
  const gap = 14 * u;
  const x0 = ox + w / 2 - (cw * 2 + gap) / 2;
  const y0 = oy + 80 * u;
  sim.keySkills!.forEach((skill, slot) => {
    const x = x0 + slot * (cw + gap);
    const cells = sim.keyCellsOf(slot);
    panel(x, y0, cw, 24 * u + rh * 4);
    text(`${skill.key} ${skill.name}`, x + 10 * u, y0 + 13 * u, 11 * u, '#bff4ff', 'left', 800);
    TRY_CELLS.forEach((cell, r) => {
      const d = cell === 'open' ? { name: '열기', desc: skill.desc } : cell === 'change' ? cells?.change : cells?.ends[cell];
      if (!d) return;
      const on = cell === 'open' ? sim.keyOpen[slot] : cell === 'change' ? sim.keyChange[slot] : sim.keyEnd[slot] === cell;
      const ry = y0 + 24 * u + r * rh;
      const kind = cell === 'open' ? '' : cell === 'change' ? '바꾸는 칸 · ' : cell === 0 ? '끝 칸 퍼뜨리기 · ' : '끝 칸 모으기 · ';
      ctx.strokeStyle = on ? 'rgba(159, 240, 176, 0.8)' : 'rgba(111, 122, 153, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 6 * u, ry + 2 * u, cw - 12 * u, rh - 4 * u);
      tryRects.push({ x: x + 6 * u, y: ry + 2 * u, w: cw - 12 * u, h: rh - 4 * u, slot, cell });
      text(`[${slot * 4 + r + 1}] ${kind}${d.name}`, x + 12 * u, ry + 11 * u, 9 * u, on ? '#9ff0b0' : '#dfe6f6', 'left', 800);
      text(on ? '● 켬' : '○ 끔', x + cw - 12 * u, ry + 11 * u, 9 * u, on ? '#9ff0b0' : '#8d99b8', 'right', 800);
      wrap(d.desc, cw - 30 * u, 7 * u).slice(0, 3).forEach((line, j) => text(line, x + 16 * u, ry + (22 + j * 8) * u, 7 * u, on ? '#cbd6ee' : '#7f8aa8', 'left', 500));
    });
  });
  text('숫자나 클릭으로 켜고 끔 · 켜면 앞 칸도 켜지고 바로 쓸 수 있음 · 끄면 뒤 칸도 꺼짐 · 끝 칸은 둘 중 하나', ox + w / 2, oy + 300 * u, 8.5 * u, '#9aa6c4', 'center', 500);
  text(`T나 Esc: 닫고 계속 · G 무적 ${sim.god ? '켜짐' : '꺼짐'} · 이 판은 기록에 해 보기로 남음`, ox + w / 2, oy + 314 * u, 8.5 * u, '#9aa6c4', 'center', 500);
}

function drawLevelUp(u: number, ox: number, oy: number, w: number) {
  ctx.fillStyle = 'rgba(6, 8, 20, 0.55)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // proto-0.8: a run with a weapon spends the point on its tree; otherwise the three upgrades
  if (sim.usesTree) return drawTree(u, ox, oy, w);
  text(`레벨 ${sim.level - sim.pendingLevelUps + 1} — 강화를 고르세요`, ox + w / 2, oy + 90 * u, 16 * u, '#ffe9a8', 'center', 800);
  const cw = 120 * u;
  const ch = 110 * u;
  const gap = 16 * u;
  const x0 = ox + w / 2 - (cw * 3 + gap * 2) / 2;
  const cur: Record<UpgradeKind, string> = {
    range: `지금 ${sim.ring.radius.toFixed(0)}px`,
    speed: `지금 ${sim.ring.cooldown.toFixed(2)}초`,
    damage: `지금 ${sim.ring.damage.toFixed(1)}`,
  };
  UPGRADES.forEach((kind, i) => {
    const x = x0 + i * (cw + gap);
    const y = oy + 120 * u;
    panel(x, y, cw, ch);
    cardRects.push({ x, y, w: cw, h: ch, kind });
    text(`[${i + 1}]`, x + cw / 2, y + 18 * u, 10 * u, '#9aa6c4', 'center', 700);
    text(UPGRADE_TEXT[kind].name, x + cw / 2, y + 44 * u, 15 * u, '#bff4ff', 'center', 800);
    text(UPGRADE_TEXT[kind].desc, x + cw / 2, y + 70 * u, 9.5 * u, '#eef3ff', 'center', 600);
    text(cur[kind], x + cw / 2, y + 90 * u, 8.5 * u, '#8d99b8', 'center', 500);
  });
}

/** proto-0.8: the weapon pick between the title and the run: the class's three weapons as cards */
function drawWeapons(u: number, ox: number, oy: number, w: number) {
  ctx.fillStyle = 'rgba(6, 8, 20, 0.7)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  text(`${CFG.classes[selected].name} — 무기를 고르세요 (판 끝까지 바뀌지 않습니다)`, ox + w / 2, oy + 80 * u, 15 * u, '#ffe9a8', 'center', 800);
  const cw = 140 * u;
  const ch = 130 * u;
  const gap = 14 * u;
  const x0 = ox + w / 2 - (cw * 3 + gap * 2) / 2;
  CFG.classes[selected].branches.forEach((weapon, i) => {
    const x = x0 + i * (cw + gap);
    const y = oy + 105 * u;
    panel(x, y, cw, ch);
    weaponRects.push({ x, y, w: cw, h: ch, weapon });
    const B = CFG.branches[weapon];
    const [head, rest = ''] = B.desc.split(': ');
    text(`[${i + 1}]`, x + cw / 2, y + 16 * u, 10 * u, '#9aa6c4', 'center', 700);
    text(B.name, x + cw / 2, y + 40 * u, 16 * u, '#ffd9a0', 'center', 800);
    text(head, x + cw / 2, y + 62 * u, 10 * u, '#eef3ff', 'center', 700);
    wrap(rest, cw - 14 * u, 8.5 * u).forEach((line, j) => text(line, x + cw / 2, y + (82 + j * 13) * u, 8.5 * u, '#b8c4df', 'center', 500));
  });
  text('1/2/3 또는 클릭: 고르고 시작 · Esc: 뒤로', ox + w / 2, oy + 260 * u, 10 * u, '#cbd6ee', 'center', 600);
}

/**
 * proto-0.8: the level-up of a run with a weapon: the weapon's tree, three branches side by side. Each branch
 * shows its stat cells and its shape cell; taken cells are filled, the next cell of each branch is the one
 * a point buys (1/2/3 or a click on the branch).
 */
function drawTree(u: number, ox: number, oy: number, w: number) {
  const weapon = sim.branch!;
  const tree = CFG.trees[weapon];
  const cells = branchCells();
  text(`레벨 ${sim.level - sim.pendingLevelUps + 1} — ${CFG.branches[weapon].name}: 가지나 키 스킬을 골라 찍으세요 (스킬 포인트 1)`, ox + w / 2, oy + 62 * u, 13 * u, '#ffe9a8', 'center', 800);
  // proto-0.9: three branches and a fourth column for the two key skills (proto-0.13: wider, for their change and end cells)
  const cw = 122 * u;
  const kcw = 196 * u;
  const ch = 210 * u;
  const gap = 10 * u;
  const x0 = ox + w / 2 - (cw * 3 + kcw + gap * 3) / 2;
  const y = oy + 80 * u;
  tree.forEach((br, i) => {
    const x = x0 + i * (cw + gap);
    const taken = sim.tree[i];
    const full = taken >= cells;
    panel(x, y, cw, ch);
    if (!full) cardRects.push({ x, y, w: cw, h: ch, kind: TREE_PICKS[i] });
    const stat = UPGRADE_TEXT[br.stat as UpgradeKind];
    text(`[${i + 1}] ${br.name}`, x + cw / 2, y + 16 * u, 12 * u, full ? '#8d99b8' : '#bff4ff', 'center', 800);
    text(full ? '다 찍음' : `${taken}/${cells}칸`, x + cw / 2, y + 32 * u, 8.5 * u, '#9aa6c4', 'center', 600);
    for (let c = 0; c < cells; c++) {
      const cy = y + (52 + c * 26) * u;
      const done = c < taken;
      const next = c === taken;
      const shape = c === cells - 1;
      const color = done ? '#9ff0b0' : next ? '#ffe9a8' : '#6f7a99';
      const mark = done ? '●' : next ? '▶' : '○';
      const label = shape ? `${br.shape.name}` : stat.desc;
      text(`${mark} ${label}`, x + 12 * u, cy, (shape ? 10 : 9) * u, color, 'left', shape || next ? 800 : 600);
      if (shape) wrap(br.shape.desc, cw - 24 * u, 7.5 * u).forEach((line, j) => text(line, x + 22 * u, cy + (13 + j * 10) * u, 7.5 * u, done || next ? '#cbd6ee' : '#6f7a99', 'left', 500));
    }
  });
  drawKeyColumn(u, x0 + 3 * (cw + gap), y, kcw, ch, true);
  text('칸은 한 판에 다 찍을 수 없습니다. 무엇을 찍지 않을지도 고르기입니다 · 키 스킬: 우클릭 공격, Q 보조 · 끝 칸은 둘 중 하나만', ox + w / 2, oy + 304 * u, 9 * u, '#9aa6c4', 'center', 500);
}

/** proto-0.17: the growth window (Tab): stats on the left, the basic attack fork and the key skill lines on the right */
let statRects: { x: number; y: number; w: number; h: number; k: StatKey }[] = [];
const STAT_KEY_LABEL: Record<StatKey, string> = { main: 'Z', vit: 'X', agi: 'C' };
function statName(k: StatKey): string {
  return k === 'main' ? (sim.cls === 'mage' ? '지능' : '힘') : k === 'vit' ? '체력' : '민첩';
}
function statEffect(k: StatKey): string {
  const n = sim.stats[k];
  if (k === 'main') return `${sim.cls === 'mage' ? '마법사' : '전사'}의 모든 공격 +${Math.round(n * CFG.stats.mainPerPoint * 100)}%`;
  if (k === 'vit') return `최대 체력 +${n * CFG.stats.vitHp} (지금 ${sim.player.maxHp})`;
  return `이동 속도 +${Math.round(n * CFG.stats.agiPerPoint * 100)}%`;
}
function drawGrow(u: number, ox: number, oy: number, w: number) {
  ctx.fillStyle = 'rgba(6, 8, 20, 0.6)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  text(`성장 — 스킬 포인트 ${sim.skillPoints} · 능력치 포인트 ${sim.statPoints} (판은 멈춰 있음 · Tab이나 Esc로 닫기)`, ox + w / 2, oy + 62 * u, 13 * u, '#ffe9a8', 'center', 800);
  const sw = 150 * u;
  const bw = 150 * u;
  const kcw = 196 * u;
  const ch = 210 * u;
  const gap = 10 * u;
  const x0 = ox + w / 2 - (sw + bw + kcw + gap * 2) / 2;
  const y = oy + 80 * u;
  // stats
  panel(x0, y, sw, ch);
  text('능력치', x0 + 10 * u, y + 14 * u, 11 * u, '#bff4ff', 'left', 800);
  text(`포인트 ${sim.statPoints}`, x0 + sw - 10 * u, y + 14 * u, 8.5 * u, sim.statPoints > 0 ? '#ffe9a8' : '#8d99b8', 'right', 700);
  STAT_KEYS.forEach((k, i) => {
    const ry = y + (30 + i * 58) * u;
    const can = sim.statPoints > 0;
    ctx.strokeStyle = can ? 'rgba(255, 233, 168, 0.8)' : 'rgba(111, 122, 153, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 + 6 * u, ry, sw - 12 * u, 52 * u);
    if (can) statRects.push({ x: x0 + 6 * u, y: ry, w: sw - 12 * u, h: 52 * u, k });
    text(`[${STAT_KEY_LABEL[k]}] ${statName(k)}`, x0 + 12 * u, ry + 12 * u, 10.5 * u, can ? '#ffe9a8' : '#dfe6f6', 'left', 800);
    text(`${sim.stats[k]}`, x0 + sw - 14 * u, ry + 12 * u, 12 * u, '#9ff0b0', 'right', 800);
    text(statEffect(k), x0 + 12 * u, ry + 30 * u, 7.5 * u, '#cbd6ee', 'left', 500);
    if (can) text('찍으면 +1', x0 + 12 * u, ry + 42 * u, 7 * u, '#9aa6c4', 'left', 500);
  });
  // the basic attack fork: one of the weapon's three shape cells
  const bx = x0 + sw + gap;
  panel(bx, y, bw, ch);
  const picked = sim.basicPick;
  const canSkill = sim.skillPoints > 0;
  // proto-0.18: the fork opens from its level
  const basicOpen = sim.level >= CFG.growGates.basic;
  text('기본 공격 갈림', bx + 10 * u, y + 14 * u, 11 * u, '#bff4ff', 'left', 800);
  text(basicOpen ? '셋 중 하나' : `Lv ${CFG.growGates.basic}부터`, bx + bw - 10 * u, y + 14 * u, 8 * u, basicOpen ? '#9aa6c4' : '#ffb27a', 'right', 700);
  CFG.trees[sim.branch!].forEach((br, i) => {
    const ry = y + (28 + i * 60) * u;
    const taken = picked === i;
    const closed = picked >= 0 && !taken;
    const pick = picked < 0 && canSkill && basicOpen;
    ctx.strokeStyle = taken ? 'rgba(159, 240, 176, 0.8)' : pick ? 'rgba(255, 233, 168, 0.8)' : 'rgba(111, 122, 153, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 6 * u, ry, bw - 12 * u, 54 * u);
    if (pick) cardRects.push({ x: bx + 6 * u, y: ry, w: bw - 12 * u, h: 54 * u, kind: TREE_PICKS[i] });
    const mark = taken ? '●' : closed ? '✕' : pick ? '▶' : '○';
    const color = taken ? '#9ff0b0' : closed ? '#555e7a' : pick ? '#ffe9a8' : '#dfe6f6';
    text(`${mark} [${i + 1}] ${br.shape.name}`, bx + 12 * u, ry + 11 * u, 9.5 * u, color, 'left', 800);
    if (closed) text('닫힘', bx + bw - 12 * u, ry + 11 * u, 7.5 * u, '#555e7a', 'right', 600);
    wrap(br.shape.desc, bw - 28 * u, 7 * u).slice(0, 3).forEach((line, j) => text(line, bx + 16 * u, ry + (24 + j * 8.5) * u, 7 * u, closed ? '#555e7a' : '#cbd6ee', 'left', 500));
  });
  // the key skill lines
  drawKeyColumn(u, bx + bw + gap, y, kcw, ch, canSkill);
  text('숫자나 클릭으로 스킬 칸 · Z X C나 클릭으로 능력치 · 칸마다 찍을 수 있는 레벨이 있음 · 갈림과 끝 칸은 하나를 찍으면 나머지가 닫힘', ox + w / 2, oy + 304 * u, 8.5 * u, '#9aa6c4', 'center', 500);
}

/** the key skill column (proto-0.9, cells proto-0.13): drawn on the old tree screen and (proto-0.17) the growth window */
function drawKeyColumn(u: number, kx: number, y: number, kcw: number, ch: number, pickable: boolean) {
  // proto-0.9: the key skills: right mouse from the first point, Q once enough points are in the tree.
  // proto-0.13: under each, its change cell and its two end cells side by side (one of the two)
  const half = (ch - 6 * u) / 2;
  sim.keySkills!.forEach((skill, slot) => {
    const ky = y + slot * (half + 6 * u);
    const open = sim.keyOpen[slot];
    const locked = sim.keyLocked(slot);
    const next = sim.keyNext(slot);
    const cells = sim.keyCellsOf(slot);
    panel(kx, ky, kcw, half);
    // proto-0.18: in a run with a weapon each cell has a level from which it can be taken
    const G = sim.grows ? CFG.growGates.key[slot] : null;
    const lv = (n: number) => sim.level >= n;
    if (pickable && ((next === 'open' && !locked) || (next === 'change' && (!G || lv(G[1]))))) cardRects.push({ x: kx, y: ky, w: kcw, h: half * 0.55, kind: KEY_PICKS[slot] });
    text(`[${4 + slot}] ${skill.key} ${skill.name}`, kx + 8 * u, ky + 12 * u, 10 * u, open ? '#9ff0b0' : locked ? '#8d99b8' : '#ffd9a0', 'left', 800);
    const state = open ? '● 열림' : locked ? (G ? `○ Lv ${G[0]}부터` : `○ ${sim.treePoints}/${CFG.keySkills.unlockPoints}칸 뒤 열림`) : '▶ 찍으면 열림';
    text(state, kx + kcw - 8 * u, ky + 12 * u, 7.5 * u, open ? '#9ff0b0' : locked ? '#6f7a99' : '#ffe9a8', 'right', 700);
    if (!open) {
      wrap(skill.desc, kcw - 16 * u, 7.5 * u).slice(0, 2).forEach((line, j) => text(line, kx + 8 * u, ky + (25 + j * 9.5) * u, 7.5 * u, locked ? '#6f7a99' : '#cbd6ee', 'left', 500));
    }
    if (!cells) return;
    // the change cell
    const cy = ky + (open ? 27 : 47) * u;
    const cDone = sim.keyChange[slot];
    const cNext = next === 'change' && (!G || lv(G[1]));
    const cMark = cDone ? '●' : cNext ? '▶' : '○';
    const cColor = cDone ? '#9ff0b0' : cNext ? '#ffe9a8' : '#6f7a99';
    text(`${cMark} ${cells.change.name}${cNext ? ` [${4 + slot}]` : ''}${G && !cDone && !lv(G[1]) ? ` · Lv ${G[1]}부터` : ''}`, kx + 8 * u, cy, 8.5 * u, cColor, 'left', 800);
    if (open) wrap(cells.change.desc, kcw - 24 * u, 7 * u).slice(0, 2).forEach((line, j) => text(line, kx + 16 * u, cy + (10 + j * 8.5) * u, 7 * u, cDone || cNext ? '#cbd6ee' : '#6f7a99', 'left', 500));
    // the two end cells: 퍼뜨리기 and 모으기, one of the two
    const ew = (kcw - 22 * u) / 2;
    const ey = ky + (open ? 55 : 58) * u;
    const eh = half - (ey - ky) - 4 * u;
    cells.ends.forEach((d, e) => {
      const ex = kx + 8 * u + e * (ew + 6 * u);
      const taken = sim.keyEnd[slot] === e;
      const closed = sim.keyEnd[slot] >= 0 && !taken;
      const pick = next === 'end' && pickable && (!G || lv(G[2]));
      ctx.strokeStyle = taken ? 'rgba(159, 240, 176, 0.8)' : pick ? 'rgba(255, 233, 168, 0.8)' : 'rgba(111, 122, 153, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ex, ey, ew, eh);
      if (pick) cardRects.push({ x: ex, y: ey, w: ew, h: eh, kind: END_PICKS[slot * 2 + e] });
      const mark = taken ? '●' : closed ? '✕' : pick ? '▶' : '○';
      const color = taken ? '#9ff0b0' : pick ? '#ffe9a8' : '#6f7a99';
      text(`${mark} ${pick ? `[${6 + slot * 2 + e}] ` : ''}${d.name}`, ex + 4 * u, ey + 9 * u, 7.5 * u, color, 'left', 800);
      text(`${e === 0 ? '퍼뜨리기' : '모으기'}${closed ? ' · 닫힘' : G && !taken && !lv(G[2]) ? ` · Lv ${G[2]}부터` : ''}`, ex + 4 * u, ey + 17.5 * u, 6.5 * u, closed ? '#555e7a' : '#9aa6c4', 'left', 600);
      if (open) wrap(d.desc, ew - 8 * u, 6.5 * u).slice(0, 3).forEach((line, j) => text(line, ex + 4 * u, ey + (25.5 + j * 7) * u, 6.5 * u, closed ? '#555e7a' : taken || pick ? '#cbd6ee' : '#7f8aa8', 'left', 500));
    });
  });
}

/** splits a line into lines no wider than maxW at the given font size (breaks at spaces) */
function wrap(s: string, maxW: number, size: number): string[] {
  ctx.font = `500 ${size}px ${FONT}`;
  const lines: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxW) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function drawQuestions(u: number, ox: number, oy: number, w: number) {
  ctx.fillStyle = 'rgba(6, 8, 20, 0.72)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const res = sim.log.result === 'clear' ? '3분을 버텼습니다' : '쓰러졌습니다';
  text(`${res} · ${mmss(sim.t)}`, ox + w / 2, oy + 80 * u, 18 * u, '#ffffff', 'center', 800);
  const q = activeQuestions[qIndex];
  text(`질문 ${qIndex + 1}/${activeQuestions.length}`, ox + w / 2, oy + 130 * u, 10 * u, '#9aa6c4', 'center', 600);
  text(q.text, ox + w / 2, oy + 158 * u, 14 * u, '#ffe9a8', 'center', 800);
  q.options.forEach((o, i) => text(`[${i + 1}] ${o}`, ox + w / 2, oy + (198 + i * 24) * u, 13 * u, '#eef3ff', 'center', 600));
}

function drawEnd(u: number, ox: number, oy: number, w: number) {
  ctx.fillStyle = 'rgba(6, 8, 20, 0.72)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const L = lastLog ?? sim.log;
  const res = L.result === 'clear' ? '3분을 버텼습니다' : L.result === 'dead' ? '쓰러졌습니다' : '중단했습니다';
  text(res, ox + w / 2, oy + 100 * u, 20 * u, '#ffffff', 'center', 800);
  text(`${mmss(L.duration)} · 레벨 ${L.level} · 처치 ${L.kills}`, ox + w / 2, oy + 135 * u, 12 * u, '#cbd6ee', 'center', 600);
  text(bot ? '봇 판은 저장하지 않습니다' : '기록을 브라우저에 저장했습니다', ox + w / 2, oy + 170 * u, 10 * u, '#9ff0b0', 'center', 600);
  text('Enter: 처음으로 · D: 이 판 내려받기 · L: 모든 기록 내려받기', ox + w / 2, oy + 200 * u, 10 * u, '#eef3ff', 'center', 600);
}

// ---------- boot
if (botParam) startRun();
else {
  newDemo();
}
requestAnimationFrame(tick);

// expose for debugging in the browser console
(window as unknown as { hw: unknown }).hw = {
  get sim() {
    return sim;
  },
  get view() {
    return viewFor(look);
  },
  get look() {
    return look;
  },
  loadRuns,
  NO_INPUT,
  /** advance the current screen by n fixed steps and redraw (for checking visuals without waiting) */
  advance(n: number) {
    for (let i = 0; i < n; i++) advance();
    render();
    return sim.t;
  },
};
