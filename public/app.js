// ========================================================
// Đấu Trường Sinh Tử
// สังเวียนดาดฟ้าไซเบอร์พังก์ TikTok Live สไตล์ Retro 16-Bit
// ========================================================

if (document.fonts) document.fonts.load('normal 16px "Arena Emoji"', '🥊👻⚡').catch(() => {});

const socket = io({auth: {visible: !document.hidden}});
const combatPoses = ['idle', 'run', 'attack', 'special', 'block', 'hurt'];
document.addEventListener('visibilitychange', () => {
  socket.auth.visible = !document.hidden;
  if (socket.connected) socket.emit('combat_visibility', !document.hidden);
});
let combatAuthority = false;
let matchId = 0;
let combatActive = false;
socket.on('combat_authority', value => {
  combatAuthority = value;
  if (value) for (const fighter of clientFighters) fighter.remotePosition = null;
});
socket.on('disconnect', () => { combatAuthority = false; });
let currentBackground = 'cyber';
let backgroundDirty = true;
let lastBackground = -Infinity;
const lowGraphics = new URLSearchParams(location.search).get('quality') === 'low';

// DOM Elements
const bgCanvas = document.getElementById('bgCanvas');
const bgCtx = bgCanvas.getContext('2d');
const arenaCanvas = document.getElementById('arenaCanvas');
const ctx = arenaCanvas.getContext('2d');

bgCtx.imageSmoothingEnabled = false;
ctx.imageSmoothingEnabled = false;

// HUD & Overlays
const roundInfoText = document.getElementById('roundInfoText');
const arenaTimerVal = document.getElementById('arenaTimerVal');
const champList = document.getElementById('champList');
const floorRosterCount = document.getElementById('floorRosterCount');
const floorRosterNames = document.getElementById('floorRosterNames');
const floorRosterStatus = document.getElementById('floorRosterStatus');
const floorRosterRows = new Map();
const floorRosterEmpty = floorRosterNames.firstElementChild;
let floorRosterOrder = '';
let lastArenaState;
const victoryOverlay = document.getElementById('victoryOverlay');
const nextRoundSec = document.getElementById('nextRoundSec');
const winnerNameText = document.getElementById('winnerNameText');
const winnerDescText = document.getElementById('winnerDescText');
const winnerAvatarImg = document.getElementById('winnerAvatarImg');
const chatBubbleLayer = document.getElementById('chatBubbleLayer');

// Header & Controls
const tiktokPill = document.getElementById('tiktokPill');
const tiktokPillText = document.getElementById('tiktokPillText');
const toggleAdminBtn = document.getElementById('toggleAdminBtn');
const toggleAdminText = document.getElementById('toggleAdminText');
const copyObsBtn = document.getElementById('copyObsBtn');
const popoutOverlayBtn = document.getElementById('popoutOverlayBtn');
const sfxToggleBtn = document.getElementById('sfxToggleBtn');
const sfxIcon = document.getElementById('sfxIcon');

// Admin Sidebar
const adminSidebar = document.getElementById('adminSidebar');
const sidePopoutBtn = document.getElementById('sidePopoutBtn');
const sideCopyUrlBtn = document.getElementById('sideCopyUrlBtn');
const sideConnStatus = document.getElementById('sideConnStatus');
const sideUsernameInput = document.getElementById('sideUsernameInput');
const sideConnectBtn = document.getElementById('sideConnectBtn');
const sideDisconnectBtn = document.getElementById('sideDisconnectBtn');
const sideViewerCount = document.getElementById('sideViewerCount');
const sideLikeCount = document.getElementById('sideLikeCount');
const sideFighterCount = document.getElementById('sideFighterCount');
const sideFighterTable = document.getElementById('sideFighterTable');
const sideEventLog = document.getElementById('sideEventLog');
const sideClearLogBtn = document.getElementById('sideClearLogBtn');

// ========================================================
// RETRO 16-BIT / 8-BIT AUDIO SYNTHESIZER
// ========================================================
class RetroSoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 65;
    this.master = null;
  }

  ensure() {
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume / 100;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setVolume(volume) {
    this.volume = volume;
    if (this.master) this.master.gain.setTargetAtTime(volume / 100, this.ctx.currentTime, .03);
  }

  playBell() {
    if (this.muted || this.volume === 0) return;
    this.ensure();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      [587.33, 880, 1174.66].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(f, now + idx * 0.08);
        gain.gain.setValueAtTime(0.18, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.6);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.6);
      });
    } catch(e) {}
  }

  playPunch() {
    const tick = performance.now();
    if (this.muted || this.volume === 0 || tick - (this.lastPunch ?? -Infinity) < 45) return;
    this.lastPunch = tick;
    this.ensure();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(35, now + 0.1);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch(e) {}
  }

  playSpecial() {
    if (this.muted || this.volume === 0) return;
    this.ensure();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.28);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.28);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.28);
    } catch(e) {}
  }

  playMegaLaser() {
    if (this.muted || this.volume === 0) return;
    this.ensure();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      // 1. Deep Sub-bass Impact Rumble
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(160, now);
      sub.frequency.exponentialRampToValueAtTime(32, now + 1.2);
      subGain.gain.setValueAtTime(0.4, now);
      subGain.gain.exponentialRampToValueAtTime(0.01, now + 1.2);
      sub.connect(subGain);
      subGain.connect(this.master);
      sub.start(now);
      sub.stop(now + 1.2);

      // 2. High-energy Plasma Laser Scream
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.linearRampToValueAtTime(280, now + 0.35);
      osc.frequency.linearRampToValueAtTime(620, now + 0.85);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.95);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.95);
    } catch(e) {}
  }

  playTitanAwaken() {
    if (this.muted || this.volume === 0) return;
    this.ensure();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      // 1. Deep Sub-bass earthquake roar (65Hz -> 22Hz)
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(65, now);
      sub.frequency.exponentialRampToValueAtTime(22, now + 1.8);
      subGain.gain.setValueAtTime(0.5, now);
      subGain.gain.exponentialRampToValueAtTime(0.01, now + 1.8);
      sub.connect(subGain);
      subGain.connect(this.master);
      sub.start(now);
      sub.stop(now + 1.8);

      // 2. Apocalyptic doom chord (Diminished Triad)
      [110, 130.81, 155.56, 220].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + idx * 0.04);
        osc.frequency.linearRampToValueAtTime(freq * 0.7, now + 1.6);
        gain.gain.setValueAtTime(0.22, now + idx * 0.04);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 1.6);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now + idx * 0.04);
        osc.stop(now + 1.6);
      });
    } catch(e) {}
  }

  playBlackHole() {
    if (this.muted || this.volume === 0) return;
    this.ensure();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      // 1. Gravitational Warping Sweep (750Hz -> 38Hz vortex sweep)
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(750, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 2.2);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 2.2);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 2.2);

      // 2. Pulsing LFO Singularity Crunch
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.type = 'sawtooth';
      lfo.frequency.setValueAtTime(14, now);
      lfo.frequency.linearRampToValueAtTime(45, now + 2.0);
      lfoGain.gain.setValueAtTime(0.28, now);
      lfoGain.gain.exponentialRampToValueAtTime(0.01, now + 2.2);
      lfo.connect(lfoGain);
      lfoGain.connect(this.master);
      lfo.start(now);
      lfo.stop(now + 2.2);
    } catch(e) {}
  }

  playKatanaUnsheathe() {
    if (this.muted || this.volume === 0) return;
    this.ensure();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      // High-pitch sharp blade metallic draw (1400Hz -> 3200Hz -> ring out)
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1400, now);
      osc.frequency.exponentialRampToValueAtTime(3200, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(2400, now + 0.35);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.4);

      // Metallic shimmer overtone
      const over = this.ctx.createOscillator();
      const overGain = this.ctx.createGain();
      over.type = 'triangle';
      over.frequency.setValueAtTime(4200, now + 0.05);
      over.frequency.linearRampToValueAtTime(3800, now + 0.3);
      overGain.gain.setValueAtTime(0.15, now + 0.05);
      overGain.gain.exponentialRampToValueAtTime(0.005, now + 0.35);
      over.connect(overGain);
      overGain.connect(this.master);
      over.start(now + 0.05);
      over.stop(now + 0.35);
    } catch(e) {}
  }

  playShieldDeploy() {
    if (this.muted || this.volume === 0) return;
    this.ensure();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      // Resonant cyber forcefield hum (280Hz -> 880Hz rising chime)
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.22);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.45);
    } catch(e) {}
  }

  playShockwaveBlast() {
    if (this.muted || this.volume === 0) return;
    this.ensure();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      // Heavy low-frequency explosive sub-bass
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(140, now);
      sub.frequency.exponentialRampToValueAtTime(30, now + 0.45);
      subGain.gain.setValueAtTime(0.45, now);
      subGain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
      sub.connect(subGain);
      subGain.connect(this.master);
      sub.start(now);
      sub.stop(now + 0.5);

      // Kinetic air pressure blast noise burst
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.25);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.28);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.28);
    } catch(e) {}
  }

  playBlock() {
    if (this.muted || this.volume === 0) return;
    this.ensure();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(650, now);
      osc.frequency.linearRampToValueAtTime(900, now + 0.08);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch(e) {}
  }

  playVictory() {
    if (this.muted || this.volume === 0) return;
    this.ensure();
    if (!this.ctx) return;
    try {
      const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
      notes.forEach((freq, idx) => {
        setTimeout(() => {
          if (this.muted || !this.ctx) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.25);
          osc.connect(gain);
          gain.connect(this.master);
          osc.start();
          osc.stop(this.ctx.currentTime + 0.25);
        }, idx * 85);
      });
    } catch(e) {}
  }
}
const sfx = new RetroSoundFX();
window.addEventListener('click', () => sfx.ensure(), { once: true });

sfxToggleBtn.addEventListener('click', () => {
  sfx.muted = !sfx.muted;
  if (sfx.muted) {
    sfxIcon.className = "fa-solid fa-volume-xmark text-slate-500";
    sfxToggleBtn.title = "Bật hiệu ứng âm thanh";
  } else {
    sfx.ensure();
    sfxIcon.className = "fa-solid fa-volume-high text-amber-400";
    sfxToggleBtn.title = "Tắt hiệu ứng âm thanh";
  }
});

// ========================================================
// RESIZE & HIGH-DPI PIXEL CANVAS SETUP
// ========================================================
let viewW = 440;
let viewH = 780;
let dpr = 1;
let canvasSized = false;

function resizeCanvases() {
  const rect = arenaCanvas.parentElement.getBoundingClientRect();
  const nextDpr = Math.min(window.devicePixelRatio || 1, lowGraphics ? 1 : 1.5);
  if (canvasSized && viewW === rect.width && viewH === rect.height && dpr === nextDpr) return;
  canvasSized = true;
  viewW = rect.width;
  viewH = rect.height;
  document.getElementById('arenaBox').classList.toggle('compact-arena', viewH < 920);
  dpr = nextDpr;

  bgCanvas.width = viewW;
  bgCanvas.height = viewH;
  backgroundDirty = true;
  bgCanvas.style.width = `${viewW}px`;
  bgCanvas.style.height = `${viewH}px`;
  bgCtx.resetTransform();
  bgCtx.imageSmoothingEnabled = false;

  arenaCanvas.width = viewW * dpr;
  arenaCanvas.height = viewH * dpr;
  arenaCanvas.style.width = `${viewW}px`;
  arenaCanvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resizeCanvases);
new ResizeObserver(resizeCanvases).observe(arenaCanvas.parentElement);
resizeCanvases();

// Rooftop Arena Combat Boundary (Center Safe Zone: Top 11% & Bottom 33% Clear for TikTok Live)
function getRing() {
  const cx = viewW / 2;
  const cy = viewH * 0.49; // Centered vertically in safe zone
  const rx = viewW * 0.39; // Leaves >10% clearance on left & right (>5% required)
  const ry = viewH * 0.14; // Height: bottom edge at 63% (leaves 37% / >650px clear at bottom)
  return { cx, cy, rx, ry };
}

// ========================================================
// ASSET LOADERS (CYBERPUNK BG & FIGHTER BLAZE SPRITES)
// ========================================================
const cyberpunkBgImg = new Image();
cyberpunkBgImg.src = '/assets/cyberpunk-bg.png';

const cyberSharkImg = new Image();
cyberSharkImg.src = '/assets/cyber_shark.png';

const cyberCarImg = new Image();
cyberCarImg.src = '/assets/cyber_car1.png';
for (const image of [cyberpunkBgImg, cyberSharkImg, cyberCarImg]) {
  image.addEventListener('load', () => { backgroundDirty = true; });
}

const projectileImg = new Image();
projectileImg.src = '/assets/fighter/projectile_0.png';

// Pre-load all 6 palettes of Fighter: Blaze
const SPRITE_NAMES = {
  idle: ['idle_0', 'idle_1', 'idle_2', 'idle_3', 'idle_4'],
  attack: ['attack_0', 'attack_1', 'attack_2', 'attack_3', 'attack_4', 'attack_5'],
  special: ['special_0', 'special_1', 'special_2', 'special_3'],
  run: ['run_0', 'run_1', 'run_2', 'run_3'],
  block: ['block_0', 'block_1', 'block_2'],
  hurt: ['hurt_0'],
  projectile: ['projectile_0']
};

const SPRITE_CACHE = {};
for (let pal = 0; pal < 6; pal++) {
  SPRITE_CACHE[pal] = {};
  const basePath = pal === 0 ? '/assets/fighter' : `/assets/fighter/pal_${pal}`;
  for (const [cat, names] of Object.entries(SPRITE_NAMES)) {
    SPRITE_CACHE[pal][cat] = names.map(name => {
      const im = new Image();
      im.src = `${basePath}/${name}.png`;
      return im;
    });
  }
}

// ========================================================
// DYNAMIC CYBERPUNK SCENE OBJECTS & PARTICLES
// ========================================================
// 1. Flying Cyberpunk Hovercars (รถบินข้ามตึกในอากาศ)
const hoverCars = [
  { x: -60, yRel: 0.28, speed: 1.7, dir: 1, type: 'police' },
  { x: 500, yRel: 0.33, speed: -1.3, dir: -1, type: 'taxi' },
  { x: -120, yRel: 0.23, speed: 0.9, dir: 1, type: 'transport' }
];

// 2. Rising Steam & Smoke from Pipes (ควันลอยพวยพุ่งจากท่อ)
let steamParticles = [];

// 3. Fire Particles for the Barrels (ไฟลุกในถังน้ำมัน)
let fireParticles = [];

// 4. Combat Hit Sparks & Damage Numbers
let hitParticles = [];
let damageFloats = [];
let ghosts = [];
let activeProjectiles = [];
let activeUltimates = [];
let activeTitanEffects = [];
let activeBlackHoles = [];
let activeShockwaves = [];
let activeSlashes = [];
let screenShake = 0;

// Rotating Moon HUD angle & Searchlight angles
let moonHudAngle = 0;
let searchlightAngle = 0;

// Spawn Hit Sparks
function spawnPixelHitSparks(x, y, isSpecial = false) {
  const count = isSpecial ? 16 : 8;
  const colors = isSpecial ? ['#38bdf8', '#0284c7', '#ffffff'] : ['#facc15', '#ef4444', '#ffffff'];

  for (let i = 0; i < count; i++) {
    hitParticles.push({
      x, y,
      vx: (Math.random() - 0.5) * (isSpecial ? 9 : 6),
      vy: (Math.random() - 0.5) * (isSpecial ? 9 : 6),
      size: Math.floor(Math.random() * 3 + 2),
      life: 1,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }
}

function spawnPixelDamage(x, y, amount) {
  damageFloats.push({
    x: x + (Math.random() - 0.5) * 14,
    y: y - 25,
    text: `-${amount}`,
    life: 1,
    color: amount >= 25 ? '#fbbf24' : '#ef4444'
  });
}

function spawnFloatingText(x, y, text, color = '#38bdf8') {
  damageFloats.push({
    x: x + (Math.random() - 0.5) * 10,
    y: y - 30,
    text,
    life: 1.2,
    color
  });
}

function spawnPixelGhost(x, y, palette) {
  ghosts.push({
    x, y,
    vy: -1.6,
    palette,
    alpha: 0.95,
    life: 1.8
  });
}

// Special Projectile Class (แถวที่ 3 Special Plasma Blast)
class SpecialProjectile {
  constructor(x, y, vx, vy, ownerId, palette) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.ownerId = ownerId;
    this.palette = palette;
    this.radius = 18;
    this.life = 1;
    this.alive = true;
    this.angle = 0;
  }

  update(allFighters) {
    this.x += this.vx;
    this.y += this.vy;
    this.angle += 0.2;

    hitParticles.push({
      x: this.x + (Math.random() - 0.5) * 8,
      y: this.y + (Math.random() - 0.5) * 8,
      vx: -this.vx * 0.15,
      vy: -this.vy * 0.15,
      size: Math.floor(Math.random() * 3 + 2),
      life: 0.5,
      color: '#38bdf8'
    });

    allFighters.forEach(other => {
      if (other.id !== this.ownerId && other.alive && this.alive) {
        const d = Math.hypot(other.x - this.x, other.y - this.y);
        if (d < this.radius + 16) {
          this.alive = false;

          other.hp -= 35;
          other.lastAttackerId = this.ownerId;
          other.state = 'hurt';
          other.animTicks = 0;

          const angle = Math.atan2(other.y - this.y, other.x - this.x);
          other.vx += Math.cos(angle) * 16;
          other.vy += Math.sin(angle) * 16;

          spawnPixelHitSparks(this.x, this.y, true);
          spawnPixelDamage(other.x, other.y, 35);
          sfx.playPunch();
        }
      }
    });

    const ring = getRing();
    if (Math.hypot(this.x - ring.cx, this.y - ring.cy) > ring.rx * 1.5) {
      this.alive = false;
    }
  }

  draw(ctx) {
    if (!this.alive) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;

    if (projectileImg && projectileImg.complete) {
      ctx.drawImage(projectileImg, -14, -14, 28, 28);
    } else {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-8, -8, 16, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -4, 8, 8);
    }
    ctx.restore();
  }
}

// ========================================================
// MEGA ULTIMATE PLASMA CANNON (Tuyệt chiêuเมทมหาเวทย์พลาสมา 4 ทิศทาง)
// ========================================================
class MegaUltimatePlasma {
  constructor(casterId, casterName) {
    this.casterId = casterId;
    this.casterName = casterName || 'HERO';
    this.alive = true;
    this.age = 0;
    this.duration = 180; // ~3.0 วินาทีแห่งการกวาดXóa
    this.angle = 0;
    this.rotSpeed = 0.038; // หมุนกวาดXóa 360 องศาทั่วทั้งเวที
    this.beamLength = Math.max(viewW, viewH) * 1.35;
    this.hitCooldowns = {};
    this.shockwaves = [];
    this.lightningArcs = [];

    const ring = getRing();
    this.x = ring.cx;
    this.y = ring.cy;

    // แรงสั่นสะเทือนเวทีระดับมหากาพย์
    screenShake = 18;
    sfx.playMegaLaser();

    spawnFloatingText(ring.cx, ring.cy - ring.ry * 0.75, '🚀 ĐẠI PHÁO PLASMA!!', '#f43f5e');
  }

  update(allFighters) {
    this.age++;
    if (this.age > this.duration) {
      this.alive = false;
      return;
    }

    // สั่นหน้าจอสะเทือนเวทีต่อเนื่อง
    if (this.age > 10 && this.age < this.duration - 20) {
      screenShake = Math.max(screenShake, 7);
    }

    // ล็อคเป้าตามตัวละครผู้ร่าย หรืออยู่กลางสังเวียน
    const ring = getRing();
    const caster = allFighters.find(f => f.id === this.casterId && f.alive);
    if (caster) {
      this.x = caster.x;
      this.y = caster.y;
      caster.hasShield = true;
      caster.state = 'special';
    } else {
      this.x = ring.cx;
      this.y = ring.cy;
    }

    // หมุนลำแสง 4 ทิศทาง
    this.angle += this.rotSpeed;

    // ปล่อยคลื่น Shockwave ขยายตัวเป็นระลอก
    if (this.age % 16 === 0) {
      this.shockwaves.push({
        r: 12,
        maxR: ring.rx * 1.35,
        alpha: 0.95,
        color: (this.age % 32 === 0) ? '#00f0ff' : '#f59e0b'
      });
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.r += 11;
      sw.alpha -= 0.028;
      if (sw.alpha <= 0) this.shockwaves.splice(i, 1);
    }

    // สร้างประกายสายฟ้าฟาดซิกแซกตามลำแสง
    if (Math.random() > 0.25) {
      const dirAngles = [this.angle, this.angle + Math.PI / 2, this.angle + Math.PI, this.angle + Math.PI * 1.5];
      dirAngles.forEach(ang => {
        const segs = 7;
        let lx = this.x;
        let ly = this.y;
        const pts = [{ x: lx, y: ly }];
        const step = this.beamLength / segs;
        for (let s = 1; s <= segs; s++) {
          const perp = (Math.random() - 0.5) * 32;
          const targetX = this.x + Math.cos(ang) * (s * step) + Math.cos(ang + Math.PI / 2) * perp;
          const targetY = this.y + Math.sin(ang) * (s * step) + Math.sin(ang + Math.PI / 2) * perp;
          pts.push({ x: targetX, y: targetY });
        }
        this.lightningArcs.push({ pts, life: 0.25, color: Math.random() > 0.5 ? '#00f0ff' : '#fef08a' });
      });
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= 0.05;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }

    // ประกายไฟรอบแกนพลังงาน
    for (let k = 0; k < 3; k++) {
      hitParticles.push({
        x: this.x + (Math.random() - 0.5) * 25,
        y: this.y + (Math.random() - 0.5) * 25,
        vx: (Math.random() - 0.5) * 9,
        vy: (Math.random() - 0.5) * 9,
        size: Math.floor(Math.random() * 3 + 2),
        life: 0.6,
        color: Math.random() > 0.4 ? '#00f0ff' : '#f43f5e'
      });
    }

    // ระบบดาเมจสุดโกง: ศัตรูทุกคนที่โดนลำแสง 4 ทิศทางจะโดนกวาดXóaต่อเนื่อง
    const dirAngles = [this.angle, this.angle + Math.PI / 2, this.angle + Math.PI, this.angle + Math.PI * 1.5];
    const beamRadius = 32;

    allFighters.forEach(other => {
      if (other.id === this.casterId || !other.alive) return;

      for (const ang of dirAngles) {
        const dx = other.x - this.x;
        const dy = other.y - this.y;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const proj = dx * cos + dy * sin;

        if (proj > 0 && proj < this.beamLength) {
          const perpDist = Math.abs(-dx * sin + dy * cos);
          if (perpDist < beamRadius + 18) {
            const lastHit = this.hitCooldowns[other.id] || 0;
            if (this.age - lastHit >= 18) {
              this.hitCooldowns[other.id] = this.age;

              // ดาเมจมหาศาล 38 HP ต่อฮิต โดน 2-3 ทีร่วง K.O. ทันที!
              const dmg = 38;
              other.hp -= dmg;
              other.lastAttackerId = this.casterId;
              other.state = 'hurt';
              other.animTicks = 0;

              // ซัดกระเด็นติดขอบสนามด้วยแรงระเบิด
              const knockAng = Math.atan2(dy, dx);
              other.vx = Math.cos(knockAng) * 24;
              other.vy = Math.sin(knockAng) * 24;

              spawnPixelHitSparks(other.x, other.y, true);
              spawnPixelDamage(other.x, other.y, dmg);
              sfx.playPunch();
              screenShake = Math.max(screenShake, 14);
            }
          }
        }
      }
    });
  }

  draw(ctx) {
    if (!this.alive) return;

    ctx.save();

    // 1. คลื่น Shockwave ขยายตัว
    this.shockwaves.forEach(sw => {
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3;
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, sw.r, sw.r * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // 2. สายฟ้าฟาดแลบตามลำแสง
    this.lightningArcs.forEach(arc => {
      ctx.save();
      ctx.strokeStyle = arc.color;
      ctx.shadowColor = arc.color;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = Math.max(0, arc.life * 4);
      ctx.beginPath();
      arc.pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    });

    // 3. ลำแสงไฮเปอร์พลาสมาขนาดยักษ์ 4 ทิศทาง (3 ชั้นสี)
    const dirAngles = [this.angle, this.angle + Math.PI / 2, this.angle + Math.PI, this.angle + Math.PI * 1.5];
    const beamPulse = Math.sin(this.age * 0.45);
    const beamWidth = 36 + beamPulse * 8;

    dirAngles.forEach(ang => {
      const endX = this.x + Math.cos(ang) * this.beamLength;
      const endY = this.y + Math.sin(ang) * this.beamLength;

      // ชั้นที่ 1: ออร่าสีมาเจนต้า/ม่วงเรืองแสงรอบนอกสุด
      ctx.save();
      ctx.strokeStyle = 'rgba(236, 72, 153, 0.45)';
      ctx.lineWidth = beamWidth * 1.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.restore();

      // ชั้นที่ 2: ลำแสงพลาสมาสีฟ้าไซแอนเรืองรอง (Plasma Cyan Core)
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.9)';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 24;
      ctx.lineWidth = beamWidth;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.restore();

      // ชั้นที่ 3: ลำแสงเลเซอร์แกนกลางสีขาวบริสุทธิ์ (Hyper White Laser)
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 14;
      ctx.lineWidth = beamWidth * 0.38;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.restore();
    });

    // 4. Sóng lựcงานใจกลางลำแสง (High-Voltage Core Sphere)
    const coreR = 26 + beamPulse * 5;
    ctx.save();
    const coreGrad = ctx.createRadialGradient(this.x, this.y, 4, this.x, this.y, coreR * 1.9);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.3, '#00f0ff');
    coreGrad.addColorStop(0.7, 'rgba(236, 72, 153, 0.65)');
    coreGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(this.x, this.y, coreR * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(this.x, this.y, coreR * 0.65, 0, Math.PI * 2);
    ctx.fill();

    // หนามพลังงานหมุนวนรอบแกน
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.5;
    for (let s = 0; s < 6; s++) {
      const sa = -this.angle * 2.2 + s * (Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(this.x + Math.cos(sa) * (coreR * 0.7), this.y + Math.sin(sa) * (coreR * 0.7));
      ctx.lineTo(this.x + Math.cos(sa) * (coreR * 1.5), this.y + Math.sin(sa) * (coreR * 1.5));
      ctx.stroke();
    }
    ctx.restore();

    // 5. ป้ายประกาศสกิลอลังการระดับอาร์เคดย้อนยุค (Cinematic Arcade Banner)
    if (this.age < 130) {
      const ring = getRing();
      const bannerY = ring.cy - ring.ry - 32;
      const bannerAlpha = Math.min(1, (130 - this.age) / 20);

      ctx.save();
      ctx.globalAlpha = bannerAlpha;
      ctx.fillStyle = 'rgba(6, 9, 20, 0.9)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 12;
      const bW = 270;
      const bH = 36;
      ctx.fillRect(ring.cx - bW / 2, bannerY - bH / 2, bW, bH);
      ctx.strokeRect(ring.cx - bW / 2, bannerY - bH / 2, bW, bH);

      ctx.font = 'bold 11px "Chakra Petch", Arial, "Arena Emoji", "Segoe UI Emoji", sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🚀 ĐẠI PHÁO PLASMA! 🚀`, ring.cx, bannerY - 6);

      ctx.font = 'bold 9px Arial, "Arena Emoji", "Segoe UI Emoji", sans-serif';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`⚡ ${this.casterName} tung tuyệt chiêu quét sạch!`, ring.cx, bannerY + 8);
      ctx.restore();
    }

    ctx.restore();
  }
}

// ========================================================
// TITAN AWAKENING EFFECT (พิธีกรรมอัญเชิญมหาบอสยักษ์ไททัน)
// ========================================================
class TitanAwakeningEffect {
  constructor(bossId, bossName, avatar) {
    this.bossId = bossId;
    this.bossName = bossName || 'Vua khổng lồ Titan';
    this.avatar = avatar;
    this.alive = true;
    this.age = 0;
    this.duration = 180; // 3 วินาทีแห่งการจุติ
    this.lightningBolts = [];
    this.fissures = [];
    this.ring = getRing();
    this.x = this.ring.cx;
    this.y = this.ring.cy;

    // แผ่นดินไหวสะเทือนสังเวียน
    screenShake = 26;
    sfx.playTitanAwaken();

    // สร้างรอยแยกหินลาวาแตกกระจายบนเวทีประลอง
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const length = (this.ring.rx * 0.7) * (0.6 + Math.random() * 0.4);
      this.fissures.push({ angle, length, branch: Math.random() > 0.5 });
    }

    spawnFloatingText(this.x, this.y - this.ring.ry * 0.8, '👹 APOCALYPTIC BOSS TITAN!', '#ef4444');
  }

  update(allFighters) {
    this.age++;
    if (this.age > this.duration) {
      this.alive = false;
      return;
    }

    // ล็อคพิกัดตามตัวบอส
    const boss = allFighters.find(f => f.id === this.bossId && f.alive);
    if (boss) {
      this.x = boss.x;
      this.y = boss.y;
      boss.hasShield = true;
      boss.state = 'special';
    }

    // สั่นหน้าจอต่อเนื่องในช่วง 90 เฟรมแรก
    if (this.age < 90 && this.age % 4 === 0) {
      screenShake = Math.max(screenShake, 12);
    }

    // เสาสายฟ้ามหายักษ์ผ่าลงมาจากฟากฟ้า
    if (this.age % 14 === 0 && this.age < 140) {
      const offsetX = (Math.random() - 0.5) * 60;
      const targetX = this.x + offsetX;
      const targetY = this.y + (Math.random() - 0.5) * 20;

      const pts = [{ x: targetX, y: 0 }];
      const segs = 8;
      const stepY = targetY / segs;
      for (let s = 1; s < segs; s++) {
        pts.push({
          x: targetX + (Math.random() - 0.5) * 38,
          y: s * stepY
        });
      }
      pts.push({ x: targetX, y: targetY });

      this.lightningBolts.push({
        pts,
        life: 0.35,
        color: Math.random() > 0.4 ? '#ef4444' : '#fbbf24'
      });

      // ประกายไฟระเบิดรอบจุดผ่า
      spawnPixelHitSparks(targetX, targetY, true);
    }

    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      this.lightningBolts[i].life -= 0.05;
      if (this.lightningBolts[i].life <= 0) this.lightningBolts.splice(i, 1);
    }

    // ประกายเพลิงนรกพวยพุ่งขึ้นสู่อากาศ
    if (Math.random() > 0.2) {
      hitParticles.push({
        x: this.x + (Math.random() - 0.5) * 80,
        y: this.y + (Math.random() - 0.5) * 30,
        vx: (Math.random() - 0.5) * 4,
        vy: -Math.random() * 5 - 2,
        size: Math.floor(Math.random() * 4 + 2),
        life: 0.7,
        color: Math.random() > 0.5 ? '#ef4444' : '#f59e0b'
      });
    }
  }

  draw(ctx) {
    if (!this.alive) return;
    const ring = getRing();

    ctx.save();

    // 1. วงแหวนเวทย์อักขระรูนโบราณบนพื้นเวที (Runic Summoning Seal on Stage Floor)
    const sealAlpha = Math.min(1, Math.sin((this.age / this.duration) * Math.PI));
    const rot = this.age * 0.03;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.globalAlpha = sealAlpha * 0.85;

    // รอยแยกเพลิงนรกใต้พิภพ (Magma Fissures)
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 15;
    this.fissures.forEach(f => {
      const ex = Math.cos(f.angle) * f.length;
      const ey = Math.sin(f.angle) * (f.length * 0.45);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ex * 0.4 + (Math.sin(f.angle * 3) * 6), ey * 0.4);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    });

    // วงแหวนรูนชั้นนอก
    ctx.strokeStyle = '#ef4444';
    ctx.shadowColor = '#dc2626';
    ctx.shadowBlur = 20;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, ring.rx * 0.82, ring.ry * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();

    // วงแหวนรูนประจุทองชั้นใน
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, ring.rx * 0.6, ring.ry * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();

    // ดาวแปดแฉก/เรขาคณิตมนตราไซเบอร์
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = rot + (k * Math.PI / 4);
      const px = Math.cos(a) * (ring.rx * 0.72);
      const py = Math.sin(a) * (ring.ry * 0.72);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // สัญลักษณ์อักขระรูน 8 ตำแหน่งรอบวง
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k < 8; k++) {
      const a = -rot + (k * Math.PI / 4);
      const rxPos = Math.cos(a) * (ring.rx * 0.72);
      const ryPos = Math.sin(a) * (ring.ry * 0.72);
      ctx.fillText('⚡', rxPos, ryPos);
    }

    ctx.restore();

    // 2. เสาสายฟ้ามหาประลัยผ่าลงมา
    this.lightningBolts.forEach(bolt => {
      ctx.save();
      ctx.strokeStyle = bolt.color;
      ctx.shadowColor = bolt.color;
      ctx.shadowBlur = 22;
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = Math.max(0, bolt.life * 3);
      ctx.beginPath();
      bolt.pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    });

    // 3. ป้ายเตือนมหาภัยพิบัติระดับโลก (Apocalyptic Calamity Siren Banner)
    if (this.age < 140) {
      const bannerY = ring.cy - ring.ry - 38;
      const bAlpha = Math.min(1, (140 - this.age) / 20);

      ctx.save();
      ctx.globalAlpha = bAlpha;
      const bW = 310;
      const bH = 46;

      // Dark Crimson Box with Gold Hazard Border
      ctx.fillStyle = 'rgba(15, 6, 12, 0.94)';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 18;
      ctx.fillRect(ring.cx - bW / 2, bannerY - bH / 2, bW, bH);
      ctx.strokeRect(ring.cx - bW / 2, bannerY - bH / 2, bW, bH);

      // Hazard Lines on sides
      ctx.fillStyle = '#fbbf24';
      for (let h = -bW / 2 + 6; h < -bW / 2 + 28; h += 7) {
        ctx.fillRect(ring.cx + h, bannerY - bH / 2 + 4, 3, bH - 8);
      }
      for (let h = bW / 2 - 28; h < bW / 2 - 6; h += 7) {
        ctx.fillRect(ring.cx + h, bannerY - bH / 2 + 4, 3, bH - 8);
      }

      ctx.font = 'bold 11px "Chakra Petch", Arial, "Arena Emoji", "Segoe UI Emoji", sans-serif';
      ctx.fillStyle = '#ef4444';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚠️ CẢNH BÁO: TITAN XUẤT HIỆN! ⚠️', ring.cx, bannerY - 8);

      ctx.font = 'bold 9px Arial, "Arena Emoji", "Segoe UI Emoji", sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`👹 ${this.bossName} đã thức tỉnh sức mạnh khổng lồ!`, ring.cx, bannerY + 10);
      ctx.restore();
    }

    ctx.restore();
  }
}

// ========================================================
// TITAN BLACK HOLE EFFECT (มหาหลุมดำแรงโน้มถ่วงXóaสังเวียน)
// ========================================================
class TitanBlackHoleEffect {
  constructor(bossId, bossName) {
    this.bossId = bossId;
    this.bossName = bossName || 'BOSS TITAN';
    this.alive = true;
    this.age = 0;
    this.duration = 240; // 4.0 วินาทีแห่งการดูดกลืนและระเบิด
    this.ring = getRing();
    this.x = this.ring.cx;
    this.y = this.ring.cy;
    this.swirlAngle = 0;
    this.particles = [];
    this.hitCooldowns = {};
    this.shockwaves = [];

    screenShake = 18;
    sfx.playBlackHole();

    spawnFloatingText(this.x, this.y - this.ring.ry * 0.7, '🌌 HỐ ĐEN VŨ TRỤ!', '#a855f7');
  }

  update(allFighters) {
    this.age++;
    if (this.age > this.duration) {
      this.detonate(allFighters);
      this.alive = false;
      return;
    }

    // หมุนวนอานุภาพหลุมดำ
    this.swirlAngle += 0.08;

    // สั่นหน้าจอเป็นจังหวะแรงโน้มถ่วงบิดเบือนมิติ
    if (this.age % 18 === 0) {
      screenShake = Math.max(screenShake, 8);
    }

    // สร้างละอองสสารดวงดาวถูกดูดเข้าสู่หลุมดำ (Infalling Matter Particles)
    for (let k = 0; k < 4; k++) {
      const spawnAngle = Math.random() * Math.PI * 2;
      const spawnDist = this.ring.rx * (0.6 + Math.random() * 0.7);
      this.particles.push({
        x: this.x + Math.cos(spawnAngle) * spawnDist,
        y: this.y + Math.sin(spawnAngle) * (spawnDist * (this.ring.ry / this.ring.rx)),
        angle: spawnAngle,
        dist: spawnDist,
        speed: 3 + Math.random() * 4,
        size: Math.floor(Math.random() * 3 + 2),
        color: ['#ff0055', '#a855f7', '#fbbf24', '#ffffff'][Math.floor(Math.random() * 4)]
      });
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.dist -= p.speed;
      p.angle += 0.09;
      p.x = this.x + Math.cos(p.angle) * p.dist;
      p.y = this.y + Math.sin(p.angle) * (p.dist * (this.ring.ry / this.ring.rx));

      if (p.dist <= 8) {
        this.particles.splice(i, 1);
      }
    }

    // วงคลื่นแรงโน้มถ่วงขยายตัวเป็นระลอก
    if (this.age % 28 === 0) {
      this.shockwaves.push({
        r: 10,
        maxR: this.ring.rx * 1.25,
        alpha: 0.9,
        color: this.age % 56 === 0 ? '#ff0055' : '#a855f7'
      });
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.r += 6;
      sw.alpha -= 0.02;
      if (sw.alpha <= 0) this.shockwaves.splice(i, 1);
    }

    // 🌟 ระบบสกิลโคตรโกง: พลังดึงดูดแรงโน้มถ่วงลากศัตรูทั้งจอเข้าสู่ใจกลางหลุมดำ!
    const boss = allFighters.find(f => f.id === this.bossId && f.alive);

    allFighters.forEach(other => {
      if (other.id === this.bossId || !other.alive) return;

      const dx = this.x - other.x;
      const dy = this.y - other.y;
      const d = Math.hypot(dx, dy);

      if (d > 12) {
        // แรงดึงดูดมหาศาล ยิ่งใกล้ ยิ่งดูดแรง ไม่มีทางหนีพ้น!
        const pull = Math.min(10, 110 / Math.max(18, d)) + 2.4;
        const angle = Math.atan2(dy, dx);
        other.vx += Math.cos(angle) * pull;
        other.vy += Math.sin(angle) * pull;
      }

      // ดาเมจฉีกกระชากขอบขอบฟ้าเหตุการณ์ (Event Horizon Grinding Shred)
      if (d < 115) {
        const lastHit = this.hitCooldowns[other.id] || 0;
        if (this.age - lastHit >= 14) {
          this.hitCooldowns[other.id] = this.age;
          const shredDmg = 12;
          other.hp -= shredDmg;
          other.lastAttackerId = this.bossId;
          other.state = 'hurt';
          other.animTicks = 0;

          spawnPixelHitSparks(other.x, other.y);
          spawnPixelDamage(other.x, other.y, shredDmg);

          // ดูดเลือดฟื้นฟูให้บอส (Vampiric Singularity Drain)
          if (boss && boss.hp < boss.maxHp) {
            boss.hp = Math.min(boss.maxHp, boss.hp + 6);
            spawnPixelDamage(boss.x, boss.y - 20, '+6 HP');
          }
        }
      }
    });
  }

  // ระเบิดซูเปอร์โนวาทำลายXóaครั้งสุดท้ายเมื่อหลุมดำยุบตัว (Cataclysmic Supernova Detonation)
  detonate(allFighters) {
    screenShake = 28;
    sfx.playPunch();

    spawnFloatingText(this.x, this.y - 20, '💥 SUPERNOVA COLLAPSE!', '#ff0055');

    // ระเบิดซัดกระจายศัตรูทุกคนในสังเวียน พร้อมดาเมจกวาดXóa 75 HP!
    allFighters.forEach(other => {
      if (other.id === this.bossId || !other.alive) return;

      const dx = other.x - this.x;
      const dy = other.y - this.y;
      const angle = Math.atan2(dy, dx);
      const knockForce = 28;

      const blastDmg = 75;
      other.hp -= blastDmg;
      other.lastAttackerId = this.bossId;
      other.vx = Math.cos(angle) * knockForce;
      other.vy = Math.sin(angle) * knockForce;
      other.state = 'hurt';
      other.animTicks = 0;

      spawnPixelHitSparks(other.x, other.y, true);
      spawnPixelDamage(other.x, other.y, blastDmg);
    });

    // ละอองระเบิดเปลวเพลิงกระจายทั่วจอ
    for (let k = 0; k < 35; k++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Math.random() * 12 + 4;
      hitParticles.push({
        x: this.x,
        y: this.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: Math.floor(Math.random() * 4 + 2),
        life: 0.9,
        color: ['#ff0055', '#fbbf24', '#ffffff', '#a855f7'][Math.floor(Math.random() * 4)]
      });
    }
  }

  draw(ctx) {
    if (!this.alive) return;

    ctx.save();

    // 1. ระลอกคลื่นความโน้มถ่วงบิดเบี้ยว (Gravitational Ripples)
    this.shockwaves.forEach(sw => {
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, sw.r, sw.r * (this.ring.ry / this.ring.rx), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // 2. สสารดวงดาวหมุนวนพุ่งเข้าสู่หลุมดำ (Infalling Star Dust)
    this.particles.forEach(p => {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.restore();
    });

    // 3. จานพอกพูนมวลเรืองแสงวนรอบหลุมดำ (Accretion Disk Vortex)
    const diskR = 48 + Math.sin(this.age * 0.2) * 5;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.swirlAngle);

    // วงแหวนพลังงานแสงสีเพลิง-ม่วงมาเจนต้า
    const diskGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, diskR * 1.5);
    diskGrad.addColorStop(0, '#ffffff');
    diskGrad.addColorStop(0.2, '#ff0055');
    diskGrad.addColorStop(0.6, 'rgba(168, 85, 247, 0.7)');
    diskGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = diskGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, diskR * 1.5, diskR * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();

    // หนวดรังสีพลาสม่าหมุนวน 4 แฉก
    ctx.strokeStyle = '#fbbf24';
    ctx.shadowColor = '#ff0055';
    ctx.shadowBlur = 15;
    ctx.lineWidth = 3;
    for (let s = 0; s < 4; s++) {
      const armAng = s * (Math.PI / 2);
      ctx.beginPath();
      ctx.arc(0, 0, diskR * 0.9, armAng, armAng + Math.PI * 0.4);
      ctx.stroke();
    }
    ctx.restore();

    // 4. ขอบฟ้าเหตุการณ์แกนกลางมืดสนิท (Pitch Black Singularity Core)
    const coreR = 24 + Math.sin(this.age * 0.25) * 3;
    ctx.save();
    // วงแหวนโฟตอนเรืองแสงสีขาวรอบขอบฟ้าเหตุการณ์
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 20;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y, coreR * 1.15, coreR * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();

    // แกนมืดมิดสมบูรณ์แบบ
    ctx.fillStyle = '#050208';
    ctx.shadowColor = '#ff0055';
    ctx.shadowBlur = 25;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y, coreR, coreR * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. ป้ายแจ้งเตือนหลุมดำกำลังดูดกลืนทั้งสังเวียน
    if (this.age < 110) {
      const bannerY = this.ring.cy - this.ring.ry - 32;
      const bAlpha = Math.min(1, (110 - this.age) / 18);
      ctx.save();
      ctx.globalAlpha = bAlpha;
      ctx.fillStyle = 'rgba(10, 4, 18, 0.92)';
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 12;
      const bW = 280;
      const bH = 34;
      ctx.fillRect(this.ring.cx - bW / 2, bannerY - bH / 2, bW, bH);
      ctx.strokeRect(this.ring.cx - bW / 2, bannerY - bH / 2, bW, bH);

      ctx.font = 'bold 11px "Chakra Petch", Arial, "Arena Emoji", "Segoe UI Emoji", sans-serif';
      ctx.fillStyle = '#d8b4fe';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🌌 HỐ ĐEN VŨ TRỤ 🌌', this.ring.cx, bannerY - 6);

      ctx.font = 'bold 9px Arial, "Arena Emoji", "Segoe UI Emoji", sans-serif';
      ctx.fillStyle = '#f43f5e';
      ctx.fillText(`⚡ Hố đen đang nuốt chửng đấu trường!`, this.ring.cx, bannerY + 8);
      ctx.restore();
    }

    ctx.restore();
  }
}

// ========================================================
// KATANA SLASH EFFECT (วิถีดาบคลื่นพลังฟันวงจันทร์ 5-29 💎)
// ========================================================
class KatanaSlashEffect {
  constructor(x, y, facingLeft, angle) {
    this.x = x;
    this.y = y;
    this.facingLeft = facingLeft;
    this.angle = angle || 0;
    this.alive = true;
    this.age = 0;
    this.duration = 14; // ~0.23 วินาที เฉียบคมฉับไว
    this.radius = 44;

    // ประกายดาบเฉียบคมแตกกระจาย
    for (let i = 0; i < 7; i++) {
      const spd = Math.random() * 5 + 3;
      const spdAng = (this.facingLeft ? Math.PI : 0) + (Math.random() - 0.5) * 1.4;
      hitParticles.push({
        x: this.x + (this.facingLeft ? -15 : 15),
        y: this.y - 12 + (Math.random() - 0.5) * 12,
        vx: Math.cos(spdAng) * spd,
        vy: Math.sin(spdAng) * spd,
        size: Math.floor(Math.random() * 3 + 1),
        life: 0.35,
        color: Math.random() > 0.3 ? '#00f0ff' : '#ffffff'
      });
    }
  }

  update() {
    this.age++;
    if (this.age >= this.duration) {
      this.alive = false;
    }
  }

  draw(ctx) {
    if (!this.alive) return;
    const progress = this.age / this.duration;
    const alpha = Math.max(0, 1 - progress);

    ctx.save();
    ctx.translate(this.x, this.y - 10);
    if (this.facingLeft) {
      ctx.scale(-1, 1);
    }

    const startAng = -Math.PI * 0.46;
    const endAng = Math.PI * 0.46;
    const currentEnd = startAng + (endAng - startAng) * Math.min(1, progress * 1.6);

    // 1. ออร่าแสงสีฟ้าไซแอนเรืองแสงรอบรอยฟัน
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.9)';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 7 * (1 - progress * 0.6);
    ctx.lineCap = 'round';
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, startAng, currentEnd);
    ctx.stroke();
    ctx.restore();

    // 2. คมดาบเลเซอร์สีขาวบริสุทธิ์ (Pure White Laser Edge)
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.8 * (1 - progress * 0.5);
    ctx.lineCap = 'round';
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, startAng + 0.08, currentEnd);
    ctx.stroke();
    ctx.restore();

    // 3. ประกายแสงดาวNgắtประกายที่ปลายคมดาบ
    if (progress < 0.65) {
      const tipX = Math.cos(currentEnd) * this.radius;
      const tipY = Math.sin(currentEnd) * this.radius;
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 12;
      ctx.fillRect(tipX - 2, tipY - 6, 4, 12);
      ctx.fillRect(tipX - 6, tipY - 2, 12, 4);
      ctx.restore();
    }

    ctx.restore();
  }
}

// ========================================================
// SHOCKWAVE BLAST EFFECT (คลื่นระเบิดพลังรอบทิศทาง 100-299 💎)
// ========================================================
class ShockwaveBlastEffect {
  constructor(x, y, casterId, casterName) {
    this.x = x;
    this.y = y;
    this.casterId = casterId;
    this.casterName = casterName || 'FIGHTER';
    this.alive = true;
    this.age = 0;
    this.duration = 45; // ~0.75 วินาที
    this.maxR = 175; // ขยายครอบคลุมรัศมีรอบตัว
    this.spikes = [];

    const ring = getRing();
    this.ryRatio = ring.ry / ring.rx;

    // สั่นสะเทือนหน้าจอ
    screenShake = 14;
    sfx.playShockwaveBlast();

    // ประกายสายฟ้า/หนามคลื่น 12 แฉก
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      this.spikes.push({
        angle: ang,
        length: this.maxR * (0.8 + Math.random() * 0.35)
      });
    }

    // ระเบิดสะเก็ดไฟกระจาย 24 ทิศทาง
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Math.random() * 7 + 3;
      hitParticles.push({
        x: this.x,
        y: this.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * (spd * this.ryRatio),
        size: Math.floor(Math.random() * 3 + 2),
        life: 0.65,
        color: ['#f97316', '#fbbf24', '#ef4444', '#ffffff'][Math.floor(Math.random() * 4)]
      });
    }

    spawnFloatingText(this.x, this.y - 30, '💥 KINETIC SHOCKWAVE!', '#f97316');
  }

  update() {
    this.age++;
    if (this.age > this.duration) {
      this.alive = false;
    }
  }

  draw(ctx) {
    if (!this.alive) return;
    const progress = this.age / this.duration;
    const currentR = this.maxR * Math.sin(progress * (Math.PI / 2));
    const alpha = Math.max(0, 1 - progress);

    ctx.save();

    // 1. ระลอกคลื่นพื้นดินเวที (Kinetic Ground Shockwave Ripples)
    // วงที่ 1: เปลวเพลิงสีส้มแดงสด
    ctx.save();
    ctx.strokeStyle = '#f97316';
    ctx.shadowColor = '#ea580c';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 4 * (1 - progress * 0.7);
    ctx.globalAlpha = alpha * 0.95;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y, currentR, currentR * this.ryRatio, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // วงที่ 2: วงพลังงานประกายสีทอง/แอมเบอร์ชั้นใน
    const innerR = currentR * 0.72;
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = alpha * 0.85;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y, innerR, innerR * this.ryRatio, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // วงที่ 3: แสงวาบสีขาวใจกลางคลื่นระเบิด (Core Flash)
    if (progress < 0.35) {
      const flashAlpha = (0.35 - progress) / 0.35;
      ctx.save();
      const flashGrad = ctx.createRadialGradient(this.x, this.y, 4, this.x, this.y, 45);
      flashGrad.addColorStop(0, '#ffffff');
      flashGrad.addColorStop(0.4, 'rgba(251, 191, 36, 0.8)');
      flashGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = flashGrad;
      ctx.globalAlpha = flashAlpha;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, 45, 45 * this.ryRatio, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. หนามพลังงานแสงพุ่งทะลวงรอบทิศทาง (Radial Force Spikes)
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2;
    ctx.globalAlpha = alpha * 0.75;
    this.spikes.forEach(s => {
      const rStart = currentR * 0.65;
      const rEnd = currentR * 0.98;
      ctx.beginPath();
      ctx.moveTo(
        this.x + Math.cos(s.angle) * rStart,
        this.y + Math.sin(s.angle) * (rStart * this.ryRatio)
      );
      ctx.lineTo(
        this.x + Math.cos(s.angle) * rEnd,
        this.y + Math.sin(s.angle) * (rEnd * this.ryRatio)
      );
      ctx.stroke();
    });
    ctx.restore();

    ctx.restore();
  }
}

// ========================================================
// CLIENT FIGHTER (FIGHTER: BLAZE ANIMATION ENGINE)
// ========================================================
let clientFighters = [];

class ClientFighter {
  constructor(data) {
    const ring = getRing();
    const spawnAngle = Math.random() * Math.PI * 2;
    const dist = Math.random() * (ring.rx * 0.65);

    this.id = data.id;
    this.nickname = data.nickname;
    this.avatar = data.avatar;
    this.color = data.color || '#f43f5e';
    this.palette = data.palette !== undefined ? data.palette % 6 : 0;
    this.hp = data.hp || 100;
    this.maxHp = data.maxHp || 100;
    this.alive = true;
    this.weapon = data.weapon || 'none';
    this.hasShield = data.hasShield || false;
    this.speedBoost = data.speedBoost || 1;
    this.kills = 0;
    this.isBoss = false;
    this.blackHoleTimer = 0;
    this.titanAuraTick = 0;
    this.lastAttackerId = null;

    this.x = ring.cx + Math.cos(spawnAngle) * dist;
    this.y = ring.cy + Math.sin(spawnAngle) * (dist * (ring.ry / ring.rx));
    this.vx = (Math.random() - 0.5) * 1;
    this.vy = (Math.random() - 0.5) * 1;

    // Sprite State: 'idle', 'run', 'attack', 'special', 'block', 'hurt'
    this.state = 'idle';
    this.frameIndex = 0;
    this.animTicks = 0;
    this.facingLeft = false;
    this.attackCooldown = Math.floor(Math.random() * 20);
    this.attackType = 0;
  }

  update(dt, allFighters) {
    if (!this.alive) return;

    const ring = getRing();

    // Friction & Velocity
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.86;
    this.vy *= 0.86;

    if (this.isBoss) {
      // Super Armor: ต้านทานแรงกระเด็น และไม่มีวันชะงัก (Unstoppable Titan)
      this.vx *= 0.5;
      this.vy *= 0.5;
      if (this.state === 'hurt') {
        this.state = 'idle';
      }
    }

    if (Math.abs(this.vx) > 0.2) {
      this.facingLeft = this.vx < 0;
    }

    // ==========================================
    // TITAN BOSS OVERPOWERED PASSIVES & SKILLS
    // ==========================================
    if (this.isBoss && this.alive) {
      // 1. Aura of Obliteration (ออร่าเพลิงนรกเผาผลาญ + ดูดเลือดฟื้นฟูต่อเนื่อง)
      this.titanAuraTick = (this.titanAuraTick || 0) + 1;
      if (this.titanAuraTick >= 22) {
        this.titanAuraTick = 0;
        allFighters.forEach(other => {
          if (other.id !== this.id && other.alive) {
            const d = Math.hypot(other.x - this.x, other.y - this.y);
            if (d < 130) {
              const burnDmg = 14;
              other.hp -= burnDmg;
              other.lastAttackerId = this.id;
              other.speedBoost = 0.5; // สโลว์ศัตรู
              spawnPixelDamage(other.x, other.y, burnDmg);
              spawnPixelHitSparks(other.x, other.y);

              // บอสดูดเลือดฟื้นฟูตนเอง (Life Steal)
              if (this.hp < this.maxHp) {
                this.hp = Math.min(this.maxHp, this.hp + 10);
                spawnPixelDamage(this.x, this.y - 30, '+10 HP');
              }
            }
          }
        });
      }

      // 2. Periodic Black Hole Summoning (เรียกหลุมดำมหาประลัยเป็นระยะในการต่อสู้)
      this.blackHoleTimer = (this.blackHoleTimer || 0) + 1;
      if (this.blackHoleTimer >= 360) {
        this.blackHoleTimer = 0;
        const hasAliveEnemies = allFighters.some(f => f.id !== this.id && f.alive);
        if (hasAliveEnemies && activeBlackHoles.length === 0) {
          activeBlackHoles.push(new TitanBlackHoleEffect(this.id, this.nickname));
          spawnFloatingText(this.x, this.y - 45, '🌌 HỐ ĐEN VŨ TRỤ!', '#a855f7');
        }
      }
    }

    // Laser Barrier Boundary Physics (Strictly NO falling off the stage)
    // Fighters bounce off the holographic boundary wall with sparks and remain inside the arena.
    const dx = (this.x - ring.cx) / ring.rx;
    const dy = (this.y - ring.cy) / ring.ry;
    const distRatio = Math.sqrt(dx * dx + dy * dy);

    if (distRatio >= 0.98) {
      const angle = Math.atan2(dy, dx);
      // Clamp inside the arena boundary
      const clampRatio = 0.96;
      this.x = ring.cx + Math.cos(angle) * (ring.rx * clampRatio);
      this.y = ring.cy + Math.sin(angle) * (ring.ry * clampRatio);

      // Normal vector of the boundary ellipse
      const normX = Math.cos(angle);
      const normY = Math.sin(angle);
      const dot = this.vx * normX + this.vy * normY;

      // Elastic rebound off the laser forcefield
      if (dot > 0) {
        this.vx -= 1.6 * dot * normX;
        this.vy -= 1.6 * dot * normY;
      } else {
        this.vx += -normX * 1.5;
        this.vy += -normY * 1.5;
      }

      // Barrier sparks impact effect
      spawnPixelHitSparks(this.x, this.y, true);
    }

    // Knockout Check: Fighters ONLY die when HP drops to 0 or below (Strictly NO ring-out deaths)
    if (this.hp <= 0) {
      this.alive = false;
      spawnPixelGhost(this.x, this.y, this.palette);
      if (combatAuthority && !this.reportedKo) {
        this.reportedKo = true;
        socket.emit('fighter_knocked_out', {victimId: this.id, attackerId: this.lastAttackerId, matchId});
      }
      return;
    }

    // AI Target Closest Enemy
    let closest = null;
    let closestDistSq = Infinity;
    for (const other of allFighters) {
      if (other === this || !other.alive) continue;
      const dx = other.x - this.x, dy = other.y - this.y;
      const distanceSq = dx * dx + dy * dy;
      if (distanceSq < closestDistSq) {
        closestDistSq = distanceSq;
        closest = other;
      }
    }

    const isAttacking = (this.state === 'attack' || this.state === 'special');

    if (closest && !isAttacking && this.state !== 'hurt') {
      const angle = Math.atan2(closest.y - this.y, closest.x - this.x);
      this.facingLeft = (closest.x < this.x);

      const moveSpeed = (0.8 + Math.random() * 0.4) * (this.speedBoost || 1);
      this.vx += Math.cos(angle) * moveSpeed;
      this.vy += Math.sin(angle) * (moveSpeed * (ring.ry / ring.rx));

      if (Math.hypot(this.vx, this.vy) > 0.4) {
        this.state = 'run';
      } else {
        this.state = 'idle';
      }

      // Attack when close
      const attackRange = 36;
      if (closestDistSq < attackRange * attackRange && this.attackCooldown <= 0) {
        this.attackCooldown = 24 + Math.floor(Math.random() * 15);
        this.state = 'attack';
        this.frameIndex = 0;
        this.animTicks = 0;
        this.attackType = Math.floor(Math.random() * 4);

        const damage = this.isBoss ? 65 : (this.weapon === 'sword' ? 28 : 18);
        closest.hp -= damage;
        closest.lastAttackerId = this.id;
        closest.state = 'hurt';
        closest.animTicks = 0;

        spawnPixelHitSparks(closest.x, closest.y, this.isBoss);
        spawnPixelDamage(closest.x, closest.y, damage);
        sfx.playPunch();

        if (this.weapon === 'sword') {
          activeSlashes.push(new KatanaSlashEffect(closest.x, closest.y, this.facingLeft, angle));
        }

        const knockForce = this.isBoss ? 22 : (this.weapon === 'sword' ? 10 : 7);
        closest.vx += Math.cos(angle) * knockForce;
        closest.vy += Math.sin(angle) * knockForce;

        // บอสปล่อยคลื่นกระแทกแผ่นดินไหวซัดศัตรูรอบตัวแตกกระเจิง (Titan Quake Slam)
        if (this.isBoss) {
          screenShake = Math.max(screenShake, 16);
          allFighters.forEach(other => {
            if (other.id !== this.id && other.id !== closest.id && other.alive) {
              const d = Math.hypot(other.x - this.x, other.y - this.y);
              if (d < 110) {
                const splashDmg = 35;
                other.hp -= splashDmg;
                other.lastAttackerId = this.id;
                other.state = 'hurt';
                other.animTicks = 0;
                const splashAng = Math.atan2(other.y - this.y, other.x - this.x);
                other.vx += Math.cos(splashAng) * 16;
                other.vy += Math.sin(splashAng) * 16;
                spawnPixelHitSparks(other.x, other.y);
                spawnPixelDamage(other.x, other.y, splashDmg);
              }
            }
          });
        }

        if (closest.hp <= 0 && closest.alive) {
          this.kills += 1;
        }
      }
    }

    if (this.attackCooldown > 0) this.attackCooldown--;

    this.updateAnimation();
  }

  updateAnimation() {
    this.animTicks++;

    if (this.state === 'idle') {
      if (this.animTicks >= 7) {
        this.animTicks = 0;
        this.frameIndex = (this.frameIndex + 1) % 5;
      }
    } 
    else if (this.state === 'run') {
      if (this.animTicks >= 5) {
        this.animTicks = 0;
        this.frameIndex = (this.frameIndex + 1) % 4;

        if (this.isBoss) {
          screenShake = Math.max(screenShake, 3.5);
          hitParticles.push({
            x: this.x + (this.facingLeft ? 12 : -12),
            y: this.y + 14,
            vx: (this.facingLeft ? 2 : -2) * (Math.random() * 2 + 1),
            vy: -Math.random() * 1.5,
            size: 3,
            life: 0.5,
            color: '#ef4444'
          });
        } else if (Math.random() > 0.4) {
          hitParticles.push({
            x: this.x + (this.facingLeft ? 8 : -8),
            y: this.y + 12,
            vx: (this.facingLeft ? 1 : -1) * (Math.random() * 1.5 + 0.5),
            vy: -Math.random() * 0.8,
            size: 2,
            life: 0.4,
            color: '#94a3b8'
          });
        }
      }
    } 
    else if (this.state === 'attack') {
      if (this.animTicks >= 4) {
        this.animTicks = 0;
        this.frameIndex++;

        if (this.frameIndex >= 6) {
          this.state = 'idle';
          this.frameIndex = 0;
        }
      }
    } 
    else if (this.state === 'special') {
      if (this.animTicks >= 6) {
        this.animTicks = 0;
        this.frameIndex++;

        if (this.frameIndex === 2) {
          const dir = this.facingLeft ? -1 : 1;
          activeProjectiles.push(new SpecialProjectile(
            this.x + dir * 25, this.y - 12, dir * 9, 0, this.id, this.palette
          ));
          sfx.playSpecial();
        }

        if (this.frameIndex >= 4) {
          this.state = 'idle';
          this.frameIndex = 0;
        }
      }
    } 
    else if (this.state === 'block') {
      if (this.animTicks >= 6) {
        this.animTicks = 0;
        this.frameIndex = (this.frameIndex + 1) % 3;
      }
    } 
    else if (this.state === 'hurt') {
      if (this.animTicks >= 14) {
        this.animTicks = 0;
        this.state = 'idle';
        this.frameIndex = 0;
      }
    }
  }

  draw(ctx) {
    if (!this.alive) return;

    ctx.save();
    ctx.translate(this.x, this.y);

    const scale = this.isBoss ? 2.1 : 0.72;
    ctx.scale(scale, scale);

    const isCastingUlt = activeUltimates.some(u => u.casterId === this.id && u.alive);
    if (isCastingUlt) {
      ctx.translate(0, -14 + Math.sin(Date.now() * 0.01) * 4);
    }

    // Realistic Drop Shadow on Wet Rooftop Floor
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(-18, 12, 36, 6);
    ctx.fillRect(-12, 10, 24, 10);

    // Orientation Flip
    if (this.facingLeft) {
      ctx.scale(-1, 1);
    }

    // Active Sprite Frame
    const palSprites = SPRITE_CACHE[this.palette] || SPRITE_CACHE[0];
    let spriteImg = null;

    if (this.state === 'idle') {
      spriteImg = palSprites.idle[this.frameIndex % 5];
    } else if (this.state === 'run') {
      spriteImg = palSprites.run[this.frameIndex % 4];
    } else if (this.state === 'attack') {
      spriteImg = palSprites.attack[this.frameIndex % 6];
    } else if (this.state === 'special') {
      spriteImg = palSprites.special[this.frameIndex % 4];
    } else if (this.state === 'block' || this.hasShield) {
      spriteImg = palSprites.block[this.frameIndex % 3];
    } else if (this.state === 'hurt') {
      spriteImg = palSprites.hurt[0];
    }

    if (spriteImg && spriteImg.complete) {
      const sw = spriteImg.naturalWidth || 70;
      const sh = spriteImg.naturalHeight || 95;
      ctx.drawImage(spriteImg, -sw / 2, 16 - sh);
    } else {
      ctx.fillStyle = this.color;
      ctx.fillRect(-12, -40, 24, 52);
    }

    // ⚔️ Draw High-Tech Cyber Katana (ถือดาบคาตานะแสงเลเซอร์ 5-29 💎)
    if (this.weapon === 'sword') {
      ctx.save();
      let swordAngle = -0.45;
      let swordX = 14;
      let swordY = -12;

      if (this.state === 'attack') {
        const swingProgress = this.frameIndex / 5;
        swordAngle = -0.9 + swingProgress * 1.8;
        swordX = 16 + Math.cos(swordAngle) * 10;
        swordY = -14 + Math.sin(swordAngle) * 10;
      } else if (this.state === 'run') {
        swordAngle = -0.3 + Math.sin(Date.now() * 0.015) * 0.25;
      }

      ctx.translate(swordX, swordY);
      ctx.rotate(swordAngle);

      // ด้ามดาบ (Tsuka) สีดำ-ทอง
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-2, 0, 4, 11);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-3, 10, 6, 3); // Pommel

      // กระบังดาบ (Tsuba) สีทองเรืองแสง
      ctx.fillStyle = '#fbbf24';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 6;
      ctx.fillRect(-6, -2, 12, 3);

      // ใบดาบเลเซอร์ไซเบอร์ (Cyber Laser Katana Blade)
      const bladeLength = 34;
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.75)';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(2, -bladeLength);
      ctx.stroke();

      // คมดาบแกนกลางสีขาวบริสุทธิ์
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(2, -bladeLength);
      ctx.stroke();

      // ประกายไฟที่ปลายดาบ
      if (Math.random() > 0.6) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(1, -bladeLength - 2, 2, 2);
      }

      ctx.restore();
    }

    if (this.facingLeft) {
      ctx.scale(-1, 1);
    }

    // 🛡️ Draw Hexagonal Cyber Forcefield Dome (เกราะสะท้อนพลังงานไซเบอร์ 30-99 💎)
    if (this.hasShield && !isCastingUlt) {
      ctx.save();
      const shieldTime = Date.now() * 0.003;
      const pulse = Math.sin(shieldTime * 2) * 2;
      const shieldRx = 26 + pulse;
      const shieldRy = 34 + pulse;
      const shieldCenterY = -18;

      // 1. โดมพลังงานโปร่งแสงสีฟ้าไซแอน/เทอร์ควอยซ์
      const shieldGrad = ctx.createRadialGradient(0, shieldCenterY, 6, 0, shieldCenterY, shieldRy);
      shieldGrad.addColorStop(0, 'rgba(6, 182, 212, 0.08)');
      shieldGrad.addColorStop(0.7, 'rgba(6, 182, 212, 0.22)');
      shieldGrad.addColorStop(1, 'rgba(56, 189, 248, 0.45)');
      ctx.fillStyle = shieldGrad;
      ctx.beginPath();
      ctx.ellipse(0, shieldCenterY, shieldRx, shieldRy, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. ขอบเส้นแรงโน้มถ่วงนีออนเรืองแสง
      ctx.strokeStyle = '#06b6d4';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, shieldCenterY, shieldRx, shieldRy, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 3. วงแหวนรหัสเมทริกซ์หมุนวนรอบโดม (Rotating Matrix Grid)
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -shieldTime * 12;
      ctx.beginPath();
      ctx.ellipse(0, shieldCenterY, shieldRx * 1.12, shieldRy * 1.08, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 4. ลายเส้นรวงผึ้งเฮกซากอน 6 ทิศทางบนโดม (Hexagonal Cyber Grid Nodes)
      for (let h = 0; h < 6; h++) {
        const hexAng = (h / 6) * Math.PI * 2 + (shieldTime * 0.5);
        const hx = Math.cos(hexAng) * (shieldRx * 0.85);
        const hy = shieldCenterY + Math.sin(hexAng) * (shieldRy * 0.85);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 8;
        ctx.fillRect(hx - 2, hy - 2, 4, 4);
      }

      // 5. โดรนคริสตัลป้องกันโคจรรอบตัว 2 จุด (Orbiting Defense Prisms)
      for (let p = 0; p < 2; p++) {
        const pAng = shieldTime * 1.5 + (p * Math.PI);
        const px = Math.cos(pAng) * (shieldRx * 1.35);
        const py = shieldCenterY + Math.sin(pAng) * (shieldRy * 0.6);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(pAng * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#ffffff';
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(4, 0);
        ctx.lineTo(0, 5);
        ctx.lineTo(-4, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    // Demonic Hellfire Aura & Glowing Eyes for Boss Titan
    if (this.isBoss) {
      ctx.save();
      const auraPulse = Math.sin(Date.now() * 0.008) * 4;
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -25, 42 + auraPulse, 0, Math.PI * 2);
      ctx.stroke();

      // ตาปีศาจเรืองแสงสีแดงเพลิง
      const eyeDir = this.facingLeft ? -1 : 1;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ff0055';
      ctx.shadowBlur = 14;
      ctx.fillRect(eyeDir * 4, -42, 5, 3);
      ctx.fillStyle = '#ff0055';
      ctx.fillRect(eyeDir * 8, -41, 7, 2);
      ctx.restore();
    }

    // Glowing Golden/Cyan Barrier Shield for Ultimate Caster
    if (isCastingUlt) {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -25, 42, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#00f0ff';
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, -25, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Status Badges & HP Bar
    ctx.textAlign = 'center';
    if (this.isBoss) {
      // Gilded Boss Overhead Health Bar & Status
      const bossHpW = 68;
      const bossHpH = 7;
      const bossHpY = -86;
      const hpRatio = Math.max(0, this.hp / this.maxHp);

      // Gold ornate frame
      ctx.fillStyle = 'rgba(10, 4, 12, 0.92)';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 8;
      ctx.fillRect(-bossHpW / 2 - 2, bossHpY - 2, bossHpW + 4, bossHpH + 4);
      ctx.strokeRect(-bossHpW / 2 - 2, bossHpY - 2, bossHpW + 4, bossHpH + 4);

      // Red damage background
      ctx.fillStyle = '#450a0a';
      ctx.fillRect(-bossHpW / 2, bossHpY, bossHpW, bossHpH);

      // Crimson-to-gold health fill
      const hpGrad = ctx.createLinearGradient(-bossHpW / 2, 0, bossHpW / 2, 0);
      hpGrad.addColorStop(0, '#ef4444');
      hpGrad.addColorStop(1, '#fbbf24');
      ctx.fillStyle = hpGrad;
      ctx.fillRect(-bossHpW / 2, bossHpY, Math.floor(bossHpW * hpRatio), bossHpH);

      // Title & HP Numbers
      ctx.font = 'bold 8px "Chakra Petch", Arial, "Arena Emoji", "Segoe UI Emoji", sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.textAlign = 'center';
      ctx.fillText(`👹 BOSS [${this.hp}/${this.maxHp}]`, 0, bossHpY - 5);

      // Player Nickname
      ctx.fillStyle = '#000000';
      ctx.fillRect(-35, bossHpY - 18, 70, 11);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px "Chakra Petch", Arial, "Arena Emoji", "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      const displayName = this.nickname.length > 9 ? this.nickname.substring(0, 8) + '…' : this.nickname;
      ctx.fillText(displayName, 0, bossHpY - 9);
    } else {
      if (isCastingUlt) {
        ctx.font = 'bold 12px "Chakra Petch", Arial, "Arena Emoji", "Segoe UI Emoji", sans-serif';
        ctx.fillStyle = '#f59e0b';
        ctx.fillText('⚡ OMEGA ⚡', 0, -96);
      }
      if (this.kills >= 2) {
        ctx.font = '16px "Arena Emoji", "Segoe UI Emoji", sans-serif';
        ctx.fillText('👑', 0, -84);
      }
      if (this.weapon === 'sword') {
        ctx.font = '12px "Arena Emoji", "Segoe UI Emoji", sans-serif';
        ctx.fillText('⚔️', 18, -72);
      }
      if (this.hasShield) {
        ctx.font = '12px "Arena Emoji", "Segoe UI Emoji", sans-serif';
        ctx.fillText('🛡️', -18, -72);
      }
      if (this.speedBoost > 1.2) {
        ctx.font = '12px "Arena Emoji", "Segoe UI Emoji", sans-serif';
        ctx.fillText('⚡', 0, -72);
      }

      // Retro 16-Bit Arcade HP Bar
      const hpW = 42;
      const hpH = 5;
      const hpY = -68;
      const hpRatio = Math.max(0, this.hp / this.maxHp);

      ctx.fillStyle = '#000000';
      ctx.fillRect(-hpW / 2 - 2, hpY - 2, hpW + 4, hpH + 4);

      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(-hpW / 2, hpY, hpW, hpH);

      ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : (hpRatio > 0.25 ? '#eab308' : '#ef4444');
      ctx.fillRect(-hpW / 2, hpY, Math.floor(hpW * hpRatio), hpH);

      // Player Nickname
      ctx.fillStyle = '#000000';
      ctx.fillRect(-35, hpY - 14, 70, 11);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px "Chakra Petch", Arial, "Arena Emoji", "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      const displayName = this.nickname.length > 9 ? this.nickname.substring(0, 8) + '…' : this.nickname;
      ctx.fillText(displayName, 0, hpY - 5);
    }

    ctx.restore();
  }
}

// ========================================================
// CYBER COMBAT ARENA STAGE (เวทีประลองไซเบอร์ลอยฟ้า 2.5D)
// ========================================================
function drawCyberStagePlatform(ctx, ring, time) {
  const { cx, cy, rx, ry } = ring;
  const depth = Math.max(18, Math.round(ry * 0.22)); // 3D platform thickness

  ctx.save();

  // 1. Under-Platform Ground Shadow & Ambient Occlusion (เงาทอดลงเบื้องล่าง)
  const shadowGrad = ctx.createRadialGradient(cx, cy + ry + depth * 0.8, 10, cx, cy + ry + depth * 0.8, rx * 1.15);
  shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.8)');
  shadowGrad.addColorStop(0.55, 'rgba(2, 6, 23, 0.45)');
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry + depth * 0.8, rx * 1.1, ry * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Heavy Industrial Support Struts & Suspension Links (เสาไฮดรอลิกยึดโครงสร้าง)
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.9)';
  ctx.lineWidth = 3.5;
  // Left angled steel gantry strut
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.72, cy + ry * 0.6 + depth);
  ctx.lineTo(cx - rx * 1.15, cy + ry * 1.5 + depth * 2);
  ctx.stroke();
  // Right angled steel gantry strut
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.72, cy + ry * 0.6 + depth);
  ctx.lineTo(cx + rx * 1.15, cy + ry * 1.5 + depth * 2);
  ctx.stroke();
  // Center main hydraulic piston
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx, cy + ry * 0.9 + depth);
  ctx.lineTo(cx, cy + ry * 1.6 + depth * 2);
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.stroke(); // Glowing blue core

  // 3. Anti-Gravity Repulsor / Ion Thrusters (ไอพ่นต้านแรงโน้มถ่วงลอยฟ้า)
  const thrusters = [
    { x: cx - rx * 0.55, y: cy + depth + ry * 0.75, scale: 0.85 },
    { x: cx,             y: cy + depth + ry * 0.95, scale: 1.0 },
    { x: cx + rx * 0.55, y: cy + depth + ry * 0.75, scale: 0.85 }
  ];

  thrusters.forEach((th, idx) => {
    // Metal thruster nozzle housing
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.fillRect(th.x - 7 * th.scale, th.y - 2, 14 * th.scale, 7 * th.scale);
    ctx.strokeRect(th.x - 7 * th.scale, th.y - 2, 14 * th.scale, 7 * th.scale);

    // Glowing cyan ion thruster plume
    const flameFlicker = Math.sin(time * 20 + idx * 2.1) * 3;
    const flameH = (24 + flameFlicker) * th.scale;
    const flameGrad = ctx.createLinearGradient(th.x, th.y + 4, th.x, th.y + 4 + flameH);
    flameGrad.addColorStop(0, '#ffffff');
    flameGrad.addColorStop(0.2, '#00f0ff');
    flameGrad.addColorStop(0.7, 'rgba(56, 189, 248, 0.4)');
    flameGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');

    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(th.x - 5 * th.scale, th.y + 4);
    ctx.lineTo(th.x + 5 * th.scale, th.y + 4);
    ctx.lineTo(th.x, th.y + 4 + flameH);
    ctx.closePath();
    ctx.fill();
  });

  // 4. Platform 3D Rim / Side Wall Extrusion (ความหนาฐานเวที 3 มิติ)
  // Draw the curved front rim between cy and cy + depth
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI, false); // top front arc
  ctx.lineTo(cx - rx, cy + depth);
  ctx.ellipse(cx, cy + depth, rx, ry, 0, Math.PI, 0, true); // bottom front arc (counterclockwise back to right)
  ctx.closePath();

  // Dark titanium rim gradient
  const rimGrad = ctx.createLinearGradient(0, cy, 0, cy + ry + depth);
  rimGrad.addColorStop(0, '#1e293b');
  rimGrad.addColorStop(0.35, '#0f172a');
  rimGrad.addColorStop(0.85, '#090d16');
  rimGrad.addColorStop(1, '#030712');
  ctx.fillStyle = rimGrad;
  ctx.fill();

  // 4.1 Cyber Industrial Hazard Stripes on Rim (แถบลายบั้งสีส้ม/ดำ สไตล์ Cyberpunk)
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI, false);
  ctx.lineTo(cx - rx, cy + depth);
  ctx.ellipse(cx, cy + depth, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.clip();

  const stripeWidth = 14;
  const numStripes = Math.ceil((rx * 2) / stripeWidth) + 4;
  ctx.lineWidth = 6;
  for (let i = -2; i < numStripes; i++) {
    const sx = cx - rx + i * stripeWidth;
    ctx.strokeStyle = (i % 2 === 0) ? 'rgba(245, 158, 11, 0.45)' : 'rgba(15, 23, 42, 0.65)';
    ctx.beginPath();
    ctx.moveTo(sx, cy);
    ctx.lineTo(sx - 16, cy + ry + depth);
    ctx.stroke();
  }

  // Metallic rim panel vertical division seams
  [-0.7, -0.35, 0, 0.35, 0.7].forEach(ratio => {
    const px = cx + rx * ratio;
    const dy = ry * Math.sqrt(Math.max(0, 1 - ratio * ratio));
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, cy + dy);
    ctx.lineTo(px, cy + depth + dy);
    ctx.stroke();
  });
  ctx.restore();

  // 4.2 Glowing Neon Underglow on Bottom Rim
  ctx.save();
  ctx.strokeStyle = '#00f0ff';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy + depth, rx, ry, 0, 0, Math.PI, false);
  ctx.stroke();
  ctx.restore();

  // 5. Solid Stage Surface Floor (พื้นเวทีสังเวียนประลองด้านบน)
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);

  const floorGrad = ctx.createRadialGradient(cx, cy, 15, cx, cy, rx);
  floorGrad.addColorStop(0, '#151f38'); // Center cyan-tinted metal
  floorGrad.addColorStop(0.55, '#0c1222'); // Mid titanium steel
  floorGrad.addColorStop(0.9, '#070b14'); // Outer dark perimeter
  floorGrad.addColorStop(1, '#05070f');
  ctx.fillStyle = floorGrad;
  ctx.fill();

  // Clip floor textures to top ellipse
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  // 5.1 Cyber Isometric Floor Grid Lines (ลายตารางกระเบื้องไฮเทค)
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
  ctx.lineWidth = 1;
  const gridSpacingY = 11;
  for (let gy = cy - ry + 4; gy < cy + ry; gy += gridSpacingY) {
    ctx.beginPath();
    ctx.moveTo(cx - rx, gy);
    ctx.lineTo(cx + rx, gy);
    ctx.stroke();
  }

  // Radial combat sector lines (แบ่ง 8 แฉกสังเวียน)
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
    ctx.stroke();
  }

  // 5.2 Concentric Combat Ring Markings (วงแหวนสังเวียนไฟนีออน)
  // Outer dashed warning circle
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.76, ry * 0.76, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner duel circle (สังเวียนใจกลาง)
  const innerPulse = 0.5 + 0.25 * Math.sin(time * 3);
  ctx.strokeStyle = `rgba(0, 240, 255, ${innerPulse})`;
  ctx.lineWidth = 2;
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.44, ry * 0.44, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Center Emblem: Glowing Cyber Crosshair & Swords
  ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.18, ry * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy); ctx.lineTo(cx + 10, cy);
  ctx.moveTo(cx, cy - 6); ctx.lineTo(cx, cy + 6);
  ctx.stroke();

  // Arena name on the platform
  ctx.font = 'bold 8px "Chakra Petch", Arial, "Arena Emoji", "Segoe UI Emoji", sans-serif';
  ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚡ ĐẤU TRƯỜNG SINH TỬ ⚡', cx, cy - ry * 0.18);

  ctx.restore(); // end floor clip

  // 6. Perimeter Glowing Neon Edge Rail (ขอบไฟนีออนรอบสังเวียน)
  ctx.save();
  ctx.strokeStyle = '#00f0ff';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 7. Holographic Forcefield Fence & Energy Pylons (เสาม่านพลังงาน 8 เสา)
  const numPylons = 8;
  const pylonHeight = 14;

  // Translucent holographic energy curtain wall
  ctx.save();
  const wallAlpha = 0.12 + 0.06 * Math.sin(time * 4);
  const wallGrad = ctx.createLinearGradient(0, cy - pylonHeight, 0, cy + ry);
  wallGrad.addColorStop(0, `rgba(0, 240, 255, ${wallAlpha})`);
  wallGrad.addColorStop(1, 'rgba(0, 240, 255, 0.02)');
  ctx.fillStyle = wallGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy - pylonHeight * 0.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  for (let i = 0; i < numPylons; i++) {
    const ang = i * (Math.PI * 2 / numPylons);
    const px = cx + Math.cos(ang) * rx;
    const py = cy + Math.sin(ang) * ry;

    // Metal Mount Base
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    ctx.fillRect(px - 3, py - 3, 6, 6);
    ctx.strokeRect(px - 3, py - 3, 6, 6);

    // Glowing Neon Pylon Rod
    ctx.save();
    ctx.strokeStyle = (i % 2 === 0) ? '#00f0ff' : '#f59e0b';
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, py - pylonHeight);
    ctx.stroke();

    // Pylon Crystal Emitter Tip
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px - 1.5, py - pylonHeight - 2, 3, 3);
    ctx.restore();
  }

  // Connecting laser beam wire between top of pylons
  ctx.save();
  const beamPulse = 0.5 + 0.3 * Math.sin(time * 5);
  ctx.strokeStyle = `rgba(56, 189, 248, ${beamPulse})`;
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 6;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.ellipse(cx, cy - pylonHeight, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.restore();
}

// ========================================================
// CYBERPUNK ROOFTOP BACKGROUND & ANIMATED SCENE OBJECTS
// ========================================================
function drawCyberpunkBackground() {
  const w = viewW;
  const h = viewH;
  const time = Date.now() * 0.001;

  bgCtx.clearRect(0, 0, w, h);

  // 1. Base High-Fidelity Cyberpunk Rooftop Background Image
  if (cyberpunkBgImg.complete && cyberpunkBgImg.naturalWidth > 0) {
    bgCtx.drawImage(cyberpunkBgImg, 0, 0, w, h);
  } else {
    bgCtx.fillStyle = '#090d1f';
    bgCtx.fillRect(0, 0, w, h);
  }

  // 2. Animated Sky Searchlights (ลำแสงสปอตไลท์ส่องฟ้ากวาดไปมา)
  searchlightAngle += 0.01;
  [w * 0.38, w * 0.55].forEach((sx, idx) => {
    bgCtx.save();
    const beamAng = Math.sin(searchlightAngle + idx * 2.2) * 0.3 - (Math.PI / 2);
    const grad = bgCtx.createLinearGradient(sx, h * 0.42, sx + Math.cos(beamAng) * 280, h * 0.42 + Math.sin(beamAng) * 280);
    grad.addColorStop(0, idx === 0 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(168, 85, 247, 0.18)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    bgCtx.fillStyle = grad;
    bgCtx.beginPath();
    bgCtx.moveTo(sx - 10, h * 0.42);
    bgCtx.lineTo(sx + Math.cos(beamAng - 0.12) * 280, h * 0.42 + Math.sin(beamAng - 0.12) * 280);
    bgCtx.lineTo(sx + Math.cos(beamAng + 0.12) * 280, h * 0.42 + Math.sin(beamAng + 0.12) * 280);
    bgCtx.closePath();
    bgCtx.fill();
    bgCtx.restore();
  });

  // 3. Animated Cyber Moon & Rotating Tech HUD Reticle (พระจันทร์และวงแหวน HUD หมุน)
  const mx = w * 0.68;
  const my = h * 0.12;
  moonHudAngle += 0.008;

  bgCtx.save();
  bgCtx.translate(mx, my);

  // Rotating Outer HUD Ring
  bgCtx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
  bgCtx.lineWidth = 1.5;
  bgCtx.beginPath();
  bgCtx.arc(0, 0, 22, moonHudAngle, moonHudAngle + Math.PI * 1.5);
  bgCtx.stroke();

  // Rotating Inner Dashed Ring
  bgCtx.strokeStyle = 'rgba(254, 240, 138, 0.5)';
  bgCtx.setLineDash([3, 4]);
  bgCtx.beginPath();
  bgCtx.arc(0, 0, 16, -moonHudAngle * 1.4, -moonHudAngle * 1.4 + Math.PI * 2);
  bgCtx.stroke();
  bgCtx.setLineDash([]);

  // Crosshairs & Target Text
  bgCtx.fillStyle = 'rgba(56, 189, 248, 0.8)';
  bgCtx.font = 'bold 6.5px monospace';
  bgCtx.textAlign = 'center';
  bgCtx.fillText('KHÓA MỤC TIÊU', 0, 32);

  bgCtx.restore();

  // 4. Animated Holographic Shark (ป้ายโฮโลแกรมฉลามขยับได้ / ลอยว่ายน้ำ)
  const sharkBaseX = w * 0.22;
  const sharkBaseY = h * 0.16;
  const sharkFloatY = sharkBaseY + Math.sin(time * 3) * 2.5;

  bgCtx.save();
  // Cyan Holographic Glow
  bgCtx.shadowColor = '#38bdf8';
  bgCtx.shadowBlur = 10;

  if (cyberSharkImg.complete && cyberSharkImg.naturalWidth > 0) {
    const sw = 56;
    const sh = 38;
    // Occasional micro glitch
    const glitchX = (Math.random() > 0.96) ? (Math.random() - 0.5) * 4 : 0;
    bgCtx.drawImage(cyberSharkImg, sharkBaseX - sw / 2 + glitchX, sharkFloatY - sh / 2, sw, sh);

    // Holographic Scanline Sweep passing through the shark
    const scanlineY = sharkFloatY - sh / 2 + ((Date.now() * 0.05) % sh);
    bgCtx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    bgCtx.lineWidth = 1.5;
    bgCtx.beginPath();
    bgCtx.moveTo(sharkBaseX - sw / 2 + 4, scanlineY);
    bgCtx.lineTo(sharkBaseX + sw / 2 - 4, scanlineY);
    bgCtx.stroke();
  }
  bgCtx.restore();

  // 5. Animated Flying Hovercars across Skyway (รถบินข้ามตึกไป-มา)
  hoverCars.forEach(car => {
    car.x += car.speed;
    const cy = h * car.yRel;

    // Wrap around screen edges
    if (car.dir > 0 && car.x > w + 60) car.x = -60;
    if (car.dir < 0 && car.x < -60) car.x = w + 60;

    bgCtx.save();
    bgCtx.translate(car.x, cy);
    if (car.dir < 0) bgCtx.scale(-1, 1);

    // Draw Cyber Hovercar
    if (cyberCarImg.complete && cyberCarImg.naturalWidth > 0) {
      bgCtx.drawImage(cyberCarImg, -18, -10, 36, 20);
    } else {
      bgCtx.fillStyle = '#0284c7';
      bgCtx.fillRect(-14, -6, 28, 12);
    }

    // Jet Thruster Flame
    bgCtx.fillStyle = '#38bdf8';
    bgCtx.fillRect(-22 - Math.random() * 4, -2, 6 + Math.random() * 4, 4);

    // Headlight Beam
    const headBeam = bgCtx.createLinearGradient(16, 0, 60, 0);
    headBeam.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
    headBeam.addColorStop(1, 'rgba(254, 240, 138, 0)');
    bgCtx.fillStyle = headBeam;
    bgCtx.beginPath();
    bgCtx.moveTo(16, -3);
    bgCtx.lineTo(65, -10);
    bgCtx.lineTo(65, 10);
    bgCtx.lineTo(16, 3);
    bgCtx.closePath();
    bgCtx.fill();

    // Police Flashing Strobe (if police type)
    if (car.type === 'police') {
      const isRed = Math.floor(Date.now() * 0.01) % 2 === 0;
      bgCtx.fillStyle = isRed ? '#ef4444' : '#38bdf8';
      bgCtx.fillRect(0, -9, 4, 3);
    }

    bgCtx.restore();
  });

  // 6. High-Tech 2.5D Cyber Arena Combat Platform (เวทีประลองไซเบอร์ 3D ลอยฟ้า)
  const ring = getRing();
  drawCyberStagePlatform(bgCtx, ring, time);

  // 7. Animated Neon Signs (ป้ายไฟนีออนกะพริบ)
  // Caution Neon Sign positioned at the ring's left edge
  const cautionX = ring.cx - ring.rx * 0.95;
  const cautionY = ring.cy;
  const cautionPulse = 0.7 + 0.3 * Math.sin(time * 6);
  bgCtx.save();
  bgCtx.strokeStyle = `rgba(251, 191, 36, ${cautionPulse})`;
  bgCtx.lineWidth = 2;
  bgCtx.shadowColor = '#fbbf24';
  bgCtx.shadowBlur = 10;
  bgCtx.strokeRect(cautionX - 16, cautionY - 24, 32, 40);

  // Micro flicker on caution sign
  if (Math.random() > 0.04) {
    bgCtx.fillStyle = `rgba(254, 240, 138, ${cautionPulse})`;
    bgCtx.beginPath();
    bgCtx.moveTo(cautionX, cautionY - 14);
    bgCtx.lineTo(cautionX - 8, cautionY);
    bgCtx.lineTo(cautionX + 8, cautionY);
    bgCtx.closePath();
    bgCtx.fill();
  }
  bgCtx.restore();

  // 7. Animated Barrels with Fire (ไฟลุกโชนในถังน้ำมัน ขยับลุกเป็นเปลว)
  const barrelPositions = [
    { x: ring.cx + ring.rx * 1.05, y: ring.cy + ring.ry * 0.5, size: 1.0 }, // Right side of combat ring
    { x: ring.cx - ring.rx * 1.05, y: ring.cy + ring.ry * 0.4, size: 0.9 }  // Left side of combat ring
  ];

  barrelPositions.forEach(b => {
    // Warm firelight glow on concrete floor
    const firePulse = 0.8 + 0.2 * Math.sin(time * 12 + b.x);
    const fireGlow = bgCtx.createRadialGradient(b.x, b.y, 4, b.x, b.y, 45 * b.size);
    fireGlow.addColorStop(0, `rgba(249, 115, 22, ${0.4 * firePulse})`);
    fireGlow.addColorStop(0.6, `rgba(239, 68, 68, ${0.15 * firePulse})`);
    fireGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    bgCtx.fillStyle = fireGlow;
    bgCtx.beginPath();
    bgCtx.arc(b.x, b.y, 45 * b.size, 0, Math.PI * 2);
    bgCtx.fill();

    // Dancing flame tongues (Yellow, Orange, Red)
    for (let f = 0; f < 5; f++) {
      const flOffset = (f - 2) * (3 * b.size);
      const flHeight = (12 + Math.sin(time * 15 + f * 2.5) * 6 + Math.random() * 4) * b.size;

      // Outer Red Flame
      bgCtx.fillStyle = '#ef4444';
      bgCtx.fillRect(b.x + flOffset - 2, b.y - flHeight, 4, flHeight);

      // Mid Orange Flame
      bgCtx.fillStyle = '#f97316';
      bgCtx.fillRect(b.x + flOffset - 1.5, b.y - flHeight * 0.8, 3, flHeight * 0.8);

      // Inner Yellow Core
      bgCtx.fillStyle = '#fef08a';
      bgCtx.fillRect(b.x + flOffset - 1, b.y - flHeight * 0.5, 2, flHeight * 0.5);
    }

    // Spawn rising sparks/embers
    if (Math.random() > 0.4) {
      fireParticles.push({
        x: b.x + (Math.random() - 0.5) * (10 * b.size),
        y: b.y - 12 * b.size,
        vx: (Math.random() - 0.5) * 0.8,
        vy: -Math.random() * 1.8 - 0.8,
        size: Math.floor(Math.random() * 2 + 1),
        life: 0.8,
        color: Math.random() > 0.3 ? '#fde047' : '#f97316'
      });
    }
  });

  // Update & Draw Fire Sparks
  for (let i = fireParticles.length - 1; i >= 0; i--) {
    const p = fireParticles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.03;

    bgCtx.fillStyle = p.color;
    bgCtx.fillRect(Math.floor(p.x), Math.floor(p.y), p.size, p.size);

    if (p.life <= 0) fireParticles.splice(i, 1);
  }

  // 8. Animated Steam & Smoke Venting from Pipes (ควันลอยพวยพุ่ง)
  const ventPositions = [
    { x: w * 0.14, y: ring.cy + ring.ry * 0.8 }, // Left vent near ring bottom
    { x: w * 0.08, y: ring.cy - ring.ry * 0.3 }  // Pipe vent on left wall
  ];

  ventPositions.forEach(v => {
    if (Math.random() > 0.6) {
      steamParticles.push({
        x: v.x + (Math.random() - 0.5) * 4,
        y: v.y,
        vx: Math.random() * 0.5 + 0.2, // Drift rightward with city breeze
        vy: -Math.random() * 1.2 - 0.6,
        size: 3,
        alpha: 0.5,
        life: 1
      });
    }
  });

  for (let i = steamParticles.length - 1; i >= 0; i--) {
    const s = steamParticles[i];
    s.x += s.vx;
    s.y += s.vy;
    s.size += 0.18; // Expand puff
    s.life -= 0.02;
    s.alpha = Math.max(0, s.life * 0.45);

    bgCtx.fillStyle = `rgba(224, 242, 254, ${s.alpha})`;
    bgCtx.fillRect(Math.floor(s.x), Math.floor(s.y), Math.floor(s.size), Math.floor(s.size));

    if (s.life <= 0) steamParticles.splice(i, 1);
  }

  // 9. Spectator Crowd Cheering & Bobbing (กองเชียร์ดาดฟ้าโยกตัวเชียร์)
  const crowdBob = Math.sin(time * 6) * 1.5;
  const crowdY = ring.cy - ring.ry * 0.25;
  // Left crowd glow visors
  bgCtx.fillStyle = '#38bdf8';
  bgCtx.fillRect(w * 0.08, crowdY + crowdBob, 3, 1.5);
  bgCtx.fillRect(w * 0.12, crowdY - 4 - crowdBob, 3, 1.5);
  bgCtx.fillRect(w * 0.16, crowdY + 2 + crowdBob, 3, 1.5);

  // Right crowd glow visors
  bgCtx.fillStyle = '#4ade80';
  bgCtx.fillRect(w * 0.84, crowdY - crowdBob, 3, 1.5);
  bgCtx.fillRect(w * 0.89, crowdY + 3 + crowdBob, 3, 1.5);
  bgCtx.fillRect(w * 0.93, crowdY - 2 - crowdBob, 3, 1.5);

  // 10. Bottom TikTok Live Chat Scrim (Gradient to keep live stream chat legible over bottom 33%)
  const chatScrim = bgCtx.createLinearGradient(0, h * 0.67, 0, h);
  chatScrim.addColorStop(0, 'rgba(0, 0, 0, 0)');
  chatScrim.addColorStop(0.3, 'rgba(8, 12, 26, 0.45)');
  chatScrim.addColorStop(1, 'rgba(8, 12, 26, 0.85)');
  bgCtx.fillStyle = chatScrim;
  bgCtx.fillRect(0, h * 0.67, w, h * 0.33);
}

// ========================================================
// GAME COMBAT ANIMATION LOOP (60 FPS)
// ========================================================
let lastFrame = -Infinity;
function gameLoop(now) {
  requestAnimationFrame(gameLoop);
  if (now - lastFrame < 15) return;
  lastFrame = now;

  // 0. Screen Shake Impact (กล้องสั่นสะเทือนเวทีเมื่อมีTuyệt chiêuเมทหรือระเบิด)
  let shakeX = 0;
  let shakeY = 0;
  if (screenShake > 0) {
    shakeX = (Math.random() - 0.5) * screenShake;
    shakeY = (Math.random() - 0.5) * screenShake;
    screenShake *= 0.91;
    if (screenShake < 0.5) screenShake = 0;
  }

  // Draw the background independently of combat and cache static scenes.
  const animateBackground = currentBackground === 'cyber' && !lowGraphics && clientFighters.length < 40;
  if (backgroundDirty || (animateBackground && now - lastBackground >= 83)) {
    backgroundDirty = false;
    lastBackground = now;
    if (currentBackground === 'cyber') drawCyberpunkBackground();
    else {
      drawScenicBackground(bgCtx, currentBackground, viewW, viewH);
      drawMapPlatform(bgCtx, getRing(), currentBackground);
    }
  }

  // 2. Clear Fighter Canvas
  ctx.clearRect(0, 0, viewW, viewH);

  ctx.save();
  if (shakeX !== 0 || shakeY !== 0) ctx.translate(shakeX, shakeY);

  // 3. Update & Draw Projectiles (Special Plasma Blast)
  for (let i = activeProjectiles.length - 1; i >= 0; i--) {
    const proj = activeProjectiles[i];
    proj.update(clientFighters);
    proj.draw(ctx);
    if (!proj.alive) activeProjectiles.splice(i, 1);
  }

  // 3.5 Update & Draw Mega Ultimates (ลำแสงมหาประลัย 4 ทิศทาง)
  for (let i = activeUltimates.length - 1; i >= 0; i--) {
    const ult = activeUltimates[i];
    ult.update(clientFighters);
    ult.draw(ctx);
    if (!ult.alive) activeUltimates.splice(i, 1);
  }

  // 3.6 Update & Draw Titan Awakening Effects (พิธีกรรมอัญเชิญมหาบอสยักษ์ไททัน)
  for (let i = activeTitanEffects.length - 1; i >= 0; i--) {
    const effect = activeTitanEffects[i];
    effect.update(clientFighters);
    effect.draw(ctx);
    if (!effect.alive) activeTitanEffects.splice(i, 1);
  }

  // 3.7 Update & Draw Titan Black Holes (มหาหลุมดำแรงโน้มถ่วงXóaสังเวียน)
  for (let i = activeBlackHoles.length - 1; i >= 0; i--) {
    const bh = activeBlackHoles[i];
    bh.update(clientFighters);
    bh.draw(ctx);
    if (!bh.alive) activeBlackHoles.splice(i, 1);
  }

  // 3.8 Update & Draw Shockwaves (คลื่นระเบิดพลังรอบทิศทาง 100-299 💎)
  for (let i = activeShockwaves.length - 1; i >= 0; i--) {
    const sw = activeShockwaves[i];
    sw.update();
    sw.draw(ctx);
    if (!sw.alive) activeShockwaves.splice(i, 1);
  }

  // 4. Update & Draw Fighters (Sorted by Y for isometric depth)
  clientFighters.sort((a, b) => a.y - b.y);

  clientFighters.forEach(f => {
    if (combatActive && combatAuthority) f.update(1 / 60, clientFighters);
    else if (!combatAuthority && f.remotePosition) {
      f.x += (f.remotePosition[0] * viewW / 10000 - f.x) * .3;
      f.y += (f.remotePosition[1] * viewH / 10000 - f.y) * .3;
    }
    f.draw(ctx);
  });

  // 4.5 Update & Draw Katana Slashes (วิถีดาบคลื่นพลังฟันวงจันทร์ 5-29 💎)
  for (let i = activeSlashes.length - 1; i >= 0; i--) {
    const sl = activeSlashes[i];
    sl.update();
    sl.draw(ctx);
    if (!sl.alive) activeSlashes.splice(i, 1);
  }

  // 5. Draw Pixel Hit Sparks
  for (let i = hitParticles.length - 1; i >= 0; i--) {
    const p = hitParticles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.05;

    ctx.fillStyle = p.color;
    ctx.fillRect(Math.floor(p.x), Math.floor(p.y), p.size, p.size);

    if (p.life <= 0) hitParticles.splice(i, 1);
  }

  // 6. Draw Retro Floating Damage Numbers
  for (let i = damageFloats.length - 1; i >= 0; i--) {
    const d = damageFloats[i];
    d.y -= 1.1;
    d.life -= 0.03;

    ctx.font = 'bold 12px "Press Start 2P", Arial, "Arena Emoji", "Segoe UI Emoji", sans-serif';
    ctx.fillStyle = d.color;
    ctx.textAlign = 'center';
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 3;
    ctx.fillText(d.text, Math.floor(d.x), Math.floor(d.y));
    ctx.shadowBlur = 0;

    if (d.life <= 0) damageFloats.splice(i, 1);
  }

  // 7. Draw Retro Pixel Knockout Ghosts (👻)
  for (let i = ghosts.length - 1; i >= 0; i--) {
    const g = ghosts[i];
    g.y += g.vy;
    g.life -= 0.02;
    g.alpha = Math.max(0, g.life);

    ctx.save();
    ctx.globalAlpha = g.alpha;
    ctx.translate(g.x, g.y);

    ctx.fillStyle = '#facc15';
    ctx.fillRect(-8, -20, 16, 3);

    ctx.font = '22px "Arena Emoji", "Segoe UI Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👻', 0, 0);

    ctx.restore();

    if (g.life <= 0) ghosts.splice(i, 1);
  }

  // Restore screen shake on fighter canvas
  ctx.restore();
}
requestAnimationFrame(gameLoop);

// ========================================================
// SOCKET.IO EVENT HANDLERS
// ========================================================
socket.on('state_update', (state) => {
  lastArenaState = state;
  renderVictory(state);
  if (matchId !== state.matchId) {
    matchId = state.matchId;
    clientFighters = [];
  }
  combatActive = state.status === 'FIGHTING';
  const mins = Math.floor(state.timeLeft / 60);
  const secs = state.timeLeft % 60;
  arenaTimerVal.innerText = `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;

  const fightersList = Object.values(state.fighters || {});
  const aliveCount = fightersList.filter(f => f.alive).length;
  const label = state.competition?.phase === 'final' ? 'Chung kết' :
    state.competition?.phase === 'groups' ? `Bảng ${state.competition.group}/${state.competition.total}` :
    `Vòng ${state.roundNumber}`;
  const waiting = state.waiting ? ` • ${state.competition ? 'Ngoài sàn' : 'Chờ'} ${state.waiting}` : '';
  roundInfoText.textContent = fightersList.length ?
    `${label} • Còn ${aliveCount}/${fightersList.length}${waiting}` :
    `${label} • Chờ người chơi${waiting}`;

  renderFloorRoster(fightersList, state.limit || 100, state.status);
  syncFighters(state.fighters || {});
  renderLeaderboard(state.leaderboard || []);
  renderSidebar(state);


});

function renderVictory(state) {
  const winner = state?.lastWinner;
  const name = typeof winner?.nickname === 'string' ? winner.nickname.trim() : '';
  if (state?.status !== 'ROUND_END' || !name || name === '-' ||
      !winner.id || !Object.hasOwn(state.fighters || {}, winner.id)) {
    victoryOverlay.hidden = true;
    return;
  }
  nextRoundSec.textContent = String(state.nextRoundCountdown ?? 5);
  winnerNameText.textContent = name;
  winnerDescText.textContent = `Thắng ${winner.label || 'vòng ' + winner.round} • Hạ ${winner.kills || 0} đối thủ!`;
  victoryOverlay.hidden = false;
}

socket.on('disconnect', () => renderVictory());

function fighterPortrait(palette) {
  const index = Number.isInteger(palette) ? Math.max(0, palette % 6) : 0;
  return index ? `/assets/fighter/pal_${index}/idle_0.png` : '/assets/fighter/idle_0.png';
}

function fighterDisplayHp(fighter) {
  return fighter.alive ? Math.max(0, Math.floor(
    Number.isFinite(fighter.combatHp) ? fighter.combatHp : fighter.hp || 0)) : 0;
}

function createFloorRosterRow() {
  const row = document.createElement('li');
  row.className = 'floor-roster-row';
  row.innerHTML = `
    <img class="floor-roster-avatar" alt="" loading="lazy" decoding="async">
    <span class="floor-roster-identity">
      <span class="floor-roster-name"></span>
      <progress class="floor-roster-health" max="100" value="0" aria-label="Máu"></progress>
    </span>
    <span class="floor-roster-life">
      <span class="arena-emoji floor-roster-skull" aria-hidden="true">💀</span><span class="floor-roster-life-text"></span>
    </span>
    <span class="floor-roster-kills"><span class="arena-emoji" aria-hidden="true">⚔️</span><b></b></span>`;
  return {
    row, avatar: row.querySelector('img'), name: row.querySelector('.floor-roster-name'),
    health: row.querySelector('progress'), life: row.querySelector('.floor-roster-life-text'),
    kills: row.querySelector('b'), dataKey: ''
  };
}

function renderFloorRoster(fighters, limit, status) {
  floorRosterCount.textContent = `(${fighters.length}/${limit})`;
  floorRosterStatus.textContent = status === 'FIGHTING' ? 'ĐANG THI ĐẤU' : status === 'ROUND_END' ? 'KẾT THÚC' : 'CHỜ VÕ SĨ';
  const order = JSON.stringify(fighters.map(fighter => fighter.id));
  const ids = new Set();
  for (const fighter of fighters) {
    ids.add(fighter.id);
    let entry = floorRosterRows.get(fighter.id);
    if (!entry) {
      entry = createFloorRosterRow();
      floorRosterRows.set(fighter.id, entry);
    }
    const hp = fighterDisplayHp(fighter);
    const maximum = fighter.maxHp || 100;
    const kills = fighter.kills || 0;
    const name = `${fighter.nickname}${fighter.isBot ? ' · Bot' : ''}`;
    const portrait = fighterPortrait(fighter.palette);
    const key = JSON.stringify([hp, maximum, kills, name, portrait, fighter.alive]);
    if (entry.dataKey === key) continue;
    entry.dataKey = key;
    if (entry.avatar.getAttribute('src') !== portrait) entry.avatar.src = portrait;
    entry.name.textContent = name;
    entry.name.title = name;
    entry.row.classList.toggle('floor-roster-defeated', !fighter.alive);
    entry.health.max = maximum;
    entry.health.value = hp;
    entry.life.textContent = fighter.alive ? `HP ${hp}` : 'Bị hạ';
    entry.kills.textContent = kills;
    entry.kills.setAttribute('aria-label', `${kills} đối thủ bị hạ`);
  }
  if (floorRosterOrder === order) return;
  floorRosterOrder = order;
  for (const id of floorRosterRows.keys()) {
    if (!ids.has(id)) floorRosterRows.delete(id);
  }
  const scroll = floorRosterNames.scrollTop;
  floorRosterNames.replaceChildren(...(fighters.length ?
    fighters.map(fighter => floorRosterRows.get(fighter.id).row) : [floorRosterEmpty]));
  floorRosterNames.scrollTop = scroll;
}

function syncFighters(serverFighters) {
  const byId = new Map(clientFighters.map(fighter => [fighter.id, fighter]));
  Object.values(serverFighters).forEach(sf => {
    let local = byId.get(sf.id);
    if (!local) {
      local = new ClientFighter(sf);
      clientFighters.push(local);
    } else {
      if (local.lastServerHp !== sf.hp) local.hp = sf.hp;
      local.maxHp = sf.maxHp;
      local.alive = sf.alive && !local.reportedKo;
      local.weapon = sf.weapon;
      local.hasShield = sf.hasShield;
      local.speedBoost = sf.speedBoost;
      local.kills = sf.kills;
      local.palette = sf.palette !== undefined ? sf.palette % 6 : local.palette;
      local.isBoss = sf.weapon === 'giant_glove';
    }
    local.lastServerHp = sf.hp;
  });

  clientFighters = clientFighters.filter(f => Object.hasOwn(serverFighters, f.id));
}

socket.on('spawn_fighter', (fighterData) => {
  let existing = clientFighters.find(f => f.id === fighterData.id);
  if (!existing) {
    clientFighters.push(new ClientFighter(fighterData));
  } else {
    existing.alive = true;
    existing.reportedKo = false;
    existing.hp = fighterData.hp;
    const ring = getRing();
    existing.x = ring.cx + (Math.random() - 0.5) * ring.rx * 0.8;
    existing.y = ring.cy + (Math.random() - 0.5) * ring.ry * 0.8;
  }
});

// A single MC service owns audio playback for the game and all overlays.
const voiceButton = document.getElementById('voiceToggle');
const mcStatus = document.getElementById('mcStatus');
let mcEnabled = false;
socket.on('mc_status', ({ready, enabled, speaking, backend, error}) => {
  mcEnabled = enabled;
  voiceButton.disabled = !ready;
  voiceButton.textContent = enabled ? 'MC: BẬT' : 'MC: TẮT';
  voiceButton.setAttribute('aria-pressed', String(enabled));
  if (!ready) mcStatus.textContent = 'VieNeu: chưa sẵn sàng';
  else if (speaking) mcStatus.textContent = enabled ? `MC: ${speaking}` : 'MC: tắt sau câu hiện tại';
  else if (!enabled) mcStatus.textContent = 'VieNeu: tắt';
  else if (error) mcStatus.textContent = 'VieNeu: lỗi phát âm thanh';
  else mcStatus.textContent = `VieNeu: ${backend}`;
});
socket.on('disconnect', () => {
  voiceButton.disabled = true;
  mcStatus.textContent = 'VieNeu: mất kết nối';
});
voiceButton.addEventListener('click', () => socket.emit('mc_set_enabled', !mcEnabled));
socket.on('round_winner', () => sfx.playVictory());
function clearCombatEffects() {
  activeProjectiles = [];
  activeUltimates = [];
  activeTitanEffects = [];
  activeBlackHoles = [];
  activeShockwaves = [];
  activeSlashes = [];
  hitParticles.length = 0;
  damageFloats.length = 0;
  ghosts.length = 0;
}

socket.on('new_round_started', round => {
  renderVictory();
  sfx.playBell();
  matchId = round.matchId;
  combatActive = Object.keys(round.fighters).length > 0;
  clientFighters = [];
  syncFighters(round.fighters);
  clearCombatEffects();
});
socket.on('bots_removed', clearCombatEffects);
setInterval(() => {
  if (!combatAuthority || !combatActive || !socket.connected || !viewW || !viewH) return;
  const fighters = clientFighters.map(fighter => [
    fighter.id, Math.round(fighter.x / viewW * 10000), Math.round(fighter.y / viewH * 10000),
    Math.round(fighter.hp), combatPoses.indexOf(fighter.state), fighter.frameIndex, fighter.facingLeft
  ]);
  socket.volatile.emit('combat_snapshot', {matchId, fighters});
}, 125);

socket.on('combat_snapshot', frame => {
  if (combatAuthority || frame.matchId !== matchId) return;
  const fighters = new Map(clientFighters.map(fighter => [fighter.id, fighter]));
  for (const [id, x, y, hp, pose, animationFrame, facingLeft] of frame.fighters) {
    const fighter = fighters.get(id);
    if (!fighter) continue;
    fighter.remotePosition = [x, y];
    fighter.hp = hp;
    fighter.state = combatPoses[pose] || 'idle';
    fighter.frameIndex = animationFrame;
    fighter.facingLeft = facingLeft;
  }
});

const mcVoiceStatus = document.getElementById('mcVoiceStatus');
const voiceSelectors = [
  {gender: 'male', select: document.getElementById('mcMaleVoice'), preview: document.getElementById('testMaleVoice')},
  {gender: 'female', select: document.getElementById('mcFemaleVoice'), preview: document.getElementById('testFemaleVoice')}
];
let voiceSettings = {};
let previewAvailable = false;

function refreshVoiceControls() {
  for (const {select, preview} of voiceSelectors) {
    if (voiceSettings[select.id]) select.value = voiceSettings[select.id];
    preview.disabled = !previewAvailable || !select.value;
  }
}

socket.on('mc_voice_catalog', catalog => {
  for (const {gender, select} of voiceSelectors) {
    select.replaceChildren(...['Bắc', 'Trung', 'Nam'].map(region => {
      const group = document.createElement('optgroup');
      group.label = 'Miền ' + region;
      for (const {id} of catalog.filter(voice => voice.gender === gender && voice.region === region)) {
        group.append(new Option(id, id));
      }
      return group;
    }));
    select.disabled = false;
  }
  refreshVoiceControls();
});
socket.on('mc_status', ({ready, enabled}) => {
  previewAvailable = ready && enabled;
  refreshVoiceControls();
});
socket.on('disconnect', () => {
  previewAvailable = false;
  for (const {select} of voiceSelectors) select.disabled = true;
  refreshVoiceControls();
});
for (const {select, preview} of voiceSelectors) {
  select.addEventListener('change', () => {
    voiceSettings = {...voiceSettings, [select.id]: select.value};
    mcVoiceStatus.textContent = '';
    socket.emit('arena_settings', {[select.id]: select.value});
  });
  preview.addEventListener('click', () => {
    socket.timeout(3000).emit('mc_preview_voice', select.value, (error, response) => {
      mcVoiceStatus.textContent = error ? 'Máy chủ game chưa phản hồi.' :
        response?.error || 'Đã xếp giọng thử vào hàng đợi MC.';
    });
  });
}

const mcVolume = document.getElementById('mcVolume');
const effectsVolume = document.getElementById('effectsVolume');
const backgroundSelect = document.getElementById('arenaBackground');
for (const slider of [mcVolume, effectsVolume]) {
  slider.addEventListener('input', () => {
    document.getElementById(slider.id + 'Value').textContent = slider.value + '%';
    if (slider === effectsVolume) sfx.setVolume(Number(slider.value));
  });
  slider.addEventListener('change', () => socket.emit('arena_settings', {[slider.id]: Number(slider.value)}));
}
backgroundSelect.addEventListener('change', () => socket.emit('arena_settings', {background: backgroundSelect.value}));
socket.on('arena_settings', settings => {
  voiceSettings = settings;
  refreshVoiceControls();
  for (const slider of [mcVolume, effectsVolume]) {
    slider.value = settings[slider.id];
    document.getElementById(slider.id + 'Value').textContent = slider.value + '%';
  }
  sfx.setVolume(settings.effectsVolume);
  backgroundSelect.value = settings.background;
  if (currentBackground !== settings.background) {
    currentBackground = settings.background;
    document.getElementById('arenaBox').dataset.theme = currentBackground;
    backgroundDirty = true;
  }
});
document.getElementById('removeBotsBtn').addEventListener('click', () => socket.emit('sim_remove_bots'));
socket.on('fighter_shockwave', (payload) => {
  const fighter = clientFighters.find(f => f.id === payload.id);
  if (fighter) {
    fighter.state = 'special';
    fighter.frameIndex = 0;
    fighter.animTicks = 0;
    activeShockwaves.push(new ShockwaveBlastEffect(fighter.x, fighter.y, fighter.id, fighter.nickname));

    // Push all nearby enemies away radially with damage
    clientFighters.forEach(other => {
      if (other.id !== fighter.id && other.alive) {
        const d = Math.hypot(other.x - fighter.x, other.y - fighter.y);
        if (d < 175) {
          const angle = Math.atan2(other.y - fighter.y, other.x - fighter.x);
          const pushForce = Math.max(10, 24 - (d / 10));
          other.vx += Math.cos(angle) * pushForce;
          other.vy += Math.sin(angle) * pushForce;
          other.hp -= 20;
          other.lastAttackerId = fighter.id;
          other.state = 'hurt';
          other.animTicks = 0;
          spawnPixelHitSparks(other.x, other.y, true);
          spawnPixelDamage(other.x, other.y, 20);
        }
      }
    });
  }
});

socket.on('fighter_heal', (payload) => {
  const fighter = clientFighters.find(f => f.id === payload.id);
  if (fighter) {
    fighter.hp = payload.hp;
    spawnFloatingText(fighter.x, fighter.y, '+HP ❤️', '#4ade80');
  }
});

socket.on('fighter_buff', (payload) => {
  const fighter = clientFighters.find(f => f.id === payload.id);
  if (fighter) {
    fighter.hp = payload.hp;
    spawnFloatingText(fighter.x, fighter.y, 'BUFF! 🩸', '#fbbf24');
    spawnPixelHitSparks(fighter.x, fighter.y, true);
  }
});

socket.on('fighter_weapon', (payload) => {
  const fighter = clientFighters.find(f => f.id === payload.id);
  if (fighter) {
    fighter.weapon = payload.weapon;
    spawnFloatingText(fighter.x, fighter.y, '⚔️ CYBER KATANA!', '#38bdf8');
    sfx.playKatanaUnsheathe();
    // Radiant cyan blade summon sparks
    for (let k = 0; k < 14; k++) {
      hitParticles.push({
        x: fighter.x + (Math.random() - 0.5) * 20,
        y: fighter.y - 15 + (Math.random() - 0.5) * 35,
        vx: (Math.random() - 0.5) * 4,
        vy: -Math.random() * 4 - 1,
        size: Math.floor(Math.random() * 3 + 2),
        life: 0.6,
        color: Math.random() > 0.3 ? '#00f0ff' : '#ffffff'
      });
    }
  }
});

socket.on('fighter_boss', (payload) => {
  const fighter = clientFighters.find(f => f.id === payload.id);
  const bossName = payload.nickname || (fighter ? fighter.nickname : 'Vua khổng lồ');
  const avatar = payload.avatar || (fighter ? fighter.avatar : '/assets/avatar-1.svg');

  if (fighter) {
    fighter.isBoss = true;
    fighter.weapon = 'giant_glove';
    fighter.maxHp = 999;
    fighter.hp = 999;
    fighter.hasShield = true;
    fighter.buffLevel = (fighter.buffLevel || 0) + 5;
    fighter.animTicks = 0;
    fighter.blackHoleTimer = 0;
  }

  // ปลดปล่อยเอฟเฟกต์พิธีกรรมอัญเชิญมหาบอสยักษ์ไททัน (Titan Awakening Effect)
  activeTitanEffects.push(new TitanAwakeningEffect(payload.id, bossName, avatar));

  // ปลดปล่อยหลุมดำแรงโน้มถ่วงXóaสังเวียนทันที! (Titan Black Hole Singularity)
  activeBlackHoles.push(new TitanBlackHoleEffect(payload.id, bossName));

  const cx = fighter ? fighter.x : viewW / 2;
  const cy = fighter ? fighter.y : viewH / 2;
  spawnPixelHitSparks(cx, cy, true);
});

socket.on('fighter_speed', (payload) => {
  const fighter = clientFighters.find(f => f.id === payload.id);
  if (fighter) {
    fighter.speedBoost = payload.speed;
    spawnFloatingText(fighter.x, fighter.y, '⚡ SPEED UP!', '#38bdf8');
  }
});

socket.on('like_burst', (payload) => {
  const ring = getRing();
  const count = Math.min(payload.count || 1, 6);
  for (let i = 0; i < count; i++) {
    hitParticles.push({
      x: ring.cx + (Math.random() - 0.5) * ring.rx * 0.9,
      y: ring.cy + (Math.random() - 0.5) * ring.ry * 0.9,
      vx: (Math.random() - 0.5) * 1.5,
      vy: -Math.random() * 2 - 1,
      size: 3,
      life: 0.8,
      color: '#f43f5e'
    });
  }
});

socket.on('fighter_ultimate', (payload) => {
  const caster = clientFighters.find(f => f.id === payload.id);
  const casterName = payload.nickname || (caster ? caster.nickname : 'FIGHTER');
  if (caster) {
    caster.hasShield = true;
    caster.hp = Math.max(caster.hp, caster.maxHp);
    caster.animTicks = 0;
  }
  activeUltimates.push(new MegaUltimatePlasma(payload.id, casterName));
  const cx = caster ? caster.x : viewW / 2;
  const cy = caster ? caster.y : viewH / 2;
  spawnPixelHitSparks(cx, cy, true);
});

socket.on('fighter_shield', (payload) => {
  const fighter = clientFighters.find(f => f.id === payload.id);
  if (fighter) {
    fighter.hasShield = true;
    fighter.state = 'block';
    fighter.animTicks = 0;
    spawnFloatingText(fighter.x, fighter.y, '🛡️ CYBER BARRIER!', '#06b6d4');
    sfx.playShieldDeploy();

    // Hexagonal forcefield deploy burst particles
    for (let k = 0; k < 18; k++) {
      const ang = (k / 18) * Math.PI * 2;
      const spd = Math.random() * 4 + 2;
      hitParticles.push({
        x: fighter.x,
        y: fighter.y - 18,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.8,
        size: Math.floor(Math.random() * 3 + 2),
        life: 0.55,
        color: ['#06b6d4', '#38bdf8', '#ffffff'][Math.floor(Math.random() * 3)]
      });
    }
  }
});

socket.on('chat_bubble', (data) => {
  const fighter = clientFighters.find(f => f.id === data.username);
  if (!fighter) return;

  const bubble = document.createElement('div');
  bubble.className = 'chat-bubble';
  bubble.innerText = `${data.nickname}: ${data.comment}`;
  bubble.style.left = `${fighter.x}px`;
  bubble.style.top = `${fighter.y - 45}px`;
  chatBubbleLayer.appendChild(bubble);
  setTimeout(() => bubble.remove(), 3000);
});

function renderLeaderboard(board) {
  if (!board || board.length === 0) {
    champList.innerHTML = '<div class="text-[9.5px] text-amber-200/70 text-center py-2 font-[\'Kanit\'] font-medium">Chờ nhà vô địch đầu tiên...</div>';
    return;
  }
  champList.innerHTML = board.slice(0, 3).map((item, idx) => `
    <div class="champ-row">
      <div class="flex items-center gap-1 min-w-0">
        <span class="champ-rank">${idx + 1}.</span>
        <span class="champ-name font-bold">${escapeHtml(item.nickname)}</span>
      </div>
      <span class="champ-score">${item.wins || 0}<span class="arena-emoji" aria-hidden="true">🏆</span> ${item.kills || 0}<span class="arena-emoji" aria-hidden="true">🥊</span></span>
    </div>
  `).join('');
}

let lastRenderedRoster;
function renderSidebar(state) {
  if (state.tiktok.isConnected) {
    sideConnStatus.className = "text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800";
    sideConnStatus.innerText = "Đã kết nối";
    tiktokPill.className = "px-2 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-semibold flex items-center gap-1.5 inline-flex";
    tiktokPillText.innerText = `@${state.tiktok.username}`;
    sideConnectBtn.classList.add('hidden');
    sideDisconnectBtn.classList.remove('hidden');
  } else {
    sideConnStatus.className = "text-[10px] font-bold px-2 py-0.5 rounded bg-rose-950 text-rose-400 border border-rose-800";
    sideConnStatus.innerText = "Ngoại tuyến";
    tiktokPill.className = "px-2 py-0.2 rounded bg-rose-950 border border-rose-800 text-rose-300 font-semibold flex items-center gap-1.5 inline-flex";
    tiktokPillText.innerText = "Ngoại tuyến";
    sideConnectBtn.classList.remove('hidden');
    sideConnectBtn.innerText = "Kết nối";
    sideDisconnectBtn.classList.add('hidden');
  }

  const sideConnError = document.getElementById('sideConnError');
  if (sideConnError) {
    if (state.tiktok.lastError && !state.tiktok.isConnected) {
      sideConnError.innerText = `⚠️ ${state.tiktok.lastError}`;
      sideConnError.classList.remove('hidden');
    } else {
      sideConnError.classList.add('hidden');
    }
  }

  sideViewerCount.innerText = Number(state.tiktok.viewerCount || 0).toLocaleString();
  sideLikeCount.innerText = Number(state.tiktok.likeCount || 0).toLocaleString();

  const fighters = Object.values(state.fighters || {});
  sideFighterCount.textContent = `${fighters.length}/${state.limit || 100}${state.waiting ? ` · ${state.competition ? 'Ngoài sàn' : 'Chờ'} ${state.waiting}` : ''}`;
  if (isOverlayRoute || adminSidebar.classList.contains('hidden') || document.getElementById('arenaPanel').hidden) return;
  const rosterState = JSON.stringify(fighters.map(f => [f.id, f.nickname, f.hp, f.maxHp, f.alive, f.kills, f.palette, f.isBot]));
  if (rosterState === lastRenderedRoster) return;
  lastRenderedRoster = rosterState;

  if (fighters.length === 0) {
    sideFighterTable.innerHTML = `<tr><td class="text-slate-500 italic text-center py-4">Chưa có võ sĩ. Hãy nhấn "Thêm 5 võ sĩ"!</td></tr>`;
    return;
  }

  sideFighterTable.innerHTML = fighters.map(f => {
    const hpRatio = Math.max(0, f.hp / (f.maxHp || 100));
    const hpColor = hpRatio > 0.5 ? 'bg-emerald-500' : (hpRatio > 0.25 ? 'bg-amber-500' : 'bg-rose-500');
    const palPath = fighterPortrait(f.palette);

    return `
      <tr class="hover:bg-slate-950/70 transition">
        <td class="py-1 px-1 flex items-center gap-1.5">
          <img src="${palPath}" class="w-5 h-6 object-contain image-rendering-pixelated">
          <div class="min-w-0">
            <span class="font-bold text-slate-200 block truncate max-w-[85px] text-[10px] leading-tight">${escapeHtml(f.nickname)}${f.isBot ? " · Bot" : ""}</span>
            <div class="w-16 h-1.5 bg-slate-800 rounded-sm mt-0.5 overflow-hidden">
              <div class="h-full ${hpColor}" style="width: ${hpRatio * 100}%"></div>
            </div>
          </div>
        </td>
        <td class="py-1 px-1 ${f.alive ? 'text-emerald-400 font-bold' : 'text-slate-500 line-through'} font-mono text-[10px]">
          ${f.alive ? `HP ${Math.floor(f.hp)}` : '<span class="arena-emoji" aria-hidden="true">💀</span> Bị hạ'}
        </td>
        <td class="py-1 px-1 text-amber-300 font-bold text-right pr-2 text-[10px]"><span class="arena-emoji" aria-hidden="true">⚔️</span> ${f.kills || 0}</td>
      </tr>
    `;
  }).join('');
}

socket.on('new_event', (event) => {
  if (sideEventLog.querySelector('.italic')) sideEventLog.innerHTML = '';
  const div = document.createElement('div');
  div.className = "flex items-start gap-1.5 p-1 bg-slate-950/80 rounded border border-slate-800/60";
  div.innerHTML = `
    <span class="text-slate-500 shrink-0 font-mono text-[9px]">${escapeHtml(event.time)}</span>
    <span class="text-slate-200 break-words">${escapeHtml(event.text)}</span>
  `;
  sideEventLog.prepend(div);
  while (sideEventLog.children.length > 35) sideEventLog.removeChild(sideEventLog.lastChild);
});

sideClearLogBtn.addEventListener('click', () => {
  sideEventLog.innerHTML = '<div class="text-slate-500 italic text-center py-2">Đã xóa</div>';
});

sideConnectBtn.addEventListener('click', () => {
  const user = sideUsernameInput.value.trim();
  if (user) {
    sideConnectBtn.innerText = 'Đang kết nối...';
    socket.emit('tiktok_connect', user);
  }
});
sideUsernameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const user = sideUsernameInput.value.trim();
    if (user) {
      sideConnectBtn.innerText = 'Đang kết nối...';
      socket.emit('tiktok_connect', user);
    }
  }
});
sideDisconnectBtn.addEventListener('click', () => socket.emit('tiktok_disconnect'));

const controlTabs = Array.from(document.querySelectorAll('.control-tabs [role="tab"]'));
function openControlTab(selected, focus = false) {
  for (const tab of controlTabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
  }
  adminSidebar.scrollTop = 0;
  if (lastArenaState) renderSidebar(lastArenaState);
  if (focus) selected.focus();
}
for (const [index, tab] of controlTabs.entries()) {
  tab.addEventListener('click', () => openControlTab(tab));
  tab.addEventListener('keydown', event => {
    let target = index;
    if (event.key === 'ArrowRight') target = (index + 1) % controlTabs.length;
    else if (event.key === 'ArrowLeft') target = (index + controlTabs.length - 1) % controlTabs.length;
    else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = controlTabs.length - 1;
    else return;
    event.preventDefault();
    openControlTab(controlTabs[target], true);
  });
}

toggleAdminBtn.addEventListener('click', () => {
  adminSidebar.classList.toggle('hidden');
  const isHidden = adminSidebar.classList.contains('hidden');
  toggleAdminText.innerText = isHidden ? 'Hiện điều khiển' : 'Ẩn điều khiển';
  resizeCanvases();
  if (!isHidden && lastArenaState) renderSidebar(lastArenaState);
});

// ========================================================
// OVERLAY & OBS STREAM POP-OUT HANDLERS
// ========================================================
function openPopoutOverlay() {
  const url = `${window.location.origin}/overlay`;
  const popW = 540;
  const popH = 960;
  const left = Math.max(0, Math.floor((window.screen.width - popW) / 2));
  const top = Math.max(0, Math.floor((window.screen.height - popH) / 2));
  window.open(
    url, 
    'TikTokLiveOverlay', 
    `width=${popW},height=${popH},top=${top},left=${left},resizable=yes,scrollbars=no,status=no,toolbar=no,menubar=no,location=no`
  );
}

if (popoutOverlayBtn) popoutOverlayBtn.addEventListener('click', openPopoutOverlay);
if (sidePopoutBtn) sidePopoutBtn.addEventListener('click', openPopoutOverlay);

function copyOverlayUrl(btnElement) {
  const url = `${window.location.origin}/overlay`;
  navigator.clipboard.writeText(url).then(() => {
    const origHtml = btnElement.innerHTML;
    btnElement.innerHTML = `<i class="fa-solid fa-check text-emerald-400"></i> <span>Đã sao chép!</span>`;
    setTimeout(() => { btnElement.innerHTML = origHtml; }, 2500);
  });
}

if (copyObsBtn) copyObsBtn.addEventListener('click', () => copyOverlayUrl(copyObsBtn));
if (sideCopyUrlBtn) sideCopyUrlBtn.addEventListener('click', () => copyOverlayUrl(sideCopyUrlBtn));

// Check if loaded in Overlay / OBS Mode (Direct /overlay or ?mode=obs or ?mode=overlay)
const isOverlayRoute = window.location.pathname === '/overlay' || 
                       window.location.pathname.startsWith('/overlay') || 
                       new URLSearchParams(window.location.search).get('mode') === 'obs' ||
                       new URLSearchParams(window.location.search).get('mode') === 'overlay';

if (isOverlayRoute) {
  document.body.classList.add('obs-mode');
  document.body.classList.add('overlay-mode');
  resizeCanvases();
}

// Simulator Handlers
const localNameForm = document.getElementById('localNameForm');
const localNameInput = document.getElementById('localNameInput');
const localNameStatus = document.getElementById('localNameStatus');

function sendLocalName(event, success) {
  const name = localNameInput.value.trim();
  if (!name) {
    localNameStatus.textContent = 'Nhập tên võ sĩ trước.';
    localNameInput.focus();
    return;
  }
  if (!socket.connected) {
    localNameStatus.textContent = 'Chưa kết nối được máy chủ game trên máy.';
    return;
  }
  socket.timeout(3000).emit(event, name, (error, result) => {
    localNameStatus.textContent = error ? 'Máy chủ game chưa phản hồi.' :
      result?.error || (result?.waiting ? 'Đã thêm vào danh sách chờ.' : success);
  });
}

localNameForm.addEventListener('submit', event => {
  event.preventDefault();
  sendLocalName('local_named_join', 'Đã thêm võ sĩ.');
});
document.getElementById('testLocalNameBtn').addEventListener('click', () => {
  sendLocalName('mc_test_name', 'Đã đưa tên vào hàng đợi MC.');
});

window.simJoin = function() { socket.emit('sim_join'); };
window.simSpawnBots = function() { socket.emit('sim_spawn_bots'); };
window.simLike = function() { socket.emit('sim_like', { count: 30 }); };
window.simFollow = function() { socket.emit('sim_follow'); };
window.simShare = function() { socket.emit('sim_share'); };
window.simRose = function() { socket.emit('sim_gift', { giftName: 'Rose', diamonds: 1 }); };
window.simWeapon = function() { socket.emit('sim_gift', { giftName: 'Sword', diamonds: 15 }); };
window.simShield = function() { socket.emit('sim_gift', { giftName: 'Shield', diamonds: 50 }); };
window.simSpecial = function() { socket.emit('sim_gift', { giftName: 'SpecialBeam', diamonds: 150 }); };
window.simUltimate = function() { socket.emit('sim_gift', { giftName: 'UltimateBlast', diamonds: 500 }); };
window.simBoss = function() { socket.emit('sim_gift', { giftName: 'TitanBoss', diamonds: 1000 }); };
window.simReset = function() {
  activeUltimates = [];
  activeTitanEffects = [];
  activeBlackHoles = [];
  activeShockwaves = [];
  activeSlashes = [];
  socket.emit('sim_reset_round');
};
window.simForceWin = function() { socket.emit('sim_force_win'); };

function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, char =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);
}

// Toggle TikTok Live Safe Zone Overlay Guide (ไกด์จำลอง Safe Zone สำหรับสตรีมเมอร์)
const toggleSafeZoneBtn = document.getElementById('toggleSafeZoneBtn');
const safeZoneGuide = document.getElementById('safeZoneGuide');
if (toggleSafeZoneBtn && safeZoneGuide) {
  toggleSafeZoneBtn.addEventListener('click', () => {
    safeZoneGuide.classList.toggle('hidden');
  });
}
