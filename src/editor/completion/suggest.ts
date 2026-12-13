import { findAddonPackage, getAddonAvailability, type EnvironmentConfig } from "../../catalog";
import { addonSnippetsFor } from "../../catalog/addonSnippets";
import { coreSnippets } from "../../catalog/snippets";
import {
  customSyntaxSnippet,
  customSyntaxWhere,
  enabledCustomAddons
} from "../../catalog/customAddons";
import { keywordSortText, keywordSpecs, resolveKeyword, type KeywordSpec } from "./keywords";
import {
  inVersionRange,
  plainSnippetText,
  resolveSnippet,
  type ResolvedSnippet,
  type SnippetDefinition
} from "../../catalog/snippetTypes";
import {
  extractSymbols,
  measureIndent,
  symbolsAtCursor,
  type CompletionDocument,
  type FunctionSymbol,
  type SymbolIndex,
  type VariableSymbol
} from "./symbols";

/**
 * 자동완성 후보를 만드는 순수 로직.
 * Monaco 를 모르는 값(문자열·숫자)만 다루므로 node 로 그대로 시험할 수 있습니다.
 */

export type CompletionKind =
  | "variable"
  | "global"
  | "function"
  | "command"
  | "option"
  | "snippet"
  | "addon"
  /** 낱개 키워드·구문 (on, command, trigger:, permission: …) */
  | "keyword"
  /** 값·표현식 (player, attacker, loop-player …) */
  | "expression";

export type CompletionCandidate = {
  label: string;
  kind: CompletionKind;
  detail: string;
  /** 설명 패널에 그대로 넣는 Markdown */
  documentation: string;
  insertText: string;
  /** insertText 가 Monaco 스니펫 문법(${1:...})을 쓰는지 */
  isSnippet: boolean;
  /** 이 열(1부터)부터 지우고 insertText 를 넣습니다. */
  replaceFromColumn: number;
  /** 목록 입력 필터에 쓸 문자열 (없으면 label) */
  filterText?: string;
  sortText: string;
};

export type CompletionInput = {
  environment: EnvironmentConfig | null;
  documents: CompletionDocument[];
  activePath: string | null;
  /** 커서 줄 (1부터) */
  line: number;
  /** 커서 열 (1부터, 커서 바로 앞까지가 linePrefix) */
  column: number;
  linePrefix: string;
  word: string;
  wordStartColumn: number;
  /** 커서 바로 뒤 글자. `{` 자동 닫힘으로 `}` 가 이미 있으면 그대로 씁니다. */
  nextChar?: string;
};

const GROUP_LABELS: Record<SnippetDefinition["group"], string> = {
  event: "이벤트",
  structure: "구조",
  condition: "조건",
  effect: "효과",
  pattern: "패턴"
};

/** 프로젝트 환경이 없을 때는 최신 표기를 고릅니다. */
const FALLBACK_SKRIPT_VERSION = "99.0.0";

/** Monaco 스니펫 문법을 사람이 읽는 글자로 바꿉니다 (설명·미리보기용). */
export const placeholderPlain = plainSnippetText;

/**
 * 입력 중인 줄이 스니펫을 통째로 바꿔야 하는지 판단해 시작 열을 돌려줍니다.
 * "on " 을 친 뒤 `on join` 을 고르면 "on on join:" 이 되지 않도록 이미 친 키워드까지 지웁니다.
 */
export function replacementStartColumn(
  linePrefix: string,
  insertText: string,
  wordStartColumn: number
): number {
  const indent = linePrefix.length - linePrefix.trimStart().length;
  const typed = linePrefix.slice(indent);
  if (!typed) {
    return wordStartColumn;
  }
  const firstLine = placeholderPlain(insertText.split("\n")[0]).trimEnd().toLowerCase();
  if (firstLine.startsWith(typed.toLowerCase())) {
    return indent + 1;
  }
  return wordStartColumn;
}

export type CompletionMode = "variable" | "option" | "snippet";

/**
 * `:` 를 친 직후 자동완성을 띄우지 말아야 하는지 판단합니다.
 *
 * `on join:` · `command /상점:` · `if ...:` · `else:` · `loop ...:` 처럼 **블록을 여는** `:` 뒤에서
 * 자동완성 목록이 떠 있으면 Enter 가 줄바꿈 대신 후보 삽입이 되어 다음 줄로 넘어가지 않습니다.
 * 그래서 이런 `:` 뒤에서는 자동으로 뜨지 않게 막습니다.
 *
 * 예외: `function` 선언 줄은 매개변수 타입(`p: player`)·반환형(`:: boolean`)을 적어야 하므로
 * 괄호 안의 `:` 나 `::` 뒤에서는 그대로 후보를 보여 줍니다.
 */
export function suppressCompletionAfterColon(linePrefix: string): boolean {
  const text = String(linePrefix ?? "");
  if (!/:\s*$/.test(text)) {
    return false;
  }
  // `::` 는 함수 반환형 표기라 타입 후보가 필요합니다.
  if (/::\s*$/.test(text)) {
    return false;
  }
  const typed = text.replace(/^\s+/, "");
  // function 선언 줄(매개변수 타입·반환형)은 예외
  if (/^function\b/i.test(typed)) {
    return false;
  }
  // 괄호가 아직 닫히지 않은 줄(함수 인자·조건 괄호 안)도 타입 힌트가 필요합니다.
  const opens = (typed.match(/\(/g) ?? []).length;
  const closes = (typed.match(/\)/g) ?? []).length;
  if (opens > closes) {
    return false;
  }
  return true;
}

/** 줄 앞부분만 보고 지금 어떤 종류의 후보를 보여 줄지 정합니다. */
export function completionMode(linePrefix: string): CompletionMode {
  const brace = /\{[^{}]*$/.exec(linePrefix);
  if (!brace) {
    return "snippet";
  }
  const inside = linePrefix.slice(brace.index + 1);
  return inside.startsWith("@") ? "option" : "variable";
}

function variableDocumentation(variable: VariableSymbol): string {
  const where = `처음 쓰인 곳: \`${variable.file} ${variable.line}행\``;
  if (variable.scope === "local") {
    return [
      `**{${variable.name}}** · 지역 변수`,
      variable.isList
        ? "이 트리거 안에서만 사는 목록 변수입니다. `::` 뒤 키로 값을 나눕니다."
        : "이 트리거 안에서만 사는 값입니다. 트리거가 끝나면 사라집니다.",
      where
    ].join("\n\n");
  }
  return [
    `**{${variable.name}}** · 전역 변수`,
    variable.isList
      ? "모든 트리거가 함께 쓰는 목록 변수입니다. 서버를 다시 켜도 남습니다."
      : "모든 트리거가 함께 쓰고, 서버를 다시 켜도 남습니다.",
    where
  ].join("\n\n");
}

function functionLabel(symbol: FunctionSymbol): string {
  if (symbol.params.length === 0) {
    return `${symbol.name}()`;
  }
  return `${symbol.name}(${symbol.params.map((param) => param.name).join(", ")})`;
}

function functionInsert(symbol: FunctionSymbol): string {
  if (symbol.params.length === 0) {
    return `${symbol.name}()`;
  }
  const args = symbol.params.map((param, index) => `\${${index + 1}:${param.name}}`).join(", ");
  return `${symbol.name}(${args})`;
}

function functionDocumentation(symbol: FunctionSymbol): string {
  const params =
    symbol.params.length > 0
      ? symbol.params
          .map(
            (param) =>
              `- \`${param.name}\`${param.type ? ` : ${param.type}` : ""}${
                param.defaultValue ? ` (기본값 ${param.defaultValue})` : ""
              }`
          )
          .join("\n")
      : "- 매개변수 없음";
  return [
    `**function ${symbol.name}** · 이 워크스페이스에서 정의한 함수`,
    `매개변수\n${params}`,
    `정의된 곳: \`${symbol.file} ${symbol.line}행\``
  ].join("\n\n");
}

function snippetDocumentation(resolved: ResolvedSnippet): string {
  const { definition, variant, compatibility } = resolved;
  const addon = definition.addon ? findAddonPackage(definition.addon) : undefined;
  const parts = [definition.documentation];
  if (compatibility) {
    parts.push(`> ${compatibility}`);
  }
  if (variant.note) {
    parts.push(`*${variant.note}*`);
  }
  parts.push(["```skript", placeholderPlain(variant.insert), "```"].join("\n"));
  if (addon) {
    parts.push(`**${addon.name}** 확장을 프로젝트에 추가해야 동작합니다.`);
  }
  return parts.join("\n\n");
}

function snippetDetail(resolved: ResolvedSnippet, addonName?: string): string {
  const { definition, variant, legacy } = resolved;
  const parts = [addonName ? `확장 · ${addonName}` : GROUP_LABELS[definition.group], definition.summary];
  if (variant.note) {
    parts.push(variant.note);
  }
  if (legacy) {
    parts.push("구버전 호환 표기");
  }
  return parts.join(" · ");
}

/** 들여쓴 블록 안에서 넣을 때 둘째 줄부터 현재 들여쓰기를 붙입니다. */
function applyIndent(insert: string, indentText: string): string {
  if (!indentText) {
    return insert;
  }
  return insert
    .split("\n")
    .map((line, index) => (index === 0 || !line.trim() ? line : `${indentText}${line}`))
    .join("\n");
}

type SnippetCandidateOptions = {
  where: "root" | "body";
  skriptVersion: string;
  environment: EnvironmentConfig | null;
  indentText: string;
};

function snippetCandidates(
  definitions: SnippetDefinition[],
  options: SnippetCandidateOptions,
  addonName?: string
): CompletionCandidate[] {
  const candidates: CompletionCandidate[] = [];

  for (const definition of definitions) {
    if (definition.where !== "any" && definition.where !== options.where) {
      continue;
    }
    const environment = options.environment;
    if (environment && !inVersionRange(environment.minecraftVersion, definition.minecraft)) {
      continue;
    }
    const resolved = resolveSnippet(definition, options.skriptVersion);
    if (!resolved) {
      continue;
    }
    candidates.push({
      label: resolved.variant.label,
      kind: addonName ? "addon" : "snippet",
      detail: snippetDetail(resolved, addonName),
      documentation: snippetDocumentation(resolved),
      insertText: applyIndent(resolved.variant.insert, options.indentText),
      isSnippet: true,
      replaceFromColumn: 1,
      filterText: resolved.variant.label,
      sortText: `${
        (addonName ? 3000 : 2000) + (definition.order ?? 500)
      }${resolved.variant.label.toLowerCase()}`
    });
  }

  return candidates;
}

/**
 * 사용자가 직접 추가한 커스텀 애드온의 지원 구문 후보.
 * 카탈로그 애드온 스니펫보다 뒤(정렬 가중치 3400)에 두어, 같은 글자의 기본 문법이 있으면 그쪽이 이깁니다.
 */
function customAddonCandidates(
  environment: EnvironmentConfig,
  options: { where: "root" | "body"; indentText: string }
): CompletionCandidate[] {
  const candidates: CompletionCandidate[] = [];
  for (const entry of enabledCustomAddons(environment)) {
    for (const syntax of entry.syntaxes) {
      if (customSyntaxWhere(syntax) !== options.where) {
        continue;
      }
      const snippet = customSyntaxSnippet(syntax);
      const others = entry.syntaxes.filter((item) => item !== syntax).slice(0, 5);
      const documentation = [
        `**${entry.name}** 커스텀 애드온의 지원 구문입니다.`,
        "서버에도 이 애드온의 `.jar`가 설치되어 있어야 동작합니다.",
        ["```skript", snippet.label, "```"].join("\n"),
        others.length > 0 ? `같은 애드온의 다른 구문\n${others.map((item) => `- \`${item}\``).join("\n")}` : ""
      ]
        .filter(Boolean)
        .join("\n\n");
      candidates.push({
        label: snippet.label,
        kind: "addon",
        detail: `커스텀 · ${entry.name}${entry.version ? ` ${entry.version}` : ""}`,
        documentation,
        insertText: applyIndent(snippet.insert, options.indentText),
        isSnippet: true,
        replaceFromColumn: 1,
        filterText: `${snippet.label} ${entry.name}`,
        sortText: `3400${snippet.label.toLowerCase()}`
      });
    }
  }
  return candidates;
}

/** 기본 키워드·표현식 후보. 스니펫보다 뒤에 두므로 같은 라벨은 스니펫이 이깁니다. */
function keywordCandidates(
  specs: KeywordSpec[],
  options: {
    where: "root" | "body";
    indentText: string;
    wordStartColumn: number;
    skriptVersion: string;
    minecraftVersion?: string | null;
  }
): CompletionCandidate[] {
  const candidates: CompletionCandidate[] = [];
  for (const spec of specs) {
    if (spec.where !== "any" && spec.where !== options.where) {
      continue;
    }
    // 버전에 따라 표기가 다른 문법은 지금 프로젝트 버전 표기 하나만 보여 줍니다.
    const resolved = resolveKeyword(spec, {
      skriptVersion: options.skriptVersion,
      minecraftVersion: options.minecraftVersion
    });
    if (!resolved) {
      continue;
    }
    const isExpression = spec.group === "expression";
    const insertText = isExpression ? resolved.insert : applyIndent(resolved.insert, options.indentText);
    candidates.push({
      label: resolved.label,
      kind: isExpression ? "expression" : "keyword",
      detail: resolved.note ? `${resolved.detail} · ${resolved.note}` : resolved.detail,
      documentation: resolved.doc,
      insertText,
      isSnippet: !isExpression && resolved.insert.includes("${"),
      replaceFromColumn: options.wordStartColumn,
      filterText: [resolved.label, resolved.insert, ...(spec.match ?? [])].join(" "),
      sortText: keywordSortText(spec)
    });
  }
  return candidates;
}

type BraceInsertOptions = {
  /** `{` 자동 닫힘이 있어 `}` 가 이미 있는지 */
  autoClosed: boolean;
  replaceFromColumn: number;
};

function templateCandidates(options: BraceInsertOptions, includeGlobal: boolean): CompletionCandidate[] {
  const candidates: CompletionCandidate[] = [
    {
      label: "{_지역변수}",
      kind: "variable",
      detail: "지역 변수 · 이 트리거 안에서만",
      documentation: "**{_이름}**\n\n이 트리거/함수 안에서만 쓰는 값입니다. 이름이 겹쳐도 서로 영향이 없습니다.",
      insertText: options.autoClosed ? "_${1:이름}" : "{_${1:이름\\}}",
      isSnippet: true,
      replaceFromColumn: options.replaceFromColumn,
      filterText: "{_지역변수} _",
      sortText: "0zz-지역"
    },
    {
      label: "{@옵션}",
      kind: "option",
      detail: "options 블록의 값",
      documentation: "**{@이름}**\n\n파일 위 `options:` 블록에서 정한 값을 가져옵니다.",
      insertText: options.autoClosed ? "@${1:이름}" : "{@${1:이름\\}}",
      isSnippet: true,
      replaceFromColumn: options.replaceFromColumn,
      filterText: "{@옵션} @",
      sortText: "1zz-옵션"
    }
  ];
  if (includeGlobal) {
    candidates.splice(1, 0, {
      label: "{전역변수}",
      kind: "global",
      detail: "전역 변수 · 서버를 다시 켜도 유지",
      documentation: "**{이름}**\n\n모든 트리거가 함께 쓰고 variables.csv 에 저장됩니다.",
      insertText: options.autoClosed ? "${1:이름}" : "{${1:이름\\}}",
      isSnippet: true,
      replaceFromColumn: options.replaceFromColumn,
      filterText: "{전역변수} 이름",
      sortText: "1zz-전역"
    });
  }
  return candidates;
}

/** 변수/옵션 후보. `{` 자동 닫힘이 있으면 안쪽만 채우고, 없으면 중괄호까지 넣습니다. */
function variableCandidates(
  index: SymbolIndex,
  input: CompletionInput,
  mode: CompletionMode
): CompletionCandidate[] {
  const symbols = symbolsAtCursor(index, input.activePath, input.line);
  const braceColumn = input.linePrefix.lastIndexOf("{") + 1;
  const autoClosed = input.nextChar === "}";
  const options: BraceInsertOptions = {
    autoClosed,
    replaceFromColumn: autoClosed ? braceColumn + 1 : braceColumn
  };
  const candidates: CompletionCandidate[] = [];

  if (mode === "variable") {
    for (const variable of [...symbols.localVariables, ...symbols.globalVariables]) {
      // 지금 치고 있는 글자 하나만 보고 잡힌 변수(예: `{_wel` 의 `{_wel}`)는 후보로 넣지 않습니다.
      if (variable.line === input.line && !variable.written) {
        continue;
      }
      const isLocal = variable.scope === "local";
      const insertText = variable.isList
        ? autoClosed
          ? `${variable.base}::${'${1:key}'}`
          : `{${variable.base}::${'${1:key\\}'}}`
        : autoClosed
          ? variable.name
          : `{${variable.name}}`;
      const label = `{${variable.base}${variable.isList ? "::*" : ""}}`;
      candidates.push({
        label,
        kind: isLocal ? "variable" : "global",
        detail: `${isLocal ? "지역 변수 · 현재 트리거" : "전역 변수"} · ${variable.file} ${variable.line}행`,
        documentation: variableDocumentation(variable),
        insertText,
        isSnippet: variable.isList,
        replaceFromColumn: options.replaceFromColumn,
        // `{`·`{_` 를 친 상태에서는 바꿀 범위가 `{` 부터라 label 과 함께 걸러야 목록이 남습니다.
        filterText: `${label} ${variable.name} ${variable.base}`,
        sortText: `${isLocal ? "0" : "1"}${variable.base.toLowerCase()}`
      });
    }
  }

  for (const option of symbols.options) {
    candidates.push({
      label: `{@${option.key}}`,
      kind: "option",
      detail: `옵션 · 값: ${option.value || "(빈 값)"} · ${option.file} ${option.line}행`,
      documentation: [
        `**{@${option.key}}** · options 옵션`,
        `값: \`${option.value || "(빈 값)"}\``,
        `정의된 곳: \`${option.file} ${option.line}행\``
      ].join("\n\n"),
      insertText: autoClosed ? `@${option.key}` : `{@${option.key}}`,
      isSnippet: false,
      replaceFromColumn: options.replaceFromColumn,
      filterText: `{@${option.key}} ${option.key}`,
      sortText: `1${option.key.toLowerCase()}`
    });
  }

  // 아직 아무 변수도 없을 때도 형태를 알려 주는 기본 후보는 남깁니다.
  candidates.push(...templateCandidates(options, mode === "variable"));

  return candidates;
}

/**
 * 커서 자리의 자동완성 후보 전체를 만듭니다.
 * - `{`·`{@` 뒤에서는 이 파일/트리거의 변수·옵션
 * - 들여쓰기 0에서는 트리거·명령어·함수 같은 구조 스니펫
 * - 블록 안에서는 효과·조건·패턴 스니펫과 이 워크스페이스의 함수
 * - 프로젝트에 추가된 애드온의 문법만, 지금 MC/Skript 버전에 맞는 표기만
 */
export function buildCompletionCandidates(input: CompletionInput): CompletionCandidate[] {
  const mode = completionMode(input.linePrefix);
  const index = extractSymbols(input.documents);

  if (mode === "variable" || mode === "option") {
    return dedupe(variableCandidates(index, input, mode));
  }

  const environment = input.environment;
  const skriptVersion = environment?.skriptVersion ?? FALLBACK_SKRIPT_VERSION;
  const indent = measureIndent(input.linePrefix);
  const indentText = input.linePrefix.slice(0, indent);
  const where: "root" | "body" = indent === 0 ? "root" : "body";
  const symbols = symbolsAtCursor(index, input.activePath, input.line);
  const candidates: CompletionCandidate[] = [];

  // 워크스페이스에서 뽑은 함수 (정의 위치와 매개변수를 함께 보여 줍니다)
  for (const symbol of symbols.functions) {
    candidates.push({
      label: functionLabel(symbol),
      kind: "function",
      detail: `함수 · ${symbol.file} ${symbol.line}행`,
      documentation: functionDocumentation(symbol),
      insertText: functionInsert(symbol),
      isSnippet: symbol.params.length > 0,
      replaceFromColumn: input.wordStartColumn,
      filterText: symbol.name,
      sortText: `1${symbol.name.toLowerCase()}`
    });
  }

  // 들여쓰기 0에서는 이 워크스페이스가 가진 명령어도 보여 줍니다.
  if (where === "root") {
    for (const command of symbols.commands) {
      candidates.push({
        label: `/${command.name}`,
        kind: "command",
        detail: `이 워크스페이스의 명령어 · ${command.file} ${command.line}행`,
        documentation: `**/${command.name}** · 이 워크스페이스의 명령어\n\n정의된 곳: \`${command.file} ${command.line}행\``,
        insertText: command.name,
        isSnippet: false,
        replaceFromColumn: input.wordStartColumn,
        filterText: command.name,
        sortText: `4${command.name.toLowerCase()}`
      });
    }
  }

  // 코어 스니펫
  candidates.push(
    ...snippetCandidates(coreSnippets, { where, skriptVersion, environment, indentText })
  );

  // 기본 키워드·구문·표현식 (on, command, send, player, loop-player …)
  // 스니펫 뒤에 넣어 같은 라벨은 더 자세한 스니펫이 남습니다.
  candidates.push(
    ...keywordCandidates(keywordSpecs, {
      where,
      indentText,
      wordStartColumn: input.wordStartColumn,
      skriptVersion,
      minecraftVersion: environment?.minecraftVersion
    })
  );

  // 프로젝트에 추가된 애드온 스니펫 (지금 버전 조합과 호환되는 애드온만)
  if (environment) {
    for (const addonId of environment.addons) {
      const addon = findAddonPackage(addonId);
      if (!addon) {
        continue;
      }
      if (!getAddonAvailability(addon, environment.minecraftVersion, environment.skriptVersion).compatible) {
        continue;
      }
      candidates.push(
        ...snippetCandidates(addonSnippetsFor(addonId), { where, skriptVersion, environment, indentText }, addon.name)
      );
    }

    // 사용자가 직접 추가한 커스텀 애드온의 지원 구문
    candidates.push(...customAddonCandidates(environment, { where, indentText }));
  }

  // 줄 앞부분에 맞춰 스니펫이 줄 전체를 바꿔야 하면 그 시작 열로 맞춥니다.
  // 표현식(player's name …)은 단어만 바꿔야 하므로 건드리지 않습니다.
  for (const candidate of candidates) {
    if (!candidate.isSnippet || candidate.kind === "function" || candidate.kind === "expression") {
      continue;
    }
    candidate.replaceFromColumn = replacementStartColumn(
      input.linePrefix,
      placeholderPlain(candidate.insertText.split("\n")[0]),
      input.wordStartColumn
    );
  }

  return dedupe(candidates);
}

/**
 * 같은 라벨이 겹치면 먼저 온 후보를 남깁니다.
 * (스니펫을 키워드보다 먼저 넣으므로, 같은 글자면 설명이 자세한 스니펫이 남습니다.)
 */
function dedupe(candidates: CompletionCandidate[]): CompletionCandidate[] {
  const seen = new Set<string>();
  const result: CompletionCandidate[] = [];
  for (const candidate of candidates) {
    const key = candidate.label;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(candidate);
  }
  return result;
}

/**
 * 단어 위에 마우스를 올렸을 때 보여 줄 설명 (함수·변수·옵션).
 * 자동완성과 같은 인덱스를 쓰므로 "여기서 부르는 함수가 어디에 정의됐는지"가 바로 보입니다.
 */
export function hoverForWord(
  index: SymbolIndex,
  activePath: string | null,
  line: number,
  word: string
): string | null {
  const lower = word.toLowerCase();
  if (!lower) {
    return null;
  }
  const symbols = symbolsAtCursor(index, activePath, line);
  const fn = symbols.functions.find((symbol) => symbol.name.toLowerCase() === lower);
  if (fn) {
    return functionDocumentation(fn);
  }
  const bare = lower.replace(/^_/, "");
  const variable = [...symbols.localVariables, ...symbols.globalVariables].find(
    (symbol) => symbol.base.toLowerCase().replace(/^_/, "") === bare
  );
  if (variable) {
    return variableDocumentation(variable);
  }
  const option = symbols.options.find((symbol) => symbol.key.toLowerCase() === lower.replace(/^@/, ""));
  if (option) {
    return `**{@${option.key}}** · options 옵션\n\n값: \`${option.value || "(빈 값)"}\`\n\n정의된 곳: \`${option.file} ${option.line}행\``;
  }
  return null;
}
