/**
 * 서버 폴더 자동 연결 — Electron이 읽어 온 서버 정보를 프로젝트 설정으로 바꾸는 순수 로직.
 *
 * 사용자가 plugins 폴더가 아니라 **마크 서버 폴더(구동기·start.bat)** 를 열어도
 *  - plugins/Skript/scripts 를 스크립트 폴더로 잡고(레이아웃: electron/mcServer.cts)
 *  - server.properties 의 RCON 을 켜고 비밀번호를 앱 데이터에 저장하며(main 프로세스)
 *  - plugins/*.jar 를 읽어 애드온·버전을 프로젝트 설정에 자동으로 채웁니다(이 파일).
 *
 * 이 파일은 Monaco·Electron 없이 돌아가므로 `npm run verify:completion` 이 검사합니다.
 */
import {
  createDefaultEnvironment,
  findAddonPackage,
  getAddonAvailability,
  getCompatibleSkriptReleases,
  isSupportedMinecraftVersion,
  minecraftVersions,
  toggleAddon,
  type EnvironmentConfig
} from "../catalog";

/** Electron이 보내는 서버 정보 (vite-env.d.ts 의 ServerConnectDto 와 같은 모양) */
export type DetectedPlugin = {
  fileName: string;
  name?: string;
  version?: string;
  skriptAddon?: boolean;
  error?: string;
};

export type ServerConnectInfo = {
  ok?: boolean;
  kind?: "scripts" | "plugins" | "server";
  serverDir?: string | null;
  pluginsRoot?: string | null;
  properties?: { path: string; enableRcon: boolean; port: number; hasPassword: boolean } | null;
  rcon?: { host: string; port: number; hasPassword: boolean; autoConnected: boolean; message?: string } | null;
  versions?: {
    minecraft?: string | null;
    skript?: string | null;
    minecraftSource?: string | null;
    skriptSource?: string | null;
  } | null;
  plugins?: DetectedPlugin[];
  /** 이번에 server.properties 를 고쳐 RCON 을 켰는지 */
  autoConfigured?: boolean;
  /** 고치기 전 원본 백업 경로 */
  backupPath?: string | null;
  notes?: string[];
};

/** server.properties 를 이번에 자동 설정했을 때 화면에 띄우는 문구 (요청 그대로) */
export const AUTO_RCON_NOTICE =
  "server.properties에 RCON을 자동 설정했습니다. 마크 서버를 한 번 재시작하면 리로드가 바로 동작합니다.";

/**
 * plugins/*.jar 파일 이름·plugin.yml 이름과 카탈로그 애드온을 잇는 표.
 * 이름은 소문자·영숫자만 남겨 비교합니다(SkBee = skbee, skript-gui = skriptgui).
 */
const ADDON_ALIASES: Record<string, string[]> = {
  skbee: ["skbee"],
  "skript-gui": ["skriptgui", "skgui"],
  skquery: ["skquery"],
  "skript-yaml": ["skriptyaml", "skyaml"],
  "skript-db": ["skriptdb"],
  disky: ["disky"],
  "skript-reflect": ["skriptreflect"],
  "skript-placeholders": ["skriptplaceholders"],
  "skript-packet": ["skriptpacket"],
  "skript-advancements": ["skriptadvancements"],
  skrayfall: ["skrayfall"],
  skellett: ["skellett"],
  tuske: ["tuske"],
  "skripttool-nametag": ["skripttoolnametag", "nametagtool"]
};

function aliasKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** jar 이름의 버전 꼬리(`-2.1.0`, `_v1.2`)를 떼어 애드온 이름만 남깁니다. */
function addonStem(fileName: string): string {
  return fileName
    .replace(/\.jar$/i, "")
    .replace(/[-_ ]?v?\d+(?:\.\d+)*.*$/, "")
    .trim();
}

const ALIAS_TO_ID = new Map<string, string>();
for (const [id, aliases] of Object.entries(ADDON_ALIASES)) {
  for (const alias of [...aliases, aliasKey(id)]) {
    ALIAS_TO_ID.set(aliasKey(alias), id);
  }
}

/** Skript 본체 jar 는 애드온이 아니라 플랫폼이라 목록에서 뺍니다. */
export function isSkriptCoreJar(plugin: DetectedPlugin): boolean {
  const name = (plugin.name ?? "").trim().toLowerCase();
  if (name === "skript") {
    return true;
  }
  return /^skript([-_]|$)/i.test(plugin.fileName.replace(/\.jar$/i, "")) && !/skript[-_]?(gui|yaml|db|reflect|placeholders|packet|advancements)/i.test(plugin.fileName);
}

/** plugins 목록에서 카탈로그 애드온을 찾아냅니다 (중복 없이, 카탈로그 순서 아님). */
export function matchDetectedAddons(plugins: DetectedPlugin[]): Array<{ id: string; name: string; pluginVersion: string }> {
  const found = new Map<string, { id: string; name: string; pluginVersion: string }>();
  for (const plugin of plugins) {
    if (plugin.error || isSkriptCoreJar(plugin)) {
      continue;
    }
    const candidates = [plugin.name ?? "", addonStem(plugin.fileName)];
    for (const candidate of candidates) {
      const key = aliasKey(candidate);
      if (!key) {
        continue;
      }
      const id = ALIAS_TO_ID.get(key) ?? ALIAS_TO_ID.get(aliasKey(candidate.split(/[-_ ]/)[0] ?? ""));
      if (!id) {
        continue;
      }
      const addon = findAddonPackage(id);
      if (addon && !found.has(id)) {
        found.set(id, { id, name: addon.name, pluginVersion: (plugin.version ?? "").trim() });
      }
      break;
    }
  }
  return [...found.values()];
}

/* ---------------------------- 버전 맞추기 ---------------------------- */

function versionParts(version: string): number[] {
  return version
    .split(/[.\-+ ]/)
    .map((part) => Number.parseInt(part, 10))
    .filter((value) => Number.isFinite(value));
}

/** "1.21.4" 와 "26.1" 처럼 표기가 달라도 자리별로 비교합니다. */
export function compareMinecraftVersion(left: string, right: string): number {
  const a = versionParts(left);
  const b = versionParts(right);
  const size = Math.max(a.length, b.length);
  for (let index = 0; index < size; index += 1) {
    const diff = (a[index] ?? 0) - (b[index] ?? 0);
    if (diff !== 0) {
      return diff > 0 ? 1 : -1;
    }
  }
  return 0;
}

/**
 * 서버에서 읽은 MC 버전을 프로젝트 버전으로 바꿉니다.
 *  - 목록에 그대로 있으면 그대로 (26.5 처럼 26.x 라인도 그대로)
 *  - 목록에 없으면(예: 1.21.6) 그보다 낮은 가장 가까운 목록 버전으로 맞춥니다.
 * 목록은 UI 선택지라, 없는 버전을 저장하면 다음에 버전 목록이 어긋납니다.
 */
export function mapDetectedMinecraft(detected: string | null | undefined): { version: string | null; mapped: boolean } {
  const value = (detected ?? "").trim();
  if (!value) {
    return { version: null, mapped: false };
  }
  if (isSupportedMinecraftVersion(value)) {
    return { version: value, mapped: false };
  }
  const supported = minecraftVersions.filter((version) => !/\.x$/i.test(version));
  const lower = supported
    .filter((version) => compareMinecraftVersion(version, value) <= 0)
    .sort(compareMinecraftVersion)
    .pop();
  const fallback = lower ?? supported[0];
  return { version: fallback ?? null, mapped: Boolean(fallback) };
}

/** 서버에 설치된 Skript 버전을 프로젝트에 그대로 쓸 수 있는지 */
export function resolveDetectedSkript(minecraftVersion: string, detected: string | null | undefined): string | null {
  const value = (detected ?? "").trim();
  if (!value) {
    return null;
  }
  return getCompatibleSkriptReleases(minecraftVersion).some((release) => release.version === value) ? value : null;
}

/* --------------------------- 결과 만들기 --------------------------- */

export type ServerConnectResult = {
  /** 자동 감지 결과를 반영한 환경 */
  environment: EnvironmentConfig;
  /** 이번에 새로 켠 애드온 id */
  added: string[];
  /** 호환되지 않아 넣지 못한 애드온 */
  blocked: Array<{ id: string; name: string; reason: string }>;
  /** 화면에 그대로 보여 줄 안내 줄 (짧게) */
  notes: string[];
  /** 환경이 바뀌었는지 (설정 파일을 다시 저장해야 하는지) */
  changed: boolean;
  /** 자동 연결된 RCON 주소 (없으면 null) */
  rcon: { host: string; port: number } | null;
  /** 서버 콘솔에서 읽은 버전 */
  versions: { minecraft: string | null; skript: string | null };
};

/**
 * 서버에서 읽은 정보를 프로젝트 환경에 반영합니다.
 * 규칙
 *  - MC 버전을 읽었으면 그 버전 기준으로 바꾸고(목록 밖이면 가까운 버전), 애드온 호환을 다시 따집니다.
 *  - Skript 버전도 읽었고 그 MC 에서 쓸 수 있으면 함께 바꿉니다.
 *  - plugins 의 애드온은 호환될 때만 추가하고, 안 되는 것은 이유와 함께 알립니다.
 *  - 이미 켜 둔 애드온은 절대 끄지 않습니다(사용자가 직접 켠 것일 수 있음).
 */
export function applyServerConnect(environment: EnvironmentConfig, info: ServerConnectInfo | null): ServerConnectResult {
  const notes: string[] = [];
  let next: EnvironmentConfig = { ...environment, addons: [...environment.addons] };
  let changed = false;

  const detectedMinecraft = info?.versions?.minecraft ?? null;
  const mapped = mapDetectedMinecraft(detectedMinecraft);
  if (mapped.version && mapped.version !== next.minecraftVersion) {
    next = { ...next, minecraftVersion: mapped.version };
    changed = true;
  }
  if (mapped.version) {
    notes.push(
      mapped.mapped && detectedMinecraft
        ? `서버 MC ${detectedMinecraft} → 목록에 없어 ${mapped.version} 기준으로 맞췄습니다.`
        : `서버 MC ${mapped.version} 을(를) 프로젝트에 반영했습니다.`
    );
  }

  const detectedSkript = resolveDetectedSkript(next.minecraftVersion, info?.versions?.skript ?? null);
  if (detectedSkript && detectedSkript !== next.skriptVersion) {
    next = { ...next, skriptVersion: detectedSkript };
    changed = true;
    notes.push(`서버 Skript ${detectedSkript} 을(를) 프로젝트에 반영했습니다.`);
  } else if (info?.versions?.skript && !detectedSkript) {
    notes.push(
      `서버 Skript ${info.versions.skript} 은(는) 이 MC(${next.minecraftVersion}) 기준 목록에 없어 프로젝트 버전은 그대로 두었습니다.`
    );
  }

  const added: string[] = [];
  const blocked: ServerConnectResult["blocked"] = [];
  for (const detected of matchDetectedAddons(info?.plugins ?? [])) {
    if (next.addons.includes(detected.id)) {
      continue;
    }
    const addon = findAddonPackage(detected.id);
    const availability = addon ? getAddonAvailability(addon, next.minecraftVersion, next.skriptVersion) : null;
    if (!availability?.compatible) {
      blocked.push({
        id: detected.id,
        name: detected.name,
        reason: availability?.reasons.join(" · ") || "지금 버전과 호환되지 않습니다."
      });
      continue;
    }
    const toggled = toggleAddon(next, detected.id);
    if (toggled.added) {
      next = toggled.environment;
      added.push(detected.id);
    }
  }
  if (added.length > 0) {
    changed = true;
    const names = added.map((id) => findAddonPackage(id)?.name ?? id).join(", ");
    notes.push(`서버 plugins 에서 애드온 ${added.length}개를 찾아 켰습니다 · ${names}`);
  }
  for (const item of blocked) {
    notes.push(`${item.name} 은(는) 넣지 않았습니다 · ${item.reason}`);
  }

  if (info?.autoConfigured) {
    notes.unshift(AUTO_RCON_NOTICE);
  } else if (info?.rcon?.autoConnected) {
    notes.push(`server.properties 의 RCON 설정으로 자동 연결했습니다 · ${info.rcon.host}:${info.rcon.port}`);
  }
  if (info?.backupPath) {
    notes.push(`바꾸기 전 server.properties 는 ${info.backupPath} 에 남겨 두었습니다.`);
  }

  const rcon =
    info?.rcon?.autoConnected && info.rcon.port
      ? { host: info.rcon.host || "127.0.0.1", port: info.rcon.port }
      : null;

  return {
    environment: next,
    added,
    blocked,
    notes,
    changed,
    rcon,
    versions: { minecraft: detectedMinecraft, skript: info?.versions?.skript ?? null }
  };
}

/** 배너 제목에 쓸 한 줄 (예: "서버 폴더 연결됨 · 애드온 3개 · RCON 준비") */
export function serverConnectTitle(info: ServerConnectInfo | null, result: ServerConnectResult): string | null {
  if (!info) {
    return null;
  }
  const bits: string[] = [];
  if (info.kind === "server") {
    bits.push("서버 폴더 인식");
  } else if (info.kind === "plugins") {
    bits.push("plugins 폴더 인식");
  }
  if (result.versions.minecraft) {
    bits.push(`MC ${result.versions.minecraft}`);
  }
  if (result.added.length > 0) {
    bits.push(`애드온 ${result.added.length}개 자동 추가`);
  }
  if (result.rcon) {
    bits.push(`RCON ${result.rcon.host}:${result.rcon.port}`);
  }
  if (bits.length === 0) {
    return null;
  }
  return bits.join(" · ");
}

/** 아무것도 감지하지 못했을 때 보여 줄 기본 환경 (테스트·폴백용) */
export function emptyServerEnvironment(): EnvironmentConfig {
  return createDefaultEnvironment();
}
