import { strFromU8, unzipSync } from "fflate";
import type { CustomAddonEntry } from "./types";

/**
 * `.jar`(ZIP) 안의 plugin.yml / paper-plugin.yml 을 읽어 애드온 정보를 뽑습니다.
 *
 * SkriptTool 에 커스텀 애드온을 추가할 때 이름·버전·설명을 손으로 적지 않아도 되게 하는 기능입니다.
 * 브라우저 `<input type="file" accept=".jar">` 에서 받은 ArrayBuffer 를 그대로 넣으면 되고,
 * Electron 렌더러도 같은 경로를 씁니다(파일 선택 창은 Chromium 이 띄웁니다).
 *
 * YAML 파서는 plugin.yml 에 실제로 쓰이는 만큼만 읽습니다.
 *  - `key: value`, `key: "value"`, `key: 'value'`
 *  - `key:` 아래의 목록(`- 항목`)과 하위 키(`commands:` 아래 명령어 이름)
 *  - `description: |` / `>` 블록 글
 * 그 밖의 깊은 구조는 무시합니다.
 */

export type PluginManifest = {
  name: string;
  version: string;
  description: string;
  /** plugin.yml / paper-plugin.yml */
  sourceFile: string;
  main: string;
  apiVersion: string;
  authors: string[];
  commands: string[];
  depends: string[];
  softDepends: string[];
  /** plugin.yml 에 적어 둔 SkriptTool 지원 구문 (skripttool-syntaxes) */
  syntaxes: string[];
};

export type ParsedAddonJar = {
  ok: boolean;
  /** 실패했을 때 사용자에게 보여 줄 이유 */
  error?: string;
  manifest: PluginManifest | null;
  /** 폼에 바로 채울 값 (source 는 "jar") */
  entry: Omit<CustomAddonEntry, "id"> | null;
  /** jar 안 파일 이름들 (plugin.yml 위치를 보여 줄 때 씁니다) */
  fileNames: string[];
};

function indentOf(line: string): number {
  const match = /^[ \t]*/.exec(line);
  return match ? match[0].replace(/\t/g, "  ").length : 0;
}

/** 따옴표 밖의 #부터 주석으로 자릅니다. */
function stripYamlComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === "'" && !inDouble) {
      inSingle = !inSingle;
    } else if (char === '"' && !inSingle) {
      inDouble = !inDouble;
    } else if (char === "#" && !inSingle && !inDouble) {
      return line.slice(0, index);
    }
  }
  return line;
}

function unquote(value: string): string {
  const text = value.trim();
  if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
    return text.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  if (text.length >= 2 && text.startsWith("'") && text.endsWith("'")) {
    return text.slice(1, -1).replace(/''/g, "'");
  }
  return text;
}

type YamlScalar = string;
type YamlValue = YamlScalar | YamlScalar[] | Record<string, string>;

/** `key:` 아래에 이어지는 들여쓴 줄들을 목록/맵/여러 줄 글 중 하나로 읽습니다. */
function parseIndentedBlock(lines: string[]): YamlValue {
  const content = lines.filter((line) => line.trim().length > 0);
  if (content.length === 0) {
    return "";
  }
  // 목록 항목/하위 키는 "가장 얕은 들여쓰기" 줄입니다. 더 깊은 줄은 그 항목의 내용으로 봅니다.
  const baseIndent = Math.min(...content.map((line) => indentOf(line)));
  const top = content.filter((line) => indentOf(line) === baseIndent);

  if (top.every((line) => line.trim().startsWith("-"))) {
    return top.map((line) => unquote(line.trim().replace(/^-\s*/, "")));
  }
  if (top.every((line) => /^[^:\s][^:]*\s*:/.test(line.trim()))) {
    const map: Record<string, string> = {};
    for (const line of top) {
      const match = /^([^:\s][^:]*)\s*:\s*(.*)$/.exec(line.trim());
      if (match) {
        map[unquote(match[1])] = unquote(match[2]);
      }
    }
    return map;
  }
  return content.map((line) => line.trim()).join(" ");
}

/** plugin.yml / paper-plugin.yml 하나를 키-값으로 읽습니다. */
export function parsePluginYaml(text: string): Record<string, YamlValue> {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const result: Record<string, YamlValue> = {};
  let index = 0;
  while (index < lines.length) {
    const raw = lines[index];
    const noComment = stripYamlComment(raw);
    if (!noComment.trim()) {
      index += 1;
      continue;
    }
    const match = /^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/.exec(noComment);
    if (!match) {
      // 들여쓴 줄이 최상위에 홀로 나온 경우 — 다음 줄로 넘깁니다.
      index += 1;
      continue;
    }
    const key = match[1];
    const rest = match[2].trim();
    index += 1;

    if (rest === "" || rest === "|" || rest === ">" || rest === "|-" || rest === ">-") {
      const block: string[] = [];
      while (index < lines.length) {
        const line = lines[index];
        if (!line.trim()) {
          block.push("");
          index += 1;
          continue;
        }
        if (indentOf(line) === 0) {
          break;
        }
        block.push(line);
        index += 1;
      }
      if (rest === "" ) {
        result[key] = parseIndentedBlock(block);
      } else {
        // 블록 글(description: | 등)은 줄바꿈/공백을 그대로 살립니다.
        const trimmed = block.map((line) => line.trim());
        while (trimmed.length > 0 && trimmed[0] === "") {
          trimmed.shift();
        }
        while (trimmed.length > 0 && trimmed[trimmed.length - 1] === "") {
          trimmed.pop();
        }
        result[key] = rest.startsWith("|") ? trimmed.join("\n") : trimmed.join(" ").replace(/\s+/g, " ");
      }
      continue;
    }

    result[key] = unquote(rest);
  }
  return result;
}

function asString(value: YamlValue | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

function asList(value: YamlValue | undefined): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => unquote(item)).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return unquote(value).split(/\s*,\s*/).filter(Boolean);
  }
  return [];
}

/** plugin.yml 본문에서 애드온 정보를 뽑습니다. name 이 없으면 null. */
export function manifestFromPluginYaml(text: string, sourceFile: string): PluginManifest | null {
  const parsed = parsePluginYaml(text);
  const name = asString(parsed["name"]);
  if (!name) {
    return null;
  }
  const commandsValue = parsed["commands"];
  const commands =
    commandsValue && !Array.isArray(commandsValue) && typeof commandsValue === "object"
      ? Object.keys(commandsValue)
      : Array.isArray(commandsValue)
        ? asList(commandsValue)
        : [];
  const skriptToolSyntaxes = [...asList(parsed["skripttool-syntaxes"]), ...asList(parsed["syntaxes"])];
  const nested = parsed["skripttool"];
  if (nested && !Array.isArray(nested) && typeof nested === "object") {
    skriptToolSyntaxes.push(...asList(nested["syntaxes"]));
  }
  const description = asString(parsed["description"]);

  return {
    name,
    version: asString(parsed["version"]) || "1.0.0",
    description,
    sourceFile,
    main: asString(parsed["main"]),
    apiVersion: asString(parsed["api-version"]),
    authors: [...asList(parsed["authors"]), ...asList(parsed["author"])].filter(
      (author, position, all) => author && all.indexOf(author) === position
    ),
    commands,
    depends: asList(parsed["depend"]),
    softDepends: asList(parsed["softdepend"]),
    syntaxes: skriptToolSyntaxes.filter((syntax, position, all) => syntax && all.indexOf(syntax) === position)
  };
}

/** jar 안에서 plugin.yml / paper-plugin.yml 을 찾을 때 보는 순서. */
const MANIFEST_CANDIDATES = ["plugin.yml", "paper-plugin.yml"];

/** 읽어 들이는 jar 최대 크기 / manifest 최대 크기 (압축 폭탄 방지) */
const MAX_JAR_BYTES = 64 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 1024 * 1024;

function findManifestName(fileNames: string[]): { name: string; label: string } | null {
  for (const candidate of MANIFEST_CANDIDATES) {
    // 대소문자와 하위 폴더(META-INF 등)를 허용하고, 루트 파일을 먼저 찾습니다.
    const exact = fileNames.find((name) => name === candidate);
    if (exact) {
      return { name: exact, label: candidate };
    }
    const loose = fileNames.find((name) => name.toLowerCase().endsWith(`/${candidate}`));
    if (loose) {
      return { name: loose, label: candidate };
    }
    const insensitive = fileNames.find((name) => name.toLowerCase() === candidate);
    if (insensitive) {
      return { name: insensitive, label: candidate };
    }
  }
  return null;
}

/**
 * .jar 바이트를 읽어 애드온 정보를 돌려줍니다.
 * plugin.yml 이 없으면 ok=false 이지만, 호출한 쪽이 파일 이름으로 이름을 채울 수 있습니다.
 *
 * jar 전체를 풀지 않고 plugin.yml/paper-plugin.yml 만 골라 풉니다.
 * (클래스·에셋까지 메모리에 올리지 않아 큰 jar 도 빠르고, 압축 폭탄에도 안전합니다.)
 */
export function readAddonJar(bytes: Uint8Array): ParsedAddonJar {
  if (bytes.length > MAX_JAR_BYTES) {
    return {
      ok: false,
      error: "jar 파일이 너무 큽니다(64MB 초과). 이름·버전을 직접 입력해 주세요.",
      manifest: null,
      entry: null,
      fileNames: []
    };
  }

  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (file) => {
        const name = file.name.toLowerCase();
        const isManifest =
          name === "plugin.yml" ||
          name === "paper-plugin.yml" ||
          name.endsWith("/plugin.yml") ||
          name.endsWith("/paper-plugin.yml");
        return isManifest && file.originalSize <= MAX_MANIFEST_BYTES;
      }
    });
  } catch {
    return {
      ok: false,
      error: "jar 파일을 열지 못했습니다. ZIP 형식의 .jar 인지 확인해 주세요.",
      manifest: null,
      entry: null,
      fileNames: []
    };
  }

  const fileNames = Object.keys(files);
  const found = findManifestName(fileNames);
  if (!found) {
    return {
      ok: false,
      error: "plugin.yml 또는 paper-plugin.yml 을 찾지 못했습니다. 이름·버전을 직접 입력해 주세요.",
      manifest: null,
      entry: null,
      fileNames
    };
  }

  let text = "";
  try {
    text = strFromU8(files[found.name]);
  } catch {
    return {
      ok: false,
      error: `${found.label} 을(를) 글자로 읽지 못했습니다.`,
      manifest: null,
      entry: null,
      fileNames
    };
  }

  const manifest = manifestFromPluginYaml(text, found.label);
  if (!manifest) {
    return {
      ok: false,
      error: `${found.label} 에 name 항목이 없습니다. 이름·버전을 직접 입력해 주세요.`,
      manifest: null,
      entry: null,
      fileNames
    };
  }

  return {
    ok: true,
    manifest,
    entry: {
      name: manifest.name,
      version: manifest.version,
      description: manifest.description,
      syntaxes: manifest.syntaxes,
      source: "jar"
    },
    fileNames
  };
}

/** 파일 이름에서 .jar 를 떼어 임시 이름으로 씁니다(plugin.yml 이 없을 때). */
export function addonNameFromFileName(fileName: string): string {
  return fileName
    .replace(/^.*[\\/]/, "")
    .replace(/\.jar$/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
}
