const socket = io();

const countrySelect = document.getElementById("country");
const startMatching = document.getElementById("startMatching");

const chat = document.getElementById("chat");
const input = document.getElementById("message");
const send = document.getElementById("send");
const next = document.getElementById("next");

const status = document.getElementById("status");
const online = document.getElementById("online");
const typing = document.getElementById("typing");

const menuButton = document.getElementById("menuButton");
const menuOptions = document.getElementById("menuOptions");
const reportButton = document.getElementById("reportButton");
const blockButton = document.getElementById("blockButton");

const homePage = document.getElementById("homePage");
const chatPage = document.getElementById("chatPage");

let isConnected = false;
let hasStarted = false;


// Disconnect button
const disconnectButton = document.createElement("button");
disconnectButton.id = "disconnectButton";
disconnectButton.textContent = "Disconnect Chat";
menuOptions.appendChild(disconnectButton);


// Back to Home button
const backHomeButton = document.createElement("button");

backHomeButton.textContent = "← Home";
backHomeButton.id = "backHomeButton";

backHomeButton.style.padding = "10px 15px";
backHomeButton.style.marginRight = "10px";
backHomeButton.style.border = "1px solid #ddd";
backHomeButton.style.borderRadius = "10px";
backHomeButton.style.background = "white";
backHomeButton.style.cursor = "pointer";

document.querySelector(".header").prepend(backHomeButton);


// Mobile hamburger menu
const navbar = document.querySelector(".navbar");
const navLinks = document.querySelector(".nav-links");

const hamburger = document.createElement("button");

hamburger.id = "hamburger";
hamburger.textContent = "☰";

navbar.insertBefore(hamburger, navLinks);


// Initial settings
startMatching.disabled = true;
countrySelect.disabled = true;

input.disabled = true;
send.disabled = true;
next.disabled = true;


// Country detection
async function detectCountry() {
    status.textContent = "Detecting country...";

    try {
        const response = await fetch("https://ipwho.is/");

        if (!response.ok) {
            throw new Error("API error");
        }

        const data = await response.json();

        if (!data.success || !data.country) {
            throw new Error("Country not detected");
        }

        countrySelect.innerHTML = "";

        const option = document.createElement("option");
        option.value = data.country;
        option.textContent = data.country;

        countrySelect.appendChild(option);

        countrySelect.disabled = false;
        startMatching.disabled = false;

        status.textContent = "Ready";

    } catch (error) {

        countrySelect.innerHTML = `
            <option value="">Select your country</option>
            <option value="Bangladesh">Bangladesh</option>
            <option value="India">India</option>
            <option value="Pakistan">Pakistan</option>
            <option value="Nepal">Nepal</option>
            <option value="Sri Lanka">Sri Lanka</option>
            <option value="United States">United States</option>
            <option value="United Kingdom">United Kingdom</option>
            <option value="Other">Other</option>
        `;

        countrySelect.disabled = false;
        startMatching.disabled = false;

        status.textContent = "Select your country";
    }
}

detectCountry();


// Online users
socket.on("online-count", (count) => {
    online.textContent = count;
});


function addMessage(text, type, messageId = null) {
    const message = document.createElement("div");
    message.className = "message " + type;

    const messageText = document.createElement("span");
    messageText.textContent = text;

    message.appendChild(messageText);

    if (type === "sent") {
        const messageStatus = document.createElement("span");

        messageStatus.className = "message-status";
        messageStatus.textContent = "Sent";

        messageStatus.id = "status-" + messageId;

        message.appendChild(messageStatus);
    }

    chat.appendChild(message);
    chat.scrollTop = chat.scrollHeight;

    return message;
}


// Notification
function showNotice(text) {
    chat.innerHTML = "";

    const notice = document.createElement("div");

    notice.className = "notice";
    notice.textContent = text;

    chat.appendChild(notice);
}


// Connection control
function setConnected(value) {
    isConnected = value;

    input.disabled = !value;
    send.disabled = !value;
    next.disabled = !hasStarted;

    if (!value) {
        input.value = "";
        typing.textContent = "";
    }
}


// Reset chat
function resetChat() {
    setConnected(false);

    hasStarted = false;

    startMatching.disabled = false;
    document.querySelector(".preferences").style.display = "block";

    status.textContent = "Ready";

    showNotice("Welcome to Two Souls! Say hi!");
}


// Open chat
function openChat() {
    homePage.style.display = "none";
    chatPage.style.display = "flex";

    window.scrollTo(0, 0);
}


// Return Home
function goHome() {

    if (hasStarted && socket.connected) {
        socket.emit("disconnect-chat");
    }

    resetChat();

    chatPage.style.display = "none";
    homePage.style.display = "block";

    window.scrollTo(0, 0);
}


// Homepage buttons
document.getElementById("heroStart")
    .addEventListener("click", openChat);

document.getElementById("navStart")
    .addEventListener("click", openChat);

backHomeButton.addEventListener("click", goHome);


// Start matching
startMatching.addEventListener("click", () => {

    if (!socket.connected) {
        alert("Server connection lost. Please refresh.");
        return;
    }

    if (!countrySelect.value) {
        alert("Please select your country.");
        return;
    }

    hasStarted = true;
    startMatching.disabled = true;

    document.querySelector(".preferences").style.display = "none";

    showLoadingNotice("Finding someone to chat with...");
    status.textContent = "Searching...";

    socket.emit("start-matching", {
        country: countrySelect.value,
        gender: document.getElementById("gender").value,
        lookingGender: document.getElementById("lookingGender").value,
        lookingCountry: document.getElementById("lookingCountry").value
    });
});


// Waiting
socket.on("waiting", () => {
    setConnected(false);

    status.textContent = "Waiting...";

    showLoadingNotice("Waiting for a compatible stranger...");
});


// Matched
socket.on("matched", () => {
    setConnected(true);

    status.textContent = "Connected";

    showNotice("You are connected with a stranger!");
});


// Match error
socket.on("match-error", (message) => {
    setConnected(false);

    hasStarted = false;
    startMatching.disabled = false;

    document.querySelector(".preferences").style.display = "block";

    showNotice(message);
});


// Stranger left
socket.on("stranger-left", () => {
    setConnected(false);

    status.textContent = "Disconnected";

    showNotice("Stranger left. Press Next to find someone else.");
});


function sendMessage() {
    const text = input.value.trim();

    if (!text || !isConnected || !socket.connected) return;

    const messageId = Date.now() + "-" + Math.random()
        .toString(36).slice(2, 10);

    addMessage(text, "sent", messageId);

    socket.emit("chat-message", {
        id: messageId,
        text: text
    });

    socket.emit("stop-typing");

    input.value = "";
    typing.textContent = "";
}

send.addEventListener("click", sendMessage);


input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        e.preventDefault();
        sendMessage();
    }
});


// Receive message
socket.on("chat-message", (message) => {
    if (isConnected) {
        addMessage(message.text, "received");

        // Tell sender that message has been seen
        socket.emit("message-seen", message.id);

        playMessageSound();
    }
});

// Update sender's message status
socket.on("message-seen", (messageId) => {
    const statusElement = document.getElementById(
        "status-" + messageId
    );

    if (statusElement) {
        statusElement.textContent = "Seen ✓✓";
        statusElement.classList.add("seen");
    }
});


// Typing indicator
input.addEventListener("input", () => {
    if (!isConnected) return;

    socket.emit(
        input.value.trim() ? "typing" : "stop-typing"
    );
});

socket.on("typing", () => {
    typing.innerHTML = 'Stranger is typing <span class="typing-dots"><i></i><i></i><i></i></span>';
});

socket.on("stop-typing", () => {
    typing.textContent = "";
});


// Next stranger
next.addEventListener("click", () => {
    if (!socket.connected || !hasStarted) return;

    setConnected(false);

    status.textContent = "Searching...";

    showLoadingNotice("Finding a new stranger...");

    socket.emit("next-stranger");
});


// Menu open/close
menuButton.addEventListener("click", () => {
    menuOptions.classList.toggle("show");
});

document.addEventListener("click", (event) => {
    if (
        !menuButton.contains(event.target) &&
        !menuOptions.contains(event.target)
    ) {
        menuOptions.classList.remove("show");
    }
});


// Mobile navigation
hamburger.addEventListener("click", () => {
    navLinks.classList.toggle("mobile-show");
});

navLinks.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
        navLinks.classList.remove("mobile-show");
    });
});


// Report stranger
reportButton.addEventListener("click", () => {
    menuOptions.classList.remove("show");

    if (!isConnected) {
        alert("You are not connected to a stranger.");
        return;
    }

    const reason = prompt(
        "Why do you want to report this stranger?\n\n" +
        "1. Harassment\n" +
        "2. Inappropriate messages\n" +
        "3. Spam\n" +
        "4. Other"
    );

    if (!reason) return;

    const reasons = {
        "1": "Harassment",
        "2": "Inappropriate messages",
        "3": "Spam",
        "4": "Other"
    };

    socket.emit(
        "report-stranger",
        reasons[reason] || "Other"
    );
});

socket.on("report-result", (data) => {
    alert(data.message);
});


// Block stranger
blockButton.addEventListener("click", () => {
    menuOptions.classList.remove("show");

    if (!isConnected) {
        alert("You are not connected to a stranger.");
        return;
    }

    const confirmBlock = confirm(
        "Are you sure you want to block this stranger?"
    );

    if (confirmBlock) {
        socket.emit("block-stranger");
    }
});

socket.on("block-result", (data) => {
    alert(data.message);

    if (data.success) {
        setConnected(false);
        status.textContent = "Blocked";

        showNotice(
            "Stranger blocked. Press Next to find someone else."
        );
    }
});


// Disconnect chat
disconnectButton.addEventListener("click", () => {
    menuOptions.classList.remove("show");

    if (!isConnected) {
        alert("You are not connected.");
        return;
    }

    const confirmDisconnect = confirm(
        "Are you sure you want to disconnect?"
    );

    if (confirmDisconnect) {
        socket.emit("disconnect-chat");
    }
});

socket.on("chat-disconnected", () => {
    setConnected(false);

    status.textContent = "Disconnected";

    showNotice(
        "Chat ended. Press Next to find another stranger."
    );
});


// Socket connection
socket.on("connect", () => {
    status.textContent = "Online";
});

socket.on("disconnect", () => {
    setConnected(false);

    status.textContent = "Offline";

    showNotice("Connection lost. Please refresh the page.");
});
// Dark / Light Theme


const themeToggle = document.getElementById("themeToggle");

// Sound notification
let soundEnabled = localStorage.getItem("chatSound") !== "off";
let audioContext = null;

const soundToggle = document.createElement("button");
soundToggle.id = "soundToggle";
soundToggle.className = "theme-toggle";
soundToggle.type = "button";
soundToggle.title = "Toggle message sound";
soundToggle.textContent = soundEnabled ? "🔔" : "🔕";
themeToggle.insertAdjacentElement("afterend", soundToggle);

// Prepare browser audio after the user's first interaction.
function unlockAudio() {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;

        if (!audioContext) audioContext = new AudioContext();
        if (audioContext.state === "suspended") audioContext.resume();
    } catch (error) {
        console.log("Audio could not be enabled:", error);
    }
}

document.addEventListener("pointerdown", unlockAudio, { once: true });
document.addEventListener("keydown", unlockAudio, { once: true });

function playMessageSound() {
    if (!soundEnabled) return;

    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;

        if (!audioContext) audioContext = new AudioContext();
        if (audioContext.state === "suspended") audioContext.resume();

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(740, audioContext.currentTime);
        oscillator.frequency.setValueAtTime(560, audioContext.currentTime + 0.12);

        gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.12, audioContext.currentTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.28);

        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.3);
    } catch (error) {
        console.log("Sound notification unavailable:", error);
    }
}

soundToggle.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem("chatSound", soundEnabled ? "on" : "off");
    soundToggle.textContent = soundEnabled ? "🔔" : "🔕";
});

// Welcome popup (shown once per browser)
const welcomePopup = document.getElementById("welcomePopup");
const welcomeClose = document.getElementById("welcomeClose");

if (!localStorage.getItem("twoSoulsWelcomeSeen")) {
    welcomePopup.classList.add("show");
}

function closeWelcomePopup() {
    welcomePopup.classList.remove("show");
    localStorage.setItem("twoSoulsWelcomeSeen", "yes");
}

welcomeClose.addEventListener("click", closeWelcomePopup);
welcomePopup.addEventListener("click", (event) => {
    if (event.target === welcomePopup) closeWelcomePopup();
});

// Show an animated searching/connecting notice
function showLoadingNotice(text) {
    chat.innerHTML = "";

    const notice = document.createElement("div");
    notice.className = "notice loading-notice";

    const spinner = document.createElement("span");
    spinner.className = "connection-spinner";

    const label = document.createElement("span");
    label.textContent = text;

    notice.append(spinner, label);
    chat.appendChild(notice);
}


function applyTheme(theme) {

    if (theme === "dark") {
        chatPage.classList.add("dark-mode");
        themeToggle.textContent = "☀️";
    } else {
        chatPage.classList.remove("dark-mode");
        themeToggle.textContent = "🌙";
    }

    localStorage.setItem("chatTheme", theme);
}


// Load saved theme
const savedTheme = localStorage.getItem("chatTheme") || "light";

applyTheme(savedTheme);


// Toggle theme
themeToggle.addEventListener("click", () => {

    const isDark = chatPage.classList.contains("dark-mode");

    applyTheme(isDark ? "light" : "dark");

});
