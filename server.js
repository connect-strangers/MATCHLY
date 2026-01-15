const WebSocket = require("ws");

const wss = new WebSocket.Server({ port: process.env.PORT || 8080 });
let waitingUser = null;

wss.on("connection", ws => {
  ws.partner = null;

  if (waitingUser) {
    ws.partner = waitingUser;
    waitingUser.partner = ws;

    ws.send("Connected to stranger");
    waitingUser.send("Connected to stranger");

    waitingUser = null;
  } else {
    waitingUser = ws;
    ws.send("Waiting for stranger...");
  }

  ws.on("message", msg => {
    if (ws.partner && ws.partner.readyState === WebSocket.OPEN) {
      ws.partner.send(msg.toString());
    }
  });

  ws.on("close", () => {
    if (ws.partner) {
      ws.partner.partner = null;
      ws.partner.send("Stranger disconnected");
    }
    if (waitingUser === ws) waitingUser = null;
  });
});

console.log("WebSocket server running");
