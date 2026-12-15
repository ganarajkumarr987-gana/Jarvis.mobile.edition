
"use strict";

// =====================================
// J.A.R.V.I.S MOBILE AI ASSISTANT
// =====================================

const $ = id => document.getElementById(id);

const chat = $("chat");
const messageInput = $("msg");
const orb = $("orb");

let conversation = [];
let recognition = null;
let busy = false;

// =====================================
// SETTINGS
// =====================================

function getSettings() {
  return {
    apiKey: localStorage.getItem("jarvis_api_key") || "",
    model: localStorage.getItem("jarvis_model") || "gemini-2.5-flash",
    speak: localStorage.getItem("jarvis_speak") !== "false"
  };
}

function loadSettings() {
  const settings = getSettings();

  $("api-key").value = settings.apiKey;
  $("model-name").value = settings.model;
  $("speak-toggle").checked = settings.speak;

  updateStatus();
}

function saveSettings() {
  const key = $("api-key").value.trim();
  const model = $("model-name").value.trim();

  if (key) {
    localStorage.setItem("jarvis_api_key", key);
  } else {
    localStorage.removeItem("jarvis_api_key");
  }

  localStorage.setItem(
    "jarvis_model",
    model || "gemini-2.5-flash"
  );

  localStorage.setItem(
    "jarvis_speak",
    $("speak-toggle").checked
  );

  $("settings-dialog").close();
  updateStatus();

  addMessage("Settings saved successfully, Boss.", "ai");
}

function updateStatus() {
  $("brain-status").textContent =
    getSettings().apiKey ? "CONNECTED" : "SETUP NEEDED";

  $("voice-status").textContent =
    "speechSynthesis" in window ? "READY" : "UNAVAILABLE";

  $("network-status").textContent =
    navigator.onLine ? "ONLINE" : "OFFLINE";
}

// =====================================
// CHAT DISPLAY
// =====================================

function addMessage(text, sender = "ai") {
  const box = document.createElement("div");
  box.className = "message " + sender;

  const name = document.createElement("b");
  name.textContent =
    sender === "user" ? "YOU" : "J.A.R.V.I.S";

  const paragraph = document.createElement("p");
  paragraph.textContent = text;

  box.appendChild(name);
  box.appendChild(paragraph);

  chat.appendChild(box);
  chat.scrollTop = chat.scrollHeight;
}

// =====================================
// VOICE OUTPUT
// =====================================

function speak(text) {
  if (!getSettings().speak) return;

  if (!("speechSynthesis" in window)) return;

  speechSynthesis.cancel();

  const voice = new SpeechSynthesisUtterance(text);

  voice.lang = "en-IN";
  voice.rate = 1;
  voice.pitch = 1;

  speechSynthesis.speak(voice);
}

// =====================================
// GEMINI AI CONNECTION
// =====================================

async function askGemini(prompt, image = null) {
  const settings = getSettings();

  if (!settings.apiKey) {
    throw new Error(
      "Gemini API key missing. Open Settings and add your API key."
    );
  }

  const parts = [{
    text:
      "You are J.A.R.V.I.S, a personal AI assistant. " +
      "Address the user as Boss occasionally. " +
      "Be helpful, accurate and concise. " +
      "Do not claim to perform actions you cannot perform.\n\n" +
      prompt
  }];

  if (image) {
    parts.push({
      inline_data: {
        mime_type: image.mimeType,
        data: image.data
      }
    });
  }

  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    encodeURIComponent(settings.model) +
    ":generateContent";

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": settings.apiKey
    },
    body: JSON.stringify({
      contents: [
        ...conversation,
        {
          role: "user",
          parts: parts
        }
      ],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 1200
      }
    })
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.error?.message || "Gemini API connection failed."
    );
  }

  const answer =
    result.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

  if (!answer) {
    throw new Error("No response received from Gemini.");
  }

  conversation.push(
    { role: "user", parts },
    { role: "model", parts: [{ text: answer }] }
  );

  if (conversation.length > 16) {
    conversation = conversation.slice(-16);
  }

  return answer;
}

// =====================================
// QUICK TOOLS
// =====================================

function runTool(command) {
  const text = command.toLowerCase();

  if (/\b(time|clock)\b/.test(text)) {
    return "Current time: " +
      new Date().toLocaleTimeString("en-IN");
  }

  if (/\b(date|today)\b/.test(text)) {
    return "Today's date: " +
      new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      });
  }

  if (/\b(joke|funny)\b/.test(text)) {
    const jokes = [
      "Why do programmers prefer dark mode? Because light attracts bugs!",
      "Why did the computer go to the doctor? It had a virus!",
      "What is a computer's favourite snack? Microchips!"
    ];

    return jokes[Math.floor(Math.random() * jokes.length)];
  }

  if (/\bquote\b/.test(text)) {
    const quotes = [
      "Dream big. Start small. Act now.",
      "Success comes from consistent effort.",
      "Great things begin with small steps."
    ];

    return quotes[Math.floor(Math.random() * quotes.length)];
  }

  if (/\bcoin|flip\b/.test(text)) {
    return Math.random() < 0.5 ? "Heads!" : "Tails!";
  }

  if (/\bdice|roll\b/.test(text)) {
    return "You rolled: " +
      (Math.floor(Math.random() * 6) + 1);
  }

  if (/\b(open youtube|youtube)\b/.test(text)) {
    window.open("https://www.youtube.com/", "_blank");
    return "Opening YouTube, Boss.";
  }

  if (/\b(open google)\b/.test(text)) {
    window.open("https://www.google.com/", "_blank");
    return "Opening Google.";
  }

  if (/\b(timer)\b/.test(text)) {
    const match = text.match(
      /(\d+)\s*(seconds?|minutes?)/
    );

    if (!match) {
      return "Try: set timer for 2 minutes.";
    }

    const amount = Number(match[1]);
    const seconds = match[2].startsWith("minute")
      ? amount * 60
      : amount;

    if (seconds > 86400) {
      return "Maximum timer duration is 24 hours.";
    }

    setTimeout(() => {
      alert("J.A.R.V.I.S: Timer completed!");
      speak("Boss, your timer is complete.");
    }, seconds * 1000);

    return "Timer started for " + amount + " " + match[2] + ".";
  }

  return null;
}

// =====================================
// MAIN COMMAND SYSTEM
// =====================================

async function processCommand(command, image = null) {
  if (busy) return;
  if (!command.trim() && !image) return;

  busy = true;

  addMessage(
    command || "Please analyze this image.",
    "user"
  );

  messageInput.value = "";

  orb.classList.add("thinking");
  $("system-status").textContent = "PROCESSING...";

  try {
    let answer = null;

    if (!image) {
      answer = runTool(command);
    }

    if (answer === null) {
      answer = await askGemini(command, image);
    }

    addMessage(answer, "ai");
    speak(answer);

  } catch (error) {
    addMessage("ERROR: " + error.message, "ai");
  } finally {
    busy = false;
    orb.classList.remove("thinking");
    $("system-status").textContent = "SYSTEM READY";
  }
}

// =====================================
// SEND MESSAGE
// =====================================

$("command-form").addEventListener("submit", event => {
  event.preventDefault();

  processCommand(messageInput.value);
});

// =====================================
// QUICK TOOL BUTTONS
// =====================================

document.querySelectorAll("[data-command]").forEach(button => {
  button.addEventListener("click", () => {
    processCommand(button.dataset.command);
  });
});

// =====================================
// MICROPHONE
// =====================================

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

function startListening() {
  if (!SpeechRecognition) {
    addMessage(
      "Speech recognition is unavailable. Try Chrome.",
      "ai"
    );
    return;
  }

  if (!recognition) {
    recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      $("system-status").textContent = "LISTENING...";
      orb.classList.add("thinking");
    };

    recognition.onresult = event => {
      const command =
        event.results[0][0].transcript;

      messageInput.value = command;
      processCommand(command);
    };

    recognition.onerror = () => {
      addMessage(
        "Microphone error. Check Chrome permission.",
        "ai"
      );
    };

    recognition.onend = () => {
      $("system-status").textContent = "SYSTEM READY";
      orb.classList.remove("thinking");
    };
  }

  try {
    recognition.start();
  } catch (error) {
    console.log(error);
  }
}

$("mic-btn").addEventListener("click", startListening);

// =====================================
// CAMERA / IMAGE ANALYSIS
// =====================================

$("cam-btn").addEventListener("click", () => {
  $("img-input").click();
});

$("img-input").addEventListener("change", event => {
  const file = event.target.files?.[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    addMessage("Please select an image.", "ai");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    addMessage("Image must be smaller than 5 MB.", "ai");
    return;
  }

  const reader = new FileReader();

  reader.onload = async () => {
    const dataUrl = reader.result;

    const image = {
      mimeType: file.type,
      data: dataUrl.split(",")[1]
    };

    await processCommand(
      messageInput.value || "Analyze this image.",
      image
    );

    $("img-input").value = "";
  };

  reader.readAsDataURL(file);
});

// =====================================
// SETTINGS CONTROLS
// =====================================

$("settings-btn").addEventListener("click", () => {
  loadSettings();
  $("settings-dialog").showModal();
});

$("save-settings").addEventListener("click", saveSettings);

$("close-settings").addEventListener("click", () => {
  $("settings-dialog").close();
});

$("remove-key").addEventListener("click", () => {
  localStorage.removeItem("jarvis_api_key");

  $("api-key").value = "";

  updateStatus();

  addMessage("Gemini API key removed.", "ai");
});

// =====================================
// SERVICE WORKER
// =====================================

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .then(() => {
        console.log("JARVIS offline system ready.");
      })
      .catch(error => {
        console.error("Service worker error:", error);
      });
  });
}

// =====================================
// START J.A.R.V.I.S
// =====================================

loadSettings();
updateStatus();

console.log("J.A.R.V.I.S initialized successfully.");
    
