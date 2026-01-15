const WebSocket = require("ws");
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Initialize Google AI (Replace with your actual API Key)
const genAI = new GoogleGenerativeAI("AIzaSyBgu-vV7pGL_yCqKz7si_vmxFSRDD-t9vg");
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

const wss = new WebSocket.Server({ port: process.env.PORT || 8080 });

// Separate queues for filtering
let maleQueue = [];
let femaleQueue = [];

wss.on("connection", (ws) => {
    ws.isAlive = true;
    ws.partner = null;
    ws.gender = null;

    ws.on("message", async (data) => {
        const msg = JSON.parse(data);

        // 1. HANDLE REGISTRATION (Gender setup)
        if (msg.type === "register") {
            ws.gender = msg.gender;
            findPartner(ws);
        }

        // 2. HANDLE CHAT MESSAGES
        if (msg.type === "chat") {
            if (ws.partner && ws.partner.readyState === WebSocket.OPEN) {
                ws.partner.send(JSON.stringify({ type: "chat", text: msg.text }));
            }
        }

        // 3. HANDLE AI REQUESTS (Backend Gemini API)
        if (msg.type === "ai_query") {
            try {
                const result = await model.generateContent(msg.text);
                const response = await result.response;
                ws.send(JSON.stringify({ type: "ai_reply", text: response.text() }));
            } catch (err) {
                ws.send(JSON.stringify({ type: "ai_reply", text: "AI is busy right now." }));
            }
        }
    });

    ws.on("close", () => {
        if (ws.partner) {
            ws.partner.send(JSON.stringify({ type: "system", text: "Stranger disconnected" }));
            ws.partner.partner = null;
        }
        maleQueue = maleQueue.filter(u => u !== ws);
        femaleQueue = femaleQueue.filter(u => u !== ws);
    });
});

function findPartner(ws) {
    let targetQueue = (ws.gender === "male") ? femaleQueue : maleQueue;
    let myQueue = (ws.gender === "male") ? maleQueue : femaleQueue;

    if (targetQueue.length > 0) {
        let partner = targetQueue.shift();
        ws.partner = partner;
        partner.partner = ws;

        ws.send(JSON.stringify({ type: "system", text: "Connected to a " + partner.gender }));
        partner.send(JSON.stringify({ type: "system", text: "Connected to a " + ws.gender }));
    } else {
        myQueue.push(ws);
        ws.send(JSON.stringify({ type: "system", text: "Waiting for a partner..." }));
    }
}

console.log("Server running with Gender Filtering and Google AI");
