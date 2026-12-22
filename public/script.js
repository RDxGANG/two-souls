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
let replyingTo = null;

const allowedReactions = ["❤️", "😂", "😮", "😢", "👍", "🔥"];


// =========================
// DISCONNECT BUTTON
// =========================

const disconnectButton = document.createElement("button");

disconnectButton.id = "disconnectButton";
disconnectButton.textContent = "Disconnect Chat";

menuOptions.appendChild(disconnectButton);


// =========================
// BACK HOME BUTTON
// =========================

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


// =========================
// MOBILE HAMBURGER MENU
// =========================

const navbar = document.querySelector(".navbar");
const navLinks = document.querySelector(".nav-links");

const hamburger = document.createElement("button");

hamburger.id = "hamburger";
hamburger.textContent = "☰";

navbar.insertBefore(hamburger, navLinks);


// =========================
// REPLY COMPOSER
// =========================

const replyBar = document.createElement("div");

replyBar.className = "reply-bar";
replyBar.style.display = "none";

const replyBarContent = document.createElement("div");

const replyBarTitle = document.createElement("strong");
replyBarTitle.textContent = "Replying to message";

const replyBarText = document.createElement("span");

replyBarContent.append(replyBarTitle, replyBarText);

const cancelReply = document.createElement("button");

cancelReply.type = "button";
cancelReply.textContent = "✕";
cancelReply.title = "Cancel reply";

replyBar.append(replyBarContent, cancelReply);

const composer = input.closest(".bottom") || input.parentElement;

composer.insertBefore(replyBar, composer.firstChild);


function clearReply() {

    replyingTo = null;

    replyBar.style.display = "none";

    replyBarText.textContent = "";
}


cancelReply.addEventListener("click", clearReply);


// =========================
// INITIAL SETTINGS
// =========================

startMatching.disabled = true;
countrySelect.disabled = true;

input.disabled = true;
send.disabled = true;
next.disabled = true;


// =========================
// COUNTRY DETECTION
// =========================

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


// =========================
// ONLINE USERS
// =========================

socket.on("online-count", (count) => {

    online.textContent = count;

});


// =========================
// REPLY MODE
// =========================

function activateReply(messageId, text) {

    if (!isConnected) return;

    replyingTo = {
        id: messageId,
        text: text
    };

    replyBarText.textContent = text;

    replyBar.style.display = "flex";

    input.focus();
}


// =========================
// CREATE MESSAGE
// =========================

function addMessage(text, type, messageId, replyTo = null) {

    const message = document.createElement("div");

    message.className = "message " + type;

    message.dataset.messageId = messageId;


    // Reply preview
    if (replyTo && replyTo.text) {

        const replyPreview = document.createElement("div");

        replyPreview.className = "reply-preview";

        const replyLabel = document.createElement("strong");

        replyLabel.textContent = "↩";

        const replyText = document.createElement("span");

        replyText.textContent = replyTo.text;

        replyPreview.append(replyLabel, replyText);

        message.appendChild(replyPreview);
    }


    // Message text
    const messageText = document.createElement("span");

    messageText.className = "message-content";

    messageText.textContent = text;

    message.appendChild(messageText);


    // Message toolbar
    const toolbar = document.createElement("div");

    toolbar.className = "message-actions";


    // Reply button
    const replyButton = document.createElement("button");

    replyButton.type = "button";

    replyButton.textContent = "↩";

    replyButton.title = "Reply";

    replyButton.addEventListener("click", () => {

        activateReply(messageId, text);

    });


    // Reaction button
    const reactButton = document.createElement("button");

    reactButton.type = "button";

    reactButton.textContent = "😊";

    reactButton.title = "React";


    toolbar.append(replyButton, reactButton);

    message.appendChild(toolbar);


    // Emoji popup
    const reactionPicker = document.createElement("div");

    reactionPicker.className = "reaction-picker";

    allowedReactions.forEach(emoji => {

        const button = document.createElement("button");

        button.type = "button";

        button.textContent = emoji;

        button.addEventListener("click", () => {

            if (!isConnected) return;

            const currentReaction = message.dataset.reaction || null;

            const newReaction =
                currentReaction === emoji ? null : emoji;

            applyReaction(messageId, newReaction);

            socket.emit("message-reaction", {
                messageId: messageId,
                emoji: newReaction
            });

            reactionPicker.classList.remove("show");
        });

        reactionPicker.appendChild(button);
    });


    reactButton.addEventListener("click", (event) => {

        event.stopPropagation();

        document.querySelectorAll(".reaction-picker.show")
            .forEach(picker => {
                picker.classList.remove("show");
            });

        reactionPicker.classList.toggle("show");
    });

    message.appendChild(reactionPicker);


    // Reaction badge
    const reactionDisplay = document.createElement("div");

    reactionDisplay.className = "message-reaction";

    message.appendChild(reactionDisplay);


    // Sent status
    if (type === "sent") {

        const messageStatus = document.createElement("span");

        messageStatus.className = "message-status";

        messageStatus.textContent = "Sent";

        messageStatus.id = "status-" + messageId;

        message.appendChild(messageStatus);
    }


    // =========================
    // MOBILE GESTURES
    // =========================

    let startX = 0;
    let startY = 0;

    let holdTimer = null;

    let swipeHandled = false;

    let longPressed = false;


    message.addEventListener("pointerdown", (event) => {

        if (event.pointerType !== "touch") return;

        startX = event.clientX;

        startY = event.clientY;

        swipeHandled = false;

        longPressed = false;

        holdTimer = setTimeout(() => {

            longPressed = true;

            document.querySelectorAll(".reaction-picker.show")
                .forEach(picker => {
                    picker.classList.remove("show");
                });

            reactionPicker.classList.add("show");

            if (navigator.vibrate) {
                navigator.vibrate(30);
            }

        }, 500);

    });


    message.addEventListener("pointermove", (event) => {

        if (event.pointerType !== "touch") return;

        const diffX = event.clientX - startX;

        const diffY = Math.abs(event.clientY - startY);


        // Stop long press when finger moves
        if (Math.abs(diffX) > 10 || diffY > 10) {

            clearTimeout(holdTimer);

        }


        // Swipe right to reply
        if (
            diffX > 55 &&
            diffY < 45 &&
            !swipeHandled
        ) {

            swipeHandled = true;

            clearTimeout(holdTimer);

            activateReply(messageId, text);

            if (navigator.vibrate) {
                navigator.vibrate(20);
            }
        }

    });


    message.addEventListener("pointerup", () => {

        clearTimeout(holdTimer);

    });


    message.addEventListener("pointercancel", () => {

        clearTimeout(holdTimer);

    });


    message.addEventListener("contextmenu", (event) => {

        event.preventDefault();

    });


    chat.appendChild(message);

    chat.scrollTop = chat.scrollHeight;

    return message;
}


// =========================
// APPLY REACTION
// =========================

function applyReaction(messageId, emoji) {

    const message = Array.from(
        chat.querySelectorAll(".message")
    ).find(item => item.dataset.messageId === messageId);

    if (!message) return;

    const reactionDisplay =
        message.querySelector(".message-reaction");


    if (!emoji) {

        message.dataset.reaction = "";

        reactionDisplay.textContent = "";

        reactionDisplay.style.display = "none";

        return;
    }


    message.dataset.reaction = emoji;

    reactionDisplay.textContent = emoji;

    reactionDisplay.style.display = "block";
}


// =========================
// RECEIVE REACTION
// =========================

socket.on("message-reaction", (data) => {

    if (!isConnected || !data) return;

    applyReaction(data.messageId, data.emoji);

});


// =========================
// SHOW NOTICE
// =========================

function showNotice(text) {

    clearReply();

    chat.innerHTML = "";

    const notice = document.createElement("div");

    notice.className = "notice";

    notice.textContent = text;

    chat.appendChild(notice);
}


// =========================
// CONNECTION CONTROL
// =========================

function setConnected(value) {

    isConnected = value;

    input.disabled = !value;

    send.disabled = !value;

    next.disabled = !hasStarted;


    if (!value) {

        input.value = "";

        typing.textContent = "";

        clearReply();
    }
}


// =========================
// RESET CHAT
// =========================

function resetChat() {

    setConnected(false);

    hasStarted = false;

    startMatching.disabled = false;

    document.querySelector(".preferences").style.display = "block";

    status.textContent = "Ready";

    showNotice("Welcome to Two Souls! Say hi!");
}


// =========================
// OPEN CHAT
// =========================

function openChat() {

    homePage.style.display = "none";

    chatPage.style.display = "flex";

    window.scrollTo(0, 0);
}


// =========================
// RETURN HOME
// =========================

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


// =========================
// START MATCHING
// =========================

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


// =========================
// WAITING
// =========================

socket.on("waiting", () => {

    setConnected(false);

    status.textContent = "Waiting...";

    showLoadingNotice("Waiting for a compatible stranger...");

});


// =========================
// MATCHED
// =========================

socket.on("matched", () => {

    setConnected(true);

    status.textContent = "Connected";

    showNotice("You are connected with a stranger!");

});


// =========================
// MATCH ERROR
// =========================

socket.on("match-error", (message) => {

    setConnected(false);

    hasStarted = false;

    startMatching.disabled = false;

    document.querySelector(".preferences").style.display = "block";

    showNotice(message);

});


// =========================
// STRANGER LEFT
// =========================

socket.on("stranger-left", () => {

    setConnected(false);

    status.textContent = "Disconnected";

    showNotice("Stranger left. Press Next to find someone else.");

});


// =========================
// SEND MESSAGE
// =========================

function sendMessage() {

    const text = input.value.trim();

    if (!text || !isConnected || !socket.connected) return;


    const messageId = Date.now() + "-" +
        Math.random().toString(36).slice(2, 10);


    const replyData = replyingTo ? {

        id: replyingTo.id,

        text: replyingTo.text

    } : null;


    addMessage(text, "sent", messageId, replyData);


    socket.emit("chat-message", {

        id: messageId,

        text: text,

        replyTo: replyData

    });


    socket.emit("stop-typing");

    input.value = "";

    typing.textContent = "";

    clearReply();
}


send.addEventListener("click", sendMessage);


input.addEventListener("keydown", (event) => {

    if (event.key === "Enter") {

        event.preventDefault();

        sendMessage();
    }

});


// =========================
// RECEIVE MESSAGE
// =========================

socket.on("chat-message", (message) => {

    if (isConnected && message) {

        addMessage(
            message.text,
            "received",
            message.id,
            message.replyTo
        );

        socket.emit("message-seen", message.id);

        playMessageSound();
    }

});


// =========================
// MESSAGE SEEN
// =========================

socket.on("message-seen", (messageId) => {

    const statusElement = document.getElementById(
        "status-" + messageId
    );

    if (statusElement) {

        statusElement.textContent = "Seen ✓✓";

        statusElement.classList.add("seen");
    }

});


// =========================
// TYPING INDICATOR
// =========================

input.addEventListener("input", () => {

    if (!isConnected) return;

    socket.emit(
        input.value.trim() ? "typing" : "stop-typing"
    );

});


socket.on("typing", () => {

    typing.innerHTML =
        'Stranger is typing <span class="typing-dots"><i></i><i></i><i></i></span>';

});


socket.on("stop-typing", () => {

    typing.textContent = "";

});


// =========================
// NEXT STRANGER
// =========================

next.addEventListener("click", () => {

    if (!socket.connected || !hasStarted) return;

    setConnected(false);

    status.textContent = "Searching...";

    showLoadingNotice("Finding a new stranger...");

    socket.emit("next-stranger");

});


// =========================
// MENU OPEN/CLOSE
// =========================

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


// =========================
// MOBILE NAVIGATION
// =========================

hamburger.addEventListener("click", () => {

    navLinks.classList.toggle("mobile-show");

});


navLinks.querySelectorAll("a").forEach(link => {

    link.addEventListener("click", () => {

        navLinks.classList.remove("mobile-show");

    });

});


// =========================
// REPORT STRANGER
// =========================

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


// =========================
// BLOCK STRANGER
// =========================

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


// =========================
// DISCONNECT CHAT
// =========================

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


// =========================
// SOCKET CONNECTION
// =========================

socket.on("connect", () => {

    status.textContent = "Online";

});


socket.on("disconnect", () => {

    setConnected(false);

    status.textContent = "Offline";

    showNotice("Connection lost. Please refresh the page.");

});


// =========================
// DARK / LIGHT THEME
// =========================

const themeToggle = document.getElementById("themeToggle");


// =========================
// SOUND NOTIFICATION
// =========================

let soundEnabled = localStorage.getItem("chatSound") !== "off";

let audioContext = null;


const soundToggle = document.createElement("button");

soundToggle.id = "soundToggle";

soundToggle.className = "theme-toggle";

soundToggle.type = "button";

soundToggle.title = "Toggle message sound";

soundToggle.textContent = soundEnabled ? "🔔" : "🔕";

themeToggle.insertAdjacentElement("afterend", soundToggle);


// Unlock audio
function unlockAudio() {

    try {

        const AudioContext =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContext) return;

        if (!audioContext) audioContext = new AudioContext();

        if (audioContext.state === "suspended") {

            audioContext.resume();

        }

    } catch (error) {

        console.log("Audio could not be enabled:", error);

    }

}


document.addEventListener("pointerdown", unlockAudio, { once: true });

document.addEventListener("keydown", unlockAudio, { once: true });


// Play message sound
function playMessageSound() {

    if (!soundEnabled) return;

    try {

        const AudioContext =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContext) return;

        if (!audioContext) audioContext = new AudioContext();

        if (audioContext.state === "suspended") {

            audioContext.resume();

        }


        const oscillator = audioContext.createOscillator();

        const gain = audioContext.createGain();


        oscillator.type = "sine";

        oscillator.frequency.setValueAtTime(
            740,
            audioContext.currentTime
        );

        oscillator.frequency.setValueAtTime(
            560,
            audioContext.currentTime + 0.12
        );


        gain.gain.setValueAtTime(
            0.0001,
            audioContext.currentTime
        );

        gain.gain.exponentialRampToValueAtTime(
            0.12,
            audioContext.currentTime + 0.02
        );

        gain.gain.exponentialRampToValueAtTime(
            0.0001,
            audioContext.currentTime + 0.28
        );


        oscillator.connect(gain);

        gain.connect(audioContext.destination);

        oscillator.start();

        oscillator.stop(audioContext.currentTime + 0.3);


    } catch (error) {

        console.log("Sound notification unavailable:", error);

    }

}


// Sound toggle
soundToggle.addEventListener("click", () => {

    soundEnabled = !soundEnabled;

    localStorage.setItem(
        "chatSound",
        soundEnabled ? "on" : "off"
    );

    soundToggle.textContent = soundEnabled ? "🔔" : "🔕";

});


// =========================
// WELCOME POPUP
// =========================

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

    if (event.target === welcomePopup) {

        closeWelcomePopup();

    }

});


// =========================
// LOADING NOTICE
// =========================

function showLoadingNotice(text) {

    clearReply();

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


// =========================
// APPLY THEME
// =========================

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
