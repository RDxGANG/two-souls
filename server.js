const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

let waitingUsers = [];

const allowedGenders = ["Male", "Female", "Other"];

const allowedLookingCountries = [
    "Any",
    "Bangladesh",
    "India",
    "Pakistan",
    "Other"
];


// Online counter
function updateOnlineCount() {
    io.emit("online-count", io.engine.clientsCount);
}


// Remove user from queue
function removeFromQueue(socket) {
    waitingUsers = waitingUsers.filter(
        id => id !== socket.id
    );
}


// Disconnect partner
function disconnectPartner(socket) {
    const partnerId = socket.partner;

    if (!partnerId) return;

    const partner = io.sockets.sockets.get(partnerId);

    if (partner) {
        partner.partner = null;
        partner.emit("stranger-left");
    }

    socket.partner = null;
}


// Check matching preferences
function compatible(user1, user2) {
    const a = user1.preferences;
    const b = user2.preferences;

    if (!a || !b) return false;

    // Block check
    if (
        user1.blockedUsers.has(user2.id) ||
        user2.blockedUsers.has(user1.id)
    ) {
        return false;
    }

    // Gender matching
    const genderMatch =
        (a.lookingGender === "Any" ||
         a.lookingGender === b.gender) &&
        (b.lookingGender === "Any" ||
         b.lookingGender === a.gender);

    // Country matching
    const countryMatch =
        (a.lookingCountry === "Any" ||
         a.lookingCountry === b.country) &&
        (b.lookingCountry === "Any" ||
         b.lookingCountry === a.country);

    return genderMatch && countryMatch;
}


// Find stranger
function findStranger(socket) {
    removeFromQueue(socket);
    disconnectPartner(socket);

    // Keep incompatible users in the queue
    const remainingUsers = [];

    while (waitingUsers.length > 0) {
        const strangerId = waitingUsers.shift();

        const stranger = io.sockets.sockets.get(strangerId);

        if (
            stranger &&
            stranger.id !== socket.id &&
            !stranger.partner &&
            stranger.preferences
        ) {

            if (compatible(socket, stranger)) {

                socket.partner = stranger.id;
                stranger.partner = socket.id;

                socket.emit("matched");
                stranger.emit("matched");

                // Preserve other waiting users
                waitingUsers.push(...remainingUsers);

                return;
            }

            remainingUsers.push(strangerId);
        }
    }

    waitingUsers.push(...remainingUsers);

    waitingUsers.push(socket.id);

    socket.emit("waiting");
}


// Socket connections
io.on("connection", (socket) => {

    console.log("User connected:", socket.id);

    socket.blockedUsers = new Set();

    updateOnlineCount();


    // Start matching
    socket.on("start-matching", (preferences) => {

        if (
            !preferences ||
            typeof preferences !== "object" ||
            typeof preferences.country !== "string" ||
            preferences.country.trim().length === 0 ||
            preferences.country.length > 100 ||
            !allowedGenders.includes(preferences.gender) ||
            !["Any", ...allowedGenders].includes(preferences.lookingGender) ||
            !allowedLookingCountries.includes(preferences.lookingCountry)
        ) {
            socket.emit("match-error", "Invalid preferences.");
            return;
        }

        socket.preferences = {
            country: preferences.country.trim(),
            gender: preferences.gender,
            lookingGender: preferences.lookingGender,
            lookingCountry: preferences.lookingCountry
        };

        findStranger(socket);
    });


    // Next stranger
    socket.on("next-stranger", () => {

        if (!socket.preferences) return;

        findStranger(socket);

    });


    // Disconnect chat without searching again
    socket.on("disconnect-chat", () => {

        removeFromQueue(socket);
        disconnectPartner(socket);

        socket.emit("chat-disconnected");

    });


    // Report stranger
    socket.on("report-stranger", (reason) => {

        if (!socket.partner) {
            socket.emit("report-result", {
                success: false,
                message: "You are not connected to anyone."
            });
            return;
        }

        const partnerId = socket.partner;

        const validReasons = [
            "Harassment",
            "Inappropriate messages",
            "Spam",
            "Other"
        ];

        if (!validReasons.includes(reason)) {
            reason = "Other";
        }

        console.log("NEW REPORT:", {
            reporter: socket.id,
            reportedUser: partnerId,
            reason: reason,
            time: new Date().toISOString()
        });

        socket.emit("report-result", {
            success: true,
            message: "Report submitted. Thank you."
        });

    });


    // Block stranger
    socket.on("block-stranger", () => {

        if (!socket.partner) {
            socket.emit("block-result", {
                success: false,
                message: "No stranger to block."
            });
            return;
        }

        const partnerId = socket.partner;

        const partner = io.sockets.sockets.get(partnerId);

        // Block each other for this session
        socket.blockedUsers.add(partnerId);

        if (partner) {
            partner.blockedUsers.add(socket.id);
        }

        disconnectPartner(socket);

        socket.emit("block-result", {
            success: true,
            message: "Stranger blocked successfully."
        });

    });


// Chat messages
socket.on("chat-message", (message) => {
    const partner = io.sockets.sockets.get(socket.partner);

    if (
        partner &&
        typeof message === "object" &&
        typeof message.id === "string" &&
        typeof message.text === "string" &&
        message.text.trim().length > 0
    ) {
        partner.emit("chat-message", {
            id: message.id,
            text: message.text.trim().slice(0, 1000)
        });
    }
});

// Message seen notification
socket.on("message-seen", (messageId) => {
    const partner = io.sockets.sockets.get(socket.partner);

    if (
        partner &&
        typeof messageId === "string" &&
        messageId.length <= 100
    ) {
        partner.emit("message-seen", messageId);
    }
});

    // Typing
    socket.on("typing", () => {

        const partner = io.sockets.sockets.get(socket.partner);

        if (partner) {
            partner.emit("typing");
        }

    });


    // Stop typing
    socket.on("stop-typing", () => {

        const partner = io.sockets.sockets.get(socket.partner);

        if (partner) {
            partner.emit("stop-typing");
        }

    });


    // Disconnect from server
    socket.on("disconnect", () => {

        removeFromQueue(socket);
        disconnectPartner(socket);

        updateOnlineCount();

        console.log("User disconnected:", socket.id);

    });

});


// Start server
server.listen(3000, () => {
    console.log("Two Souls running on http://localhost:3000");
});
