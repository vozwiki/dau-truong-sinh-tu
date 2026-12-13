const {randomUUID} = require('node:crypto');
const {defaults} = require('./voices.json');
const VOICES = [defaults.male, defaults.female];
const LIFETIME = {victory: 10000, ko: 6000, special: 6000, preview: 12000, name: 12000, join: 20000, normal: 4500};
const MAX_WAITING_NAMES = 24;
const JOIN_WINDOW = 200;
const SPEECH_GAP = 600;
const KO_WINDOW = 900;

function createCommentary(io, url, backend, token, getVolume = () => 100, getVoices = () => VOICES) {
  const pending = new Map();
  const arrivals = [];
  let enabled = Boolean(url);
  let speaking = null;
  let active = null;
  let error = false;
  let voiceIndex = 0;
  let lastNormal = 0;
  let nextSpeechAt = 0;
  let timer;

  const snapshot = () => ({ready: Boolean(url), enabled, speaking, backend, error});
  const publish = () => io.emit('mc_status', snapshot());
  const clean = (text, limit = 180) => Array.from(String(text).replace(/[\u0000-\u001f\u007f]/g, ' ').trim()).slice(0, limit).join('');

  function clear() {
    pending.clear();
    arrivals.length = 0;
    clearTimeout(timer);
  }

  function setEnabled(value) {
    if (!url || typeof value !== 'boolean') return;
    enabled = value;
    if (!enabled) clear();
    error = false;
    publish();
  }

  function say(kind, text, voice) {
    if (kind === 'victory' && active?.kind === 'ko') cancelKnockout(active.id);
    if (!enabled || (!LIFETIME[kind]) || (kind !== 'victory' && kind !== 'join' && kind !== 'name' && kind !== 'preview' && pending.has('victory'))) return;
    const now = Date.now();
    text = clean(text, kind === 'ko' ? 36 : 180);
    if (!text) return;
    if (kind === 'join') {
      if (arrivals.length >= MAX_WAITING_NAMES) arrivals.shift();
      arrivals.push({text, due: now + JOIN_WINDOW, expires: now + LIFETIME.join});
      schedule();
      return;
    }
    if (kind === 'normal') {
      if (now - lastNormal < 3500 || pending.size || arrivals.length) return;
      lastNormal = now;
    }

    let due = now;
    if (kind === 'ko') {
      const recent = pending.get('ko');
      if (recent && recent.expires > now) {
        recent.count++;
        recent.text = text;
        return;
      }
      due += KO_WINDOW;
    }
    if (kind === 'victory') {
      for (const category of ['ko', 'special', 'normal']) pending.delete(category);
    } else if (kind !== 'normal') {
      pending.delete('normal');
    }
    pending.set(kind, {kind, text, voice, due, expires: now + LIFETIME[kind], count: 1});
    schedule();
  }

  function cancelKnockout(id) {
    fetch(new URL('/cancel', url), {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Arena-MC-Token': token},
      body: JSON.stringify({id}),
      signal: AbortSignal.timeout(2000)
    }).then(result => {
      if (!result.ok) throw new Error('VieNeu HTTP ' + result.status);
    }).catch(err => console.error('Không dừng được câu hạ gục:', err.message));
  }

  function schedule() {
    clearTimeout(timer);
    if (!enabled || speaking) return;
    const now = Date.now();
    while (arrivals[0]?.expires <= now) arrivals.shift();
    for (const [kind, item] of pending) {
      if (item.expires <= now) pending.delete(kind);
    }
    const arrivalsItem = arrivals[0] && {kind: 'join', due: arrivals[0].due};
    const byPriority = Object.keys(LIFETIME).map(kind => kind === 'join' ? arrivalsItem : pending.get(kind)).filter(Boolean);
    if (!byPriority.length) return;

    let item = byPriority.find(candidate => candidate.due <= now);
    if (!item || now < nextSpeechAt) {
      const earliest = Math.min(...byPriority.map(candidate => candidate.due));
      timer = setTimeout(schedule, Math.max(1, nextSpeechAt - now, earliest - now));
      return;
    }
    if (item.kind === 'join') {
      const names = arrivals.splice(0, 3);
      item = {kind: 'join', text: `Mời ${names.map(row => row.text).join(', ')} vào sàn!`, expires: names[0].expires};
    } else {
      pending.delete(item.kind);
    }
    void play(item);
  }

  async function play(item) {
    const text = item.kind === 'name' ? `Xin chào ${item.text}!` : item.kind !== 'ko' ? item.text :
      item.count === 1 ? `${item.text} đã bị hạ!` : `${item.count} võ sĩ vừa bị hạ!`;
    const voice = item.voice || getVoices()[voiceIndex];
    active = {kind: item.kind, id: randomUUID()};
    speaking = voice;
    error = false;
    publish();
    try {
      const result = await fetch(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', 'X-Arena-MC-Token': token},
        body: JSON.stringify({id: active.id, text, voice, volume: getVolume(), expires: item.expires}),
        signal: AbortSignal.timeout(45000)
      });
      if (!result.ok) throw new Error('VieNeu HTTP ' + result.status);
      backend = result.headers.get('x-arena-backend') || backend;
      const played = result.headers.get('x-arena-played');
      if (played !== '0' && !item.voice) voiceIndex = (voiceIndex + 1) % VOICES.length;
      if (played !== '0' && played !== 'partial') nextSpeechAt = Date.now() + SPEECH_GAP;
    } catch (err) {
      error = true;
      console.error('VieNeu:', err.message);
    } finally {
      active = null;
      speaking = null;
      publish();
      schedule();
    }
  }

  return {say, clear, setEnabled, snapshot};
}

module.exports = {createCommentary};
