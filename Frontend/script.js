// ===== 1. SETTINGS & STATUS INITIALIZATION =====
let API_KEY = (localStorage.getItem('jarvis_key') || localStorage.getItem('gemini_api_key') || '').trim();
let SELECTED_MODEL = localStorage.getItem('jarvis_model') || 'gemini-3.8-flash';
let SPEAK_ENABLED = localStorage.getItem('jarvis_speak') !== 'false';

const brainStatusEl = document.getElementById('brain-status');
const voiceStatusEl = document.getElementById('voice-status');
const networkStatusEl = document.getElementById('network-status');
const systemStatusEl = document.getElementById('system-status');
const orbEl = document.getElementById('orb');
const chatEl = document.getElementById('chat');
const inputEl = document.getElementById('msg');
const commandForm = document.getElementById('command-form');
const micBtn = document.getElementById('mic-btn');
const camBtn = document.getElementById('cam-btn');
const imgInput = document.getElementById('img-input');

const settingsBtn = document.getElementById('settings-btn');
const settingsDialog = document.getElementById('settings-dialog');
const apiKeyInput = document.getElementById('api-key');
const modelNameInput = document.getElementById('model-name');
const speakToggle = document.getElementById('speak-toggle');
const saveSettingsBtn = document.getElementById('save-settings');
const removeKeyBtn = document.getElementById('remove-key');
const closeSettingsBtn = document.getElementById('close-settings');

function updateBrainUI(modelLabel = '') {
  if (API_KEY) {
    brainStatusEl.innerText = modelLabel ? `ONLINE (${modelLabel})` : 'ONLINE';
    brainStatusEl.style.color = '#00ff88';
  } else {
    brainStatusEl.innerText = 'NOT CONNECTED';
    brainStatusEl.style.color = '#ff4d4d';
  }
}
updateBrainUI();

window.addEventListener('online', () => { networkStatusEl.innerText = 'ONLINE'; });
window.addEventListener('offline', () => { networkStatusEl.innerText = 'OFFLINE'; });

// ===== 2. SETTINGS MODAL CONTROLS =====
if (settingsBtn && settingsDialog) {
  settingsBtn.addEventListener('click', () => {
    apiKeyInput.value = API_KEY;
    modelNameInput.value = SELECTED_MODEL;
    speakToggle.checked = SPEAK_ENABLED;
    if (typeof settingsDialog.showModal === 'function') {
      settingsDialog.showModal();
    } else {
      settingsDialog.setAttribute('open', '');
    }
  });

  saveSettingsBtn.addEventListener('click', () => {
    API_KEY = apiKeyInput.value.trim();
    SELECTED_MODEL = modelNameInput.value.trim() || 'gemini-3.8-flash';
    SPEAK_ENABLED = speakToggle.checked;

    if (API_KEY) {
      localStorage.setItem('jarvis_key', API_KEY);
      localStorage.setItem('gemini_api_key', API_KEY);
    }
    localStorage.setItem('jarvis_model', SELECTED_MODEL);
    localStorage.setItem('jarvis_speak', String(SPEAK_ENABLED));

    updateBrainUI();
    settingsDialog.close();
    addMessage('J.A.R.V.I.S', 'Configuration updated. AI Brain is online, Boss.', 'ai');
  });

  removeKeyBtn.addEventListener('click', () => {
    API_KEY = '';
    apiKeyInput.value = '';
    localStorage.removeItem('jarvis_key');
    localStorage.removeItem('gemini_api_key');
    updateBrainUI();
    addMessage('J.A.R.V.I.S', 'API key removed from local storage.', 'ai');
  });

  closeSettingsBtn.addEventListener('click', () => {
    settingsDialog.close();
  });
}

// ===== 3. MEMORY & CHAT DISPLAY =====
let MEMORY = JSON.parse(localStorage.getItem('jarvis_memory') || '[]');
function saveMemory() {
  localStorage.setItem('jarvis_memory', JSON.stringify(MEMORY));
}

function addMessage(sender, text, type) {
  const div = document.createElement('div');
  div.className = 'message ' + type;
  const b = document.createElement('b');
  b.innerText = sender;
  const p = document.createElement('p');
  p.innerText = text;
  div.appendChild(b);
  div.appendChild(p);
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
  return p;
}

MEMORY.forEach(m => {
  addMessage(m.role === 'user' ? 'YOU' : 'J.A.R.V.I.S', m.text, m.role === 'user' ? 'user' : 'ai');
});

function setSystemState(state) {
  orbEl.classList.remove('listening', 'thinking');
  if (state === 'LISTENING') {
    orbEl.classList.add('listening');
    systemStatusEl.innerText = 'LISTENING...';
  } else if (state === 'THINKING') {
    orbEl.classList.add('thinking');
    systemStatusEl.innerText = 'PROCESSING...';
  } else {
    systemStatusEl.innerText = wakeEnabled ? "SAY 'HEY JARVIS'" : 'SYSTEM READY';
  }
}

// ===== 4. LOCAL TOOLS =====
async function handleTools(text) {
  const t = text.toLowerCase().trim();

  if (/\bclear memory\b|\breset memory\b/.test(t)) {
    MEMORY = [];
    saveMemory();
    chatEl.innerHTML = '';
    return 'Memory banks cleared, Boss.';
  }

  if (/\btime\b/.test(t)) {
    return 'The current time is ' + new Date().toLocaleTimeString() + ', Boss.';
  }

  if (/\bdate\b/.test(t)) {
    return "Today's date is " + new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) + ', Boss.';
  }

  if (t.includes('flip a coin') || t.includes('coin flip')) {
    return 'It landed on ' + (Math.random() < 0.5 ? 'Heads' : 'Tails') + ', Boss.';
  }

  if (t.includes('weather')) {
    return await new Promise(res => {
      navigator.geolocation.getCurrentPosition(async p => {
        try {
          const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.coords.latitude}&longitude=${p.coords.longitude}&current_weather=true`);
          const d = await r.json();
          res(`It is currently ${d.current_weather.temperature}°C at your location, Boss.`);
        } catch (e) {
          res('Weather service is temporarily unavailable, Boss.');
        }
      }, () => res('Please allow Location permission to check local weather, Boss.'));
    });
  }

  const timerMatch = t.match(/(\d+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)/i);
  if (t.includes('timer') && timerMatch) {
    const amount = parseInt(timerMatch[1]);
    const unit = timerMatch[2].toLowerCase();
    const factor = /^h/.test(unit) ? 3600000 : /^s/.test(unit) ? 1000 : 60000;
    setTimeout(() => {
      const alertMsg = `Timer complete! ${amount} ${unit} are up, Boss.`;
      addMessage('J.A.R.V.I.S', alertMsg, 'ai');
      speak(alertMsg);
    }, amount * factor);
    return `Timer set for ${amount} ${unit}, Boss.`;
  }

  if (t.startsWith('translate ')) {
    const q = text.replace(/^translate\s+/i, '').trim();
    try {
      const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) + '&langpair=en|te');
      const d = await r.json();
      return 'In Telugu: ' + d.responseData.translatedText;
    } catch (e) {
      return 'Translation failed, Boss.';
    }
  }

  if (t === 'open youtube') {
    window.open('https://youtube.com', '_blank');
    return 'Opening YouTube, Boss.';
  }
  if (t === 'open google') {
    window.open('https://google.com', '_blank');
    return 'Opening Google, Boss.';
  }
  if (t.startsWith('play ') || t.startsWith('youtube ')) {
    const q = text.replace(/^(play|youtube)\s+/i, '').trim();
    window.open('https://www.youtube.com/results?search_query=' + encodeURIComponent(q), '_blank');
    return 'Searching YouTube for ' + q + ', Boss.';
  }

  if (t.includes('bitcoin') || t.includes('crypto')) {
    try {
      const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,inr');
      const d = await r.json();
      return `Bitcoin is $${d.bitcoin.usd} (₹${d.bitcoin.inr}), Boss.`;
    } catch (e) {
      return 'Could not fetch crypto prices right now, Boss.';
    }
  }

  return null;
}


// ===== 5. FETCH WITH TIMEOUT =====
async function fetchWithTimeout(url, options, timeoutMs = 45000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Check your internet and try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// ===== 6. GEMINI BRAIN WITH STREAMING =====
async function callGemini(promptText, statusPara) {
  if (!API_KEY) {
    throw new Error('Please add your Gemini API key in Settings.');
  }

  const model = SELECTED_MODEL || 'gemini-3.8-flash';

  // Send only the latest 8 messages to reduce request size.
  const contents = MEMORY.slice(-8).map(m => ({
    role: m.role === 'model' ? 'model' : 'user',
    parts: [{ text: m.text }]
  }));

  contents.push({
    role: 'user',
    parts: [{ text: promptText }]
  });

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;

  const response = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': API_KEY
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{
          text: 'You are J.A.R.V.I.S, a helpful, fast and concise personal AI assistant. Address the user as Boss.'
        }]
      },
      contents,
      generationConfig: {
        maxOutputTokens: 512
      }
    })
  });

  if (!response.ok) {
    let message = `Gemini API error: ${response.status}`;

    try {
      const errorData = await response.json();
      message = errorData.error?.message || message;
    } catch (e) {}

    throw new Error(message);
  }

  if (!response.body) {
    throw new Error('Streaming is not supported by this browser.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullReply = '';

  while (true) {
    const { value, done } = await reader.read();

    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() || '';

    for (const event of events) {
      const dataLine = event
        .split('\n')
        .find(line => line.startsWith('data:'));

      if (!dataLine) continue;

      const jsonText = dataLine.slice(5).trim();
      if (!jsonText || jsonText === '[DONE]') continue;

      try {
        const data = JSON.parse(jsonText);
        const parts = data.candidates?.[0]?.content?.parts || [];

        for (const part of parts) {
          if (part.text) {
            fullReply += part.text;
            statusPara.innerText = fullReply;
            chatEl.scrollTop = chatEl.scrollHeight;
          }
        }
      } catch (e) {
        // Ignore incomplete stream events.
      }
    }
  }

  if (!fullReply.trim()) {
    throw new Error('Gemini returned an empty response. Try again.');
  }

  updateBrainUI(model);
  return fullReply.trim();
}


// ===== 7. VISION (CAMERA) =====
camBtn.addEventListener('click', () => imgInput.click());
imgInput.addEventListener('change', () => {
  const file = imgInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const base64 = reader.result.split(',')[1];
    const q = inputEl.value.trim() || 'What do you see in this image? Describe briefly.';
    addMessage('YOU', '[Image] ' + q, 'user');
    inputEl.value = '';
    askVision(base64, file.type, q);
  };
  reader.readAsDataURL(file);
});

async function askVision(base64, mime, q) {
  if (!API_KEY) {
    addMessage('J.A.R.V.I.S', 'Please enter your Gemini API key in ⚙️ Settings first.', 'ai');
    return;
  }
  setSystemState('THINKING');
  const replyPara = addMessage('J.A.R.V.I.S', 'Analyzing image...', 'ai');
  const modelsToTry = [...new Set([SELECTED_MODEL, 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'])];

  let lastErr;
  for (const m of modelsToTry) {
    try {
      const res = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: q }, { inline_data: { mime_type: mime, data: base64 } }] }]
          })
        },
        15000
      );
      const data = await res.json();
      if (!res.ok || data.error) {
        lastErr = new Error(data.error?.message || `HTTP ${res.status}`);
        continue;
      }
      const reply = data.candidates[0].content.parts[0].text;
      replyPara.innerText = reply;
      speak(reply);
      setSystemState('IDLE');
      return;
    } catch (e) {
      lastErr = e;
    }
  }
  replyPara.innerText = 'ERROR: ' + (lastErr?.message || 'Vision analysis failed.');
  setSystemState('IDLE');
}

// ===== 8. SPEECH, TEXT-TO-SPEECH & HANDS-FREE "HEY JARVIS" =====
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let wakeEnabled = false;
let awaitingCommand = false;
let isSpeaking = false;
let wakeLock = null;
let rec = null;
let restartTimer = null;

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

function scheduleMicRestart(delay = 400) {
  clearTimeout(restartTimer);
  if (!wakeEnabled || isSpeaking) return;
  restartTimer = setTimeout(() => {
    if (!wakeEnabled || isSpeaking || !rec) return;
    try {
      rec.start();
    } catch (e) {
      // Retry if Chrome is still closing the previous mic session
      scheduleMicRestart(700);
    }
  }, delay);
}

if (SR) {
  rec = new SR();
  rec.lang = 'en-US';
  rec.continuous = false; // Single-utterance cycles are much more reliable on Android Chrome
  rec.interimResults = false;

  micBtn.addEventListener('click', () => {
    if (wakeEnabled) {
      wakeEnabled = false;
      awaitingCommand = false;
      clearTimeout(restartTimer);
      keepScreenAwake(false);
      micBtn.innerText = '🎙 Speak';
      voiceStatusEl.innerText = 'READY';
      try { rec.abort(); } catch (e) {}
      setSystemState('IDLE');
      return;
    }
    awaitingCommand = true;
    try { rec.start(); } catch (e) {}
    setSystemState('LISTENING');
  });

  orbEl.addEventListener('click', () => {
    wakeEnabled = !wakeEnabled;
    awaitingCommand = false;
    if (wakeEnabled) {
      keepScreenAwake(true);
      micBtn.innerText = '🟢 Wake ON';
      voiceStatusEl.innerText = 'WAKE ACTIVE';
      setSystemState('IDLE');
      addMessage('J.A.R.V.I.S', 'Hands-free wake mode enabled. Say "Hey Jarvis" anytime.', 'ai');
      scheduleMicRestart(200);
    } else {
      clearTimeout(restartTimer);
      keepScreenAwake(false);
      micBtn.innerText = '🎙 Speak';
      voiceStatusEl.innerText = 'READY';
      try { rec.abort(); } catch (e) {}
      setSystemState('IDLE');
    }
  });

  rec.onresult = (e) => {
    if (isSpeaking) return;
    const transcript = e.results[e.results.length - 1][0].transcript.trim();
    if (!transcript) return;

    if (wakeEnabled) {
      // If JARVIS already replied "Yes Boss?", treat the next spoken phrase directly as the command
      if (awaitingCommand) {
        awaitingCommand = false;
        const cleaned = transcript.replace(/^(?:hey|hi|ok)?\s*jarvis\b[, ]*/i, '').trim() || transcript;
        addMessage('YOU', cleaned, 'user');
        processCommand(cleaned);
        return;
      }

      // Match "Hey Jarvis", "Hi Jarvis", "OK Jarvis", or "Jarvis"
      const match = transcript.match(/\b(?:hey|hi|ok)?\s*jarvis\b[, ]*(.*)/i);
      if (match) {
        const cmd = (match[1] || '').trim();
        if (cmd) {
          addMessage('YOU', cmd, 'user');
          processCommand(cmd);
        } else {
          awaitingCommand = true;
          setSystemState('LISTENING');
          speak('Yes Boss?');
        }
      }
    } else {
      awaitingCommand = false;
      addMessage('YOU', transcript, 'user');
      processCommand(transcript);
    }
  };

  rec.onend = () => {
    if (wakeEnabled && !isSpeaking) {
      scheduleMicRestart(350);
    } else if (!wakeEnabled) {
      setSystemState('IDLE');
    }
  };

  rec.onerror = (e) => {
    if (wakeEnabled && e.error !== 'not-allowed' && e.error !== 'service-not-allowed') {
      scheduleMicRestart(600);
    } else if (!wakeEnabled) {
      setSystemState('IDLE');
    }
  };
} else {
  voiceStatusEl.innerText = 'UNSUPPORTED';
}

let voices = [];
function loadVoices() { voices = speechSynthesis.getVoices(); }
loadVoices();
speechSynthesis.onvoiceschanged = loadVoices;

function finishSpeaking() {
  if (!isSpeaking) return;
  isSpeaking = false;
  if (wakeEnabled) {
    setSystemState(awaitingCommand ? 'LISTENING' : 'IDLE');
    scheduleMicRestart(450);
  }
}

function speak(text) {
  if (!SPEAK_ENABLED || !('speechSynthesis' in window)) {
    finishSpeaking();
    return;
  }
  clearTimeout(restartTimer);
  try { rec?.abort(); } catch (e) {}
  speechSynthesis.cancel();
  isSpeaking = true;

  // Strip markdown symbols (** or *) so JARVIS speaks cleanly
  const cleanText = text.replace(/[*#_`]/g, '');
  const u = new SpeechSynthesisUtterance(cleanText);
  u.rate = 1.05;
  u.pitch = 0.85;
  const v = voices.find(v => v.lang.startsWith('en'));
  if (v) u.voice = v;

  // Failsafe timer in case Android Chrome fails to fire u.onend
  const fallbackMs = Math.min(Math.max(cleanText.length * 75, 2500), 15000);
  const speakGuard = setTimeout(finishSpeaking, fallbackMs);

  u.onend = () => {
    clearTimeout(speakGuard);
    finishSpeaking();
  };
  u.onerror = () => {
    clearTimeout(speakGuard);
    finishSpeaking();
  };
  speechSynthesis.speak(u);
}

// ===== 9. FORM SUBMIT & QUICK TOOLS =====
commandForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = inputEl.value.trim();
  if (!text) return;
  addMessage('YOU', text, 'user');
  inputEl.value = '';
  processCommand(text);
});

document.querySelectorAll('.tool-grid button').forEach(btn => {
  btn.addEventListener('click', () => {
    const cmd = btn.getAttribute('data-command');
    if (!cmd) return;
    addMessage('YOU', cmd, 'user');
    processCommand(cmd);
  });
});


// ===== 9. FORM SUBMIT & QUICK TOOLS =====
commandForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = inputEl.value.trim();
  if (!text) return;
  addMessage('YOU', text, 'user');
  inputEl.value = '';
  processCommand(text);
});

document.querySelectorAll('.tool-grid button').forEach(btn => {
  btn.addEventListener('click', () => {
    const cmd = btn.getAttribute('data-command');
    if (!cmd) return;
    addMessage('YOU', cmd, 'user');
    processCommand(cmd);
  });
});
                                               
