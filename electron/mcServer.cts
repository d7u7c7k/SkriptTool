/**
 * 마인크래프트 서버 폴더 읽기 도우미.
 *
 * 1) 워크스페이스 레이아웃 감지
 *    사용자가 고른 폴더가
 *      - 일반 스크립트 폴더        → 지금까지와 똑같이 그 폴더의 .sk 를 씁니다.
 *      - 서버의 plugins 폴더       → plugins/Skript/scripts 의 .sk 를 씁니다.
 *      - 마인크래프트 서버 폴더    → plugins/Skript/scripts 의 .sk 를 씁니다.
 *    를 알아내 scriptsRoot(실제 .sk 루트)와 pluginsRoot·serverDir 를 돌려줍니다.
 *
 * 2) server.properties 의 RCON 설정 읽기 (enable-rcon, rcon.port, rcon.password)
 *
 * 3) plugins 폴더의 .jar 들에서 plugin.yml 읽기 (애드온 목록 감지)
 *    - jar 전체를 풀지 않고 plugin.yml / paper-plugin.yml 만 골라 풉니다.
 *
 * 소켓·Electron 창과 무관한 순수 파일 작업이라 verify:completion 이 임시 폴더로
 * 실제 동작을 검사합니다.
 */
import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";

export type ScriptsLayoutKind = "scripts" | "plugins" | "server";

export type ScriptsLayout = {
  kind: ScriptsLayoutKind;
  /** 사용자가 고른 폴더 (그대로 다시 열 때 씁니다) */
  openedPath: string;
  /** .sk 파일을 읽고 쓰는 실제 폴더 (파일 경로·설정 파일이 여기 기준입니다) */
  scriptsRoot: string;
  /** 서버 plugins 폴더 (plugins 폴더·서버 폴더를 골랐을 때만) */
  pluginsRoot: string | null;
  /** server.properties 가 있는 서버 폴더 (알 수 있을 때만) */
  serverDir: string | null;
  /** 화면에 보여 줄 한 줄 안내 */
  note: string;
  /** server.properties 경로 (없으면 null) */
  serverPropertiesPath: string | null;
};

export type ServerRconInfo = {
  /** server.properties 경로 */
  path: string;
  /** enable-rcon=true 인지 */
  enableRcon: boolean;
  /** rcon.port (기본 25575) */
  port: number;
  /** rcon.password 가 비어 있지 않은지 */
  hasPassword: boolean;
  /** 필수 키가 몇 개 있었는지 (진단 안내용) */
  hasPortKey: boolean;
};

export type ServerVersionInfo = {
  /** 서버에서 읽은 Minecraft 버전 (예: "1.21.4"). 모르면 null */
  minecraft: string | null;
  /** 서버에 설치된 Skript 플러그인 버전 (예: "2.17.2"). 모르면 null */
  skript: string | null;
  /** 그 값을 어디서 읽었는지 (화면 안내용) */
  minecraftSource: string | null;
  skriptSource: string | null;
};

/** 서버 폴더 하나에서 한 번에 읽어 오는 정보 (열 때 자동 연결에 씁니다) */
export type ServerInspection = {
  serverDir: string | null;
  pluginsRoot: string | null;
  properties: { path: string; enableRcon: boolean; port: number; hasPassword: boolean } | null;
  plugins: PluginJarInfo[];
  versions: ServerVersionInfo;
};

/** server.properties 의 RCON 값 세팅 계획 (파일을 쓰기 전에 무엇이 바뀌는지 먼저 계산) */
export type RconPropertyPlan = {
  /** 새로 쓸 본문 */
  text: string;
  /** 실제로 바뀌는 것이 있는지 */
  changed: boolean;
  /** 새 본문 기준 enable-rcon */
  enableRcon: boolean;
  /** 새 본문 기준 rcon.port */
  port: number;
  /** 새 본문 기준 rcon.password (렌더러로 보내지 말 것) */
  password: string;
  /** 비밀번호를 이번에 새로 만든 것인지 */
  generatedPassword: boolean;
  /** 쓰기 전에 비밀번호가 있었는지 */
  hasPasswordBefore: boolean;
  /** 값을 바꾼 키 */
  replacedKeys: string[];
  /** 새로 추가한 키 */
  addedKeys: string[];
};

export type PluginJarInfo = {
  fileName: string;
  path: string;
  /** plugin.yml 에서 읽은 값 */
  name: string;
  version: string;
  description: string;
  main: string;
  apiVersion: string;
  /** depend / softdepend */
  depends: string[];
  softDepends: string[];
  /** plugin.yml 의 skripttool-syntaxes (있으면 자동완성 후보로 쓸 수 있습니다) */
  syntaxes: string[];
  /** Skript 애드온으로 보이는지 (depend 에 Skript 가 있거나 이름에 Skript 가 들어감) */
  skriptAddon: boolean;
  /** 읽지 못했을 때 이유 */
  error?: string;
};

/* ------------------------------ 폴더 도우미 ------------------------------ */

async function isDirectory(target: string): Promise<boolean> {
  const stats = await fs.stat(target).catch(() => null);
  return Boolean(stats && stats.isDirectory());
}

async function isFile(target: string): Promise<boolean> {
  const stats = await fs.stat(target).catch(() => null);
  return Boolean(stats && stats.isFile());
}

/** 대소문자 차이(Skript/skript)를 흡수해 하위 폴더를 찾습니다. */
async function childDirectory(parent: string, name: string): Promise<string | null> {
  const direct = path.join(parent, name);
  if (await isDirectory(direct)) {
    return direct;
  }
  const entries = await fs.readdir(parent, { withFileTypes: true }).catch(() => []);
  const found = entries.find((entry) => entry.isDirectory() && entry.name.toLowerCase() === name.toLowerCase());
  return found ? path.join(parent, found.name) : null;
}

async function childFile(parent: string, name: string): Promise<string | null> {
  const direct = path.join(parent, name);
  if (await isFile(direct)) {
    return direct;
  }
  const entries = await fs.readdir(parent, { withFileTypes: true }).catch(() => []);
  const found = entries.find((entry) => entry.isFile() && entry.name.toLowerCase() === name.toLowerCase());
  return found ? path.join(parent, found.name) : null;
}

/** plugins 폴더 안의 Skript/scripts 경로 (없어도 경로를 만들어 돌려줍니다). */
function skriptScriptsPath(pluginsRoot: string): string {
  return path.join(pluginsRoot, "Skript", "scripts");
}

/** plugins/Skript/scripts 가 실제로 있는지 확인하고, 있으면 실제 표기를 씁니다. */
async function existingSkriptScripts(pluginsRoot: string): Promise<{ scriptsRoot: string; exists: boolean }> {
  const skript = await childDirectory(pluginsRoot, "Skript");
  if (!skript) {
    return { scriptsRoot: skriptScriptsPath(pluginsRoot), exists: false };
  }
  const scripts = await childDirectory(skript, "scripts");
  if (!scripts) {
    return { scriptsRoot: path.join(skript, "scripts"), exists: false };
  }
  return { scriptsRoot: scripts, exists: true };
}

/**
 * 서버 루트임을 알려 주는 파일·폴더 이름.
 * 사용자는 plugins 폴더가 아니라 "마크 구동기(start.bat)"나 서버 폴더 자체를 고르는 일이 많습니다.
 */
const SERVER_ROOT_FILES = [
  "server.properties",
  "eula.txt",
  "bukkit.yml",
  "spigot.yml",
  "paper.yml",
  "paper-global.yml",
  "start.bat",
  "start.cmd",
  "start.sh",
  "run.bat",
  "run.cmd",
  "run.sh",
  "ops.json",
  "whitelist.json",
  "server.jar",
  "minecraft_server.jar"
];

/** `paper-1.21.4-196.jar`, `purpur-26.1.jar` 처럼 구동기 jar 도 서버 신호로 봅니다. */
function isServerJarName(name: string): boolean {
  return /^(paper|paperclip|spigot|purpur|craftbukkit|server|minecraft_server|fabric-server|forge)[-_]?/i.test(name) && /\.jar$/i.test(name);
}

/**
 * 고른 폴더가 마인크래프트 서버 루트인지 판단합니다.
 * plugins 폴더 하나만으로는 판단하지 않습니다(그건 plugins 폴더를 고른 경우입니다).
 * 돌려주는 signals 는 화면에 "왜 서버 폴더로 봤는지" 보여 줄 때 씁니다.
 */
export async function detectServerRoot(
  directory: string
): Promise<{ isServer: boolean; signals: string[]; pluginsRoot: string | null; propertiesPath: string | null }> {
  const dir = path.resolve(directory);
  const stats = await fs.stat(dir).catch(() => null);
  if (!stats || !stats.isDirectory()) {
    return { isServer: false, signals: [], pluginsRoot: null, propertiesPath: null };
  }

  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const fileNames = new Map(entries.filter((entry) => entry.isFile()).map((entry) => [entry.name.toLowerCase(), entry.name]));
  const dirNames = new Map(entries.filter((entry) => entry.isDirectory()).map((entry) => [entry.name.toLowerCase(), entry.name]));

  const signals: string[] = [];
  for (const candidate of SERVER_ROOT_FILES) {
    if (fileNames.has(candidate)) {
      signals.push(fileNames.get(candidate)!);
    }
  }
  for (const [lower, real] of fileNames) {
    if (isServerJarName(lower) && !signals.includes(real)) {
      signals.push(real);
      break;
    }
  }
  for (const folder of ["world", "world_nether", "logs"]) {
    if (dirNames.has(folder) && !signals.includes(dirNames.get(folder)!)) {
      signals.push(dirNames.get(folder)!);
      break;
    }
  }

  const plugins = dirNames.has("plugins") ? path.join(dir, dirNames.get("plugins")!) : null;
  const propertiesPath = fileNames.has("server.properties") ? path.join(dir, fileNames.get("server.properties")!) : null;

  // 서버 폴더로 보는 조건: server.properties/eula.txt/구동기/구동기 jar 중 하나,
  // 또는 plugins 폴더와 (world·logs·bukkit.yml 같은) 서버 흔적이 함께 있는 경우.
  const strong = signals.some((name) =>
    /^(server\.properties|eula\.txt|start\.|run\.|server\.jar|minecraft_server\.jar)/i.test(name) || isServerJarName(name)
  );
  const isServer = strong || (Boolean(plugins) && signals.length > 0);
  return { isServer, signals, pluginsRoot: plugins, propertiesPath };
}

async function serverDirOf(pluginsRoot: string): Promise<string | null> {
  const parent = path.dirname(pluginsRoot);
  if (parent === pluginsRoot) {
    return null;
  }
  const properties = await childFile(parent, "server.properties");
  return properties ? parent : null;
}

/**
 * 고른 폴더가 어떤 종류인지 판단합니다.
 * 일반 폴더는 예전과 완전히 같게(kind "scripts", scriptsRoot = 고른 폴더) 돌려줍니다.
 */
export async function detectScriptsLayout(selectedPath: string): Promise<ScriptsLayout> {
  const dir = path.resolve(selectedPath);
  const base = path.basename(dir).toLowerCase();
  const parent = path.dirname(dir);
  const parentBase = path.basename(parent).toLowerCase();

  // 1) plugins 폴더를 골랐거나, 고른 폴더 안에 Skript/scripts 가 있다
  const skriptChild = await childDirectory(dir, "Skript");
  const skriptScriptsChild = skriptChild ? await childDirectory(skriptChild, "scripts") : null;
  if (base === "plugins" || (skriptChild && skriptScriptsChild)) {
    const { scriptsRoot, exists } = await existingSkriptScripts(dir);
    const serverDir = await serverDirOf(dir);
    return {
      kind: "plugins",
      openedPath: dir,
      scriptsRoot,
      pluginsRoot: dir,
      serverDir,
      serverPropertiesPath: serverDir ? await childFile(serverDir, "server.properties") : null,
      note: exists
        ? "서버 plugins 폴더 · Skript/scripts 의 .sk 파일을 엽니다."
        : "plugins 폴더에 Skript/scripts 가 아직 없습니다. 새 파일을 만들면 그 경로에 저장합니다."
    };
  }

  // 2) 마인크래프트 서버 폴더(구동기·server.properties·server.jar·plugins 등)를 골랐다
  const serverRoot = await detectServerRoot(dir);
  const pluginsInServer = serverRoot.pluginsRoot ?? (await childDirectory(dir, "plugins")) ?? null;
  const propertiesInServer = serverRoot.propertiesPath ?? (await childFile(dir, "server.properties"));
  if (serverRoot.isServer) {
    const scripts = pluginsInServer
      ? await existingSkriptScripts(pluginsInServer)
      : { scriptsRoot: path.join(dir, "plugins", "Skript", "scripts"), exists: false };
    return {
      kind: "server",
      openedPath: dir,
      scriptsRoot: scripts.scriptsRoot,
      pluginsRoot: pluginsInServer,
      serverDir: dir,
      serverPropertiesPath: propertiesInServer,
      note: scripts.exists
        ? "마인크래프트 서버 폴더로 인식했습니다. plugins/Skript/scripts 의 .sk 파일을 엽니다."
        : pluginsInServer
          ? "서버의 plugins/Skript/scripts 가 아직 없습니다. 새 파일을 만들면 그 경로에 저장합니다."
          : "서버 폴더로 인식했습니다. plugins 폴더가 아직 없어 새 파일을 만들면 plugins/Skript/scripts 에 저장합니다."
    };
  }

  // 3) plugins/Skript 폴더를 골랐다
  if (base === "skript" && parentBase === "plugins") {
    const scripts = await childDirectory(dir, "scripts");
    const serverDir = await serverDirOf(parent);
    return {
      kind: "plugins",
      openedPath: dir,
      scriptsRoot: scripts ?? path.join(dir, "scripts"),
      pluginsRoot: parent,
      serverDir,
      serverPropertiesPath: serverDir ? await childFile(serverDir, "server.properties") : null,
      note: scripts ? "Skript 폴더 · scripts 의 .sk 파일을 엽니다." : "scripts 폴더가 아직 없습니다. 새 파일을 만들면 여기에 저장합니다."
    };
  }

  // 4) plugins/Skript/scripts 폴더를 골랐다
  if (base === "scripts" && parentBase === "skript") {
    const pluginsRoot = path.dirname(parent);
    const pluginsBase = path.basename(pluginsRoot).toLowerCase();
    const resolvedPlugins = pluginsBase === "plugins" ? pluginsRoot : null;
    const serverDir = resolvedPlugins ? await serverDirOf(resolvedPlugins) : null;
    return {
      kind: "plugins",
      openedPath: dir,
      scriptsRoot: dir,
      pluginsRoot: resolvedPlugins,
      serverDir,
      serverPropertiesPath: serverDir ? await childFile(serverDir, "server.properties") : null,
      note: "Skript scripts 폴더의 .sk 파일을 엽니다."
    };
  }

  // 5) 그 밖의 폴더 — 예전과 똑같이 그 폴더의 .sk 를 씁니다.
  return {
    kind: "scripts",
    openedPath: dir,
    scriptsRoot: dir,
    pluginsRoot: null,
    serverDir: null,
    serverPropertiesPath: null,
    note: "스크립트 폴더 · 이 폴더의 .sk 파일을 엽니다."
  };
}

/* ---------------------------- server.properties ---------------------------- */

/**
 * server.properties 를 읽습니다. Java Properties 형식의 최소 구현:
 *  - `#`, `!` 로 시작하는 줄은 주석
 *  - 첫 번째 이스케이프되지 않은 `=` 또는 `:` 에서 키/값을 나눔
 *  - `\:` `\=` `\\` `\n` 이스케이프 해제
 */
export function parseServerProperties(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  const lines = String(text ?? "").replace(/^\uFEFF/, "").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith("!")) {
      continue;
    }
    let key = "";
    let value = "";
    let escaped = false;
    let splitAt = -1;
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (char === "\\") {
        escaped = true;
        continue;
      }
      if (char === "=" || char === ":") {
        splitAt = index;
        break;
      }
    }
    const rawKey = splitAt < 0 ? line : line.slice(0, splitAt);
    const rawValue = splitAt < 0 ? "" : line.slice(splitAt + 1);
    key = unescapeProperty(rawKey).trim();
    value = unescapeProperty(rawValue.trim());
    if (key) {
      result[key] = value;
    }
  }
  return result;
}

function unescapeProperty(text: string): string {
  return text.replace(/\\(.)/g, (_match, char: string) => {
    if (char === "n") {
      return "\n";
    }
    if (char === "t") {
      return "\t";
    }
    return char;
  });
}

/** server.properties 본문에서 RCON 관련 값만 뽑습니다. */
export function rconInfoFromProperties(text: string, filePath = "server.properties"): ServerRconInfo {
  const values = parseServerProperties(text);
  const enableRcon = String(values["enable-rcon"] ?? "").trim().toLowerCase() === "true";
  const rawPort = Number.parseInt(String(values["rcon.port"] ?? "").trim(), 10);
  const port = Number.isInteger(rawPort) && rawPort >= 1 && rawPort <= 65535 ? rawPort : 25575;
  const password = String(values["rcon.password"] ?? "");
  return {
    path: filePath,
    enableRcon,
    port,
    hasPassword: password.trim().length > 0,
    hasPortKey: values["rcon.port"] !== undefined
  };
}

/** 서버 폴더의 server.properties 를 읽습니다. 없으면 null. */
export async function readServerProperties(serverDir: string | null): Promise<{ path: string; text: string; info: ServerRconInfo } | null> {
  if (!serverDir) {
    return null;
  }
  const filePath = await childFile(serverDir, "server.properties");
  if (!filePath) {
    return null;
  }
  const text = await fs.readFile(filePath, "utf8").catch(() => "");
  if (!text) {
    return null;
  }
  return { path: filePath, text, info: rconInfoFromProperties(text, filePath) };
}

/** server.properties 의 rcon.password (없으면 null). 설정 화면의 "불러오기"에 씁니다. */
export async function readServerPropertiesPassword(serverDir: string | null): Promise<string | null> {
  const read = await readServerProperties(serverDir);
  if (!read) {
    return null;
  }
  const values = parseServerProperties(read.text);
  const password = String(values["rcon.password"] ?? "").trim();
  return password ? password : null;
}

/* ------------------- server.properties RCON 자동 설정 ------------------- */

/**
 * RCON 비밀번호로 쓸 무작위 문자열.
 *  - server.properties 값이라 `=` `:` `\` 없이 영문·숫자만 씁니다(이스케이프 문제 방지).
 *  - 20자면 사람이 읽어 옮기기도 어렵지 않으면서 추측은 어렵습니다.
 */
export function generateRconPassword(length = 20): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = randomBytes(Math.max(8, length));
  let out = "";
  for (let index = 0; index < Math.max(8, length); index += 1) {
    out += alphabet[bytes[index] % alphabet.length];
  }
  return out;
}

/** 한 줄에서 속성 키만 꺼냅니다(주석·이스케이프 규칙은 parseServerProperties 와 같습니다). */
function propertyKeyOfLine(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("!")) {
    return null;
  }
  let escaped = false;
  for (let index = 0; index < trimmed.length; index += 1) {
    const char = trimmed[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\") {
      escaped = true;
      continue;
    }
    if (char === "=" || char === ":") {
      return unescapeProperty(trimmed.slice(0, index)).trim();
    }
  }
  return unescapeProperty(trimmed).trim();
}

/**
 * server.properties 본문에 RCON 설정을 켜는 계획을 만듭니다(파일은 건드리지 않습니다).
 *
 *  - enable-rcon=true · rcon.port(없을 때만 25575) · rcon.password(비어 있을 때만 새로 생성)
 *  - 이미 쓰는 키는 값만 바꾸고, 주석·다른 키·줄 순서·줄바꿈(CRLF/LF)·BOM 은 그대로 둡니다.
 *  - 이미 켜져 있고 비밀번호도 있으면 changed=false 로 본문을 그대로 돌려줍니다.
 */
export function planRconProperties(
  text: string,
  options: { password?: string; port?: number; generatePassword?: () => string } = {}
): RconPropertyPlan {
  const source = String(text ?? "");
  const values = parseServerProperties(source);
  const enableRconBefore = String(values["enable-rcon"] ?? "").trim().toLowerCase() === "true";
  const passwordBefore = String(values["rcon.password"] ?? "").trim();
  const rawPort = Number.parseInt(String(values["rcon.port"] ?? "").trim(), 10);
  const port =
    Number.isInteger(rawPort) && rawPort >= 1 && rawPort <= 65535
      ? rawPort
      : Number.isInteger(options.port) && (options.port as number) >= 1 && (options.port as number) <= 65535
        ? (options.port as number)
        : 25575;

  const needEnable = !enableRconBefore;
  const needPort = values["rcon.port"] === undefined;
  const needPassword = passwordBefore.length === 0;
  const generatedPassword = needPassword;
  const password = needPassword
    ? (options.password ?? "").trim() || (options.generatePassword ?? generateRconPassword)()
    : passwordBefore;

  if (!needEnable && !needPort && !needPassword) {
    return {
      text: source,
      changed: false,
      enableRcon: true,
      port,
      password,
      generatedPassword: false,
      hasPasswordBefore: true,
      replacedKeys: [],
      addedKeys: []
    };
  }

  const hasBom = source.startsWith("\uFEFF");
  const bom = hasBom ? "\uFEFF" : "";
  const body = hasBom ? source.slice(1) : source;
  const eol = body.includes("\r\n") ? "\r\n" : "\n";
  const endsWithEol = /(\r\n|\n|\r)$/.test(body);
  const lines = body.split(/\r?\n/);
  if (endsWithEol) {
    // 마지막 빈 줄은 "줄바꿈으로 끝난다"는 표시이며, 새 키를 넣을 때 다시 붙입니다.
    lines.pop();
  }

  const replacedKeys: string[] = [];
  const addedKeys: string[] = [];

  const setValue = (key: string, value: string) => {
    const index = lines.findIndex((line) => propertyKeyOfLine(line) === key);
    if (index < 0) {
      lines.push(`${key}=${value}`);
      addedKeys.push(key);
      return;
    }
    const line = lines[index];
    const separator = /^([ \t]*)([^=:]*)([ \t]*[=:][ \t]*)([\s\S]*)$/.exec(line);
    lines[index] = separator ? `${separator[1]}${separator[2]}${separator[3]}${value}` : `${key}=${value}`;
    replacedKeys.push(key);
  };

  if (needEnable) {
    setValue("enable-rcon", "true");
  }
  if (needPort) {
    setValue("rcon.port", String(port));
  }
  if (needPassword) {
    setValue("rcon.password", password);
  }

  return {
    text: `${bom}${lines.join(eol)}${endsWithEol ? eol : ""}`,
    changed: true,
    enableRcon: true,
    port,
    password,
    generatedPassword,
    hasPasswordBefore: passwordBefore.length > 0,
    replacedKeys,
    addedKeys
  };
}

/**
 * 서버 폴더의 server.properties 에 RCON 을 켬니다. (파일이 없으면 아무것도 하지 않습니다)
 *  - 원본을 server.properties.skripttool-backup 으로 한 번 남깁니다(이미 있으면 그대로).
 *  - 임시 파일에 쓴 뒤 이름을 바꿔, 쓰다 멈춰도 원본이 깨지지 않게 합니다.
 *  - 돌려주는 password 는 main 프로세스가 safeStorage 에 저장할 때만 쓰고 렌더러로 보내지 않습니다.
 */
export async function ensureServerRcon(
  serverDir: string | null
): Promise<{
  found: boolean;
  path: string | null;
  changed: boolean;
  enableRcon: boolean;
  port: number;
  hasPassword: boolean;
  password: string | null;
  generatedPassword: boolean;
  backupPath: string | null;
  message: string;
}> {
  const read = await readServerProperties(serverDir);
  if (!read) {
    return {
      found: false,
      path: null,
      changed: false,
      enableRcon: false,
      port: 25575,
      hasPassword: false,
      password: null,
      generatedPassword: false,
      backupPath: null,
      message: serverDir
        ? "서버 폴더에 server.properties 가 없어 RCON 을 자동 설정하지 못했습니다."
        : "server.properties 를 찾지 못해 RCON 을 자동 설정하지 못했습니다."
    };
  }

  const plan = planRconProperties(read.text);
  if (!plan.changed) {
    return {
      found: true,
      path: read.path,
      changed: false,
      enableRcon: plan.enableRcon,
      port: plan.port,
      hasPassword: true,
      password: plan.password,
      generatedPassword: false,
      backupPath: null,
      message: "server.properties 에 RCON 이 이미 켜져 있습니다."
    };
  }

  let backupPath: string | null = null;
  try {
    const backup = path.join(path.dirname(read.path), `${path.basename(read.path)}.skripttool-backup`);
    const existingBackup = await fs.stat(backup).catch(() => null);
    if (!existingBackup) {
      await fs.writeFile(backup, read.text, "utf8");
      backupPath = backup;
    } else {
      backupPath = backup;
    }
    const temporary = `${read.path}.skripttool-tmp`;
    await fs.writeFile(temporary, plan.text, "utf8");
    await fs.rename(temporary, read.path);
  } catch (error) {
    return {
      found: true,
      path: read.path,
      changed: false,
      enableRcon: plan.enableRcon,
      port: plan.port,
      hasPassword: !plan.generatedPassword,
      password: plan.generatedPassword ? null : plan.password,
      generatedPassword: false,
      backupPath,
      message: `server.properties 에 RCON 을 쓰지 못했습니다: ${
        error instanceof Error && error.message ? error.message : "파일 쓰기 실패"
      }`
    };
  }

  return {
    found: true,
    path: read.path,
    changed: true,
    enableRcon: true,
    port: plan.port,
    hasPassword: true,
    password: plan.password,
    generatedPassword: plan.generatedPassword,
    backupPath,
    message: `server.properties 에 RCON 을 자동 설정했습니다 (rcon.port=${plan.port}${plan.generatedPassword ? ", 비밀번호 새로 만듦" : ""}).`
  };
}

/* ------------------------------ plugins .jar ------------------------------ */

const MAX_JAR_BYTES = 64 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 1024 * 1024;
const SIGNATURE_EOCD = 0x06054b50;
const SIGNATURE_CENTRAL = 0x02014b50;
const SIGNATURE_LOCAL = 0x04034b50;

type ZipEntry = {
  name: string;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  localOffset: number;
};

function findEndOfCentralDirectory(buffer: Buffer): number {
  const minimum = Math.max(0, buffer.length - 0xffff - 22);
  for (let offset = buffer.length - 22; offset >= minimum; offset -= 1) {
    if (buffer.readUInt32LE(offset) === SIGNATURE_EOCD) {
      return offset;
    }
  }
  return -1;
}

function readZipEntries(buffer: Buffer): ZipEntry[] {
  if (buffer.length < 22) {
    throw new Error("jar 파일이 너무 작습니다.");
  }
  const eocd = findEndOfCentralDirectory(buffer);
  if (eocd < 0) {
    throw new Error("ZIP 형식이 아닙니다.");
  }
  const entryCount = buffer.readUInt16LE(eocd + 10);
  const directorySize = buffer.readUInt32LE(eocd + 12);
  const directoryOffset = buffer.readUInt32LE(eocd + 16);
  if (entryCount === 0xffff || directoryOffset === 0xffffffff || directorySize === 0xffffffff) {
    throw new Error("ZIP64 형식 jar 는 아직 지원하지 않습니다.");
  }
  const entries: ZipEntry[] = [];
  let cursor = directoryOffset;
  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== SIGNATURE_CENTRAL) {
      break;
    }
    const method = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const nameStart = cursor + 46;
    const nameEnd = nameStart + nameLength;
    if (nameEnd > buffer.length) {
      break;
    }
    entries.push({
      name: buffer.subarray(nameStart, nameEnd).toString("utf8"),
      method,
      compressedSize,
      uncompressedSize,
      localOffset
    });
    cursor = nameEnd + extraLength + commentLength;
  }
  return entries;
}

function readZipEntry(buffer: Buffer, entry: ZipEntry): Buffer {
  const local = entry.localOffset;
  if (local + 30 > buffer.length || buffer.readUInt32LE(local) !== SIGNATURE_LOCAL) {
    throw new Error(`jar 항목 머리를 읽지 못했습니다: ${entry.name}`);
  }
  const nameLength = buffer.readUInt16LE(local + 26);
  const extraLength = buffer.readUInt16LE(local + 28);
  const start = local + 30 + nameLength + extraLength;
  const end = start + entry.compressedSize;
  if (start > buffer.length || end > buffer.length || end < start) {
    throw new Error(`jar 항목 데이터가 잘렸습니다: ${entry.name}`);
  }
  const data = buffer.subarray(start, end);
  if (entry.method === 0) {
    return Buffer.from(data);
  }
  if (entry.method === 8) {
    return zlib.inflateRawSync(data, { maxOutputLength: MAX_MANIFEST_BYTES + 1 });
  }
  throw new Error(`지원하지 않는 압축 방식입니다: ${entry.name}`);
}

/** jar 안에서 plugin.yml / paper-plugin.yml 을 찾습니다. */
function findManifestEntry(entries: ZipEntry[]): ZipEntry | null {
  const candidates = ["plugin.yml", "paper-plugin.yml"];
  for (const candidate of candidates) {
    const exact = entries.find((entry) => entry.name === candidate);
    if (exact) {
      return exact;
    }
    const nested = entries.find((entry) => entry.name.toLowerCase().endsWith(`/${candidate}`));
    if (nested) {
      return nested;
    }
  }
  return null;
}

/** plugin.yml 의 최상위 `key: value` 와 `key:` 아래 `- 목록` 만 읽습니다. */
function parseManifestKeys(text: string): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  let currentListKey: string | null = null;
  let blockKey: string | null = null;
  let blockLines: string[] = [];

  const flushBlock = () => {
    if (blockKey) {
      result[blockKey] = blockLines.map((line) => line.trim()).join("\n").trim();
    }
    blockKey = null;
    blockLines = [];
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+#.*$/, "");
    if (!line.trim()) {
      if (blockKey) {
        blockLines.push("");
      }
      continue;
    }
    const indent = /^[ \t]*/.exec(line)?.[0].replace(/\t/g, "  ").length ?? 0;
    if (indent > 0) {
      if (currentListKey && /^\s*-\s*/.test(line)) {
        const value = line.replace(/^\s*-\s*/, "").trim().replace(/^['"]|['"]$/g, "");
        const list = Array.isArray(result[currentListKey]) ? (result[currentListKey] as string[]) : [];
        list.push(value);
        result[currentListKey] = list;
      } else if (blockKey) {
        blockLines.push(line);
      }
      continue;
    }
    flushBlock();
    currentListKey = null;
    const match = /^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/.exec(line);
    if (!match) {
      continue;
    }
    const key = match[1];
    const rest = match[2].trim();
    if (rest === "" || rest === "|" || rest === ">" || rest === "|-" || rest === ">-") {
      if (rest === "") {
        currentListKey = key;
        result[key] = [];
      } else {
        blockKey = key;
      }
      continue;
    }
    result[key] = rest.replace(/^['"]|['"]$/g, "");
  }
  flushBlock();
  return result;
}

function asText(value: string | string[] | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

function asList(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => item.trim()).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return value.split(/\s*,\s*/).map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

/**
 * plugins 폴더의 .jar 들을 읽어 애드온 목록을 만듭니다.
 * plugin.yml 이 없거나 깨진 jar 도 목록에 남기고 이유를 적습니다(조용히 사라지지 않게).
 */
export async function scanPluginJars(pluginsRoot: string): Promise<PluginJarInfo[]> {
  const entries = await fs.readdir(pluginsRoot, { withFileTypes: true }).catch(() => []);
  const jars = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".jar"))
    .map((entry) => path.join(pluginsRoot, entry.name))
    .sort((left, right) => left.localeCompare(right, "ko"));

  const result: PluginJarInfo[] = [];
  for (const jarPath of jars) {
    const fileName = path.basename(jarPath);
    const base: PluginJarInfo = {
      fileName,
      path: jarPath,
      name: fileName.replace(/\.jar$/i, ""),
      version: "",
      description: "",
      main: "",
      apiVersion: "",
      depends: [],
      softDepends: [],
      syntaxes: [],
      skriptAddon: false
    };
    try {
      const stats = await fs.stat(jarPath);
      if (stats.size > MAX_JAR_BYTES) {
        throw new Error("jar 파일이 너무 큽니다(64MB 초과).");
      }
      const buffer = await fs.readFile(jarPath);
      const zipEntries = readZipEntries(buffer);
      const manifestEntry = findManifestEntry(zipEntries);
      if (!manifestEntry) {
        throw new Error("plugin.yml 또는 paper-plugin.yml 이 없습니다.");
      }
      if (manifestEntry.uncompressedSize > MAX_MANIFEST_BYTES) {
        throw new Error("plugin.yml 이 너무 큽니다.");
      }
      const text = readZipEntry(buffer, manifestEntry).toString("utf8");
      const keys = parseManifestKeys(text);
      const name = asText(keys["name"]);
      if (!name) {
        throw new Error(`${path.basename(manifestEntry.name)} 에 name 항목이 없습니다.`);
      }
      const depends = asList(keys["depend"]);
      const softDepends = asList(keys["softdepend"]);
      const syntaxes = [...asList(keys["skripttool-syntaxes"]), ...asList(keys["syntaxes"])];
      result.push({
        ...base,
        name,
        version: asText(keys["version"]) || "",
        description: asText(keys["description"]),
        main: asText(keys["main"]),
        apiVersion: asText(keys["api-version"]),
        depends,
        softDepends,
        syntaxes,
        skriptAddon:
          [...depends, ...softDepends].some((dependency) => dependency.toLowerCase() === "skript") ||
          /skript/i.test(name)
      });
    } catch (error) {
      result.push({
        ...base,
        error: error instanceof Error && error.message ? error.message : "jar 를 읽지 못했습니다."
      });
    }
  }
  return result;
}

/** layouts 에서 plugins 폴더를 찾아 jar 목록을 읽습니다. 없으면 빈 목록. */
export async function scanPluginsForLayout(layout: ScriptsLayout): Promise<{ pluginsRoot: string | null; items: PluginJarInfo[] }> {
  if (!layout.pluginsRoot) {
    return { pluginsRoot: null, items: [] };
  }
  if (!(await isDirectory(layout.pluginsRoot))) {
    return { pluginsRoot: layout.pluginsRoot, items: [] };
  }
  return { pluginsRoot: layout.pluginsRoot, items: await scanPluginJars(layout.pluginsRoot) };
}

/* --------------------------- 서버 버전 자동 감지 --------------------------- */

/** 문자열에서 첫 번째 `x.y` 또는 `x.y.z` 모양의 버전을 꺼냅니다. */
export function normalizeDetectedVersion(value: string | null | undefined): string | null {
  const text = String(value ?? "");
  const match = /(\d+\.\d+(?:\.\d+)?)/.exec(text);
  return match ? match[1] : null;
}

/** `git-Paper-196 (MC: 1.21.4)` 같은 version_history.json 값에서 MC 버전을 꺼냅니다. */
export function minecraftVersionFromHistory(text: string): string | null {
  try {
    const parsed = JSON.parse(String(text ?? "")) as Record<string, unknown>;
    const current = typeof parsed.currentVersion === "string" ? parsed.currentVersion : "";
    const inside = /\(MC:\s*([0-9][0-9.]*)\)/i.exec(current);
    if (inside) {
      return normalizeDetectedVersion(inside[1]);
    }
    return normalizeDetectedVersion(current);
  } catch {
    const loose = /\(MC:\s*([0-9][0-9.]*)\)/i.exec(String(text ?? ""));
    return loose ? normalizeDetectedVersion(loose[1]) : null;
  }
}

/** 서버 로그에서 `Starting minecraft server version 1.21.4` 를 찾습니다. */
export function minecraftVersionFromLog(text: string): string | null {
  const match = /Starting minecraft server version\s+([0-9][0-9.]*)/i.exec(String(text ?? ""));
  return match ? normalizeDetectedVersion(match[1]) : null;
}

/** 파일 이름에서 구동기 jar 의 MC 버전을 꺼냅니다. (paper-1.21.4-196.jar → 1.21.4) */
export function minecraftVersionFromJarName(fileName: string): string | null {
  const base = fileName.replace(/\.jar$/i, "");
  if (!/^(paper|paperclip|spigot|purpur|craftbukkit|server|minecraft_server)/i.test(base)) {
    return null;
  }
  return normalizeDetectedVersion(base.replace(/^(paper|paperclip|spigot|purpur|craftbukkit|server|minecraft_server)[-_]?/i, ""));
}

/** plugins 폴더의 jar 이름·plugin.yml 에서 Skript 플러그인 버전을 꺼냅니다. */
export function skriptVersionFromPlugins(plugins: PluginJarInfo[]): { version: string | null; source: string | null } {
  for (const plugin of plugins) {
    const looksLikeSkript =
      plugin.name.trim().toLowerCase() === "skript" || /^skript([-_]|$)/i.test(plugin.fileName.replace(/\.jar$/i, ""));
    if (!looksLikeSkript) {
      continue;
    }
    const fromName = normalizeDetectedVersion(plugin.fileName.replace(/\.jar$/i, "").replace(/^skript[-_\s]*/i, ""));
    const fromVersion = normalizeDetectedVersion(plugin.version);
    if (fromVersion || fromName) {
      return { version: fromVersion ?? fromName, source: `plugins/${plugin.fileName}` };
    }
  }
  return { version: null, source: null };
}

/**
 * 서버 폴더에서 Minecraft·Skript 버전을 읽습니다.
 *  - Minecraft: version_history.json → logs/latest.log → 구동기 jar 파일 이름
 *  - Skript: plugins 의 Skript jar (plugin.yml version 또는 파일 이름)
 * 읽지 못하면 null 로 두고, 화면은 "버전을 읽지 못했습니다"라고 안내합니다.
 */
export async function detectServerVersions(serverDir: string | null, plugins: PluginJarInfo[] = []): Promise<ServerVersionInfo> {
  const skript = skriptVersionFromPlugins(plugins);
  const result: ServerVersionInfo = {
    minecraft: null,
    skript: skript.version,
    minecraftSource: null,
    skriptSource: skript.source
  };
  if (!serverDir) {
    return result;
  }

  const historyPath = await childFile(serverDir, "version_history.json");
  if (historyPath) {
    const text = await fs.readFile(historyPath, "utf8").catch(() => "");
    const version = minecraftVersionFromHistory(text);
    if (version) {
      result.minecraft = version;
      result.minecraftSource = path.basename(historyPath);
      return result;
    }
  }

  const logsDir = await childDirectory(serverDir, "logs");
  const latestLog = logsDir ? await childFile(logsDir, "latest.log") : null;
  if (latestLog) {
    const text = await fs.readFile(latestLog, "utf8").catch(() => "");
    const tail = text.length > 256 * 1024 ? text.slice(-256 * 1024) : text;
    const version = minecraftVersionFromLog(tail);
    if (version) {
      result.minecraft = version;
      result.minecraftSource = "logs/latest.log";
      return result;
    }
  }

  const entries = await fs.readdir(serverDir, { withFileTypes: true }).catch(() => []);
  const jarNames = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".jar"))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right, "ko"));
  for (const name of jarNames) {
    const version = minecraftVersionFromJarName(name);
    if (version) {
      result.minecraft = version;
      result.minecraftSource = name;
      break;
    }
  }
  return result;
}

/**
 * 서버 폴더(또는 plugins 폴더)를 열었을 때 한 번에 읽는 정보.
 * 파일을 쓰지는 않습니다(server.properties 쓰기는 ensureServerRcon 이 합니다).
 */
export async function inspectServer(layout: ScriptsLayout): Promise<ServerInspection> {
  const scanned = await scanPluginsForLayout(layout);
  const read = await readServerProperties(layout.serverDir);
  return {
    serverDir: layout.serverDir,
    pluginsRoot: scanned.pluginsRoot,
    properties: read
      ? { path: read.path, enableRcon: read.info.enableRcon, port: read.info.port, hasPassword: read.info.hasPassword }
      : null,
    plugins: scanned.items,
    versions: await detectServerVersions(layout.serverDir, scanned.items)
  };
}
