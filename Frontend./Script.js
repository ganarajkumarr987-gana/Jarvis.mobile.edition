"use strict";

// ==========================================
// J.A.R.V.I.S MOBILE EDITION
// Main Assistant JavaScript
// ==========================================

const $ = (id) => document.getElementById(id);

const chat = $("chat");
const messageInput = $("msg");
const commandForm = $("command-form");
const orb = $("orb");

let isListening = false;
let recognition = null;
let conversation = [];
let selectedImage = null;

// ==========================================
// SETTINGS
// ==========================================

function getSettings() {
  return {
    apiKey: localStorage.getItem("jarvis_api_key") || "",
    model: localStorage.getItem("jarvis_model") || "gemini-2.5-flash",
    speak: localStorage.getItem("jarvis_speak") !== "false"
  };
}

function saveSettings() {
  const key = $("api-key").value.trim();
  const model = $("model-name").value.trim();

  if (key) {
    localStorage.setItem("jarvis_api_key", key);
  } else {
    localStorage.removeItem("jarvis_api_key");
  }

  localStorage.setItem("jarvis_model", model || "gemini-2.5-flash");
  localStorage.setItem(
    "jarvis_speak",
    $("speak-toggle").checked ? "true" : "false"
  );

  updateSystem();
  $("settings-dialog").close();
  addMessage("Settings saved successfully.", "ai");
}

function loadSettings() {
  const settings = getSettings();

  $("api-key").value = settings.apiKey;
  $("model-name").value = settings.model;
  $("speak-toggle").checked = settings.speak;

  updateSystem();
}

// ==========================================
// CHAT DISPLAY
// ==========================================

function addMessage(text, sender = "ai", isError = false) {
  const wrapper = document.createElement("div");
  wrapper.className = `message ${sender}`;

  if (isError) wrapper.classList.add("error");

  const name = document.createElement("b");
  name.textContent = sender === "user" ? "YOU" : "J.A.R.V.I.S";

  const paragraph = document.createElement("p");
  paragraph.textContent = text;

  wrapper.append(name, paragraph);
  chat.appendChild(wrapper);
  chat.scrollTop = chat.scrollHeight;
}

function clearChat() {
  chat.innerHTML = "";
  conversation = [];
  addMessage("Chat cleared. Systems ready, Boss.", "ai");
}

// ==========================================
// SYSTEM STATUS
// ==========================================

function updateSystem() {
  const settings = getSettings();

  $("brain-status").textContent =
    settings.apiKey ? "CONNECTED" : "API KEY NEEDED";

  $("voice-status").textContent =
    "speechSynthesis" in window ? "READY" : "UNAVAILABLE";

  $("network-status").textContent =
    navigator.onLine ? "ONLINE" : "OFFLINE";

  $("memory-status").textContent = "LOCAL";

  $("system-status").textContent =
    settings.apiKey ? "SYSTEM READY" : "AI NEEDS SETUP";
}

window.addEventListener("online", updateSystem);
window.addEventListener("offline", updateSystem);

// ==========================================
// VOICE OUTPUT
// ==========================================

function speak(text) {
  if (!getSettings().speak) return;
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-IN";
  utterance.rate = 1;
  utterance.pitch = 1;

  window.speechSynthesis.speak(utterance);
}

// ==========================================
// GEMINI AI CONNECTION
// ==========================================

async function askGemini(prompt, imageData = null) {
  const settings = getSettings();

  if (!settings.apiKey) {
    throw new Error(
      "Gemini API key is missing. Open Settings and add your API key."
    );
  }

  const endpoint =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    encodeURIComponent(settings.model) +
    ":generateContent";

  const parts = [
    {
      text:
        "You are J.A.R.V.I.S, a helpful personal AI assistant. " +
        "Address the user as Boss occasionally. " +
        "Answer clearly and accurately. " +
        "Do not claim to perform actions you cannot perform.\n\n" +
        "User: " + prompt
    }
  ];

  if (imageData) {
    parts.push({
      inline_data: {
        mime_type: imageData.mimeType,
        data: imageData.data
      }
    });
  }

  const response = await fetch(endpoint, {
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
          parts
        }
      ],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 1200
      }
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error?.message || "Gemini connection failed."
    );
  }

  const answer =
    data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

  if (!answer) {
    throw new Error("The AI returned an empty response.");
  }

  conversation.push(
    { role: "user", parts },
    { role: "model", parts: [{ text: answer }] }
  );

  // Keep recent conversation context manageable.
  if (conversation.length > 16) {
    conversation = conversation.slice(-16);
  }

  return answer;
}

// ==========================================
// QUICK TOOLS
// ==========================================

async function runTool(command) {
  const text = command.toLowerCase().trim();

  if (/\b(time|clock)\b/.test(text)) {
    return "The current time is " +
      new Date().toLocaleTimeString("en-IN");
  }

  if (/\b(date|today)\b/.test(text)) {
    return "Today's date is " +
      new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
      });
  }

  if (/\b(weather|temperature)\b/.test(text)) {
    return "I need an internet weather service to check live weather. " +
      "You can ask me to explain weather information.";
  }

  if (/\b(joke|funny)\b/.test(text)) {
    const jokes = [
      "Why do programmers prefer dark mode? Because light attracts bugs!",
      "Why did the computer go to the doctor? It had a virus!",
      "There are 10 types of people: those who understand binary and those who don't."
    ];

    return jokes[Math.floor(Math.random() * jokes.length)];
  }

  if (/\bquote\b/.test(text)) {
    const quotes = [
      "Great things are done by a series of small things brought together.",
      "Dream big. Start small. Act now.",
      "Success is the result of consistent effort."
    ];

    return quotes[Math.floor(Math.random() * quotes.length)];
  }

  if (/\b(coin|flip)\b/.test(text)) {
    return Math.random() < 0.5 ? "Heads!" : "Tails!";
  }

  if (/\b(dice|roll)\b/.test(text)) {
    return "You rolled a " + (Math.floor(Math.random() * 6) + 1);
  }

  if (/\b(open youtube|youtube)\b/.test(text)) {
    window.open("https://www.youtube.com/", "_blank");
    return "Opening YouTube.";
  }

  if (/\b(open google)\b/.test(text)) {
    window.open("https://www.google.com/", "_blank");
    return "Opening Google.";
  }

  if (/\b(open wikipedia)\b/.test(text)) {
    window.open("https://www.wikipedia.org/", "_blank");
    return "Opening Wikipedia.";
  }

  if (/\b(timer)\b/.test(text)) {
    const match = text.match(/(\d+)\s*(second|seconds|minute|minutes)/);

    if (!match) {
      return "Say something like: set timer for 2 minutes.";
    }

    const amount = Number(match[1]);
    const seconds = match[2].startsWith("minute")
      ? amount * 60
      : amount;

    if (seconds > 86400) {
      return "Please choose a timer of 24 hours or less.";
    }

    setTimeout(() => {
      alert("J.A.R.V.I.S: Timer completed, Boss!");
      speak("Boss, your timer is complete.");
    }, seconds * 1000);

    return "Timer started for " + amount + " " + match[2] + ".";
  }

  return null;
}

// ==========================================
// MAIN COMMAND PROCESSOR
// ==========================================

async function processCommand(command, imageData = null) {
  if (!command.trim() && !imageData) return;

  addMessage(command || "Please analyze this image.", "user");

  messageInput.value = "";
  selectedImage = null;

  orb.classList.add("thinking");
  $("system-status").textContent = "PROCESSING COMMAND";

  try {
    let answer = null;

    if (!imageData) {
      answer = await runTool(command);
    }

    if (answer === null) {
      answer = await askGemini(command, imageData);
    }

    addMessage(answer, "ai");
    speak(answer);

  } catch (error) {
    addMessage(error.message, "ai", true);
  } finally {
    orb.classList.remove("thinking");
    $("system-status").textContent = "SYSTEM READY";
  }
}

// ==========================================
// SEND MESSAGE
// ==========================================

commandForm.addEventListener("submit", (event) => {
  event.preventDefault();
  processCommand(messageInput.value);
});

// ==========================================
// QUICK TOOL BUTTONS
// ==========================================

document.querySelectorAll("[data-command]").forEach(button => {
  button.addEventListener("click", () => {
    processCommand(button.dataset.command);
  });
});

// ==========================================
// MICROPHONE / SPEECH RECOGNITION
// ==========================================

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

function setupRecognition() {
  if (!SpeechRecognition) {
    addMessage(
      "Speech recognition is not supported in this browser. Try Chrome.",
      "ai",
      true
    );
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    isListening = true;
    orb.classList.add("active");
    $("system-status").textContent = "LISTENING";
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    messageInput.value = transcript;
    processCommand(transcript);
  };

  recognition.onerror = () => {
    addMessage("Microphone error. Check browser permission.", "ai", true);
  };

  recognition.onend = () => {
    isListening = false;
    orb.classList.remove("active");
    $("system-status").textContent = "SYSTEM READY";
  };
}

function startListening() {
  if (!recognition) setupRecognition();
  if (!recognition || isListening) return;

  try {
    recognition.start();
  } catch (error) {
    console.warn("Microphone:", error);
  }
}

$("mic-btn").addEventListener("click", startListening);
$("wake-btn").addEventListener("click", startListening);

// ==========================================
// CAMERA / IMAGE ANALYSIS
// ==========================================

$("cam-btn").addEventListener("click", () => {
  $("img-input").click();
});

$("img-input").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    addMessage("Please select an image file.", "ai", true);
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    addMessage("Please choose an image smaller than 5 MB.", "ai", true);
    return;
  }

  const reader = new FileReader();

  reader.onload = async () => {
    const dataUrl = reader.result;
    const base64 = dataUrl.split(",")[1];

    selectedImage = {
      mimeType: file.type,
      data: base64
    };

    await processCommand(
      messageInput.value || "Describe and analyze this image.",
      selectedImage
    );

    $("img-input").value = "";
  };

  reader.readAsDataURL(file);
});

// ==========================================
// SETTINGS BUTTONS
// ==========================================

$("settings-btn").addEventListener("click", () => {
  loadSettings();
  $("settings-dialog").showModal();
});

$("save-settings").addEventListener("click", saveSettings);

$("remove-key").addEventListener("click", () => {
  localStorage.removeItem("jarvis_api_key");
  $("api-key").value = "";
  updateSystem();
  addMessage("API key removed from this browser.", "ai");
});

// ==========================================
// CLEAR CHAT
// ==========================================

$("clear-btn").addEventListener("click", clearChat);

// ==========================================
// PWA SERVICE WORKER
// ==========================================

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .then(() => console.log("J.A.R.V.I.S service worker registered."))
      .catch(error => console.error("Service worker error:", error));
  });
}

// ==========================================
// INITIALIZE SYSTEM
// ==========================================

loadSettings();
updateSystem();

console.log("J.A.R.V.I.S Mobile Edition initialized.");

