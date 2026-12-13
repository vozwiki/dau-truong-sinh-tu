const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const { Server } = require('socket.io');
const cors = require('cors');

// Process-level resilience guards to prevent stream drop crashes
process.on('uncaughtException', err => {
  console.error('[UNCAUGHT EXCEPTION GUARD]:', err.message);
});
process.on('unhandledRejection', reason => {
  console.error('[UNHANDLED REJECTION GUARD]:', reason);
});

let WebcastPushConnection = null;
try {
  WebcastPushConnection = require('tiktok-live-connector/legacy').WebcastPushConnection;
} catch (err) {
  try {
    const mod = require('tiktok-live-connector');
    WebcastPushConnection = mod.WebcastPushConnection || mod.TikTokLiveConnection;
  } catch (e) {
    console.log('TikTok Live Connector ready.');
  }
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders(res, file) {
    if (/\.(?:html|css|js)$/i.test(file)) res.setHeader('Cache-Control', 'no-store');
  }
}));

const { createCommentary } = require('./commentary');
const voiceCatalog = require('./voices.json');
const voiceById = new Map(voiceCatalog.presets.map(voice => [voice.id, voice]));
const settingsFile = process.env.ARENA_SETTINGS;
const scenes = new Set(['cyber', 'summit', 'temple', 'desert', 'nebula']);
const settings = {mcVolume: 85, effectsVolume: 65, background: 'cyber',
  mcMaleVoice: voiceCatalog.defaults.male, mcFemaleVoice: voiceCatalog.defaults.female};
function updateSettings(values) {
  if (!values || typeof values !== 'object') return;
  for (const key of ['mcVolume', 'effectsVolume']) {
    if (Number.isInteger(values[key])) settings[key] = Math.max(0, Math.min(100, values[key]));
  }
  if (scenes.has(values.background)) settings.background = values.background;
  if (voiceById.get(values.mcMaleVoice)?.gender === 'male') settings.mcMaleVoice = values.mcMaleVoice;
  if (voiceById.get(values.mcFemaleVoice)?.gender === 'female') settings.mcFemaleVoice = values.mcFemaleVoice;
}
if (settingsFile && fs.existsSync(settingsFile)) {
  try { updateSettings(JSON.parse(fs.readFileSync(settingsFile, 'utf8'))); }
  catch (error) { console.warn('Không đọc được cài đặt ARENA LIVE:', error.message); }
}
const mc = createCommentary(io, process.env.ARENA_MC_URL, process.env.ARENA_MC_BACKEND,
  process.env.ARENA_MC_TOKEN, () => settings.mcVolume, () => [settings.mcMaleVoice, settings.mcFemaleVoice]);
app.get('/api/mc/health', (req, res) => res.json(mc.snapshot()));

app.get('/health', (req, res) => res.json({ok: true, app: 'arena-live', runId: process.env.ARENA_RUN_ID, build: process.env.ARENA_BUILD}));
app.get('/', (req, res) => res.set('Cache-Control', 'no-store').sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/overlay', (req, res) => res.set('Cache-Control', 'no-store').sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/admin', (req, res) => res.set('Cache-Control', 'no-store').sendFile(path.join(__dirname, 'public', 'index.html')));

// ==========================================
// GAME STATE (ARENA LIVE BATTLE ROYALE)
// ==========================================
const ROUND_TIME_LIMIT = 75; // 75 seconds per round
const ARENA_LIMIT = 100;
const roster = new Map();
const deferredGifts = new Map();
let bracket = null;
let matchId = 1;
let stateTimer;
let lastStateAt = 0;
let combatRenderer = null;

function arenaState() {
  const waiting = roster.size - Object.keys(gameState.fighters).length;
  return {...gameState, matchId, waiting, limit: ARENA_LIMIT, competition: bracket && {
    phase: bracket.phase, group: bracket.index + 1, total: bracket.groups.length
  }};
}

let gameState = {
  status: 'WAITING', // 'WAITING', 'FIGHTING', 'ROUND_END'
  roundNumber: 1,
  timeLeft: ROUND_TIME_LIMIT,
  fighters: Object.create(null), // key: username -> fighter data
  leaderboard: [],
  lastWinner: null,
  nextRoundCountdown: 5,
  tiktok: {
    username: '',
    isConnected: false,
    viewerCount: 0,
    likeCount: 0,
    lastError: null
  },
  recentEvents: []
};

// ==========================================
// TIKTOK LIVE CONNECTOR
// ==========================================
let tiktokLiveConnection = null;

// Helper: Extract username from raw string or any TikTok URL format
async function resolveTikTokUsername(input) {
  if (!input || typeof input !== 'string') return '';
  let str = input.trim();

  // If it's a mobile short link like vt.tiktok.com/ZS... or tiktok.com/t/...
  if (/vt\.tiktok\.com|tiktok\.com\/t\//i.test(str)) {
    try {
      if (!str.startsWith('http')) str = 'https://' + str;
      const res = await fetch(str, { method: 'GET', redirect: 'follow' });
      str = res.url;
    } catch (e) {
      console.error('Shortlink resolution error:', e.message);
    }
  }

  // 1. Check for @username in URL (e.g. tiktok.com/@somchai_live/live)
  const match = str.match(/@([a-zA-Z0-9_.-]+)/);
  if (match && match[1]) return match[1];

  // 2. Check for tiktok.com/live/username or path without @
  str = str.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
  const urlMatch = str.match(/tiktok\.com\/(?:live\/)?([a-zA-Z0-9_.-]+)/i);
  if (urlMatch && urlMatch[1]) return urlMatch[1].replace(/^@/, '');

  // 3. Fallback: clean raw username
  return str.replace(/^@/, '').split('/')[0].split('?')[0].trim();
}

async function connectToTikTok(targetUsername) {
  if (!WebcastPushConnection) {
    try {
      WebcastPushConnection = require('tiktok-live-connector/legacy').WebcastPushConnection;
    } catch (e1) {
      try {
        const mod = require('tiktok-live-connector');
        WebcastPushConnection = mod.WebcastPushConnection || mod.TikTokLiveConnection;
      } catch (e2) {
        gameState.tiktok.lastError = 'Không tìm thấy thư viện tiktok-live-connector';
        broadcastState();
        return;
      }
    }
  }

  const cleanUsername = await resolveTikTokUsername(targetUsername);
  if (!cleanUsername) {
    gameState.tiktok.lastError = 'Vui lòng nhập đúng tên kênh hoặc link TikTok';
    broadcastState();
    return;
  }

  if (tiktokLiveConnection) {
    try { tiktokLiveConnection.disconnect(); } catch (e) {}
    tiktokLiveConnection = null;
  }

  gameState.tiktok.username = cleanUsername;
  gameState.tiktok.lastError = null;
  gameState.tiktok.isConnected = false;
  broadcastState();

  try {
    tiktokLiveConnection = new WebcastPushConnection(cleanUsername, {
      processInitialData: false,
      enableWebsocketUpgrade: true,
      clientParams: { app_language: 'th-TH', device_platform: 'web' }
    });

    tiktokLiveConnection.connect()
      .then(state => {
        gameState.tiktok.isConnected = true;
        gameState.tiktok.lastError = null;
        broadcastState();
        logEvent('system', `| ''})|Kết nối @${cleanUsername} thành công! (phòng ${state.roomId || ''})|| ''})`);
      })
      .catch(err => {
        gameState.tiktok.isConnected = false;
        gameState.tiktok.lastError = err.message || 'Không thể kết nối livestream';
        broadcastState();
        logEvent('system', `Lỗi: ${gameState.tiktok.lastError}`);
      });

    tiktokLiveConnection.on('chat', data => handleChat(data));
    tiktokLiveConnection.on('gift', data => handleGift(data));
    tiktokLiveConnection.on('like', data => handleLike(data));
    tiktokLiveConnection.on('follow', data => handleFollow(data));
    tiktokLiveConnection.on('share', data => handleShare(data));
    tiktokLiveConnection.on('roomUser', data => {
      const viewers = (data && (typeof data.totalUser === 'number' ? data.totalUser : data.viewerCount)) || data.total || 0;
      if (viewers > 0) {
        gameState.tiktok.viewerCount = viewers;
        io.emit('viewer_count', viewers);
        broadcastState();
      }
    });
    tiktokLiveConnection.on('error', err => {
      console.warn('TikTok Live connection error:', err && err.message ? err.message : err);
    });
    tiktokLiveConnection.on('disconnected', () => {
      gameState.tiktok.isConnected = false;
      gameState.tiktok.viewerCount = 0;
      broadcastState();
      logEvent('system', 'Đã ngắt kết nối TikTok Live');
    });

  } catch (err) {
    gameState.tiktok.isConnected = false;
    gameState.tiktok.viewerCount = 0;
    gameState.tiktok.lastError = err.message;
    broadcastState();
  }
}

function disconnectTikTok() {
  if (tiktokLiveConnection) {
    try { tiktokLiveConnection.disconnect(); } catch (e) {}
    tiktokLiveConnection = null;
  }
  gameState.tiktok.isConnected = false;
  gameState.tiktok.viewerCount = 0;
  broadcastState();
  logEvent('system', 'Đã dừng kết nối TikTok Live');
}

// ==========================================
// GAME EVENT LOGGING
// ==========================================
function logEvent(type, text, meta = {}) {
  const event = {
    id: Date.now() + Math.random().toString(36).substring(2, 6),
    time: new Date().toLocaleTimeString('th-TH'),
    type,
    text,
    meta
  };
  gameState.recentEvents.unshift(event);
  if (gameState.recentEvents.length > 50) gameState.recentEvents.pop();
  io.emit('new_event', event);
}

// ==========================================
// FIGHTER REGISTRATION & COMBAT LOGIC
// ==========================================
function spokenName(nickname, id = '', fallback = 'võ sĩ') {
  const normalize = value => Array.from(String(value ?? '').normalize('NFKC')
    .replace(/[^\p{Script=Latin}\p{M}\p{Nd}]+/gu, ' ').trim()).slice(0, 36).join('').trim();
  const label = normalize(nickname);
  return /[\p{Script=Latin}\p{Nd}]/u.test(label) ? label : normalize(id) || fallback;
}

function spawnFighter(uniqueId, nickname, avatar, forceRevive = false, isBot = false) {
  if (typeof uniqueId !== 'string' || !uniqueId) return null;
  const existing = gameState.fighters[uniqueId];
  if (!existing && roster.has(uniqueId)) return null;

  // If already alive and not reviving, just update active
  if (existing && existing.alive && !forceRevive) {
    existing.lastActive = Date.now();
    return existing;
  }

  // Choose team/color based on count
  const colors = ['#f43f5e', '#38bdf8', '#fbbf24', '#a855f7', '#10b981', '#f97316'];
  const paletteIdx = (existing?.palette ?? roster.size) % colors.length;
  const assignedColor = colors[paletteIdx];

  const fighter = {
    id: uniqueId,
    isBot: existing?.isBot ?? isBot,
    announceJoin: !existing && !isBot,
    nickname: String(nickname || uniqueId).trim().slice(0, 100) || uniqueId,
    avatar: avatar || '/assets/avatar-1.svg',
    hp: 100,
    maxHp: 100,
    combatHp: 100,
    color: assignedColor,
    palette: paletteIdx, // 0 to 5 for Fighter: Blaze pixel sprite palettes
    weapon: 'none',       // 'none', 'sword', 'club', 'giant_glove'
    hasShield: false,
    speedBoost: 1,
    kills: 0,
    alive: true,
    lastActive: Date.now(),
    buffLevel: 0
  };

  const onFloor = Object.keys(gameState.fighters).length;
  const hasQueue = roster.size > onFloor;
  roster.set(uniqueId, fighter);
  if (!existing && (bracket || hasQueue || gameState.status === 'ROUND_END' || onFloor >= ARENA_LIMIT)) {
    if (roster.size === ARENA_LIMIT + 1) {
      logEvent('system', 'Sàn đã đủ 100 võ sĩ. Người vào sau sẽ thi đấu ở bảng kế tiếp.');
    }
    broadcastState();
    return null;
  }
  gameState.fighters[uniqueId] = fighter;

  if (gameState.status === 'WAITING') {
    gameState.status = 'FIGHTING';
  }

  // Tell client to spawn fighter with drop-in physics
  io.emit('spawn_fighter', fighter);
  const name = spokenName(fighter.nickname, isBot ? '' : uniqueId);
  if (fighter.announceJoin) {
    mc.say('join', name);
    fighter.announceJoin = false;
  } else if (forceRevive) {
    mc.say('normal', `${name} đã trở lại sàn!`);
  }

  if (forceRevive) {
    logEvent('game', `✨ ${nickname} đã hồi sinh và trở lại đấu trường!`, { avatar });
  } else {
    logEvent('game', `🥊 ${nickname} đã gia nhập đấu trường!`, { avatar });
  }

  broadcastState();
  return fighter;
}

// Helper: Extract user data safely across different connector payload shapes
function extractTikTokUser(data) {
  const username = data.uniqueId || (data.user && (data.user.uniqueId || data.user.secUid)) || 'viewer';
  const nickname = data.nickname || (data.user && data.user.nickname) || username;
  let avatar = data.profilePictureUrl || '';
  if (!avatar && data.user) {
    if (typeof data.user.profilePictureUrl === 'string') {
      avatar = data.user.profilePictureUrl;
    } else if (data.user.avatarThumb && Array.isArray(data.user.avatarThumb.urlList)) {
      avatar = data.user.avatarThumb.urlList[0] || '';
    }
  }
  return { username, nickname, avatar };
}

// 1. Handle Chat ("เข้า" หรือ "JOIN")
function handleChat(data) {
  const { username, nickname, avatar } = extractTikTokUser(data);
  const comment = (data.content || data.comment || '').trim();
  const commentLower = comment.toLowerCase();

  if (commentLower === 'เข้า' || ['join', 'vao', 'vào', 'tham gia'].includes(commentLower) || commentLower === 'ลงสนาม' || commentLower === 'สู้' || commentLower === '1') {
    spawnFighter(username, nickname, avatar);
    return;
  }

  // Floating chat bubble over fighter head
  io.emit('chat_bubble', { username, nickname, avatar, comment });
  logEvent('chat', `${nickname}: "${comment}"`, { avatar });
}

// 2. Handle Likes (เคาะจอ 30 ครั้ง = +พลัง/ฮีล)
function handleLike(data) {
  const count = data.likeCount || 1;
  gameState.tiktok.likeCount += count;

  const { username } = extractTikTokUser(data);
  if (username && gameState.fighters[username]) {
    const fighter = gameState.fighters[username];
    if (fighter.alive) {
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + (count * 0.5));
      io.emit('fighter_heal', { id: username, hp: fighter.hp });
    }
  }

  io.emit('like_burst', { count });
}

// 3. Handle Gifts (หัวใจหลักของระบบมวยวัด)
function handleGift(data) {
  if (Number(data.giftType) === 1 && data.repeatEnd === false) return;
  const { username, nickname, avatar } = extractTikTokUser(data);
  applyGift(username, nickname, avatar, data);
}

function applyGift(username, nickname, avatar, data) {
  const giftName = data.giftName || (data.gift && data.gift.giftName) || (data.extendedGiftInfo && data.extendedGiftInfo.name) || data.describe || 'Gift';
  const rawDiamonds = data.diamondCount || (data.extendedGiftInfo && data.extendedGiftInfo.diamond_count) || (data.gift && data.gift.diamond_count) || data.comboCount || 1;
  const diamondCount = rawDiamonds * (data.repeatCount || (data.gift && data.gift.repeat_count) || 1);

  let fighter = gameState.fighters[username];
  if (gameState.status === 'ROUND_END') {
    if (!roster.has(username)) spawnFighter(username, nickname, avatar, true, data.isBot === true);
    queueGift(username, giftName, diamondCount);
    return;
  }

  // ถ้าตายอยู่ -> tặngของขวัญอะไรก็ได้ (เช่น กุหลาบ 1 💎) = ฟื้นชีพทันที!
  if (!fighter || !fighter.alive) {
    fighter = spawnFighter(username, nickname, avatar, true, data.isBot === true);
    if (!fighter) {
      queueGift(username, giftName, diamondCount);
      return;
    }
  }

  // Tier 1: Tăng máuเลือด & พลังหมัด (1-4 💎)
  if (diamondCount >= 1 && diamondCount < 5) {
    fighter.hp = Math.min(fighter.maxHp + 30, fighter.hp + 40);
    fighter.buffLevel += 1;
    io.emit('fighter_buff', { id: username, type: 'hp', hp: fighter.hp });
    logEvent('gift', `🩸 ${nickname} tặng ${giftName} hồi 40 máu!`, { avatar });
  }
  // Tier 2: เสกVũ khí (5-29 💎)
  else if (diamondCount >= 5 && diamondCount < 30) {
    fighter.weapon = 'sword';
    io.emit('fighter_weapon', { id: username, weapon: 'sword' });
    logEvent('gift', `⚔️ ${nickname} tặng ${giftName} triệu hồi kiếm tăng sát thương!`, { avatar });
  }
  // Tier 3: อุปกรณ์/โล่สะท้อน (30-99 💎)
  else if (diamondCount >= 30 && diamondCount < 100) {
    fighter.hasShield = true;
    fighter.maxHp += 50;
    fighter.hp = fighter.maxHp;
    io.emit('fighter_shield', { id: username });
    logEvent('gift', `🛡️ ${nickname} tặng ${giftName} nhận khiên phản đòn!`, { avatar });
  }
  // Tier 4: สกิลระเบิดคลื่นพลังผลักรอบตัว (100-299 💎)
  else if (diamondCount >= 100 && diamondCount < 300) {
    io.emit('fighter_shockwave', { id: username });
    mc.say('special', `${spokenName(nickname, fighter.isBot ? '' : username)} tung sóng năng lượng!`);
    logEvent('gift', `🔥 ${nickname} tặng ${giftName} tung sóng năng lượng đẩy lùi đối thủ!`, { avatar });
  }
  // Tier 5: Tuyệt chiêuเมท ฟ้าผ่า/ทุบทั้งสนาม (300-999 💎)
  else if (diamondCount >= 300 && diamondCount < 1000) {
    fighter.maxHp = Math.max(fighter.maxHp, 160);
    fighter.hp = fighter.maxHp; // ฟื้นเลือดเต็มหลอดทันที
    fighter.hasShield = true;   // ได้รับโล่พลังงานอมตะชั่วคราว
    fighter.buffLevel += 2;
    io.emit('fighter_ultimate', { id: username, nickname, avatar });
    mc.say('special', `${spokenName(nickname, fighter.isBot ? '' : username)} tung tuyệt chiêu plasma!`);
    logEvent('gift', `🚀 ${nickname} tặng ${giftName} tung tuyệt chiêu plasma quét sạch bốn hướng!`, { avatar });
  }
  // Tier 6: มหาบอสยักษ์ไททัน (1000+ 💎)
  else if (diamondCount >= 1000) {
    fighter.maxHp = 999;
    fighter.hp = 999;
    fighter.weapon = 'giant_glove';
    fighter.hasShield = true;
    fighter.buffLevel += 5;
    io.emit('fighter_boss', { id: username, nickname, avatar });
    mc.say('special', `${spokenName(nickname, fighter.isBot ? '' : username)} đã hóa thành Titan!`);
    logEvent('gift', `👹 ${nickname} tặng ${giftName} (1000+💎) hóa thành Titan làm rung chuyển đấu trường!`, { avatar });
  }

  broadcastState();
}

function queueGift(username, giftName, diamondCount) {
  if (!roster.has(username)) return;
  const gifts = deferredGifts.get(username) || [];
  gifts.push({giftName, diamondCount});
  deferredGifts.set(username, gifts);
}

// 4. Handle Follow & Share
function handleFollow(data) {
  const { username, nickname } = extractTikTokUser(data);
  if (username && gameState.fighters[username]) {
    gameState.fighters[username].hasShield = true;
    io.emit('fighter_shield', { id: username });
    logEvent('game', `➕ ${nickname} đã theo dõi và nhận khiên bảo vệ!`);
  }
}

function handleShare(data) {
  const { username, nickname } = extractTikTokUser(data);
  if (username && gameState.fighters[username]) {
    gameState.fighters[username].speedBoost = 1.6;
    io.emit('fighter_speed', { id: username, speed: 1.6 });
    logEvent('game', `🔗 ${nickname} đã chia sẻ livestream và được tăng tốc!`);
  }
}

// ==========================================
// MATCH LOOP & ROUND CONTROLLER
// ==========================================
setInterval(() => {
  if (gameState.status === 'FIGHTING') {
    gameState.timeLeft -= 1;
    const fighters = Object.values(gameState.fighters);
    const alive = fighters.filter(fighter => fighter.alive);
    if ((alive.length <= 1 && fighters.length >= 2) || gameState.timeLeft <= 0) {
      alive.sort((a, b) => b.kills - a.kills || b.combatHp - a.combatHp);
      endRound(alive[0] || null);
    }
    broadcastState();
  } else if (gameState.status === 'ROUND_END') {
    gameState.nextRoundCountdown -= 1;
    if (gameState.nextRoundCountdown <= 0) startNewRound();
    broadcastState();
  }
}, 1000);

function groupLineups(fighters) {
  const count = Math.ceil(fighters.length / ARENA_LIMIT);
  const size = Math.ceil(fighters.length / count);
  const groups = [];
  for (let i = 0; i < fighters.length; i += size) {
    groups.push(fighters.slice(i, i + size).map(fighter => fighter.id));
  }
  return groups;
}

function endRound(winner) {
  if (gameState.status !== 'FIGHTING') return;
  gameState.status = 'ROUND_END';
  gameState.nextRoundCountdown = 5;
  if (!bracket && roster.size > ARENA_LIMIT) {
    const waiting = Array.from(roster.values()).filter(fighter => !gameState.fighters[fighter.id]);
    bracket = {phase: 'groups', index: 0, groups: [Object.keys(gameState.fighters), ...groupLineups(waiting)], finalists: []};
  }
  const group = bracket?.phase === 'groups';
  const label = group ? `bảng ${bracket.index + 1}` : bracket ? 'chung kết' : `vòng ${gameState.roundNumber}`;

  if (winner) {
    gameState.lastWinner = {id: winner.id, nickname: winner.nickname, avatar: winner.avatar,
      kills: winner.kills || 0, round: gameState.roundNumber, label};
    if (group) {
      bracket.finalists.push(winner.id);
    } else {
      const entry = gameState.leaderboard.find(item => item.nickname === winner.nickname);
      if (entry) {
        entry.wins += 1;
        entry.kills += winner.kills;
      } else {
        gameState.leaderboard.push({nickname: winner.nickname, avatar: winner.avatar, wins: 1, kills: winner.kills});
      }
      gameState.leaderboard.sort((a, b) => (b.wins * 100 + b.kills) - (a.wins * 100 + a.kills));
      gameState.leaderboard.length = Math.min(5, gameState.leaderboard.length);
    }
    logEvent('game', `🏆 ${winner.nickname} thắng ${label}, hạ ${winner.kills} đối thủ!`);
    const name = spokenName(winner.nickname, winner.isBot ? '' : winner.id);
    mc.say('victory', `${name} thắng ${label}!`);
    io.emit('round_winner', gameState.lastWinner);
  } else {
    gameState.lastWinner = null;
    logEvent('game', `⌛ ${label} kết thúc với kết quả hòa.`);
    io.emit('round_draw');
    mc.say('victory', `${label} kết thúc với kết quả hòa!`);
  }

  broadcastState();
}

function nextLineup() {
  if (bracket?.phase === 'groups') {
    while (++bracket.index < bracket.groups.length) {
      const group = bracket.groups[bracket.index].filter(id => roster.has(id));
      if (group.length > 1) return group;
      if (group.length === 1) {
        bracket.finalists.push(group[0]);
        logEvent('game', `${roster.get(group[0]).nickname} vào chung kết vì bảng chỉ có một võ sĩ.`);
      }
    }
    const finalists = bracket.finalists.map(id => roster.get(id)).filter(Boolean);
    if (finalists.length > ARENA_LIMIT) {
      const groups = groupLineups(finalists);
      bracket = {phase: 'groups', index: 0, groups, finalists: []};
      return groups[0];
    }
    if (finalists.length) {
      bracket.phase = 'final';
      return finalists.map(fighter => fighter.id);
    }
  }
  const lineup = Array.from(roster.values());
  if (lineup.length <= ARENA_LIMIT) {
    bracket = null;
    return lineup.map(fighter => fighter.id);
  }
  const groups = groupLineups(lineup);
  bracket = {phase: 'groups', index: 0, groups, finalists: []};
  return groups[0];
}

function startNewRound() {
  const lineup = nextLineup();
  gameState.fighters = Object.create(null);
  gameState.timeLeft = ROUND_TIME_LIMIT;
  gameState.lastWinner = null;
  matchId++;
  if (!lineup.length) {
    gameState.status = 'WAITING';
    broadcastState();
    return;
  }
  gameState.roundNumber += 1;
  gameState.status = 'FIGHTING';
  for (const id of lineup) {
    const fighter = roster.get(id);
    Object.assign(fighter, {alive: true, hp: 100, maxHp: 100, combatHp: 100, kills: 0,
      weapon: 'none', hasShield: false, speedBoost: 1, buffLevel: 0});
    gameState.fighters[id] = fighter;
  }
  io.emit('new_round_started', {roundNumber: gameState.roundNumber, matchId, fighters: gameState.fighters});
  for (const id of lineup) {
    const entrant = gameState.fighters[id];
    if (entrant.announceJoin) {
      mc.say('join', spokenName(entrant.nickname, id));
      entrant.announceJoin = false;
    }
    const gifts = deferredGifts.get(id);
    if (!gifts) continue;
    deferredGifts.delete(id);
    const fighter = gameState.fighters[id];
    for (const gift of gifts) applyGift(id, fighter.nickname, fighter.avatar, gift);
  }
  if (bracket?.phase === 'final' && lineup.length === 1) {
    endRound(gameState.fighters[lineup[0]]);
    return;
  }
  const label = bracket?.phase === 'groups' ? `Bảng ${bracket.index + 1}` :
    bracket ? 'Chung kết' : `Vòng ${gameState.roundNumber}`;
  logEvent('game', `🔔 ${label} bắt đầu!`);
  mc.say('normal', `${label} bắt đầu!`);
  broadcastState();
}

function broadcastState() {
  const send = () => {
    stateTimer = undefined;
    lastStateAt = Date.now();
    io.emit('state_update', arenaState());
  };
  if (stateTimer) return;
  const delay = 100 - (Date.now() - lastStateAt);
  if (delay > 0) stateTimer = setTimeout(send, delay);
  else send();
}

function removeBots() {
  let removed = 0;
  for (const [id, fighter] of roster) {
    if (!fighter.isBot) continue;
    removed++;
    roster.delete(id);
    deferredGifts.delete(id);
    delete gameState.fighters[id];
  }
  if (!removed) return;
  io.emit('bots_removed');
  if (!Object.keys(gameState.fighters).length) {
    if (roster.size) startNewRound();
    else {
      bracket = null;
      gameState.status = 'WAITING';
      gameState.timeLeft = ROUND_TIME_LIMIT;
      gameState.lastWinner = null;
    }
  }
  logEvent('system', `Đã xóa ${removed} bot.`);
  broadcastState();
}

// ==========================================
// SOCKET.IO EVENTS & ADMIN SIMULATOR
// ==========================================
io.on('connection', socket => {
  socket.emit('state_update', arenaState());
  socket.emit('mc_voice_catalog', voiceCatalog.presets);
  socket.emit('arena_settings', settings);
  socket.data.arenaVisible = socket.handshake.auth?.visible !== false;
  function selectRenderer() {
    const clients = io.sockets.sockets;
    const current = clients.get(combatRenderer);
    if (current?.data.arenaVisible) return;
    const next = Array.from(clients.values()).find(client => client.data.arenaVisible) ||
      current || clients.values().next().value;
    if (next?.id === combatRenderer) return;
    current?.emit('combat_authority', false);
    combatRenderer = next?.id || null;
    next?.emit('combat_authority', true);
  }
  selectRenderer();
  socket.on('disconnect', selectRenderer);
  socket.on('combat_visibility', visible => {
    if (typeof visible !== 'boolean') return;
    socket.data.arenaVisible = visible;
    selectRenderer();
  });
  socket.on('arena_settings', values => {
    updateSettings(values);
    io.emit('arena_settings', settings);
    if (settingsFile) {
      try {
        fs.writeFileSync(settingsFile + '.tmp', JSON.stringify(settings), 'utf8');
        fs.renameSync(settingsFile + '.tmp', settingsFile);
      } catch (error) { console.warn('Không lưu được cài đặt ARENA LIVE:', error.message); }
    }
  });
  socket.emit('mc_status', mc.snapshot());
  socket.on('mc_set_enabled', enabled => mc.setEnabled(enabled));

  socket.on('tiktok_connect', username => connectToTikTok(username));
  socket.on('tiktok_disconnect', () => disconnectTikTok());

  // Knockout notification from client physics engine
  socket.on('fighter_knocked_out', payload => {
    if (socket.id !== combatRenderer || !payload || payload.matchId !== matchId || gameState.status !== 'FIGHTING') return;
    const victim = gameState.fighters[payload.victimId];
    if (!victim || !victim.alive) return;
    victim.alive = false;
    victim.hp = 0;
    victim.combatHp = 0;
    logEvent('game', `💀 ${victim.nickname} đã bị hạ gục! (Tặng hoa hồng để hồi sinh)`, { avatar: victim.avatar });
    mc.say('ko', spokenName(victim.nickname, victim.isBot ? '' : victim.id));

    if (payload.attackerId && payload.attackerId !== payload.victimId && gameState.fighters[payload.attackerId]) {
      gameState.fighters[payload.attackerId].kills += 1;
    }

    const fighters = Object.values(gameState.fighters);
    const remaining = fighters.filter(fighter => fighter.alive);
    if (fighters.length >= 2 && remaining.length <= 1) {
      const endingMatchId = matchId;
      setTimeout(() => {
        if (endingMatchId !== matchId || gameState.status !== 'FIGHTING') return;
        const lineup = Object.values(gameState.fighters);
        const alive = lineup.filter(fighter => fighter.alive);
        if (lineup.length >= 2 && alive.length <= 1) endRound(alive[0] || null);
      }, 90);
    }
    broadcastState();
  });

  socket.on('combat_snapshot', payload => {
    if (socket.id !== combatRenderer || payload?.matchId !== matchId ||
        gameState.status !== 'FIGHTING' || !Array.isArray(payload.fighters)) return;
    const frame = [];
    for (const item of payload.fighters.slice(0, ARENA_LIMIT)) {
      if (!Array.isArray(item) || typeof item[0] !== 'string') continue;
      const [id, x, y, hp, pose, animationFrame, facingLeft] = item;
      const fighter = gameState.fighters[id];
      if (!fighter || ![x, y, hp, pose, animationFrame].every(Number.isFinite)) continue;
      fighter.combatHp = Math.max(0, hp);
      frame.push([id, x, y, hp, pose, animationFrame, facingLeft === true]);
    }
    socket.broadcast.volatile.emit('combat_snapshot', {matchId, fighters: frame});
  });

  socket.on('sim_remove_bots', removeBots);

  // Simulator Events for Testing
  const botPresets = [
    { nickname: 'Anh Hùng', avatar: '/assets/avatar-1.svg' },
    { nickname: 'Minh Long', avatar: '/assets/avatar-2.svg' },
    { nickname: 'KOJiji', avatar: '/assets/avatar-3.svg' },
    { nickname: 'Thanh Phong', avatar: '/assets/avatar-4.svg' },
    { nickname: 'Tiểu Võ', avatar: '/assets/avatar-5.svg' },
    { nickname: 'Hắc Long', avatar: '/assets/avatar-6.svg' }
  ];

  socket.on('sim_join', (payload) => {
    const preset = botPresets[Math.floor(Math.random() * botPresets.length)];
    const randName = payload?.nickname || preset.nickname;
    const randId = payload?.username || 'bot_' + randomUUID();
    const randAvatar = payload?.avatar || preset.avatar;
    spawnFighter(randId, randName, randAvatar, false, !payload?.username);
  });

  socket.on('local_named_join', (nickname, reply) => {
    const name = typeof nickname === 'string' ? Array.from(nickname.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()).slice(0, 80).join('') : '';
    if (!name) {
      if (typeof reply === 'function') reply({error: 'Nhập tên võ sĩ trước.'});
      return;
    }
    const id = 'local_' + randomUUID();
    const fighter = spawnFighter(id, name, '/assets/avatar-1.svg');
    if (typeof reply === 'function') reply({waiting: !fighter});
  });
  socket.on('mc_preview_voice', (id, reply) => {
    const status = mc.snapshot();
    const error = !voiceById.has(id) ? 'Giọng VieNeu không hợp lệ.' :
      !status.ready ? 'VieNeu chưa có mô hình trên máy.' : !status.enabled || settings.mcVolume === 0 ?
        'Bật MC và tăng âm lượng để nghe thử.' : null;
    if (!error) mc.say('preview', `Xin chào, ${id} đã sẵn sàng bình luận đấu trường!`, id);
    if (typeof reply === 'function') reply({error});
  });

  socket.on('mc_test_name', (value, reply) => {
    const name = typeof value === 'string' ? spokenName(value, '', '') : '';
    const status = mc.snapshot();
    const error = !name ? 'Nhập tên có chữ hoặc số để MC đọc.' :
      !status.ready ? 'VieNeu chưa có mô hình trên máy.' : !status.enabled || settings.mcVolume === 0 ?
        'Bật MC và tăng âm lượng để nghe thử.' : null;
    if (!error) mc.say('name', name);
    if (typeof reply === 'function') reply({error});
  });

  socket.on('sim_spawn_bots', () => {
    for (const bot of botPresets.slice(0, 5)) {
      spawnFighter('bot_' + randomUUID(), bot.nickname, bot.avatar, false, true);
    }
  });

  socket.on('sim_like', () => {
    const alive = Object.values(gameState.fighters).filter(f => f.alive);
    const f = alive[Math.floor(Math.random() * alive.length)];
    if (f) handleLike({uniqueId: f.id, likeCount: 30});
    else handleLike({likeCount: 30});
    broadcastState();
  });

  socket.on('sim_follow', () => {
    const keys = Object.keys(gameState.fighters);
    if (keys.length > 0) {
      const randId = keys[Math.floor(Math.random() * keys.length)];
      handleFollow({ uniqueId: randId, nickname: gameState.fighters[randId].nickname });
    }
  });

  socket.on('sim_share', () => {
    const keys = Object.keys(gameState.fighters);
    if (keys.length > 0) {
      const randId = keys[Math.floor(Math.random() * keys.length)];
      handleShare({ uniqueId: randId, nickname: gameState.fighters[randId].nickname });
    }
  });

  socket.on('sim_gift', (payload) => {
    const keys = Object.keys(gameState.fighters);
    const targetId = keys.length > 0 ? keys[Math.floor(Math.random() * keys.length)] : 'fighter_test';
    const target = gameState.fighters[targetId] || { nickname: 'Võ sĩ bí ẩn', avatar: '/assets/avatar-1.svg' };

    handleGift({
      uniqueId: targetId,
      isBot: !keys.length,
      nickname: target.nickname,
      profilePictureUrl: target.avatar,
      giftName: payload?.giftName || 'Rose',
      diamondCount: payload?.diamonds || 1,
      repeatCount: 1
    });
  });

  socket.on('sim_reset_round', () => {
    gameState.roundNumber = 1;
    roster.clear();
    deferredGifts.clear();
    bracket = null;
    matchId++;
    mc.clear();
    gameState.fighters = Object.create(null);
    gameState.status = 'WAITING';
    gameState.timeLeft = ROUND_TIME_LIMIT;
    gameState.lastWinner = null;
    broadcastState();
    io.emit('new_round_started', {
      roundNumber: gameState.roundNumber,
      matchId,
      fighters: gameState.fighters
    });
    logEvent('system', '🔄 Đã đặt lại trận đấu, bắt đầu vòng 1');
  });

  socket.on('sim_force_win', () => {
    const alive = Object.values(gameState.fighters).find(f => f.alive);
    if (alive && gameState.status === 'FIGHTING') endRound(alive);
  });
});

server.on('error', err => {
  console.error(err.message);
  process.exit(1);
});

server.listen(PORT, process.env.HOST || '127.0.0.1', () => {
  console.log(`====================================================`);
  console.log(`🥊 ĐẤU TRƯỜNG SINH TỬ ĐÃ SẴN SÀNG!`);
  console.log(`🌐 Stream & Admin: http://localhost:${PORT}`);
  console.log(`====================================================`);
});
