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

  // 2) 마인크래프트 서버 폴더를 골랐다 (server.properties + plugins)
  const pluginsInServer = (await childDirectory(dir, "plugins")) ?? null;
  const propertiesInServer = await childFile(dir, "server.properties");
  if (pluginsInServer && (propertiesInServer || (await childDirectory(pluginsInServer, "Skript")))) {
    const { scriptsRoot, exists } = await existingSkriptScripts(pluginsInServer);
    return {
      kind: "server",
      openedPath: dir,
      scriptsRoot,
      pluginsRoot: pluginsInServer,
      serverDir: dir,
      serverPropertiesPath: propertiesInServer,
      note: exists
        ? "마인크래프트 서버 폴더 · plugins/Skript/scripts 의 .sk 파일을 엽니다."
        : "서버의 plugins/Skript/scripts 가 아직 없습니다. 새 파일을 만들면 그 경로에 저장합니다."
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
