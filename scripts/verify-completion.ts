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
  const inventory = defaults.find((binding) => binding.id === "preset-inventory")!;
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

console.log(`\n${failures === 0 ? "통과" : "실패"} · 검사 ${checks}개 중 ${checks - failures}개 통과`);
if (failures > 0) {
  process.exitCode = 1;
}
