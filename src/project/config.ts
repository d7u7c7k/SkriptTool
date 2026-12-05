import { createDefaultEnvironment, type CustomAddonEntry } from "../catalog";
import { normalizeEnvironment } from "../environment/normalize";
import { PROJECT_CONFIG_VERSION, type ProjectConfig, type RconConfig } from "./types";

type EnvironmentLike = {
  minecraftVersion: string;
  skriptVersion: string;
  addons: string[];
  customAddons?: CustomAddonEntry[];
};

export const DEFAULT_RCON_HOST = "127.0.0.1";
export const DEFAULT_RCON_PORT = 25575;

/**
 * RCON 주소를 검증합니다. 비밀번호는 여기에 담지 않습니다.
 * 값이 없거나 형태가 틀리면 null (기본값을 쓰라는 뜻).
 */
export function sanitizeRconConfig(value: unknown): RconConfig | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const candidate = value as { host?: unknown; port?: unknown };
  const host = typeof candidate.host === "string" ? candidate.host.trim() : "";
  if (!host || host.length > 253 || /[\s/\\]/.test(host)) {
    return null;
  }
  const port = typeof candidate.port === "number" ? candidate.port : Number.parseInt(String(candidate.port ?? ""), 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }
  return { host, port };
}

/** 화면·설정의 기본 RCON 주소 */
export function defaultRconConfig(overrides: Partial<RconConfig> = {}): RconConfig {
  const host = typeof overrides.host === "string" && overrides.host.trim() ? overrides.host.trim() : DEFAULT_RCON_HOST;
  const port =
    typeof overrides.port === "number" && Number.isInteger(overrides.port) && overrides.port > 0 && overrides.port <= 65535
      ? overrides.port
      : DEFAULT_RCON_PORT;
  return { host, port };
}

/** `.skripttool.json`은 사람이 읽을 수 있게 2칸 들여쓰기로 저장합니다. */
export function serializeProjectConfig(config: ProjectConfig): string {
  const ordered: ProjectConfig = {
    configVersion: PROJECT_CONFIG_VERSION,
    name: config.name,
    minecraftVersion: config.minecraftVersion,
    skriptVersion: config.skriptVersion,
    addons: [...config.addons],
    // 커스텀 애드온이 있을 때만 적습니다. 없으면 예전 형식 그대로입니다.
    ...(config.customAddons && config.customAddons.length > 0
      ? { customAddons: config.customAddons.map((entry) => ({ ...entry, syntaxes: [...entry.syntaxes] })) }
      : {}),
    // RCON 은 호스트·포트만 저장합니다. 비밀번호는 절대 이 파일에 쓰지 않습니다.
    ...(config.rcon ? { rcon: { host: config.rcon.host, port: config.rcon.port } } : {}),
    createdAt: config.createdAt,
    updatedAt: config.updatedAt
  };
  return `${JSON.stringify(ordered, null, 2)}\n`;
}

export function buildProjectConfig(
  name: string,
  environment: EnvironmentLike,
  options: { createdAt?: string; rcon?: RconConfig | null } = {}
): ProjectConfig {
  const now = new Date().toISOString();
  const rcon = options.rcon ? sanitizeRconConfig(options.rcon) : null;
  return {
    configVersion: PROJECT_CONFIG_VERSION,
    name,
    minecraftVersion: environment.minecraftVersion,
    skriptVersion: environment.skriptVersion,
    addons: [...environment.addons],
    ...(environment.customAddons && environment.customAddons.length > 0
      ? { customAddons: environment.customAddons.map((entry) => ({ ...entry, syntaxes: [...entry.syntaxes] })) }
      : {}),
    ...(rcon ? { rcon } : {}),
    createdAt: options.createdAt ?? now,
    updatedAt: now
  };
}

/**
 * 파일이 깨졌거나 오래된 형식이어도 앱이 열리도록 최대한 복구합니다.
 * 돌려주는 값에는 항상 유효한 환경이 들어 있습니다.
 */
export function parseProjectConfig(text: string | null, fallbackName: string): {
  config: ProjectConfig;
  recovered: boolean;
} {
  if (!text) {
    const environment = createDefaultEnvironment();
    return { config: buildProjectConfig(fallbackName, environment), recovered: true };
  }

  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const environment = normalizeEnvironment(parsed);
    if (!environment) {
      return { config: buildProjectConfig(fallbackName, createDefaultEnvironment()), recovered: true };
    }
    const name = typeof parsed.name === "string" && parsed.name.trim() ? parsed.name.trim() : fallbackName;
    const rcon = sanitizeRconConfig(parsed.rcon);
    return {
      config: {
        configVersion: typeof parsed.configVersion === "number" ? parsed.configVersion : PROJECT_CONFIG_VERSION,
        name,
        minecraftVersion: environment.minecraftVersion,
        skriptVersion: environment.skriptVersion,
        addons: environment.addons,
        customAddons: environment.customAddons,
        ...(rcon ? { rcon } : {}),
        createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : undefined,
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : undefined
      },
      recovered: false
    };
  } catch {
    return { config: buildProjectConfig(fallbackName, createDefaultEnvironment()), recovered: true };
  }
}

export function environmentOf(config: ProjectConfig): EnvironmentLike {
  return {
    minecraftVersion: config.minecraftVersion,
    skriptVersion: config.skriptVersion,
    addons: [...config.addons],
    customAddons: (config.customAddons ?? []).map((entry) => ({ ...entry, syntaxes: [...entry.syntaxes] }))
  };
}
