// ===== 1. API KEY =====
let API_KEY = localStorage.getItem("jarvis_key");

if (!API_KEY) {
    API_KEY = prompt("Enter your Gemini API Key:");
    if (API_KEY) localStorage.setItem("jarvis_key", API_KEY);
}

// ===== 2. SMART MODELS =====
const MODELS = ["gemini-3.6-flash", "gemini-flash-latest"];

const chat = document.getElementById("chat");
const input = document.getElementById("msg");
const micBtn = document.getElementById("mic-btn");

// ===== 3. GEMINI BRAIN (AUTO-FALLBACK) =====
async function callGemini(p) {
    let lastErr;

    for (const m of MODELS) {
        try {
            const res = await fetch(
                "https://generativelanguage.googleapis.com/v1beta/models/" +
                m + ":generateContent?key=" + API_KEY,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: p }] }]
                    })
                }
            );

            const data = await res.json();

            if (data.error) {
                lastErr = new Error(data.error.message);

                if (
                    /high demand|temporarily unavailable|no longer available|deprecated/i
                    .test(data.error.message)
                ) continue;

                throw lastErr;
            }

            return data.candidates[0].content.parts[0].text;

        } catch (e) {
            lastErr = e;
        }
    }

    throw lastErr;
}

async function askGemini(p) {
    add("J.A.R.V.I.S: Thinking...", "ai");

    try {
        const reply = await callGemini(p);
        chat.lastChild.innerText = "J.A.R.V.I.S: " + reply;
        speak(reply);
    } catch (e) {
        chat.lastChild.innerText = "J.A.R.V.I.S: ERROR - " + e.message;
    }
}

// ===== 4. SPEECH RECOGNITION =====
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

const rec = new SR();
rec.lang = "en-US";
rec.continuous = false;

rec.onresult = (e) => {
    input.value = e.results[0][0].transcript;
};

rec.onerror = (e) => {
    console.log("Speech error:", e.error);
};

// ===== 5. TEXT-TO-SPEECH =====
let voices = [];

function loadVoices() {
    voices = speechSynthesis.getVoices();
}

loadVoices();
speechSynthesis.onvoiceschanged = loadVoices;

function speak(t) {
    const u = new SpeechSynthesisUtterance(t);
    u.rate = 1.05;
    u.pitch = 0.85;

    const v = voices.find(v => v.lang.startsWith("en"));
    if (v) u.voice = v;

    speechSynthesis.speak(u);
}

// ===== 6. TEXT SEND BUTTON =====
document.getElementById("send").onclick = () => {
    const t = input.value.trim();
    if (!t) return;

    add("YOU: " + t, "user");
    input.value = "";
    askGemini(t);
};
