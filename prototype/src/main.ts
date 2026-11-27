import { makeBot, PolicyName, Bot } from './bots';
import { BUILD, CFG } from './config';
import { Hd2dRenderer } from './hd2d';
import { Renderer } from './render';
import { ClassId, CLASSES, Look, LOOKS, NO_INPUT, RunLog, Setting, Sim, UPGRADES, UpgradeKind } from './sim';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

/** proto-0.4: two ways to draw the same game. Only the active one consumes the simulation's visual events. */
interface View {
  readabilityPass: boolean;
  consume(sim: Sim): void;
  update(dt: number, sim: Sim): void;
  draw(sim: Sim, out: CanvasRenderingContext2D, ow: number, oh: number): { ox: number; oy: number; scale: number; w: number; h: number };
}
const flatView = new Renderer();
let hdView: Hd2dRenderer | null = null;
const viewFor = (l: Look): View => (l === 'hd2d' ? (hdView ??= new Hd2dRenderer()) : flatView);
const LOOK_NAME: Record<Look, string> = { flat: '평평한 그림', hd2d: 'HD-2D 그림' };
const STEP = 1 / 60;
const FONT = "'Pretendard', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";

const SETTING_NAME: Record<Setting, string> = { none: '특수 이동 없음', jump: '점프', teleport: '순간이동' };
const CLASS_DESC: Record<ClassId, string> = { warrior: '튼튼함 · 점프 돌진(착지 충격파)', mage: '약함 · 순간이동 회피' };
const UPGRADE_TEXT: Record<UpgradeKind, { name: string; desc: string }> = {
  range: { name: '범위', desc: `고리 반경 +${Math.round((CFG.upgrades.range - 1) * 100)}%` },
  speed: { name: '발동 속도', desc: `대기 시간 -${Math.round((1 - CFG.upgrades.speed) * 100)}%` },
  damage: { name: '피해', desc: `고리 피해 +${Math.round((CFG.upgrades.damage - 1) * 100)}%` },
};

/**
 * Post-run questions (proto-0.4, readable_burst). Wording is copied verbatim from the brief
 * (design/concepts.json): the two (다) questions, then the look preference question.
 * The preference answers are recorded but not used for the verdict.
 */
interface Question { id: string; hypothesis: string; text: string; options: string[] }
const QUESTIONS: Question[] = [
  { id: 'range_readable', hypothesis: 'readable_burst', text: '고리가 닿는 범위를 터지기 전에 알 수 있었나?', options: ['알았다', '몰랐다'] },
  { id: 'saw_attacker', hypothesis: 'readable_burst', text: '맞았을 때 나를 친 적을 봤나?', options: ['봤다', '못 봤다', '안 맞았다'] },
  { id: 'look_like', hypothesis: 'readable_burst (취향, 판정에 쓰지 않음)', text: '이 판의 전장 모습이 마음에 들었나?', options: ['들었다', '보통', '들지 않았다'] },
];
/** asked once, after the last scheduled run; stored with that run's answers */
const FINAL_QUESTION: Question = {
  id: 'look_pick',
  hypothesis: 'readable_burst (취향, 판정에 쓰지 않음)',
  text: '두 그림 중 어느 쪽으로 계속하고 싶나?',
  options: ['평평한 그림', 'HD-2D 그림', '상관없음'],
};
let activeQuestions: Question[] = QUESTIONS;

/**
 * Play order from the brief (proto-0.4 readable_burst test): flat and HD-2D, 4 runs each,
 * flat -> HD-2D -> HD-2D -> flat twice so practice affects both looks alike. The class is fixed
 * to the warrior. Both looks use the same seed set (each look's n-th run uses seed n).
 * Only runs of the current build count toward the schedule.
 */
const SCHEDULE: Look[] = ['flat', 'hd2d', 'hd2d', 'flat', 'flat', 'hd2d', 'hd2d', 'flat'];
const FIXED_CLASS: ClassId = 'warrior';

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
type Screen = 'title' | 'play' | 'pause' | 'questions' | 'end';
const params = new URLSearchParams(location.search);
const botParam = params.get('bot') as PolicyName | null;
const settingParam = params.get('setting') as Setting | null;
const lookParam = params.get('look') as Look | null;

let screen: Screen = 'title';
let sim: Sim;
let bot: Bot | null = null;
const selected: ClassId = FIXED_CLASS;
let look: Look = lookParam && LOOKS.includes(lookParam) ? lookParam : 'flat';
let lastLog: RunLog | null = null;
let qIndex = 0;
let answers: Record<string, string> = {};
let message = '';
let messageT = 0;

const runsDone = () => loadRuns().filter((r) => r.policy === 'human' && r.result !== 'quit' && r.build === BUILD);
const scheduled = (): Look | null => SCHEDULE[runsDone().length] ?? null;
const nextSeed = (l: Look) => (runsDone().filter((r) => r.look === l).length % 20) + 1;

function newDemo() {
  sim = new Sim(99, 'none', 'demo');
  bot = makeBot('circle', 99);
}

function startRun() {
  if (botParam) {
    const clsParam = params.get('cls') as ClassId | null;
    sim = new Sim(Number(params.get('seed') ?? 1), settingParam ?? 'none', botParam, clsParam && CLASSES.includes(clsParam) ? clsParam : null);
    bot = makeBot(botParam, sim.seed);
  } else {
    sim = new Sim(nextSeed(look), CFG.classes[selected].move, 'human', selected);
    bot = null;
    const want = scheduled();
    if (want && want !== look) sim.log.deviation = `schedule: expected ${want}, played ${look}`;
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
window.addEventListener('keydown', (ev) => {
  const k = ev.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) ev.preventDefault();
  if (ev.repeat && k !== ' ') {
    held.add(k.toLowerCase());
    return;
  }
  held.add(k.toLowerCase());
  onKey(k);
});
window.addEventListener('keyup', (ev) => held.delete(ev.key.toLowerCase()));
window.addEventListener('blur', () => {
  held.clear();
  if (screen === 'play' && !bot) screen = 'pause';
});

function readInput() {
  const x = (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0);
  const y = (held.has('s') || held.has('arrowdown') ? 1 : 0) - (held.has('w') || held.has('arrowup') ? 1 : 0);
  const special = specialQueued;
  specialQueued = false;
  return { x, y, special };
}

function onKey(k: string) {
  if (screen === 'title') {
    if (k === 'f' || k === 'F') look = 'flat';
    else if (k === 'h' || k === 'H') look = 'hd2d';
    else if (k === 'Enter') startRun();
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
  if (screen === 'play') {
    if (sim.pendingLevelUps > 0 && !bot) {
      const i = ['1', '2', '3'].indexOf(k);
      if (i >= 0) sim.choose(UPGRADES[i]);
      return;
    }
    if (k === ' ') specialQueued = true;
    if (k === 'Escape' || k === 'p' || k === 'P') screen = 'pause';
    if (k === 'F2') viewFor(look).readabilityPass = !viewFor(look).readabilityPass;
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
      look = scheduled() ?? look;
      newDemo();
    } else if ((k === 'd' || k === 'D') && lastLog) download(`hordeweave-run-${lastLog.look ?? lastLog.setting}-s${lastLog.seed}-${stamp()}.json`, lastLog);
    else if (k === 'l' || k === 'L') download(`hordeweave-runs-${stamp()}.json`, loadRuns());
  }
}

canvas.addEventListener('click', (ev) => {
  if (screen !== 'play' || sim.pendingLevelUps <= 0 || bot) return;
  for (const c of cardRects) {
    if (ev.clientX >= c.x && ev.clientX <= c.x + c.w && ev.clientY >= c.y && ev.clientY <= c.y + c.h) {
      sim.choose(c.kind);
      return;
    }
  }
});

// ---------- loop
let acc = 0;
let last = performance.now();
let cardRects: { x: number; y: number; w: number; h: number; kind: UpgradeKind }[] = [];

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
      } else {
        qIndex = 0;
        answers = {};
        // the last scheduled run also asks which look to keep (once)
        const last = runsDone().length === SCHEDULE.length - 1;
        activeQuestions = last ? [...QUESTIONS, FINAL_QUESTION] : QUESTIONS;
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
  const view = viewFor(look).draw(sim, ctx, canvas.width, canvas.height);
  const u = view.h / 360; // UI unit relative to the game view
  const { ox, oy, w } = view;
  cardRects = [];

  if (screen === 'title') {
    ctx.fillStyle = 'rgba(6, 8, 20, 0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const cxm = ox + w / 2;
    text('HORDEWEAVE', cxm, oy + 70 * u, 34 * u, '#bff4ff', 'center', 800);
    text(`그림 견주기 · 넓은 야외 전장(설원) · 직업: ${CFG.classes[FIXED_CLASS].name} 고정 · ${CLASS_DESC[FIXED_CLASS]}`, cxm, oy + 98 * u, 11 * u, '#cbd6ee', 'center', 500);
    const want = scheduled();
    const done = runsDone();
    LOOKS.forEach((l, i) => {
      const y = oy + (140 + i * 32) * u;
      const on = l === look;
      const count = done.filter((r) => r.look === l).length;
      text(`${on ? '▶ ' : '   '}[${l === 'flat' ? 'F' : 'H'}] ${LOOK_NAME[l]}`, cxm - 140 * u, y, 13 * u, on ? '#ffe9a8' : '#dfe6f6', 'left', on ? 800 : 500);
      text(`${count}판${want === l ? ' · 다음 차례' : ''}`, cxm + 140 * u, y, 10 * u, want === l ? '#9ff0b0' : '#9aa6c4', 'right', 500);
    });
    text(`Enter: 시작   (시드 ${nextSeed(look)} · 기록 ${done.length}/${SCHEDULE.length}판)`, cxm, oy + 232 * u, 12 * u, '#ffffff', 'center', 700);
    if (want && want !== look) text(`계획한 순서는 '${LOOK_NAME[want]}'입니다. 그대로 시작하면 기록에 어긋남으로 남습니다`, cxm, oy + 252 * u, 9 * u, '#ffb38a', 'center', 500);
    text('이동 WASD/방향키 · 점프 Space · 일시정지 Esc · 강화 1/2/3', cxm, oy + 290 * u, 9.5 * u, '#b8c4df', 'center', 500);
    text('L: 기록 모두 내려받기 · Delete: 기록 지우기', cxm, oy + 308 * u, 9 * u, '#8d99b8', 'center', 500);
    text(BUILD, ox + w - 8 * u, oy + 350 * u, 8 * u, '#6f7a99', 'right', 500);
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
  text(`${mmss(sim.t)} / ${mmss(CFG.runSeconds)}`, ox + w / 2, oy + 18 * u, 13 * u, '#ffffff', 'center', 800);
  text(`처치 ${sim.kills}`, ox + w / 2, oy + 33 * u, 8.5 * u, '#cbd6ee', 'center', 500);
  const tag = bot ? `봇: ${bot.name}` : `시드 ${sim.seed}`;
  text(`${LOOK_NAME[look]} · ${sim.cls ? CFG.classes[sim.cls].name : SETTING_NAME[sim.setting]} · ${tag}`, ox + w - 10 * u, oy + 18 * u, 8.5 * u, '#9aa6c4', 'right', 500);
  if (sim.setting !== 'none') {
    const ready = p.moveCd <= 0 && !p.jump;
    const k = 1 - p.moveCd / sim.moveCooldown;
    const x = ox + 12 * u;
    const y = oy + 330 * u;
    bar(x, y, 70 * u, 8 * u, k, ready ? '#8ff3ff' : '#4c6a8a');
    text(`Space ${SETTING_NAME[sim.setting]}${ready ? '' : ''}`, x, y - 9 * u, 8.5 * u, ready ? '#bff4ff' : '#8d99b8', 'left', 700);
  }
}

function drawLevelUp(u: number, ox: number, oy: number, w: number) {
  ctx.fillStyle = 'rgba(6, 8, 20, 0.55)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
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
  if (!lookParam) look = scheduled() ?? look;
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
