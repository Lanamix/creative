// ============================================================
//  portal -> clic -> NOCHE para siempre
//  La música mueve la onda, las partículas y el público.
// ============================================================

const body             = document.body;
const portalScreen     = document.getElementById("portal-screen");
const mainScreen       = document.getElementById("main-screen");
const pyramidNormal    = document.getElementById("pyramid-normal");
const pyramidDecorated = document.getElementById("pyramid-decorated");
const dj               = document.getElementById("dj");
const crowdEl          = document.getElementById("crowd");
const canvas           = document.getElementById("fx-canvas");
const ctx              = canvas.getContext("2d");
const waveCanvas       = document.getElementById("wave-canvas");
const waveCtx          = waveCanvas.getContext("2d");
const music            = document.getElementById("music");
const btnDown          = document.getElementById("btn-down");
const btnPlay          = document.getElementById("btn-play");
const btnUp            = document.getElementById("btn-up");
const volumeLabel      = document.getElementById("volume-label");
const notice           = document.getElementById("notice");
const btnPrev          = document.getElementById("btn-prev");
const btnNext          = document.getElementById("btn-next");
const trackLabel       = document.getElementById("track-label");

// ---- Canciones (para añadir otra, escribe su nombre aquí) ----
const SONGS = [
  "AudioMúsica.mp3",
  "AudioMúsica2.mp3",
  "AudioMúsica3.mp3",
];

// ---- Configuración ----
const MAX_CROWD        = 30;
const CROWD_WAVE_MS    = 1500;
const PEOPLE_PER_WAVE  = 3;
const BEAT_SENSITIVITY = 1.5;  // más bajo = detecta más golpes
const BEAT_MIN_GAP     = 300;  // ms mínimos entre dos golpes
const WAVE_BARS        = 48;   // barras por cada lado

// ---- Estado ----
let started = false;
let currentSong = 0;
let volume = 0.7;
let audioCtx = null;
let gainNode = null;
let waveAnalyser = null;
let beatAnalyser = null;
let waveData = null;
let beatData = null;
let lastEnergy = 0;
let lastBeat = 0;
let beatCount = 0;
let bassPulse = 0;             // 1 en cada golpe y luego baja
let lastFrame = 0;
const fluxHistory = [];
let particles = [];

// ============================================================
//  ARRANQUE
// ============================================================
portalScreen.addEventListener("click", () => {
  if (started) return;
  started = true;

  // El audio tiene que arrancar dentro del clic (regla del navegador)
  setupAudio();
  playMusic();

  portalScreen.classList.add("hidden");
  mainScreen.classList.remove("hidden");
  resizeCanvas();
  startNight();
  requestAnimationFrame(loop);
});

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  waveCanvas.width = window.innerWidth;
  waveCanvas.height = waveCanvas.clientHeight || 460;
}
window.addEventListener("resize", resizeCanvas);

function startNight() {
  body.classList.add("phase-night");   // ya no vuelve a cambiar
  dj.classList.remove("hidden");

  const crowdTimer = setInterval(() => {
    spawnCrowdWave(PEOPLE_PER_WAVE);
    if (crowdEl.children.length >= MAX_CROWD) clearInterval(crowdTimer);
  }, CROWD_WAVE_MS);

  setTimeout(revealDecorated, 1500);
  setInterval(idleHop, 5000);
}

// ============================================================
//  PIRÁMIDE
// ============================================================
function revealDecorated() {
  pyramidNormal.classList.add("spin-left");
  setTimeout(() => {
    pyramidNormal.classList.add("invisible");
    pyramidDecorated.classList.remove("hidden");
  }, 1200);
}

function idleHop() {
  pyramidDecorated.classList.remove("idle");
  void pyramidDecorated.offsetWidth;
  pyramidDecorated.classList.add("idle");
}

// ============================================================
//  AUDIO
// ============================================================
function setupAudio() {
  // Con doble clic (file://) el navegador no deja analizar el audio
  if (location.protocol === "file:") {
    music.volume = volume;
    showNotice("Para que la onda y las partículas sigan la música, abre el proyecto con Live Server.");
    return;
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  audioCtx = new AudioContextClass();
  const source = audioCtx.createMediaElementSource(music);

  waveAnalyser = audioCtx.createAnalyser();
  waveAnalyser.fftSize = 2048;
  waveAnalyser.smoothingTimeConstant = 0.8;   // onda suave

  beatAnalyser = audioCtx.createAnalyser();
  beatAnalyser.fftSize = 2048;
  beatAnalyser.smoothingTimeConstant = 0;     // golpes sin retraso

  // El volumen va DESPUÉS del análisis: al bajarlo, la onda no se apaga
  gainNode = audioCtx.createGain();
  gainNode.gain.value = volume;

  source.connect(waveAnalyser);
  source.connect(beatAnalyser);
  waveAnalyser.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  waveData = new Uint8Array(waveAnalyser.frequencyBinCount);
  beatData = new Float32Array(beatAnalyser.frequencyBinCount);
}

function playMusic() {
  if (audioCtx) audioCtx.resume();
  music.play().catch((error) => {
    if (error.name === "AbortError") return;   // cambiaste de canción muy rápido
    showNotice("No se pudo reproducir. Revisa que " + SONGS[currentSong] + " esté en la misma carpeta.");
  });
}

function changeSong(direction) {
  // da la vuelta: después de la última viene la primera
  currentSong = (currentSong + direction + SONGS.length) % SONGS.length;
  music.src = SONGS[currentSong];
  trackLabel.textContent = (currentSong + 1) + "/" + SONGS.length;
  if (location.protocol !== "file:") notice.hidden = true;

  // reinicia la detección del beat para la canción nueva
  fluxHistory.length = 0;
  lastEnergy = 0;
  beatCount = 0;

  playMusic();
}

function setVolume(value) {
  volume = Math.round(Math.min(1, Math.max(0, value)) * 10) / 10;
  if (gainNode) gainNode.gain.value = volume;
  else music.volume = volume;
  volumeLabel.textContent = Math.round(volume * 100) + "%";
}

function showNotice(text) {
  notice.textContent = text;
  notice.hidden = false;
}

btnPrev.addEventListener("click", () => changeSong(-1));
btnNext.addEventListener("click", () => changeSong(1));
music.addEventListener("ended", () => changeSong(1));   // pasa sola a la siguiente
btnDown.addEventListener("click", () => setVolume(volume - 0.1));
btnUp.addEventListener("click", () => setVolume(volume + 0.1));
btnPlay.addEventListener("click", () => {
  if (music.paused) playMusic();
  else music.pause();
});
music.addEventListener("play",  () => { btnPlay.textContent = "⏸ Pausa"; });
music.addEventListener("pause", () => { btnPlay.textContent = "▶ Play"; });
music.addEventListener("playing", () => {
  if (location.protocol !== "file:") notice.hidden = true;
});

// ============================================================
//  DETECCIÓN DEL BEAT (golpes del bombo, 40–150 Hz)
// ============================================================
function detectBeat(now) {
  if (!beatAnalyser || music.paused) return false;

  beatAnalyser.getFloatFrequencyData(beatData);
  const hzPerBin = audioCtx.sampleRate / beatAnalyser.fftSize;
  const from = Math.floor(40 / hzPerBin);
  const to = Math.ceil(150 / hzPerBin);

  let power = 0;
  for (let i = from; i <= to; i++) power += Math.pow(10, beatData[i] / 10);
  const energy = Math.sqrt(power);

  // cuánto SUBIÓ el bajo desde el cuadro anterior
  const flux = Math.max(0, energy - lastEnergy);
  lastEnergy = energy;

  const n = fluxHistory.length || 1;
  const mean = fluxHistory.reduce((a, b) => a + b, 0) / n;
  const variance = fluxHistory.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  const threshold = mean + BEAT_SENSITIVITY * Math.sqrt(variance);

  fluxHistory.push(flux);
  if (fluxHistory.length > 60) fluxHistory.shift();

  if (flux > threshold && flux > 0.01 && now - lastBeat > BEAT_MIN_GAP) {
    lastBeat = now;
    return true;
  }
  return false;
}

function onBeat() {
  beatCount++;
  bassPulse = 1;

  const w = window.innerWidth;
  const h = window.innerHeight;
  const randomY = () => h * (0.12 + Math.random() * 0.28);

  if (beatCount % 4 === 0) {
    // cada 4 golpes: tres explosiones alineadas
    const y = randomY();
    [0.2, 0.5, 0.8].forEach((px) => launchFirework(w * px, y));
  } else {
    launchFirework(w * (0.15 + Math.random() * 0.7), randomY());
  }

  // el público salta con el golpe
  crowdEl.animate(
    [{ transform: "translateY(0)" }, { transform: "translateY(-14px)" }, { transform: "translateY(0)" }],
    { duration: 260, easing: "ease-out" }
  );
}

// ============================================================
//  PARTÍCULAS
// ============================================================
const FIREWORK_COLORS = ["#ff2b3d", "#ff5b6b", "#ff8a3d", "#ffd0d4", "#ff0040", "#ff4060"];

function launchFirework(x, y) {
  const count = 40;
  const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
  const speed = 4;

  // anillo perfecto: todas salen a la vez, con la misma separación
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      color,
      size: 2.8,
    });
  }
}

function drawParticles(step) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.shadowBlur = 12;

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * step;
    p.y += p.vy * step;
    p.vy += 0.03 * step;
    p.vx *= Math.pow(0.98, step);
    p.vy *= Math.pow(0.98, step);
    p.life -= 0.018 * step;

    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }

    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * p.life * (1 + bassPulse * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

// ============================================================
//  ONDA DE FRECUENCIA
// ============================================================
function drawWave() {
  const w = waveCanvas.width;
  const h = waveCanvas.height;
  const mid = h / 2;
  const slot = w / 2 / WAVE_BARS;

  waveCtx.clearRect(0, 0, w, h);
  if (waveAnalyser) waveAnalyser.getByteFrequencyData(waveData);

  waveCtx.fillStyle = "#ff2b3d";
  waveCtx.shadowColor = "#ff2b3d";
  waveCtx.shadowBlur = 14;

  for (let i = 0; i < WAVE_BARS; i++) {
    // graves al centro, agudos hacia los lados
    const bin = Math.floor(2 + Math.pow(i / WAVE_BARS, 2) * 350);
    const level = waveData ? waveData[bin] / 255 : 0;
    const height = 4 + Math.pow(level, 2) * (h - 20);
    const barW = Math.max(2, slot * 0.6);

    waveCtx.globalAlpha = 0.45 + level * 0.55;
    waveCtx.fillRect(w / 2 + i * slot, mid - height / 2, barW, height);
    waveCtx.fillRect(w / 2 - (i + 1) * slot, mid - height / 2, barW, height);
  }
  waveCtx.globalAlpha = 1;
  waveCtx.shadowBlur = 0;
}

// ============================================================
//  BUCLE PRINCIPAL
// ============================================================
function loop(now) {
  // step = 1 a 60 fps (así va igual en pantallas de 120 Hz)
  const step = lastFrame ? Math.min((now - lastFrame) / 16.67, 3) : 1;
  lastFrame = now;

  if (detectBeat(now)) onBeat();
  bassPulse *= Math.pow(0.9, step);

  drawWave();
  drawParticles(step);
  requestAnimationFrame(loop);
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
  for (let i = 0; i < n && crowdEl.children.length < MAX_CROWD; i++) {
    const p = createPerson();
    p.style.animationDelay = (Math.random() * 0.4).toFixed(2) + "s";
    crowdEl.appendChild(p);
    requestAnimationFrame(() => p.classList.add("show"));
  }
}