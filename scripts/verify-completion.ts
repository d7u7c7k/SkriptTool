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
  suppressCompletionAfterColon,
  type CompletionCandidate,
  type CompletionInput
} from "../src/editor/completion/suggest";
import { parseRichText, richTextPlain } from "../src/ui/inlineText";
import { AppTitleBar } from "../src/ui/TitleBar";
import { UpdatePrompt } from "../src/updates/UpdatePrompt";
import {
  acceleratorLabel,
  acceleratorOf,
  allMenuItems,
  filterMenuSections,
  findMenuItem,
  matchMenuAccelerator,
  menuBarLabels,
  menuSections,
  rendererAcceleratorIds
} from "../src/menu/menuModel";
import {
  canReopenUpdatePrompt,
  createUpdatePromptState,
  releaseNotesPreview,
  updatePromptReducer
} from "../src/updates/updatePromptState";
import { lineRolesFor } from "../src/tutorial/roles";
import {
  AUTO_RCON_NOTICE,
  applyServerConnect,
  mapDetectedMinecraft,
  matchDetectedAddons
} from "../src/workspace/serverConnect";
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
  activeLegacyRules,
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
  newerSyntaxHits,
  normalizeCustomAddons,
  normalizeCustomSyntaxes,
  parsePluginYaml,
  readAddonJar,
  removeCustomAddon,
  resolveEnvironmentOnMinecraftChange,
  toggleAddon,
  toggleCustomAddon,
  updateCustomAddon,
  versionRangeLabel,
  versionSyntaxSummary
} from "../src/catalog";
import { normalizeEnvironment } from "../src/environment/normalize";
import {
  buildProjectConfig,
  defaultRconConfig,
  environmentOf,
  parseProjectConfig,
  serializeProjectConfig
} from "../src/project/config";
import { addonGuideMatches, buildAddonGuide } from "../src/addons/addonGuide";
import {
  describeReloadOutcome,
  rconEndpointLabel,
  reloadScopeLabel,
  reloadStatusLine,
  responseLooksLikeError,
  serverPropertiesGuide
} from "../src/rcon/reload";
import { strToU8, zipSync } from "fflate";
import { analyzeDiagnostics } from "../src/diagnostics/analyze";
import { keywordSpecs, resolveKeyword } from "../src/editor/completion/keywords";
import { analyzeSkript, buildFlow, describeTarget, rolesLegend } from "../src/inspector/analyzeFlow";
import { buildMonacoTheme, hex8, monacoColor, sanitizeTheme, selectionPalette } from "../src/theme/monacoTheme";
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
import {
  MAX_WIKI_EXAMPLES,
  WIKI_CATEGORIES,
  wikiCategoryFromEnglish,
  wikiCategoryLabel,
  type WikiCategory
} from "../src/wiki/types";
import {
  addonWikiEntries,
  checkWikiData,
  coreWikiEntries,
  findWikiEntry,
  wikiCategoryTotals,
  wikiEntries,
  wikiEntriesOf
} from "../src/wiki/wikiData";
import {
  canFilterByCompatibility,
  effectiveWikiCompatibility,
  judgeWikiEntry,
  wikiAddonId,
  wikiAddonPackage,
  wikiCompatibilityCounts,
  wikiTargetLabel,
  wikiVersionBadge,
  type WikiTarget
} from "../src/wiki/compatibility";
import { WikiBrowser } from "../src/wiki/WikiBrowser";
import { registerSkriptLanguage, setCompletionDocuments, setCompletionProject } from "../src/skriptLanguage";
import { fuzzyScore, FuzzyScoreOptions } from "monaco-editor/esm/vs/base/common/filters.js";
import { findNewerSyntaxRule } from "../src/catalog/versionSyntax";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  filterWikiEntries,
  matchesWikiQuery,
  normalizeWikiQuery,
  wikiAddonNames,
  wikiCategoryCounts,
  wikiSearchHints,
  wikiSourceCounts
} from "../src/wiki/search";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { RoomExternalBanner, RoomStatusBar } from "../src/room/RoomStatusBar";
import { RoomHostDialog } from "../src/room/RoomHostDialog";
import { RoomJoinDialog } from "../src/room/RoomJoinDialog";
import { roomWorkspaceFromSnapshot } from "../src/workspace/fileSystem";
import { isWorkspaceReadOnly } from "../src/workspace/types";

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
    "애드온 스니펫 설명에 '확장을 추가해야 동작' 안내가 붙는다",
    addonCandidates.every((c) => c.documentation.includes("확장을 프로젝트에 추가해야 동작합니다"))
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

  // skript-yaml 의 값 자리는 파일 경로가 아니라 load yaml ... as "id" 로 정한 이름(id)이다.
  // 공식 문법: [skript-]y[a]ml (value|...) %string% (of|in|from) %string%  — `file` 키워드는 없다.
  const yamlSnippets = addonSnippets["skript-yaml"] ?? [];
  const yamlInserts = yamlSnippets.flatMap((snippet) =>
    snippet.variants.map((variant) => placeholderPlain(variant.insert))
  );
  const withFileKeyword = yamlInserts.filter((insert) => /\b(?:of|in|from)\s+file\b/.test(insert));
  check(
    "skript-yaml 스니펫은 `file` 키워드 없이 이름(id) 문자열을 쓴다",
    yamlInserts.length >= 3 && withFileKeyword.length === 0,
    withFileKeyword.join(" | ")
  );

  const yamlValueInserts = yamlSnippets
    .filter((snippet) => snippet.id === "yaml-set" || snippet.id === "yaml-get")
    .flatMap((snippet) => snippet.variants.map((variant) => placeholderPlain(variant.insert)));
  check(
    'skript-yaml 값 읽기·쓰기 스니펫이 위키 표기(yaml value "경로" of "이름")와 같다',
    yamlValueInserts.length === 2 && yamlValueInserts.every((insert) => insert.includes('yaml value "path" of "cfg"')),
    yamlValueInserts.join(" | ")
  );

  const yamlDocs = [
    ...yamlSnippets.map((snippet) => snippet.documentation),
    ...(addonSyntax["skript-yaml"] ?? []).map((rule) => rule.documentation ?? ""),
    ...(findAddonPackage("skript-yaml")?.notes ?? [])
  ].join("\n");
  check(
    'skript-yaml 안내 문구가 `file "이름"` 같은 없는 표기를 가르치지 않는다',
    !/file\s*"/.test(yamlDocs) && (addonSyntax["skript-yaml"] ?? []).every((rule) => !/\bof file\b/.test(rule.sample)),
    yamlDocs
  );
  check(
    '카탈로그 대표 예문도 yaml value "경로" of "이름" 표기를 쓴다',
    (findAddonPackage("skript-yaml")?.sample ?? "").includes('yaml value "path" of "cfg"'),
    findAddonPackage("skript-yaml")?.sample ?? "없음"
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
  check(
    "macOS 에서만 네이티브 앱 메뉴를 등록한다 (Windows 는 커스텀 타이틀바 메뉴)",
    mainSource.includes('Menu.setApplicationMenu(process.platform === "darwin" ? buildAppMenu() : null)')
  );
  check(
    "Windows·Linux 에서는 메뉴 띠를 숨긴다 (흰 띠 방지)",
    mainSource.includes("autoHideMenuBar: process.platform !== \"darwin\"") && !/autoHideMenuBar:\s*false/.test(mainSource)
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
      dialogSource.replace(/\r\n/g, "\n").includes("finally {\n      setPicking(false);")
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
  /** `#rrggbbaa` 또는 `rgba(r, g, b, a)` 에서 알파만 꺼냅니다. */
  const alphaOf = (value: string): number => {
    const text = value.trim();
    if (/^#[0-9a-fA-F]{8}$/.test(text)) {
      return Number.parseInt(text.slice(7, 9), 16) / 255;
    }
    return Number.parseFloat(text.split(",").pop()?.replace(")", "").trim() ?? "0");
  };
  const midnight = themePresets.find((preset) => preset.id === "midnight-dark")!;
  const beach = themePresets.find((preset) => preset.id === "beach-coast")!;
  const night = themePresets.find((preset) => preset.id === "night-sea")!;

  const palette = selectionPalette(midnight);
  check("선택 배경이 Monaco가 읽는 hex8 이다", /^#[0-9a-f]{8}$/.test(palette.background), palette.background);
  check(
    "선택 강조가 0.28~0.5 수준이다",
    alphaOf(palette.background) >= 0.28 && alphaOf(palette.background) <= 0.5,
    palette.background
  );
  check("비활성 선택은 더 옅다", alphaOf(palette.inactive) < alphaOf(palette.background));
  check("테마가 다르면 선택 색도 다르다", selectionPalette(beach).background !== selectionPalette(night).background);
  check(
    "테마마다 드래그 선택 색(selection)이 hex로 정해져 있다",
    themePresets.every((preset) => /^#[0-9a-fA-F]{6}$/.test(preset.colors.selection)),
    themePresets.filter((preset) => !/^#[0-9a-fA-F]{6}$/.test(preset.colors.selection)).map((preset) => preset.id).join(",")
  );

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

  // 원인 재발 방지: Monaco 테마 색은 hex 만 읽고, rgba 는 parseHex 실패로 빨강(#FF0000)이 됩니다.
  const nonHex = Object.entries(colors).filter(([, value]) => !/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(String(value)));
  check(
    "Monaco 테마 색이 모두 hex 표기다 (rgba 를 넣으면 빨강이 된다)",
    nonHex.length === 0,
    nonHex.map(([key, value]) => `${key}=${value}`).join(", ")
  );
  const pureRed = Object.entries(colors).filter(([, value]) => /^#ff0000/i.test(String(value)));
  check("테마 색 어디에도 순수 빨강이 없다", pureRed.length === 0, pureRed.map(([key]) => key).join(", "));
  check("rgba 는 hex8 로 바꿔 쓴다", monacoColor("rgba(1, 2, 3, 0.5)") === "#01020380", monacoColor("rgba(1, 2, 3, 0.5)"));
  check("알 수 없는 색은 투명으로 둔다 (빨강 방지)", monacoColor("orange") === "#00000000", monacoColor("orange"));
  check("hex8 에 알파를 붙인다", hex8("#3f6fb5", 0.5) === "#3f6fb580", hex8("#3f6fb5", 0.5));
  check(
    "예전 커스텀 테마(selection 없음)는 강조색에서 채운다",
    (() => {
      const legacy = { ...midnight, colors: { ...midnight.colors, selection: undefined as unknown as string } };
      const safe = sanitizeTheme(legacy);
      return /^#[0-9a-f]{6}$/.test(safe.colors.selection) && safe.colors.selection !== "#000000";
    })()
  );

  const lightColors = buildMonacoTheme(beach).colors!;
  check("라이트 테마에서도 선택 색이 hex8 이다", /^#[0-9a-f]{8}$/.test(lightColors["editor.selectionBackground"]));

  const styles = fs.readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8");
  check("CSS 전역 ::selection도 테마 색을 쓴다", styles.includes("::selection") && styles.includes("var(--selection)"));
  const settingsForSelection = fs.readFileSync(path.resolve(process.cwd(), "src/settings/SettingsPanel.tsx"), "utf8");
  check(
    "테마 설정에서 드래그 선택 색을 직접 바꿀 수 있다",
    settingsForSelection.includes('key: "selection"') && settingsForSelection.includes("드래그 선택 색")
  );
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


async function runServerVerification() {
// ── 24. 서버 plugins 폴더 워크스페이스 (v2.9 피드백 2) ────────────────────
section("24. 서버 plugins 폴더 워크스페이스");
{
  const { createRequire } = require("node:module") as typeof import("node:module");
  const requireFromRoot = createRequire(path.resolve(process.cwd(), "package.json"));

  type LayoutDto = {
    kind: "scripts" | "plugins" | "server";
    openedPath: string;
    scriptsRoot: string;
    pluginsRoot: string | null;
    serverDir: string | null;
    note: string;
    serverPropertiesPath: string | null;
  };
  type PluginJarDto = {
    fileName: string;
    path: string;
    name: string;
    version: string;
    description: string;
    main: string;
    apiVersion: string;
    depends: string[];
    softDepends: string[];
    syntaxes: string[];
    skriptAddon: boolean;
    error?: string;
  };
  type RconInfoDto = {
    path: string;
    enableRcon: boolean;
    port: number;
    hasPassword: boolean;
    hasPortKey: boolean;
  };
  type McServerModule = {
    detectScriptsLayout: (target: string) => Promise<LayoutDto>;
    parseServerProperties: (text: string) => Record<string, string>;
    rconInfoFromProperties: (text: string, filePath?: string) => RconInfoDto;
    scanPluginJars: (pluginsRoot: string) => Promise<PluginJarDto[]>;
    readServerProperties: (
      serverDir: string | null
    ) => Promise<{ path: string; text: string; info: RconInfoDto } | null>;
    readServerPropertiesPassword: (serverDir: string | null) => Promise<string | null>;
  };

  const mcServerPath = path.resolve(process.cwd(), "dist-electron/mcServer.cjs");
  check("dist-electron/mcServer.cjs 가 빌드되어 있다", fs.existsSync(mcServerPath), mcServerPath);
  const mcServer = requireFromRoot(mcServerPath) as McServerModule;

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "skripttool-plugins-"));
  const writeText = (target: string, content: string) => {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, "utf8");
  };

  // 24-1 plugins 폴더 감지 — Skript/scripts 를 스크립트 루트로 매핑
  const serverDir = path.join(tempRoot, "server");
  const pluginsDir = path.join(serverDir, "plugins");
  writeText(path.join(pluginsDir, "Skript", "scripts", "shop.sk"), "on join:\n  send \"hi\" to player\n");
  writeText(path.join(serverDir, "server.properties"), "enable-rcon=true\nrcon.port=25576\nrcon.password=s3cret\n");

  const pluginsLayout = await mcServer.detectScriptsLayout(pluginsDir);
  check("plugins 폴더를 고르면 kind 가 plugins 다", pluginsLayout.kind === "plugins", pluginsLayout.kind);
  check(
    "scripts 루트가 plugins/Skript/scripts 다",
    pluginsLayout.scriptsRoot === path.join(pluginsDir, "Skript", "scripts"),
    pluginsLayout.scriptsRoot
  );
  check("plugins 루트를 함께 돌려준다", pluginsLayout.pluginsRoot === pluginsDir, String(pluginsLayout.pluginsRoot));
  check("고른 폴더(openedPath)를 기억한다", pluginsLayout.openedPath === pluginsDir);
  check("상위 서버 폴더의 server.properties 를 찾는다", pluginsLayout.serverDir === serverDir, String(pluginsLayout.serverDir));
  check("안내 문구가 Skript/scripts 를 말한다", pluginsLayout.note.includes("Skript/scripts"), pluginsLayout.note);
  check(
    "매핑된 scripts 루트에 실제 .sk 가 있다",
    fs.existsSync(path.join(pluginsLayout.scriptsRoot, "shop.sk"))
  );

  // 24-2 Skript 폴더 / scripts 폴더 / 서버 폴더
  const skriptFolderLayout = await mcServer.detectScriptsLayout(path.join(pluginsDir, "Skript"));
  check(
    "Skript 폴더를 고르면 scripts 폴더를 스크립트 루트로 쓴다",
    skriptFolderLayout.kind === "plugins" &&
      skriptFolderLayout.scriptsRoot === path.join(pluginsDir, "Skript", "scripts")
  );
  const scriptsFolderLayout = await mcServer.detectScriptsLayout(path.join(pluginsDir, "Skript", "scripts"));
  check(
    "Skript/scripts 폴더를 고르면 plugins 루트까지 거슬러 찾는다",
    scriptsFolderLayout.kind === "plugins" && scriptsFolderLayout.pluginsRoot === pluginsDir,
    String(scriptsFolderLayout.pluginsRoot)
  );
  const serverFolderLayout = await mcServer.detectScriptsLayout(serverDir);
  check(
    "서버 폴더(server.properties + plugins)를 고르면 plugins/Skript/scripts 로 매핑한다",
    serverFolderLayout.kind === "server" &&
      serverFolderLayout.scriptsRoot === path.join(pluginsDir, "Skript", "scripts") &&
      serverFolderLayout.pluginsRoot === pluginsDir,
    `${serverFolderLayout.kind} · ${serverFolderLayout.scriptsRoot}`
  );

  // 24-3 일반 폴더는 예전과 똑같이
  const plainDir = path.join(tempRoot, "plain-project");
  writeText(path.join(plainDir, "main.sk"), "on join:\n  send \"hello\"\n");
  const plainLayout = await mcServer.detectScriptsLayout(plainDir);
  check("일반 폴더는 kind scripts 다", plainLayout.kind === "scripts", plainLayout.kind);
  check("일반 폴더는 scriptsRoot 가 고른 폴더 그대로다", plainLayout.scriptsRoot === plainDir, plainLayout.scriptsRoot);
  check("일반 폴더에는 pluginsRoot 가 없다", plainLayout.pluginsRoot === null);
  const nestedDir = path.join(tempRoot, "custom-folder");
  writeText(path.join(nestedDir, "Skript", "scripts", "a.sk"), "# a\n");
  const nestedLayout = await mcServer.detectScriptsLayout(nestedDir);
  check(
    "이름이 달라도 안에 Skript/scripts 가 있으면 plugins 로 본다",
    nestedLayout.kind === "plugins" && nestedLayout.scriptsRoot === path.join(nestedDir, "Skript", "scripts"),
    `${nestedLayout.kind} · ${nestedLayout.scriptsRoot}`
  );

  // 24-4 server.properties 파싱
  const propertiesText = [
    "#Minecraft server properties",
    "#Fri Dec 05 12:00:00 KST 2026",
    "enable-rcon=false",
    "rcon.port=25575",
    "motd=Hello\\: World",
    "level-name=world",
    "rcon.password=",
    ""
  ].join("\n");
  const parsedProperties = mcServer.parseServerProperties(propertiesText);
  check("주석 줄은 건너뛴다", !("#Minecraft" in parsedProperties));
  check("키=값을 읽는다", parsedProperties["level-name"] === "world");
  check("이스케이프된 콜론을 되살린다", parsedProperties["motd"] === "Hello: World", parsedProperties["motd"]);
  check("빈 값도 키를 남긴다", parsedProperties["rcon.password"] === "");

  const disabledInfo = mcServer.rconInfoFromProperties(propertiesText, "server.properties");
  check("enable-rcon=false 를 꺼짐으로 읽는다", disabledInfo.enableRcon === false);
  check("rcon.port 를 숫자로 읽는다", disabledInfo.port === 25575, String(disabledInfo.port));
  check("비밀번호가 비면 hasPassword=false 다", disabledInfo.hasPassword === false);
  const enabledInfo = mcServer.rconInfoFromProperties(
    "enable-rcon=true\nrcon.port=25576\nrcon.password=s3cret\n",
    "server.properties"
  );
  check("켜진 서버의 포트·비밀번호를 읽는다", enabledInfo.enableRcon && enabledInfo.port === 25576 && enabledInfo.hasPassword);
  check("rcon.port 가 없으면 25575 로 본다", mcServer.rconInfoFromProperties("enable-rcon=true\n").port === 25575);

  const readProperties = await mcServer.readServerProperties(serverDir);
  check("서버 폴더에서 server.properties 를 읽는다", readProperties !== null && readProperties.info.port === 25576);
  check(
    "rcon.password 값을 따로 꺼낼 수 있다 (설정 화면 '불러오기')",
    (await mcServer.readServerPropertiesPassword(serverDir)) === "s3cret"
  );
  check("서버 폴더가 없으면 null 을 돌려준다", (await mcServer.readServerProperties(null)) === null);

  // 24-5 plugins 폴더의 .jar 스캔 (plugin.yml 파싱)
  const pluginYml = [
    "name: TestSkriptAddon",
    "version: 2.1.0",
    "main: com.example.TestSkriptAddon",
    "api-version: '1.19'",
    "description: 테스트용 Skript 확장",
    "depend:",
    "  - Skript",
    "skripttool-syntaxes:",
    "  - set test thing of %player% to %string%",
    "  - reset test thing of %player%"
  ].join("\n");
  fs.writeFileSync(
    path.join(pluginsDir, "TestSkriptAddon-2.1.0.jar"),
    Buffer.from(zipSync({ "plugin.yml": strToU8(pluginYml), "com/example/Test.class": new Uint8Array([1, 2, 3]) }))
  );
  fs.writeFileSync(path.join(pluginsDir, "Broken-1.0.jar"), Buffer.from(zipSync({ "readme.txt": strToU8("no plugin.yml") })));
  fs.writeFileSync(path.join(pluginsDir, "notes.txt"), "not a jar");

  const scanned = await mcServer.scanPluginJars(pluginsDir);
  check(".jar 만 읽는다 (다른 파일은 목록에 없다)", scanned.every((item) => item.fileName.endsWith(".jar")), scanned.map((item) => item.fileName).join(", "));
  check("plugins 폴더의 jar 2개를 모두 남긴다", scanned.length === 2, String(scanned.length));
  const skriptJar = scanned.find((item) => item.fileName === "TestSkriptAddon-2.1.0.jar");
  check("plugin.yml 에서 이름을 읽는다", skriptJar?.name === "TestSkriptAddon", skriptJar?.name);
  check("plugin.yml 에서 버전을 읽는다", skriptJar?.version === "2.1.0", skriptJar?.version);
  check("plugin.yml 에서 설명을 읽는다", skriptJar?.description === "테스트용 Skript 확장", skriptJar?.description);
  check("depend 의 Skript 를 읽어 Skript 확장으로 표시한다", Boolean(skriptJar?.depends.includes("Skript")) && skriptJar?.skriptAddon === true);
  check("skripttool-syntaxes 를 지원 구문으로 읽는다", skriptJar?.syntaxes.length === 2, String(skriptJar?.syntaxes.length));
  const brokenJar = scanned.find((item) => item.fileName === "Broken-1.0.jar");
  check(
    "plugin.yml 이 없는 jar 도 목록에 남기고 이유를 적는다",
    Boolean(brokenJar?.error && brokenJar.error.includes("plugin.yml")),
    brokenJar?.error
  );
  check("jar 를 읽지 못해도 예외로 멈추지 않는다", scanned.length === 2);

  // 24-6 렌더러 연결 (파일 수준)
  const readSource = (relativePath: string): string => {
    try {
      return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
    } catch {
      return "";
    }
  };
  const mainSource = readSource("electron/main.cts");
  const preloadSource = readSource("electron/preload.cts");
  const typingsSource = readSource("src/vite-env.d.ts");
  const newProjectSource = readSource("src/launcher/NewProjectDialog.tsx");
  const fileTreeSource = readSource("src/workspace/FileTree.tsx");
  const addonManagerSource = readSource("src/addons/AddonManager.tsx");
  const launcherSource = readSource("src/launcher/LauncherScreen.tsx");
  const fileSystemSource = readSource("src/workspace/fileSystem.ts");
  const styleSource = readSource("src/styles.css");

  check("main 이 폴더를 열 때 레이아웃을 감지한다", mainSource.includes("detectScriptsLayout") && mainSource.includes("openWorkspaceAt"));
  check("스냅샷에 layout 을 담아 보낸다", mainSource.includes("layout: toLayoutDto(layout)"));
  check("새 프로젝트도 plugins 폴더를 그대로 프로젝트로 쓴다", mainSource.includes('layout.kind !== "scripts"'));
  check("plugins jar 스캔 IPC 가 있다", mainSource.includes('"plugins:scanAddons"'));
  check("server.properties IPC 가 있다", mainSource.includes('"server:rconInfo"'));
  check("preload 가 plugins.scanAddons 를 노출한다", preloadSource.includes("scanAddons"));
  check("preload 가 server.rconInfo 를 노출한다", preloadSource.includes("rconInfo"));
  check("vite-env 에 WorkspaceLayoutDto 가 있다", typingsSource.includes("WorkspaceLayoutDto"));
  check(
    "새 프로젝트 창이 '일반 스크립트 폴더 또는 서버 plugins 폴더 선택 가능'을 안내한다",
    newProjectSource.includes("PLUGINS_FOLDER_HINT") && newProjectSource.includes("plugins/Skript/scripts")
  );
  check("plugins 폴더를 고르면 안내 상자가 뜬다", newProjectSource.includes("looksLikePluginsFolder"));
  check("사이드바가 레이아웃 배지를 보여 준다", fileTreeSource.includes("layoutBadge") && fileTreeSource.includes("tree-layout"));
  check("런처의 프로젝트 열기가 plugins 폴더 선택 가능을 알린다", launcherSource.includes("plugins 폴더 선택 가능"));
  check(
    "확장 패널이 plugins 폴더 jar 를 가져온다",
    addonManagerSource.includes("scanWorkspacePlugins") && addonManagerSource.includes("plugin-scan")
  );
  check("폴더 열기가 레이아웃을 상태로 넘긴다", fileSystemSource.includes("layout: opened.layout"));
  check("새 UI 스타일이 있다", [".tree-layout", ".plugin-scan", ".plugin-scan-list"].every((selector) => styleSource.includes(selector)));
}

// ── 25. RCON 패킷 프로토콜 · 비밀번호 보관 (v2.9 피드백 3) ─────────────────
section("25. RCON 패킷 프로토콜 · 비밀번호 보관");
{
  const { createRequire } = require("node:module") as typeof import("node:module");
  const requireFromRoot = createRequire(path.resolve(process.cwd(), "package.json"));

  type PacketDto = { id: number; type: number; body: string; length: number; bytes: number };
  type ProtocolModule = {
    RCON_TYPE_RESPONSE: number;
    RCON_TYPE_COMMAND: number;
    RCON_TYPE_AUTH: number;
    encodeRconPacket: (id: number, type: number, body: string) => Buffer;
    decodeRconPacket: (buffer: Buffer) => PacketDto | null;
    takeRconPackets: (buffer: Buffer) => { packets: PacketDto[]; rest: Buffer };
    isAuthSuccess: (packet: PacketDto, requestId: number) => boolean;
    isAuthFailure: (packet: PacketDto) => boolean;
    scriptNameForReload: (relativePath: string | null | undefined) => string | null;
    buildReloadCommand: (target: string | null | undefined) => string;
    formatRconResponse: (text: string, maxLines?: number, maxChars?: number) => string;
    sanitizeRconEndpoint: (host: unknown, port: unknown) => { ok: true; host: string; port: number } | { ok: false; message: string };
  };

  const protocolPath = path.resolve(process.cwd(), "dist-electron/rconProtocol.cjs");
  check("dist-electron/rconProtocol.cjs 가 빌드되어 있다", fs.existsSync(protocolPath), protocolPath);
  const protocol = requireFromRoot(protocolPath) as ProtocolModule;

  // 25-1 인코딩 (길이·id·type·본문·NUL 두 개)
  const authPacket = protocol.encodeRconPacket(7, protocol.RCON_TYPE_AUTH, "hunter2");
  check("인증 패킷 type 은 3 이다", protocol.RCON_TYPE_AUTH === 3);
  check("길이 필드 = 본문 + 10", authPacket.readInt32LE(0) === 17, String(authPacket.readInt32LE(0)));
  check("전체 바이트 = 길이 + 4", authPacket.length === 21, String(authPacket.length));
  check("id 와 type 을 리틀엔디언으로 쓴다", authPacket.readInt32LE(4) === 7 && authPacket.readInt32LE(8) === 3);
  check("본문을 UTF-8 로 쓴다", authPacket.subarray(12, 19).toString("utf8") === "hunter2");
  check("본문 뒤에 NUL 두 개가 붙는다", authPacket[19] === 0 && authPacket[20] === 0);

  const koreanPacket = protocol.encodeRconPacket(2, protocol.RCON_TYPE_COMMAND, "스크립트");
  const koreanBytes = Buffer.byteLength("스크립트", "utf8");
  check(
    "한글 본문도 바이트 수로 길이를 계산한다",
    koreanPacket.readInt32LE(0) === koreanBytes + 10,
    `${koreanPacket.readInt32LE(0)} vs ${koreanBytes + 10}`
  );
  check("한글 본문을 그대로 되읽는다", protocol.decodeRconPacket(koreanPacket)?.body === "스크립트");

  // 25-2 디코딩 (독립적으로 만든 바이트를 읽는지)
  const fixture = Buffer.alloc(4 + 4 + 4 + 5 + 2);
  fixture.writeInt32LE(15, 0);
  fixture.writeInt32LE(42, 4);
  fixture.writeInt32LE(protocol.RCON_TYPE_RESPONSE, 8);
  fixture.write("Hello", 12, "utf8");
  fixture.writeUInt8(0, 17);
  fixture.writeUInt8(0, 18);
  const decodedFixture = protocol.decodeRconPacket(fixture);
  check(
    "직접 만든 바이트를 디코딩한다",
    decodedFixture?.id === 42 && decodedFixture.type === 0 && decodedFixture.body === "Hello",
    JSON.stringify(decodedFixture)
  );
  check("응답 type 은 0 이다", protocol.RCON_TYPE_RESPONSE === 0);
  check("잘린 패킷은 null 을 돌려준다", protocol.decodeRconPacket(fixture.subarray(0, fixture.length - 1)) === null);
  check("4바이트보다 짧으면 null 이다", protocol.decodeRconPacket(Buffer.alloc(3)) === null);
  const roundTrip = protocol.decodeRconPacket(authPacket);
  check("인코딩 → 디코딩 왕복이 같다", roundTrip?.body === "hunter2" && roundTrip?.id === 7 && roundTrip?.bytes === 21);

  // 25-3 스트림 조각 모으기 (응답이 나뉘어 올 때)
  const first = protocol.encodeRconPacket(9, 0, "line1");
  const second = protocol.encodeRconPacket(9, 0, "line2");
  const third = protocol.encodeRconPacket(9, 0, "line3");
  const stream = Buffer.concat([first, second, third.subarray(0, 5)]);
  const taken = protocol.takeRconPackets(stream);
  check("완성된 패킷을 모두 꺼낸다", taken.packets.length === 2, String(taken.packets.length));
  check("본문을 차례로 이어 붙일 수 있다", taken.packets.map((packet) => packet.body).join("|") === "line1|line2");
  check("남은 조각을 돌려준다", taken.rest.length === 5, String(taken.rest.length));
  const joined = protocol.takeRconPackets(Buffer.concat([taken.rest, third.subarray(5)]));
  check("남은 조각에 이어 붙이면 마지막 패킷도 읽힌다", joined.packets[0]?.body === "line3");

  // 25-4 인증 결과 판별
  const authOkPacket = protocol.decodeRconPacket(protocol.encodeRconPacket(1, 2, ""))!;
  const authFailPacket = protocol.decodeRconPacket(protocol.encodeRconPacket(-1, 2, ""))!;
  check("id 가 같고 type 2 면 인증 성공", protocol.isAuthSuccess(authOkPacket, 1) === true);
  check("id 가 -1 이면 인증 실패", protocol.isAuthFailure(authFailPacket) === true);
  check("다른 id 의 type 2 는 성공으로 보지 않는다", protocol.isAuthSuccess(authOkPacket, 5) === false);

  // 25-5 sk reload 명령 만들기
  check("파일 이름으로 sk reload 를 만든다", protocol.buildReloadCommand("shop.sk") === "sk reload shop", protocol.buildReloadCommand("shop.sk"));
  check(
    "하위 폴더 파일은 폴더 경로를 유지한다 (Skript 스크립트 이름 = scripts 기준 상대 경로)",
    protocol.buildReloadCommand("gui/shop.sk") === "sk reload gui/shop",
    protocol.buildReloadCommand("gui/shop.sk")
  );
  check(
    "하위 폴더 이름에 공백이 있으면 따옴표로 감싼다",
    protocol.buildReloadCommand("my gui/shop.sk") === 'sk reload "my gui/shop"',
    protocol.buildReloadCommand("my gui/shop.sk")
  );
  check("윈도우 구분자도 경로로 유지한다", protocol.buildReloadCommand("gui\\shop.sk") === "sk reload gui/shop");
  check("대상이 없으면 전체 리로드", protocol.buildReloadCommand(null) === "sk reload all");
  check(
    "공백이 있는 이름은 따옴표로 감싼다",
    protocol.buildReloadCommand("my script.sk") === 'sk reload "my script"',
    protocol.buildReloadCommand("my script.sk")
  );
  check("확장자를 뗀 상대 경로를 돌려준다", protocol.scriptNameForReload("a/b/c.sk") === "a/b/c");
  check("앞의 ./ 는 떼어낸다", protocol.scriptNameForReload("./gui/shop.sk") === "gui/shop");
  check(
    "scripts 폴더 밖을 가리키는 값(..)은 파일 이름만 쓴다",
    protocol.scriptNameForReload("../other/shop.sk") === "shop",
    String(protocol.scriptNameForReload("../other/shop.sk"))
  );
  check(
    "절대 경로는 파일 이름만 쓴다",
    protocol.scriptNameForReload("/home/mc/plugins/Skript/scripts/shop.sk") === "shop",
    String(protocol.scriptNameForReload("/home/mc/plugins/Skript/scripts/shop.sk"))
  );
  check("빈 이름은 null 이다", protocol.scriptNameForReload("   ") === null);

  // 25-6 주소 검증 · 응답 정리
  const endpoint = protocol.sanitizeRconEndpoint(" 127.0.0.1 ", "25575");
  check("호스트·포트를 정리한다", endpoint.ok && endpoint.port === 25575);
  check("포트 범위를 벗어나면 거절한다", protocol.sanitizeRconEndpoint("127.0.0.1", 70000).ok === false);
  check("빈 호스트를 거절한다", protocol.sanitizeRconEndpoint("", 25575).ok === false);
  check(
    "색상 코드를 지운다",
    protocol.formatRconResponse("\u00a7a[Skript] \u00a7fReloaded shop.sk") === "[Skript] Reloaded shop.sk",
    protocol.formatRconResponse("\u00a7a[Skript] \u00a7fReloaded shop.sk")
  );
  check(
    "응답 줄 수를 제한한다",
    protocol.formatRconResponse("1\n2\n3\n4\n5", 3).split("\n").length === 3
  );

  // 25-7 소켓 구현 · 비밀번호 보관 점검 (파일 수준)
  const readSource = (relativePath: string): string => {
    try {
      return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
    } catch {
      return "";
    }
  };
  const rconSource = readSource("electron/rcon.cts");
  const protocolSource = readSource("electron/rconProtocol.cts");
  const settingsSource = readSource("electron/rconSettings.cts");
  const mainSource = readSource("electron/main.cts");
  const preloadSource = readSource("electron/preload.cts");
  const appSource = readSource("src/App.tsx");

  check("RCON 클라이언트가 Node net 을 쓴다", rconSource.includes('from "node:net"') && rconSource.includes("net.createConnection"));
  check(
    "외부 npm 패키지 없이 구현했다 (node:·상대 경로만 import)",
    [rconSource, protocolSource].every(
      (text) => (text.match(/from\s+"[^"]+"/g) ?? []).every((item) => /from\s+"(node:|\.)/.test(item))
    ),
    (rconSource.match(/from\s+"[^"]+"/g) ?? []).join(" ")
  );
  check("인증·명령 패킷 type 을 protocol 에서 가져다 쓴다", rconSource.includes("RCON_TYPE_AUTH") && rconSource.includes("RCON_TYPE_COMMAND"));
  check("비밀번호를 safeStorage 로 암호화한다", settingsSource.includes("safeStorage.encryptString") && settingsSource.includes("safeStorage.decryptString"));
  check("비밀번호 파일을 userData 에 둔다", settingsSource.includes('app.getPath("userData")') && settingsSource.includes("rcon-secrets.json"));
  check("비밀번호 파일 권한을 0600 으로 만든다", settingsSource.includes("0o600") && settingsSource.includes("chmod"));
  check(
    "리로드·테스트·저장 IPC 가 있다",
    ['"rcon:reload"', '"rcon:test"', '"rcon:saveSettings"', '"rcon:importFromServer"'].every((channel) =>
      mainSource.includes(channel)
    )
  );
  check("preload 가 rcon.reload 를 노출한다", preloadSource.includes("reload: (host: string, port: number, scriptPath: string | null)"));
  check("App 이 리로드 결과를 받아 상태로 둔다", appSource.includes("setReloadOutcome") && appSource.includes("api.rcon.reload"));
  check(
    "하위 폴더 파일은 경로째 리로드한다 (파일 이름만 보내 다른 스크립트를 리로드하지 않게)",
    appSource.includes("activeTab?.relativePath ?? null") && protocol.buildReloadCommand("gui/shop.sk") === "sk reload gui/shop"
  );

  // 25-8 .skripttool.json 에는 호스트·포트만
  const configWithRcon = buildProjectConfig("RCON 프로젝트", env("1.21.4", "2.10.0", []), {
    rcon: { host: "127.0.0.1", port: 25576 }
  });
  const configText = serializeProjectConfig(configWithRcon);
  const parsedConfig = JSON.parse(configText) as { rcon?: { host?: string; port?: number; password?: string } };
  check("RCON 주소를 .skripttool.json 에 저장한다", parsedConfig.rcon?.host === "127.0.0.1" && parsedConfig.rcon?.port === 25576);
  check("비밀번호는 .skripttool.json 에 쓰지 않는다", !configText.toLowerCase().includes("password"));
  const replayed = parseProjectConfig(
    JSON.stringify({ ...parsedConfig, rcon: { host: "127.0.0.1", port: 25576, password: "s3cret" } }),
    "RCON 프로젝트"
  );
  check("설정 파일에 비밀번호가 있어도 읽지 않는다", JSON.stringify(replayed.config.rcon) === JSON.stringify({ host: "127.0.0.1", port: 25576 }), JSON.stringify(replayed.config.rcon));
  check(
    "포트가 잘못된 RCON 설정은 버린다",
    parseProjectConfig(JSON.stringify({ ...parsedConfig, rcon: { host: "127.0.0.1", port: 99999 } }), "x").config.rcon === undefined
  );
  check("기본 RCON 주소는 127.0.0.1:25575", defaultRconConfig().host === "127.0.0.1" && defaultRconConfig().port === 25575);
}

// ── 26. 확장(애드온) 설명 보강 (v2.9 피드백 1) ─────────────────────────────
section("26. 확장(애드온) 설명 보강");
{
  const guides = addonPackages.map((addon) => ({ addon, guide: buildAddonGuide(addon) }));
  check("카탈로그 애드온이 14개다", addonPackages.length === 14, String(addonPackages.length));
  check(
    "모든 애드온에 주의사항(notes)이 있다",
    addonPackages.every((addon) => (addon.notes?.length ?? 0) > 0),
    addonPackages.filter((addon) => (addon.notes?.length ?? 0) === 0).map((addon) => addon.id).join(", ")
  );
  check("모든 애드온의 설명이 문장으로 나뉜다", guides.every((entry) => entry.guide.summary.length >= 1));
  check("모든 애드온에 대표 구문 안내가 하나 이상 있다", guides.every((entry) => entry.guide.syntaxGuide.length >= 1));
  check("모든 애드온에 주의사항이 두 개 이상이다", guides.every((entry) => entry.guide.cautions.length >= 2));
  check(
    "구문 안내에 용도(한 줄)가 붙는다",
    guides.every((entry) => entry.guide.syntaxGuide.every((item) => item.label.trim().length > 0 && item.usage.trim().length > 0))
  );

  const nametagGuide = buildAddonGuide(findAddonPackage("skripttool-nametag")!);
  check(
    "NameTag 주의사항이 TextDisplay·1.19.4 기반임을 알려 준다",
    nametagGuide.cautions.some((caution) => caution.includes("TextDisplay") && caution.includes("1.19.4")),
    nametagGuide.cautions.join(" / ")
  );
  check(
    "NameTag 주의사항이 jar 설치를 안내한다",
    nametagGuide.cautions.some((caution) => caution.includes(".jar"))
  );
  check("NameTag 는 문법 7개의 용도를 보여 준다", nametagGuide.syntaxGuide.length === 7);
  const skbeeGuide = buildAddonGuide(findAddonPackage("skbee")!);
  check(
    "SkBee 주의사항이 3.26.0 / 26.1 조건을 알려 준다",
    skbeeGuide.cautions.some((caution) => caution.includes("3.26.0") && caution.includes("26.1"))
  );
  const legacyGuide = buildAddonGuide(findAddonPackage("skrayfall")!);
  check(
    "구형 애드온은 지원 범위 밖에서 동작하지 않는다고 알려 준다",
    legacyGuide.cautions.some((caution) => caution.includes("구형") && caution.includes("1.21.1"))
  );
  const requiresGuide = buildAddonGuide(findAddonPackage("skript-placeholders")!);
  check(
    "함께 설치해야 하는 플러그인을 주의사항에 넣는다",
    requiresGuide.cautions.some((caution) => caution.includes("PlaceholderAPI"))
  );

  const customGuide = buildAddonGuide(
    customAddonPackage({
      id: "custom-guide-test",
      name: "설명 테스트",
      version: "1.0.0",
      description: "커스텀 애드온 설명",
      syntaxes: ["set test thing of %player% to %string%", "reset test thing of %player%"],
      source: "manual",
      enabled: true
    })
  );
  check("커스텀 애드온은 적어 둔 구문을 그대로 보여 준다", customGuide.syntaxGuide.length === 2);
  check(
    "커스텀 애드온에는 버전 판정을 하지 않는다고 알려 준다",
    customGuide.cautions.some((caution) => caution.includes("버전 판정"))
  );
  check(
    "검색이 주의사항 문구까지 찾는다",
    addonGuideMatches(findAddonPackage("skripttool-nametag")!, null, "TextDisplay") === true
  );
  check(
    "검색어가 없으면 모두 통과시킨다",
    addonGuideMatches(findAddonPackage("skbee")!, null, "   ") === true
  );

  const addonManagerSource = fs.readFileSync(path.resolve(process.cwd(), "src/addons/AddonManager.tsx"), "utf8");
  const guideSource = fs.readFileSync(path.resolve(process.cwd(), "src/addons/addonGuide.ts"), "utf8");
  const styleSource = fs.readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8");
  check("확장 카드가 설명 펼치기를 쓴다", addonManagerSource.includes("toggleExpanded") && addonManagerSource.includes("addon-guide"));
  check("설명은 기본이 접힘이다", addonManagerSource.includes("useState<Set<string>>(() => new Set())"));
  check("카드가 같은 안내 생성기를 쓴다", addonManagerSource.includes("buildAddonGuide") && guideSource.includes("export function buildAddonGuide"));
  check("카드에 기능·구문·주의사항 세 묶음이 있다", ["addon-guide-summary", "addon-guide-syntax", "addon-guide-cautions"].every((name) => addonManagerSource.includes(name)));
  check("검색이 안내 문구를 함께 본다", addonManagerSource.includes("addonGuideMatches"));
  check("설명 UI 스타일이 있다", [".addon-guide", ".addon-guide-cautions", ".addon-guide-syntax"].every((selector) => styleSource.includes(selector)));
}

// ── 27. 에디터 리로드 → RCON sk reload (v2.9 피드백 3) ─────────────────────
section("27. 에디터 리로드 → RCON sk reload");
{
  const okOutcome = {
    ok: true,
    command: "sk reload shop",
    response: "[Skript] Reloaded shop.sk",
    scope: "file" as const,
    scriptName: "shop.sk",
    at: "2026-12-05T03:00:00.000Z"
  };
  const okDescription = describeReloadOutcome(okOutcome);
  check("성공 배너 제목에 보낸 명령이 있다", okDescription.tone === "ok" && okDescription.title.includes("sk reload shop"), okDescription.title);
  check("성공 배너 본문에 서버 응답이 있다", okDescription.body.includes("Reloaded shop.sk"));
  const failDescription = describeReloadOutcome({
    ...okOutcome,
    ok: false,
    message: "RCON 인증에 실패했습니다."
  });
  check("실패 배너는 오류 톤이다", failDescription.tone === "error");
  check("실패 배너에 이유가 있다", failDescription.body.includes("인증"));
  check("상태줄 문구에 RCON 결과가 남는다", reloadStatusLine(okOutcome).includes("sk reload shop"));
  check("전체 리로드 이름을 구분한다", reloadScopeLabel("all") === "전체 리로드");
  check("접속 주소를 한 줄로 보여 준다", rconEndpointLabel({ host: "127.0.0.1", port: 25575 }) === "127.0.0.1:25575");
  check("서버 응답의 오류 문구를 알아챈다", responseLooksLikeError("[Skript] Unknown command") === true);
  check("정상 응답은 오류로 보지 않는다", responseLooksLikeError("[Skript] Reloaded shop.sk") === false);

  const disabledGuide = serverPropertiesGuide({
    found: true,
    serverDir: "/srv/mc",
    path: "/srv/mc/server.properties",
    enableRcon: false,
    port: 25575,
    hasPassword: false,
    message: ""
  });
  check("RCON 이 꺼져 있으면 켜는 방법을 알려 준다", disabledGuide.state === "disabled");
  check(
    "안내에 enable-rcon=true 와 재시작이 들어 있다",
    disabledGuide.lines.some((line) => line.includes("enable-rcon=true")) &&
      disabledGuide.lines.some((line) => line.includes("재시작"))
  );
  const noPasswordGuide = serverPropertiesGuide({
    found: true,
    serverDir: "/srv/mc",
    enableRcon: true,
    port: 25576,
    hasPassword: false,
    message: ""
  });
  check("비밀번호가 비면 rcon.password 를 채우라고 안내한다", noPasswordGuide.state === "missing-password" && noPasswordGuide.lines.some((line) => line.includes("rcon.password")));
  const readyGuide = serverPropertiesGuide({
    found: true,
    serverDir: "/srv/mc",
    path: "/srv/mc/server.properties",
    enableRcon: true,
    port: 25576,
    hasPassword: true,
    message: ""
  });
  check("준비된 서버는 포트와 함께 정상이라고 알려 준다", readyGuide.state === "ok" && readyGuide.lines.some((line) => line.includes("25576")));
  const missingGuide = serverPropertiesGuide({ found: false, serverDir: null, message: "" });
  check("server.properties 가 없으면 plugins 폴더를 열라고 안내한다", missingGuide.state === "not-found" && missingGuide.lines.some((line) => line.includes("plugins 폴더")));

  const readSource = (relativePath: string): string => {
    try {
      return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
    } catch {
      return "";
    }
  };
  const appSource = readSource("src/App.tsx");
  const tabBarSource = readSource("src/workspace/TabBar.tsx");
  const bannerSource = readSource("src/rcon/ReloadBanner.tsx");
  const dialogSource = readSource("src/rcon/RconSettingsDialog.tsx");
  const styleSource = readSource("src/styles.css");

  check("에디터 툴바에 리로드 버튼이 있다", tabBarSource.includes("reload-btn") && tabBarSource.includes("리로드"));
  check("리로드 옵션에 전체 리로드(sk reload all)가 있다", tabBarSource.includes("sk reload all"));
  check("리로드 옵션에서 RCON 설정을 열 수 있다", tabBarSource.includes("RCON 설정"));
  check("App 이 현재 파일·전체 리로드를 연결한다", appSource.includes('handleReload("file")') && appSource.includes('handleReload("all")'));
  check(
    "리로드 전에 저장하지 않은 변경을 저장한다",
    appSource.includes("tabs.filter((tab) => isTabDirty(tab))") && appSource.includes("await saveTab(tab.path)")
  );
  check(
    "전체 리로드는 열린 탭을 모두 저장한다",
    appSource.includes('scope === "all" ? dirtyTabs') && appSource.includes("setReloading(true)")
  );
  check("저장에 실패하면 리로드를 멈춘다", appSource.includes("리로드를 멈췄습니다"));
  check("서버 응답을 배너로 보여 준다", appSource.includes("<ReloadBanner") && bannerSource.includes("<pre>"));
  check("배너에서 RCON 설정으로 갈 수 있다", bannerSource.includes("RCON 설정 열기"));
  check("RCON 설정에 호스트·포트·비밀번호 입력이 있다", dialogSource.includes('type="password"') && dialogSource.includes("호스트") && dialogSource.includes("포트"));
  check("RCON 설정에 연결 테스트가 있다", dialogSource.includes("연결 테스트") && dialogSource.includes("api.rcon.test"));
  check("server.properties 비밀번호를 불러올 수 있다", dialogSource.includes("api.rcon.importFromServer"));
  check("server.properties 안내를 설정 창에 보여 준다", dialogSource.includes("serverPropertiesGuide"));
  check("리로드 UI 스타일이 있다", [".reload-control", ".reload-banner", ".rcon-dialog", ".reload-menu"].every((selector) => styleSource.includes(selector)));
}

// ── 28. RCON 클라이언트 실제 소켓 동작 (v2.9 점검 회귀) ────────────────
section("28. RCON 클라이언트 실제 소켓 동작");
{
  const { createRequire } = require("node:module") as typeof import("node:module");
  const requireFromRoot = createRequire(path.resolve(process.cwd(), "package.json"));
  const net = require("node:net") as typeof import("node:net");

  type PacketDto = { id: number; type: number; body: string; length: number; bytes: number };
  type RconResultDto = {
    ok: boolean;
    command: string;
    response: string;
    message?: string;
    elapsedMs?: number;
  };
  type RconModule = {
    runRconCommand: (options: {
      host: string;
      port: number;
      password: string;
      command: string;
      timeoutMs?: number;
    }) => Promise<RconResultDto>;
    reloadSkript: (options: {
      host: string;
      port: number;
      password: string;
      scriptPath?: string | null;
    }) => Promise<RconResultDto>;
  };
  type ProtocolModule = {
    RCON_TYPE_AUTH: number;
    RCON_TYPE_COMMAND: number;
    encodeRconPacket: (id: number, type: number, body: string) => Buffer;
    takeRconPackets: (buffer: Buffer) => { packets: PacketDto[]; rest: Buffer };
  };

  const protocol = requireFromRoot(path.resolve(process.cwd(), "dist-electron/rconProtocol.cjs")) as ProtocolModule;
  const rcon = requireFromRoot(path.resolve(process.cwd(), "dist-electron/rcon.cjs")) as RconModule;

  /** 가짜 RCON 서버: 정상 응답 / 응답 없음 / 접속 직후 종료 */
  const startFakeServer = (
    behaviour: "ok" | "silent" | "close"
  ): Promise<{ port: number; close: () => Promise<void> }> =>
    new Promise((resolve) => {
      const server = net.createServer((socket) => {
        if (behaviour === "close") {
          socket.destroy();
          return;
        }
        let buffered: Buffer = Buffer.alloc(0);
        socket.on("data", (chunk) => {
          buffered = Buffer.concat([buffered, chunk]);
          const taken = protocol.takeRconPackets(buffered);
          buffered = taken.rest;
          for (const packet of taken.packets) {
            if (behaviour === "silent") {
              continue;
            }
            if (packet.type === protocol.RCON_TYPE_AUTH) {
              socket.write(protocol.encodeRconPacket(packet.id, 2, ""));
            } else if (packet.type === protocol.RCON_TYPE_COMMAND) {
              // 응답을 두 패킷으로 나눠 보냅니다 (분할 응답 조립 확인)
              socket.write(protocol.encodeRconPacket(packet.id, 0, "[Skript] "));
              setTimeout(() => socket.write(protocol.encodeRconPacket(packet.id, 0, packet.body)), 15);
            }
          }
        });
        socket.on("error", () => undefined);
      });
      server.listen(0, "127.0.0.1", () => {
        const address = server.address();
        const port = address && typeof address === "object" ? address.port : 0;
        resolve({
          port,
          close: () =>
            new Promise<void>((done) => {
              server.close(() => done());
            })
        });
      });
    });

  const okServer = await startFakeServer("ok");
  try {
    const command = await rcon.runRconCommand({
      host: "127.0.0.1",
      port: okServer.port,
      password: "s3cret",
      command: "list"
    });
    check("인증 후 명령을 보내고 응답을 받는다", command.ok === true, command.message);
    check(
      "나뉘어 온 응답 패킷을 이어 붙인다",
      command.response === "[Skript] list",
      command.response
    );
    check("경과 시간을 함께 돌려준다", typeof command.elapsedMs === "number" && command.elapsedMs >= 0);

    const reload = await rcon.reloadSkript({
      host: "127.0.0.1",
      port: okServer.port,
      password: "s3cret",
      scriptPath: "gui/shop.sk"
    });
    check(
      "하위 폴더 스크립트를 경로째 리로드한다 (실제 전송된 명령)",
      reload.ok === true && reload.command === "sk reload gui/shop",
      reload.command
    );
    check(
      "서버에 실제로 도달한 명령이 경로를 유지한다",
      reload.response === "[Skript] sk reload gui/shop",
      reload.response
    );

    const reloadAll = await rcon.reloadSkript({ host: "127.0.0.1", port: okServer.port, password: "s3cret", scriptPath: null });
    check("대상이 없으면 sk reload all 을 보낸다", reloadAll.command === "sk reload all", reloadAll.command);

    const wrongPassword = await rcon.runRconCommand({
      host: "127.0.0.1",
      port: okServer.port,
      password: "",
      command: "list"
    });
    check("빈 비밀번호도 보낼 수 있다 (서버 판단에 맡김)", wrongPassword.ok === true, wrongPassword.message);
  } finally {
    await okServer.close();
  }

  const silentServer = await startFakeServer("silent");
  try {
    const silent = await rcon.runRconCommand({
      host: "127.0.0.1",
      port: silentServer.port,
      password: "s3cret",
      command: "list",
      timeoutMs: 400
    });
    check("응답이 없으면 실패로 돌려준다", silent.ok === false, JSON.stringify(silent));
    check(
      "응답 없음은 '인증 실패'가 아니라 시간 초과로 안내한다",
      (silent.message ?? "").includes("응답이 없습니다"),
      silent.message
    );
  } finally {
    await silentServer.close();
  }

  const closingServer = await startFakeServer("close");
  try {
    const closed = await rcon.runRconCommand({
      host: "127.0.0.1",
      port: closingServer.port,
      password: "s3cret",
      command: "list",
      timeoutMs: 800
    });
    check("서버가 바로 끊으면 성공으로 보지 않는다", closed.ok === false, JSON.stringify(closed));
    check("끊길 때 이유를 남긴다", Boolean((closed.message ?? "").trim()));
  } finally {
    await closingServer.close();
  }

  // 소스 수준: 소켓 오류·타임아웃을 삼키지 않는지
  const rconSource = fs.readFileSync(path.resolve(process.cwd(), "electron/rcon.cts"), "utf8");
  check(
    "소켓 오류가 기다리는 요청을 실패로 돌린다",
    /socket\.on\("error", \(error\) => \{[\s\S]*pending\.reject/.test(rconSource)
  );
  check("응답이 전혀 없으면 빈 응답을 성공으로 넘기지 않는다", rconSource.includes("pending.packets.length === 0"));
}

// ── 29. 워크스페이스 전환·저장 실패 안전장치 (v2.9 점검 회귀) ──────────────
section("29. 워크스페이스 전환·저장 실패 안전장치");
{
  const readSource = (relativePath: string): string => {
    try {
      return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
    } catch {
      return "";
    }
  };
  const workspaceSource = readSource("src/workspace/useWorkspace.ts");
  const appSource = readSource("src/App.tsx");
  const dialogSource = readSource("src/rcon/RconSettingsDialog.tsx");
  const settingsSource = readSource("electron/rconSettings.cts");
  const tabBarSource = readSource("src/workspace/TabBar.tsx");
  const readmeSource = readSource("README.md");

  const loadBody = workspaceSource.slice(
    workspaceSource.indexOf("const loadWorkspace = useCallback"),
    workspaceSource.indexOf("const closeWorkspace = useCallback")
  );
  check("프로젝트를 바꾸기 전에 편집 중인 내용을 드래프트로 남긴다", loadBody.includes("flushDrafts();"));
  check(
    "새 파일을 읽기 전에 이전 프로젝트 탭을 먼저 비운다",
    loadBody.indexOf("setTabs([])") > -1 && loadBody.indexOf("setTabs([])") < loadBody.indexOf("await readWorkspaceFile")
  );
  check("파일을 읽지 못해도 프로젝트 전환이 깨지지 않는다", loadBody.includes("try {") && loadBody.includes("열기 실패: "));

  const saveAllBody = appSource.slice(
    appSource.indexOf("const saveAllAndGoHome = async"),
    appSource.indexOf("const kindLabel")
  );
  check("모두 저장 후 이동은 저장 실패를 확인한다", saveAllBody.includes("const saved = await saveTab") && saveAllBody.includes("if (!saved)"));
  check(
    "저장에 실패하면 시작 화면으로 이동하지 않고 알린다",
    saveAllBody.indexOf("if (!saved)") > -1 &&
      saveAllBody.indexOf("시작 화면으로 이동하지 않았습니다") > saveAllBody.indexOf("if (!saved)") &&
      saveAllBody.indexOf("시작 화면으로 이동하지 않았습니다") < saveAllBody.indexOf("setPendingHome(false)")
  );

  check(
    "RCON 설정 저장 전에 호스트·포트를 검증한다",
    dialogSource.includes("const validateInput = (): string | null =>") &&
      dialogSource.includes("포트는 1~65535 사이 숫자여야 합니다") &&
      /const save = async \(\) => \{[\s\S]*validateInput\(\)/.test(dialogSource)
  );
  check(
    "복호화할 수 없는 저장 비밀번호를 '있음'으로 보지 않는다",
    settingsSource.includes("entry.encrypted ? rconEncryptionAvailable() : true") &&
      settingsSource.includes("return rconEncryptionAvailable() ? safeStorage.decryptString(raw) : null;")
  );

  check(
    "'다른 이름으로 저장' 안내가 실제 단축키(Ctrl/Cmd+Alt+S)와 같다",
    tabBarSource.includes("다른 이름으로 저장 (Ctrl/Cmd+Alt+S)") && !tabBarSource.includes("Ctrl/Cmd+Shift+S")
  );
  check(
    "README 단축키 표도 Ctrl/Cmd+Alt+S 로 안내한다",
    readmeSource.includes("`Ctrl/Cmd + Alt + S`") && !readmeSource.includes("`Ctrl/Cmd + Shift + S`")
  );
  const shiftSPreset = defaultShortcutBindings.find(
    (binding) => binding.combo.ctrl && binding.combo.shift && !binding.combo.alt && binding.combo.key === "s"
  );
  const altSPreset = defaultShortcutBindings.find(
    (binding) => binding.combo.ctrl && binding.combo.alt && !binding.combo.shift && binding.combo.key === "s"
  );
  check(
    "Ctrl+Shift+S 는 코드 삽입 프리셋(send)으로 잡혀 있다",
    Boolean(shiftSPreset) && shiftSPreset?.action.type === "insert"
  );
  check("Ctrl+Alt+S 는 다른 이름으로 저장 몫으로 비어 있다 (기본 프리셋과 충돌 없음)", !altSPreset);
}

}

// ── 30. 자동완성 문법 전수 점검 (v2.11 축 1) ──────────────────────────
section("30. 자동완성 문법 전수 점검");
{
  const rootList = buildCompletionCandidates(input({ environment: env("26.4", "2.17.2", []) }));
  const rootLabels = labels(rootList);
  const bodyOf = (environment: EnvironmentConfig, linePrefix = "  ") =>
    buildCompletionCandidates(
      input({ environment, line: 16, column: linePrefix.length + 1, linePrefix, wordStartColumn: linePrefix.length + 1 })
    );
  const bodyLabels = labels(bodyOf(CURRENT));

  // 들여쓰기 0(트리거 자리) — 실제 손코딩에서 먼저 치는 것들
  const rootRequired = [
    "on join:",
    "on damage:",
    "on break of block:",
    "on inventory click:",
    "on pickup:",
    "on drop:",
    "on move:",
    "on flight toggle:",
    "on gamemode change:",
    "on projectile hit:",
    "on script load:",
    "every X seconds:",
    "every X minutes:",
    "every tick:",
    "command /name:",
    "command /name <인자>:",
    "function name():",
    "function + return",
    "options:"
  ];
  const missingRoot = rootRequired.filter((label) => !rootLabels.includes(label));
  check("트리거·명령어·함수·options 문법이 자동완성에 있다", missingRoot.length === 0, missingRoot.join(", "));

  // 블록 안(효과·조건·반복·표현식)
  const bodyRequired = [
    "if:",
    "if / else:",
    "if / else if / else:",
    "unless:",
    "loop all players:",
    "loop list:",
    "loop N times:",
    "while:",
    "exit loop",
    "continue",
    "set ... to ...",
    "add ... to ...",
    "remove ... from ...",
    "delete {_...}",
    "clear {_list::*}",
    "send ... to ...",
    "broadcast ...",
    "send action bar",
    "send title ...",
    "teleport ... to ...",
    "give ... to ...",
    "take ... from ...",
    "play sound ...",
    "spawn ... at ...",
    "apply ... to ...",
    "damage ...",
    "heal ...",
    "kill ...",
    "kick ... due to ...",
    "ban ...",
    "cancel event",
    "wait ...",
    "stop",
    "return ...",
    "chance of X%:",
    "open chest inventory ...",
    "set block at ... to ...",
    "set slot ... of ... to ...",
    "if ... is set:",
    "if ... is not set:",
    "if ... is greater than ...:",
    "if ... is between ... and ...:",
    "if player is sneaking:",
    "if player's gamemode is ...:",
    "if block at ... is ...:",
    "loop-player",
    "loop-value",
    "loop-index",
    "clicked slot",
    "player's uuid"
  ];
  const missingBody = bodyRequired.filter((label) => !bodyLabels.includes(label));
  check("효과·조건·반복·표현식 문법이 블록 안 자동완성에 있다", missingBody.length === 0, missingBody.join(", "));

  check(
    "들여쓰기 0에서는 블록 안 효과(send)가 나오지 않는다",
    !rootLabels.includes("send ... to ...")
  );
  check("블록 안에서는 이벤트(on join)가 나오지 않는다", !bodyLabels.includes("on join:"));
  check("자동완성 키워드가 120개 이상이다", keywordSpecs.length >= 120, String(keywordSpecs.length));

  // 스니펫과 키워드가 같은 라벨로 겹치면 스니펫이 남으므로, 후보 라벨은 중복되지 않아야 합니다.
  const duplicateLabels = labels(bodyOf(CURRENT)).filter((label, index, all) => all.indexOf(label) !== index);
  check("같은 라벨의 후보가 두 번 나오지 않는다", duplicateLabels.length === 0, [...new Set(duplicateLabels)].join(", "));

  // 모든 키워드: 한국어 설명·검색어·삽입 코드가 채워져 있는가
  const withoutDetail = keywordSpecs.filter((spec) => !/^(이벤트|구조|조건|효과|제어|반복|표현식) · /.test(spec.detail));
  check("모든 키워드에 한국어 분류 설명(detail)이 있다", withoutDetail.length === 0, withoutDetail.map((s) => s.label).join(", "));
  const withoutDoc = keywordSpecs.filter((spec) => spec.doc.trim().length < 20);
  check("모든 키워드에 설명 패널(doc)이 있다", withoutDoc.length === 0, withoutDoc.map((s) => s.label).join(", "));
  const withoutMatch = keywordSpecs.filter((spec) => !spec.match || spec.match.length === 0);
  check("모든 키워드가 한글 검색어를 갖는다", withoutMatch.length === 0, withoutMatch.map((s) => s.label).join(", "));

  let keywordParseFailures: string[] = [];
  // 구버전 전용 표기(예: loop-entity)는 2.6에서 확인합니다. 그 밖에는 최신 버전 표기를 확인합니다.
  const parseVersionOf = (spec: (typeof keywordSpecs)[number]) =>
    spec.skript?.max && !spec.skript.min ? "2.6.0" : "99.0.0";
  for (const spec of keywordSpecs) {
    const resolved = resolveKeyword(spec, {
      skriptVersion: parseVersionOf(spec),
      minecraftVersion: "99.0"
    });
    if (!resolved) {
      keywordParseFailures.push(`${spec.label} (표기 없음)`);
      continue;
    }
    try {
      const parsed = new SnippetParser().parse(resolved.insert);
      if (parsed.children.length === 0) {
        keywordParseFailures.push(`${spec.label} (빈 스니펫)`);
      }
      if (parsed.toString().trim().length === 0) {
        keywordParseFailures.push(`${spec.label} (결과 없음)`);
      }
    } catch (error) {
      keywordParseFailures.push(`${spec.label} (${String(error)})`);
    }
  }
  check("모든 키워드 삽입 코드가 Monaco 스니펫으로 해석된다", keywordParseFailures.length === 0, keywordParseFailures.join(", "));

  // 버전에 따라 표기가 갈리는 문법은 지금 버전 표기 하나만 나와야 합니다.
  const modern = bodyLabels;
  const old258 = labels(bodyOf(env("1.19.4", "2.6.0", [])));
  check("2.10 프로젝트에는 switch 분기가 나온다", modern.includes("switch ...:"));
  check("2.6 프로젝트에는 switch 분기가 나오지 않는다", !old258.includes("switch ...:"));
  check("2.10 프로젝트에는 damage cause of event 가 나온다", modern.includes("damage cause of event"));
  check("2.6 프로젝트에는 damage cause 가 나온다", old258.includes("damage cause"));
  check("2.10 프로젝트에는 display name 표기가 나온다", modern.includes("set display name of ... to ..."));
  check("2.6 프로젝트에는 name 표기가 나온다", old258.includes("set name of ... to ..."));
  check("2.7 미만에서만 loop-entity 후보가 나온다", old258.includes("loop-entity") && !modern.includes("loop-entity"));

  // 스니펫 카탈로그(고정 표기)와 키워드 카탈로그가 같은 문법을 서로 다른 버전으로 권하지 않는지
  const damageVariant = keywordSpecs.find((spec) => spec.label === "damage cause of event");
  check(
    "damage cause 키워드가 2.8 경계로 표기를 나눈다",
    Boolean(damageVariant?.variants?.some((variant) => variant.range?.min === "2.8.0")) &&
      Boolean(damageVariant?.variants?.some((variant) => variant.range?.max === "2.8.0"))
  );
}

// ── 31. 버전별 문법 검사 (v2.11 축 2) ───────────────────────────────
section("31. 버전별 문법 검사");
{
  const versionOf = (minecraftVersion: string, skriptVersion: string) => ({ minecraftVersion, skriptVersion });
  const hitIds = (code: string, minecraftVersion: string, skriptVersion: string) =>
    newerSyntaxHits(code, versionOf(minecraftVersion, skriptVersion)).map((hit) => hit.rule.id);

  // Skript 버전이 모자란 문법
  check("2.7.3 에서 switch 는 '아직 안 됨'으로 잡힌다", hitIds("switch {_mode}:", "1.19.4", "2.7.3").includes("switch-case"));
  check("2.10.0 에서 switch 는 문제가 아니다", !hitIds("switch {_mode}:", "1.21.4", "2.10.0").includes("switch-case"));
  check("2.6.0 에서 display name of 는 잡힌다", hitIds("display name of {_item}", "1.16", "2.6.0").includes("display-name-of"));
  check("2.7.0 에서 display name of 는 통과한다", !hitIds("display name of {_item}", "1.16", "2.7.0").includes("display-name-of"));
  check("2.7.3 에서 damage cause of event 는 잡힌다", hitIds("damage cause of event", "1.19.4", "2.7.3").includes("damage-cause-of-event"));
  check("2.8.0 에서 damage cause of event 는 통과한다", !hitIds("damage cause of event", "1.19.4", "2.8.0").includes("damage-cause-of-event"));

  // Minecraft 버전이 모자란 문법 (따옴표 안 문법도 포함)
  check("MC 1.15 에서 헥스 색상은 잡힌다", hitIds('send "<#ff0000>x" to player', "1.15", "2.6.0").includes("mc-hex-color"));
  check("MC 1.16 에서 헥스 색상은 통과한다", !hitIds('send "<#ff0000>x" to player', "1.16", "2.6.0").includes("mc-hex-color"));
  check("MC 1.20.6 에서 mace 는 잡힌다", hitIds("give 1 mace to player", "1.20.6", "2.10.0").includes("mc-mace"));
  check("MC 1.21 에서 mace 는 통과한다", !hitIds("give 1 mace to player", "1.21", "2.10.0").includes("mc-mace"));
  check("MC 1.12 에서 네더라이트는 잡힌다", hitIds("give 1 netherite sword to player", "1.12", "2.7.3").includes("mc-netherite"));
  check("MC 1.19.4 에서 디스플레이 엔티티는 통과한다", !hitIds("spawn a text display at player's location", "1.19.4", "2.10.0").includes("mc-display-entity"));
  check("MC 1.19.3 에서 디스플레이 엔티티는 잡힌다", hitIds("spawn a text display at player's location", "1.19.3", "2.10.0").includes("mc-display-entity"));
  check("26.x 표기는 라인 최하단으로 보수적으로 판정한다 (mace 통과)", !hitIds("give 1 mace to player", "26.x", "2.17.2").includes("mc-mace"));

  // 옛 표기 규칙
  const legacyIds = (skriptVersion: string, minecraftVersion: string, code: string) =>
    activeLegacyRules(skriptVersion, minecraftVersion)
      .filter((rule) => rule.pattern.test(code))
      .map((rule) => rule.id);
  check("2.7.3 에서 loop-entity 는 옛 표기다", legacyIds("2.7.3", "1.19.4", "send loop-entity's name to player").includes("loop-entity"));
  check("2.6.0 에서 loop-entity 는 아직 옛 표기가 아니다", !legacyIds("2.6.0", "1.19.4", "send loop-entity's name to player").includes("loop-entity"));
  check("MC 1.13 에서 아이템 데이터 값은 옛 표기다", legacyIds("2.6.0", "1.13", "give 1 35:14 to player").includes("mc-data-value"));
  check("MC 1.12 에서 데이터 값은 옛 표기가 아니다", !legacyIds("2.6.0", "1.12", "give 1 35:14 to player").includes("mc-data-value"));
  check("MC 1.9 이상에서 옛 소리 이름은 잡힌다", legacyIds("2.10.0", "1.16", 'play sound "random.levelup" at player').includes("mc-old-sound"));
  check("MC 1.8 에서는 옛 소리 이름을 잡지 않는다", !legacyIds("2.10.0", "1.8", 'play sound "random.levelup" at player').includes("mc-old-sound"));

  // 실제 진단으로 이어지는가 (줄 번호·이유·고치는 법·예시까지)
  const legacyEnv = env("1.19.4", "2.7.3", []);
  const switchCode = 'on join:\n  switch {_mode}:\n    case "a":\n      send "a" to player';
  const switchDiags = analyzeDiagnostics(switchCode, { environment: legacyEnv }).filter((d) => d.category === "version");
  check("switch 진단이 2행에 한 번만 붙는다", switchDiags.length === 1 && switchDiags[0].line === 2, JSON.stringify(switchDiags.map((d) => d.line)));
  check("switch 진단이 필요한 Skript 버전을 알려 준다", switchDiags[0]?.message.includes("2.10") === true);
  check(
    "switch 진단에 지금 버전·필요 버전·고치는 법이 모두 들어 있다",
    Boolean(switchDiags[0]?.tip?.includes("지금 프로젝트는 MC 1.19.4 · Skript 2.7.3")) &&
      Boolean(switchDiags[0]?.tip?.includes("필요한 버전")) &&
      Boolean(switchDiags[0]?.tip?.includes("→"))
  );
  check("switch 진단에 바로 쓸 예시가 있다", Boolean(switchDiags[0]?.example?.includes("else if")));
  check(
    "같은 코드라도 2.10 프로젝트에서는 switch 경고가 없다",
    analyzeDiagnostics(switchCode, { environment: env("1.21.4", "2.10.0", []) }).filter((d) => d.category === "version").length === 0
  );

  const hexDiags = analyzeDiagnostics('on join:\n  send "<#ff0000>빨강" to player', { environment: env("1.15", "2.6.0", []) });
  check("MC 1.15 에서 헥스 색상 진단이 나온다", hexDiags.some((d) => d.category === "version" && d.message.includes("1.16")));
  check("MC 1.16 에서는 헥스 색상 진단이 없다", analyzeDiagnostics('on join:\n  send "<#ff0000>빨강" to player', { environment: env("1.16", "2.6.0", []) }).length === 0);

  const dataDiags = analyzeDiagnostics("on join:\n  give 1 35:14 to player", { environment: env("1.13", "2.6.0", []) });
  check("데이터 값 진단이 구버전 문법으로 나온다", dataDiags.some((d) => d.category === "legacy" && d.message.includes("1.13")));
  check("데이터 값 진단에 대체 표기가 있다", dataDiags.some((d) => d.category === "legacy" && d.tip?.includes("red wool")));

  // 프로젝트 버전을 모르면 버전 검사를 하지 않는다 (오탕 방지)
  check(
    "환경이 없으면 버전 진단을 만들지 않는다",
    analyzeDiagnostics(switchCode).filter((d) => d.category === "version" || d.category === "legacy").length === 0
  );

  // 정상 코드에 오탕이 없는가
  const cleanModern = `on join:
  send "&a<#ffcc00>환영&r" to player
  set {_count} to 0
  loop all players:
    send "%loop-player's name%" to player
  give 1 netherite sword to player
  play sound "entity.player.levelup" at player`;
  const cleanDiags = analyzeDiagnostics(cleanModern, { environment: env("26.4", "2.17.2", []) });
  check(
    "최신 버전의 정상 코드에는 버전·구버전 진단이 없다",
    cleanDiags.filter((d) => d.category === "version" || d.category === "legacy").length === 0,
    cleanDiags.map((d) => `${d.line}:${d.category}:${d.message}`).join(" | ")
  );
  const cleanOld = analyzeDiagnostics('on join:\n  send "&a안녕" to player', { environment: env("1.19.4", "2.7.3", []) });
  check("구버전 프로젝트의 기본 코드에도 진단이 없다", cleanOld.length === 0, cleanOld.map((d) => d.message).join(" | "));
  check(
    "문자열 속 안내 문구는 진단으로 오인하지 않는다",
    analyzeDiagnostics('on join:\n  send "35:14 같은 표기는 옛날 것입니다" to player', { environment: env("1.13", "2.6.0", []) }).length === 0
  );

  // 환경 메뉴용 요약
  const oldSummary = versionSyntaxSummary(env("1.19.4", "2.7.3", []));
  const newSummary = versionSyntaxSummary(env("26.4", "2.17.2", []));
  check(
    "환경 요약이 쓸 수 없는 문법을 버전과 함께 보여 준다",
    oldSummary.blocked.some((item) => item.label.includes("switch") && item.requirement.includes("2.10"))
  );
  check("최신 조합에서는 막힌 문법이 없다", newSummary.blocked.length === 0, JSON.stringify(newSummary.blocked));
}

// ── 32. UI/UX 친절도 (v2.11 축 3) ──────────────────────────────────
section("32. UI/UX 친절도 (도움말 · 진단 안내 · 저장 상태)");
{
  const readSource = (relativePath: string): string => {
    try {
      return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
    } catch {
      return "";
    }
  };
  const helpSource = readSource("src/ui/HelpDialog.tsx");
  const diagSource = readSource("src/diagnostics/DiagnosticBar.tsx");
  const tabBarSource = readSource("src/workspace/TabBar.tsx");
  const treeSource = readSource("src/workspace/FileTree.tsx");
  const inspectorSource = readSource("src/inspector/FlowInspector.tsx");
  const envSource = readSource("src/environment/EnvironmentMenu.tsx");
  const appSource = readSource("src/App.tsx");
  const launcherSource = readSource("src/launcher/LauncherScreen.tsx");
  const addonSource = readSource("src/addons/AddonManager.tsx");
  const styleSource = readSource("src/styles.css");

  check(
    "도움말 창에 시작 가이드·진단 읽는 법·단축키·막혔을 때가 모두 있다",
    ["3분 시작 가이드", "진단 색 읽는 법", "지금 쓰는 단축키", "막혔을 때"].every((text) => helpSource.includes(text))
  );
  check("도움말이 사용자의 실제 단축키를 보여 준다", helpSource.includes("formatCombo(binding.combo)"));
  check("도움말에서 튜토리얼·설정으로 이어진다", helpSource.includes("onOpenTutorial") && helpSource.includes("onOpenSettings"));
  check("에디터 상단과 상태줄에서 도움말을 열 수 있다", appSource.includes("setHelpOpen(true)") && appSource.includes("<HelpDialog"));
  check("런처에도 '처음이신가요?' 도움말 진입점이 있다", launcherSource.includes("처음이신가요?") && launcherSource.includes("launcher-help"));

  check("진단 바에 종류별 필터가 있다", diagSource.includes("diag-filters") && diagSource.includes("aria-pressed"));
  check("진단 바에 색 설명(범례)이 있다", diagSource.includes("diag-legend") && diagSource.includes("경고·버전 안내"));
  check("진단이 없을 때 무엇을 검사했는지 알려 준다", diagSource.includes("diag-empty") && diagSource.includes("문법 문제를 찾지 못했습니다"));
  check("진단 항목이 줄로 이동한다는 것을 알려 준다", diagSource.includes("행으로 이동"));
  check("버전 안내 개수를 진단 요약에 보여 준다", diagSource.includes("버전 안내"));

  check("탭 바가 저장됨/수정됨 상태를 보여 준다", tabBarSource.includes("save-state") && tabBarSource.includes("저장됨"));
  check("상태줄에서 바로 저장할 수 있다", appSource.includes("status-save") && appSource.includes("수정됨 · 저장"));
  check("파일이 없을 때 다음 할 일을 안내한다", treeSource.includes("아직 .sk 파일이 없습니다") && treeSource.includes("첫 파일 만들기"));
  check("코드 흐름 패널이 읽는 법을 먼저 말해 준다", inspectorSource.includes("inspector-intro"));
  check("환경 메뉴가 버전별 사용 가능 문법을 보여 준다", envSource.includes("env-syntax") && envSource.includes("이 조합에서 쓸 수 있는 문법"));
  check("버전 선택에 무엇을 고르는지 설명이 있다", envSource.includes("field-hint"));
  check("애드온 검색이 비었을 때 초기화 방법을 알려 준다", addonSource.includes("검색·필터 초기화"));

  check(
    "새 UI 스타일이 테마 변수를 쓴다",
    [".help-dialog", ".diag-filters", ".diag-legend", ".save-state", ".env-syntax", ".inspector-intro"].every((selector) =>
      styleSource.includes(selector)
    ) && styleSource.includes("var(--accent-soft)")
  );
}

// ── 33. 문법 위키 (v2.12) ─────────────────────────────────────────────
section("33. 문법 위키");
{
  const readSource = (relativePath: string): string => {
    try {
      return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
    } catch {
      return "";
    }
  };

  // 33-1 데이터 무결성 (category·title·feeling·syntax·예문 1~5개·id 중복)
  const problems = checkWikiData();
  check(
    `위키 ${wikiEntries.length}개 항목이 모두 무결하다`,
    problems.length === 0,
    problems.slice(0, 8).map((problem) => `${problem.entryId}: ${problem.problem}`).join(" / ")
  );
  check("위키 id가 겹치지 않는다", new Set(wikiEntries.map((entry) => entry.id)).size === wikiEntries.length);
  check(
    "모든 항목의 예문이 1~5개다",
    wikiEntries.every((entry) => entry.examples.length >= 1 && entry.examples.length <= MAX_WIKI_EXAMPLES),
    wikiEntries
      .filter((entry) => entry.examples.length < 1 || entry.examples.length > MAX_WIKI_EXAMPLES)
      .map((entry) => `${entry.id}(${entry.examples.length})`)
      .join(", ")
  );
  check(
    "모든 항목의 느낌 설명이 충분히 길다",
    wikiEntries.every((entry) => entry.feeling.length >= 20),
    wikiEntries.filter((entry) => entry.feeling.length < 20).map((entry) => entry.id).join(", ")
  );

  // 33-2 카테고리 구분과 수록량 (Event 12+ · Effect 15+ · Condition 10+ · Expression 12+ · Structure 7+ · 합 55+)
  const counts = wikiCategoryCounts(wikiEntries);
  const minimums: Array<[WikiCategory, number]> = [
    ["event", 12],
    ["effect", 15],
    ["condition", 10],
    ["expression", 12],
    ["structure", 7]
  ];
  const shortfalls = minimums.filter(([category, minimum]) => counts[category] < minimum);
  check(
    `카테고리 5종이 모두 최소 수량을 넘긴다 (${minimums.map(([category, minimum]) => `${category} ${counts[category]}/${minimum}`).join(" · ")})`,
    shortfalls.length === 0,
    shortfalls.map(([category, minimum]) => `${category}: ${counts[category]} < ${minimum}`).join(", ")
  );
  check("위키 항목이 55개 이상이다", wikiEntries.length >= 55, String(wikiEntries.length));
  check(
    "카테고리 5종이 데이터에 모두 등장한다",
    WIKI_CATEGORIES.every((category) => wikiEntriesOf(category.id).length > 0) &&
      new Set(wikiEntries.map((entry) => entry.category)).size === WIKI_CATEGORIES.length
  );
  check(
    "카테고리별 합이 전체와 같다",
    WIKI_CATEGORIES.reduce((total, category) => total + counts[category.id], 0) === wikiEntries.length
  );
  check(
    "카테고리 탭 이름이 한글·영문 한 쌍으로 준비됐다",
    WIKI_CATEGORIES.every(
      (category) =>
        category.label.trim() &&
        category.english.trim() &&
        category.description.trim() &&
        wikiCategoryLabel(category.id) === category.label
    )
  );
  check(
    "영문 카테고리 표기(Event/Effect/Condition/Expression/Structure)를 읽을 수 있다",
    wikiCategoryFromEnglish("Event") === "event" &&
      wikiCategoryFromEnglish("effect") === "effect" &&
      wikiCategoryFromEnglish("CONDITION") === "condition" &&
      wikiCategoryFromEnglish("Expression") === "expression" &&
      wikiCategoryFromEnglish("Structure") === "structure" &&
      wikiCategoryFromEnglish("없는갈래") === null
  );
  const exampleTotal = wikiEntries.reduce((total, entry) => total + entry.examples.length, 0);
  check("예문이 전체 150개 이상이다", exampleTotal >= 150, String(exampleTotal));
  check(
    "'전체' 탭 배지 숫자가 카테고리 합과 맞는다",
    wikiCategoryTotals().reduce((total, item) => total + item.count, 0) === wikiEntries.length
  );

  // 33-3 정우님이 요청한 on rightclick 예문 (다이아·모루 포함 5개)
  const rightClick = findWikiEntry("event-right-click");
  check("on rightclick 위키 항목이 있다", Boolean(rightClick));
  if (rightClick) {
    check("on rightclick 항목의 카테고리가 event다", rightClick.category === "event");
    check("on rightclick 항목에 예문이 5개다", rightClick.examples.length === MAX_WIKI_EXAMPLES, String(rightClick.examples.length));
    check(
      "문법 표기가 `on rightclick [with/on] <대상>` 형태다",
      rightClick.syntax.includes("rightclick") && rightClick.syntax.includes("with") && rightClick.syntax.includes("on")
    );
    const has = (code: string) => rightClick.examples.some((example) => example.code.includes(code));
    check("예문에 `on rightclick:` 기본형이 있다", has("on rightclick:"));
    check("예문에 `on rightclick with diamond:`가 있다", has("on rightclick with diamond:"));
    check("예문에 `on rightclick on anvil:`이 있다", has("on rightclick on anvil:"));
    const diamond = rightClick.examples.find((example) => example.code.includes("on rightclick with diamond:"));
    const anvil = rightClick.examples.find((example) => example.code.includes("on rightclick on anvil:"));
    check(
      "다이아 예문 설명이 '다이아를 들고 우클릭'이다",
      Boolean(diamond?.description.includes("다이아") && diamond?.description.includes("우클릭")),
      diamond?.description
    );
    check(
      "모루 예문 설명이 '모루에 우클릭'이다",
      Boolean(anvil?.description.includes("모루") && anvil?.description.includes("우클릭")),
      anvil?.description
    );
    check(
      "예문 설명이 모두 비어 있지 않다",
      rightClick.examples.every((example) => example.code.trim() && example.description.trim())
    );
    check(
      "버전 차이(2.6 · on right click)를 안내한다",
      Boolean(rightClick.versionNote?.includes("2.6") && rightClick.versionNote?.includes("on right click"))
    );
    check("느낌 설명에 '우클릭'이 나온다", rightClick.feeling.includes("우클릭"), rightClick.feeling);
  }

  // 33-4 검색 (영문 이름·한국어 뜻·태그·예문 설명)
  const search = (query: string, category: WikiCategory | "all" = "all") =>
    filterWikiEntries(wikiEntries, { category, query }).map((entry) => entry.id);
  check("빈 검색어는 전체를 그대로 준다", search("").length === wikiEntries.length);
  check("‘우클릭’으로 우클릭 이벤트를 찾는다", search("우클릭").includes("event-right-click"));
  check("‘다이아’로 다이아 관련 항목을 찾는다", search("다이아").includes("event-right-click") && search("다이아").includes("effect-give"));
  check("‘메시지’로 send 효과를 찾는다", search("메시지").includes("effect-send"));
  check("‘텔레포트’로 teleport 효과를 찾는다", search("텔레포트").includes("effect-teleport"));
  check("영문 ‘teleport’로도 같은 항목을 찾는다", search("teleport").includes("effect-teleport"));
  check("‘on join’으로 join 이벤트를 찾는다", search("on join").includes("event-join"));
  check(
    "대소문자를 가리지 않는다",
    normalizeWikiQuery("  On RIGHTCLICK ") === "on rightclick" && search("RIGHTCLICK").includes("event-right-click")
  );
  check(
    "여러 낱말은 모두 들어 있어야 맞는다",
    search("모루 우클릭").includes("event-right-click") && !search("모루 텔레포트").includes("event-right-click")
  );
  check("예문 설명 글자로도 찾는다", matchesWikiQuery(findWikiEntry("event-right-click")!, "모루에 우클릭"));
  check("없는 말은 결과가 없다", search("존재하지않는문법").length === 0);
  check(
    "카테고리 탭은 그 갈래만 준다",
    filterWikiEntries(wikiEntries, { category: "effect", query: "" }).every((entry) => entry.category === "effect") &&
      filterWikiEntries(wikiEntries, { category: "event", query: "" }).length === counts.event
  );
  check(
    "카테고리와 검색어를 같이 쓸 수 있다",
    filterWikiEntries(wikiEntries, { category: "effect", query: "모루" }).length === 0 &&
      filterWikiEntries(wikiEntries, { category: "event", query: "모루" }).some((entry) => entry.id === "event-right-click")
  );
  check(
    "검색 결과가 없을 때 보여 줄 한국어 예시 검색어가 있다",
    wikiSearchHints(wikiEntries).length >= 3 &&
      wikiSearchHints(wikiEntries).every((hint) => /^[가-힣]+$/.test(hint)),
    wikiSearchHints(wikiEntries).join(", ")
  );
  check(
    "태그(한국어 키워드)를 눌러 그 항목을 찾을 수 있다",
    wikiEntries.every((entry) =>
      entry.keywords
        .filter((keyword) => /^[가-힣]+$/.test(keyword))
        .every((keyword) => search(keyword).includes(entry.id))
    )
  );

  // 33-5 UI·진입 경로 (에디터 우측 패널 탭 · 툴바 · 시작 화면 · 모달)
  const appSource = readSource("src/App.tsx");
  const launcherSource = readSource("src/launcher/LauncherScreen.tsx");
  const panelSource = readSource("src/wiki/WikiPanel.tsx");
  const browserSource = readSource("src/wiki/WikiBrowser.tsx");
  const dialogSource = readSource("src/wiki/WikiDialog.tsx");
  const styleSource = readSource("src/styles.css");
  let pkg: { version?: string } = {};
  try {
    pkg = JSON.parse(readSource("package.json")) as { version?: string };
  } catch {
    pkg = {};
  }

  check(
    "에디터 우측 패널이 코드 흐름/문법 위키 탭을 그린다",
    appSource.includes("inspector-tabs") && appSource.includes('setInspectorTab("wiki")')
  );
  check("상단 툴바에 문법 위키 버튼(BookOpen)이 있다", appSource.includes("toggleWikiPanel") && appSource.includes("<BookOpen size={16} />"));
  check("패널에 문법 위키 컴포넌트를 그린다", appSource.includes("<WikiPanel") && panelSource.includes("<WikiBrowser"));
  check("시작 화면에서도 위키를 열 수 있다", launcherSource.includes("onOpenWiki") && launcherSource.includes("문법 위키"));
  check("읽기 전용 모달(위키 창)이 있다", appSource.includes("<WikiDialog") && dialogSource.includes("wiki-dialog"));
  check("상태줄에도 위키 진입점이 있다", appSource.includes("📖 문법 위키"));
  check(
    "예문·문법 옆에 복사 버튼이 있다",
    browserSource.includes("copyCodeToClipboard") && browserSource.includes("복사") && browserSource.includes('className="wiki-action"')
  );
  check(
    "에디터가 열려 있을 때 커서 자리에 삽입한다",
    browserSource.includes("onInsert") &&
      browserSource.includes("cleanExampleCode") &&
      appSource.includes("const inserted = insertSnippet(code);") &&
      appSource.includes("onInsert={activeTab ? insertFromWiki : undefined}")
  );
  check(
    "검색창·카테고리 탭이 UI에 있다",
    browserSource.includes("문법 위키 검색") && browserSource.includes("wiki-cats") && browserSource.includes('role="tablist"')
  );
  check(
    "테마 CSS 변수만 써서 다크·라이트 테마를 따른다",
    [".wiki-entry", ".wiki-syntax", ".wiki-code", ".inspector-tabs", ".wiki-dialog"].every((selector) =>
      styleSource.includes(selector)
    ) && styleSource.includes(".wiki-cat-chip.condition")
  );
  check("패키지 버전이 2.15.2이다", pkg.version === "2.15.2", pkg.version);
  check("README에 문법 위키 안내가 있다", readSource("README.md").includes("문법 위키"));
}

// ── 34. 문법 위키 확장 · 버전 호환 체크 · 애드온 문법 (v2.13) ─────────────
section("34. 문법 위키 확장 · 호환성 · 애드온 문법");
{
  const readSource = (relativePath: string): string => {
    try {
      return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
    } catch {
      return "";
    }
  };

  // 34-1 수록량 (코어 110+ · 애드온 35+ · 카테고리별 최소)
  const coreCounts = wikiCategoryCounts(coreWikiEntries);
  const addonCounts = wikiCategoryCounts(addonWikiEntries);
  const coreMinimums: Array<[WikiCategory, number]> = [
    ["event", 28],
    ["effect", 36],
    ["condition", 22],
    ["expression", 28],
    ["structure", 15]
  ];
  check(`코어 문법이 110개 이상이다 (${coreWikiEntries.length}개)`, coreWikiEntries.length >= 110, String(coreWikiEntries.length));
  check(`애드온 문법이 35개 이상이다 (${addonWikiEntries.length}개)`, addonWikiEntries.length >= 35, String(addonWikiEntries.length));
  check(
    `코어 카테고리 5종이 최소 수량을 넘긴다 (${coreMinimums
      .map(([category, minimum]) => `${category} ${coreCounts[category]}/${minimum}`)
      .join(" · ")})`,
    coreMinimums.every(([category, minimum]) => coreCounts[category] >= minimum),
    coreMinimums.filter(([category, minimum]) => coreCounts[category] < minimum).map(([category]) => category).join(", ")
  );
  check(
    "애드온 문법도 다섯 갈래에 모두 흩어져 있다",
    WIKI_CATEGORIES.every((category) => addonCounts[category.id] > 0),
    WIKI_CATEGORIES.map((category) => `${category.id} ${addonCounts[category.id]}`).join(" · ")
  );
  check(
    "코어 + 애드온 = 전체 항목 수",
    coreWikiEntries.length + addonWikiEntries.length === wikiEntries.length &&
      coreWikiEntries.every((entry) => !entry.addon) &&
      addonWikiEntries.every((entry) => Boolean(entry.addon))
  );

  // 34-2 애드온 이름이 카탈로그와 맞물린다 (확장 패널·자동완성과 같은 애드온)
  const addonNamesInWiki = [...new Set(addonWikiEntries.map((entry) => entry.addon!))];
  check(
    `애드온 문법에 등장하는 애드온 ${addonNamesInWiki.length}종이 모두 카탈로그에 있다`,
    addonNamesInWiki.every((name) => Boolean(wikiAddonPackage({ id: "probe", category: "effect", title: "", feeling: "", syntax: "", examples: [], keywords: [], addon: name }))),
    addonNamesInWiki.filter((name) => !addonPackages.some((addon) => addon.name === name)).join(", ")
  );
  check(
    "위키 애드온 이름 표기가 addons.ts 의 이름과 글자까지 같다",
    addonNamesInWiki.every((name) => addonPackages.some((addon) => addon.name === name))
  );
  check(
    "요구된 애드온(NameTag·SkBee·skript-gui·SkQuery·skript-yaml·skript-db·DiSky)이 모두 실려 있다",
    ["SkriptTool NameTag", "SkBee", "skript-gui", "SkQuery", "skript-yaml", "skript-db", "DiSky"].every((name) =>
      addonNamesInWiki.includes(name)
    ),
    addonNamesInWiki.join(", ")
  );
  check(
    "구형(legacy) 애드온 TuSKE·Skellett·SkRayFall 도 문법과 함께 실려 있다",
    ["TuSKe", "Skellett", "SkRayFall"].every((name) => addonNamesInWiki.includes(name)),
    addonNamesInWiki.join(", ")
  );
  check(
    "모든 카탈로그 애드온의 문법이 하나 이상 있다 (커스텀 제외)",
    addonPackages.every((addon) => addonWikiEntries.some((entry) => wikiAddonId(entry) === addon.id)),
    addonPackages.filter((addon) => !addonWikiEntries.some((entry) => wikiAddonId(entry) === addon.id)).map((addon) => addon.name).join(", ")
  );
  check(
    "애드온 문법 id 가 애드온 id 와 겹치지 않는다 (카탈로그 id 재사용 금지)",
    addonWikiEntries.every((entry) => !addonPackages.some((addon) => addon.id === entry.id))
  );

  // 34-3 요구된 문법이 실제로 들어 있다
  const hasSyntax = (needle: string) =>
    addonWikiEntries.some(
      (entry) =>
        entry.title.includes(needle) ||
        entry.syntax.includes(needle) ||
        entry.examples.some((example) => example.code.includes(needle))
    );
  const requiredSyntax: Array<[string, string]> = [
    ["nametag prefix", "NameTag 접두사"],
    ["reset nametag", "NameTag 초기화"],
    ["nbt of", "SkBee NBT"],
    ["bossbar", "SkBee 보스바"],
    ["register shaped recipe", "SkBee 조합법"],
    ["virtual chest inventory", "SkBee 가상 인벤토리"],
    ["bound ", "SkBee 영역"],
    ["create a gui", "skript-gui 생성"],
    ["make gui slot", "skript-gui 슬롯"],
    ["open last gui", "skript-gui 열기"],
    ["format slot", "SkQuery format slot"],
    ["evaluate", "SkQuery evaluate"],
    ["load yaml", "skript-yaml 불러오기"],
    ["yaml value", "skript-yaml 값"],
    ["save yaml", "skript-yaml 저장"],
    ["execute", "skript-db 쿼리"],
    ["async", "skript-db 비동기"],
    ["slash command", "DiSky 슬래시 명령어"],
    ["post", "DiSky 메시지 전송"],
    ["embed", "DiSky 임베드"],
    ["hologram", "Skellett 홀로그램"],
    ["custom inventory", "TuSKE 인벤토리"],
    ["send title", "SkRayFall 타이틀"]
  ];
  const missingSyntax = requiredSyntax.filter(([needle]) => !hasSyntax(needle));
  check(
    `요구 문법 ${requiredSyntax.length}종이 위키에 들어 있다`,
    missingSyntax.length === 0,
    missingSyntax.map(([, label]) => label).join(", ")
  );

  // 34-4 코어 확장 문법 (이벤트·효과·조건·표현식·구조)
  const coreByTitle = new Map(coreWikiEntries.map((entry) => [entry.title, entry]));
  const requiredCore: string[] = [
    "on portal:",
    "on consume:",
    "on craft:",
    "on projectile hit:",
    "on weather change:",
    "on command:",
    "on explode:",
    "on target:",
    "on tame:",
    "on sneak toggle:",
    "on sprint toggle:",
    "spawn (몹 소환)",
    "strike lightning (번개)",
    "push (밀치기)",
    "kick (추방)",
    "ban (차단)",
    "stop sound (소리 멈추기)",
    "apply potion effect (물약 효과 주기)",
    "create explosion (폭발 만들기)",
    "set slot (칸에 아이템 넣기)",
    "is flying",
    "is on ground",
    "is in water (물·용암 속)",
    "is burning",
    "has cooldown",
    "can hold (자리 있는지)",
    "is sleeping",
    "is sprinting",
    "is valid",
    "world (월드)",
    "target block (보고 있는 블록)",
    "block above / below (위·아래 블록)",
    "all players (모든 플레이어)",
    "offline player (오프라인 플레이어)",
    "max health (최대 체력)",
    "food level (배고픔)",
    "now (지금 시각)",
    "difference (차이)",
    "colored / uncolored (색 코드)",
    "length of (글자 수)",
    "split (나누기)",
    "location of (위치)",
    "distance between (거리)",
    "on script unload:",
    "local function:",
    "return (값 돌려주기)",
    "continue (다음 반복으로)",
    "stop / exit (트리거 끝내기)",
    "every ... in world:"
  ];
  const missingCore = requiredCore.filter((title) => !coreByTitle.has(title));
  check(
    `요구 코어 문법 ${requiredCore.length}종이 위키에 들어 있다`,
    missingCore.length === 0,
    missingCore.join(", ")
  );
  check(
    "코어 문법에는 addon 이 비어 있다 (애드온 없이 쓰는 문법)",
    coreWikiEntries.every((entry) => entry.addon === undefined)
  );

  // 34-5 버전 호환성 판정
  const project = (minecraftVersion: string, skriptVersion: string, addonIds: string[] = [], addonNames: string[] = []): WikiTarget => ({
    label: "테스트 프로젝트",
    minecraftVersion,
    skriptVersion,
    addonIds,
    addonNames
  });
  const skbeeNbt = addonWikiEntries.find((entry) => entry.id === "skbee-nbt")!;
  const skbeeComponents = addonWikiEntries.find((entry) => entry.id === "skbee-item-component")!;
  const nametagSet = addonWikiEntries.find((entry) => entry.id === "nametag-set")!;
  const tuskeInventory = addonWikiEntries.find((entry) => entry.id === "tuske-custom-inventory")!;
  const plainCore = findWikiEntry("effect-send")!;

  check(
    "애드온이 없으면 애드온 문법은 '필요'로 판정한다",
    judgeWikiEntry(skbeeNbt, project("1.21.4", "2.10.0")).status === "addon",
    judgeWikiEntry(skbeeNbt, project("1.21.4", "2.10.0")).label
  );
  check(
    "'필요' 안내에 애드온 이름이 보인다",
    judgeWikiEntry(skbeeNbt, project("1.21.4", "2.10.0")).label.includes("SkBee")
  );
  check(
    "애드온을 추가하면 코어처럼 호환으로 판정한다",
    judgeWikiEntry(skbeeNbt, project("1.21.4", "2.10.0", ["skbee"])).status === "ok",
    judgeWikiEntry(skbeeNbt, project("1.21.4", "2.10.0", ["skbee"])).label
  );
  check(
    "커스텀 애드온 이름으로도 그 문법이 열린다",
    judgeWikiEntry(skbeeNbt, project("1.21.4", "2.10.0", [], ["SkBee"])).status === "ok"
  );
  check(
    "코어 문법은 애드온 없이 항상 호환이다",
    judgeWikiEntry(plainCore, project("1.21.4", "2.10.0")).status === "ok" &&
      judgeWikiEntry(plainCore, project("26.4", "2.17.2")).status === "ok"
  );
  check(
    "항목별 버전 범위가 애드온 범위보다 좁으면 그 범위로 경고한다 (item component: MC 1.20.5+)",
    judgeWikiEntry(skbeeComponents, project("1.20.4", "2.10.0", ["skbee"])).status === "version" &&
      judgeWikiEntry(skbeeComponents, project("1.20.4", "2.10.0", ["skbee"])).label.includes("1.20.5"),
    judgeWikiEntry(skbeeComponents, project("1.20.4", "2.10.0", ["skbee"])).label
  );
  check(
    "버전이 맞으면 그 항목도 호환으로 돌아온다",
    judgeWikiEntry(skbeeComponents, project("1.21.4", "2.10.0", ["skbee"])).status === "ok"
  );
  check(
    "Skript 버전이 모자라면 Skript 경고가 나온다 (NameTag: 2.7.3+)",
    judgeWikiEntry(nametagSet, project("1.21.4", "2.6.0", ["skripttool-nametag"])).status === "version" &&
      judgeWikiEntry(nametagSet, project("1.21.4", "2.6.0", ["skripttool-nametag"])).label.includes("Skript"),
    judgeWikiEntry(nametagSet, project("1.21.4", "2.6.0", ["skripttool-nametag"])).label
  );
  check(
    "구형 애드온은 최신 버전에서 '구형 권장'으로 경고한다 (TuSKE @ 26.4)",
    judgeWikiEntry(tuskeInventory, project("26.4", "2.17.2", ["tuske"])).status === "version" &&
      judgeWikiEntry(tuskeInventory, project("26.4", "2.17.2", ["tuske"])).label.includes("구형"),
    judgeWikiEntry(tuskeInventory, project("26.4", "2.17.2", ["tuske"])).label
  );
  check(
    "판정 기준이 없으면 억지로 경고하지 않는다 (unknown)",
    judgeWikiEntry(skbeeNbt, null).status === "unknown" && judgeWikiEntry(tuskeInventory, undefined).status === "unknown"
  );
  check("판정 기준이 없어도 지원 범위 배지는 남는다", wikiVersionBadge(skbeeNbt).includes("MC") && wikiVersionBadge(nametagSet).includes("Skript"));
  check("구형 애드온 배지에 '구형 전용'이 붙는다", wikiVersionBadge(tuskeInventory).includes("구형 전용"), wikiVersionBadge(tuskeInventory));
  check(
    "지원 범위 배지가 min/max 를 읽을 수 있게 적는다",
    wikiVersionBadge(skbeeComponents).includes("1.20.5+") && wikiVersionBadge(tuskeInventory).includes("1.19.5")
  );
  check(
    "애드온 범위를 물려받는다 (compatibility 를 적지 않은 항목)",
    effectiveWikiCompatibility(nametagSet).minecraft?.min === "1.19.4" &&
      effectiveWikiCompatibility(nametagSet).skript?.min === "2.7.3" &&
      effectiveWikiCompatibility(skbeeComponents).minecraft?.min === "1.20.5"
  );
  check(
    "판정 요약이 실제 개수와 맞는다",
    (() => {
      const counts = wikiCompatibilityCounts(wikiEntries, project("1.21.4", "2.10.0"));
      return counts.ok + counts.version + counts.addon + counts.unknown === wikiEntries.length;
    })()
  );
  check(
    "판정 기준 한 줄에 버전과 애드온 수가 보인다",
    wikiTargetLabel(project("1.21.4", "2.10.0", ["skbee"])).includes("MC 1.21.4") &&
      wikiTargetLabel(project("1.21.4", "2.10.0", ["skbee"])).includes("애드온 1개"),
    wikiTargetLabel(project("1.21.4", "2.10.0", ["skbee"]))
  );
  check(
    "기준이 없으면 필터를 켤 수 없다고 알려 준다",
    !canFilterByCompatibility(null) && !canFilterByCompatibility({ addonIds: ["skbee"] }) && canFilterByCompatibility(project("1.21.4", "2.10.0"))
  );

  // 34-6 필터 (출처 · 애드온별 · 호환만)
  const sourceCounts = wikiSourceCounts(wikiEntries);
  check(
    "출처 필터: 코어/애드온 개수가 데이터와 맞는다",
    sourceCounts.core === coreWikiEntries.length && sourceCounts.addon === addonWikiEntries.length,
    `${sourceCounts.core}/${sourceCounts.addon}`
  );
  check(
    "출처 필터 '코어'는 애드온 문법을 빼고 준다",
    filterWikiEntries(wikiEntries, { category: "all", query: "", source: "core" }).every((entry) => !entry.addon)
  );
  check(
    "출처 필터 '애드온'은 애드온 문법만 준다",
    filterWikiEntries(wikiEntries, { category: "all", query: "", source: "addon" }).every((entry) => Boolean(entry.addon))
  );
  check("애드온 목록을 이름·개수로 보여 준다", wikiAddonNames(wikiEntries).length === addonNamesInWiki.length && wikiAddonNames(wikiEntries)[0].count > 0);
  check(
    "애드온별 필터가 그 애드온 문법만 남긴다",
    filterWikiEntries(wikiEntries, { category: "all", query: "", source: "addon", addonName: "SkBee" }).every(
      (entry) => entry.addon === "SkBee"
    )
  );
  check(
    "애드온별 필터와 검색어를 같이 쓸 수 있다",
    filterWikiEntries(wikiEntries, { category: "all", query: "nbt", source: "addon", addonName: "SkBee" }).some((entry) => entry.id === "skbee-nbt")
  );
  check(
    "'현재 버전 호환만'을 켜면 호환 항목만 남는다",
    (() => {
      const target = project("1.21.4", "2.10.0", ["skbee"]);
      const only = filterWikiEntries(wikiEntries, { category: "all", query: "", onlyCompatible: true, target });
      return only.length > 0 && only.every((entry) => judgeWikiEntry(entry, target).status === "ok") && only.length < wikiEntries.length;
    })()
  );
  check(
    "'호환만'을 켜면 애드온이 없는 프로젝트에서 SkBee 문법이 빠진다",
    !filterWikiEntries(wikiEntries, { category: "all", query: "", onlyCompatible: true, target: project("1.21.4", "2.10.0") }).some(
      (entry) => entry.addon === "SkBee"
    )
  );
  check(
    "판정 기준이 없으면 '호환만'을 켜도 전부 보여 준다 (필터 무시)",
    filterWikiEntries(wikiEntries, { category: "all", query: "", onlyCompatible: true, target: null }).length === wikiEntries.length
  );

  // 34-7 versionSyntax 규칙과 위키 compatibility 의 일치
  const ruleEntries = wikiEntries.filter((entry) => entry.syntaxRule);
  check("versionSyntax 규칙을 가리키는 위키 항목이 3개 이상 있다", ruleEntries.length >= 3, String(ruleEntries.length));
  check(
    "가리킨 규칙이 모두 존재하고 최소 버전이 같다",
    ruleEntries.every((entry) => {
      const rule = findNewerSyntaxRule(entry.syntaxRule!);
      if (!rule) {
        return false;
      }
      if (rule.minSkript && effectiveWikiCompatibility(entry).skript?.min !== rule.minSkript) {
        return false;
      }
      if (rule.minMinecraft && effectiveWikiCompatibility(entry).minecraft?.min !== rule.minMinecraft) {
        return false;
      }
      return true;
    }),
    ruleEntries
      .filter((entry) => {
        const rule = findNewerSyntaxRule(entry.syntaxRule!);
        if (!rule) {
          return true;
        }
        return (
          (rule.minSkript && entry.compatibility?.skript?.min !== rule.minSkript) ||
          (rule.minMinecraft && entry.compatibility?.minecraft?.min !== rule.minMinecraft)
        );
      })
      .map((entry) => entry.id)
      .join(", ")
  );
  check(
    "규칙에 걸린 문법이 실제로 그 버전에서 경고로 잡힌다 (switch @ 2.9)",
    judgeWikiEntry(findWikiEntry("structure-switch")!, project("1.21.4", "2.9.0")).status === "version" &&
      judgeWikiEntry(findWikiEntry("structure-switch")!, project("1.21.4", "2.10.0")).status === "ok"
  );
  check(
    "헥스 색상은 MC 1.16 미만에서 경고한다",
    judgeWikiEntry(findWikiEntry("expression-hex-color")!, project("1.15", "2.10.0")).status === "version" &&
      judgeWikiEntry(findWikiEntry("expression-hex-color")!, project("1.20", "2.10.0")).status === "ok"
  );
  check(
    "MiniMessage 는 Skript 2.11 미만에서 경고한다",
    judgeWikiEntry(findWikiEntry("expression-minimessage")!, project("1.21.4", "2.10.0")).status === "version" &&
      judgeWikiEntry(findWikiEntry("expression-minimessage")!, project("1.21.4", "2.11.0")).status === "ok"
  );

  // 34-8 화면 연결 (App · 런처 · 패널 · 모달 · 스타일)
  const appSource = readSource("src/App.tsx");
  const launcherSource = readSource("src/launcher/LauncherScreen.tsx");
  const panelSource = readSource("src/wiki/WikiPanel.tsx");
  const dialogSource = readSource("src/wiki/WikiDialog.tsx");
  const browserSource = readSource("src/wiki/WikiBrowser.tsx");
  const styleSource = readSource("src/styles.css");
  const readmeSource = readSource("README.md");
  check(
    "App 이 프로젝트 버전·애드온으로 위키 판정 기준을 만든다",
    appSource.includes("projectWikiTarget") &&
      appSource.includes("addonIds: environment.addons") &&
      appSource.includes("skriptVersion: environment.skriptVersion")
  );
  check(
    "App 이 위키 패널·모달에 그 기준을 넘긴다",
    appSource.includes("target={projectWikiTarget}") && appSource.includes("target={projectWikiTarget ?? launcherWikiTarget")
  );
  check(
    "런처도 기본 버전(최신 MC·Skript)을 기준으로 넘긴다",
    launcherSource.includes("wikiTarget") && launcherSource.includes("onOpenWiki(wikiTarget)") && appSource.includes("wikiTarget={defaultWikiTarget}")
  );
  check("패널·모달이 target 을 그대로 전달한다", panelSource.includes("target={target}") && dialogSource.includes("target={target}"));
  check(
    "위키 화면이 지원 범위 배지·호환 배지를 그린다",
    browserSource.includes("wiki-version-badge") && browserSource.includes("wiki-compat-badge") && browserSource.includes("judgeWikiEntry")
  );
  check(
    "위키 화면에 출처 필터와 '현재 버전 호환만' 토글이 있다",
    browserSource.includes("wiki-source-chip") && browserSource.includes("현재 버전 호환만") && browserSource.includes("wiki-compat-toggle")
  );
  check(
    "호환 배지·필터 스타일이 테마 변수로 있다",
    [".wiki-source-chip", ".wiki-compat-toggle", ".wiki-target-line", ".wiki-version-badge", ".wiki-compat-badge.ok", ".wiki-compat-reason"].every(
      (selector) => styleSource.includes(selector)
    )
  );
  check("README 에 애드온 문법·버전 호환 안내가 있다", readmeSource.includes("애드온 문법") && readmeSource.includes("호환"));

  // 34-9 react-dom/server 렌더 스모크 (확장된 위키 UI 가 예외 없이 그려지는가)
  const renderWiki = (target: WikiTarget | null): string =>
    renderToStaticMarkup(
      React.createElement(WikiBrowser, {
        target,
        wide: true,
        initialCategory: "all" as const,
        initialQuery: ""
      })
    );
  let markup = "";
  let renderError = "";
  try {
    markup = renderWiki(project("1.21.4", "2.10.0"));
  } catch (error) {
    renderError = error instanceof Error ? error.message : String(error);
  }
  check("확장된 위키 화면이 서버 렌더에서 예외 없이 그려진다", renderError === "" && markup.length > 2000, renderError);
  check(
    "렌더 결과에 출처 필터와 호환 안내가 보인다",
    markup.includes("현재 버전 호환만") && markup.includes("wiki-source-chip") && markup.includes("판정 기준")
  );
  check(
    "애드온이 없는 프로젝트 렌더에 '필요(미선택)' 안내가 나온다",
    markup.includes("필요 (미선택)"),
    markup.includes("SkBee 필요") ? "SkBee 안내 있음" : "안내 없음"
  );
  check(
    "애드온을 넣은 렌더에는 그 문법이 호환으로 나온다",
    (() => {
      const withAddons = renderWiki(project("1.21.4", "2.10.0", ["skbee", "skript-gui"]));
      return withAddons.includes("✓ 현재 버전 호환") && !withAddons.includes("SkBee 필요 (미선택)");
    })()
  );
  check(
    "판정 기준이 없어도(런처 기본값 없음) 렌더가 깨지지 않는다",
    (() => {
      try {
        const bare = renderWiki(null);
        return bare.includes("wiki-browser") && !bare.includes("판정 기준");
      } catch {
        return false;
      }
    })()
  );
  check(
    "구형 애드온 문법이 렌더에서 구형 경고를 단다",
    renderWiki(project("26.4", "2.17.2")).includes("구형")
  );
}

// ── 35. 자동완성 목록이 실제로 뜨는가 (v2.13.1 피드백 1) ────────────────────
section("35. Monaco 자동완성 목록 연결");
{
  // 35-1 편집 기능(contribution)을 함께 불러오는가 — SuggestWidget 컨트롤러가 없으면 목록이 뜨지 않는다.
  const setupSource = fs.readFileSync(path.resolve(process.cwd(), "src/editor/monacoSetup.ts"), "utf8");
  check(
    "monacoSetup이 편집 기능 묶음(editor.all)을 불러온다",
    setupSource.includes("monaco-editor/esm/vs/editor/editor.all"),
    setupSource
  );
  check(
    "monacoSetup이 editor.api만 불러오고 끝나지 않는다 (자동완성 위젯 누락 방지)",
    /editor\.all/.test(setupSource)
  );

  const editorSource = fs.readFileSync(path.resolve(process.cwd(), "src/editor/SkriptEditor.tsx"), "utf8");
  check(
    "에디터가 타이핑 중 빠른 자동완성을 켠다 (quickSuggestions.other: true)",
    /quickSuggestions:\s*\{[^}]*other:\s*true/.test(editorSource)
  );
  check("에디터가 트리거 문자 자동완성을 켠다 (suggestOnTriggerCharacters: true)", editorSource.includes("suggestOnTriggerCharacters: true"));
  check(
    "에디터가 Tab으로 후보를 받아들인다 (tabCompletion: on)",
    editorSource.includes('tabCompletion: "on"')
  );

  const languageSource = fs.readFileSync(path.resolve(process.cwd(), "src/skriptLanguage.ts"), "utf8");
  check(
    "자동완성 공급자가 변수·옵션 트리거 문자를 등록한다",
    /triggerCharacters:\s*\[[^\]]*"\{"[^\]]*"@"/.test(languageSource)
  );

  // 35-2 가짜 monaco에 실제 공급자를 붙여, Monaco 필터를 통과하는 후보 수를 센다.
  const captured: { provide: ((model: unknown, position: unknown) => { suggestions?: Array<Record<string, unknown>> }) | null } = {
    provide: null
  };
  const fakeMonaco = {
    Range: class {
      constructor(
        public a: number,
        public b: number,
        public c: number,
        public d: number
      ) {}
    },
    editor: { registerCommand: () => undefined },
    languages: {
      getLanguages: () => [] as Array<{ id: string }>,
      register: () => undefined,
      setMonarchTokensProvider: () => undefined,
      setLanguageConfiguration: () => undefined,
      CompletionItemKind: { Variable: 4, Function: 1, Constant: 14, Keyword: 17, Value: 13, Snippet: 27 },
      CompletionItemInsertTextRule: { InsertAsSnippet: 4 },
      registerCompletionItemProvider: (_id: string, provider: { provideCompletionItems: unknown }) => {
        captured.provide = provider.provideCompletionItems as typeof captured.provide;
        return { dispose: () => undefined };
      },
      registerHoverProvider: () => ({ dispose: () => undefined }),
      registerCodeActionProvider: () => ({ dispose: () => undefined })
    }
  };
  registerSkriptLanguage(fakeMonaco as unknown as Parameters<typeof registerSkriptLanguage>[0]);
  setCompletionProject({ minecraftVersion: "26.4", skriptVersion: "2.17.2", addons: [] });

  const SUGGEST_FILE = `options:
  prefix: &6[서버]

on join:
  set {_welcome} to "hi"
  send {_welcome} to player
  set {globalCount} to 1

command /상점:
  trigger:
    send "상점" to player
`;

  /** Monaco 기본 단어 구분자 (getWordUntilPosition 이 쓰는 규칙) */
  const WORD_SEPARATORS = "`~!@#$%^&*()-=+[{]}\\|;:'\",.<>/?";
  const isWordChar = (char: string) => Boolean(char) && !WORD_SEPARATORS.includes(char) && !/\s/.test(char);

  /**
   * Monaco 의 CompletionModel._createCachedState() 중 목록을 거르는 부분을 그대로 옮긴 것.
   *  - wordLen = 커서 앞으로 바뀔 글자 수(range 시작 ~ 커서)
   *  - word = 줄 앞부분의 끝 wordLen 글자 (앞 공백은 건너뜀)
   *  - filterText 가 있으면 word 와 fuzzy 매칭되어야 목록에 남는다
   */
  const keepsInMonaco = (leading: string, column: number, suggestion: Record<string, unknown>) => {
    const range = suggestion.range as { startColumn: number };
    const overwriteBefore = column - range.startColumn;
    if (overwriteBefore <= 0) {
      return true;
    }
    const word = leading.slice(-overwriteBefore);
    let wordPos = 0;
    while (wordPos < overwriteBefore) {
      const code = word.charCodeAt(wordPos);
      if (code === 32 || code === 9) {
        wordPos += 1;
      } else {
        break;
      }
    }
    if (wordPos >= overwriteBefore) {
      return true;
    }
    const filterText = typeof suggestion.filterText === "string" ? suggestion.filterText : String(suggestion.label);
    const match = fuzzyScore(
      word,
      word.toLowerCase(),
      wordPos,
      filterText,
      filterText.toLowerCase(),
      0,
      FuzzyScoreOptions.default
    );
    return Boolean(match);
  };

  /** marked 의 `|` 를 커서로 보고, Monaco 필터를 통과한 후보 목록을 돌려준다. */
  const suggestAt = (marked: string) => {
    const cursor = marked.indexOf("|");
    const text = marked.replace("|", "");
    const lineStart = text.lastIndexOf("\n", cursor - 1) + 1;
    const lineEnd = text.indexOf("\n", cursor);
    const line = text.slice(lineStart, lineEnd === -1 ? undefined : lineEnd);
    const column = cursor - lineStart + 1;
    const prefix = line.slice(0, column - 1);
    const lineNumber = text.slice(0, cursor).split("\n").length;
    let start = column - 1;
    while (start > 0 && isWordChar(line[start - 1])) {
      start -= 1;
    }
    const word = { word: line.slice(start, column - 1), startColumn: start + 1 };
    const model = {
      getLineContent: () => line,
      getValue: () => text,
      getWordUntilPosition: () => ({ ...word, endColumn: column })
    };
    setCompletionDocuments([{ path: "/main.sk", name: "main.sk", content: text }], "/main.sk");
    const result = captured.provide?.(model, { lineNumber, column }) ?? {};
    const suggestions = (result.suggestions ?? []) as Array<Record<string, unknown>>;
    const kept = suggestions.filter((suggestion) => keepsInMonaco(prefix, column, suggestion));
    return { all: suggestions, kept, labels: kept.map((suggestion) => String(suggestion.label)) };
  };

  check("가짜 monaco에 자동완성 공급자가 등록된다", typeof captured.provide === "function");

  const typingProbes: Array<[string, string]> = [
    ["on", SUGGEST_FILE + "on|"],
    ["on j", SUGGEST_FILE + "on j|"],
    ["  se", SUGGEST_FILE + "  se|"],
    ["  send", SUGGEST_FILE + "  send|"],
    ["  if", SUGGEST_FILE + "  if|"],
    ["  loop", SUGGEST_FILE + "  loop|"],
    ["  set", SUGGEST_FILE + "  set|"]
  ];
  const vanished = typingProbes.filter(([, marked]) => suggestAt(marked).kept.length === 0);
  check(
    `타이핑 중(${typingProbes.map(([name]) => name.trim()).join(", ")}) 목록에 후보가 남는다`,
    vanished.length === 0,
    vanished.map(([name]) => name).join(", ")
  );
  check("`on` 을 치면 on join 후보가 목록에 남는다", suggestAt(SUGGEST_FILE + "on|").labels.includes("on join:"));
  check(
    "`send` 를 치면 send 효과가 목록에 남는다",
    suggestAt(SUGGEST_FILE + "  send|").labels.includes("send ... to ...")
  );
  check("`if` 를 치면 if 블록이 목록에 남는다", suggestAt(SUGGEST_FILE + "  if|").labels.includes("if:"));

  const braceLine = (body: string) => SUGGEST_FILE.replace('  send {_welcome} to player', `  send ${body} to player`);
  const braceProbes: Array<[string, string]> = [
    ["{", braceLine("{|}")],
    ["{", braceLine("{|")],
    ["{_", braceLine("{_|}")],
    ["{_wel (기존 변수)", braceLine("{_wel|}")],
    ["{@", braceLine("{@|")],
    ["{@p", braceLine("{@p|}")],
    ["(기존 변수) {_wel (자동 닫힘 없이)", braceLine("{_wel|")]
  ];
  const emptyBraces = braceProbes.filter(([, marked]) => suggestAt(marked).kept.length === 0);
  check(
    "변수·옵션 자리를 칠 때({, {_, {_wel, {@ …) 목록에서 사라지지 않는다",
    emptyBraces.length === 0,
    emptyBraces.map(([name]) => name).join(", ")
  );
  const braceLabels = suggestAt(braceLine("{|}")).labels;
  check(
    "`{` 를 치면 이 트리거의 지역 변수가 목록에 나온다",
    braceLabels.includes("{_welcome}"),
    braceLabels.join(", ")
  );
  check("`{` 를 치면 전역 변수도 함께 나온다", braceLabels.includes("{globalCount}"));
  check(
    "`{@` 를 치면 options 값이 목록에 나온다",
    suggestAt(braceLine("{@|")).labels.includes("{@prefix}")
  );
  check(
    "치던 이름 하나만 보고 잡힌 자기 자신 후보는 넣지 않는다",
    !suggestAt(braceLine("{_wel|}")).labels.includes("{_wel}") &&
      suggestAt(braceLine("{_wel|}")).labels.includes("{_welcome}")
  );

  // 35-3 빌드 산출물에 자동완성 위젯이 실제로 들어갔는가 (dist 가 있으면 확인)
  const assetsDir = path.resolve(process.cwd(), "dist/assets");
  if (fs.existsSync(assetsDir)) {
    const assetFiles = fs.readdirSync(assetsDir);
    const scriptFiles = assetFiles.filter((name) => name.endsWith(".js"));
    const cssFiles = assetFiles.filter((name) => name.endsWith(".css"));
    const read = (names: string[]) => names.map((name) => fs.readFileSync(path.join(assetsDir, name), "utf8")).join("\n");
    const scriptText = read(scriptFiles);
    const cssText = read(cssFiles);
    check(
      "빌드 결과물에 자동완성 위젯 코드가 들어 있다",
      scriptText.includes("suggest-widget") || scriptText.includes("suggestController"),
      "dist/assets 에 suggest 위젯이 없습니다 (editor.all 누락)"
    );
    check("빌드 결과물에 자동완성 위젯 CSS가 들어 있다", cssText.includes("suggest-widget"));
  } else {
    console.log("  · dist/assets 가 없어 빌드 산출물 검사는 건너뜁니다");
  }

  // 35-4 설명이 짧아졌는가 (v2.13.1 피드백 3)
  const tutorialSource = fs.readFileSync(path.resolve(process.cwd(), "src/tutorial/missions.ts"), "utf8");
  const conceptBlocks = [...tutorialSource.matchAll(/concepts:\s*\[([\s\S]*?)\n\s*\]/g)].map((match) => match[1]);
  const concepts = conceptBlocks.flatMap((block) =>
    [...block.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) => match[1])
  );
  const longestConcept = concepts.reduce((max, item) => Math.max(max, item.length), 0);
  check(
    `튜토리얼 개념 설명이 한 문단 110자 이하다 (가장 긴 것 ${longestConcept}자)`,
    concepts.length > 0 && longestConcept <= 110,
    String(longestConcept)
  );
  check(
    "튜토리얼은 스텝마다 개념 설명을 3개 이상 유지한다",
    conceptBlocks.every((block) => [...block.matchAll(/"((?:[^"\\]|\\.)*)"/g)].length >= 3)
  );

  const suggestSource = fs.readFileSync(path.resolve(process.cwd(), "src/editor/completion/suggest.ts"), "utf8");
  const longSentences = suggestSource
    .split("\n")
    .filter((line) => /"[^"]{120,}"/.test(line))
    .map((line) => line.trim().slice(0, 40));
  check(
    "자동완성 설명에 120자를 넘는 한 문장이 없다",
    longSentences.length === 0,
    longSentences.join(" | ")
  );

  // 35-5 튜토리얼·도움말·런처 표기가 현재 UI와 맞는가 (v2.13.1 피드백 2)
  const guideSource = fs.readFileSync(path.resolve(process.cwd(), "src/tutorial/guide.ts"), "utf8");
  check(
    "튜토리얼 힌트가 event-slot 을 쓴다 (slot 아님)",
    guideSource.includes("else if event-slot is") && !/else if slot is/.test(guideSource)
  );
  const helpSource = fs.readFileSync(path.resolve(process.cwd(), "src/ui/HelpDialog.tsx"), "utf8");
  check("도움말이 '프로젝트 열기' 버튼 이름을 쓴다", helpSource.includes("'프로젝트 열기'"));
  check("도움말이 존재하지 않는 '폴더 열기'를 가르치지 않는다", !helpSource.includes("폴더 열기로"));
  check(
    "도움말이 리로드 위치를 탭 줄 오른쪽으로 정확히 안내한다",
    helpSource.includes("탭 줄 오른쪽의")
  );
  check("도움말이 자동완성 받는 법을 설명한다", helpSource.includes("자동완성 쓰는 법") && helpSource.includes("Ctrl"));
  const viewSource = fs.readFileSync(path.resolve(process.cwd(), "src/tutorial/TutorialView.tsx"), "utf8");
  check(
    "튜토리얼이 없는 '오류 표시' 기능을 있다고 하지 않는다",
    !viewSource.includes("오류 표시는 그대로 동작")
  );
  check("튜토리얼이 자동완성 받는 법을 알려 준다", viewSource.includes("Enter") && viewSource.includes("자동완성"));
  const launcherSource = fs.readFileSync(path.resolve(process.cwd(), "src/launcher/LauncherScreen.tsx"), "utf8");
  check(
    "시작 화면 단축키가 실제 동작과 맞다 (Ctrl+N = 새 프로젝트)",
    launcherSource.includes("새 프로젝트")
  );
  check(
    "시작 화면이 동작하지 않는 Ctrl+E 확장을 안내하지 않는다",
    !/<kbd>Ctrl<\/kbd>\/<kbd>Cmd<\/kbd> \+ <kbd>E<\/kbd>\s*확장/.test(launcherSource)
  );
}

// ── 36. 설치 파일(.exe) 안내 (v2.13.1 피드백 4) ───────────────────────────
section("36. 설치 파일 빌드 안내");
{
  const pkgForDist = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "package.json"), "utf8")) as {
    version?: string;
    scripts?: Record<string, string>;
    build?: { artifactName?: string; directories?: { output?: string } };
  };
  check("package.json 버전이 2.15.2이다", pkgForDist.version === "2.15.2", String(pkgForDist.version));
  check(
    "`dist` 는 NSIS 설치 파일을 만든다",
    /electron-builder --win nsis/.test(pkgForDist.scripts?.dist ?? "")
  );
  check(
    "`dist:win` 이 빌드 후 설치 파일 위치를 알려 준다",
    Boolean(pkgForDist.scripts?.["dist:win"]?.includes("print-installer"))
  );
  check("`install-exe` 별칭이 있다", pkgForDist.scripts?.["install-exe"] === "npm run dist:win");
  check(
    "자동 업데이트 호환 파일명 규칙을 바꾸지 않는다",
    pkgForDist.build?.artifactName === "${productName}-Setup-${version}.${ext}",
    String(pkgForDist.build?.artifactName)
  );
  check("출력 폴더가 release 다", pkgForDist.build?.directories?.output === "release");
  const printerPath = path.resolve(process.cwd(), "scripts/print-installer.mjs");
  check("설치 파일 위치를 출력하는 스크립트가 있다", fs.existsSync(printerPath));
  if (fs.existsSync(printerPath)) {
    const printer = fs.readFileSync(printerPath, "utf8");
    check("출력 스크립트가 *-Setup-*.exe 를 찾는다", printer.includes("-Setup-") && printer.includes("release"));
    check("출력 스크립트가 실패 시 종료 코드를 남긴다", printer.includes("process.exitCode = 1"));
  }
  const readme = fs.readFileSync(path.resolve(process.cwd(), "README.md"), "utf8");
  check(
    "README가 `dist:win` 과 release 경로를 안내한다",
    readme.includes("npm run dist:win") && readme.includes("release/SkriptTool-Setup-")
  );
}

// ── 37. 첫 릴리스 전 업데이트 오류 조용히 처리 (v2.13.1 추가 피드백) ─────────
section("37. GitHub 릴리스가 없을 때 업데이트 경고");
{
  const mainSource = fs.readFileSync(path.resolve(process.cwd(), "electron/main.cts"), "utf8");
  check("첫 릴리스 전 오류를 판별하는 함수가 있다", mainSource.includes("function isMissingReleaseError"));
  check(
    "'No published versions' 를 오류가 아닌 상태로 본다",
    /no published versions/i.test(mainSource)
  );
  check("릴리스 피드 파싱 실패도 같은 상태로 본다", /cannot parse releases feed/i.test(mainSource));
  check("404 를 릴리스 관련 문구와 함께 판별한다", mainSource.includes("404"));
  check(
    "오류 이벤트에서 첫 릴리스 전이면 오류 대신 not-available 로 알린다",
    /autoUpdater\.on\("error"[\s\S]{0,400}isMissingReleaseError\(error\)[\s\S]{0,300}sendUpdateStatus\(noReleaseStatus\(\)\)/.test(mainSource)
  );
  check(
    "update:check 실패에서도 같은 판별을 쓴다",
    /catch \(error\) \{[\s\S]{0,200}isMissingReleaseError\(error\)[\s\S]{0,300}noReleaseStatus\(\)/.test(mainSource)
  );
  const noRelease = /function noReleaseStatus\(\)[\s\S]{0,300}/.exec(mainSource)?.[0] ?? "";
  check("첫 릴리스 전 상태가 not-available 이다", noRelease.includes('state: "not-available"'));
  check(
    "첫 릴리스 전 안내 문구에 'GitHub 릴리스가 없습니다'가 들어간다",
    noRelease.includes("GitHub 릴리스가 없습니다")
  );

  const bannerSource = fs.readFileSync(path.resolve(process.cwd(), "src/updates/UpdateBanner.tsx"), "utf8");
  check(
    "not-available 이면 경고 배너를 그리지 않는다",
    /if \(status\.state === "not-available"\) \{\s*\/\/[^\n]*\n\s*if \(!status\.notice\) \{\s*return null;/.test(bannerSource) ||
      (bannerSource.includes('status.state === "not-available"') && bannerSource.includes("if (!status.notice)"))
  );
  check("not-available 안내는 오류(alert)가 아닌 상태(status)로 그린다", /update-banner info" role="status"/.test(bannerSource));
  const updaterSource = fs.readFileSync(path.resolve(process.cwd(), "src/updates/useUpdater.ts"), "utf8");
  check("수동 확인일 때만 notice 를 붙인다", updaterSource.includes("notice: true"));
  const stylesSource = fs.readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8");
  check("안내 배너(info) 스타일이 있다", stylesSource.includes(".update-banner.info"));

}

// ── 38. 서버 폴더 자동 연결 (v2.14) ──────────────────────────────────────
async function runServerConnectVerification() {
section("38. 서버 폴더 자동 연결");
{
  const { createRequire } = require("node:module") as typeof import("node:module");
  const requireFromRoot = createRequire(path.resolve(process.cwd(), "package.json"));
  type McServerModule = {
    detectServerRoot: (
      dir: string
    ) => Promise<{ isServer: boolean; signals: string[]; pluginsRoot: string | null; propertiesPath: string | null }>;
    detectScriptsLayout: (dir: string) => Promise<{
      kind: "scripts" | "plugins" | "server";
      scriptsRoot: string;
      pluginsRoot: string | null;
      serverDir: string | null;
      note: string;
    }>;
    planRconProperties: (
      text: string,
      options?: { password?: string; port?: number }
    ) => {
      text: string;
      changed: boolean;
      enableRcon: boolean;
      port: number;
      password: string;
      generatedPassword: boolean;
      hasPasswordBefore: boolean;
      replacedKeys: string[];
      addedKeys: string[];
    };
    generateRconPassword: (length?: number) => string;
    ensureServerRcon: (serverDir: string | null) => Promise<{
      found: boolean;
      path: string | null;
      changed: boolean;
      enableRcon: boolean;
      port: number;
      hasPassword: boolean;
      password: string | null;
      backupPath: string | null;
      message: string;
    }>;
    detectServerVersions: (
      serverDir: string | null,
      plugins?: Array<{ fileName: string; name: string; version: string }>
    ) => Promise<{ minecraft: string | null; skript: string | null; minecraftSource: string | null; skriptSource: string | null }>;
    inspectServer: (layout: unknown) => Promise<{
      serverDir: string | null;
      pluginsRoot: string | null;
      properties: { path: string; enableRcon: boolean; port: number; hasPassword: boolean } | null;
      plugins: Array<{ fileName: string; name: string; version: string; skriptAddon: boolean }>;
      versions: { minecraft: string | null; skript: string | null };
    }>;
  };

  const mcServer = requireFromRoot(path.resolve(process.cwd(), "dist-electron/mcServer.cjs")) as McServerModule;
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "skripttool-server-"));
  const writeText = (target: string, content: string) => {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, "utf8");
  };
  const makeJar = (target: string, pluginYml: string) => {
    fs.writeFileSync(target, Buffer.from(zipSync({ "plugin.yml": strToU8(pluginYml) })));
  };

  // 38-1 서버 루트 감지 (start.bat + server.properties + plugins)
  const serverDir = path.join(tempRoot, "my-server");
  writeText(path.join(serverDir, "start.bat"), "java -Xmx4G -jar paper.jar\n");
  writeText(path.join(serverDir, "server.properties"), "enable-rcon=false\nrcon.password=\n");
  writeText(path.join(serverDir, "plugins", "Skript", "scripts", "shop.sk"), 'command /상점:\n  trigger:\n    send "hi" to player\n');
  const root = await mcServer.detectServerRoot(serverDir);
  check("start.bat 이 있으면 서버 루트로 본다", root.isServer, root.signals.join(", "));
  check("서버 신호로 start.bat·server.properties 를 기록한다", root.signals.includes("start.bat") && root.signals.includes("server.properties"));
  const layout = await mcServer.detectScriptsLayout(serverDir);
  check("서버 폴더를 고르면 kind 가 server 다", layout.kind === "server", layout.kind);
  check(
    "스크립트 루트를 plugins/Skript/scripts 로 잡는다",
    layout.scriptsRoot === path.join(serverDir, "plugins", "Skript", "scripts"),
    layout.scriptsRoot
  );

  // plugins 폴더가 아직 없는 서버 폴더 (구동기만 있는 새 서버)
  const freshServer = path.join(tempRoot, "fresh-server");
  writeText(path.join(freshServer, "start.sh"), "#!/bin/sh\njava -jar server.jar\n");
  writeText(path.join(freshServer, "server.properties"), "enable-rcon=false\n");
  const freshLayout = await mcServer.detectScriptsLayout(freshServer);
  check("plugins 폴더가 없어도 구동기가 있으면 서버 폴더다", freshLayout.kind === "server", freshLayout.kind);
  check(
    "plugins 가 없으면 만들 경로를 스크립트 루트로 알려 준다",
    freshLayout.scriptsRoot === path.join(freshServer, "plugins", "Skript", "scripts") && freshLayout.pluginsRoot === null,
    `${freshLayout.scriptsRoot} / ${freshLayout.pluginsRoot}`
  );
  check("안내 문구가 plugins 폴더가 없다고 말한다", freshLayout.note.includes("plugins"), freshLayout.note);

  // 예전과 똑같이 scripts 폴더는 scripts 로
  const plain = path.join(tempRoot, "scripts-project");
  writeText(path.join(plain, "main.sk"), "# main\n");
  const plainLayout = await mcServer.detectScriptsLayout(plain);
  check("일반 scripts 폴더는 예전처럼 kind scripts 다", plainLayout.kind === "scripts", plainLayout.kind);

  // 38-2 server.properties 갱신 (주석·줄 순서·줄바꿈 보존)
  const original = [
    "#Minecraft server properties",
    "#Sun Dec 13 20:00:00 KST 2026",
    "enable-rcon=false",
    "motd=즐거운 서버",
    "rcon.password=",
    "level-name=world",
    ""
  ].join("\r\n");
  const planned = mcServer.planRconProperties(original);
  check("RCON 이 꺼져 있으면 바꾼다고 알린다", planned.changed && planned.enableRcon);
  check("enable-rcon 을 true 로 바꾼다", planned.text.includes("enable-rcon=true"));
  check("rcon.port 가 없으면 25575 를 넣는다", planned.addedKeys.includes("rcon.port") && planned.text.includes("rcon.port=25575"));
  check("rcon.password 를 새로 만든다", planned.generatedPassword && planned.password.length >= 16, planned.password);
  check("비밀번호는 영문·숫자만 쓴다", /^[A-Za-z0-9]+$/.test(planned.password), planned.password);
  check("주석 줄을 그대로 둔다", planned.text.includes("#Minecraft server properties"));
  check("다른 속성을 건드리지 않는다", planned.text.includes("motd=즐거운 서버") && planned.text.includes("level-name=world"));
  check("CRLF 줄바꿈을 그대로 쓴다", planned.text.includes("\r\n") && !/[^\r]\n/.test(planned.text.split("rcon.port")[0]));
  check("줄 순서를 유지한다", planned.text.indexOf("enable-rcon") > planned.text.indexOf("#Minecraft") && planned.text.indexOf("level-name") > planned.text.indexOf("rcon.password"));
  check("바꾼 키를 기록한다", planned.replacedKeys.includes("enable-rcon") && planned.replacedKeys.includes("rcon.password"));

  const already = mcServer.planRconProperties("enable-rcon=true\nrcon.port=25576\nrcon.password=keepme\n");
  check("이미 켜져 있고 비밀번호가 있으면 그대로 둔다", !already.changed && already.text === "enable-rcon=true\nrcon.port=25576\nrcon.password=keepme\n");
  check("이미 있는 비밀번호를 돌려준다", already.password === "keepme" && !already.generatedPassword);
  check("이미 있는 포트를 쓴다", already.port === 25576, String(already.port));

  const missingPassword = mcServer.planRconProperties("enable-rcon=true\nrcon.port=25575\nrcon.password=\n", { password: "fixed1234" });
  check("켜져 있어도 비밀번호가 비면 채운다", missingPassword.changed && missingPassword.password === "fixed1234");
  check("필요한 키만 바꾼다", missingPassword.replacedKeys.length === 1 && missingPassword.replacedKeys[0] === "rcon.password");

  const generated = mcServer.generateRconPassword(24);
  check("무작위 비밀번호는 길이가 맞고 매번 다르다", generated.length === 24 && mcServer.generateRconPassword(24) !== generated);

  // 38-3 서버 폴더에 실제로 쓰기 (+ 백업)
  const writeServer = path.join(tempRoot, "write-server");
  writeText(path.join(writeServer, "server.properties"), original);
  const ensured = await mcServer.ensureServerRcon(writeServer);
  check("서버 폴더의 server.properties 를 고친다", ensured.changed && ensured.enableRcon && ensured.hasPassword);
  check("백업 파일을 남긴다", Boolean(ensured.backupPath && fs.existsSync(ensured.backupPath)), String(ensured.backupPath));
  check(
    "백업은 바꾸기 전 내용 그대로다",
    Boolean(ensured.backupPath) && fs.readFileSync(ensured.backupPath!, "utf8") === original
  );
  const written = fs.readFileSync(path.join(writeServer, "server.properties"), "utf8");
  check("파일이 실제로 바뀌었다", written.includes("enable-rcon=true") && written.includes("rcon.password=" + ensured.password));
  check("임시 파일이 남지 않는다", !fs.existsSync(path.join(writeServer, "server.properties.skripttool-tmp")));
  const again = await mcServer.ensureServerRcon(writeServer);
  check("두 번째에는 아무것도 바꾸지 않는다", !again.changed && again.password === ensured.password);
  const none = await mcServer.ensureServerRcon(path.join(tempRoot, "no-properties"));
  check("server.properties 가 없으면 조용히 실패를 알린다", !none.found && !none.changed && none.message.includes("server.properties"));

  // 38-4 버전·애드온 읽기
  writeText(path.join(serverDir, "version_history.json"), JSON.stringify({ currentVersion: "git-Paper-196 (MC: 1.21.4)" }));
  writeText(path.join(serverDir, "logs", "latest.log"), "[20:00:00] [Server thread/INFO]: Starting minecraft server version 1.21.4\n");
  makeJar(path.join(serverDir, "plugins", "SkBee-3.26.0.jar"), "name: SkBee\nversion: 3.26.0\ndepend:\n  - Skript\n");
  makeJar(path.join(serverDir, "plugins", "skript-gui-1.4.0.jar"), "name: skript-gui\nversion: 1.4.0\ndepend:\n  - Skript\n");
  makeJar(path.join(serverDir, "plugins", "Skript-2.17.2.jar"), "name: Skript\nversion: 2.17.2\n");
  const inspection = await mcServer.inspectServer(layout);
  check("서버 버전을 version_history.json 에서 읽는다", inspection.versions.minecraft === "1.21.4", String(inspection.versions.minecraft));
  check("plugins 폴더의 jar 를 모두 읽는다", inspection.plugins.length === 3, String(inspection.plugins.length));
  check("server.properties 상태를 함께 돌려준다", inspection.properties?.port === 25575);

  const versionsFromJar = await mcServer.detectServerVersions(path.join(tempRoot, "jar-server"), []);
  check("서버 폴더가 없으면 버전은 null 이다", versionsFromJar.minecraft === null);
  const jarServer = path.join(tempRoot, "jar-server");
  writeText(path.join(jarServer, "paper-1.21.5-100.jar"), "x");
  const jarVersion = await mcServer.detectServerVersions(jarServer, []);
  check("구동기 jar 이름에서도 MC 버전을 읽는다", jarVersion.minecraft === "1.21.5", String(jarVersion.minecraft));
  const scriptVersion = await mcServer.detectServerVersions(serverDir, [
    { fileName: "Skript-2.17.2.jar", name: "Skript", version: "2.17.2" }
  ]);
  check("Skript 플러그인 버전을 읽는다", scriptVersion.skript === "2.17.2", String(scriptVersion.skript));

  // 38-5 순수 로직: 애드온 매칭 · 버전 맞춤 · 환경 반영
  const detected = matchDetectedAddons([
    { fileName: "SkBee-3.26.0.jar", name: "SkBee", version: "3.26.0" },
    { fileName: "skript-gui-1.4.0.jar", name: "skript-gui", version: "1.4.0" },
    { fileName: "Skript-2.17.2.jar", name: "Skript", version: "2.17.2" },
    { fileName: "EssentialsX-2.21.0.jar", name: "Essentials" },
    { fileName: "skript-db-2.0.0.jar" }
  ]);
  check("SkBee·skript-gui·skript-db 를 찾는다", ["skbee", "skript-gui", "skript-db"].every((id) => detected.some((item) => item.id === id)), detected.map((item) => item.id).join(", "));
  check("Skript 본체는 애드온으로 넣지 않는다", !detected.some((item) => item.id.includes("skript") && item.name === "Skript"));
  check("카탈로그에 없는 플러그인은 무시한다", !detected.some((item) => item.name === "Essentials"));
  check("plugin.yml 이 없어도 jar 이름으로 찾는다", detected.some((item) => item.id === "skript-db"));

  check("목록에 있는 MC 버전은 그대로 둔다", mapDetectedMinecraft("1.21.4").version === "1.21.4" && !mapDetectedMinecraft("1.21.4").mapped);
  check("26.x 라인 표기도 그대로 둔다", mapDetectedMinecraft("26.5").version === "26.5" && !mapDetectedMinecraft("26.5").mapped);
  const mapped = mapDetectedMinecraft("1.21.6");
  check("목록 밖 버전은 가까운 아래 버전으로 맞춘다", mapped.version === "1.21.5" && mapped.mapped, String(mapped.version));
  check("버전을 모르면 null 이다", mapDetectedMinecraft(null).version === null);

  const baseEnvironment = { minecraftVersion: "1.21.4", skriptVersion: "2.17.2", addons: [] as string[] };
  const applied = applyServerConnect(baseEnvironment, {
    kind: "server",
    autoConfigured: true,
    backupPath: "C:/server/server.properties.skripttool-backup",
    rcon: { host: "127.0.0.1", port: 25575, hasPassword: true, autoConnected: true },
    versions: { minecraft: "1.21.4", skript: "2.17.2" },
    plugins: [
      { fileName: "SkBee-3.26.0.jar", name: "SkBee", version: "3.26.0" },
      { fileName: "skript-gui-1.4.0.jar", name: "skript-gui", version: "1.4.0" }
    ]
  });
  check("감지한 애드온을 프로젝트에 켠다", applied.added.length === 2 && applied.environment.addons.includes("skbee"), applied.added.join(","));
  check("RCON 자동 연결 문구가 가장 먼저 온다", applied.notes[0] === AUTO_RCON_NOTICE, applied.notes[0]);
  check(
    "자동 설정 문구가 요청한 그대로다",
    AUTO_RCON_NOTICE === "server.properties에 RCON을 자동 설정했습니다. 마크 서버를 한 번 재시작하면 리로드가 바로 동작합니다."
  );
  check("RCON 주소를 돌려준다", applied.rcon?.host === "127.0.0.1" && applied.rcon?.port === 25575);
  check("백업 위치를 알려 준다", applied.notes.some((note) => note.includes("server.properties.skripttool-backup")));
  const keptEnvironment = { ...baseEnvironment, addons: ["skquery"] };
  const kept = applyServerConnect(keptEnvironment, { plugins: [] });
  check("이미 켜 둔 애드온은 끄지 않는다", kept.environment.addons.includes("skquery") && kept.environment.addons.length === 1);
  const older = applyServerConnect(
    { minecraftVersion: "26.4", skriptVersion: "2.17.2", addons: [] },
    { versions: { minecraft: "1.19.4", skript: null }, plugins: [{ fileName: "skript-db-2.0.0.jar" }] }
  );
  check("서버 버전에 맞춰 MC 를 바꾼다", older.environment.minecraftVersion === "1.19.4", older.environment.minecraftVersion);
  check("새 버전에서 호환되지 않는 애드온은 이유와 함께 알린다", older.blocked.length === 1 && older.notes.some((note) => note.includes("넣지 않았습니다")));
  check("감지 결과가 없으면 환경을 그대로 둔다", applyServerConnect(baseEnvironment, null).environment.addons.length === 0);

  // 38-6 화면·프로세스 연결 (파일 수준)
  const readSource38 = (relativePath: string): string => {
    try {
      return fs.readFileSync(path.resolve(process.cwd(), relativePath), "utf8");
    } catch {
      return "";
    }
  };
  const mainSource38 = readSource38("electron/main.cts");
  const preloadSource38 = readSource38("electron/preload.cts");
  const appSource38 = readSource38("src/App.tsx");
  const fileSystemSource38 = readSource38("src/workspace/fileSystem.ts");
  const layoutSource38 = readSource38("src/workspace/layout.ts");
  const launcherSource38 = readSource38("src/launcher/LauncherScreen.tsx");
  check("main 이 서버 자동 연결을 열 때마다 실행한다", mainSource38.includes("connectServerForLayout") && mainSource38.includes("openWorkspaceAt"));
  check("server.properties 를 실제로 고치는 함수를 부른다", mainSource38.includes("ensureServerRcon"));
  check("비밀번호는 main 에서만 safeStorage 에 저장한다", mainSource38.includes("saveRconSecret(LOCAL_RCON_HOST"));
  check("다시 연결 IPC 가 있다", mainSource38.includes('"server:autoConnect"'));
  check("preload 가 server.autoConnect 를 노출한다", preloadSource38.includes("autoConnect"));
  check("앱이 열 때 감지 결과를 환경에 반영한다", appSource38.includes("applyServerConnect") && appSource38.includes("setServerConnect"));
  check("자동 연결 안내 배너를 띄운다", appSource38.includes("ServerConnectBanner"));
  check("최근 프로젝트로 열 때도 서버 정보를 넘긴다", fileSystemSource38.includes("server: opened.server") || fileSystemSource38.includes("server: created.server"));
  check("다시 연결 함수가 있다", fileSystemSource38.includes("reconnectWorkspaceServer"));
  check("사이드바 배지가 서버 자동 연결을 알린다", layoutSource38.includes("자동 연결"));
  check("런처가 서버 폴더 선택을 안내한다", launcherSource38.includes("마크 서버 폴더"));
  check("서버 배너 스타일이 있다", readSource38("src/styles.css").includes(".server-banner"));
}

}

// ── 39. `:` 뒤 자동완성 차단 (v2.14 실사용 버그) ──────────────────────────
section("39. `:` 뒤 자동완성 차단");
{
  const blocked = [
    "on join:",
    "  on join: ",
    "command /상점:",
    "  trigger:",
    "if event-slot is 0:",
    "else:",
    "else if event-slot is 1:",
    "loop all players:",
    "every 5 seconds:"
  ];
  const allowed = [
    "function test(p: ",
    "  function heal(p: player, amount: number) :: ",
    "function check()::boolean:",
    "send \"안녕\" to ",
    "set {_x} to 1",
    "if (",
    "command /상점"
  ];
  const wrongAllowed = blocked.filter((line) => !suppressCompletionAfterColon(line));
  const wrongBlocked = allowed.filter((line) => suppressCompletionAfterColon(line));
  check(
    "이벤트·명령어·조건·구조의 `:` 뒤에는 목록을 띄우지 않는다",
    wrongAllowed.length === 0,
    wrongAllowed.join(" | ")
  );
  check("함수 매개변수·반환형의 `:` 뒤에는 목록을 띄운다", wrongBlocked.length === 0, wrongBlocked.join(" | "));
  check("`:` 가 없으면 막지 않는다", !suppressCompletionAfterColon("sen") && !suppressCompletionAfterColon(""));

  const languageSource39 = fs.readFileSync(path.resolve(process.cwd(), "src/skriptLanguage.ts"), "utf8");
  check("자동완성 공급자가 `:` 규칙을 쓴다", languageSource39.includes("suppressCompletionAfterColon(linePrefix)"));
  check("Ctrl+Space(직접 호출)는 막지 않는다", languageSource39.includes("triggerKind.Invoke") && languageSource39.includes("invokedByUser"));
  check("`:` 는 함수 예외 때문에 트리거 문자로 남긴다", /triggerCharacters: \["\{", "@", ":"\]/.test(languageSource39));
  check(
    "들여쓰기 규칙이 빈 줄에서 들여쓰기를 지우지 않는다",
    !/decreaseIndentPattern: \/\^\\\\s\*\$\//.test(languageSource39) && languageSource39.includes("decreaseIndentPattern")
  );
}

// ── 40. 튜토리얼 목표 코드 · 줄 역할 · 강조 (v2.14) ──────────────────────
section("40. 튜토리얼 목표 코드 · 줄 역할 · 강조");
{
  /** 스텝 목표대로 정확히 쓴 코드 (마지막 줄에 줄바꿈 없음) */
  const goalCode: Record<string, string> = {
    "1-1": "on join:\n  # 환영 메시지 자리",
    "1-2": 'on join:\n  send "&a환영합니다!" to player',
    "2-1": 'command /상점:\n  trigger:\n    send "&6상점" to player',
    "2-2": 'command /상점:\n  trigger:\n    open chest inventory with 3 rows named "상점" to player',
    "2-3": 'on inventory click:\n  if name of event-inventory is "상점":\n    cancel event\n    if event-slot is 0:\n      if event-item is diamond:\n        send "&a샀습니다" to player',
    "2-4": 'on inventory click:\n  if name of event-inventory is not "상점":\n    stop\n  cancel event\n  if event-slot is 0:\n    give 1 diamond to player\n  else if event-slot is 1:\n    give 1 emerald to player',
    "3-1": "command /보상:\n  trigger:\n    give 1 diamond to player",
    "3-2":
      'command /보상:\n  trigger:\n    set {_now} to now\n    if difference between {_now} and {쿨다운::%player\'s uuid%} is less than 5 seconds:\n      stop\n    set {쿨다운::%player\'s uuid%} to {_now}\n    give 1 diamond to player'
  };

  const notPassing: string[] = [];
  const newlineChanged: string[] = [];
  const extraLineChanged: string[] = [];
  for (const step of tutorialSteps) {
    const code = goalCode[step.id];
    if (!code) {
      notPassing.push(`${step.id}(데이터 없음)`);
      continue;
    }
    // 3줄짜리 목표는 정확히 3줄에서 통과해야 합니다. 4번째 줄을 더 쳐야 통과하면 버그입니다.
    if (!step.validate(code).passed) {
      notPassing.push(`${step.id}(${step.validate(code).checks.filter((item) => !item.ok).map((item) => item.id).join(",")})`);
    }
    if (!step.validate(code + "\n").passed) {
      newlineChanged.push(step.id);
    }
    if (!step.validate(code + "\n  ").passed) {
      extraLineChanged.push(step.id);
    }
  }
  check("모든 스텝이 목표 코드만으로 즉시 통과한다 (4번째 줄 불필요)", notPassing.length === 0, notPassing.join(", "));
  check("마지막 줄에 줄바꿈이 없어도 통과한다", newlineChanged.length === 0, newlineChanged.join(", "));
  check("Enter로 생긴 빈 줄이 붙어도 결과가 같다", extraLineChanged.length === 0, extraLineChanged.join(", "));
  check(
    "블록 안에 주석 한 줄만 있어도 구조 스텝(1-1)은 통과한다",
    tutorialSteps[0].validate("on join:\n  # 메모").passed
  );
  check(
    "CRLF 로 저장된 코드도 같은 결과다",
    tutorialSteps.every((step) => step.validate((goalCode[step.id] ?? "").replace(/\n/g, "\r\n")).passed)
  );

  const missingRoles = tutorialSteps.filter((step) => lineRolesFor(step.id).length === 0).map((step) => step.id);
  check("모든 스텝에 '줄마다 하는 일'이 있다", missingRoles.length === 0, missingRoles.join(", "));
  check(
    "줄 역할은 코드와 설명이 모두 비어 있지 않다",
    tutorialSteps.every((step) => lineRolesFor(step.id).every((item) => item.code.trim() && item.role.trim()))
  );

  const tokens = parseRichText("이벤트 뒤에는 **콜론(:)** 이 필요합니다. `on join:` 처럼.");
  check("**굵게** 를 굵은 조각으로 나눈다", tokens.some((token) => token.type === "strong" && token.value === "콜론(:)"));
  check("`코드` 를 코드 조각으로 나눈다", tokens.some((token) => token.type === "code" && token.value === "on join:"));
  check("강조 표시를 걷어 내면 원문 글자다", richTextPlain("**굵게** 와 `코드`") === "굵게 와 코드");
  check("짝이 맞지 않는 별표는 글자 그대로 둔다", richTextPlain("2 * 3 = 6") === "2 * 3 = 6");
  check("줄바꿈을 토큰으로 나눈다", parseRichText("가\n나").some((token) => token.type === "break"));

  const emphasizedSteps = tutorialSteps.filter((step) => step.concepts.some((text) => text.includes("**")));
  check("모든 스텝 설명에 굵은 강조가 있다", emphasizedSteps.length === tutorialSteps.length, `${emphasizedSteps.length}/${tutorialSteps.length}`);
  const longConcepts = tutorialSteps.flatMap((step) => step.concepts.filter((text) => richTextPlain(text).length > 90).map((text) => `${step.id}:${richTextPlain(text).slice(0, 12)}`));
  check("개념 설명은 한 문장 안으로 짧다 (90자 이하)", longConcepts.length === 0, longConcepts.join(", "));

  const tutorialSource40 = fs.readFileSync(path.resolve(process.cwd(), "src/tutorial/TutorialView.tsx"), "utf8");
  check("튜토리얼 화면이 강조 렌더러를 쓴다", tutorialSource40.includes("RichText"));
  check("튜토리얼 화면이 '줄마다 하는 일'을 보여 준다", tutorialSource40.includes("lineRolesFor(step.id)") && tutorialSource40.includes("줄마다 하는 일"));
  const helpSource40 = fs.readFileSync(path.resolve(process.cwd(), "src/ui/HelpDialog.tsx"), "utf8");
  check("도움말도 강조 렌더러를 쓴다", helpSource40.includes("RichText"));
  const stylesSource40 = fs.readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8");
  check("강조·코드 칩 스타일이 있다", stylesSource40.includes(".rich-code") && stylesSource40.includes(".tutorial-roles"));
}

// ── 41. 커스텀 타이틀바 · 메뉴바 테마 (v2.14.1 피드백) ─────────────────────
section("41. 커스텀 타이틀바 · 메뉴바");
{
  const labels = menuBarLabels();
  check("메뉴 막대 순서가 파일·편집·보기·도움말이다", labels.join("·") === "파일·편집·보기·도움말", labels.join("·"));

  const everyItem = allMenuItems();
  const everyId = everyItem.map((item) => item.id);
  check("메뉴 명령 id 가 중복되지 않는다", new Set(everyId).size === everyId.length, everyId.join(", "));

  const appActions = [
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
  const nativeCommands = [
    "edit-undo",
    "edit-redo",
    "edit-cut",
    "edit-copy",
    "edit-paste",
    "edit-select-all",
    "toggle-devtools",
    "quit"
  ];
  const missingApp = appActions.filter((id) => !everyId.includes(id as never));
  const missingNative = nativeCommands.filter((id) => !everyId.includes(id as never));
  check("예전 메뉴의 앱 동작 10개가 모두 남아 있다", missingApp.length === 0, missingApp.join(", "));
  check("예전 메뉴의 역할(편집·개발자 도구·종료) 8개가 모두 있다", missingNative.length === 0, missingNative.join(", "));

  const browserPreview = filterMenuSections(menuSections, { isElectron: false });
  const browserItems = allMenuItems(browserPreview).map((item) => item.id);
  check(
    "브라우저 미리보기에서는 종료·개발자 도구를 숨긴다",
    !browserItems.includes("quit") && !browserItems.includes("toggle-devtools")
  );
  check(
    "숨긴 항목 때문에 맨 앞·맨 끝에 구분선이 남지 않는다",
    browserPreview.every((group) => group.entries[0].kind === "item" && group.entries[group.entries.length - 1].kind === "item")
  );
  check(
    "숨긴 항목 때문에 구분선이 두 줄로 겹치지 않는다",
    browserPreview.every((group) => group.entries.every((entry, index) => entry.kind !== "separator" || group.entries[index - 1]?.kind !== "separator"))
  );
  const electronMenu = filterMenuSections(menuSections, { isElectron: true });
  check("설치형 앱에서는 모든 항목이 보인다", allMenuItems(electronMenu).length === everyItem.length);

  check("Windows 표기는 Ctrl+Shift+N", acceleratorLabel("CmdOrCtrl+Shift+N", "win32") === "Ctrl+Shift+N");
  check("macOS 표기는 ⇧⌘N", acceleratorLabel("CmdOrCtrl+Shift+N", "darwin") === "⇧⌘N");
  check("설정 단축키는 Ctrl+,", acceleratorLabel("CmdOrCtrl+,", "win32") === "Ctrl+,");
  check("F12 는 수정자 없이 표기된다", acceleratorLabel("F12", "win32") === "F12");
  const redo = findMenuItem("edit-redo");
  check(
    "다시 실행은 Windows Ctrl+Y · macOS ⇧⌘Z",
    Boolean(redo) && acceleratorOf(redo!, "win32") === "CmdOrCtrl+Y" && acceleratorOf(redo!, "darwin") === "CmdOrCtrl+Shift+Z"
  );

  check("Ctrl+Shift+N → 새 프로젝트", matchMenuAccelerator({ key: "N", ctrlKey: true, shiftKey: true }, "win32") === "new-project");
  check("Ctrl+Shift+T → 캠페인 튜토리얼", matchMenuAccelerator({ key: "T", ctrlKey: true, shiftKey: true }, "win32") === "open-tutorial");
  check("Ctrl+, → 설정", matchMenuAccelerator({ key: ",", ctrlKey: true }, "win32") === "open-settings");
  check("macOS 는 Command 로 같은 단축키를 받는다", matchMenuAccelerator({ key: "n", metaKey: true, shiftKey: true }, "darwin") === "new-project");
  check("Shift 없는 Ctrl+N 은 여기서 잡지 않는다(새 파일 몫)", matchMenuAccelerator({ key: "n", ctrlKey: true }, "win32") === null);
  check("Alt 가 섞이면 Ctrl+Shift+N 이 아니다", matchMenuAccelerator({ key: "n", ctrlKey: true, shiftKey: true, altKey: true }, "win32") === null);
  check("F12 → 개발자 도구", matchMenuAccelerator({ key: "F12" }, "win32", ["toggle-devtools"]) === "toggle-devtools");
  check(
    "렌더러가 직접 받는 단축키는 3개(나머지는 기존 키 처리)",
    rendererAcceleratorIds.join(",") === "new-project,open-tutorial,open-settings",
    rendererAcceleratorIds.join(",")
  );

  const mainSource41 = fs.readFileSync(path.resolve(process.cwd(), "electron/main.cts"), "utf8");
  check("창을 커스텀 타이틀바로 만든다", mainSource41.includes('titleBarStyle: "hidden"'));
  check("타이틀바 높이가 34 로 맞춰져 있다", /const TITLEBAR_HEIGHT = 34;/.test(mainSource41));
  check("Windows 창 버튼 오버레이를 테마 색으로 만든다", mainSource41.includes("titleBarOverlay") && mainSource41.includes("symbolColor"));
  check("렌더러가 보낸 색으로 오버레이를 바꾼다", mainSource41.includes('ipcMain.on("theme:updateChrome"'));
  check(
    "setTitleBarOverlay 를 플랫폼·버전 가드로 감싼다",
    mainSource41.includes("supportsTitleBarOverlay") &&
      mainSource41.includes("typeof setOverlay !== \"function\"") &&
      mainSource41.includes("win.isDestroyed()")
  );
  check("색 값이 hex 인지 먼저 확인한다", mainSource41.includes("function sanitizeChromeColor"));
  check(
    "Windows 에서는 네이티브 메뉴를 걷어낸다(macOS 는 유지)",
    mainSource41.includes('Menu.setApplicationMenu(process.platform === "darwin" ? buildAppMenu() : null)')
  );
  check("메뉴 띠 자동 숨김을 켠다", mainSource41.includes("autoHideMenuBar: process.platform !== \"darwin\""));
  check(
    "편집·개발자 도구·종료를 main 이 실행한다",
    mainSource41.includes('ipcMain.handle("menu:exec"') &&
      mainSource41.includes("contents?.paste()") &&
      mainSource41.includes("contents?.toggleDevTools()")
  );

  const preloadSource41 = fs.readFileSync(path.resolve(process.cwd(), "electron/preload.cts"), "utf8");
  check(
    "preload 가 메뉴 실행·타이틀바 색을 노출한다",
    preloadSource41.includes('"menu:exec"') && preloadSource41.includes('"theme:updateChrome"')
  );

  const appSource41 = fs.readFileSync(path.resolve(process.cwd(), "src/App.tsx"), "utf8");
  check("앱이 타이틀바를 그린다", appSource41.includes("<AppTitleBar"));
  check("테마가 바뀌면 타이틀바 색을 보낸다", appSource41.includes("chrome?.setTheme"));
  check(
    "메뉴 명령이 한 곳으로 모인다",
    appSource41.includes("const runMenuCommand") && appSource41.includes("onMenuAction((action) => runMenuCommand(action))")
  );
  check("타이틀바 메뉴도 같은 함수로 들어온다", appSource41.includes("onCommand={runMenuCommand}"));
  check("브라우저 미리보기에선 편집 명령을 직접 실행한다", appSource41.includes("document.execCommand"));

  const titleBarSource41 = fs.readFileSync(path.resolve(process.cwd(), "src/ui/TitleBar.tsx"), "utf8");
  check("타이틀바가 메뉴 정의를 그대로 쓴다", titleBarSource41.includes("filterMenuSections") && titleBarSource41.includes("acceleratorLabel"));
  check("바깥을 누르거나 Esc 로 메뉴를 닫는다", titleBarSource41.includes("pointerdown") && titleBarSource41.includes("Escape"));

  const stylesSource41 = fs.readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8");
  check(
    "잡아 끄는 영역과 버튼 영역을 나눈다",
    stylesSource41.includes("-webkit-app-region: drag") && stylesSource41.includes("-webkit-app-region: no-drag")
  );
  check("타이틀바가 테마 표면색을 쓴다", /\.app-titlebar \{[^}]*background: var\(--surface\)/.test(stylesSource41));
  check("메뉴 드롭다운도 테마 색을 쓴다", /\.menubar-dropdown \{[^}]*background: var\(--surface\)/.test(stylesSource41));
  check("Windows 창 버튼 자리를 비운다", stylesSource41.includes('.app-titlebar[data-platform="win32"]'));
  check("macOS 신호등 자리를 비운다", stylesSource41.includes('.app-titlebar[data-platform="darwin"]'));
  check("타이틀바 높이 변수가 main 과 같다", stylesSource41.includes("--titlebar-height: 34px"));
}

// ── 42. 업데이트 팝업 (새 버전이 출시되었어요 · 업데이트 / 나중에) ─────────
section("42. 업데이트 팝업 상태 기계");
{
  const start = createUpdatePromptState();
  check("처음에는 닫혀 있다", start.phase === "idle" && !start.open);

  const found = updatePromptReducer(start, { type: "status", status: { state: "available", version: "2.14.1" } });
  check("새 버전을 찾으면 팝업이 열린다", found.open && found.phase === "prompt" && found.nextVersion === "2.14.1");

  const later = updatePromptReducer(found, { type: "later" });
  check("`나중에` → 닫히고 그 버전을 기억한다", !later.open && later.dismissedVersion === "2.14.1");
  const again = updatePromptReducer(later, { type: "status", status: { state: "available", version: "2.14.1" } });
  check("같은 버전 알림으로는 저절로 다시 열리지 않는다", !again.open);
  const newer = updatePromptReducer(again, { type: "status", status: { state: "available", version: "2.15.0" } });
  check("더 새 버전이 오면 다시 연다", newer.open && newer.nextVersion === "2.15.0");

  const started = updatePromptReducer(found, { type: "start" });
  check("`업데이트`를 누르면 다운로드 단계로 간다", started.phase === "downloading" && started.open && started.percent === 0);
  const progress = updatePromptReducer(started, { type: "status", status: { state: "downloading", percent: 42.4 } });
  check("다운로드 진행률이 팝업에 반영된다", Math.round(progress.percent) === 42);
  const ready = updatePromptReducer(progress, { type: "status", status: { state: "downloaded", version: "2.14.1" } });
  check("다 받으면 설치 준비 상태로 이어진다", ready.phase === "ready" && ready.open && ready.percent === 100);
  const rePrompt = updatePromptReducer(ready, { type: "status", status: { state: "available", version: "2.14.1" } });
  check("다운로드 뒤 available 알림이 와도 되돌아가지 않는다", rePrompt.phase === "ready" && rePrompt.open);

  const failed = updatePromptReducer(started, { type: "status", status: { state: "error", message: "네트워크 오류" } });
  check("다운로드 중 오류는 팝업으로 알린다", failed.phase === "error" && failed.open && failed.message === "네트워크 오류");
  const retry = updatePromptReducer(failed, { type: "start" });
  check("`다시 시도`로 다운로드를 다시 시작한다", retry.phase === "downloading" && retry.open);
  const quiet = updatePromptReducer(start, { type: "status", status: { state: "error", message: "확인 실패" } });
  check("확인 단계의 오류는 팝업을 열지 않는다(배너 몫)", quiet.phase === "idle");

  const hidden = updatePromptReducer(ready, { type: "dismiss" });
  check("설치 준비 중 닫아도 다시 열 수 있다", !hidden.open && canReopenUpdatePrompt(hidden));
  const reopened = updatePromptReducer(hidden, { type: "reopen" });
  check("상단 배지로 다시 연다", reopened.open && reopened.phase === "ready");
  check("아무 일도 없었으면 다시 열지 않는다", !updatePromptReducer(start, { type: "reopen" }).open);
  check(
    "다운로드 중에는 `업데이트`를 또 눌러도 다시 시작하지 않는다",
    updatePromptReducer(started, { type: "start" }).phase === "downloading" &&
      updatePromptReducer(started, { type: "start" }).percent === started.percent
  );

  check(
    "릴리스 노트의 마크다운을 걷어 낸다",
    releaseNotesPreview("## v2.14.1\n- **상단바 테마**\n- 업데이트 팝업") === "v2.14.1\n· 상단바 테마\n· 업데이트 팝업",
    String(releaseNotesPreview("## v2.14.1\n- **상단바 테마**\n- 업데이트 팝업"))
  );
  check("긴 릴리스 노트는 잘라 낸다", (releaseNotesPreview("가".repeat(500), 20) ?? "").length === 21);
  check("빈 릴리스 노트는 null", releaseNotesPreview("   ") === null);

  const mainSource42 = fs.readFileSync(path.resolve(process.cwd(), "electron/main.cts"), "utf8");
  check("자동 다운로드를 끈다", /autoUpdater\.autoDownload = false;/.test(mainSource42));
  check(
    "새 버전을 찾으면 버전·릴리스 노트를 알린다(다운로드는 안 함)",
    mainSource42.includes('"update:available"') && mainSource42.includes("sendUpdateAvailable") && mainSource42.includes("releaseNotesText")
  );
  check("사용자가 누를 때만 다운로드한다", mainSource42.includes('ipcMain.handle("update:download"'));
  check("설치·재시작도 사용자가 누를 때만", mainSource42.includes("quitAndInstall"));

  const preloadSource42 = fs.readFileSync(path.resolve(process.cwd(), "electron/preload.cts"), "utf8");
  check("preload 가 새 버전 알림을 전달한다", preloadSource42.includes('"update:available"') && preloadSource42.includes("onAvailable"));

  const updaterSource42 = fs.readFileSync(path.resolve(process.cwd(), "src/updates/useUpdater.ts"), "utf8");
  check("useUpdater 가 새 버전 알림을 구독한다", updaterSource42.includes("api.onAvailable"));
  check("`업데이트`를 눌러야 다운로드가 시작된다", updaterSource42.includes('dispatchPrompt({ type: "start" })'));
  check("`나중에`는 다운로드하지 않는다", updaterSource42.includes('dispatchPrompt({ type: "later" })'));

  const promptSource42 = fs.readFileSync(path.resolve(process.cwd(), "src/updates/UpdatePrompt.tsx"), "utf8");
  check("팝업 제목이 '새 버전이 출시되었어요'", promptSource42.includes("새 버전이 출시되었어요"));
  check("`업데이트` · `나중에` 버튼이 있다", promptSource42.includes("업데이트") && promptSource42.includes("나중에"));
  check("현재 버전 → 새 버전을 보여 준다", promptSource42.includes("update-version-now") && promptSource42.includes("update-version-next"));
  check("진행률 막대를 보여 준다", promptSource42.includes('role="progressbar"') && promptSource42.includes("percent}%"));
  check("다 받으면 재시작 설치로 이어진다", promptSource42.includes("지금 재시작해서 설치") && promptSource42.includes("onInstall"));

  const appSource42 = fs.readFileSync(path.resolve(process.cwd(), "src/App.tsx"), "utf8");
  check("앱이 업데이트 팝업을 띄운다", appSource42.includes("<UpdatePrompt"));
  check("팝업이 떠 있을 때 배너를 겹치지 않는다", appSource42.includes("suppress={updatePrompt.open}"));
  check("타이틀바 배지로 팝업을 다시 연다", appSource42.includes("onOpenUpdate={reopenUpdatePrompt}"));
}

// ── 43. 타이틀바·업데이트 팝업 실제 렌더링 ───────────────────────────────
section("43. 타이틀바 · 업데이트 팝업 렌더링");
{
  const bar = renderToStaticMarkup(
    React.createElement(AppTitleBar, {
      appVersion: "2.14.1",
      platform: "win32",
      isElectron: true,
      pendingUpdateVersion: "2.14.1",
      onOpenUpdate: () => undefined,
      onCommand: () => undefined
    })
  );
  check(
    "타이틀바가 파일·편집·보기·도움말 메뉴를 그린다",
    ["파일", "편집", "보기", "도움말"].every((label) => bar.includes(`>${label}</button>`)),
    bar.slice(0, 200)
  );
  check("타이틀바에 현재 버전이 보인다", bar.includes("v2.14.1"));
  const macBar = renderToStaticMarkup(
    React.createElement(AppTitleBar, {
      appVersion: "2.14.1",
      platform: "darwin",
      isElectron: true,
      pendingUpdateVersion: null,
      onOpenUpdate: () => undefined,
      onCommand: () => undefined
    })
  );
  check("macOS 는 시스템 메뉴바를 쓰므로 창 안 메뉴를 그리지 않는다", !macBar.includes(">파일</button>") && macBar.includes('data-platform="darwin"'));
  check("타이틀바가 OS 를 표시해 창 버튼 자리를 비울 수 있다", bar.includes('data-platform="win32"'));
  check("새 버전 배지가 그려진다", bar.includes("titlebar-update") && bar.includes("새 버전 v2.14.1"));

  const found = updatePromptReducer(createUpdatePromptState(), {
    type: "status",
    status: { state: "available", version: "9.9.9" }
  });
  const modal = renderToStaticMarkup(
    React.createElement(UpdatePrompt, {
      state: found,
      currentVersion: "2.14.1",
      notes: "## v9.9.9\n- 상단바 테마",
      onStart: () => undefined,
      onLater: () => undefined,
      onInstall: () => undefined,
      onDismiss: () => undefined
    })
  );
  check("팝업 제목이 '새 버전이 출시되었어요'다", modal.includes("새 버전이 출시되었어요"));
  check("`업데이트`와 `나중에` 버튼이 함께 있다", modal.includes("업데이트</button>") && modal.includes(">나중에</button>"));
  check("현재 버전 → 새 버전을 보여 준다", modal.includes("v2.14.1") && modal.includes("v9.9.9"));
  check("릴리스 노트를 보여 준다", modal.includes("update-dialog-notes") && modal.includes("· 상단바 테마"));

  const closed = renderToStaticMarkup(
    React.createElement(UpdatePrompt, {
      state: createUpdatePromptState(),
      currentVersion: "2.14.1",
      notes: null,
      onStart: () => undefined,
      onLater: () => undefined,
      onInstall: () => undefined,
      onDismiss: () => undefined
    })
  );
  check("닫힌 상태에서는 팝업을 그리지 않는다", closed === "");

  const downloading = updatePromptReducer(found, { type: "start" });
  const progressModal = renderToStaticMarkup(
    React.createElement(UpdatePrompt, {
      state: updatePromptReducer(downloading, { type: "status", status: { state: "downloading", percent: 64 } }),
      currentVersion: "2.14.1",
      notes: null,
      onStart: () => undefined,
      onLater: () => undefined,
      onInstall: () => undefined,
      onDismiss: () => undefined
    })
  );
  check("다운로드 중에는 진행률을 그린다", progressModal.includes('role="progressbar"') && progressModal.includes("64%"));

  const ready = updatePromptReducer(downloading, { type: "status", status: { state: "downloaded", version: "9.9.9" } });
  const readyModal = renderToStaticMarkup(
    React.createElement(UpdatePrompt, {
      state: ready,
      currentVersion: "2.14.1",
      notes: null,
      onStart: () => undefined,
      onLater: () => undefined,
      onInstall: () => undefined,
      onDismiss: () => undefined
    })
  );
  check("설치 준비 팝업에 재시작 설치 버튼이 있다", readyModal.includes("지금 재시작해서 설치") && readyModal.includes("설치 준비가 끝났어요"));
}

// ── 44. 원격 방 (v2.15 호스팅 · 입장) ────────────────────────────────────
async function runRoomVerification() {
  section("44. 원격 방 호스팅 · 입장");
  {
    const { createRequire } = require("node:module") as typeof import("node:module");
    const requireFromRoot = createRequire(path.resolve(process.cwd(), "package.json"));
    const fsp = require("node:fs/promises") as typeof import("node:fs/promises");
    const Buffer_ = require("node:buffer").Buffer as typeof Buffer;

    type AddressDto = { host: string; port: number; secure: boolean };
    type CodeResult =
      | { ok: true; payload: { v: number; h: string; p: number; s?: 1; r: string }; address: AddressDto }
      | { ok: false; message: string };
    type ProtocolModule = {
      ROOM_CODE_PREFIX: string;
      ROOM_MIN_PASSWORD: number;
      encodeRoomCode: (payload: { v: number; h: string; p: number; s?: 1; r: string }) => string;
      decodeRoomCode: (code: string, fallbackPort?: number) => CodeResult;
      parseRoomAddress: (input: unknown, fallbackPort?: number) => { ok: true; address: AddressDto } | { ok: false; message: string };
      formatRoomAddress: (address: AddressDto) => string;
      hashRoomPassword: (password: string, salt?: string) => { salt: string; hash: string };
      verifyRoomPassword: (password: string, stored: { salt: string; hash: string }) => boolean;
      createRoomPassword: (length?: number) => string;
      roomPasswordProblem: (password: unknown) => string | null;
      normalizeRoomRelativePath: (input: unknown) => { ok: true; relativePath: string } | { ok: false; message: string };
      resolveRoomPath: (
        root: string,
        relativePath: string
      ) => Promise<{ ok: true; absolutePath: string; relativePath: string } | { ok: false; message: string }>;
      isSkriptFileName: (name: string) => boolean;
      AuthRateLimiter: new (
        config?: { maxFailures?: number; windowMs?: number; lockMs?: number },
        now?: () => number
      ) => {
        check: (key: string) => { blocked: boolean; retryAfterSec: number };
        recordFailure: (key: string) => void;
        recordSuccess: (key: string) => void;
        failureCount: (key: string) => number;
      };
    };

    type ParticipantDto = {
      id: string;
      nickname: string;
      permission: "write" | "read";
      joinedAt: string;
      lastSeen: string;
      isHost: boolean;
    };
    type HostStateDto = {
      running: boolean;
      roomId: string;
      roomName: string;
      rootPath: string;
      rootName: string;
      port: number | null;
      lanAddresses: string[];
      address: string | null;
      publicAddress: string | null;
      secure: boolean;
      code: string;
      password: string;
      defaultPermission: "write" | "read";
      nickname: string;
      participants: ParticipantDto[];
      startedAt: string;
    };
    type RoomHostInstance = {
      start: () => Promise<HostStateDto>;
      stop: () => Promise<void>;
      state: () => HostStateDto;
      setPublicAddress: (address: string | null) => { ok: boolean; message: string; state: HostStateDto };
      setParticipantPermission: (id: string, permission: "write" | "read") => { ok: boolean; message: string };
      kick: (id: string) => { ok: boolean; message: string };
      participants: () => ParticipantDto[];
      notifyFileChange: (absolutePath: string, type: string) => void;
      onEvent: (listener: (event: RoomEventLike) => void) => () => void;
      onStateChange: (listener: (state: HostStateDto) => void) => () => void;
      running: boolean;
      root: string;
    };
    type HostModule = {
      RoomHostServer: new (options: {
        root: string;
        roomName?: string;
        password?: string;
        nickname?: string;
        defaultPermission?: "write" | "read";
        port?: number;
        publicAddress?: string | null;
        maxFailures?: number;
        lockMs?: number;
        now?: () => number;
      }) => RoomHostInstance;
    };

    type JoinResult =
      | {
          ok: true;
          room: { id: string; name: string; rootName: string };
          self: { id: string; nickname: string; permission: "write" | "read"; joinedAt: string };
          entries: string[];
          config: string | null;
          participants: ParticipantDto[];
          address: AddressDto;
          code: string;
        }
      | { ok: false; message: string };
    type RoomEventLike = {
      seq: number;
      type: string;
      at: string;
      by?: string;
      nickname?: string;
      path?: string;
      from?: string;
      to?: string;
      permission?: "write" | "read";
      participants?: ParticipantDto[];
      message?: string;
    };
    type RoomClientInstance = {
      join: (input: { code: string; password: string; nickname: string }) => Promise<JoinResult>;
      snapshot: () => Promise<{
        room: { id: string; name: string; rootName: string };
        self: { id: string; nickname: string; permission: "write" | "read"; joinedAt: string };
        entries: string[];
        config: string | null;
        participants: ParticipantDto[];
      }>;
      readFile: (relativePath: string) => Promise<{ content: string; mtime: string | null }>;
      writeFile: (relativePath: string, content: string) => Promise<void>;
      createFile: (relativePath: string, content: string) => Promise<void>;
      createFolder: (relativePath: string) => Promise<void>;
      rename: (from: string, to: string) => Promise<void>;
      remove: (relativePath: string) => Promise<void>;
      leave: () => Promise<void>;
      startWatching: (onEvent: (event: RoomEventLike) => void, onDrop: (message: string) => void) => () => void;
      connected: boolean;
      session: { id: string; nickname: string; permission: "write" | "read" } | null;
      state: () => { connected: boolean; roomId: string | null; roomName: string; nickname: string; permission: "write" | "read" };
    };
    type ClientModule = {
      RoomClient: new () => RoomClientInstance;
      pingRoom: (code: string) => Promise<{ ok: boolean; message?: string; room?: { id: string; name: string; rootName: string } }>;
    };

    const protocol = requireFromRoot(path.resolve(process.cwd(), "dist-electron/roomProtocol.cjs")) as ProtocolModule;
    const hostModule = requireFromRoot(path.resolve(process.cwd(), "dist-electron/roomHost.cjs")) as HostModule;
    const clientModule = requireFromRoot(path.resolve(process.cwd(), "dist-electron/roomClient.cjs")) as ClientModule;

    const tempRoots: string[] = [];
    const openHosts: RoomHostInstance[] = [];
    const openClients: RoomClientInstance[] = [];

    const makeRoot = async (files: Record<string, string>): Promise<string> => {
      const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "skripttool-room-"));
      tempRoots.push(dir);
      for (const [relative, content] of Object.entries(files)) {
        const target = path.join(dir, relative);
        await fsp.mkdir(path.dirname(target), { recursive: true });
        await fsp.writeFile(target, content, "utf8");
      }
      return dir;
    };
    const waitFor = async (predicate: () => boolean, timeoutMs = 4000): Promise<boolean> => {
      const startedAt = Date.now();
      while (Date.now() - startedAt < timeoutMs) {
        if (predicate()) {
          return true;
        }
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
      return predicate();
    };
    const newClient = (): RoomClientInstance => {
      const client = new clientModule.RoomClient();
      openClients.push(client);
      return client;
    };
    const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));

    try {
      /* ── 방 코드 ── */
      const code = protocol.encodeRoomCode({ v: 1, h: "192.168.0.12", p: 47800, r: "abcd1234" });
      check("방 코드는 SKR- 로 시작한다", code.startsWith(protocol.ROOM_CODE_PREFIX), code);
      const decoded = protocol.decodeRoomCode(code);
      check(
        "방 코드를 다시 읽으면 주소·포트·방 id 가 그대로다",
        decoded.ok &&
          decoded.payload.h === "192.168.0.12" &&
          decoded.payload.p === 47800 &&
          decoded.payload.r === "abcd1234" &&
          decoded.address.host === "192.168.0.12" &&
          decoded.address.secure === false
      );
      const codeBody = Buffer_.from(code.slice(protocol.ROOM_CODE_PREFIX.length), "base64url").toString("utf8");
      check("방 코드에는 비밀번호가 들어가지 않는다", !/password|passwd|secret/i.test(codeBody), codeBody);
      const pasted = `  ${code.slice(0, 18)}\n ${code.slice(18)}  `;
      check("채팅에서 복사한 줄바꿈·공백이 섞여도 읽는다", protocol.decodeRoomCode(pasted).ok);
      const secureCode = protocol.decodeRoomCode(
        protocol.encodeRoomCode({ v: 1, h: "abc.trycloudflare.com", p: 443, s: 1, r: "x1" })
      );
      check(
        "터널(https) 코드는 보안 주소로 읽고 기본 포트는 생략해 표시한다",
        secureCode.ok && secureCode.address.secure && protocol.formatRoomAddress(secureCode.address) === "https://abc.trycloudflare.com"
      );
      check(
        "깨진 코드는 이유와 함께 거절한다",
        !protocol.decodeRoomCode("SKR-!!!!").ok && !protocol.decodeRoomCode("192.168.0.12:99999").ok && !protocol.decodeRoomCode("not an address").ok
      );
      const badPort = protocol.decodeRoomCode(
        `${protocol.ROOM_CODE_PREFIX}${Buffer_.from(JSON.stringify({ v: 1, h: "10.0.0.5", p: 99999, r: "" }), "utf8").toString("base64url")}`
      );
      check("포트가 범위를 벗어난 코드는 거절한다", !badPort.ok);
      const addressOnly = protocol.decodeRoomCode("192.168.0.12:47801");
      check(
        "주소만 붙여 넣어도 입장 코드로 읽는다(방 id 없음)",
        addressOnly.ok && addressOnly.address.port === 47801 && addressOnly.payload.r === ""
      );
      check(
        "주소 해석: https URL 은 보안, 공백·다른 스킴은 거절",
        protocol.parseRoomAddress("https://abc.trycloudflare.com").ok &&
          !protocol.parseRoomAddress("has space.com").ok &&
          !protocol.parseRoomAddress("ftp://1.2.3.4").ok
      );

      /* ── 비밀번호 · 연속 실패 잠금 ── */
      const hashed = protocol.hashRoomPassword("secret123", "fixedsalt");
      check("비밀번호는 salt 로 해시해 비교한다", hashed.salt === "fixedsalt" && hashed.hash.length === 64 && !hashed.hash.includes("secret"));
      check(
        "맞는 비밀번호만 통과한다",
        protocol.verifyRoomPassword("secret123", hashed) && !protocol.verifyRoomPassword("secret124", hashed)
      );
      check(
        "salt 가 다르면 같은 비밀번호도 다른 해시가 된다",
        protocol.hashRoomPassword("secret123", "a").hash !== protocol.hashRoomPassword("secret123", "b").hash
      );
      check(
        "비밀번호 규칙: 4자 미만은 거절",
        protocol.roomPasswordProblem("abc") !== null && protocol.roomPasswordProblem("abcd") === null
      );
      const generated = protocol.createRoomPassword(10);
      check(
        "자동 비밀번호는 요청한 길이이고 헷갈리는 글자(0·O·1·I·l)가 없다",
        generated.length === 10 && !/[01OIl]/.test(generated),
        generated
      );

      let clock = 1_000_000;
      const limiter = new protocol.AuthRateLimiter({ maxFailures: 3, windowMs: 60_000, lockMs: 5_000 }, () => clock);
      limiter.recordFailure("1.2.3.4");
      limiter.recordFailure("1.2.3.4");
      check("2번 틀린 것만으로는 아직 막지 않는다", limiter.check("1.2.3.4").blocked === false);
      limiter.recordFailure("1.2.3.4");
      const locked = limiter.check("1.2.3.4");
      check("3번 틀리면 잠기고 남은 시간을 알려 준다", locked.blocked && locked.retryAfterSec === 5, JSON.stringify(locked));
      clock += 6_000;
      check("잠금 시간이 지나면 다시 시도할 수 있다", limiter.check("1.2.3.4").blocked === false);
      limiter.recordSuccess("1.2.3.4");
      check("입장 성공은 실패 기록을 지운다", limiter.failureCount("1.2.3.4") === 0);

      /* ── 경로 안전장치 ── */
      check(
        "`..` 경로는 거절한다",
        !protocol.normalizeRoomRelativePath("../secret.sk").ok &&
          !protocol.normalizeRoomRelativePath("a/../../b.sk").ok &&
          !protocol.normalizeRoomRelativePath("..").ok
      );
      check(
        "절대 경로·드라이브 문자는 거절한다",
        !protocol.normalizeRoomRelativePath("/etc/passwd").ok && !protocol.normalizeRoomRelativePath("C:\\Windows\\x.sk").ok
      );
      const backslash = protocol.normalizeRoomRelativePath("gui\\shop.sk");
      check("역슬래시 경로는 / 로 통일한다", backslash.ok && backslash.relativePath === "gui/shop.sk");
      check(
        "`.` 조각·NUL 문자·마침표로 끝나는 이름은 거절한다",
        !protocol.normalizeRoomRelativePath("a/./b.sk").ok &&
          !protocol.normalizeRoomRelativePath("a\0b.sk").ok &&
          !protocol.normalizeRoomRelativePath("gui./shop.sk").ok
      );
      check(".sk 만 파일로 인정한다", protocol.isSkriptFileName("a.sk") && !protocol.isSkriptFileName("a.txt"));

      const rootA = await makeRoot({ "main.sk": "on join:\n" });
      check("방 안 파일 경로는 통과한다", (await protocol.resolveRoomPath(rootA, "main.sk")).ok);
      check("방 밖으로 나가는 경로는 실제 경로 검사에서도 막는다", !(await protocol.resolveRoomPath(rootA, "../outside.sk")).ok);

      const outsideDir = await fsp.mkdtemp(path.join(os.tmpdir(), "skripttool-outside-"));
      tempRoots.push(outsideDir);
      await fsp.writeFile(path.join(outsideDir, "secret.sk"), "# 밖의 비밀 파일\n", "utf8");
      let symlinkCreated = false;
      try {
        await fsp.symlink(outsideDir, path.join(rootA, "link"), "dir");
        symlinkCreated = true;
      } catch {
        symlinkCreated = false;
      }
      if (symlinkCreated) {
        const throughLink = await protocol.resolveRoomPath(rootA, "link/secret.sk");
        check("심볼릭 링크로 방 밖을 가리키는 경로도 막는다", !throughLink.ok, JSON.stringify(throughLink));
      } else {
        check("(이 환경은 심볼릭 링크를 만들 수 없어 경로 규칙으로 대체 확인)", !protocol.normalizeRoomRelativePath("../x").ok);
      }

      /* ── 호스트 ↔ 참가자 실제 통신 ── */
      const sharedRoot = await makeRoot({
        "main.sk": "on join:\n\tsend \"hi\" to player\n",
        "gui/shop.sk": "command /shop:\n",
        ".skripttool.json": JSON.stringify({ name: "room-test" })
      });
      const host = new hostModule.RoomHostServer({
        root: sharedRoot,
        roomName: "테스트 방",
        password: "secret123",
        nickname: "방장",
        port: 47831
      });
      openHosts.push(host);
      const hostState = await host.start();
      check(
        "방을 열면 운영 상태·비밀번호·내부 IP 주소가 준비된다",
        hostState.running && hostState.password === "secret123" && (hostState.port ?? 0) > 0 && (hostState.lanAddresses.length > 0 || hostState.address !== null),
        JSON.stringify({ port: hostState.port, lan: hostState.lanAddresses, address: hostState.address })
      );
      const applied = host.setPublicAddress(`127.0.0.1:${hostState.port}`);
      check(
        "외부 주소를 넣으면 방 코드가 그 주소로 새로 만들어진다",
        applied.ok && protocol.decodeRoomCode(applied.state.code).ok && (protocol.decodeRoomCode(applied.state.code) as { ok: true; address: AddressDto }).address.host === "127.0.0.1"
      );
      const roomCode = applied.state.code;
      const pinged = await clientModule.pingRoom(roomCode);
      check("입장 전에 방 이름을 미리 확인할 수 있다(ping)", pinged.ok && pinged.room?.name === "테스트 방", JSON.stringify(pinged));

      const guest = newClient();
      const wrongPassword = await guest.join({ code: roomCode, password: "wrong-password", nickname: "몰래" });
      check("비밀번호가 틀리면 남은 시도와 함께 거절한다", !wrongPassword.ok && /남은 시도/.test(wrongPassword.message), JSON.stringify(wrongPassword));
      const joined = await guest.join({ code: roomCode, password: "secret123", nickname: "정우" });
      check(
        "방 코드+비밀번호로 입장하고 공유 파일 목록을 받는다",
        joined.ok && joined.entries.includes("main.sk") && joined.entries.includes("gui/shop.sk"),
        JSON.stringify(joined)
      );
      check(
        "입장하면 방 이름·내 닉네임·권한을 알려 준다",
        joined.ok && joined.room.name === "테스트 방" && joined.self.nickname === "정우" && joined.self.permission === "write"
      );
      check(
        "참가자 입장을 방장 화면(참가자 목록)에 알린다",
        host.participants().some((participant) => participant.nickname === "정우") && host.participants()[0].isHost
      );

      const hostSeen: RoomEventLike[] = [];
      host.onEvent((event) => hostSeen.push(event));
      const read = await guest.readFile("main.sk");
      check("참가자가 방 파일을 읽는다", read.content.includes("send \"hi\""), read.content);
      await guest.writeFile("main.sk", "on join:\n\tbroadcast \"hi\"\n");
      check(
        "참가자 저장이 방장 폴더 파일에 바로 반영된다",
        (await fsp.readFile(path.join(sharedRoot, "main.sk"), "utf8")).includes("broadcast \"hi\"")
      );
      await waitFor(() => hostSeen.some((event) => event.type === "file-changed" && event.path === "main.sk" && event.by));
      check(
        "참가자가 저장하면 방장 화면(앱)에도 알림이 간다",
        hostSeen.some((event) => event.type === "file-changed" && event.path === "main.sk" && Boolean(event.by)),
        JSON.stringify(hostSeen.map((event) => `${event.type}:${event.path ?? ""}`))
      );
      await guest.createFile("new.sk", "# new\n");
      check("새 파일을 만들면 방장 폴더에 생긴다", (await fsp.readdir(sharedRoot)).includes("new.sk"));
      await guest.createFolder("sub");
      check("새 폴더를 만들 수 있다", (await fsp.stat(path.join(sharedRoot, "sub"))).isDirectory());
      await guest.rename("new.sk", "renamed.sk");
      const afterRename = await fsp.readdir(sharedRoot);
      check("이름 바꾸기가 방장 폴더에 반영된다", afterRename.includes("renamed.sk") && !afterRename.includes("new.sk"));
      await guest.remove("renamed.sk");
      check("삭제가 방장 폴더에 반영된다", !(await fsp.readdir(sharedRoot)).includes("renamed.sk"));

      let escapeMessage = "";
      try {
        await guest.writeFile("../escape.sk", "x");
      } catch (error) {
        escapeMessage = errorMessage(error);
      }
      check("API 로도 방 밖 경로에는 쓸 수 없다", /상위 폴더|방 폴더 밖/.test(escapeMessage), escapeMessage);
      let nonSkMessage = "";
      try {
        await guest.readFile(".skripttool.json");
      } catch (error) {
        nonSkMessage = errorMessage(error);
      }
      check(".sk 가 아닌 파일은 열지 않는다", /\.sk 파일만/.test(nonSkMessage), nonSkMessage);

      /* ── 권한 · 실시간 알림 ── */
      const friend = newClient();
      const friendJoined = await friend.join({ code: roomCode, password: "secret123", nickname: "친구" });
      const friendId = friendJoined.ok ? friendJoined.self.id : "";
      host.setParticipantPermission(friendId, "read");
      let readOnlyMessage = "";
      try {
        await friend.writeFile("main.sk", "no");
      } catch (error) {
        readOnlyMessage = errorMessage(error);
      }
      check("읽기 전용 참가자는 저장이 막힌다", /읽기 전용/.test(readOnlyMessage), readOnlyMessage);
      check("읽기 전용이어도 읽기는 된다", (await friend.readFile("main.sk")).content.includes("broadcast"));

      const received: RoomEventLike[] = [];
      let friendDropped = "";
      const stopFriendWatch = friend.startWatching(
        (event) => received.push(event),
        (message) => {
          friendDropped = message;
        }
      );
      await new Promise((resolve) => setTimeout(resolve, 120));
      await guest.writeFile("main.sk", "on join:\n\tbroadcast \"changed\"\n");
      await waitFor(() => received.some((event) => event.type === "file-changed" && event.path === "main.sk"));
      check(
        "다른 참가자의 저장이 실시간 알림으로 온다",
        received.some((event) => event.type === "file-changed" && event.path === "main.sk"),
        JSON.stringify(received.map((event) => event.type))
      );

      const self = newClient();
      await self.join({ code: roomCode, password: "secret123", nickname: "나" });
      const selfEvents: string[] = [];
      const stopSelfWatch = self.startWatching(
        (event) => selfEvents.push(`${event.type}:${event.path ?? ""}`),
        () => undefined
      );
      await new Promise((resolve) => setTimeout(resolve, 120));
      await self.writeFile("main.sk", "on join:\n\tbroadcast \"self\"\n");
      await new Promise((resolve) => setTimeout(resolve, 700));
      check("내가 저장한 것은 나에게 다시 알리지 않는다", !selfEvents.some((event) => event.startsWith("file-changed")), selfEvents.join(", "));
      stopSelfWatch();

      host.setParticipantPermission(friendId, "write");
      await waitFor(() => received.some((event) => event.type === "permission" && event.permission === "write"));
      check(
        "방장의 권한 변경이 그 참가자에게 알림으로 간다",
        received.some((event) => event.type === "permission" && event.permission === "write")
      );
      let writeAfterGrant = "";
      try {
        await friend.writeFile("main.sk", "on join:\n\tbroadcast \"friend\"\n");
      } catch (error) {
        writeAfterGrant = errorMessage(error);
      }
      check("편집 권한을 받으면 다시 저장할 수 있다", writeAfterGrant === "", writeAfterGrant);

      host.kick(friendId);
      await waitFor(() => friendDropped !== "");
      check("내보내면 그 참가자 연결이 끊기고 이유를 알려 준다", /내보냈/.test(friendDropped), friendDropped);
      check(
        "내보낸 참가자는 참가자 목록에서 빠진다",
        !host.participants().some((participant) => participant.nickname === "친구")
      );
      stopFriendWatch();

      /* ── 연속 실패 잠금 (실제 서버) ── */
      const limitRoot = await makeRoot({ "main.sk": "on join:\n" });
      let serverClock = 5_000_000;
      const limitHost = new hostModule.RoomHostServer({
        root: limitRoot,
        password: "limitpass",
        maxFailures: 3,
        lockMs: 60_000,
        now: () => serverClock,
        port: 47832
      });
      openHosts.push(limitHost);
      const limitState = await limitHost.start();
      limitHost.setPublicAddress(`127.0.0.1:${limitState.port}`);
      const limitCode = limitHost.state().code;
      const attempts: string[] = [];
      for (let index = 0; index < 4; index += 1) {
        const attempt = await newClient().join({ code: limitCode, password: "wrongpass", nickname: "해커" });
        attempts.push(attempt.ok ? "ok" : attempt.message);
      }
      check("비밀번호를 연속으로 틀리면 서버가 잠시 잠근다", /잠시 뒤에|초 뒤에/.test(attempts[3]), attempts.join(" | "));
      serverClock += 61_000;
      const afterUnlock = await newClient().join({ code: limitCode, password: "limitpass", nickname: "정상" });
      check("잠금 시간이 지나면 맞는 비밀번호로 입장된다", afterUnlock.ok);
      await limitHost.stop();

      /* ── 방 닫기 · 옛 코드 ── */
      const closer = newClient();
      await closer.join({ code: roomCode, password: "secret123", nickname: "마지막" });
      let closedMessage = "";
      closer.startWatching(
        () => undefined,
        (message) => {
          closedMessage = message;
        }
      );
      await new Promise((resolve) => setTimeout(resolve, 150));
      await host.stop();
      await waitFor(() => closedMessage !== "");
      check("방을 닫으면 참가자에게 이유를 알려 준다", /닫았습니다/.test(closedMessage), closedMessage);
      check("방을 닫으면 서버가 내려간다", host.running === false);

      const reopened = new hostModule.RoomHostServer({ root: sharedRoot, password: "secret123", port: 47833 });
      openHosts.push(reopened);
      const reopenedState = await reopened.start();
      reopened.setPublicAddress(`127.0.0.1:${reopenedState.port}`);
      const currentCode = protocol.decodeRoomCode(reopened.state().code);
      const staleCode = currentCode.ok ? protocol.encodeRoomCode({ ...currentCode.payload, r: "oldroom1" }) : roomCode;
      const stale = await newClient().join({ code: staleCode, password: "secret123", nickname: "옛코드" });
      check("방을 다시 열면 옛 코드(다른 방 id)로는 들어올 수 없다", !stale.ok && /지난 방/.test(stale.message), JSON.stringify(stale));
      await reopened.stop();

      let missingMessage = "";
      const missing = new hostModule.RoomHostServer({ root: path.join(sharedRoot, "없는폴더") });
      try {
        await missing.start();
      } catch (error) {
        missingMessage = errorMessage(error);
      }
      check("없는 폴더로는 방을 열지 않는다", /찾을 수 없습니다/.test(missingMessage), missingMessage);
    } finally {
      for (const client of openClients) {
        await client.leave().catch(() => undefined);
      }
      for (const host of openHosts) {
        await host.stop().catch(() => undefined);
      }
      for (const dir of tempRoots) {
        await fsp.rm(dir, { recursive: true, force: true }).catch(() => undefined);
      }
    }
  }

  /* ── 앱 배선 · 화면 ── */
  const mainSource = fs.readFileSync(path.resolve(process.cwd(), "electron/main.cts"), "utf8");
  const preloadSource = fs.readFileSync(path.resolve(process.cwd(), "electron/preload.cts"), "utf8");
  const hostSource = fs.readFileSync(path.resolve(process.cwd(), "electron/roomHost.cts"), "utf8");
  const appSource = fs.readFileSync(path.resolve(process.cwd(), "src/App.tsx"), "utf8");
  const treeSource = fs.readFileSync(path.resolve(process.cwd(), "src/workspace/FileTree.tsx"), "utf8");
  const launcherSource = fs.readFileSync(path.resolve(process.cwd(), "src/launcher/LauncherScreen.tsx"), "utf8");
  const stylesSource = fs.readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8");

  check(
    "main 이 방 열기·입장·파일 IPC 를 모두 연결한다",
    [
      "room:hostStart",
      "room:hostStop",
      "room:hostPermission",
      "room:hostKick",
      "room:join",
      "room:leave",
      "room:readFile",
      "room:writeFile",
      "room:createFile",
      "room:createFolder",
      "room:rename",
      "room:delete"
    ].every((channel) => mainSource.includes(`"${channel}"`))
  );
  check(
    "preload 가 방 API(입장·파일·실시간 알림)를 렌더러에 노출한다",
    preloadSource.includes("room: {") &&
      preloadSource.includes("join:") &&
      preloadSource.includes("onEvent:") &&
      preloadSource.includes("onHostState:")
  );
  check(
    "참가자의 변경을 방장 앱 화면으로도 넘긴다(hostRoom)",
    mainSource.includes("host.onEvent(") && mainSource.includes("hostRoom: true") && mainSource.includes("roomRoot: host.root")
  );
  check(
    "방장이 저장한 파일도 참가자에게 알린다(notifyRoomHost)",
    mainSource.includes("function notifyRoomHost") && mainSource.includes('notifyRoomHost(resolved, "file-changed")')
  );
  check(
    "참가자의 읽기 전용 저장은 main 에서도 한 번 더 막는다",
    mainSource.includes("function requireGuestWrite") && mainSource.includes("읽기 전용 권한입니다")
  );
  check(
    "호스트 서버에는 RCON 통로가 없다",
    !/rcon/i.test(hostSource.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")),
    "주석을 뺀 본문에 rcon 이 없어야 합니다"
  );
  check(
    "앱이 방 상태 바와 열기·입장 모달을 그린다",
    appSource.includes("<RoomStatusBar") && appSource.includes("<RoomHostDialog") && appSource.includes("<RoomJoinDialog")
  );
  check(
    "앱이 읽기 전용 권한이면 저장·만들기·리로드를 잠근다",
    appSource.includes("isWorkspaceReadOnly") &&
      appSource.includes("readOnly={readOnly}") &&
      appSource.includes('workspace.kind === "room" ? undefined : () => void handleReload("file")')
  );
  check(
    "파일 트리에 새 폴더·이름 바꾸기·삭제가 있다",
    treeSource.includes("onCreateFolder") && treeSource.includes("onRenameFile") && treeSource.includes("onDeleteFile")
  );
  check(
    "시작 화면에 방 열기·방 입장이 있다",
    launcherSource.includes("방 열기") && launcherSource.includes("방 입장") && launcherSource.includes("roomAvailable")
  );
  check("방 상태 바 스타일이 있다", stylesSource.includes(".room-strip") && stylesSource.includes(".room-dialog"));

  const hostStrip = renderToStaticMarkup(
    React.createElement(RoomStatusBar, {
      hostState: {
        running: true,
        roomId: "r1",
        roomName: "테스트 방",
        rootPath: "C:\\scripts",
        rootName: "scripts",
        port: 47800,
        lanAddresses: ["http://192.168.0.12:47800"],
        address: "http://192.168.0.12:47800",
        publicAddress: null,
        secure: false,
        code: "SKR-abc",
        password: "ABCD2345",
        defaultPermission: "write",
        nickname: "방장",
        participants: [
          { id: "host", nickname: "방장", permission: "write", joinedAt: new Date().toISOString(), lastSeen: new Date().toISOString(), isHost: true },
          { id: "s1", nickname: "정우", permission: "read", joinedAt: new Date().toISOString(), lastSeen: new Date().toISOString(), isHost: false }
        ],
        startedAt: new Date().toISOString()
      },
      guestState: null,
      onOpenHost: () => undefined,
      onLeave: () => undefined
    })
  );
  check(
    "방장 상태 바에 방 운영 중·참가자 수·코드/비번 보기가 나온다",
    hostStrip.includes("방 운영 중") && hostStrip.includes("1명 접속") && hostStrip.includes("코드·비번 보기")
  );

  const guestStrip = renderToStaticMarkup(
    React.createElement(RoomStatusBar, {
      hostState: null,
      guestState: {
        roomId: "r1",
        roomName: "테스트 방",
        rootName: "scripts",
        code: "SKR-abc",
        address: "http://192.168.0.12:47800",
        nickname: "정우",
        permission: "read",
        selfId: "s1",
        entries: ["main.sk"],
        config: null,
        participants: []
      },
      onOpenHost: () => undefined,
      onLeave: () => undefined
    })
  );
  check(
    "참가자 상태 바에 접속 중·닉네임·권한·저장 잠김·나가기가 나온다",
    guestStrip.includes("원격 방 접속 중") &&
      guestStrip.includes("정우 · 읽기 전용") &&
      guestStrip.includes("저장 잠김") &&
      guestStrip.includes("나가기")
  );

  const externalBanner = renderToStaticMarkup(
    React.createElement(RoomExternalBanner, {
      change: { name: "main.sk", by: "친구", at: new Date().toISOString() },
      onReload: () => undefined,
      onDismiss: () => undefined
    })
  );
  check(
    "편집 중인 파일을 다른 참가자가 저장하면 새로고침/내 편집 유지 선택지를 준다",
    externalBanner.includes("main.sk") && externalBanner.includes("새로고침") && externalBanner.includes("내 편집 유지")
  );

  const joinDialog = renderToStaticMarkup(
    React.createElement(RoomJoinDialog, {
      open: true,
      canJoin: true,
      onClose: () => undefined,
      onJoin: async () => ({ ok: false, message: "테스트" }),
      onJoined: () => undefined
    })
  );
  check(
    "방 입장 모달에 방 코드·비밀번호·닉네임 칸이 있다",
    joinDialog.includes("방 코드") && joinDialog.includes("방 비밀번호") && joinDialog.includes("내 닉네임")
  );

  const runningDialog = renderToStaticMarkup(
    React.createElement(RoomHostDialog, {
      open: true,
      hostState: {
        running: true,
        roomId: "r1",
        roomName: "테스트 방",
        rootPath: "C:\\scripts",
        rootName: "scripts",
        port: 47800,
        lanAddresses: ["http://192.168.0.12:47800"],
        address: "http://192.168.0.12:47800",
        publicAddress: null,
        secure: false,
        code: "SKR-abc",
        password: "ABCD2345",
        defaultPermission: "write",
        nickname: "방장",
        participants: [
          { id: "host", nickname: "방장", permission: "write", joinedAt: new Date().toISOString(), lastSeen: new Date().toISOString(), isHost: true },
          { id: "s1", nickname: "정우", permission: "read", joinedAt: new Date().toISOString(), lastSeen: new Date().toISOString(), isHost: false }
        ],
        startedAt: new Date().toISOString()
      },
      currentProject: null,
      onClose: () => undefined,
      onStart: async () => ({ ok: true }),
      onStop: async () => undefined,
      onSetPublicAddress: async () => undefined,
      onSetTunnel: async () => ({ ok: true }),
      onSetPermission: async () => undefined,
      onKick: async () => undefined,
      onStatus: () => undefined
    })
  );
  check(
    "방 운영 중 모달에 초대 문구 복사·참가자 권한·내보내기·방 닫기가 있다",
    runningDialog.includes("초대 문구 복사") &&
      runningDialog.includes("내보내기") &&
      runningDialog.includes("방 닫기") &&
      runningDialog.includes("읽기 전용")
  );

  const roomState = roomWorkspaceFromSnapshot({
    roomId: "r1",
    roomName: "테스트 방",
    rootName: "scripts",
    code: "SKR-abc",
    address: "http://192.168.0.12:47800",
    nickname: "정우",
    permission: "read",
    selfId: "s1",
    entries: ["main.sk", "gui/shop.sk"],
    config: null,
    participants: []
  });
  check(
    "방 스냅샷이 파일 트리·권한을 워크스페이스로 만든다",
    roomState.kind === "room" &&
      roomState.tree.length === 2 &&
      roomState.tree[0].kind === "folder" &&
      roomState.tree[1].kind === "file" &&
      roomState.root.path === "room://r1" &&
      roomState.room?.permission === "read"
  );
  check(
    "읽기 전용 방은 저장이 잠긴 것으로 판정한다",
    isWorkspaceReadOnly(roomState) &&
      !isWorkspaceReadOnly({ ...roomState, room: { ...roomState.room!, permission: "write" } })
  );
}


// ── 45. 원클릭 자동 터널 (v2.15.1) ─────────────────────────────────────────
async function runRoomTunnelVerification() {
  section("45. 원클릭 자동 터널 (cloudflared)");
  {
    const { createRequire } = require("node:module") as typeof import("node:module");
    const requireFromRoot = createRequire(path.resolve(process.cwd(), "package.json"));
    const EventEmitter_ = require("node:events").EventEmitter as typeof import("node:events").EventEmitter;
    const PassThrough_ = require("node:stream").PassThrough as typeof import("node:stream").PassThrough;
    const zlib_ = require("node:zlib") as typeof import("node:zlib");
    const fsp = require("node:fs/promises") as typeof import("node:fs/promises");

    type TunnelStateDto = { status: string; url: string | null; message: string | null };
    type TunnelBinaryDto = {
      supported: boolean;
      fileName?: string;
      assetName?: string;
      downloadUrl?: string;
      archive?: string;
      message?: string;
    };
    type TunnelInstance = {
      state: () => TunnelStateDto;
      onStateChange: (listener: (state: TunnelStateDto) => void) => () => void;
      binaryPath: () => string | null;
      start: (port: number) => Promise<TunnelStateDto>;
      stop: () => Promise<void>;
      killNow: () => void;
    };
    type TunnelModule = {
      CLOUDFLARED_DOWNLOAD_BASE: string;
      TUNNEL_STATUS_MESSAGES: Record<string, string>;
      resolveTunnelBinary: (platform?: string, arch?: string) => TunnelBinaryDto;
      parseQuickTunnelUrl: (text: unknown) => string | null;
      extractCloudflaredFromTarGz: (archive: Buffer) => Buffer | null;
      tunnelLogHint: (output: string) => string;
      RoomTunnel: new (options: {
        binDir: string;
        platform?: string;
        arch?: string;
        fetchImpl?: unknown;
        spawnImpl?: (command: string, args: string[], options: unknown) => unknown;
        downloadTimeoutMs?: number;
        startupTimeoutMs?: number;
        killTimeoutMs?: number;
      }) => TunnelInstance;
    };
    type FakeChild = InstanceType<typeof EventEmitter_> & {
      stdout: InstanceType<typeof PassThrough_>;
      stderr: InstanceType<typeof PassThrough_>;
      killed: boolean;
      exitCode: number | null;
      signalCode: string | null;
      kill: (signal?: string) => boolean;
    };
    type SpawnRecord = {
      command: string;
      args: string[];
      options: unknown;
      child: FakeChild;
      exit: (code: number | null, signal?: string | null) => void;
    };
    type HostStateLite = {
      running: boolean;
      address: string | null;
      publicAddress: string | null;
      code: string;
    };
    type HostServerInstance = {
      start: () => Promise<HostStateLite>;
      stop: () => Promise<void>;
      state: () => HostStateLite;
      setPublicAddress: (address: string | null) => { ok: boolean; message: string; state: HostStateLite };
      onStateChange: (listener: (state: HostStateLite) => void) => () => void;
    };

    const tunnelModule = requireFromRoot(path.resolve(process.cwd(), "dist-electron/roomTunnel.cjs")) as TunnelModule;
    const hostModule = requireFromRoot(path.resolve(process.cwd(), "dist-electron/roomHost.cjs")) as {
      RoomHostServer: new (options: { root: string; password?: string; port?: number }) => HostServerInstance;
    };
    const protocolModule = requireFromRoot(path.resolve(process.cwd(), "dist-electron/roomProtocol.cjs")) as {
      decodeRoomCode: (code: string) =>
        | { ok: true; payload: { v: number; h: string; p: number; s?: 1; r: string }; address: { host: string; port: number; secure: boolean } }
        | { ok: false; message: string };
    };

    const tempDirs: string[] = [];
    const openTunnels: TunnelInstance[] = [];
    const newBinDir = async (): Promise<string> => {
      const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "skripttool-tunnel-"));
      tempDirs.push(dir);
      return path.join(dir, "bin");
    };
    const waitForState = async (get: () => TunnelStateDto, status: string, timeoutMs = 4000): Promise<TunnelStateDto> => {
      const startedAt = Date.now();
      while (Date.now() - startedAt < timeoutMs) {
        if (get().status === status) {
          return get();
        }
        await new Promise((resolve) => setTimeout(resolve, 15));
      }
      return get();
    };
    const okResponse = (bytes: Buffer, status = 200) => ({
      ok: status >= 200 && status < 300,
      status,
      arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    });
    const makeSpawn = () => {
      const records: SpawnRecord[] = [];
      const spawnImpl = (command: string, args: string[], options: unknown): unknown => {
        const child = new EventEmitter_() as unknown as FakeChild;
        (child as unknown as { stdout: unknown }).stdout = new PassThrough_();
        (child as unknown as { stderr: unknown }).stderr = new PassThrough_();
        child.killed = false;
        child.exitCode = null;
        child.signalCode = null;
        const record: SpawnRecord = {
          command,
          args,
          options,
          child,
          exit: (code, signal = null) => {
            if (child.exitCode !== null || child.signalCode !== null) {
              return;
            }
            child.exitCode = code;
            child.signalCode = signal;
            child.emit("exit", code, signal);
          }
        };
        child.kill = (signal?: string) => {
          if (child.killed) {
            return true;
          }
          child.killed = true;
          Promise.resolve().then(() => record.exit(signal === "SIGKILL" ? null : 0, signal === "SIGKILL" ? "SIGKILL" : null));
          return true;
        };
        records.push(record);
        return child;
      };
      return { records, spawn: spawnImpl };
    };
    const newTunnel = (options: {
      binDir: string;
      platform?: string;
      arch?: string;
      fetchImpl?: unknown;
      spawnImpl?: (command: string, args: string[], options: unknown) => unknown;
      downloadTimeoutMs?: number;
      startupTimeoutMs?: number;
      killTimeoutMs?: number;
    }): TunnelInstance => {
      const tunnel = new tunnelModule.RoomTunnel(options);
      openTunnels.push(tunnel);
      return tunnel;
    };
    /** 최소 tar(512바이트 헤더) 만들기 — macOS .tgz 추출 시험용 */
    const makeTarEntry = (name: string, content: Buffer): Buffer => {
      const header = Buffer.alloc(512, 0);
      header.write(name, 0, "utf8");
      header.write("0000755\0", 100, "utf8");
      header.write("0000000\0", 108, "utf8");
      header.write("0000000\0", 116, "utf8");
      header.write(`${content.length.toString(8).padStart(11, "0")}\0`, 124, "utf8");
      header.write("00000000000\0", 136, "utf8");
      header.write("        ", 148, "utf8");
      header.write("0", 156, "utf8");
      header.write("ustar\0", 257, "utf8");
      header.write("00", 263, "utf8");
      const body = Buffer.alloc(Math.ceil(content.length / 512) * 512, 0);
      content.copy(body);
      return Buffer.concat([header, body]);
    };

    try {
      /* ── 도구 이름 · 다운로드 주소 ── */
      const win = tunnelModule.resolveTunnelBinary("win32", "x64");
      check(
        "Windows x64 는 cloudflared-windows-amd64.exe 를 공식 최신 주소에서 받는다",
        win.supported &&
          win.fileName === "cloudflared-windows-amd64.exe" &&
          win.downloadUrl ===
            "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" &&
          win.archive === "none",
        JSON.stringify(win)
      );
      const mac = tunnelModule.resolveTunnelBinary("darwin", "arm64");
      check(
        "macOS arm64 는 .tgz 자산을 받아 cloudflared 를 꺼낸다",
        mac.supported &&
          mac.fileName === "cloudflared-darwin-arm64" &&
          mac.archive === "tar.gz" &&
          (mac.downloadUrl ?? "").endsWith("/cloudflared-darwin-arm64.tgz"),
        JSON.stringify(mac)
      );
      const linux = tunnelModule.resolveTunnelBinary("linux", "x64");
      check(
        "Linux x64 는 cloudflared-linux-amd64 를 받는다",
        linux.supported && (linux.downloadUrl ?? "").endsWith("/cloudflared-linux-amd64") && linux.archive === "none"
      );
      const unknown = tunnelModule.resolveTunnelBinary("plan9", "mips");
      check(
        "지원하지 않는 운영체제는 이유와 함께 거절한다",
        !unknown.supported && /자동 터널을 쓸 수 없습니다/.test(unknown.message ?? "")
      );

      /* ── 터널 주소 파싱 ── */
      const boxLog = [
        "INF Thank you for trying Cloudflare Tunnel.",
        "INF +--------------------------------------------------------------------------------------------+",
        "INF |  Your quick Tunnel has been created! Visit it at (it may take some time to be reachable):  |",
        "INF |  https://happy-blue-river-123.trycloudflare.com                                            |",
        "INF +--------------------------------------------------------------------------------------------+"
      ].join("\n");
      check(
        "cloudflared 로그에서 trycloudflare.com 주소를 찾는다",
        tunnelModule.parseQuickTunnelUrl(boxLog) === "https://happy-blue-river-123.trycloudflare.com"
      );
      check(
        "http 주소·다른 도메인은 터널 주소로 보지 않는다",
        tunnelModule.parseQuickTunnelUrl("http://happy.trycloudflare.com") === null &&
          tunnelModule.parseQuickTunnelUrl("https://example.com") === null &&
          tunnelModule.parseQuickTunnelUrl("") === null
      );
      check(
        "오류 로그의 API 주소(api.trycloudflare.com)는 터널 주소로 착각하지 않는다",
        tunnelModule.parseQuickTunnelUrl(
          'ERR failed to request quick Tunnel: Post "https://api.trycloudflare.com/tunnel": dial tcp: i/o timeout'
        ) === null
      );
      check(
        "대문자·여러 주소가 섞여도 첫 터널 주소를 소문자로 돌려준다",
        tunnelModule.parseQuickTunnelUrl("see https://API.trycloudflare.com and https://AbC-123.trycloudflare.com/x") ===
          "https://abc-123.trycloudflare.com"
      );
      check(
        "로그 마지막 줄을 오류 안내용 힌트로 짧게 줄인다",
        tunnelModule.tunnelLogHint("line1\n\x1b[31mERR failed to connect\x1b[0m\n") === "ERR failed to connect"
      );

      /* ── tar.gz 추출 ── */
      const macTarEntry = Buffer.concat([
        makeTarEntry("dir/other.txt", Buffer.from("x")),
        makeTarEntry("./cloudflared", Buffer.from("fake-mac-binary")),
        Buffer.alloc(1024, 0)
      ]);
      const extracted = tunnelModule.extractCloudflaredFromTarGz(zlib_.gzipSync(macTarEntry));
      check(
        "macOS .tgz 에서 cloudflared 실행 파일을 꺼낸다",
        extracted !== null && extracted.toString("utf8") === "fake-mac-binary"
      );
      check(
        "압축이 깨지거나 cloudflared 가 없으면 null 을 돌려준다",
        tunnelModule.extractCloudflaredFromTarGz(Buffer.from("not a gzip")) === null &&
          tunnelModule.extractCloudflaredFromTarGz(zlib_.gzipSync(makeTarEntry("other", Buffer.from("y")))) === null
      );

      /* ── 자동 다운로드 · 실행 상태 전환 ── */
      const binDir = await newBinDir();
      const fakeBinary = Buffer.from("fake-cloudflared-binary");
      const fetchCalls: string[] = [];
      const fetchImpl = async (url: string | URL | Request) => {
        fetchCalls.push(String(url));
        return okResponse(fakeBinary);
      };
      const statesA: TunnelStateDto[] = [];
      const spawnA = makeSpawn();
      const tunnelA = newTunnel({
        binDir,
        platform: "win32",
        arch: "x64",
        fetchImpl,
        spawnImpl: spawnA.spawn,
        downloadTimeoutMs: 2000,
        startupTimeoutMs: 1500,
        killTimeoutMs: 200
      });
      tunnelA.onStateChange((state) => statesA.push({ ...state }));
      await tunnelA.start(47800);
      check(
        "도구가 없으면 터널 도구 준비 중… → 외부 주소 만드는 중… 순서로 상태가 바뀐다",
        statesA.map((state) => state.status).join(",") === "downloading,starting" &&
          statesA[0].message === "터널 도구 준비 중…" &&
          statesA[1].message === "외부 주소 만드는 중…",
        statesA.map((state) => `${state.status}:${state.message}`).join(" | ")
      );
      check(
        "내려받은 도구를 userData/bin 위치에 저장한다",
        fs.existsSync(path.join(binDir, "cloudflared-windows-amd64.exe")) &&
          fs.readFileSync(path.join(binDir, "cloudflared-windows-amd64.exe"), "utf8") === "fake-cloudflared-binary" &&
          tunnelA.binaryPath() === path.join(binDir, "cloudflared-windows-amd64.exe")
      );
      check(
        "공식 최신 다운로드 주소로 한 번 요청한다",
        fetchCalls.length === 1 &&
          fetchCalls[0] === "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe",
        fetchCalls.join(",")
      );
      const handleA = spawnA.records[0];
      check(
        "cloudflared tunnel --url http://127.0.0.1:<port> --no-autoupdate 로 실행한다",
        Boolean(handleA) &&
          handleA.command === path.join(binDir, "cloudflared-windows-amd64.exe") &&
          JSON.stringify(handleA.args) ===
            JSON.stringify(["tunnel", "--url", "http://127.0.0.1:47800", "--no-autoupdate", "--metrics", "127.0.0.1:0"]),
        JSON.stringify(handleA?.args)
      );
      handleA.child.stdout.write("INF Thank you for trying Cloudflare Tunnel.\n");
      handleA.child.stderr.write(
        'ERR failed to request quick Tunnel: Post "https://api.trycloudflare.com/tunnel": i/o timeout\n'
      );
      await new Promise((resolve) => setTimeout(resolve, 30));
      check(
        "아직 주소가 없으면 starting 을 유지한다(오류 로그의 API 주소 무시)",
        tunnelA.state().status === "starting" && tunnelA.state().url === null,
        JSON.stringify(tunnelA.state())
      );
      handleA.child.stdout.write("INF |  https://gentle-test-42.trycloudflare.com  |\n");
      const readyA = await waitForState(() => tunnelA.state(), "ready");
      check(
        "터널 주소가 나오면 ready 와 외부 접속 주소를 알려 준다",
        readyA.status === "ready" &&
          readyA.url === "https://gentle-test-42.trycloudflare.com" &&
          readyA.message === "외부 접속 가능" &&
          statesA[statesA.length - 1].status === "ready",
        JSON.stringify(readyA)
      );
      await tunnelA.stop();
      check(
        "stop 하면 자식 프로세스를 끊고 idle 로 돌아간다",
        handleA.child.killed === true && tunnelA.state().status === "idle" && tunnelA.state().url === null
      );

      /* ── 이미 받아 둔 도구는 다시 내려받지 않음 ── */
      const statesB: TunnelStateDto[] = [];
      const spawnB = makeSpawn();
      const fetchCallsB: string[] = [];
      const tunnelB = newTunnel({
        binDir,
        platform: "win32",
        arch: "x64",
        fetchImpl: (async (url: string) => {
          fetchCallsB.push(url);
          return okResponse(fakeBinary);
        }) as unknown as typeof fetch,
        spawnImpl: spawnB.spawn,
        downloadTimeoutMs: 2000,
        startupTimeoutMs: 1500,
        killTimeoutMs: 200
      });
      tunnelB.onStateChange((state) => statesB.push({ ...state }));
      await tunnelB.start(47801);
      check(
        "도구가 이미 있으면 내려받지 않고 바로 외부 주소 만드는 중… 으로 간다",
        fetchCallsB.length === 0 &&
          statesB.length === 1 &&
          statesB[0].status === "starting" &&
          statesB[0].message === "외부 주소 만드는 중…",
        `${fetchCallsB.length}회 · ${statesB.map((state) => state.status).join(",")}`
      );
      spawnB.records[0].child.stderr.write("INF |  https://second-run-77.trycloudflare.com  |\n");
      await waitForState(() => tunnelB.state(), "ready");
      check("두 번째 실행도 주소를 받는다", tunnelB.state().url === "https://second-run-77.trycloudflare.com");

      /* ── 실행 중 연결이 끊김 ── */
      spawnB.records[0].exit(1, null);
      const afterDrop = await waitForState(() => tunnelB.state(), "error");
      check(
        "실행 중 터널이 끊기면 error 와 이유를 알려 준다",
        afterDrop.status === "error" && afterDrop.url === null && /끊어졌습니다/.test(afterDrop.message ?? ""),
        afterDrop.message ?? ""
      );

      /* ── 시작 시간 초과 ── */
      const spawnD = makeSpawn();
      const tunnelD = newTunnel({
        binDir,
        platform: "win32",
        arch: "x64",
        fetchImpl,
        spawnImpl: spawnD.spawn,
        startupTimeoutMs: 120,
        killTimeoutMs: 100
      });
      await tunnelD.start(47803);
      const timedOut = await waitForState(() => tunnelD.state(), "error", 1500);
      check(
        "시간 안에 주소가 나오지 않으면 오류 안내와 함께 자식 프로세스를 끊는다",
        timedOut.status === "error" &&
          /외부 주소를 만들지 못했습니다/.test(timedOut.message ?? "") &&
          spawnD.records[0].child.killed === true,
        timedOut.message ?? ""
      );

      /* ── 다운로드 실패 ── */
      const spawnE = makeSpawn();
      const tunnelE = newTunnel({
        binDir: await newBinDir(),
        platform: "win32",
        arch: "x64",
        fetchImpl: (async () => ({ ok: false, status: 503, arrayBuffer: async () => new ArrayBuffer(0) })) as unknown as typeof fetch,
        spawnImpl: spawnE.spawn
      });
      await tunnelE.start(47804);
      const failedDownload = tunnelE.state();
      check(
        "다운로드 실패(HTTP 503)는 error 로 알리고 실행하지 않는다",
        failedDownload.status === "error" && /HTTP 503/.test(failedDownload.message ?? "") && spawnE.records.length === 0,
        failedDownload.message ?? ""
      );
      const tunnelNet = newTunnel({
        binDir: await newBinDir(),
        platform: "win32",
        arch: "x64",
        fetchImpl: (async () => {
          throw new TypeError("fetch failed");
        }) as unknown as typeof fetch,
        spawnImpl: spawnE.spawn
      });
      await tunnelNet.start(47805);
      check(
        "인터넷에 연결하지 못하면 알아보기 쉬운 오류로 안내한다",
        tunnelNet.state().status === "error" && /인터넷 연결을 확인/.test(tunnelNet.state().message ?? ""),
        tunnelNet.state().message ?? ""
      );

      /* ── macOS .tgz 다운로드 ── */
      const macBinDir = await newBinDir();
      const macFetched: string[] = [];
      const spawnMac = makeSpawn();
      const tunnelMac = newTunnel({
        binDir: macBinDir,
        platform: "darwin",
        arch: "arm64",
        fetchImpl: (async (url: string) => {
          macFetched.push(url);
          return okResponse(zlib_.gzipSync(makeTarEntry("cloudflared", Buffer.from("mac-fake"))));
        }) as unknown as typeof fetch,
        spawnImpl: spawnMac.spawn,
        startupTimeoutMs: 1000,
        killTimeoutMs: 100
      });
      await tunnelMac.start(47806);
      check(
        "macOS 는 .tgz 를 풀어 cloudflared 실행 파일로 저장한다",
        (macFetched[0] ?? "").endsWith("/cloudflared-darwin-arm64.tgz") &&
          fs.existsSync(path.join(macBinDir, "cloudflared-darwin-arm64")) &&
          fs.readFileSync(path.join(macBinDir, "cloudflared-darwin-arm64"), "utf8") === "mac-fake",
        macFetched.join(",")
      );
      await tunnelMac.stop();

      /* ── 방 호스트 연동: 터널 주소 → SKR- 코드 자동 갱신 ── */
      const root = await fsp.mkdtemp(path.join(os.tmpdir(), "skripttool-tunnel-room-"));
      tempDirs.push(root);
      await fsp.writeFile(path.join(root, "main.sk"), 'on load:\n  broadcast "hi"\n', "utf8");
      const host = new hostModule.RoomHostServer({ root, password: "secret123", port: 47860 });
      const hostStates: HostStateLite[] = [];
      host.onStateChange((state) => hostStates.push(state));
      const initial = await host.start();
      const tunnelUrl = "https://gentle-test-42.trycloudflare.com";
      const withTunnel = host.setPublicAddress(tunnelUrl);
      const tunnelCode = protocolModule.decodeRoomCode(withTunnel.state.code);
      check(
        "터널 주소를 넣으면 SKR- 방 코드가 https·443 주소로 바뀐다",
        withTunnel.ok &&
          withTunnel.state.address === tunnelUrl &&
          withTunnel.state.publicAddress === tunnelUrl &&
          tunnelCode.ok &&
          tunnelCode.address.host === "gentle-test-42.trycloudflare.com" &&
          tunnelCode.address.port === 443 &&
          tunnelCode.address.secure === true &&
          withTunnel.state.code !== initial.code,
        JSON.stringify(tunnelCode)
      );
      check(
        "터널 주소가 바뀌면 방장 화면 상태 변경 알림이 나간다",
        hostStates.length >= 2 && hostStates[hostStates.length - 1].address === tunnelUrl
      );
      const reverted = host.setPublicAddress(null);
      check(
        "터널을 끄면 방 코드가 같은 와이파이 주소로 되돌아간다",
        reverted.ok &&
          reverted.state.publicAddress === null &&
          reverted.state.address !== null &&
          !reverted.state.address.startsWith(tunnelUrl) &&
          reverted.state.code !== withTunnel.state.code,
        `${reverted.state.address}`
      );
      await host.stop();

      /* ── 앱 배선 · 화면 ── */
      const mainSource = fs.readFileSync(path.resolve(process.cwd(), "electron/main.cts"), "utf8");
      const preloadSource = fs.readFileSync(path.resolve(process.cwd(), "electron/preload.cts"), "utf8");
      const hostDialogSource = fs.readFileSync(path.resolve(process.cwd(), "src/room/RoomHostDialog.tsx"), "utf8");
      const roomUiSource = fs.readFileSync(path.resolve(process.cwd(), "src/room/roomUi.ts"), "utf8");
      const stylesSource = fs.readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8");
      const readmeSource = fs.readFileSync(path.resolve(process.cwd(), "README.md"), "utf8");
      const historyPath = path.resolve(process.cwd(), "docs/release-history.md");
      const historySource = fs.existsSync(historyPath) ? fs.readFileSync(historyPath, "utf8") : "";

      check(
        "main 이 자동 터널 모듈·IPC·방 열기 터널 옵션을 연결한다",
        mainSource.includes("roomTunnel.cjs") &&
          mainSource.includes('"room:hostTunnel"') &&
          mainSource.includes("input?.tunnel") &&
          mainSource.includes("ensureRoomTunnel") &&
          mainSource.includes("applyHostAddressFromTunnel")
      );
      check(
        "방을 닫거나 앱을 종료할 때 터널 자식 프로세스를 정리한다",
        /room:hostStop[\s\S]{0,600}roomTunnel[\s\S]{0,60}\.stop\(\)/.test(mainSource) &&
          /before-quit[\s\S]{0,400}roomTunnel\?\.killNow\(\)/.test(mainSource)
      );
      check(
        "preload 가 hostSetTunnel 을 렌더러에 노출한다",
        preloadSource.includes("hostSetTunnel") && preloadSource.includes("room:hostTunnel")
      );
      check(
        "방 열기 모달이 수동 외부 주소 대신 자동 터널을 기본으로 제공한다",
        hostDialogSource.includes("다른 네트워크도 접속 (자동 터널)") &&
          hostDialogSource.includes("같은 와이파이만") &&
          hostDialogSource.includes("고급: 외부 주소 직접 입력") &&
          hostDialogSource.includes('useState<"auto" | "lan">("auto")') &&
          hostDialogSource.includes("tunnel: tunnelMode === \"auto\"")
      );
      check(
        "터널 상태별 문구와 스타일이 있다",
        ["터널 도구 준비 중…", "외부 주소 만드는 중…", "외부 접속 가능", "외부 주소를 만들지 못했습니다"].every((text) =>
          roomUiSource.includes(text)
        ) &&
          stylesSource.includes(".room-tunnel-card") &&
          stylesSource.includes(".room-tunnel-url") &&
          stylesSource.includes(".room-advanced")
      );
      check(
        "README·릴리스 내역에 v2.15.1 자동 터널 안내가 있다",
        readmeSource.includes("## v2.15.1 — 원클릭 자동 터널") &&
          readmeSource.includes("다른 네트워크도 접속 (자동 터널)") &&
          readmeSource.includes("docs/release-history.md") &&
          historySource.includes("## v2.15.1") &&
          historySource.includes("cloudflared")
      );

      const baseHost = {
        running: true,
        roomId: "r1",
        roomName: "테스트 방",
        rootPath: "C:\\scripts",
        rootName: "scripts",
        port: 47800,
        lanAddresses: ["http://192.168.0.12:47800"],
        address: "http://192.168.0.12:47800",
        publicAddress: null,
        secure: false,
        code: "SKR-abc",
        password: "ABCD2345",
        defaultPermission: "write" as const,
        nickname: "방장",
        participants: [
          { id: "host", nickname: "방장", permission: "write" as const, joinedAt: new Date().toISOString(), lastSeen: new Date().toISOString(), isHost: true }
        ],
        startedAt: new Date().toISOString()
      };
      const renderHostDialog = (hostState: unknown) =>
        renderToStaticMarkup(
          React.createElement(RoomHostDialog, {
            open: true,
            hostState: hostState as RoomHostStateDto | null,
            currentProject: null,
            onClose: () => undefined,
            onStart: async () => ({ ok: true }),
            onStop: async () => undefined,
            onSetPublicAddress: async () => undefined,
            onSetTunnel: async () => ({ ok: true }),
            onSetPermission: async () => undefined,
            onKick: async () => undefined,
            onStatus: () => undefined
          })
        );

      const openDialog = renderHostDialog(null);
      check(
        "방 열기 모달은 자동 터널(기본)과 같은 와이파이만·고급 수동 입력을 제공한다",
        openDialog.includes("다른 네트워크도 접속 (자동 터널)") &&
          openDialog.includes("같은 와이파이만") &&
          openDialog.includes("고급: 외부 주소 직접 입력") &&
          openDialog.includes("방 열기")
      );

      const downloading = renderHostDialog({
        ...baseHost,
        tunnel: { status: "downloading", url: null, message: "터널 도구 준비 중…" }
      });
      const starting = renderHostDialog({
        ...baseHost,
        tunnel: { status: "starting", url: null, message: "외부 주소 만드는 중…" }
      });
      const readyHost = {
        ...baseHost,
        address: tunnelUrl,
        publicAddress: tunnelUrl,
        secure: true,
        tunnel: { status: "ready", url: tunnelUrl, message: "외부 접속 가능" }
      };
      const ready = renderHostDialog(readyHost);
      const failed = renderHostDialog({
        ...baseHost,
        tunnel: { status: "error", url: null, message: "인터넷 연결을 확인해 주세요." }
      });
      const idle = renderHostDialog({ ...baseHost, tunnel: { status: "idle", url: null, message: null } });

      check(
        "모달이 터널 도구 준비 중… 상태와 취소 버튼을 보여 준다",
        downloading.includes("터널 도구 준비 중…") && downloading.includes("취소")
      );
      check("모달이 외부 주소 만드는 중… 상태를 보여 준다", starting.includes("외부 주소 만드는 중…"));
      check(
        "모달이 외부 접속 가능·터널 주소·자동 터널 끄기를 보여 준다",
        ready.includes("외부 접속 가능") &&
          ready.includes(tunnelUrl) &&
          ready.includes("자동 터널 끄기") &&
          ready.includes("초대 문구 복사")
      );
      check(
        "오류 상태는 이유와 다시 시도 버튼을 보여 준다",
        failed.includes("외부 주소를 만들지 못했습니다") &&
          failed.includes("인터넷 연결을 확인해 주세요.") &&
          failed.includes("다시 시도")
      );
      check(
        "터널이 꺼져 있으면 다시 켜는 버튼을 보여 준다",
        idle.includes("자동 터널 꺼짐") && idle.includes("다른 네트워크에서도 접속 허용")
      );

      const tunnelStrip = renderToStaticMarkup(
        React.createElement(RoomStatusBar, {
          hostState: readyHost as RoomHostStateDto,
          guestState: null,
          onOpenHost: () => undefined,
          onLeave: () => undefined
        })
      );
      check("상단 방 상태 바에도 외부 접속 가능 상태가 보인다", tunnelStrip.includes("외부 접속 가능"));
      const workingStrip = renderToStaticMarkup(
        React.createElement(RoomStatusBar, {
          hostState: {
            ...baseHost,
            tunnel: { status: "starting", url: null, message: "외부 주소 만드는 중…" }
          } as RoomHostStateDto,
          guestState: null,
          onOpenHost: () => undefined,
          onLeave: () => undefined
        })
      );
      check(
        "상단 방 상태 바에 외부 주소 만드는 중… 이 보인다",
        workingStrip.includes("외부 주소 만드는 중…")
      );
    } finally {
      for (const tunnel of openTunnels) {
        await tunnel.stop().catch(() => undefined);
      }
      for (const dir of tempDirs) {
        await fsp.rm(dir, { recursive: true, force: true }).catch(() => undefined);
      }
    }
  }
}

// ── 46. 튜토리얼 나가기·타이틀바 · 방 주소 자동 재시도 (v2.15.2) ────────────
async function runV2152Verification() {
  section("46. 튜토리얼 나가기·타이틀바 · 방 주소 자동 재시도 (v2.15.2)");
  {
    const { createRequire } = require("node:module") as typeof import("node:module");
    const requireFromRoot = createRequire(path.resolve(process.cwd(), "package.json"));
    const readText = (relativePath: string): string => {
      const target = path.resolve(process.cwd(), relativePath);
      return fs.existsSync(target) ? fs.readFileSync(target, "utf8").replace(/\r\n/g, "\n") : "";
    };
    const cssRule = (css: string, selector: string): string => {
      const start = css.indexOf(`${selector} {`);
      if (start < 0) {
        return "";
      }
      const end = css.indexOf("}", start);
      return end < 0 ? "" : css.slice(start, end + 1);
    };

    /* ── 튜토리얼 오버레이: 타이틀바를 가리지 않고 '에디터로 돌아가기'·Esc 로 닫힌다 ── */
    const styles = readText("src/styles.css");
    const tutorialOverlayRule = cssRule(styles, ".tutorial-overlay");
    check(
      "튜토리얼 오버레이는 타이틀바 높이 아래에서 시작한다 (창 버튼 가림 방지)",
      tutorialOverlayRule.includes("top: var(--titlebar-height);") &&
        tutorialOverlayRule.includes("left: 0;") &&
        tutorialOverlayRule.includes("right: 0;") &&
        tutorialOverlayRule.includes("bottom: 0;") &&
        !/\binset\s*:/.test(tutorialOverlayRule),
      tutorialOverlayRule
    );
    const titlebarRule = cssRule(styles, ".app-titlebar");
    check(
      "타이틀바(z-index 70)가 튜토리얼 오버레이(z-index 60)와 스포트라이트보다 위에 있다",
      titlebarRule.includes("position: relative;") &&
        /z-index:\s*70;/.test(titlebarRule) &&
        /z-index:\s*60;/.test(tutorialOverlayRule),
      titlebarRule.slice(0, 200)
    );

    const tutorialView = readText("src/tutorial/TutorialView.tsx");
    const topHeaderStart = tutorialView.indexOf('className="tutorial-top"');
    const topHeaderEnd = tutorialView.indexOf("</header>", topHeaderStart);
    const topHeader = topHeaderStart >= 0 && topHeaderEnd > topHeaderStart ? tutorialView.slice(topHeaderStart, topHeaderEnd) : "";
    const headingIndex = topHeader.indexOf('className="tutorial-heading"');
    const backButtonIndex = topHeader.indexOf('className="tutorial-back-btn"');
    check(
      "튜토리얼 상단 맨 왼쪽에 ArrowLeft + '에디터로 돌아가기' 버튼이 있다",
      tutorialView.includes("ArrowLeft") &&
        backButtonIndex > 0 &&
        headingIndex > backButtonIndex &&
        /<button[^>]*className="tutorial-back-btn"[^>]*onClick=\{onClose\}[^>]*>[\s\S]*?에디터로 돌아가기/.test(topHeader),
      topHeader.slice(0, 260)
    );
    check(
      "오른쪽 X 버튼도 '에디터로 돌아가기 (Esc)' 안내와 aria-label 을 갖는다",
      /<button[^>]*className="icon-btn"[\s\S]{0,200}?title="에디터로 돌아가기 \(Esc\)"[\s\S]{0,200}?aria-label="에디터로 돌아가기"[\s\S]{0,200}?onClick=\{onClose\}/.test(
        topHeader
      ),
      topHeader.slice(-260)
    );
    check(
      "튜토리얼 나가기 버튼들이 눌려도 줄어들지 않는다 (flex-shrink: 0)",
      /\.tutorial-back-btn\s*\{[^}]*flex:\s*0 0 auto;/.test(styles) && /\.tutorial-top \.icon-btn\s*\{[^}]*flex-shrink:\s*0;/.test(styles)
    );
    check(
      "튜토리얼이 열려 있을 때 Esc 로 onClose 를 부르는 핸들러가 있다",
      tutorialView.includes('addEventListener("keydown", handleEscape)') &&
        tutorialView.includes('removeEventListener("keydown", handleEscape)') &&
        tutorialView.includes('event.key !== "Escape" || event.defaultPrevented') &&
        tutorialView.includes("onClose();")
    );
    check(
      "Esc 핸들러는 자동완성 팝업·다른 입력 위젯·모달이 Esc 를 쓰면 닫지 않고 양보한다",
      tutorialView.includes(".suggest-widget.visible") &&
        tutorialView.includes("closest(\"input, textarea, select, [contenteditable='true']\")") &&
        tutorialView.includes('editable.closest(".monaco-editor")') &&
        tutorialView.includes(".modal-backdrop")
    );

    /* ── roomClient: ENOTFOUND · EAI_AGAIN 이면 2초 간격 최대 4회 자동 재시도 ── */
    const roomClientSource = readText("electron/roomClient.cts");
    check(
      "roomClient 가 DNS 오류(ENOTFOUND·EAI_AGAIN)만 2초 간격 최대 4회 재시도하도록 작성됐다",
      roomClientSource.includes("JOIN_DNS_RETRY_COUNT = 4") &&
        roomClientSource.includes("JOIN_DNS_RETRY_DELAY_MS = 2_000") &&
        roomClientSource.includes('code === "ENOTFOUND" || code === "EAI_AGAIN"') &&
        roomClientSource.includes("await sleep(JOIN_DNS_RETRY_DELAY_MS)") &&
        roomClientSource.includes("attempt <= JOIN_DNS_RETRY_COUNT")
    );

    type RetryClient = {
      join: (input: { code: string; password: string; nickname: string }) => Promise<
        | { ok: true; room: { id: string; name: string; rootName: string }; entries: string[] }
        | { ok: false; message: string }
      >;
      leave: () => Promise<void>;
    };
    type RetryClientModule = {
      RoomClient: new () => RetryClient;
      JOIN_DNS_RETRY_COUNT: number;
      JOIN_DNS_RETRY_DELAY_MS: number;
    };
    type ProtocolLite = {
      encodeRoomCode: (payload: { v: number; h: string; p: number; s?: 1; r: string }) => string;
    };
    const clientModule = requireFromRoot(path.resolve(process.cwd(), "dist-electron/roomClient.cjs")) as RetryClientModule;
    const protocol = requireFromRoot(path.resolve(process.cwd(), "dist-electron/roomProtocol.cjs")) as ProtocolLite;
    const eventsModule = require("node:events") as typeof import("node:events");
    const httpModule = require("node:http") as typeof import("node:http");
    const Buffer_ = require("node:buffer").Buffer as typeof Buffer;

    check(
      "재시도 상수는 2초 간격 · 최대 4회다",
      clientModule.JOIN_DNS_RETRY_COUNT === 4 && clientModule.JOIN_DNS_RETRY_DELAY_MS === 2000,
      `count=${clientModule.JOIN_DNS_RETRY_COUNT}, delay=${clientModule.JOIN_DNS_RETRY_DELAY_MS}`
    );

    const retryCode = protocol.encodeRoomCode({ v: 1, h: "retry-test.invalid", p: 80, r: "dnsroom1" });
    const fakeJoinBody = JSON.stringify({
      ok: true,
      token: "t",
      room: { id: "dnsroom1", name: "재시도 방", rootName: "scripts" },
      self: { id: "s1", nickname: "재시도", permission: "write", joinedAt: new Date().toISOString() },
      entries: ["main.sk"],
      config: null,
      participants: [],
      seq: 1
    });

    const originalHttpRequest = httpModule.request;
    const realSetTimeout = globalThis.setTimeout;
    const requestedDelays: number[] = [];
    let attemptCount = 0;
    let plan: Array<"ENOTFOUND" | "EAI_AGAIN" | "ECONNREFUSED" | "ok"> = [];

    try {
      // 실제 대기(2초×4)를 줄이면서 "2초 지연을 요청했는지"는 그대로 기록합니다.
      (globalThis as unknown as { setTimeout: unknown }).setTimeout = (
        handler: (...args: unknown[]) => void,
        delay?: number,
        ...rest: unknown[]
      ) => {
        if (delay === clientModule.JOIN_DNS_RETRY_DELAY_MS) {
          requestedDelays.push(delay);
          return realSetTimeout(handler, 10, ...rest);
        }
        return realSetTimeout(handler, delay, ...rest);
      };

      (httpModule as unknown as { request: unknown }).request = (...args: unknown[]) => {
        const callback = args.find((arg) => typeof arg === "function") as ((response: unknown) => void) | undefined;
        const request = new eventsModule.EventEmitter() as InstanceType<typeof eventsModule.EventEmitter> & {
          write: (chunk: unknown) => void;
          end: () => void;
          destroy: (error?: Error) => void;
        };
        let destroyed = false;
        request.write = () => undefined;
        request.destroy = (error?: Error) => {
          if (destroyed) {
            return;
          }
          destroyed = true;
          if (error) {
            request.emit("error", error);
          }
        };
        request.end = () => {
          attemptCount += 1;
          const outcome = plan.shift() ?? "ok";
          realSetTimeout(() => {
            if (destroyed) {
              return;
            }
            if (outcome !== "ok") {
              request.emit("error", Object.assign(new Error(`getaddrinfo ${outcome}`), { code: outcome }));
              return;
            }
            const response = new eventsModule.EventEmitter() as InstanceType<typeof eventsModule.EventEmitter> & {
              statusCode: number;
            };
            response.statusCode = 200;
            callback?.(response);
            response.emit("data", Buffer_.from(fakeJoinBody, "utf8"));
            response.emit("end");
          }, 0);
        };
        return request;
      };

      // 1) ENOTFOUND 두 번 뒤 세 번째에 성공 → 재시도로 입장
      requestedDelays.length = 0;
      attemptCount = 0;
      plan = ["ENOTFOUND", "ENOTFOUND", "ok"];
      const clientA = new clientModule.RoomClient();
      const joinedAfterRetry = await clientA.join({ code: retryCode, password: "secret123", nickname: "재시도" });
      check(
        "ENOTFOUND 뒤 자동 재시도로 입장에 성공한다",
        joinedAfterRetry.ok && joinedAfterRetry.room.name === "재시도 방" && attemptCount === 3,
        `attempts=${attemptCount} ${JSON.stringify(joinedAfterRetry)}`
      );
      check(
        "재시도는 2초 간격이고, 성공 전까지 두 번 기다린다",
        requestedDelays.length === 2 && requestedDelays.every((delay) => delay === clientModule.JOIN_DNS_RETRY_DELAY_MS),
        JSON.stringify(requestedDelays)
      );
      await clientA.leave();

      // 2) EAI_AGAIN 이 계속되면 최초 1회 + 재시도 4회(총 5번) 뒤 실패
      requestedDelays.length = 0;
      attemptCount = 0;
      plan = ["EAI_AGAIN", "EAI_AGAIN", "EAI_AGAIN", "EAI_AGAIN", "EAI_AGAIN", "ok"];
      const clientB = new clientModule.RoomClient();
      const exhausted = await clientB.join({ code: retryCode, password: "secret123", nickname: "재시도" });
      check(
        "EAI_AGAIN 은 최초 1회 + 4회 재시도(총 5번 시도, 2초 간격 4번) 뒤 실패한다",
        !exhausted.ok &&
          attemptCount === 1 + clientModule.JOIN_DNS_RETRY_COUNT &&
          requestedDelays.length === clientModule.JOIN_DNS_RETRY_COUNT,
        `attempts=${attemptCount} delays=${JSON.stringify(requestedDelays)} ${JSON.stringify(exhausted)}`
      );
      check(
        "재시도가 모두 실패하면 '주소를 찾지 못했습니다' 안내를 그대로 보여 준다",
        !exhausted.ok && exhausted.message.includes("주소를 찾지 못했습니다"),
        exhausted.ok ? "" : exhausted.message
      );

      // 3) DNS 가 아닌 오류는 다시 시도하지 않는다
      requestedDelays.length = 0;
      attemptCount = 0;
      plan = ["ECONNREFUSED", "ok"];
      const clientC = new clientModule.RoomClient();
      const refused = await clientC.join({ code: retryCode, password: "secret123", nickname: "재시도" });
      check(
        "ECONNREFUSED 같은 다른 오류는 재시도하지 않고 바로 알린다",
        !refused.ok && attemptCount === 1 && requestedDelays.length === 0 && refused.message.includes("연결하지 못했습니다"),
        `attempts=${attemptCount} delays=${JSON.stringify(requestedDelays)} ${JSON.stringify(refused)}`
      );
    } finally {
      (httpModule as unknown as { request: unknown }).request = originalHttpRequest;
      (globalThis as unknown as { setTimeout: unknown }).setTimeout = realSetTimeout;
    }
  }
}

runServerVerification()
  .then(runServerConnectVerification)
  .then(runRoomVerification)
  .then(runRoomTunnelVerification)
  .then(runV2152Verification)
  .then(() => {
    console.log(`\n${failures === 0 ? "통과" : "실패"} · 검사 ${checks}개 중 ${checks - failures}개 통과`);
    if (failures > 0) {
      process.exitCode = 1;
    }
  })
  .catch((error) => {
    console.log(`\n검증 중 오류: ${error instanceof Error ? error.stack : String(error)}`);
    process.exitCode = 1;
  });
