// ===== 1. API KEY & MODELS =====
let API_KEY = localStorage.getItem('jarvis_key');
if (!API_KEY) {
  API_KEY = prompt('Enter your Gemini API Key:');
  if (API_KEY) localStorage.setItem('jarvis_key', API_KEY.trim());
}
const MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest"];

// ===== 2. MEMORY & DOM =====
let MEMORY = JSON.parse(localStorage.getItem('jarvis_memory') || '[]');
function saveMemory() { localStorage.setItem('jarvis_memory', JSON.stringify(MEMORY)); }

const chat = document.getElementById('chat');
const input = document.getElementById('msg');
const micBtn = document.getElementById('mic-btn');
const clearBtn = document.getElementById('clear-btn');
const camBtn = document.getElementById('cam-btn');
const imgInput = document.getElementById('img-input');
const wakeBtn = document.getElementById('wake-btn');
const coreOrb = document.getElementById('core-orb');
const coreStatus = document.getElementById('core-status');

MEMORY.forEach(m => add((m.role === 'user' ? 'YOU: ' : 'J.A.R.V.I.S: ') + m.text, m.role === 'user' ? 'user' : 'ai'));

function setOrbState(state) {
  coreOrb.classList.remove('listening', 'thinking');
  if (state === 'LISTENING') { coreOrb.classList.add('listening'); coreStatus.innerText = 'LISTENING...'; }
  else if (state === 'THINKING') { coreOrb.classList.add('thinking'); coreStatus.innerText = 'PROCESSING...'; }
  else { coreStatus.innerText = 'SYSTEM READY'; }
}

// ===== 3. TOOLS (THE HANDS) =====
async function handleTools(text) {
  const t = text.toLowerCase().trim();

  // Time & Date
  if (/\b(time|date)\b/.test(t)) {
    return 'Current time is ' + new Date().toLocaleTimeString() + ' on ' + new Date().toLocaleDateString() + ', Boss.';
  }

  // Weather
  if (t.includes('weather')) {
    return await new Promise(res => {
      navigator.geolocation.getCurrentPosition(async p => {
        try {
          const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.coords.latitude}&longitude=${p.coords.longitude}&current_weather=true`);
          const d = await r.json();
          res(`It is currently ${d.current_weather.temperature}°C, Boss.`);
        } catch (e) { res('Weather service unavailable, Boss.'); }
      }, () => res('Please allow Location permission for weather, Boss.'));
    });
  }

  // Timer
  const m = t.match(/(\d+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)/i);
  if (t.includes('timer') && m) {
    const amount = parseInt(m[1]);
    const unit = m[2].toLowerCase();
    const factor = /^h/.test(unit) ? 3600000 : /^s/.test(unit) ? 1000 : 60000;
    setTimeout(() => {
      const alertMsg = `Timer complete! ${amount} ${unit} are up, Boss.`;
      add('J.A.R.V.I.S: ' + alertMsg, 'ai');
      speak(alertMsg);
    }, amount * factor);
    return `Timer set for ${amount} ${unit}, Boss.`;
  }

  // Telugu Translate
  if (t.startsWith('translate ')) {
    const q = text.replace(/^translate\s+/i, '').trim();
    try {
      const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) + '&langpair=en|te');
      const d = await r.json();
      return 'In Telugu: ' + d.responseData.translatedText;
    } catch (e) { return 'Translation failed, Boss.'; }
  }

  // Open Websites / YouTube
  if (t.startsWith('play ') || t.startsWith('youtube ')) {
    const q = text.replace(/^(play|youtube)\s+/i, '').trim();
    window.open('https://www.youtube.com/results?search_query=' + encodeURIComponent(q), '_blank');
    return 'Searching YouTube for ' + q + ', Boss.';
  }
  if (t === 'open google') { window.open('https://google.com', '_blank'); return 'Opening Google, Boss.'; }
  if (t === 'open youtube') { window.open('https://youtube.com', '_blank'); return 'Opening YouTube, Boss.'; }

  // Crypto Price
  if (t.includes('bitcoin') || t.includes('crypto')) {
    try {
      const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,inr');
      const d = await r.json();
      return `Bitcoin is $${d.bitcoin.usd} (₹${d.bitcoin.inr}), Boss.`;
    } catch (e) { return 'Could not fetch crypto price, Boss.'; }
  }

  // Password Generator
  if (t.includes('password')) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*';
    let pass = '';
    for (let i = 0; i < 14; i++) pass += chars[Math.floor(Math.random() * chars.length)];
    return 'Generated secure password: ' + pass;
  }

  return null;
}

// ===== 4. AGENT MODE =====
async function runAgent(goal) {
  add('J.A.R.V.I.S: Agent Mode activated. Gathering live intelligence...', 'ai');
  const timeInfo = await handleTools('time');
  const weatherInfo = await handleTools('weather');
  const cryptoInfo = await handleTools('bitcoin');
  const prompt = `User Goal: "${goal}". Live Sensor Data: [${timeInfo} | ${weatherInfo} | ${cryptoInfo}]. Give a crisp, smart JARVIS briefing or plan.`;
  return await callGemini(prompt);
}

// ===== 5. GEMINI BRAIN =====
async function callGemini(p) {
  if (!API_KEY) throw new Error('API Key missing. Clear site data and re-enter key.');
  const contents = MEMORY.slice(-12).map(m => ({ role: m.role, parts: [{ text: m.text }] }));
  contents.push({ role: 'user', parts: [{ text: p }] });

  let lastErr;
  for (const m of MODELS) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: 'You are J.A.R.V.I.S, a concise, intelligent personal AI assistant. Address the user as Boss.' }] },
          contents
        })
      });
      const data = await res.json();
      if (data.error) { lastErr = new Error(data.error.message); continue; }
      return data.candidates[0].content.parts[0].text;
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

async function processCommand(p) {
  setOrbState('THINKING');
  add('J.A.R.V.I.S: Thinking...', 'ai');
  try {
    let reply = null;
    if (/\b(briefing|plan|research|analyze)\b/i.test(p)) {
      reply = await runAgent(p);
    } else {
      reply = await handleTools(p);
      if (!reply) reply = await callGemini(p);
    }
    MEMORY.push({ role: 'user', text: p });
    MEMORY.push({ role: 'model', text: reply });
    saveMemory();
    chat.lastChild.innerText = 'J.A.R.V.I.S: ' + reply;
    speak(reply);
  } catch (e) {
    chat.lastChild.innerText = 'J.A.R.V.I.S: ERROR - ' + e.message;
  }
  setOrbState('IDLE');
}

// ===== 6. VISION (EYES) =====
camBtn.onclick = () => imgInput.click();
imgInput.onchange = () => {
  const file = imgInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const base64 = reader.result.split(',')[1];
    const q = input.value.trim() || 'What do you see? Describe briefly.';
    add('YOU: [IMAGE] ' + q, 'user');
    input.value = '';
    askVision(base64, file.type, q);
  };
  reader.readAsDataURL(file);
};

async function askVision(base64, mime, q) {
  setOrbState('THINKING');
  add('J.A.R.V.I.S: Analyzing image...', 'ai');
  let lastErr;
  for (const m of MODELS) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: q }, { inline_data: { mime_type: mime, data: base64 } }] }] })
      });
      const data = await res.json();
      if (data.error) { lastErr = new Error(data.error.message); continue; }
      const reply = data.candidates[0].content.parts[0].text;
      chat.lastChild.innerText = 'J.A.R.V.I.S: ' + reply;
      speak(reply);
      setOrbState('IDLE');
      return;
    } catch (e) { lastErr = e; }
  }
  chat.lastChild.innerText = 'J.A.R.V.I.S: ERROR - ' + lastErr.message;
  setOrbState('IDLE');
}

// ===== 7. SPEECH & WAKE WORD ("HEY JARVIS") =====
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let wakeEnabled = false;

if (SR) {
  const rec = new SR();
  rec.lang = 'en-US';

  micBtn.onclick = () => {
    wakeEnabled = false;
    wakeBtn.classList.remove('active');
    wakeBtn.innerText = 'WAKE: OFF';
    rec.continuous = false;
    rec.start();
    setOrbState('LISTENING');
  };

  wakeBtn.onclick = () => {
    wakeEnabled = !wakeEnabled;
    if (wakeEnabled) {
      wakeBtn.classList.add('active');
      wakeBtn.innerText = 'WAKE: ON';
      rec.continuous = true;
      rec.start();
      coreStatus.innerText = "SAY 'HEY JARVIS'";
    } else {
      wakeBtn.classList.remove('active');
      wakeBtn.innerText = 'WAKE: OFF';
      rec.stop();
      setOrbState('IDLE');
    }
  };

  rec.onresult = (e) => {
    const transcript = e.results[e.results.length - 1][0].transcript.trim();
    if (wakeEnabled) {
      const lower = transcript.toLowerCase();
      if (lower.includes('hey jarvis')) {
        const cmd = lower.split('hey jarvis')[1]?.trim();
        if (cmd) {
          add('YOU: ' + cmd, 'user');
          processCommand(cmd);
        } else {
          speak('Yes Boss?');
          setOrbState('LISTENING');
        }
      }
    } else {
      add('YOU: ' + transcript, 'user');
      processCommand(transcript);
    }
  };

  rec.onend = () => {
    if (wakeEnabled) {
      try { rec.start(); } catch (e) {}
    } else if (coreStatus.innerText === 'LISTENING...') {
      setOrbState('IDLE');
    }
  };
}

let voices = [];
function loadVoices() { voices = speechSynthesis.getVoices(); }
loadVoices();
speechSynthesis.onvoiceschanged = loadVoices;

function speak(t) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t);
  u.rate = 1.05;
  u.pitch = 0.85;
  const v = voices.find(v => v.lang.startsWith('en'));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

// ===== 8. BUTTONS =====
document.getElementById('send').onclick = () => {
  const t = input.value.trim();
  if (!t) return;
  add('YOU: ' + t, 'user');
  input.value = '';
  processCommand(t);
};

clearBtn.onclick = () => {
  MEMORY = [];
  saveMemory();
  chat.innerHTML = '';
  add('SYSTEM: Memory cleared.', 'ai');
};

function add(t, w) {
  const d = document.createElement('div');
  d.className = 'msg ' + w;
  d.innerText = t;
  chat.appendChild(d);
  chat.scrollTop = chat.scrollHeight;
                                          }
// ===== 7. HANDS-FREE SPEECH & WAKE WORD ("HEY JARVIS") =====
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let wakeEnabled = false;
let isSpeaking = false;
let wakeLock = null;

async function keepScreenAwake(enable) {
  try {
    if (enable && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
    } else if (!enable && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch (e) {}
}

if (SR) {
  const rec = new SR();
  rec.lang = 'en-US';
  rec.interimResults = false;

  function safeStartRec() {
    if (isSpeaking) return;
    try { rec.start(); } catch (e) {}
  }

  micBtn.onclick = () => {
    wakeEnabled = false;
    keepScreenAwake(false);
    wakeBtn.classList.remove('active');
    wakeBtn.innerText = 'WAKE: OFF';
    rec.continuous = false;
    safeStartRec();
    setOrbState('LISTENING');
  };

  wakeBtn.onclick = () => {
    wakeEnabled = !wakeEnabled;
    if (wakeEnabled) {
      wakeBtn.classList.add('active');
      wakeBtn.innerText = 'WAKE: ON';
      rec.continuous = true;
      keepScreenAwake(true);
      safeStartRec();
      coreStatus.innerText = "SAY 'HEY JARVIS'";
    } else {
      wakeBtn.classList.remove('active');
      wakeBtn.innerText = 'WAKE: OFF';
      keepScreenAwake(false);
      try { rec.stop(); } catch (e) {}
      setOrbState('IDLE');
    }
  };

  rec.onresult = (e) => {
    if (isSpeaking) return;
    const transcript = e.results[e.results.length - 1][0].transcript.trim();
    if (!transcript) return;

    if (wakeEnabled) {
      const lower = transcript.toLowerCase();
      // Matches "hey jarvis" or common speech-to-text variations like "hi jarvis" / "jarvis"
      const match = lower.match(/\b(?:hey|hi|ok)?\s*jarvis\b[, ]*(.*)/i);
      if (match) {
        const cmd = (match[1] || '').trim();
        if (cmd) {
          add('YOU: ' + cmd, 'user');
          processCommand(cmd);
        } else {
          setOrbState('LISTENING');
          speak('Yes Boss?');
        }
      }
    } else {
      add('YOU: ' + transcript, 'user');
      processCommand(transcript);
    }
  };

  rec.onend = () => {
    if (wakeEnabled && !isSpeaking) {
      setTimeout(safeStartRec, 300);
    } else if (!wakeEnabled && coreStatus.innerText === 'LISTENING...') {
      setOrbState('IDLE');
    }
  };

  rec.onerror = (e) => {
    if (wakeEnabled && e.error !== 'not-allowed') {
      setTimeout(safeStartRec, 800);
    }
  };
}

let voices = [];
function loadVoices() { voices = speechSynthesis.getVoices(); }
loadVoices();
speechSynthesis.onvoiceschanged = loadVoices;

function speak(t) {
  speechSynthesis.cancel();
  isSpeaking = true;
  const u = new SpeechSynthesisUtterance(t);
  u.rate = 1.05;
  u.pitch = 0.85;
  const v = voices.find(v => v.lang.startsWith('en'));
  if (v) u.voice = v;

  u.onend = () => {
    isSpeaking = false;
    if (wakeEnabled) {
      coreStatus.innerText = "SAY 'HEY JARVIS'";
      try { rec.start(); } catch (e) {}
    }
  };
  u.onerror = () => { isSpeaking = false; };
  speechSynthesis.speak(u);
}
let API_KEY = localStorage.getItem('jarvis_key') || localStorage.getItem('gemini_api_key');
if (!API_KEY) {
  API_KEY = prompt('Enter your Gemini API Key:');
  if (API_KEY) {
    localStorage.setItem('jarvis_key', API_KEY.trim());
    localStorage.setItem('gemini_api_key', API_KEY.trim());
  }
}
document.querySelectorAll('header button, #settings-btn, .settings-btn').forEach(btn => {
  btn.onclick = () => {
    const newKey = prompt('Update Gemini API Key:', API_KEY || '');
    if (newKey) {
      localStorage.setItem('jarvis_key', newKey.trim());
      localStorage.setItem('gemini_api_key', newKey.trim());
      location.reload();
    }
  };
});
