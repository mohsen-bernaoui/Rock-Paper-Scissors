import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Server } from "socket.io";
import { createRooms } from "./rooms.js";

const FILES = {
  "/": ["index.html", "text/html"],
  "/index.css": ["index.css", "text/css"],
  "/game.js": ["game.js", "text/javascript"],
  "/ui.js": ["ui.js", "text/javascript"],
};

export function createApp() {
  const http = createServer(async (req, res) => {
    const file = FILES[new URL(req.url, "http://localhost").pathname];
    if (!file) return res.writeHead(404).end("Not found");
    const [name, type] = file;
    const body = await readFile(new URL(`../${name}`, import.meta.url));
    res.writeHead(200, { "content-type": `${type}; charset=utf-8` }).end(body);
  });
  const io = new Server(http, { maxHttpBufferSize: 1024 });
  const rooms = createRooms();
  const reply = (ack, value) => typeof ack === "function" && ack(value);

  io.on("connection", (socket) => {
    socket.on("create", (ack) => reply(ack, rooms.create(socket.id)));
    socket.on("join", (code, ack) => {
      const joined = rooms.join(socket.id, code);
      reply(ack, joined.error ? { error: joined.error } : { code: joined.code });
      if (!joined.error) io.to([joined.other, socket.id]).emit("start");
    });
    socket.on("choose", (move) => {
      const result = rooms.choose(socket.id, move);
      if (result?.waiting) io.to(result.waiting).emit("friend-chose");
      for (const [player, match] of result?.results ?? []) io.to(player).emit("round", match);
    });
    socket.on("rematch", () => {
      for (const player of rooms.rematch(socket.id) ?? []) io.to(player).emit("start");
    });
    socket.on("disconnect", () => {
      const other = rooms.leave(socket.id);
      if (other) io.to(other).emit("friend-left");
    });
  });
  return { http, io };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000);
  createApp().http.listen(port, () => console.log(`http://localhost:${port}`));
}
