/**
 * RCON 비밀번호 보관소.
 *
 * `.skripttool.json` 처럼 프로젝트 폴더(=Git 저장소일 수 있는 곳)에 두면 비밀번호가
 * 커밋될 수 있으므로, 비밀번호만 앱의 userData 폴더에 따로 저장합니다.
 *
 *   <userData>/rcon-secrets.json
 *   { "version": 1, "entries": { "127.0.0.1:25575": { "password": "<base64>", "encrypted": true } } }
 *
 * - Electron safeStorage(OS 키체인)를 쓸 수 있으면 암호화해서 저장합니다.
 * - 쓸 수 없는 환경(일부 Linux)에서는 평문을 base64로만 감싸고 `encrypted: false` 로
 *   표시합니다. 화면에는 어느 방식인지 알려 줍니다.
 * - 파일 권한은 0600 (소유자만 읽기/쓰기)으로 만듭니다.
 */
import { app, safeStorage } from "electron";
import fs from "node:fs/promises";
import path from "node:path";

type SecretEntry = {
  /** base64 문자열 (암호화했으면 암호문, 아니면 UTF-8 평문) */
  password: string;
  /** safeStorage 로 암호화했는지 */
  encrypted: boolean;
  updatedAt: string;
};

type SecretFile = {
  version: 1;
  entries: Record<string, SecretEntry>;
};

const FILE_NAME = "rcon-secrets.json";

function secretFilePath(): string {
  return path.join(app.getPath("userData"), FILE_NAME);
}

/** host:port 키. IPv6 대괄호 표기와 대소문자 차이를 흡수합니다. */
export function rconSecretKey(host: string, port: number): string {
  return `${String(host).trim().toLowerCase()}:${Math.trunc(port)}`;
}

async function readFile(): Promise<SecretFile> {
  try {
    const text = await fs.readFile(secretFilePath(), "utf8");
    const parsed = JSON.parse(text) as Partial<SecretFile>;
    if (parsed && typeof parsed === "object" && parsed.entries && typeof parsed.entries === "object") {
      return { version: 1, entries: parsed.entries as Record<string, SecretEntry> };
    }
  } catch {
    // 파일이 없거나 깨졌으면 빈 보관소로 시작합니다.
  }
  return { version: 1, entries: {} };
}

async function writeFile(data: SecretFile): Promise<void> {
  const target = secretFilePath();
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, `${JSON.stringify(data, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  // 기존 파일이 있었으면 mode 가 유지되지 않을 수 있어 한 번 더 맞춥니다.
  await fs.chmod(target, 0o600).catch(() => undefined);
}

export function rconEncryptionAvailable(): boolean {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    return false;
  }
}

/** 비밀번호를 저장합니다. null 이면 그 항목을 지웁니다. */
export async function saveRconSecret(host: string, port: number, password: string | null): Promise<boolean> {
  const key = rconSecretKey(host, port);
  const data = await readFile();
  if (password === null || password === "") {
    delete data.entries[key];
    await writeFile(data);
    return false;
  }
  const encrypted = rconEncryptionAvailable();
  const stored = encrypted
    ? safeStorage.encryptString(password).toString("base64")
    : Buffer.from(password, "utf8").toString("base64");
  data.entries[key] = { password: stored, encrypted, updatedAt: new Date().toISOString() };
  await writeFile(data);
  return true;
}

/** 저장된 비밀번호를 돌려줍니다. 없거나 지금 풀 수 없으면 null. */
export async function loadRconSecret(host: string, port: number): Promise<string | null> {
  const data = await readFile();
  const entry = data.entries[rconSecretKey(host, port)];
  if (!entry || typeof entry.password !== "string") {
    return null;
  }
  try {
    const raw = Buffer.from(entry.password, "base64");
    if (entry.encrypted) {
      // 다른 PC에서 옮겨 왔거나 OS 키체인을 쓸 수 없는 환경이면 복호화할 수 없습니다.
      // 이때 base64 를 그대로 글자로 읽으면 엉뚱한 비밀번호로 인증을 시도하므로 null 을 돌려줍니다.
      return rconEncryptionAvailable() ? safeStorage.decryptString(raw) : null;
    }
    return raw.toString("utf8");
  } catch {
    return null;
  }
}

/**
 * 비밀번호가 저장되어 있고 지금 쓸 수 있는지 (값 자체는 렌더러로 보내지 않습니다).
 * 복호화할 수 없는 항목(다른 PC·키체인 없음)은 '없음'으로 보아, 화면이 저장된 비밀번호가
 * 있다고 말한 뒤 리로드에서 실패하는 일이 없게 합니다.
 */
export async function hasRconSecret(host: string, port: number): Promise<boolean> {
  const data = await readFile();
  const entry = data.entries[rconSecretKey(host, port)];
  if (!entry || typeof entry.password !== "string" || entry.password.length === 0) {
    return false;
  }
  return entry.encrypted ? rconEncryptionAvailable() : true;
}

/** 보관 방식 설명 (설정 화면 안내용) */
export function rconStorageLabel(): string {
  return rconEncryptionAvailable()
    ? "OS 키체인(safeStorage)으로 암호화해 앱 데이터에 저장"
    : "앱 데이터 폴더에 저장 (이 환경에서는 OS 암호화를 쓸 수 없어 파일 권한 0600으로 보호)";
}
