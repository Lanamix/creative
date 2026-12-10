// ============================================================
//  LÍNEA DE TIEMPO AUTOMÁTICA
//  intro -> día -> atardecer -> noche -> (bucle) -> día...
//  SIN interacción de clics en la escena.
// ============================================================

const body = document.body;
const portalScreen = document.getElementById("portal-screen");
const mainScreen   = document.getElementById("main-screen");

const pyramidNormal    = document.getElementById("pyramid-normal");
const pyramidDecorated = document.getElementById("pyramid-decorated");
const dj               = document.getElementById("dj");
const crowdEl          = document.getElementById("crowd");
const ambientEl        = document.getElementById("ambient");
const stateLabelEl     = document.getElementById("state-label");
const canvas           = document.getElementById("fx-canvas");
const ctx              = canvas.getContext("2d");

// ---- Configuración de tiempos (ms) ----
const T_DAY      = 8000;
const T_SUNSET   = 5000;
const T_NIGHT    = 14000;
const LOOP       = true;

const MAX_CROWD       = 30;
const FIREWORK_EVERY  = 900;
const CROWD_WAVE_MS   = 1500;
const PEOPLE_PER_WAVE = 3;

// ---- Estado ----
const state = {
  phase: "intro",
  decorated: false,
  crowdCount: 0,
  idleTimer: null,
  fireworks: [],
  rafRunning: false,
  nightInterval: null,
  crowdInterval: null,
  nightTimeout: null,
  sunsetTimeout: null,
  loopTimeout: null,
};

// ============================================================
//  ARRANQUE
// ============================================================
portalScreen.addEventListener("click", () => {
  portalScreen.classList.add("hidden");
  mainScreen.classList.remove("hidden");
  body.classList.remove("state-intro");
  resizeCanvas();
  runTimeline();
});

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeCanvas);

// ============================================================
//  LÍNEA DE TIEMPO
// ============================================================
function runTimeline() {
  setPhase("day");
  startIdleTimer();
  spawnTourist();

  state.sunsetTimeout = setTimeout(() => {
    setPhase("sunset");
    state.nightTimeout = setTimeout(startNight, T_SUNSET);
  }, T_DAY);
}

function setPhase(phase) {
  state.phase = phase;
  body.classList.remove("phase-day", "phase-sunset", "phase-night");
  body.classList.add("phase-" + phase);
  stateLabelEl.textContent =
    phase === "day" ? "DÍA" :
    phase === "sunset" ? "ATARDECER" : "NOCHE";
}

function startNight() {
  setPhase("night");
  dj.classList.remove("hidden");

  state.crowdInterval = setInterval(() => {
    spawnCrowdWave(PEOPLE_PER_WAVE);
    if (state.crowdCount >= MAX_CROWD) clearInterval(state.crowdInterval);
  }, CROWD_WAVE_MS);

  state.nightInterval = setInterval(() => {
    if (state.phase !== "night") return;
    const x = window.innerWidth  * (0.15 + Math.random() * 0.7);
    const y = window.innerHeight * (0.10 + Math.random() * 0.35);
    launchFirework(x, y);
  }, FIREWORK_EVERY);

  if (LOOP) {
    state.loopTimeout = setTimeout(endNightAndLoop, T_NIGHT);
  }
}

function endNightAndLoop() {
  clearInterval(state.nightInterval);
  clearInterval(state.crowdInterval);
  state.nightInterval = null;
  state.crowdInterval = null;

  clearCrowd();
  state.fireworks = [];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  dj.classList.add("hidden");

  if (!state.decorated) revealDecorated();

  setTimeout(() => {
    setPhase("day");
    spawnTourist();
    startIdleTimer();
    state.sunsetTimeout = setTimeout(() => {
      setPhase("sunset");
      state.nightTimeout = setTimeout(startNight, T_SUNSET);
    }, T_DAY);
  }, 2000);
}

// ============================================================
//  IDLE
// ============================================================
function startIdleTimer() {
  clearTimeout(state.idleTimer);
  state.idleTimer = setTimeout(() => {
    const target = state.decorated ? pyramidDecorated : pyramidNormal;
    target.classList.remove("idle");
    void target.offsetWidth;
    target.classList.add("idle");
    startIdleTimer();
  }, 5000);
}

// ============================================================
//  REVEAL DECORADA
// ============================================================
function revealDecorated() {
  pyramidNormal.classList.add("spin-left");
  setTimeout(() => {
    pyramidNormal.classList.add("invisible");
    pyramidDecorated.classList.remove("hidden");
    pyramidDecorated.classList.remove("invisible");
    state.decorated = true;
  }, 1200);
}

// ============================================================
//  FUEGOS
// ============================================================
const FIREWORK_COLORS = ["#ff2b3d", "#ff5b6b", "#ff8a3d", "#ffd0d4", "#ff0040", "#ff4060"];

function launchFirework(x, y) {
  const count = 40 + Math.floor(Math.random() * 20);
  const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
    const speed = 2 + Math.random() * 3;
    state.fireworks.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay: 0.012 + Math.random() * 0.01,
      color,
      size: 2 + Math.random() * 1.5,
    });
  }

  if (!state.rafRunning) {
    state.rafRunning = true;
    requestAnimationFrame(animateFireworks);
  }
}

function animateFireworks() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let i = state.fireworks.length - 1; i >= 0; i--) {
    const p = state.fireworks[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.04;
    p.vx *= 0.99;
    p.vy *= 0.99;
    p.life -= p.decay;

    if (p.life <= 0) {
      state.fireworks.splice(i, 1);
      continue;
    }

    ctx.globalAlpha = Math.max(p.life, 0);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;

  if (state.fireworks.length > 0) {
    requestAnimationFrame(animateFireworks);
  } else {
    state.rafRunning = false;
  }
}

// ============================================================
//  PÚBLICO
// ============================================================
function createPerson() {
  const p = document.createElement("div");
  p.className = "person";
  p.innerHTML = `
    <div class="p-head"></div>
    <div class="p-torso"></div>
    <div class="p-arm left"></div>
    <div class="p-arm right"></div>
    <div class="p-legs"><span></span><span></span></div>
  `;
  return p;
}

function spawnCrowdWave(n) {
  for (let i = 0; i < n; i++) {
    if (state.crowdCount >= MAX_CROWD) break;
    const p = createPerson();
    p.style.animationDelay = (Math.random() * 0.4).toFixed(2) + "s";
    crowdEl.appendChild(p);
    requestAnimationFrame(() => p.classList.add("show"));
    state.crowdCount++;
  }
}

function clearCrowd() {
  crowdEl.innerHTML = "";
  state.crowdCount = 0;
}

// ============================================================
//  AMBIENTE: turistas y camellos
// ============================================================
function createTouristPerson() {
  const el = document.createElement("div");
  el.className = "tourist person-tourist";
  el.innerHTML = `
    <div class="t-head"></div>
    <div class="t-torso"></div>
    <div class="t-legs"><span></span><span></span></div>
  `;
  return el;
}

function createCamel() {
  const el = document.createElement("div");
  el.className = "tourist camel";
  el.innerHTML = `
    <div class="c-hump"></div>
    <div class="c-body"></div>
    <div class="c-neck"></div>
    <div class="c-head"></div>
    <div class="c-legs"><span></span><span></span><span></span><span></span></div>
  `;
  return el;
}

function spawnTourist() {
  if (state.phase !== "day" && state.phase !== "sunset") return;

  const el = Math.random() < 0.25 ? createCamel() : createTouristPerson();
  const duration = 10 + Math.random() * 10;
  el.style.animationDuration = duration + "s";
  el.style.bottom = (Math.random() * 8) + "px";

  ambientEl.appendChild(el);

  el.addEventListener("animationend", () => el.remove());

  setTimeout(spawnTourist, 2500 + Math.random() * 3500);
}

// ============================================================
//  Init
// ============================================================
resizeCanvas();