const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { spawn } = require("node:child_process");

const host = "127.0.0.1";
const port = 4173;
const root = path.join(__dirname, "public");
const files = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/word-list.js": ["word-list.js", "text/javascript; charset=utf-8"],
  "/answers.js": ["answers.js", "text/javascript; charset=utf-8"],
  "/solver-core.js": ["solver-core.js", "text/javascript; charset=utf-8"],
  "/solver-worker.js": ["solver-worker.js", "text/javascript; charset=utf-8"],
  "/solver-benchmark.js": ["solver-benchmark.js", "text/javascript; charset=utf-8"],
  "/neural-model.json": ["neural-model.json", "application/json; charset=utf-8"]
};

for (const [file] of Object.values(files)) {
  if (file !== "neural-model.json") fs.accessSync(path.join(root, file));
}

http.createServer((request, response) => {
  const route = files[new URL(request.url, `http://${host}`).pathname];
  if (!route) {
    response.writeHead(404).end("Not found");
    return;
  }
  fs.readFile(path.join(root, route[0]), (error, content) => {
    if (error) response.writeHead(500).end("Could not load the game");
    else response.writeHead(200, { "Content-Type": route[1], "Cache-Control": "no-store" }).end(content);
  });
}).on("error", error => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use. If Smart Wordle Solver is running, open http://${host}:${port}.`);
    console.error("To restart Smart Wordle Solver, press Ctrl+C in its original server window, then run the launcher again.");
  } else {
    console.error(`Could not start Smart Wordle Solver: ${error.message}`);
  }
  process.exitCode = 1;
}).listen(port, host, () => {
  const url = `http://${host}:${port}`;
  console.log(`Smart Wordle Solver is running at ${url}`);
  if (process.argv.includes("--open")) spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
});
