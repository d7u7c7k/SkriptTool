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
import { SnippetParser, Text, type Marker } from "monaco-editor/esm/vs/editor/contrib/snippet/browser/snippetParser";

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

console.log(`\n${failures === 0 ? "통과" : "실패"} · 검사 ${checks}개 중 ${checks - failures}개 통과`);
if (failures > 0) {
  process.exitCode = 1;
}
