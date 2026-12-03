import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";

const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const projectRoot = process.cwd();
const dataPath = path.join(projectRoot, "data");

const readServerMongoUri = () => {
  const envFile = path.join(projectRoot, "server", ".env");
  if (!existsSync(envFile)) return "";
  const match = readFileSync(envFile, "utf8").match(/^MONGO_URI\s*=\s*(.+)$/m);
  return match ? match[1].trim().replace(/^["']|["']$/g, "") : "";
};

const isLocalMongoUri = (uri) => {
  if (!uri) return true;
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(uri);
};

const isPortOpen = (port) =>
  new Promise((resolve) => {
    const socket = net.createConnection({ host: "127.0.0.1", port });

    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });

const findMongod = () => {
  if (process.env.MONGOD_PATH && existsSync(process.env.MONGOD_PATH)) {
    return process.env.MONGOD_PATH;
  }

  const pathCandidate = process.env.PATH?.split(path.delimiter)
    .map((entry) => path.join(entry, process.platform === "win32" ? "mongod.exe" : "mongod"))
    .find((candidate) => existsSync(candidate));

  if (pathCandidate) return pathCandidate;

  if (process.platform === "win32") {
    const roots = [
      "C:\\Program Files\\MongoDB\\Server",
      process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Programs", "MongoDB", "Server") : ""
    ].filter(Boolean);

    for (const mongoServerRoot of roots) {
      if (!existsSync(mongoServerRoot)) continue;
      const versions = readdirSync(mongoServerRoot).sort((a, b) =>
        b.localeCompare(a, undefined, { numeric: true })
      );
      for (const version of versions) {
        const candidate = path.join(mongoServerRoot, version, "bin", "mongod.exe");
        if (existsSync(candidate)) return candidate;
      }
    }
  }

  return null;
};

const children = [];

const startProcess = ({ name, command, args = [], shell = false }) => {
  const child = spawn(command, args, {
    cwd: projectRoot,
    stdio: "inherit",
    shell
  });

  child.on("exit", (code, signal) => {
    if (signal) {
      console.log(`${name} stopped with signal ${signal}`);
      return;
    }

    if (code !== 0) {
      console.error(`${name} exited with code ${code}`);
      stopAll(code);
    }
  });

  children.push(child);
  return child;
};

const waitForPort = async (port, timeoutMs = 8000) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isPortOpen(port)) return true;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return false;
};

const startMongo = async () => {
  const mongoUri = readServerMongoUri();
  if (!isLocalMongoUri(mongoUri)) {
    console.log("Using remote MongoDB URI from server/.env.");
    return;
  }

  if (await isPortOpen(27017)) {
    console.log("MongoDB is already running on port 27017.");
    return;
  }

  const mongod = findMongod();
  if (!mongod) {
    console.warn("MongoDB was not found. Install MongoDB Community Server or set MONGOD_PATH, then run npm run dev again.");
    return;
  }

  mkdirSync(dataPath, { recursive: true });
  console.log(`Starting MongoDB from ${mongod}`);
  startProcess({
    name: "mongodb",
    command: mongod,
    args: ["--dbpath", dataPath, "--bind_ip", "127.0.0.1", "--port", "27017"]
  });

  await waitForPort(27017);
};

await startMongo();

if (await isPortOpen(5000)) {
  console.log("Backend API is already running on port 5000.");
} else {
  startProcess({ name: "server", command: [npmCommand, "--prefix", "server", "run", "dev"].join(" "), shell: true });
}

startProcess({ name: "client", command: [npmCommand, "--prefix", "client", "run", "dev"].join(" "), shell: true });

const stopAll = (exitCode = 0) => {
  for (const child of children) {
    if (!child.killed) {
      if (process.platform === "win32") {
        try {
          execFileSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
        } catch {
          child.kill();
        }
      } else {
        child.kill();
      }
    }
  }

  process.exit(exitCode);
};

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));
