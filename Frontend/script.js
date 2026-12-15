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
