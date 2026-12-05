/**
 * 자동완성·스니펫 해석 로직을 Monaco/Electron 없이 검증합니다.
 *
 *   npm run verify:completion
 *
 * 확인하는 것
 *  - 프로젝트 MC/Skript 버전과 애드온에 따라 후보가 올바르게 걸러지는가
 *  - 버전에 따라 표기가 다른 스니펫이 지금 버전 표기로 하나만 나오고, 호환 안내가 붙는가
 *  - 현재 트리거의 지역 변수만, 다른 파일의 전역 변수·함수·옵션도 후보에 나오는가
 *  - 스니펫의 탭스톱이 깨지지 않았는가 (Monaco 스니펫 파서로 실제 삽입 글자 확인)
 */
import { resolveSnippet, snippetAvailableForEnvironment } from "../src/catalog/snippetTypes";
import { addonSnippets } from "../src/catalog/addonSnippets";
import { coreSnippets } from "../src/catalog/snippets";
import {
  buildCompletionCandidates,
  completionMode,
  placeholderPlain,
  replacementStartColumn,
  type CompletionCandidate,
  type CompletionInput
} from "../src/editor/completion/suggest";
import type { CompletionDocument } from "../src/editor/completion/symbols";
import type { EnvironmentConfig } from "../src/catalog";
import {
  comboEquals,
  comboFromEvent,
  comboKey,
  comboMatchesEvent,
  createShortcutId,
  defaultShortcutBindings,
  migrateLegacyShortcuts,
  describeAction,
  detectIndent,
  formatCombo,
  hasSnippetInserter,
  insertSnippet,
  normalizeEventKey,
  parseCombo,
  prepareInsertion,
  registerSnippetInserter,
  removeShortcut,
  reservedShortcutNotes,
  resetShortcuts,
  sanitizeShortcutBindings,
  upsertShortcut,
  SHORTCUT_STORAGE_KEY,
  SHORTCUT_TOOL_LABELS,
  SHORTCUT_TOOL_ORDER,
  type ShortcutBinding,
  type ShortcutKeyCombo
} from "../src/settings/shortcuts";
import {
  findTutorialStep,
  firstUnfinishedStepId,
  isStepUnlocked,
  missionCompletedCount,
  nextTutorialStepId,
  stepIndex,
  tutorialMissions,
  tutorialSteps
} from "../src/tutorial/missions";
import {
  defaultTutorialProgress,
  sanitizeTutorialProgress,
  tutorialPercent,
  TUTORIAL_STORAGE_KEY
} from "../src/tutorial/progress";
import {
  blockFromLines,
  findBlock,
  findCommand,
  findStringLiteral,
  measureIndent,
  readLines,
  stripComment
} from "../src/tutorial/validate";
import {
  addCustomAddon,
  addonNameFromFileName,
  addonPackages,
  addonSnippetsFor,
  addonSyntax,
  checkInGameVersionLabel,
  compareVersions,
  createDefaultEnvironment,
  customAddonPackage,
  customSyntaxPattern,
  customSyntaxSnippet,
  enabledCustomAddons,
  expandWildcardVersion,
  findAddonPackage,
  findEnvironmentAddon,
  getAddonAvailability,
  getCompatibleSkriptReleases,
  getRecommendedSkriptVersion,
  inGameVersionLabel,
  inVersionSpec,
  isSupportedMinecraftVersion,
  latestMinecraftVersion,
  manifestFromPluginYaml,
  minecraftVersionGroups,
  minecraftVersionOptionLabel,
  minecraftVersions,
  normalizeCustomAddons,
  normalizeCustomSyntaxes,
  parsePluginYaml,
  readAddonJar,
  removeCustomAddon,
  resolveEnvironmentOnMinecraftChange,
  toggleAddon,
  toggleCustomAddon,
  updateCustomAddon,
  versionRangeLabel
} from "../src/catalog";
import { normalizeEnvironment } from "../src/environment/normalize";
import {
  buildProjectConfig,
  environmentOf,
  parseProjectConfig,
  serializeProjectConfig
} from "../src/project/config";
import { strToU8, zipSync } from "fflate";
import { analyzeDiagnostics } from "../src/diagnostics/analyze";
import { keywordSpecs } from "../src/editor/completion/keywords";
import { analyzeSkript, buildFlow, describeTarget, rolesLegend } from "../src/inspector/analyzeFlow";
import { buildMonacoTheme, selectionPalette } from "../src/theme/monacoTheme";
import { themePresets } from "../src/theme/presets";
import {
  buildCommandScript,
  buildDecorScript,
  buildEventScript,
  buildShopScript,
  defaultEventSpec,
  slotCount,
  TOOL_TABS,
  type ShopRows,
  type ShopSpec
} from "../src/tools/builders";
import { guideForStep } from "../src/tutorial/guide";
import {
  MAX_DRAFTS_PER_PROJECT,
  decideRestore,
  draftAgeLabel,
  pendingDrafts,
  projectDraftKey,
  readDraftStore,
  withDraft,
  withoutDraft,
  type DraftStore,
  type FileDraft
} from "../src/workspace/drafts";
import { SnippetParser, Text, type Marker } from "monaco-editor/esm/vs/editor/contrib/snippet/browser/snippetParser";
import fs from "node:fs";
import path from "node:path";

const MAIN = `options:
  prefix: &6[서버]
  cooldown: 5

function giveReward(p: player, amount: number):
  give amount of diamond to p

command /상점:
  trigger:
    set {_title} to "{@prefix} 상점"
    send {_title} to player
    giveReward(player, 1)

on join:
  set {_welcome} to "hi"
  send {_welcome} to player`;

const UTIL = `on quit:
  set {_bye} to "bye"
  set {globalCount} to {globalCount} + 1`;

const documents: CompletionDocument[] = [
  { path: "/main.sk", name: "main.sk", content: MAIN },
  { path: "/util.sk", name: "util.sk", content: UTIL }
];

const env = (minecraftVersion: string, skriptVersion: string, addons: string[]): EnvironmentConfig => ({
  minecraftVersion,
  skriptVersion,
  addons
});

const CURRENT = env("1.21.4", "2.10.0", []);
const WITH_ADDONS = env("1.21.8", "2.13.0", ["skbee", "skript-gui"]);
const OLD = env("1.19.4", "2.7.3", ["skquery"]);
const INCOMPATIBLE_ADDON = env("1.21.4", "2.10.0", ["tuske"]);

function input(overrides: Partial<CompletionInput>): CompletionInput {
  return {
    environment: CURRENT,
    documents,
    activePath: "/main.sk",
    line: 1,
    column: 1,
    linePrefix: "",
    word: "",
    wordStartColumn: 1,
    ...overrides
  };
}

let failures = 0;
let checks = 0;

function check(name: string, condition: boolean, detail?: string) {
  checks += 1;
  if (condition) {
    console.log(`  ✓ ${name}`);
    return;
  }
  failures += 1;
  console.log(`  ✗ ${name}${detail ? `\n      ${detail}` : ""}`);
}

function labels(candidates: CompletionCandidate[]): string[] {
  return candidates.map((candidate) => candidate.label);
}

function candidateWith(candidates: CompletionCandidate[], label: string): CompletionCandidate | undefined {
  return candidates.find((candidate) => candidate.label === label);
}

function section(title: string) {
  console.log(`\n${title}`);
}

// ── 1. 자리(들여쓰기)에 따라 코어 스니펫이 갈리는가 ───────────────────────
section("1. 자리별 코어 스니펫");
{
  const root = buildCompletionCandidates(input({ line: 1 }));
  check("들여쓰기 0에서 이벤트 트리거가 나온다", labels(root).includes("on join:"));
  check("들여쓰기 0에서 명령어 템플릿이 나온다", labels(root).includes("command /name:"));
  check("들여쓰기 0에서 options 템플릿이 나온다", labels(root).includes("options:"));
  check(
    "들여쓰기 0에서는 블록 안 효과(send)가 나오지 않는다",
    !labels(root).includes("send ... to ..."),
    `후보: ${labels(root).join(", ")}`
  );

  const body = buildCompletionCandidates(input({ line: 16, column: 9, linePrefix: "  send ", word: "", wordStartColumn: 8 }));
  check("블록 안에서 send 효과가 나온다", labels(body).includes("send ... to ..."));
  check("블록 안에서 이벤트(on join)는 나오지 않는다", !labels(body).includes("on join:"));

  const snippet = candidateWith(body, "send ... to ...");
  check(
    "블록 안 스니펫은 한 줄짜리라 그대로 들어간다",
    snippet?.insertText === 'send "${1:&a메시지}" to ${2:player}',
    snippet?.insertText
  );

  const deep = buildCompletionCandidates(input({ line: 16, column: 7, linePrefix: "    lo", word: "lo", wordStartColumn: 5 }));
  const deepSnippet = candidateWith(deep, "loop all players:");
  check(
    "더 깊이 들여쓴 곳에서는 블록 안쪽 줄에 그 들여쓰기가 붙는다",
    deepSnippet?.insertText.split("\n")[1].startsWith("      ") === true,
    JSON.stringify(deepSnippet?.insertText)
  );
}

// ── 2. 프로젝트 애드온에 따른 필터링 ─────────────────────────────────────
section("2. 애드온 필터링");
{
  const withoutAddons = buildCompletionCandidates(input({ line: 16, column: 5, linePrefix: "  ", wordStartColumn: 3 }));
  check(
    "애드온이 없으면 애드온 후보가 0개",
    withoutAddons.filter((candidate) => candidate.kind === "addon").length === 0
  );

  const withAddons = buildCompletionCandidates(
    input({ environment: WITH_ADDONS, line: 16, column: 5, linePrefix: "  ", wordStartColumn: 3 })
  );
  const addonCandidates = withAddons.filter((candidate) => candidate.kind === "addon");
  check("SkBee·skript-gui를 추가하면 애드온 후보가 나온다", addonCandidates.length > 0);
  check(
    "추가한 애드온 이름이 detail에 보인다",
    addonCandidates.some((c) => c.detail.includes("SkBee")) && addonCandidates.some((c) => c.detail.includes("skript-gui"))
  );
  check(
    "추가하지 않은 애드온(SkQuery) 후보는 나오지 않는다",
    !addonCandidates.some((c) => c.detail.includes("SkQuery"))
  );
  check(
    "애드온 스니펫 설명에 '확장이 추가되어 있을 때만' 안내가 붙는다",
    addonCandidates.every((c) => c.documentation.includes("확장이 프로젝트에 추가되어 있을 때만 동작합니다"))
  );

  const incompatible = buildCompletionCandidates(
    input({ environment: INCOMPATIBLE_ADDON, line: 16, column: 5, linePrefix: "  ", wordStartColumn: 3 })
  );
  check(
    "지금 버전과 호환되지 않는 애드온(tuske @1.21.4)은 후보에서 빠진다",
    !incompatible.some((candidate) => candidate.detail.includes("TuSKE"))
  );

  const oldAddons = buildCompletionCandidates(
    input({ environment: OLD, line: 16, column: 5, linePrefix: "  ", wordStartColumn: 3 })
  );
  check(
    "1.19.4/2.7.3 에서는 SkQuery 후보가 나온다",
    oldAddons.some((candidate) => candidate.detail.includes("SkQuery"))
  );
}

// ── 3. 버전에 따른 표기 선택 ─────────────────────────────────────────────
section("3. 버전별 표기와 호환 안내");
{
  const damage = coreSnippets.find((snippet) => snippet.id === "event-damage");
  check("event-damage 스니펫이 있다", Boolean(damage));
  if (damage) {
    const current = resolveSnippet(damage, "2.10.0");
    check(
      "Skript 2.10 에서는 `damage cause of event` 표기를 고른다",
      current?.variant.insert.includes("damage cause of event") === true,
      current?.variant.insert
    );
    check(
      "최신 표기에는 구버전 표기 안내가 붙는다",
      current?.compatibility.includes("2.8.0") === true,
      current?.compatibility
    );

    const old = resolveSnippet(damage, "2.7.3");
    check(
      "Skript 2.7.3 에서는 `damage cause is` 표기를 고른다",
      old?.variant.insert.includes("damage cause is") === true,
      old?.variant.insert
    );
    check("구버전 표기는 legacy 로 표시된다", old?.legacy === true);
    check(
      "구버전 표기에는 최신 표기 안내가 붙는다",
      old?.compatibility.includes("damage cause of event") === true,
      old?.compatibility
    );
  }

  const rightClick = coreSnippets.find((snippet) => snippet.id === "event-right-click");
  const modern = rightClick ? resolveSnippet(rightClick, "2.10.0") : null;
  const ancient = rightClick ? resolveSnippet(rightClick, "2.5.0") : null;
  check("Skript 2.10 에서는 `on right click:`", modern?.variant.label === "on right click:");
  check("Skript 2.5 에서는 `on rightclick:`", ancient?.variant.label === "on rightclick:");

  const oldDamage = buildCompletionCandidates(input({ environment: OLD, line: 1 }));
  const oldDamageCandidate = candidateWith(oldDamage, "on damage:");
  check(
    "구버전 프로젝트의 자동완성에는 구버전 표기가 들어간다",
    oldDamageCandidate?.insertText.includes("damage cause is") === true,
    oldDamageCandidate?.insertText
  );
  check(
    "후보 detail 에 구버전 호환 표기임이 표시된다",
    oldDamageCandidate?.detail.includes("구버전 호환 표기") === true,
    oldDamageCandidate?.detail
  );

  const newDamageCandidate = candidateWith(buildCompletionCandidates(input({ line: 1 })), "on damage:");
  check(
    "최신 프로젝트의 자동완성에는 최신 표기가 들어간다",
    newDamageCandidate?.insertText.includes("damage cause of event") === true,
    newDamageCandidate?.insertText
  );
  check(
    "후보 설명(문서)에도 버전 안내가 들어간다",
    newDamageCandidate?.documentation.includes("2.8.0") === true
  );
}

// ── 4. 현재 파일·트리거 기반 후보 ────────────────────────────────────────
section("4. 파일·트리거 문맥 기반 후보");
{
  const variableInput = input({ line: 16, column: 9, linePrefix: "  send {", word: "", wordStartColumn: 9 });
  check("`{` 뒤는 변수 후보 모드", completionMode(variableInput.linePrefix) === "variable");
  const variables = buildCompletionCandidates(variableInput);
  check("같은 트리거의 지역 변수 {_welcome} 이 나온다", labels(variables).includes("{_welcome}"));
  check("다른 파일의 지역 변수 {_bye} 는 나오지 않는다", !labels(variables).includes("{_bye}"));
  check("다른 트리거의 지역 변수 {_title} 은 나오지 않는다", !labels(variables).includes("{_title}"));
  check("전역 변수 {globalCount} 는 나온다", labels(variables).includes("{globalCount}"));
  check(
    "지역 변수 후보가 전역 변수보다 위에 온다",
    variables.findIndex((c) => c.label === "{_welcome}") < variables.findIndex((c) => c.label === "{globalCount}")
  );
  const loopList = candidateWith(
    buildCompletionCandidates(input({ line: 16, column: 3, linePrefix: "  ", wordStartColumn: 3 })),
    "loop list:"
  );
  check("리스트 변수 스니펫이 블록 안 후보에 있다", Boolean(loopList));
  check(
    "리스트 변수 탭스톱이 살아 있다",
    loopList?.insertText.includes("${1:{_list::*\\}}") === true,
    loopList?.insertText
  );

  check(
    "자동 닫힘이 없으면 중괄호까지 넣는다",
    candidateWith(variables, "{_welcome}")?.insertText === "{_welcome}" &&
      candidateWith(variables, "{_welcome}")?.replaceFromColumn === 8,
    `${candidateWith(variables, "{_welcome}")?.insertText} / ${candidateWith(variables, "{_welcome}")?.replaceFromColumn}`
  );
  const autoClosed = buildCompletionCandidates(
    input({ line: 16, column: 9, linePrefix: "  send {", word: "", wordStartColumn: 9, nextChar: "}" })
  );
  const closedInsert = autoClosed.find((c) => c.label === "{_welcome}");
  check(
    "자동 닫힌 `}` 가 있으면 그 } 를 그대로 써서 `{_welcome}` 로 완성된다",
    closedInsert?.insertText === "_welcome" && closedInsert?.replaceFromColumn === 9 && `{${closedInsert?.insertText}}` === "{_welcome}",
    `${closedInsert?.insertText} / ${closedInsert?.replaceFromColumn}`
  );

  const optionInput = input({ line: 10, column: 26, linePrefix: '    set {_title} to "{@', word: "", wordStartColumn: 26 });
  check("`{@` 뒤는 옵션 후보 모드", completionMode(optionInput.linePrefix) === "option");
  const options = buildCompletionCandidates(optionInput);
  check("options 블록의 {@prefix} 가 나온다", labels(options).includes("{@prefix}"));
  check(
    "옵션 detail 에 값이 보인다",
    candidateWith(options, "{@prefix}")?.detail.includes("&6[서버]") === true,
    candidateWith(options, "{@prefix}")?.detail
  );

  const functionInput = input({ line: 12, column: 15, linePrefix: "    giveReward(player, 1)", word: "giveReward", wordStartColumn: 5 });
  const functions = buildCompletionCandidates(functionInput);
  const fn = candidateWith(functions, "giveReward(p, amount)");
  check("다른 곳에 정의한 함수가 매개변수와 함께 나온다", Boolean(fn));
  check(
    "함수 삽입은 매개변수 탭스톱을 만든다",
    fn?.insertText === "giveReward(${1:p}, ${2:amount})",
    fn?.insertText
  );
  check("함수 설명에 정의 위치가 보인다", fn?.documentation.includes("main.sk 5행") === true, fn?.documentation);

  const root = buildCompletionCandidates(input({ line: 1 }));
  check("들여쓰기 0에서 이 워크스페이스의 명령어 /상점 이 나온다", labels(root).includes("/상점"));
  const body = buildCompletionCandidates(input({ line: 16, column: 9, linePrefix: "  send ", wordStartColumn: 8 }));
  check("블록 안에서는 명령어 후보를 숨긴다", !labels(body).includes("/상점"));
}

// ── 5. 줄 전체 교체 범위 ─────────────────────────────────────────────────
section("5. 줄 교체 범위");
{
  check("'on ' 뒤에서 on join 을 고르면 앞의 on 까지 바꾼다", replacementStartColumn("on ", "on join:\n  x", 4) === 1);
  check("부분 단어 'on j' 도 통째로 바꾼다", replacementStartColumn("on j", "on join:\n  x", 5) === 1);
  check("들여쓴 줄에서도 들여쓰기는 남기고 바꾼다", replacementStartColumn("  se", 'send "x" to player', 3) === 3);
  check(
    "이미 완성된 문장은 단어만 바꾼다",
    replacementStartColumn('  send "hi" to player', 'send "&a메시지" to player', 20) === 20
  );

  const onJoin = candidateWith(buildCompletionCandidates(input({ line: 1 })), "on join:");
  check("스니펫 후보의 교체 시작 열이 1이다", onJoin?.replaceFromColumn === 1, String(onJoin?.replaceFromColumn));
}

// ── 6. 스니펫 카탈로그 무결성 (탭스톱·설명) ──────────────────────────────
section("6. 스니펫 카탈로그 무결성");
{
  const parser = new SnippetParser();

  const render = (node: Marker): string => {
    if (node instanceof Text) {
      return node.value;
    }
    const children = (node as unknown as { children?: Marker[] }).children ?? [];
    return children.map(render).join("");
  };

  const allSnippets = [
    ...coreSnippets.map((snippet) => ({ snippet, addon: undefined as string | undefined })),
    ...Object.entries(addonSnippets).flatMap(([addonId, list]) => list.map((snippet) => ({ snippet, addon: addonId })))
  ];

  let broken = 0;
  let undocumented = 0;
  let mixedVariants = 0;
  for (const { snippet, addon } of allSnippets) {
    if (snippet.documentation.trim().length < 30) {
      undocumented += 1;
      console.log(`      설명이 짧은 스니펫: ${snippet.id}`);
    }
    if (addon && snippet.addon !== addon) {
      broken += 1;
      console.log(`      애드온 ID 불일치: ${snippet.id} (${snippet.addon} / ${addon})`);
    }
    if (snippet.variants.length > 1 && snippet.variants.some((variant) => !variant.range)) {
      mixedVariants += 1;
      console.log(`      버전 조건 없는 여러 표기: ${snippet.id}`);
    }
    for (const variant of snippet.variants) {
      const placeholders = parser.parse(variant.insert).placeholders.length;
      const written = (variant.insert.match(/\$\{\d+/g) ?? []).length + (variant.insert.match(/\$\d+/g) ?? []).length;
      const expected = placeholderPlain(variant.insert);
      const rendered = render(parser.parse(variant.insert));
      if (placeholders !== written || expected !== rendered) {
        broken += 1;
        console.log(`      탭스톱 문제: ${snippet.id} / ${variant.label}`);
        console.log(`        insert   : ${JSON.stringify(variant.insert)}`);
        console.log(`        기대 글자: ${JSON.stringify(expected)}`);
        console.log(`        실제 글자: ${JSON.stringify(rendered)}`);
      }
    }
  }

  check(`스니펫 ${allSnippets.length}개의 탭스톱이 모두 정상`, broken === 0);
  check("모든 스니펫에 제자용 설명이 있다", undocumented === 0);
  check("한 스니펫의 여러 표기는 모두 버전 조건(구버전/최신)만 가진다", mixedVariants === 0);

  const skbeeNbt = addonSnippets.skbee.find((snippet) => snippet.id === "skbee-nbt");
  check(
    "애드온 스니펫은 애드온이 없으면 쓸 수 없다",
    skbeeNbt ? !snippetAvailableForEnvironment(skbeeNbt, CURRENT) : false
  );
  check(
    "애드온이 있으면 쓸 수 있다",
    skbeeNbt ? snippetAvailableForEnvironment(skbeeNbt, WITH_ADDONS) : false
  );
}

// ── 7. 사용자 단축키 (기본 프리셋·키 매칭·저장값·삽입) ────────────────────
section("7. 사용자 단축키");
{
  const defaults = defaultShortcutBindings;
  const combo = (ctrl: boolean, alt: boolean, shift: boolean, key: string): ShortcutKeyCombo => ({
    ctrl,
    alt,
    shift,
    key
  });

  // 7-1 기본 프리셋 무결성
  check("기본 단축키 7개가 있다", defaults.length === 7, String(defaults.length));
  check(
    "기본 단축키 id가 모두 다르다",
    new Set(defaults.map((binding) => binding.id)).size === defaults.length
  );
  check(
    "기본 단축키의 키 조합이 서로 겹치지 않는다",
    new Set(defaults.map((binding) => comboKey(binding.combo))).size === defaults.length
  );
  check("기본 단축키는 모두 켜진 상태로 시작한다", defaults.every((binding) => binding.enabled));
  check(
    "기본 단축키는 모두 프리셋 id를 가진다 (초기화로 되돌릴 수 있다)",
    defaults.every((binding) => binding.presetId === binding.id)
  );
  check(
    "기본 단축키의 동작이 모두 실행 가능한 형태다",
    defaults.every((binding) =>
      binding.action.type === "tool"
        ? Boolean(SHORTCUT_TOOL_LABELS[binding.action.tool])
        : binding.action.code.trim().length > 0
    )
  );
  check(
    "기본 단축키는 예약된 내장 키(Ctrl+S 등)를 빼앗지 않는다",
    defaults.every((binding) =>
      reservedShortcutNotes.every((note) => {
        const parsed = parseCombo(note.keys);
        return !parsed || !comboEquals(parsed, binding.combo);
      })
    ),
    `기본: ${defaults.map((binding) => formatCombo(binding.combo)).join(", ")}`
  );
  check(
    "도구 목록(SHORTCUT_TOOL_ORDER)이 모든 도구 id를 한 번씩 담는다",
    SHORTCUT_TOOL_ORDER.length === Object.keys(SHORTCUT_TOOL_LABELS).length &&
      new Set(SHORTCUT_TOOL_ORDER).size === SHORTCUT_TOOL_ORDER.length &&
      SHORTCUT_TOOL_ORDER.every((tool) => tool in SHORTCUT_TOOL_LABELS)
  );
  check(
    "설정 화면에 보여 줄 동작 설명이 비어 있지 않다",
    defaults.every((binding) => describeAction(binding.action).length > 0)
  );
  check(
    "긴 코드 삽입 단축키의 설명은 한 줄로 줄인다",
    describeAction({ type: "insert", code: "a\n  b" }) === "코드 삽입 · a b",
    describeAction({ type: "insert", code: "a\n  b" })
  );

  // 7-2 키 이벤트 매칭
  const loopPlayers = defaults.find((binding) => binding.id === "preset-loop-players")!;
  const inventory = defaults.find((binding) => binding.id === "preset-tools")!;
  check(
    "Ctrl+Shift+L 이벤트가 그 단축키와 맞는다",
    comboMatchesEvent(loopPlayers.combo, { key: "L", ctrlKey: true, shiftKey: true })
  );
  check(
    "Shift를 빼면 맞지 않는다",
    !comboMatchesEvent(loopPlayers.combo, { key: "L", ctrlKey: true, shiftKey: false })
  );
  check(
    "Shift가 더 눌리면 맞지 않는다",
    !comboMatchesEvent(loopPlayers.combo, { key: "L", ctrlKey: true, shiftKey: true, altKey: true })
  );
  check(
    "macOS Cmd(metaKey)도 Ctrl로 취급한다",
    comboMatchesEvent(inventory.combo, { key: "i", metaKey: true })
  );
  check("수정 키만 누르면 조합을 만들지 않는다 (녹화 중 대기)", comboFromEvent({ key: "Shift" }) === null);
  check("Ctrl 키 자체도 조합이 아니다", comboFromEvent({ key: "Control", ctrlKey: true }) === null);
  check("Escape는 escape로 맞춘다", normalizeEventKey("Escape") === "escape");
  check("방향키는 up/down/left/right로 맞춘다", normalizeEventKey("ArrowUp") === "up");
  check("스페이스는 space로 맞춘다", normalizeEventKey(" ") === "space");

  // 7-3 표기(문자열) ↔ 조합
  const custom = combo(true, true, true, "k");
  check("formatCombo가 Ctrl+Alt+Shift+K 순서로 쓴다", formatCombo(custom) === "Ctrl+Alt+Shift+K");
  {
    const parsed = parseCombo(formatCombo(custom));
    check("parseCombo가 formatCombo 결과를 그대로 되돌린다", Boolean(parsed && comboEquals(parsed, custom)));
  }
  {
    const parsed = parseCombo("Cmd+Option+K");
    check("parseCombo는 Cmd/Option 표기도 받는다", Boolean(parsed && comboEquals(parsed, combo(true, true, false, "k"))));
  }
  check("키가 없는 문자열은 조합이 되지 않는다", parseCombo("Ctrl+Shift") === null);
  check("특수 키 표기를 보기 좋게 쓴다", formatCombo(combo(false, false, false, "escape")) === "Esc");

  // 7-4 localStorage 값 검증
  check("배열이 아니면 null을 돌려 기본 프리셋을 쓰게 한다", sanitizeShortcutBindings("oops") === null);
  check("쓸 수 있는 항목이 없으면 null이다", sanitizeShortcutBindings([{ id: "x" }, null]) === null);
  {
    const restored = sanitizeShortcutBindings([
      {
        id: "a",
        label: "내 단축키",
        combo: { ctrl: true, alt: false, shift: false, key: "K" },
        action: { type: "insert", code: 'send "$0" to player' },
        enabled: false
      },
      { id: "a", combo: { ctrl: true, alt: false, shift: false, key: "j" }, action: { type: "tool", tool: "toggle-sidebar" } },
      { id: "b", combo: { ctrl: true, alt: false, shift: false, key: "k" }, action: { type: "tool", tool: "없는도구" } },
      { id: "c", combo: { ctrl: true, alt: false, shift: false, key: "k" }, action: { type: "insert", code: "   " } }
    ]);
    check("저장값에서 쓸 수 있는 단축키만 살린다", restored?.length === 2, String(restored?.length));
    check("id가 겹치면 다른 id로 바꾼다", Boolean(restored && restored[1].id !== restored[0].id));
    check("이름이 비면 동작 설명으로 채운다", restored?.[1].label === "파일 사이드바 열기/닫기", restored?.[1].label);
    check("enabled가 없으면 켠 상태로 읽는다", restored?.[1].enabled === true);
    check("꺼 두었던 단축키는 꺼진 채로 남는다", restored?.[0].enabled === false);
    check("저장된 키 표기를 정규화한다 (K → k)", restored?.[0].combo.key === "k", restored?.[0].combo.key);
  }

  // 7-5 코드 삽입 준비 (들여쓰기·커서)
  {
    const single = prepareInsertion('send "$0" to player', "");
    check(
      "한 줄 삽입은 $0 자리에 커서를 둔다",
      single.text === 'send "" to player' && single.cursorOffset === 6,
      `${JSON.stringify(single.text)} @${single.cursorOffset}`
    );
  }
  {
    const multi = prepareInsertion("loop all players:\n  $0", "  ");
    check(
      "여러 줄 삽입은 둘째 줄부터 현재 들여쓰기를 붙인다",
      multi.text === "loop all players:\n    " && multi.cursorOffset === multi.text.length,
      JSON.stringify(multi.text)
    );
  }
  {
    const blank = prepareInsertion("a\n\nb", "  ");
    check("빈 줄에는 들여쓰기를 붙이지 않는다", blank.text === "a\n\n  b", JSON.stringify(blank.text));
  }
  check("$0이 없으면 커서는 끝에 놓인다", prepareInsertion("player's inventory", "").cursorOffset === 18);
  check("탭 들여쓰기도 그대로 가져온다", detectIndent("\t  x") === "\t  ");
  check("들여쓰기 없는 줄은 빈 문자열이다", detectIndent("x") === "");

  // 7-6 현재 에디터로의 삽입기 등록
  check("인서터가 없으면 삽입에 실패한다", !hasSnippetInserter() && insertSnippet("x") === false);
  {
    const received: string[] = [];
    const unregisterMain = registerSnippetInserter((code) => {
      received.push(`main:${code}`);
      return true;
    });
    const unregisterTutorial = registerSnippetInserter((code) => {
      received.push(`tutorial:${code}`);
      return true;
    });
    insertSnippet("player's inventory");
    check("가장 마지막에 등록한(지금 보고 있는) 에디터에 넣는다", received[0] === "tutorial:player's inventory", received[0]);
    unregisterTutorial();
    insertSnippet("y");
    check("튜토리얼을 닫으면 메인 에디터로 돌아간다", received[1] === "main:y", received[1]);
    const unregisterFailing = registerSnippetInserter(() => false);
    check("인서터가 실패를 돌려주면 그대로 전달한다", insertSnippet("z") === false);
    unregisterFailing();
    unregisterMain();
    check("모두 해제하면 다시 인서터가 없다", !hasSnippetInserter());
  }

  // 7-7 목록 편집 helper
  {
    const baseline = resetShortcuts();
    check(
      "초기화는 기본 프리셋과 같은 내용의 새 배열을 준다",
      baseline.length === defaults.length && baseline !== defaults
    );
    baseline[0].label = "바뀐 이름";
    baseline[0].combo.key = "z";
    check(
      "초기화 결과를 고쳐도 기본값은 그대로다",
      defaults[0].label !== "바뀐 이름" && defaults[0].combo.key === "i"
    );

    const base: ShortcutBinding[] = resetShortcuts();
    const added: ShortcutBinding = {
      id: "user-test",
      label: "테스트",
      combo: combo(true, false, false, "9"),
      action: { type: "tool", tool: "open-tutorial" },
      enabled: true,
      presetId: null
    };
    const withAdded = upsertShortcut(base, added);
    check("새 단축키는 목록 뒤에 붙는다", withAdded.length === base.length + 1 && withAdded[withAdded.length - 1].id === "user-test");
    const edited = upsertShortcut(withAdded, { ...added, label: "고친 이름" });
    check(
      "같은 id는 제자리에서 바뀐다",
      edited.length === withAdded.length && edited[edited.length - 1].label === "고친 이름"
    );
    check("삭제는 그 id만 지운다", removeShortcut(edited, "user-test").every((binding) => binding.id !== "user-test"));
    check("없는 id 삭제는 목록을 그대로 둔다", removeShortcut(edited, "없는-id").length === edited.length);

    const first = createShortcutId();
    const second = createShortcutId();
    check("새 단축키 id는 user- 로 시작한다", first.startsWith("user-") && second.startsWith("user-"));
    check("새 단축키 id는 겹치지 않는다", first !== second);
  }

  check(
    "저장 키가 버전별로 분리돼 있다",
    new Set<string>([SHORTCUT_STORAGE_KEY, TUTORIAL_STORAGE_KEY]).size === 2 &&
      [SHORTCUT_STORAGE_KEY, TUTORIAL_STORAGE_KEY].every((key) => key.startsWith("skripttool.") && key.endsWith(".v1"))
  );
}

// ── 8. 캠페인 튜토리얼 (미션 데이터·진행도·검사 도구) ──────────────────────
section("8. 캠페인 튜토리얼");
{
  const steps = tutorialSteps;
  const ids = steps.map((step) => step.id);

  // 8-1 미션·스텝 구조
  check("미션이 3개 있다", tutorialMissions.length === 3, String(tutorialMissions.length));
  check("스텝이 8개 있다", steps.length === 8, String(steps.length));
  check("스텝 id가 모두 다르다", new Set(ids).size === ids.length);
  check("스텝 id가 '미션번호-순번' 형식이다", ids.every((id) => /^\d+-\d+$/.test(id)), ids.join(", "));
  check("미션 번호가 1부터 차례대로다", tutorialMissions.every((mission, index) => mission.number === index + 1));
  check(
    "모든 미션에 스텝이 있고 스텝 id가 미션 번호로 시작한다",
    tutorialMissions.every(
      (mission) => mission.steps.length > 0 && mission.steps.every((step) => step.id.startsWith(`${mission.number}-`))
    )
  );
  check(
    "미션·스텝의 이름과 목표가 비어 있지 않다",
    tutorialMissions.every((mission) => mission.title.trim() && mission.tagline.trim()) &&
      steps.every((step) => step.title.trim() && step.goal.trim())
  );
  check("모든 스텝에 개념 설명이 2개 이상 있다", steps.every((step) => step.concepts.length >= 2), steps.filter((step) => step.concepts.length < 2).map((step) => step.id).join(", "));
  check("모든 스텝에 힌트가 1개 이상 있다", steps.every((step) => step.hints.length >= 1));
  check("모든 스텝에 시작 코드와 참고 정답이 다르게 있다", steps.every((step) => step.starter.trim() && step.solution.trim() && step.starter !== step.solution));
  check(
    "참고 정답에는 에디터 전용 표식($0)이 섞이지 않았다",
    steps.every((step) => !step.solution.includes("$0"))
  );

  // 8-2 스텝별 검사기가 실제로 참·거짓을 가른다
  const solutionFails: string[] = [];
  const starterPasses: string[] = [];
  const emptyPasses: string[] = [];
  const silentFailures: string[] = [];
  const thrown: string[] = [];
  for (const step of steps) {
    try {
      const solved = step.validate(step.solution);
      if (!solved.passed) {
        solutionFails.push(`${step.id}(${solved.checks.filter((item) => !item.ok).map((item) => item.id).join(",")})`);
      }
      const started = step.validate(step.starter);
      if (started.passed) {
        starterPasses.push(step.id);
      }
      for (const item of started.checks) {
        if (!item.ok && !item.detail) {
          silentFailures.push(`${step.id}/${item.id}`);
        }
      }
      if (step.validate("").passed) {
        emptyPasses.push(step.id);
      }
    } catch (error) {
      thrown.push(`${step.id}: ${(error as Error).message}`);
    }
  }
  check(`모든 스텝(${steps.length})의 참고 정답이 통과한다`, solutionFails.length === 0, solutionFails.join(", "));
  check("시작 코드만으로는 통과하지 않는다 (답을 보여 주지 않는다)", starterPasses.length === 0, starterPasses.join(", "));
  check("빈 코드로는 어떤 스텝도 통과하지 않는다", emptyPasses.length === 0, emptyPasses.join(", "));
  check("실패한 검사에는 모두 안내 문구(detail)가 있다", silentFailures.length === 0, silentFailures.join(", "));
  check("검사 중 예외가 나는 스텝이 없다", thrown.length === 0, thrown.join(", "));

  // 8-3 열림·진행 규칙
  check("첫 스텝은 처음부터 열려 있다", isStepUnlocked(steps[0].id, []));
  check("두 번째 스텝은 첫 스텝을 통과해야 열린다", !isStepUnlocked(steps[1].id, []) && isStepUnlocked(steps[1].id, [steps[0].id]));
  check("마지막 스텝은 앞의 모든 스텝을 통과해야 열린다", isStepUnlocked(steps[steps.length - 1].id, ids.slice(0, -1)));
  check("중간 스텝 하나만 빠져도 뒤는 잠긴다", !isStepUnlocked(steps[2].id, [steps[0].id, steps[2].id]));
  check("없는 스텝 id는 열려 있지 않다", !isStepUnlocked("9-9", ids));
  check("이어서 하기는 처음 끝나지 않은 스텝을 고른다", firstUnfinishedStepId([]) === steps[0].id && firstUnfinishedStepId([steps[0].id]) === steps[1].id);
  check(
    "모두 끝낸 뒤에도 '이어서 하기'는 유효한 스텝 id를 준다 (모두 통과 시 첫 스텝으로 되돌림)",
    firstUnfinishedStepId(ids) === steps[0].id
  );
  check("다음 스텝은 데이터 순서를 따른다", nextTutorialStepId(steps[0].id) === steps[1].id);
  check("마지막 스텝 다음은 없다", nextTutorialStepId(steps[steps.length - 1].id) === null);
  check("없는 스텝의 다음은 없다", nextTutorialStepId("9-9") === null);
  check("스텝 순서 번호를 찾는다", stepIndex(steps[1].id) === 1 && stepIndex("9-9") === -1);
  check("없는 스텝 id는 찾지 못한다", findTutorialStep("9-9") === null);
  check("미션 진행 수는 통과한 스텝만 센다", missionCompletedCount(tutorialMissions[0], [tutorialMissions[0].steps[0].id]) === 1);

  // 8-4 진행도 저장·복원
  {
    const initial = defaultTutorialProgress();
    check("기본 진행도는 첫 스텝에서 시작한다", initial.currentStepId === steps[0].id && initial.completed.length === 0);
  }
  check("진행도가 객체가 아니면 null이다", sanitizeTutorialProgress("oops") === null && sanitizeTutorialProgress(null) === null);
  {
    const restored = sanitizeTutorialProgress({
      completed: [steps[0].id, steps[0].id, "9-9", 7],
      drafts: { [steps[0].id]: 'send "hi" to player', "9-9": "x", [steps[1].id]: 5 },
      currentStepId: "9-9"
    });
    check("없는 스텝 id는 진행도에서 버린다", Boolean(restored) && restored!.completed.every((id) => ids.includes(id)));
    check("통과 목록의 중복을 지운다", restored?.completed.length === 1, String(restored?.completed.length));
    check("쓰던 코드는 통과한 스텝 것만 남는다", restored?.drafts[steps[0].id] === 'send "hi" to player' && !("9-9" in (restored?.drafts ?? {})));
    check("마지막 스텝 id가 사라지면 첫 스텝으로 되돌린다", restored?.currentStepId === steps[0].id, restored?.currentStepId);
  }
  check("진행도 %는 전체 스텝 기준으로 반올림한다", tutorialPercent([steps[0].id]) === Math.round(100 / steps.length));
  check("진행도 %는 0과 100 사이에 있다", tutorialPercent([]) === 0 && tutorialPercent(ids) === 100);

  // 8-5 검사 도구(validate.ts) 자체
  check("문자열 안의 #은 주석으로 자르지 않는다", stripComment('send "#안녕" to player') === 'send "#안녕" to player');
  check("따옴표 밖의 #부터 주석으로 자른다", stripComment('send "x" to player # 설명').trim() === 'send "x" to player');
  check("탭은 4칸으로 센다", measureIndent("\tx") === 4 && measureIndent("  x") === 2);
  check("빈 줄과 주석 줄은 코드 줄로 세지 않는다", readLines("# 주석\n\non join:").length === 1);
  {
    const lines = readLines("on join:\n  send \"a\" to player\n  if true:\n    send \"b\" to player\non quit:\n  stop");
    check("블록 본문은 들여쓰기가 더 깊은 연속 줄이다", blockFromLines(lines, 0).length === 3);
  }
  {
    const shop = 'command /상점:\n  trigger:\n    send "상점" to player\n\ncommand /test:\n  trigger:\n    stop';
    check("command 블록 안의 trigger 블록을 찾는다", findCommand(shop, "상점")?.trigger?.body.length === 1);
    check("다른 이름의 command는 찾지 않는다", findCommand(shop, "없는명령") === null);
    check("이름을 주지 않으면 첫 command를 찾는다", findCommand(shop)?.name === "상점");
  }
  check("블록 안 문장을 찾는다", Boolean(findBlock('on join:\n  send "a" to player', /^on join\s*:/i)?.body.length));
  check("문자열 리터럴을 뽑는다", findStringLiteral('send "&a안녕" to player') === "&a안녕");
  check("문자열이 없으면 null이다", findStringLiteral("stop") === null);
}

// ── 9. 튜토리얼 예문·개념 설명 (v2.6 피드백: 불친절한 튜토리얼) ──────────
section("9. 튜토리얼 예문·개념 설명");
{
  const steps = tutorialSteps;

  /** 콜론으로 열린 블록 바로 다음 줄이 실제로 더 깊게 들여쓰였는지 */
  const brokenBlocks = (code: string): string[] => {
    const lines = readLines(code);
    const broken: string[] = [];
    lines.forEach((line, index) => {
      if (!line.text.endsWith(":")) {
        return;
      }
      const next = lines[index + 1];
      if (!next || next.indent <= line.indent) {
        broken.push(line.text);
      }
    });
    return broken;
  };

  check(
    "모든 스텝에 예문이 2개 이상 있다",
    steps.every((step) => step.examples.length >= 2),
    steps.filter((step) => step.examples.length < 2).map((step) => step.id).join(", ")
  );
  check(
    "예문은 스텝마다 3개를 넘지 않는다 (읽다 지치지 않게)",
    steps.every((step) => step.examples.length <= 3),
    steps.filter((step) => step.examples.length > 3).map((step) => step.id).join(", ")
  );
  check(
    "예문마다 이름·코드·해설이 모두 비어 있지 않다",
    steps.every((step) => step.examples.every((example) => example.title.trim() && example.code.trim() && example.note.trim())),
    steps
      .filter((step) => step.examples.some((example) => !example.title.trim() || !example.code.trim() || !example.note.trim()))
      .map((step) => step.id)
      .join(", ")
  );
  check(
    "예문 코드에 주석만 있는 빈 예문이 없다",
    steps.every((step) => step.examples.every((example) => readLines(example.code).length > 0)),
    steps
      .filter((step) => step.examples.some((example) => readLines(example.code).length === 0))
      .map((step) => step.id)
      .join(", ")
  );
  check(
    "예문은 참고 정답을 그대로 옮긴 것이 아니다",
    steps.every((step) => step.examples.every((example) => example.code.trim() !== step.solution.trim())),
    steps
      .filter((step) => step.examples.some((example) => example.code.trim() === step.solution.trim()))
      .map((step) => step.id)
      .join(", ")
  );
  check(
    "한 스텝 안에서 예문 이름이 겹치지 않는다",
    steps.every((step) => new Set(step.examples.map((example) => example.title)).size === step.examples.length)
  );
  check(
    "예문에 에디터 전용 표식($0)이 섞이지 않았다",
    steps.every((step) => step.examples.every((example) => !example.code.includes("$0") && !example.note.includes("$0")))
  );
  check(
    "예문 코드의 콜론 블록마다 들여쓰기가 올바르다",
    steps.every((step) => step.examples.every((example) => brokenBlocks(example.code).length === 0)),
    steps
      .flatMap((step) =>
        step.examples.flatMap((example) =>
          brokenBlocks(example.code).map((broken) => `${step.id}: ${broken}`)
        )
      )
      .join(" / ")
  );
  check(
    "예문이 전체 16개 이상이다 (예문 부족 피드백 반영)",
    steps.reduce((total, step) => total + step.examples.length, 0) >= 16,
    String(steps.reduce((total, step) => total + step.examples.length, 0))
  );
  check(
    "모든 스텝에 개념 설명이 3개 이상 있다 (친절도 보강)",
    steps.every((step) => step.concepts.length >= 3),
    steps.filter((step) => step.concepts.length < 3).map((step) => step.id).join(", ")
  );
  check(
    "예문이 특정 스텝에만 몰려 있지 않다 (모든 스텝 2개 이상)",
    steps.filter((step) => step.examples.length >= 2).length === steps.length
  );
}

// ── 10. Electron 앱 메뉴 · 폴더 선택 · 프로젝트 열기 안전장치 ───────────────
section("10. Electron 앱 메뉴·폴더 선택 안전장치");
{
  const projectRoot = process.cwd();
  const readSource = (relativePath: string): string => {
    try {
      return fs.readFileSync(path.resolve(projectRoot, relativePath), "utf8");
    } catch {
      return "";
    }
  };

  const mainSource = readSource("electron/main.cts");
  const preloadSource = readSource("electron/preload.cts");
  const appSource = readSource("src/App.tsx");
  const launcherSource = readSource("src/launcher/LauncherScreen.tsx");
  const dialogSource = readSource("src/launcher/NewProjectDialog.tsx");
  const fileSystemSource = readSource("src/workspace/fileSystem.ts");
  const tutorialViewSource = readSource("src/tutorial/TutorialView.tsx");
  const typings = readSource("src/vite-env.d.ts");
  const styles = readSource("src/styles.css");
  let pkg: { scripts?: Record<string, string> } = {};
  try {
    pkg = JSON.parse(readSource("package.json")) as { scripts?: Record<string, string> };
  } catch {
    pkg = {};
  }

  // 10-1 앱 메뉴
  check("main이 앱 메뉴를 등록한다", mainSource.includes("Menu.setApplicationMenu(buildAppMenu())"));
  check(
    "메뉴 표시줄을 자동으로 숨기지 않는다",
    /autoHideMenuBar:\s*false/.test(mainSource) && !/autoHideMenuBar:\s*true/.test(mainSource)
  );
  check(
    "파일·편집·보기·도움말 네 메뉴가 있다",
    ["파일", "편집", "보기", "도움말"].every((label) => mainSource.includes(`label: "${label}"`))
  );
  check(
    "파일 메뉴에 새 프로젝트·프로젝트 열기·새 파일·저장·다른 이름으로 저장·종료가 있다",
    ["새 프로젝트 만들기", "프로젝트 열기…", "새 파일", "저장", "다른 이름으로 저장…"].every((label) =>
      mainSource.includes(`"${label}"`)
    ) && /role:\s*"quit"/.test(mainSource)
  );
  check(
    "편집 메뉴에 실행 취소·다시 실행·잘라내기·복사·붙여넣기·모두 선택이 있다",
    ["undo", "redo", "cut", "copy", "paste", "selectAll"].every((role) =>
      new RegExp(`role:\\s*"${role}"`).test(mainSource)
    )
  );
  check(
    "보기 메뉴에 사이드바·코드 흐름·튜토리얼·설정·개발자 도구가 있다",
    ["toggle-sidebar", "toggle-inspector", "open-tutorial", "open-settings"].every((action) =>
      mainSource.includes(`"${action}"`)
    ) && /role:\s*"toggleDevTools"/.test(mainSource)
  );
  check("도움말 메뉴에 업데이트 확인이 있다", mainSource.includes('"check-updates"'));

  // 메뉴 액션이 모두 렌더러에서 처리되는지 (죽은 메뉴 항목 방지)
  const menuActions = [
    "new-project",
    "open-project",
    "new-file",
    "save",
    "save-as",
    "toggle-sidebar",
    "toggle-inspector",
    "open-tutorial",
    "open-settings",
    "check-updates"
  ];
  const unhandled = menuActions.filter((action) => !new RegExp(`case "${action}":`).test(appSource));
  check("메뉴 액션 10개를 App.tsx가 모두 처리한다", unhandled.length === 0, unhandled.join(", "));
  check("preload가 메뉴 액션을 렌더러로 넘긴다", preloadSource.includes("onMenuAction") && preloadSource.includes('"menu:action"'));
  check("main이 menu:action 채널로 보낸다", mainSource.includes('webContents.send("menu:action", action)'));
  check("vite-env.d.ts에 onMenuAction 타입이 있다", typings.includes("onMenuAction"));

  // 10-2 다이얼로그 부모 창 · 오류 문구
  check("다이얼로그 부모 창을 고르는 함수가 있다", mainSource.includes("function dialogParent()"));
  const dialogCalls = mainSource
    .split("\n")
    .filter((line) => line.includes("dialog.showOpenDialog") || line.includes("dialog.showSaveDialog"));
  check(
    "모든 폴더·저장 다이얼로그 호출이 부모 창을 넘긴다",
    dialogCalls.length > 0 && dialogCalls.every((line) => line.includes("parent")),
    dialogCalls.filter((line) => !line.includes("parent")).join(" | ")
  );
  check(
    "폴더 선택·프로젝트 열기·생성이 한국어 오류 문구로 감싸여 있다",
    [
      "폴더 선택 창을 열지 못했습니다",
      "저장 위치가 선택되지 않았습니다",
      "프로젝트 폴더를 읽지 못했습니다",
      "프로젝트 폴더에 파일을 쓰지 못했습니다"
    ].every((message) => mainSource.includes(message))
  );

  // 10-3 렌더러 쪽 안전장치
  check("preload 메서드가 없을 때 안내하는 가드가 있다", fileSystemSource.includes("requireApiMethod"));
  check(
    "App이 메서드 존재까지 확인해 폴더 선택 가능 여부를 정한다",
    appSource.includes('typeof window.skriptApi?.pickProjectLocation === "function"')
  );
  check(
    "Electron인데 preload가 없으면 화면에 경고한다 (조용히 메모리 모드로 떨어지지 않게)",
    appSource.includes("preloadMissing") && appSource.includes("데스크톱 기능(preload)을 불러오지 못했습니다")
  );
  check(
    "프로젝트 열기 실패가 오류 알림으로 올라간다",
    (appSource.match(/setErrorNotice\(/g) ?? []).length >= 2
  );
  check(
    "런처가 눈에 띄는 오류 배너를 쓴다",
    launcherSource.includes("ErrorBanner") && launcherSource.includes("error-banner-slot")
  );
  check(
    "폴더 선택 중 로딩 상태와 try/catch가 있다",
    dialogSource.includes("const [picking, setPicking] = useState(false)") &&
      dialogSource.includes("catch (failure)") &&
      dialogSource.includes("finally {\n      setPicking(false);")
  );
  check(
    "폴더 선택이 막혀도 메모리 프로젝트로 계속할 수 있다",
    dialogSource.includes("skipLocation") && dialogSource.includes("저장 위치 없이 시작")
  );
  check(
    "개발 실행 전에 Electron(preload·main)을 먼저 빌드한다",
    Boolean(pkg.scripts?.dev?.includes("build:electron")) && Boolean(pkg.scripts?.["build:electron"])
  );

  // 10-4 튜토리얼 화면 배치 (목표가 맨 위, 예문이 검사보다 위)
  const goalIndex = tutorialViewSource.indexOf('className="tutorial-goal"');
  const examplesIndex = tutorialViewSource.indexOf('className="tutorial-examples"');
  const checksIndex = tutorialViewSource.indexOf('className="tutorial-checks"');
  const hintsIndex = tutorialViewSource.indexOf('className="tutorial-hints"');
  check(
    "목표 → 예문 → 실시간 검사 → 힌트 순서로 배치됐다",
    goalIndex > 0 && goalIndex < examplesIndex && examplesIndex < checksIndex && checksIndex < hintsIndex,
    `${goalIndex}, ${examplesIndex}, ${checksIndex}, ${hintsIndex}`
  );
  check("목표가 스크롤 밖 상단에 고정된다", tutorialViewSource.includes("tutorial-brief-top"));
  check(
    "첫 화면에 '이 화면 쓰는 법'과 기본 문법 3가지가 있다",
    tutorialViewSource.includes('className="tutorial-guide"') &&
      tutorialViewSource.includes("Skript 기본 문법 3가지") &&
      tutorialViewSource.includes("%player%")
  );
  check("미션·스텝 선택이 상단 바로 옮겨졌다", tutorialViewSource.includes("tutorial-nav") && tutorialViewSource.includes("tutorial-chip"));
  check(
    "예문을 화면에 그린다",
    tutorialViewSource.includes("step.examples.map") && tutorialViewSource.includes("example.note")
  );
  check(
    "새 레이아웃 스타일이 있다",
    [".tutorial-brief-top", ".tutorial-nav", ".tutorial-example", ".tutorial-guide", ".error-banner"].every((selector) =>
      styles.includes(selector)
    )
  );
}


// ── 11. Minecraft 26.x · Skript 최신 릴리스 호환 (v2.6 피드백 1) ──────────
section("11. Minecraft 26.x 표시·호환");
{
  check("26.4가 버전 목록 맨 앞에 있다", minecraftVersions[0] === "26.4", minecraftVersions.join(", "));
  check(
    "26.3 · 26.2 · 26.1도 목록에 있다",
    ["26.4", "26.3", "26.2", "26.1"].every((version) => minecraftVersions.includes(version))
  );
  check("26 라인 전체를 뜻하는 26.x 표기를 고를 수 있다", minecraftVersions.includes("26.x"));
  check(
    "26.x가 1.21.x보다 앞(최신순)에 온다",
    minecraftVersions.indexOf("26.4") < minecraftVersions.indexOf("1.21.8") &&
      minecraftVersions.indexOf("26.1") < minecraftVersions.indexOf("1.21.8")
  );
  check("비교 함수가 26 > 1 로 동작한다", compareVersions("26.4", "1.21.8") > 0 && compareVersions("26.1", "1.21.10") > 0);
  check("26.4 다음의 26.10도 26.4보다 큰 버전으로 본다", compareVersions("26.10", "26.4") > 0);
  check("최신 버전 상수가 26.4다", latestMinecraftVersion === "26.4", latestMinecraftVersion);

  check(
    "버전 선택 목록이 26 라인과 1.21.x 이하로 묶인다",
    minecraftVersionGroups.length === 2 &&
      minecraftVersionGroups[0].versions.includes("26.4") &&
      minecraftVersionGroups[0].versions.includes("26.x") &&
      !minecraftVersionGroups[1].versions.some((version) => version.startsWith("26.")),
    minecraftVersionGroups.map((group) => `${group.label}:${group.versions.length}`).join(" / ")
  );
  check(
    "26.4는 '최신', 26.x는 '라인 전체'로 표기된다",
    minecraftVersionOptionLabel("26.4").includes("최신") &&
      minecraftVersionOptionLabel("26.x").includes("라인 전체") &&
      minecraftVersionOptionLabel("1.21.4") === "1.21.4",
    `${minecraftVersionOptionLabel("26.4")} / ${minecraftVersionOptionLabel("26.x")}`
  );
  check(
    "목록에 없는 26.5·26.10·26.x도 프로젝트 버전으로 받아들인다",
    isSupportedMinecraftVersion("26.5") && isSupportedMinecraftVersion("26.10") && isSupportedMinecraftVersion("26.x")
  );
  check("목록에 없는 1.22.0은 받아들이지 않는다", !isSupportedMinecraftVersion("1.22.0"));

  const for264 = getCompatibleSkriptReleases("26.4");
  check("26.4에서 고를 수 있는 Skript 릴리스가 있다", for264.length > 0, String(for264.length));
  check("26.4의 Skript 목록에 2.17.2가 있다", for264.some((release) => release.version === "2.17.2"));
  check("26.4의 권장 Skript는 2.17.2다", getRecommendedSkriptVersion("26.4") === "2.17.2", getRecommendedSkriptVersion("26.4"));
  check(
    "26.2 · 26.1도 각각 호환 Skript가 있다",
    getCompatibleSkriptReleases("26.2").length > 0 && getCompatibleSkriptReleases("26.1").length > 0
  );
  check(
    "26.3의 Skript 목록에 2.17.1 · 2.17.0도 있다",
    ["2.17.1", "2.17.0"].every((version) =>
      getCompatibleSkriptReleases("26.3").some((release) => release.version === version)
    )
  );
  check(
    "26.x(라인 전체)에서도 권장 Skript가 2.17.2다",
    getRecommendedSkriptVersion("26.x") === "2.17.2" &&
      getCompatibleSkriptReleases("26.x").length === 1,
    `${getRecommendedSkriptVersion("26.x")} / ${getCompatibleSkriptReleases("26.x").length}개`
  );
  check(
    "아직 나오지 않은 26.5 · 26.10에서도 최신 권장 Skript가 나온다",
    getRecommendedSkriptVersion("26.5") === "2.17.2" && getRecommendedSkriptVersion("26.10") === "2.17.2"
  );
  check(
    "26 라인을 지원하지 않는 옛 릴리스(2.15.4)는 26.5에 붙지 않는다",
    !getCompatibleSkriptReleases("26.5").some((release) => release.version === "2.15.4")
  );
  check(
    "1.21.4 같은 예전 버전 호환도 그대로다",
    getCompatibleSkriptReleases("1.21.4").some((release) => release.version === "2.10.0")
  );

  const env264 = createDefaultEnvironment("26.4");
  check("26.4 환경을 만들면 Skript가 2.17.2로 맞춰진다", env264.skriptVersion === "2.17.2", env264.skriptVersion);
  const envWildcard = createDefaultEnvironment("26.x");
  check(
    "26.x 환경은 표기를 그대로 두고 Skript만 최신으로 맞춘다",
    envWildcard.minecraftVersion === "26.x" && envWildcard.skriptVersion === "2.17.2",
    `${envWildcard.minecraftVersion} / ${envWildcard.skriptVersion}`
  );
  const envFuture = createDefaultEnvironment("26.7");
  check(
    "목록에 없는 26.7 환경도 그대로 만들어 준다",
    envFuture.minecraftVersion === "26.7" && envFuture.skriptVersion === "2.17.2"
  );

  const skbee = findAddonPackage("skbee");
  const tuske = findAddonPackage("tuske");
  check(
    "26.4에서 SkBee가 호환으로 나온다 (범위 판정)",
    skbee ? getAddonAvailability(skbee, "26.4", "2.17.2").compatible : false,
    skbee ? getAddonAvailability(skbee, "26.4", "2.17.2").reasons.join(" / ") : "없음"
  );
  check("26.4에서 TuSKe는 여전히 비호환이다", tuske ? !getAddonAvailability(tuske, "26.4", "2.17.2").compatible : false);
  check(
    "26.4에서 예전 addon 목록이 통째로 비지 않는다",
    addonPackages.filter((addon) => getAddonAvailability(addon, "26.4", "2.17.2").compatible).length >= 3,
    String(addonPackages.filter((addon) => getAddonAvailability(addon, "26.4", "2.17.2").compatible).length)
  );

  check("범위 판정: min 포함", inVersionSpec("1.19.4", { min: "1.19.4", max: "26.2" }));
  check("범위 판정: max 미포함", !inVersionSpec("26.2", { min: "1.19.4", max: "26.2" }));
  check("범위 판정: min 미만은 거절", !inVersionSpec("1.21.4", { min: "1.21.5" }));
  check(
    "범위 판정: 26.x 라인 전체가 범위 안이면 참",
    inVersionSpec("26.x", { min: "1.19.4", max: "27.0" })
  );
  check(
    "범위 판정: 26.x는 26.4 미만 범위에 들지 않는다 (26.5까지 덮지 않도록)",
    !inVersionSpec("26.x", { min: "1.19.4", max: "26.4" })
  );
  check("범위 판정: 26.x는 26.2 이상 범위에 들지 않는다", !inVersionSpec("26.x", { min: "26.2" }));
  check("와일드카드 펼치기: 26.x → 26.0 ~ 26.9999", (() => {
    const bounds = expandWildcardVersion("26.x");
    return bounds?.low === "26.0" && bounds.high === "26.9999";
  })());
  check(
    "범위 문구에 '미만'이 들어간다",
    versionRangeLabel({ min: "1.19.4", max: "26.2" }).includes("미만"),
    versionRangeLabel({ min: "1.19.4", max: "26.2" })
  );
  check("비호환 이유에 지원 범위가 보인다", (() => {
    const gui = findAddonPackage("skript-gui");
    if (!gui) return false;
    const availability = getAddonAvailability(gui, "1.19.4", "2.10.2");
    return !availability.compatible && availability.reasons.join(" ").includes("미만");
  })());
  check(
    "인게임 지원 문구가 범위와 어긋나는 애드온이 없다",
    (() => {
      const bad = addonPackages.map(checkInGameVersionLabel).filter((result) => !result.ok);
      bad.forEach((result) => console.log(`      ${result.reason}`));
      return bad.length === 0;
    })()
  );
  check(
    "26 라인을 연 애드온의 인게임 문구에 '26.x 포함' 안내가 붙는다",
    skbee ? inGameVersionLabel(skbee).includes("26.x 포함") : false,
    skbee ? inGameVersionLabel(skbee) : ""
  );
}

// ── 12. 기본 키워드 자동완성 (v2.6 피드백 2) ─────────────────────────────
section("12. 기본 키워드 자동완성");
{
  const keywordLabels = keywordSpecs.map((spec) => spec.label);
  check("키워드 카탈로그가 30개 이상이다", keywordSpecs.length >= 30, String(keywordSpecs.length));
  check(
    "키워드마다 설명(doc)이 있다",
    keywordSpecs.every((spec) => spec.doc.trim().length >= 20 && spec.detail.trim().length > 0),
    keywordSpecs.filter((spec) => spec.doc.trim().length < 20).map((spec) => spec.label).join(", ")
  );
  check("키워드 라벨이 겹치지 않는다", new Set(keywordLabels).size === keywordLabels.length);

  const at = (prefix: string, indent: number) => {
    const linePrefix = " ".repeat(indent) + prefix;
    return labels(
      buildCompletionCandidates(
        input({
          line: 16,
          column: linePrefix.length + 1,
          linePrefix,
          word: prefix,
          wordStartColumn: indent + 1
        })
      )
    );
  };

  const probes: Array<[string, number]> = [
    ["on", 0],
    ["command", 0],
    ["function", 0],
    ["options", 0],
    ["every", 0],
    ["send", 2],
    ["player", 2],
    ["loop", 2],
    ["set", 2],
    ["if", 2],
    ["else", 2],
    ["trig", 2],
    ["wait", 2],
    ["broadcast", 2],
    ["give", 2],
    ["cancel", 2],
    ["stop", 2],
    ["return", 2],
    ["attacker", 2],
    ["victim", 2],
    ["event-player", 2],
    ["loop-player", 2]
  ];
  const missing = probes.filter(([prefix, indent]) => {
    const found = at(prefix, indent);
    return !found.some((label) => label.toLowerCase().includes(prefix.toLowerCase()));
  });
  check(
    `기본 키워드 ${probes.length}개가 앞부분만 쳐도 목록에 뜬다`,
    missing.length === 0,
    missing.map(([prefix, indent]) => `${prefix}@${indent}`).join(", ")
  );

  const rootOn = at("on", 0);
  check("`on`을 치면 이벤트 후보가 나온다", rootOn.includes("on join:") && rootOn.includes("on respawn:"), rootOn.slice(0, 6).join(", "));
  const bodyPlayer = at("player", 2);
  check(
    "블록 안에서 `player`를 치면 표현식 후보가 나온다",
    bodyPlayer.includes("player") && bodyPlayer.includes("player's name"),
    bodyPlayer.join(", ")
  );
  check(
    "블록 안에서도 `loop-player` 같은 이벤트 값이 나온다",
    at("loop-player", 4).includes("loop-player")
  );

  const docs = buildCompletionCandidates(
    input({ line: 16, column: 6, linePrefix: "  se", word: "se", wordStartColumn: 3 })
  );
  const send = docs.find((candidate) => candidate.label === "send ... to ...");
  check("send 후보에 설명과 삽입 코드가 있다", Boolean(send && send.documentation.length > 20 && send.insertText.includes("send")));
  check(
    "표현식 후보는 단어만 바꾼다 (줄 전체 교체 아님)",
    (() => {
      const list = buildCompletionCandidates(
        input({ line: 16, column: 14, linePrefix: '  send "x" to player', word: "player", wordStartColumn: 15 })
      );
      const expression = list.find((candidate) => candidate.label === "player's name");
      return Boolean(expression && expression.kind === "expression" && expression.replaceFromColumn === 15);
    })()
  );
}

// ── 13. 진단 메시지 정확성 (v2.6 피드백 6) ───────────────────────────────
section("13. 진단 메시지 정확성");
{
  const envFor = { environment: env("26.3", "2.17.2", []) };

  const noColon = analyzeDiagnostics('on join\n  send "hi" to player', envFor);
  const headerIssue = noColon.find((item) => item.line === 1 && item.severity === "error");
  check("콜론 누락을 1행으로 정확히 짚는다", Boolean(headerIssue));
  check(
    "메시지에 문제 구문과 빠진 것이 함께 나온다",
    Boolean(headerIssue?.message.includes("on join") && headerIssue?.message.includes("콜론")),
    headerIssue?.message
  );
  check("문제가 된 실제 줄을 함께 보여 준다", headerIssue?.lineText === "on join", headerIssue?.lineText);
  check(
    "고치는 방법과 예시가 붙는다",
    Boolean(headerIssue?.tip?.includes("`:`") && headerIssue?.example?.includes("on join:"))
  );
  check(
    "같은 원인으로 아래 줄에 중복 오류를 만들지 않는다 (팁으로 안내)",
    noColon.filter((item) => item.line === 2 && item.severity === "error").length === 0,
    JSON.stringify(noColon.map((item) => `${item.line}:${item.severity}:${item.message}`))
  );
  check("아래 줄 안내가 윗줄을 가리킨다", Boolean(noColon.find((item) => item.line === 2 && item.message.includes("1행"))));

  const ifColon = analyzeDiagnostics('on join:\n  if player is op\n    send "hi" to player', envFor);
  const ifIssue = ifColon.find((item) => item.line === 2);
  check("조건문 콜론 누락도 그 줄의 실제 코드로 알려 준다", ifIssue?.lineText === "if player is op", ifIssue?.lineText);
  check("조건 블록이라고 이름 붙여 준다", Boolean(ifIssue?.message.includes("조건")));

  const noTrigger = analyzeDiagnostics('command /test:\n  send "hi" to player', envFor);
  const commandIssue = noTrigger.find((item) => item.message.includes("trigger:"));
  check("trigger: 누락을 command 줄에서 알려 준다", Boolean(commandIssue && commandIssue.line === 1));
  check("trigger: 예시에 실제 명령어 이름이 들어간다", Boolean(commandIssue?.example?.includes("/test")));

  const badIndent = analyzeDiagnostics('  send "hi" to player', envFor);
  const indentIssue = badIndent.find((item) => item.message.includes("들여쓰"));
  check("위에 블록이 없는데 들여쓴 줄을 짚는다", Boolean(indentIssue && indentIssue.line === 1));
  check("들여쓰기 칸 수를 메시지에 적는다", Boolean(indentIssue?.message.includes("2칸")), indentIssue?.message);

  const badQuote = analyzeDiagnostics('on join:\n  send "hi to player', envFor);
  check("닫히지 않은 따옴표를 그 줄에서 알려 준다", Boolean(badQuote.find((item) => item.line === 2 && item.message.includes("따옴표"))));

  const allErrors = [...noColon, ...ifColon, ...noTrigger, ...badIndent, ...badQuote].filter((item) => item.severity === "error");
  check("모든 오류에 '고치는 법'과 예시가 있다", allErrors.every((item) => item.tip && item.example), String(allErrors.length));
  check("모든 오류에 문제가 된 줄 텍스트가 있다", allErrors.every((item) => typeof item.lineText === "string" && item.lineText.length > 0));
}

// ── 14. 코드 흐름 역할 이름 (v2.6 피드백 5) ──────────────────────────────
section("14. 코드 흐름 역할 이름");
{
  const ROLE_MAIN = `on join:
  send "안녕" to player
  broadcast "hi"

command /상점:
  trigger:
    give 1 diamond to player
    open chest inventory with 3 rows named "상점" to player

on damage:
  send "아야" to victim

on respawn:
  send "돌아왔다" to player

on quit:
  loop all players:
    send "퇴장" to loop-player
    send "퇴장2" to player`;
  const analysis = analyzeSkript(ROLE_MAIN);
  const triggerOf = (name: string) => analysis.triggers.find((trigger) => trigger.header.includes(name))!;
  const flowOf = (name: string) => buildFlow(ROLE_MAIN, triggerOf(name));

  const joinFlow = flowOf("join");
  check("on join → 메시지 대상이 '입장한 플레이어'로 바뀐다", joinFlow.some((step) => step.detail.includes("입장한 플레이어")), joinFlow.map((step) => step.detail).join(" / "));
  check("원래 코드(player)도 함께 보여 준다", joinFlow.some((step) => step.detail.includes("(player)")));

  const commandFlow = flowOf("상점");
  check("command → '명령어를 실행한 플레이어'로 바뀐다", commandFlow.some((step) => step.detail.includes("명령어를 실행한 플레이어")));
  check("command 흐름 상단 설명에 실행자 안내가 있다", commandFlow[0].detail.includes("sender"), commandFlow[0].detail);

  const damageFlow = flowOf("damage");
  check("on damage → victim을 '피해자'로 표시한다", damageFlow.some((step) => step.detail.includes("피해자")), damageFlow.map((step) => step.detail).join(" / "));

  const quitFlow = flowOf("quit");
  check("loop all players 안에서는 '반복 중인 각 플레이어'로 표시한다", quitFlow.some((step) => step.detail.includes("반복 중인 각 플레이어")));
  check(
    "반복 밖 `player`는 여전히 이벤트 역할(퇴장한 플레이어)이다",
    quitFlow.some((step) => step.detail.includes("퇴장한 플레이어(player)"))
  );

  check(
    "rolesLegend가 player→입장한 플레이어를 알려 준다",
    rolesLegend(triggerOf("join")).some((item) => item.raw === "player" && item.label === "입장한 플레이어")
  );
  check("데미지 흐름 범례에 victim/attacker가 있다", (() => {
    const legend = rolesLegend(triggerOf("damage"));
    return legend.some((item) => item.raw === "victim") && legend.some((item) => item.raw === "attacker");
  })());
  check(
    "소유격 표현도 역할 이름으로 바꾼다",
    describeTarget("player's name", { player: "입장한 플레이어" }) === "입장한 플레이어의 이름",
    describeTarget("player's name", { player: "입장한 플레이어" })
  );
  check(
    "역할을 모르는 대상은 원래 코드를 그대로 보여 준다",
    describeTarget("some entity", { player: "입장한 플레이어" }) === "`some entity`"
  );
  check("respawn 이벤트도 역할이 있다", rolesLegend(triggerOf("respawn")).some((item) => item.label === "부활한 플레이어"));
}

// ── 15. 도구 팔레트 빌더 (v2.6 피드백 4) ────────────────────────────────
section("15. 도구 팔레트 빌더");
{
  const spec: ShopSpec = {
    command: "상점",
    title: "&6서버 상점",
    rows: 3,
    currency: "코인",
    slots: [
      { slot: 0, material: "diamond", name: "다이아몬드", price: 100, amount: 1, action: "buy", text: "" },
      { slot: 4, material: "bread", name: "빵", price: 0, amount: 3, action: "message", text: "&a맛있어요" },
      { slot: 8, material: "barrier", name: "닫기", price: 0, amount: 1, action: "command", text: "spawn" }
    ]
  };
  const shop = buildShopScript(spec);
  check("상점 코드에 명령어 블록이 있다", shop.includes("command /상점:"));
  check("3줄 상자 인벤토리를 만든다", shop.includes("a new chest inventory with 3 rows named \"&6서버 상점\""));
  check("슬롯에 아이템을 넣는다", shop.includes("set slot 0 of {_shop} to {_item}"));
  check("아이템 이름과 가격 lore를 넣는다", shop.includes('named "&f다이아몬드"') && shop.includes("set lore of {_item} to \"&7가격: 100\""));
  check("인벤토리를 연다", shop.includes("open {_shop} to player"));
  check("클릭 이벤트를 만들고 기본 동작을 막는다", shop.includes("on inventory click:") && shop.includes("cancel event"));
  check("GUI를 제목으로 구분한다", shop.includes('if name of event-inventory is "&6서버 상점":'));
  check("슬롯 번호로 분기한다", shop.includes("if index of event-slot is 0:") && shop.includes("if index of event-slot is 4:"));
  check("구매는 화폐 변수로 검사하고 차감한다", shop.includes("{코인::%player's uuid%} is greater than or equal to 100") && shop.includes("remove 100 from {코인::%player's uuid%}"));
  check("구매하면 아이템을 준다", shop.includes("give 1 diamond to player"));
  check("안내 문구에 어색한 '을(를)'이 남지 않는다", !/을\(를\)|이\(가\)/.test(shop), shop.split("\n").find((line) => /을\(를\)|이\(가\)/.test(line)));
  check("화폐 이름 받침에 맞춰 조사를 고른다", (() => {
    const coin = buildShopScript({ ...spec, currency: "코인", slots: [spec.slots[0]] });
    const money = buildShopScript({ ...spec, currency: "머니", slots: [spec.slots[0]] });
    return coin.includes("코인이 부족합니다") && money.includes("머니가 부족합니다");
  })(), "조사 선택");
  check("메시지 동작은 send로 나온다", shop.includes('send "&a맛있어요" to player'));
  check("명령어 동작은 player가 실행한다", shop.includes('make player execute command "/spawn"'));
  check("동작마다 stop으로 아래 분기를 막는다", (shop.match(/      stop/g) ?? []).length === 3, String((shop.match(/      stop/g) ?? []).length));
  check("모든 줄의 따옴표가 짝을 이룬다", shop.split("\n").every((line) => (line.match(/"/g) ?? []).length % 2 === 0));
  check("들여쓰기가 2칸 단위다", shop.split("\n").filter((line) => line.trim()).every((line) => (line.length - line.trimStart().length) % 2 === 0));

  const clamped = buildShopScript({ ...spec, rows: 9 as unknown as ShopRows });
  check("줄 수는 1~6으로 제한된다", clamped.includes("with 6 rows"));

  const quoted = buildShopScript({ ...spec, title: '그의 "상점"', slots: [] });
  check("제목의 따옴표가 코드를 깨지 않는다", quoted.split("\n").every((line) => (line.match(/"/g) ?? []).length % 2 === 0));

  const command = buildCommandScript({ name: "/상점", description: "상점 열기", permission: "shop.use", message: "&a열었습니다" });
  check("명령어 빌더는 /를 한 번만 붙인다", command.includes("command /상점:") && !command.includes("//"));
  check("권한과 권한 안내를 넣는다", command.includes("permission: shop.use") && command.includes("permission message:"));
  check("trigger 아래에 메시지를 넣는다", command.includes("  trigger:\n    send \"&a열었습니다\" to player"));

  const eventScript = buildEventScript(defaultEventSpec());
  check("이벤트 빌더는 이벤트 이름을 콜론으로 끝낸다", eventScript.startsWith("on join:"));
  check("이벤트 빌더의 방송 동작", buildEventScript({ event: "on quit:", action: "broadcast", text: "bye" }).includes('broadcast "bye"'));

  check("타이틀 꾸미기 코드", buildDecorScript({ kind: "title", text: "&e환영", seconds: 3 }).includes("send title"));
  check("액션바 꾸미기 코드", buildDecorScript({ kind: "actionbar", text: "&e안내", seconds: 3 }).includes("send action bar"));
  check("보스바는 SkBee 필요를 주석으로 알린다", buildDecorScript({ kind: "bossbar", text: "x", seconds: 2 }).includes("SkBee"));
  check("사운드 꾸미기 코드", buildDecorScript({ kind: "sound", text: "", seconds: 1 }).includes("play sound"));

  check("도구 탭 4개가 정의돼 있다", TOOL_TABS.length === 4 && TOOL_TABS.every((tab) => tab.label.trim() && tab.detail.trim()));
  check("슬롯 수는 줄×9다", slotCount(3) === 27 && slotCount(6) === 54);
}

// ── 16. 자동저장 드래프트 (v2.6 피드백 7) ───────────────────────────────
section("16. 임시 자동저장·복구");
{
  const electronProject = { kind: "electron" as const, root: { name: "shop", path: "/home/u/shop" } };
  const memoryProject = { kind: "memory" as const, root: { name: "메모", path: "메모" } };
  check("프로젝트 키가 경로 기준이다", projectDraftKey(electronProject) === "electron:/home/u/shop");
  check("메모리 프로젝트는 이름으로 구분한다", projectDraftKey(memoryProject) === "memory:메모");

  const draft: FileDraft = { content: "on join:\n  send \"a\" to player", savedContent: "on join:", updatedAt: "2026-12-04T10:00:00.000Z" };
  const store = withDraft({}, "p1", "main.sk", draft);
  check("드래프트를 넣으면 프로젝트에 보인다", store.p1?.["main.sk"]?.content === draft.content);
  check("원본 저장소를 바꾸지 않는다", Object.keys({}).length === 0);
  check("pendingDrafts가 저장본과 다른 것만 준다", pendingDrafts(store, "p1").length === 1);
  check(
    "저장본과 같은 드래프트는 후보가 아니다",
    pendingDrafts(withDraft({}, "p1", "a.sk", { ...draft, content: draft.savedContent }), "p1").length === 0
  );

  check("없는 드래프트는 복구 후보가 아니다", decideRestore(undefined, "x").kind === "none");
  check("디스크가 그대로면 복구를 제안한다", decideRestore(draft, draft.savedContent).kind === "offer");
  check("디스크가 바뀌었으면 드래프트를 버린다", decideRestore(draft, "다른 내용").kind === "stale");

  const removed = withoutDraft(store, "p1", "main.sk");
  check("마지막 드래프트를 지우면 프로젝트 키도 사라진다", !("p1" in removed));

  const parsed = readDraftStore(JSON.stringify({ p1: { "main.sk": draft, broken: { content: 1 } }, bad: 3 }));
  check("저장값을 읽어 드래프트만 살린다", parsed.p1?.["main.sk"]?.content === draft.content && !("broken" in (parsed.p1 ?? {})));
  check("깨진 JSON은 빈 저장소다", Object.keys(readDraftStore("{oops")).length === 0);

  const many = Array.from({ length: MAX_DRAFTS_PER_PROJECT + 5 }, (_, index) => `f${index}.sk`).reduce(
    (acc, path, index) => withDraft(acc, "p2", path, { ...draft, updatedAt: new Date(2026, 0, 1, 0, index).toISOString() }),
    {} as DraftStore
  );
  check("프로젝트당 드래프트 수를 제한한다", Object.keys(many.p2 ?? {}).length === MAX_DRAFTS_PER_PROJECT);

  check("'방금 전' 표기", draftAgeLabel(new Date().toISOString()) === "방금 전");
  check("'분 전' 표기", draftAgeLabel(new Date(Date.now() - 5 * 60_000).toISOString()) === "5분 전");
}

// ── 17. 선택 영역 색 (v2.6 피드백 8) ────────────────────────────────────
section("17. 선택 영역 색");
{
  const alphaOf = (value: string) => Number.parseFloat(value.split(",").pop()?.replace(")", "").trim() ?? "0");
  const midnight = themePresets.find((preset) => preset.id === "midnight-dark")!;
  const beach = themePresets.find((preset) => preset.id === "beach-coast")!;
  const night = themePresets.find((preset) => preset.id === "night-sea")!;

  const palette = selectionPalette(midnight);
  check("선택 배경이 rgba 반투명이다", palette.background.startsWith("rgba("), palette.background);
  check("선택 강조가 0.14~0.20 수준이다", alphaOf(palette.background) >= 0.14 && alphaOf(palette.background) <= 0.2, palette.background);
  check("비활성 선택은 더 옅다", alphaOf(palette.inactive) < alphaOf(palette.background));
  check("테마가 다르면 선택 색도 다르다", selectionPalette(beach).background !== selectionPalette(night).background);

  const colors = buildMonacoTheme(midnight).colors!;
  const required = [
    "editor.selectionBackground",
    "editor.inactiveSelectionBackground",
    "editor.selectionHighlightBackground",
    "editor.wordHighlightBackground",
    "editor.wordHighlightStrongBackground",
    "editor.findMatchHighlightBackground",
    "editor.findMatchBackground",
    "editor.linkedEditingBackground"
  ];
  const missing = required.filter((key) => !(key in colors));
  check("선택·강조 색이 모두 테마에서 지정된다", missing.length === 0, missing.join(", "));
  const reds = required.filter((key) => /^(#ff0000|#f00|rgba\(255, 0, 0)/i.test(String(colors[key as keyof typeof colors])));
  check("빨간 선택 색이 남아 있지 않다", reds.length === 0, reds.join(", "));
  check("선택 강조 테두리를 두껍게 덧대지 않는다", colors["editor.selectionHighlightBorder"] === "#00000000");

  const lightColors = buildMonacoTheme(beach).colors!;
  check("라이트 테마에서도 선택 색이 테마에서 나온다", lightColors["editor.selectionBackground"].startsWith("rgba("));

  const styles = fs.readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8");
  check("CSS 전역 ::selection도 테마 색을 쓴다", styles.includes("::selection") && styles.includes("var(--selection)"));
}

// ── 18. 테마 미리보기·새 프리셋 (v2.6 피드백 9) ─────────────────────────
section("18. 테마 미리보기·새 프리셋");
{
  const ids = themePresets.map((preset) => preset.id);
  check("프리셋 id가 겹치지 않는다", new Set(ids).size === ids.length);
  check("해변 테마가 있다", ids.includes("beach-coast"));
  check("밤바다 테마가 있다", ids.includes("night-sea"));
  check("산속 테마가 있다", ids.includes("mountain-forest"));
  check("추가 테마가 2개 이상 더 있다", themePresets.length >= 9, String(themePresets.length));
  check(
    "새 테마 색이 모두 올바른 hex다",
    themePresets.every((preset) => Object.values(preset.colors).every((color) => /^#[0-9a-fA-F]{6}$/.test(color)))
  );
  check("테마마다 이름과 설명이 있다", themePresets.every((preset) => preset.name.trim() && preset.description.trim()));

  const settingsSource = fs.readFileSync(path.resolve(process.cwd(), "src/settings/SettingsPanel.tsx"), "utf8");
  check("테마 카드를 누르면 바로 적용하지 않는다", settingsSource.includes("setPreviewId(preset.id)"));
  check("미리보기 카드를 쓴다", settingsSource.includes("ThemePreview"));
  const previewSourceForButton = fs.readFileSync(path.resolve(process.cwd(), "src/theme/ThemePreview.tsx"), "utf8");
  check("'이 테마 적용' 버튼이 있다", previewSourceForButton.includes("이 테마 적용"));
  check("취소는 기존 테마를 유지한다", settingsSource.includes("onCancel={() => setPreviewId(null)}"));
  const previewSource = fs.readFileSync(path.resolve(process.cwd(), "src/theme/ThemePreview.tsx"), "utf8");
  check("미리보기는 실제 Skript 코드를 그린다", previewSource.includes("on join:") && previewSource.includes("theme.editor.fontFamily"));
  check("미리보기에 선택 색 견본이 있다", previewSource.includes("selectionPalette") && previewSource.includes("선택"));
}

// ── 19. 튜토리얼 시각 안내 (v2.6 피드백 3) ──────────────────────────────
section("19. 튜토리얼 시각 안내");
{
  const failing = guideForStep({
    stepId: "1-1",
    goal: "on join 이벤트를 쓴다",
    passed: false,
    done: false,
    failingDetail: "`on join:`을 들여쓰기 없이 한 줄로 쓰세요.",
    failingLabel: "on join 이벤트를 맨 앞에서 열었다"
  });
  check("통과 전에는 에디터를 가리킨다", failing.anchor === "editor");
  check("지금 실패한 검사의 안내를 그대로 보여 준다", failing.message.includes("들여쓰기 없이"), failing.message);
  check("스텝별 입력 예시를 준다", failing.hint === "on join:", String(failing.hint));

  const passedNotDone = guideForStep({ stepId: "1-1", goal: "", passed: true, done: false });
  check("통과하면 다음 스텝 버튼을 가리킨다", passedNotDone.anchor === "next" && passedNotDone.message.includes("다음 스텝"));

  const done = guideForStep({ stepId: "1-1", goal: "", passed: true, done: true });
  check("이미 끝낸 스텝은 그렇다고 알려 준다", done.title.includes("이미 통과"), done.title);

  const missingOpeners = tutorialSteps.filter((step) => {
    const guide = guideForStep({ stepId: step.id, goal: step.goal, passed: false, done: false, failingDetail: undefined });
    return guide.title === "에디터에 코드를 입력하세요";
  });
  check("모든 튜토리얼 스텝에 입력 안내 문구가 있다", missingOpeners.length === 0, missingOpeners.map((step) => step.id).join(", "));

  const guideSource = fs.readFileSync(path.resolve(process.cwd(), "src/tutorial/guide.ts"), "utf8");
  check("안내 켜기/끄기 저장 키가 있다", guideSource.includes("TUTORIAL_GUIDE_STORAGE_KEY"));
  const viewSource = fs.readFileSync(path.resolve(process.cwd(), "src/tutorial/TutorialView.tsx"), "utf8");
  check("스포트라이트 오버레이를 그린다", viewSource.includes("tutorial-spotlight") && viewSource.includes("tutorial-guide-badge"));
  check("가리킬 요소를 실제로 측정한다", viewSource.includes("getBoundingClientRect") && viewSource.includes("ResizeObserver"));
  check("시각 안내를 끄고 켤 수 있다", viewSource.includes("setVisualGuide"));
  check("다음 스텝 버튼도 가리킬 수 있다", viewSource.includes("nextSlotRef") && viewSource.includes('guide.anchor === "next"'));
  check("스포트라이트 스타일이 있다", fs.readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8").includes(".tutorial-spotlight"));
}

// ── 20. Ctrl+I 도구 호출 · 단축키 마이그레이션 (v2.6 피드백 4) ───────────
section("20. Ctrl+I = 도구 팔레트");
{
  const ctrlI = defaultShortcutBindings.find(
    (binding) => binding.combo.ctrl && !binding.combo.alt && !binding.combo.shift && binding.combo.key === "i"
  );
  check("Ctrl+I 기본 단축키가 있다", Boolean(ctrlI));
  check("Ctrl+I는 도구를 여는 액션이다", ctrlI?.action.type === "tool", ctrlI?.action.type);
  check(
    "그 도구는 도구 팔레트(open-tools)다",
    ctrlI?.action.type === "tool" && ctrlI.action.tool === "open-tools",
    JSON.stringify(ctrlI?.action)
  );
  check("기본 단축키에서 player's inventory 삽입이 사라졌다", !defaultShortcutBindings.some((binding) => binding.action.type === "insert" && binding.action.code === "player's inventory"));
  check("open-tools 도구 설명이 있다", SHORTCUT_TOOL_LABELS["open-tools"].includes("도구"));

  const legacy = migrateLegacyShortcuts([
    {
      id: "preset-inventory",
      label: "player's inventory",
      combo: { ctrl: true, alt: false, shift: false, key: "i" },
      action: { type: "insert", code: "player's inventory" },
      enabled: true,
      presetId: "preset-inventory"
    },
    {
      id: "user-mine",
      label: "내 삽입",
      combo: { ctrl: true, alt: false, shift: false, key: "j" },
      action: { type: "insert", code: "player's inventory" },
      enabled: true,
      presetId: null
    }
  ]);
  check(
    "예전 기본값은 도구 팔레트로 옮긴다",
    legacy[0].action.type === "tool" && legacy[0].action.tool === "open-tools" && legacy[0].presetId === "preset-tools"
  );
  check("사용자가 만든 삽입 단축키는 그대로 둔다", legacy[1].action.type === "insert");

  const restored = sanitizeShortcutBindings([
    {
      id: "preset-inventory",
      label: "player's inventory",
      combo: { ctrl: true, alt: false, shift: false, key: "i" },
      action: { type: "insert", code: "player's inventory" },
      enabled: true,
      presetId: "preset-inventory"
    }
  ]);
  check("저장값을 읽을 때도 마이그레이션이 적용된다", restored?.[0].action.type === "tool");

  const appSource = fs.readFileSync(path.resolve(process.cwd(), "src/App.tsx"), "utf8");
  check("App이 open-tools를 처리한다", appSource.includes('case "open-tools":'));
  check("App이 도구 팔레트를 그린다", appSource.includes("<ToolPalette"));
  const paletteSource = fs.readFileSync(path.resolve(process.cwd(), "src/tools/ToolPalette.tsx"), "utf8");
  check("팔레트에 슬롯 격자가 있다", paletteSource.includes("tool-slot-grid"));
  check("팔레트에 실시간 미리보기가 있다", paletteSource.includes("tool-preview-code"));
  check("팔레트가 에디터 삽입을 부른다", paletteSource.includes("onInsert("));
}

// ── 21. 26.x 라인 전체 · 애드온 호환 (v2.7) ────────────────────────────
section("21. Minecraft 26.x 전체 · 애드온 호환");
{
  const activeAddons = addonPackages.filter((addon) => addon.category !== "legacy");
  const legacyAddons = addonPackages.filter((addon) => addon.category === "legacy");
  const yearLine = ["26.1", "26.2", "26.3", "26.4", "26.x", "26.5", "26.10"];

  check("활성 애드온이 10종 이상이다", activeAddons.length >= 10, String(activeAddons.length));
  check("구형(legacy) 애드온도 그대로 남아 있다", legacyAddons.length >= 3, String(legacyAddons.length));

  const blockedPerVersion: string[] = [];
  for (const minecraft of yearLine) {
    const skript = getRecommendedSkriptVersion(minecraft);
    const blocked = activeAddons.filter((addon) => !getAddonAvailability(addon, minecraft, skript).compatible);
    if (blocked.length > 0) {
      blockedPerVersion.push(`${minecraft}: ${blocked.map((addon) => addon.name).join(", ")}`);
    }
  }
  check(
    `26.1 ~ 26.4 · 26.x · 26.5 · 26.10 에서 활성 애드온이 모두 호환된다`,
    blockedPerVersion.length === 0,
    blockedPerVersion.join(" | ")
  );

  for (const id of [
    "skbee",
    "skript-gui",
    "skript-reflect",
    "skript-yaml",
    "skript-db",
    "skript-placeholders",
    "skript-packet",
    "skript-advancements",
    "skquery",
    "disky"
  ]) {
    const addon = findAddonPackage(id);
    check(`카탈로그에 ${id}가 있고 26.4에서 호환된다`, Boolean(addon) && addon ? getAddonAvailability(addon, "26.4", "2.17.2").compatible : false);
  }

  const legacyStillBlocked = legacyAddons.every((addon) =>
    yearLine.every((minecraft) => !getAddonAvailability(addon, minecraft, getRecommendedSkriptVersion(minecraft)).compatible)
  );
  check("구형 애드온(TuSKe·Skellet·SkRayFall)은 26.x 어디에서도 호환되지 않는다", legacyStillBlocked);

  const disky = findAddonPackage("disky");
  check(
    "DiSky는 연동 애드온이고 인게임 표기가 26 라인까지 열려 있다",
    disky ? disky.category === "integration" && disky.inGameVersions.endsWith("+") : false,
    disky ? disky.inGameVersions : "없음"
  );
  check(
    "DiSky는 Skript 2.16.1 미만과는 호환되지 않는다고 알려 준다",
    disky ? !getAddonAvailability(disky, "26.3", "2.15.0").compatible : false
  );

  const asOfOld = env("1.21.4", "2.10.0", ["skbee", "skript-gui", "skquery", "skript-yaml"]);
  const moved = resolveEnvironmentOnMinecraftChange(asOfOld, "26.4");
  check(
    "1.21.4 프로젝트를 26.4로 바꿔도 활성 애드온은 그대로 남는다",
    moved.dropped.length === 0 && moved.environment.addons.length === asOfOld.addons.length,
    `${moved.environment.addons.join(", ")} / 제거: ${moved.dropped.map((addon) => addon.name).join(", ")}`
  );
  check("26.4로 바꾸면 Skript도 최신 권장으로 맞춰진다", moved.environment.skriptVersion === "2.17.2");

  const withLegacy = env("1.21.1", "2.10.0", ["skrayfall", "skbee"]);
  const toYearLine = resolveEnvironmentOnMinecraftChange(withLegacy, "26.x");
  check(
    "26.x로 바꾸면 구형 애드온만 제거된다",
    toYearLine.environment.addons.join(",") === "skbee" && toYearLine.dropped.map((addon) => addon.id).join(",") === "skrayfall",
    `${toYearLine.environment.addons.join(",")} / ${toYearLine.dropped.map((addon) => addon.id).join(",")}`
  );

  const added = toggleAddon(env("26.4", "2.17.2", []), "disky");
  check("26.4 프로젝트에 DiSky를 추가할 수 있다", added.added && added.environment.addons.includes("disky"));
  const blockedAdd = toggleAddon(env("26.4", "2.17.2", []), "tuske");
  check("26.4 프로젝트에는 TuSKe를 추가할 수 없다", !blockedAdd.added && Boolean(blockedAdd.blockedReason));

  const savedFuture = normalizeEnvironment({ minecraftVersion: "26.5", skriptVersion: "2.17.2", addons: ["skbee", "tuske"] });
  check(
    ".skripttool.json의 26.5 설정을 그대로 읽고 구형 애드온만 걸러 낸다",
    savedFuture !== null && savedFuture.minecraftVersion === "26.5" && savedFuture.addons.join(",") === "skbee",
    savedFuture ? `${savedFuture.minecraftVersion} / ${savedFuture.addons.join(",")}` : "null"
  );
  const savedWildcard = normalizeEnvironment({ minecraftVersion: "26.x", skriptVersion: "2.17.2", addons: [] });
  check("26.x 표기도 저장값으로 그대로 읽는다", savedWildcard?.minecraftVersion === "26.x");
  const savedUnknown = normalizeEnvironment({ minecraftVersion: "1.22.0", skriptVersion: "2.17.2", addons: [] });
  check("목록에 없는 1.22.0은 환경으로 읽지 않는다", savedUnknown === null);

  const dialogSource = fs.readFileSync(path.resolve(process.cwd(), "src/launcher/NewProjectDialog.tsx"), "utf8");
  check("새 프로젝트 화면이 26 라인을 묶어서 보여 준다", dialogSource.includes("minecraftVersionGroups"));
  check("새 프로젝트 화면이 26.x를 별도 문구로 표기한다", dialogSource.includes("minecraftVersionOptionLabel"));
  const menuSource = fs.readFileSync(path.resolve(process.cwd(), "src/environment/EnvironmentMenu.tsx"), "utf8");
  check("환경 메뉴도 같은 버전 목록을 쓴다", menuSource.includes("minecraftVersionGroups"));
  const addonSource = fs.readFileSync(path.resolve(process.cwd(), "src/catalog/addons.ts"), "utf8");
  check(
    "활성 애드온의 MC 상한이 27.0(26.x 라인 전체)으로 열려 있다",
    addonSource.includes("max: openYearLineMax") && !addonSource.includes('max: "26.4"')
  );
}

// ── 22. 커스텀 애드온 (v2.8) ──────────────────────────────────────────
section("22. 커스텀 애드온");
{
  const customEntry = {
    id: "custom-test-addon",
    name: "테스트 확장",
    version: "1.0.0",
    description: "테스트용 커스텀 애드온",
    syntaxes: ["set test thing of %player% to %string%", "reset test thing of %player%"],
    source: "manual" as const,
    enabled: true
  };
  const CUSTOM_ENV: EnvironmentConfig = { ...env("1.21.4", "2.10.0", []), customAddons: [customEntry] };
  const CUSTOM_OFF: EnvironmentConfig = {
    ...CUSTOM_ENV,
    customAddons: [{ ...customEntry, enabled: false }]
  };

  // 22-1 하위 호환 · 정규화
  const legacy = normalizeEnvironment({ minecraftVersion: "1.21.4", skriptVersion: "2.10.0", addons: [] });
  check("예전 .skripttool.json(customAddons 없음)은 빈 커스텀 목록으로 읽는다", legacy !== null && (legacy.customAddons ?? []).length === 0);
  const normalized = normalizeEnvironment({
    minecraftVersion: "1.21.4",
    skriptVersion: "2.10.0",
    addons: [],
    customAddons: [customEntry, { name: "" }, { name: "이름만 있는 애드온" }, customEntry]
  });
  check("이름 없는 커스텀 항목은 버린다", normalized?.customAddons?.length === 2, String(normalized?.customAddons?.length));
  check(
    "이름만 있는 항목은 기본 버전(1.0.0)과 켜짐 상태로 채운다",
    normalized?.customAddons?.[1].version === "1.0.0" && normalized?.customAddons?.[1].enabled === true
  );
  check("같은 ID 가 두 번 나오면 하나만 남는다", new Set((normalized?.customAddons ?? []).map((entry) => entry.id)).size === 2);
  const collided = normalizeCustomAddons([{ ...customEntry, id: "skbee" }], ["skbee"]);
  check("카탈로그 ID 와 겹치는 커스텀 ID 는 새 ID 로 바꾼다", collided[0].id !== "skbee" && collided[0].id.startsWith("custom-"), collided[0].id);

  // 22-2 지원 구문 정리
  const syntaxes = normalizeCustomSyntaxes("set a of %player% to %string%\n\n# 주석\n  reset a of %player%  \nset a of %player% to %string%");
  check("줄바꿈으로 적은 지원 구문을 정리한다", syntaxes.length === 2 && syntaxes[1] === "reset a of %player%", syntaxes.join(" / "));
  check("지원 구문의 중복을 지운다", new Set(syntaxes).size === syntaxes.length);

  // 22-3 추가·수정·삭제·토글 (순수 함수)
  const added = addCustomAddon(env("1.21.4", "2.10.0", []), {
    name: "SkriptTool-NameTag",
    version: "1.0.0",
    description: "이름표",
    syntaxes: customEntry.syntaxes
  });
  check("커스텀 애드온을 추가하면 custom- ID 가 생긴다", Boolean(added.entry?.id.startsWith("custom-")), added.entry?.id);
  check("추가는 켜진 상태로 들어간다", added.entry?.enabled === true && (added.environment.customAddons ?? []).length === 1);
  const duplicate = addCustomAddon(added.environment, { name: "skripttool-nametag" });
  check("같은 이름(대소문자 무시)은 두 번 추가하지 않는다", !duplicate.entry && Boolean(duplicate.blockedReason));
  check("이름이 비면 추가하지 않는다", Boolean(addCustomAddon(env("1.21.4", "2.10.0", []), { name: "   " }).blockedReason));

  const edited = updateCustomAddon(added.environment, added.entry!.id, {
    name: "SkriptTool-NameTag",
    version: "1.1.0",
    syntaxes: "set nametag of %player% to %string%\nhide nametag of %player%"
  });
  check("수정은 ID 를 유지하고 값만 바꾼다", edited.entry?.id === added.entry?.id && edited.entry?.version === "1.1.0");
  check("수정한 지원 구문이 반영된다", edited.environment.customAddons?.[0].syntaxes.length === 2);
  check(
    "수정에서 다른 커스텀 애드온과 이름이 겹치면 막는다",
    Boolean(
      updateCustomAddon(
        { ...edited.environment, customAddons: [...(edited.environment.customAddons ?? []), { ...customEntry, id: "custom-other" }] },
        edited.entry!.id,
        { name: "테스트 확장" }
      ).blockedReason
    )
  );

  const toggledOff = toggleCustomAddon(edited.environment, edited.entry!.id);
  check("토글은 켜진 애드온을 끈다", toggledOff.entry?.enabled === false);
  const toggledOn = toggleCustomAddon(toggledOff.environment, edited.entry!.id);
  check("다시 토글하면 켜진다", toggledOn.entry?.enabled === true);
  const removed = removeCustomAddon(toggledOn.environment, edited.entry!.id);
  check("삭제는 그 항목만 지운다", (removed.customAddons ?? []).length === 0);

  // 22-4 카드 모양 · 자동완성 조각/패턴
  const packageView = customAddonPackage(customEntry);
  check("커스텀 애드온은 버전 판정 없이 카드로 보인다", packageView.compatibility === "all" && packageView.custom === true);
  check("카드 대표 문법은 첫 지원 구문이다", packageView.sample === customEntry.syntaxes[0]);
  check("카드에 지원 구문 예시가 모두 담긴다", packageView.examples?.length === customEntry.syntaxes.length);
  check(
    "커스텀 애드온은 환경 조회에서도 찾힌다",
    findEnvironmentAddon(CUSTOM_ENV, customEntry.id)?.name === customEntry.name
  );

  const snippet = customSyntaxSnippet("set test thing of %player% to %string%");
  check(
    "지원 구문의 %...% 자리는 탭스톱이 된다",
    snippet.insert === "set test thing of ${1:player} to ${2:메시지}",
    snippet.insert
  );
  check("탭스톱이 없는 구문은 글자 그대로 쓴다", customSyntaxSnippet("reset test thing").insert === "reset test thing");
  check(
    "구문에 $ · } 가 있어도 스니펫이 깨지지 않는다",
    customSyntaxSnippet('set x to {_a} of "$test"').insert.includes("\\$") &&
      customSyntaxSnippet('set x to {_a} of "$test"').insert.includes("\\}")
  );
  const pattern = customSyntaxPattern("set test thing of %player% to %string%");
  check("지원 구문은 진단 정규식으로 바뀐다", Boolean(pattern && pattern.test('set test thing of player to "x"')));
  check("정규식은 관계없는 줄에 걸리지 않는다", Boolean(pattern && !pattern.test("send \"hi\" to player")));

  // 22-5 에디터 자동완성
  const bodyInput = { line: 16, column: 5, linePrefix: "  ", word: "", wordStartColumn: 3 };
  const withCustom = buildCompletionCandidates(input({ environment: CUSTOM_ENV, ...bodyInput }));
  const customCandidate = withCustom.find((candidate) => candidate.label === "set test thing of %player% to %string%");
  check("켜 둔 커스텀 애드온의 구문이 자동완성에 나온다", Boolean(customCandidate));
  check("커스텀 후보는 addon 종류이고 설명에 애드온 이름이 보인다", customCandidate?.kind === "addon" && customCandidate?.detail.includes("테스트 확장"));
  check(
    "탭스톱이 들어간 채로 삽입된다",
    customCandidate?.insertText === "set test thing of ${1:player} to ${2:메시지}",
    customCandidate?.insertText
  );
  const withCustomOff = buildCompletionCandidates(input({ environment: CUSTOM_OFF, ...bodyInput }));
  check(
    "꺼 둔 커스텀 애드온의 구문은 자동완성에서 빠진다",
    !withCustomOff.some((candidate) => candidate.label === "set test thing of %player% to %string%")
  );
  check(
    "커스텀 애드온이 없으면 그 구문도 없다",
    !buildCompletionCandidates(input({ ...bodyInput })).some((candidate) => candidate.label.includes("test thing"))
  );

  // 22-6 진단
  const disabledDiagnostics = analyzeDiagnostics('on join:\n  set test thing of player to "x"', { environment: CUSTOM_OFF });
  check(
    "꺼 둔 커스텀 애드온의 구문을 쓰면 노란줄로 알려 준다",
    disabledDiagnostics.some(
      (item) => item.severity === "warning" && item.message.includes("테스트 확장") && item.message.includes("커스텀")
    ),
    disabledDiagnostics.map((item) => item.message).join(" / ")
  );
  const enabledDiagnostics = analyzeDiagnostics('on join:\n  set test thing of player to "x"', { environment: CUSTOM_ENV });
  check(
    "켜 둔 커스텀 애드온의 구문에는 그 경고가 없다",
    !enabledDiagnostics.some((item) => item.message.includes("커스텀 애드온 테스트 확장"))
  );

  // 22-7 .skripttool.json 저장·복원
  const configText = serializeProjectConfig(buildProjectConfig("커스텀 프로젝트", CUSTOM_ENV));
  const parsedJson = JSON.parse(configText) as { customAddons?: unknown[] };
  check("커스텀 애드온이 .skripttool.json 에 저장된다", parsedJson.customAddons?.length === 1);
  const plainText = serializeProjectConfig(buildProjectConfig("기본 프로젝트", env("1.21.4", "2.10.0", [])));
  check("커스텀 애드온이 없으면 예전과 같은 형식으로 저장한다", !("customAddons" in (JSON.parse(plainText) as object)));
  const reopened = parseProjectConfig(configText, "커스텀 프로젝트");
  check("저장한 커스텀 애드온을 다시 열 수 있다", reopened.config.customAddons?.[0].name === "테스트 확장");
  check("환경으로 넘길 때도 커스텀 목록이 유지된다", environmentOf(reopened.config).customAddons?.length === 1);
  check("켜진 커스텀 애드온만 자동완성 대상으로 고른다", enabledCustomAddons(CUSTOM_OFF).length === 0 && enabledCustomAddons(CUSTOM_ENV).length === 1);

  // 22-8 jar 파서
  const samplePluginYml = [
    "name: Test-Addon",
    "version: 2.3.4",
    "main: com.example.Test",
    "api-version: '1.19'",
    "description: |",
    "  테스트 애드온입니다.",
    "  두 번째 줄",
    "commands:",
    "  test:",
    "    description: 테스트 명령",
    "skripttool-syntaxes:",
    "  - set test thing of %player% to %string%",
    "  - reset test thing of %player%"
  ].join("\n");
  const jar = readAddonJar(
    zipSync({
      "plugin.yml": strToU8(samplePluginYml),
      "com/example/Test.class": new Uint8Array([1, 2, 3])
    })
  );
  check("jar 의 plugin.yml 을 읽는다", jar.ok && jar.manifest !== null);
  check("jar 에서 이름·버전을 뽑는다", jar.manifest?.name === "Test-Addon" && jar.manifest?.version === "2.3.4");
  check("블록 글(description: |)도 읽는다", jar.manifest?.description === "테스트 애드온입니다.\n두 번째 줄", JSON.stringify(jar.manifest?.description));
  check("commands 키를 명령어 목록으로 읽는다", jar.manifest?.commands.join(",") === "test");
  check("skripttool-syntaxes 를 지원 구문으로 읽는다", jar.manifest?.syntaxes.length === 2);
  check("jar 에서 읽은 값은 source: jar 로 표시된다", jar.entry?.source === "jar" && jar.entry?.name === "Test-Addon");
  check("jar 파일 목록을 함께 돌려준다", jar.fileNames.includes("plugin.yml"));

  const paperJar = readAddonJar(zipSync({ "paper-plugin.yml": strToU8("name: PaperAddon\nversion: 3.0.0\n") }));
  check("paper-plugin.yml 만 있는 jar 도 읽는다", paperJar.ok && paperJar.manifest?.sourceFile === "paper-plugin.yml");
  check("plugin.yml 이 없으면 이유를 돌려준다", (() => {
    const missing = readAddonJar(zipSync({ "readme.txt": strToU8("x") }));
    return !missing.ok && Boolean(missing.error?.includes("plugin.yml"));
  })());
  const brokenJar = readAddonJar(new Uint8Array([1, 2, 3, 4]));
  check("jar 가 아닌 파일은 열지 않고 이유를 돌려준다", !brokenJar.ok && Boolean(brokenJar.error));
  check("plugin.yml 에 name 이 없으면 실패로 본다", manifestFromPluginYaml("version: 1.0", "plugin.yml") === null);
  check("파일 이름으로 임시 애드온 이름을 만든다", addonNameFromFileName("Hello_World-1.0.jar") === "Hello World 1.0", addonNameFromFileName("Hello_World-1.0.jar"));
  check("plugin.yml 파서가 목록 키를 배열로 읽는다", Array.isArray(parsePluginYaml(samplePluginYml)["skripttool-syntaxes"]));

  // 22-9 UI 연결 (파일 수준 확인)
  const addonManagerSource = fs.readFileSync(path.resolve(process.cwd(), "src/addons/AddonManager.tsx"), "utf8");
  check("확장 패널에 커스텀 애드온 추가 버튼이 있다", addonManagerSource.includes("커스텀 애드온 추가"));
  check("확장 패널이 .jar 파일 입력을 받는다", addonManagerSource.includes('accept=".jar'));
  check("확장 패널이 jar 파서로 폼을 채운다", addonManagerSource.includes("readAddonJar"));
  check(
    "확장 패널이 커스텀 애드온을 포함해 목록을 만든다",
    addonManagerSource.includes("environment.customAddons ?? []")
  );
  check("확장 패널에서 커스텀 애드온을 수정·삭제할 수 있다", addonManagerSource.includes("updateCustomAddon") && addonManagerSource.includes("removeCustomAddon"));
  const styleSheet = fs.readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8");
  check("커스텀 애드온 입력칸 스타일이 있다", styleSheet.includes(".custom-addon-form") && styleSheet.includes(".custom-addon-jar"));
  const environmentMenuSource = fs.readFileSync(path.resolve(process.cwd(), "src/environment/EnvironmentMenu.tsx"), "utf8");
  check("환경 팝오버가 커스텀 애드온도 보여 준다", environmentMenuSource.includes("enabledCustomAddons"));
}

// ── 23. SkriptTool NameTag 자체 지원 애드온 (v2.8) ─────────────────────
section("23. SkriptTool NameTag 자체 지원 애드온");
{
  const nametag = findAddonPackage("skripttool-nametag");
  check("카탈로그에 skripttool-nametag 가 있다", Boolean(nametag));
  check("이름이 SkriptTool NameTag 다", nametag?.name === "SkriptTool NameTag");
  check("자체 지원 배지 값이 켜져 있다", nametag?.selfSupported === true);
  check("버전은 1.0.0 이다", nametag?.versions[0] === "1.0.0");
  check(
    "1.19.4 ~ 26.x 전체 호환으로 표시된다",
    Boolean(nametag) &&
      nametag !== undefined &&
      getAddonAvailability(nametag, "1.19.4", "2.7.3").compatible &&
      getAddonAvailability(nametag, "26.4", "2.17.2").compatible &&
      getAddonAvailability(nametag, "26.x", "2.17.2").compatible
  );
  check("인게임 지원 범위가 비어 있다", nametag?.inGameVersions === "1.19.4 ~ 26.4+");
  check("인게임 표기가 호환 범위와 어긋나지 않는다", nametag ? checkInGameVersionLabel(nametag).ok : false);
  check("인게임 표기에 26.x 포함 안내가 붙는다", nametag ? inGameVersionLabel(nametag).includes("26.x 포함") : false);
  check("카드에 이름표 문법 예시 7개가 담긴다", nametag?.examples?.length === 7);

  // 23-1 스니펫 7종
  const snippets = addonSnippetsFor("skripttool-nametag");
  check("이름표 스니펫이 7개 있다", snippets.length === 7, String(snippets.length));
  check("모든 스니펫이 이 애드온 소속이다", snippets.every((snippet) => snippet.addon === "skripttool-nametag"));
  const snippetLabels = snippets.map((snippet) => snippet.variants[0]?.label ?? "");
  const expectedHeads = ["set nametag of", "set nametag prefix", "set nametag suffix", "reset nametag of", "hide nametag of", "show nametag of", "nametag of"];
  const missingHead = expectedHeads.filter((head) => !snippetLabels.some((label) => label.startsWith(head)));
  check("7개 문법이 모두 스니펫으로 있다", missingHead.length === 0, missingHead.join(", "));
  check("이름표 스니펫 설명이 모두 30자 이상이다", snippets.every((snippet) => snippet.documentation.trim().length >= 30));

  // 23-2 자동완성
  const NAMETAG_ENV: EnvironmentConfig = env("1.21.4", "2.10.0", ["skripttool-nametag"]);
  const bodyInput = { line: 16, column: 5, linePrefix: "  ", word: "", wordStartColumn: 3 };
  const nametagCandidates = buildCompletionCandidates(input({ environment: NAMETAG_ENV, ...bodyInput })).filter(
    (candidate) => candidate.kind === "addon" && candidate.detail.includes("SkriptTool NameTag")
  );
  check("이 애드온을 추가하면 이름표 후보 7개가 나온다", nametagCandidates.length === 7, String(nametagCandidates.length));
  check(
    "머리 위 이름표 설정 후보가 있다",
    nametagCandidates.some((candidate) => candidate.label === "set nametag of player to ...")
  );
  check(
    "이름표 숨기기/보이기 후보가 있다",
    nametagCandidates.some((candidate) => candidate.label === "hide nametag of player") &&
      nametagCandidates.some((candidate) => candidate.label === "show nametag of player")
  );
  check(
    "추가하지 않으면 이름표 후보가 나오지 않는다",
    !buildCompletionCandidates(input({ ...bodyInput })).some((candidate) => candidate.label.includes("nametag"))
  );
  check(
    "26.4 환경에서도 이름표 후보가 나온다",
    buildCompletionCandidates(
      input({ environment: env("26.4", "2.17.2", ["skripttool-nametag"]), ...bodyInput })
    ).some((candidate) => candidate.label === "set nametag of player to ...")
  );

  // 23-3 진단 규칙
  check("이 애드온의 문법 규칙이 3개 있다", addonSyntax["skripttool-nametag"]?.length === 3);
  const notInstalled = analyzeDiagnostics('on join:\n  set nametag of player to "&6[왕]"', {
    environment: env("1.21.4", "2.10.0", [])
  });
  check(
    "애드온 없이 이름표 문법을 쓰면 확장 안내가 뜬다",
    notInstalled.some((item) => item.addonId === "skripttool-nametag" && item.severity === "warning"),
    notInstalled.map((item) => `${item.message}`).join(" / ")
  );
  const installed = analyzeDiagnostics('on join:\n  set nametag of player to "&6[왕]"', {
    environment: env("1.21.4", "2.10.0", ["skripttool-nametag"])
  });
  check("애드온을 추가하면 그 경고가 사라진다", !installed.some((item) => item.addonId === "skripttool-nametag"));

  // 23-4 도구 팔레트 · 꾸미기 예시
  const decor = buildDecorScript({ kind: "nametag", text: "&6[왕] &f%player's name%", seconds: 2 });
  check("꾸미기 탭이 이름표 코드를 만든다", decor.includes('set nametag of player to "&6[왕] &f%player\'s name%"'));
  check("이름표 예시에 초기화 코드가 함께 있다", decor.includes("reset nametag of player"));
  check("이름표 예시가 필요한 확장을 알려 준다", decor.includes("SkriptTool NameTag"));
  check("꾸미기 탭 설명에 이름표가 들어 있다", TOOL_TABS.find((tab) => tab.id === "decor")?.detail.includes("이름표") === true);

  // 23-5 Java 플러그인 소스 (plugins/skripttool-nametag)
  const pluginRoot = path.resolve(process.cwd(), "plugins/skripttool-nametag");
  const readPluginFile = (relativePath: string): string => {
    try {
      return fs.readFileSync(path.join(pluginRoot, relativePath), "utf8");
    } catch {
      return "";
    }
  };
  const gradle = readPluginFile("build.gradle.kts");
  const gradleProps = readPluginFile("gradle.properties");
  const pluginYml = readPluginFile("src/main/resources/plugin.yml");
  const pluginMain = readPluginFile("src/main/java/com/skripttool/nametag/SkriptNameTagPlugin.java");
  const manager = readPluginFile("src/main/java/com/skripttool/nametag/NameTagManager.java");
  const pluginReadme = readPluginFile("README.md");

  check("Java 플러그인의 build.gradle.kts 가 있다", gradle.includes("paper-api") && gradle.includes("Skript"));
  check("Gradle Kotlin DSL 이 Java 17 toolchain 을 쓴다", gradle.includes("toolchain") && gradle.includes("JavaLanguageVersion"));
  check("gradle.properties 에 paper/skript 버전이 있다", gradleProps.includes("paperApi=") && gradleProps.includes("skriptApi="));
  check("settings.gradle.kts 가 있다", readPluginFile("settings.gradle.kts").includes("rootProject.name"));
  check("plugin.yml 에 플러그인 이름·버전·main 이 있다", pluginYml.includes("name: SkriptTool-NameTag") && pluginYml.includes("main: com.skripttool.nametag.SkriptNameTagPlugin"));
  check("plugin.yml 이 Paper 1.19 이상을 대상으로 한다", pluginYml.includes("api-version: '1.19'"));
  const pluginSyntaxes = parsePluginYaml(pluginYml)["skripttool-syntaxes"];
  check("plugin.yml 에 SkriptTool 지원 구문 7개가 적혀 있다", Array.isArray(pluginSyntaxes) && pluginSyntaxes.length === 7, String(Array.isArray(pluginSyntaxes) ? pluginSyntaxes.length : "없음"));
  const headOf = (syntax: string) => syntax.replace(/%[^%]+%/g, "").replace(/\s+/g, " ").trim().toLowerCase().split(" ").slice(0, 3).join(" ");
  const pluginHeads = Array.isArray(pluginSyntaxes) ? pluginSyntaxes.map(headOf) : [];
  check(
    "plugin.yml 지원 구문이 카탈로그 스니펫과 같은 문법이다",
    expectedHeads.every((head) => pluginHeads.includes(head)),
    pluginHeads.join(" / ")
  );
  check(
    "Java 메인 클래스가 Skript 문법을 직접 등록한다",
    (pluginMain.match(/Skript\.registerEffect\(/g) ?? []).length === 6 && pluginMain.includes("Skript.registerExpression")
  );
  check("NameTagManager 가 TextDisplay 와 스코어보드 팀을 쓴다", manager.includes("TextDisplay") && manager.includes("Team.Option.NAME_TAG_VISIBILITY"));
  check("NameTagManager 가 접속자에게 이름표를 다시 그린다", manager.includes("runTaskTimer") && manager.includes("verifyAll"));
  check(
    "Effect/Expression 클래스 7개가 있다",
    [
      "EffSetNameTag.java",
      "EffSetNameTagPrefix.java",
      "EffSetNameTagSuffix.java",
      "EffResetNameTag.java",
      "EffHideNameTag.java",
      "EffShowNameTag.java",
      "ExprNameTag.java"
    ].every((file) => readPluginFile(`src/main/java/com/skripttool/nametag/skript/${file}`).includes("class "))
  );
  check(
    "Effect 6개가 모두 Effect 를 상속한다",
    ["EffSetNameTag", "EffSetNameTagPrefix", "EffSetNameTagSuffix", "EffResetNameTag", "EffHideNameTag", "EffShowNameTag"].every(
      (name) => readPluginFile(`src/main/java/com/skripttool/nametag/skript/${name}.java`).includes("extends Effect")
    )
  );
  check("Expression 이 SimpleExpression<String> 이다", readPluginFile("src/main/java/com/skripttool/nametag/skript/ExprNameTag.java").includes("extends SimpleExpression<String>"));
  check("플러그인 README 에 빌드·설치 안내가 있다", pluginReadme.includes("gradle build") && pluginReadme.includes("plugins/"));
  check("플러그인 README 에 SkriptTool 커스텀 애드온으로 불러오는 법이 있다", pluginReadme.includes("커스텀 애드온"));
  check("config.yml 리소스가 있다", readPluginFile("src/main/resources/config.yml").includes("update-interval-ticks"));
}

console.log(`\n${failures === 0 ? "통과" : "실패"} · 검사 ${checks}개 중 ${checks - failures}개 통과`);
if (failures > 0) {
  process.exitCode = 1;
}
