import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

const server = http.createServer(async (request, response) => {
  const pathname = request.url === "/" ? "/index.html" : request.url.split("?")[0];
  let filePath;
  if (pathname === "/game-config.json") {
    filePath = path.join(root, "game-config.json");
  } else if (pathname.startsWith("/src/")) {
    filePath = path.resolve(root, "." + pathname);
  } else {
    filePath = path.resolve(publicDir, "." + pathname);
  }
  if (
    !filePath.startsWith(publicDir) &&
    !filePath.startsWith(path.join(root, "src")) &&
    filePath !== path.join(root, "game-config.json")
  ) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const content = await fs.readFile(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream"
    });
    response.end(content);
  } catch {
    response.writeHead(404).end("Not found");
  }
});

const port = Number(process.env.PORT) || 4173;
server.listen(port, "0.0.0.0", () => {
  console.log(`Snakes and Ladders: http://localhost:${port}`);
});
