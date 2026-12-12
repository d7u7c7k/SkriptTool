import type { AddonAvailability, AddonPackage, CustomAddonEntry, EnvironmentConfig } from "./types";

/**
 * 커스텀 애드온 — 카탈로그에 없는 애드온을 사용자가 직접 붙이는 기능.
 *
 * 카탈로그 애드온은 SkriptTool이 지원 여부를 판정하지만, 커스텀 애드온은 사용자가
 * "이 애드온은 내 서버에서 돈다"고 알려 주는 값입니다. 그래서 버전 판정은 하지 않고
 * (`compatibility: "all"`), 대신 지원 구문(syntaxes)을 자동완성·진단에 그대로 씁니다.
 *
 * 저장 위치는 .skripttool.json 의 `customAddons` 이고, 예전 파일에는 이 키가 없으므로
 * normalizeCustomAddons 가 빈 목록으로 읽어 하위 호환을 지킵니다.
 */

/** 애드온 하나에 담을 수 있는 지원 구문 수 / 글자 수 상한 (파일에 저장되는 값이라 제한합니다) */
export const MAX_CUSTOM_SYNTAXES = 200;
export const MAX_CUSTOM_ADDONS = 50;
const MAX_NAME = 60;
const MAX_VERSION = 40;
const MAX_DESCRIPTION = 240;
const MAX_SYNTAX_LENGTH = 200;

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** 지원 구문 목록을 정리합니다. 문자열(줄바꿈 구분)과 배열을 모두 받습니다. */
export function normalizeCustomSyntaxes(value: unknown): string[] {
  const raw = Array.isArray(value) ? value : typeof value === "string" ? value.split(/\r?\n/) : [];
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") {
      continue;
    }
    const text = item.replace(/\r/g, "").trim();
    if (!text || text.startsWith("#") || result.includes(text)) {
      continue;
    }
    result.push(text.slice(0, MAX_SYNTAX_LENGTH));
    if (result.length >= MAX_CUSTOM_SYNTAXES) {
      break;
    }
  }
  return result;
}

/** 이름에서 저장용 ID 조각을 만듭니다. 한글 이름은 ascii 가 비므로 \"addon\"이 됩니다. */
function slugify(name: string): string {
  const ascii = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return ascii || "addon";
}

/** 카탈로그·기존 커스텀 애드온과 겹치지 않는 새 ID 를 만듭니다. */
export function createCustomAddonId(name: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const base = `custom-${slugify(name)}`;
  if (!used.has(base)) {
    return base;
  }
  for (let index = 2; index < 1000; index += 1) {
    const candidate = `${base}-${index}`;
    if (!used.has(candidate)) {
      return candidate;
    }
  }
  return `custom-${Date.now().toString(36)}`;
}

/** 저장값 하나를 안전한 커스텀 애드온으로 정규화합니다. 이름이 없으면 버립니다. */
export function normalizeCustomAddon(value: unknown, index = 0): CustomAddonEntry | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const candidate = value as Partial<CustomAddonEntry>;
  const name = cleanText(candidate.name, MAX_NAME);
  if (!name) {
    return null;
  }
  const id = typeof candidate.id === "string" ? candidate.id.trim().slice(0, 80) : "";
  const source = candidate.source === "jar" ? "jar" : candidate.source === "manual" ? "manual" : undefined;
  return {
    id: id || `custom-addon-${index + 1}`,
    name,
    version: cleanText(candidate.version, MAX_VERSION) || "1.0.0",
    description: cleanText(candidate.description, MAX_DESCRIPTION),
    syntaxes: normalizeCustomSyntaxes(candidate.syntaxes),
    ...(source ? { source } : {}),
    enabled: candidate.enabled !== false
  };
}

/**
 * 저장값 배열 전체를 정규화합니다.
 * `reservedIds`(보통 카탈로그 애드온 ID)와 겹치는 ID, 서로 겹치는 ID 는 새 ID 로 바꿉니다.
 */
export function normalizeCustomAddons(value: unknown, reservedIds: Iterable<string> = []): CustomAddonEntry[] {
  const raw = Array.isArray(value) ? value : [];
  const used = new Set<string>(reservedIds);
  const seen = new Set<string>();
  const result: CustomAddonEntry[] = [];
  for (const item of raw.slice(0, MAX_CUSTOM_ADDONS)) {
    const entry = normalizeCustomAddon(item, result.length);
    if (!entry) {
      continue;
    }
    let id = entry.id;
    if (used.has(id)) {
      // 같은 커스텀 애드온이 두 번 적힌 경우에는 뒤의 복사본을 버립니다.
      // 카탈로그 ID 와 겹칠 때만 새 ID 로 바꿉니다.
      if (seen.has(id)) {
        continue;
      }
      id = createCustomAddonId(entry.name, used);
    }
    used.add(id);
    seen.add(id);
    result.push({ ...entry, id });
  }
  return result;
}

/** 자동완성·진단에 쓰는, 켜져 있는 커스텀 애드온만. */
export function enabledCustomAddons(environment: Pick<EnvironmentConfig, "customAddons"> | null | undefined): CustomAddonEntry[] {
  return (environment?.customAddons ?? []).filter((entry) => entry.enabled !== false);
}

export function findCustomAddon(
  environment: Pick<EnvironmentConfig, "customAddons"> | null | undefined,
  id: string
): CustomAddonEntry | undefined {
  return (environment?.customAddons ?? []).find((entry) => entry.id === id);
}

/** 커스텀 애드온을 카드·자동완성이 쓰는 AddonPackage 모양으로 바꿉니다. */
export function customAddonPackage(entry: CustomAddonEntry): AddonPackage {
  return {
    id: entry.id,
    name: entry.name,
    description: entry.description || "직접 추가한 커스텀 애드온입니다. 지원 구문을 적으면 자동완성에 나옵니다.",
    versions: [entry.version || "1.0.0"],
    compatibility: "all",
    inGameVersions: "직접 확인",
    category: "integration",
    ...(entry.syntaxes[0] ? { sample: entry.syntaxes[0] } : {}),
    examples: [...entry.syntaxes],
    custom: true
  };
}

/** 커스텀 애드온은 버전 판정을 하지 않으므로 항상 호환으로 돌려줍니다. */
export function customAddonAvailability(entry: CustomAddonEntry): AddonAvailability {
  return {
    addon: customAddonPackage(entry),
    compatible: true,
    reasons: [],
    latestVersion: entry.version || "1.0.0",
    custom: entry
  };
}

export type CustomAddonInput = {
  name: string;
  version?: string;
  description?: string;
  syntaxes?: string[] | string;
  source?: "manual" | "jar";
  enabled?: boolean;
};

export type CustomAddonMutation = {
  environment: EnvironmentConfig;
  entry?: CustomAddonEntry;
  blockedReason?: string;
};

function allTakenIds(environment: EnvironmentConfig, reservedIds: Iterable<string>): Set<string> {
  const used = new Set<string>(reservedIds);
  for (const entry of environment.customAddons ?? []) {
    used.add(entry.id);
  }
  return used;
}

/** 커스텀 애드온 추가. 같은 이름이 이미 있으면 추가하지 않고 이유를 돌려줍니다. */
export function addCustomAddon(
  environment: EnvironmentConfig,
  input: CustomAddonInput,
  reservedIds: Iterable<string> = []
): CustomAddonMutation {
  const customAddons = environment.customAddons ?? [];
  if (customAddons.length >= MAX_CUSTOM_ADDONS) {
    return { environment, blockedReason: `커스텀 애드온은 ${MAX_CUSTOM_ADDONS}개까지 추가할 수 있습니다.` };
  }
  const name = cleanText(input.name, MAX_NAME);
  if (!name) {
    return { environment, blockedReason: "애드온 이름을 입력해 주세요." };
  }
  if (customAddons.some((entry) => entry.name.toLowerCase() === name.toLowerCase())) {
    return { environment, blockedReason: `'${name}' 커스텀 애드온이 이미 있습니다.` };
  }
  const version = cleanText(input.version, MAX_VERSION) || "1.0.0";
  const entry: CustomAddonEntry = {
    id: createCustomAddonId(name, allTakenIds(environment, reservedIds)),
    name,
    version,
    description: cleanText(input.description, MAX_DESCRIPTION),
    syntaxes: normalizeCustomSyntaxes(input.syntaxes),
    source: input.source === "jar" ? "jar" : "manual",
    enabled: input.enabled !== false
  };
  return { environment: { ...environment, customAddons: [...customAddons, entry] }, entry };
}

/** 커스텀 애드온 수정. ID 는 그대로 두고 내용만 바꿉니다. */
export function updateCustomAddon(
  environment: EnvironmentConfig,
  id: string,
  patch: Partial<CustomAddonInput>
): CustomAddonMutation {
  const customAddons = environment.customAddons ?? [];
  const index = customAddons.findIndex((entry) => entry.id === id);
  if (index < 0) {
    return { environment, blockedReason: "수정할 커스텀 애드온을 찾지 못했습니다." };
  }
  const current = customAddons[index];
  const name = patch.name === undefined ? current.name : cleanText(patch.name, MAX_NAME);
  if (!name) {
    return { environment, blockedReason: "애드온 이름을 입력해 주세요." };
  }
  const duplicated = customAddons.some(
    (entry) => entry.id !== id && entry.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicated) {
    return { environment, blockedReason: `'${name}' 커스텀 애드온이 이미 있습니다.` };
  }
  const updated: CustomAddonEntry = {
    ...current,
    name,
    version: patch.version === undefined ? current.version : cleanText(patch.version, MAX_VERSION) || current.version,
    description:
      patch.description === undefined ? current.description : cleanText(patch.description, MAX_DESCRIPTION),
    syntaxes: patch.syntaxes === undefined ? current.syntaxes : normalizeCustomSyntaxes(patch.syntaxes),
    enabled: patch.enabled === undefined ? current.enabled !== false : patch.enabled !== false
  };
  const next = [...customAddons];
  next[index] = updated;
  return { environment: { ...environment, customAddons: next }, entry: updated };
}

/** 커스텀 애드온 삭제. */
export function removeCustomAddon(environment: EnvironmentConfig, id: string): EnvironmentConfig {
  const customAddons = (environment.customAddons ?? []).filter((entry) => entry.id !== id);
  return { ...environment, customAddons };
}

/** 커스텀 애드온 켜기/끄기. 카탈로그 애드온의 추가/제거와 같은 자리의 토글입니다. */
export function toggleCustomAddon(environment: EnvironmentConfig, id: string): CustomAddonMutation {
  const customAddons = environment.customAddons ?? [];
  const index = customAddons.findIndex((entry) => entry.id === id);
  if (index < 0) {
    return { environment, blockedReason: "커스텀 애드온을 찾지 못했습니다." };
  }
  const current = customAddons[index];
  const updated: CustomAddonEntry = { ...current, enabled: current.enabled === false };
  const next = [...customAddons];
  next[index] = updated;
  return { environment: { ...environment, customAddons: next }, entry: updated };
}

/* ── 지원 구문 → 자동완성 조각 / 진단 패턴 ─────────────────────────────── */

/** `%타입%` 자리의 기본 글자. 모르는 타입은 타입 이름을 그대로 씁니다. */
const TYPE_DEFAULTS: Record<string, string> = {
  player: "player",
  players: "player",
  offlineplayer: "player",
  string: "메시지",
  text: "메시지",
  number: "1",
  integer: "1",
  boolean: "true",
  object: "대상",
  entity: "target entity",
  livingentity: "target entity",
  location: "player's location",
  world: "world",
  item: "stone",
  itemstack: "stone",
  itemtype: "stone",
  timespan: "5 seconds",
  color: "&6",
  uuid: "player's uuid",
  block: "target block",
  inventory: "player's inventory"
};

/** Monaco 스니펫에서 글자 그대로 넣어야 하는 문자를 이스케이프합니다. */
function escapeSnippet(text: string): string {
  return text.replace(/[\\$}]/g, (char) => `\\${char}`);
}

/**
 * 사용자가 적은 구문을 에디터 스니펫으로 바꿉니다.
 * `set nametag of %player% to %string%` → `set nametag of ${1:player} to ${2:메시지}`
 */
export function customSyntaxSnippet(syntax: string): { label: string; insert: string } {
  const label = syntax.trim();
  const matcher = /%([^%]+)%/g;
  let insert = "";
  let last = 0;
  let index = 0;
  let match = matcher.exec(label);
  while (match) {
    insert += escapeSnippet(label.slice(last, match.index));
    index += 1;
    const type = match[1].trim().toLowerCase().replace(/^the\s+/, "");
    insert += `\${${index}:${escapeSnippet(TYPE_DEFAULTS[type] ?? match[1].trim())}}`;
    last = match.index + match[0].length;
    match = matcher.exec(label);
  }
  insert += escapeSnippet(label.slice(last));
  return { label, insert };
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * 구문을 진단용 정규식으로 바꿉니다. `%...%` 자리는 무엇이든 들어갈 수 있게 둡니다.
 * (예: `set nametag of %player% to %string%` → /\bset nametag of .+? to .+?\b/i)
 */
export function customSyntaxPattern(syntax: string): RegExp | null {
  const literals = syntax
    .split(/%[^%]+%/g)
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter((part) => part.length > 0);
  if (literals.length === 0) {
    return null;
  }
  const body = literals.map(escapeRegExp).join(".+?");
  try {
    return new RegExp(`\\b${body}\\b`, "i");
  } catch {
    return null;
  }
}

/** 스니펫이 아니라 줄 전체 구문인지 (이벤트처럼 들여쓰기 0에서 시작하는 구문) */
export function customSyntaxWhere(syntax: string): "root" | "body" {
  return /^on\s+/i.test(syntax.trim()) ? "root" : "body";
}
