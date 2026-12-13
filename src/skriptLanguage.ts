import type { Monaco } from "@monaco-editor/react";
import type { languages } from "monaco-editor";
import { findAddonPackage, type EnvironmentConfig } from "./catalog";
import { keywordSpecs } from "./editor/completion/keywords";
import { buildCompletionCandidates, hoverForWord, suppressCompletionAfterColon, type CompletionCandidate } from "./editor/completion/suggest";
import { extractSymbols, type CompletionDocument } from "./editor/completion/symbols";

const LANG_ID = "skript";

/**
 * 자동완성이 참고하는 현재 프로젝트 상태.
 * Monaco 공급자는 이 값을 호출 시점에 읽으므로, 프로젝트의 MC/Skript 버전이나 애드온을 바꾸면
 * 에디터를 다시 만들지 않아도 다음 자동완성부터 바로 반영됩니다.
 */
let completionProject: EnvironmentConfig | null = null;
let completionDocuments: CompletionDocument[] = [];
let completionActivePath: string | null = null;

export function setCompletionProject(environment: EnvironmentConfig | null) {
  completionProject = environment
    ? {
        minecraftVersion: environment.minecraftVersion,
        skriptVersion: environment.skriptVersion,
        addons: [...environment.addons],
        // 커스텀 애드온의 지원 구문도 자동완성에 쓰이므로 함께 넘깁니다.
        customAddons: (environment.customAddons ?? []).map((entry) => ({
          ...entry,
          syntaxes: [...entry.syntaxes]
        }))
      }
    : null;
}

export function setCompletionDocuments(documents: CompletionDocument[], activePath: string | null) {
  completionDocuments = documents;
  completionActivePath = activePath;
}

/** Monaco 빠른 수정(코드 액션)에서 "확장에서 추가"를 눌렀을 때 실행할 동작 */
let addonFixHandler: ((addonId: string) => void) | null = null;

export function setAddonFixHandler(handler: ((addonId: string) => void) | null) {
  addonFixHandler = handler;
}

export function registerSkriptLanguage(monaco: Monaco) {
  if (monaco.languages.getLanguages().some((language) => language.id === LANG_ID)) {
    return;
  }

  monaco.languages.register({ id: LANG_ID, extensions: [".sk"], aliases: ["Skript", "skript"] });

  const language: languages.IMonarchLanguage = {
    defaultToken: "",
    tokenPostfix: ".sk",
    ignoreCase: true,
    brackets: [
      { open: "{", close: "}", token: "delimiter.bracket" },
      { open: "[", close: "]", token: "delimiter.bracket" },
      { open: "(", close: ")", token: "delimiter.bracket" }
    ],
    events: ["on", "every", "command", "function", "options", "trigger"],
    conditions: [
      "if",
      "unless",
      "is",
      "isn't",
      "are",
      "has",
      "have",
      "contains",
      "exists",
      "matches",
      "between",
      "greater",
      "less",
      "than",
      "or",
      "and",
      "not"
    ],
    effects: [
      "send",
      "broadcast",
      "message",
      "set",
      "add",
      "remove",
      "delete",
      "reset",
      "cancel",
      "wait",
      "execute",
      "apply",
      "call",
      "open",
      "close",
      "give",
      "take",
      "kill",
      "damage",
      "heal",
      "feed",
      "clear",
      "make",
      "spawn",
      "strike",
      "play",
      "show",
      "hide",
      "kick",
      "ban",
      "teleport",
      "equip",
      "enchant",
      "ignite",
      "extinguish"
    ],
    keywords: [
      "loop",
      "while",
      "else",
      "do",
      "to",
      "from",
      "in",
      "with",
      "of",
      "at",
      "by",
      "then",
      "exit",
      "continue",
      "stop",
      "return",
      "aliases",
      "permission",
      "description",
      "usage",
      "executable",
      "cooldown",
      "bypass",
      "storage",
      "local"
    ],
    tokenizer: {
      root: [
        [/#.*$/, "comment"],
        [/\"([^\"\\]|\\.)*$/, "string.invalid"],
        [/\"/, { token: "string.quoted", next: "@string" }],
        [/\{_[^{}\n]*\}/, "variable.local"],
        [/\{[^{}\n]*\}/, "variable.global"],
        [/%[^%\n]+%/, "type"],
        [/&[0-9a-fk-or](?![0-9a-zA-Z])/i, "color"],
        [/\b\d+(\.\d+)?\b/, "number"],
        [/[{}()[\]]/, "@brackets"],
        [/[,:]/, "delimiter"],
        [/==|!=|>=|<=|>|<|\+|-|\*|\/|=/, "operator"],
        [
          /[a-zA-Z_][\w-]*/,
          {
            cases: {
              "@events": "keyword.event",
              "@conditions": "keyword.condition",
              "@effects": "keyword.effect",
              "@keywords": "keyword",
              "@default": "identifier"
            }
          }
        ],
        [/[ \t]+/, "white"],
        [/%/, "operator"]
      ],
      string: [
        [/[^\\"]+/, "string"],
        [/\\./, "string.escape"],
        [/\"/, { token: "string.quoted", next: "@pop" }]
      ]
    }
  };

  monaco.languages.setMonarchTokensProvider(LANG_ID, language);

  monaco.languages.setLanguageConfiguration(LANG_ID, {
    comments: { lineComment: "#" },
    brackets: [
      ["{", "}"],
      ["[", "]"],
      ["(", ")"]
    ],
    autoClosingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: "(", close: ")" },
      { open: '"', close: '"', notIn: ["string", "comment"] }
    ],
    surroundingPairs: [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: "(", close: ")" },
      { open: '"', close: '"' }
    ],
    indentationRules: {
      increaseIndentPattern: /^\s*(on|every|command|function|options|if|else if|else|unless|loop|while|trigger)\b.*:\s*$/i,
      // 블록을 닫는 줄(else/else if/case)에서만 한 단계 내립니다.
      // (예전 `/^\s*$/` 는 빈 줄마다 들여쓰기를 지워, Enter 후 코드가 블록 밖으로 나갔습니다)
      decreaseIndentPattern: /^\s*(else\b|else if\b|case\b|\})/i
    }
  });

  /** 지금 열린 파일들을 모델 내용까지 맞춰 돌려줍니다 (방금 친 글자도 반영). */
  const currentDocuments = (model: { uri: { path: string }; getValue: () => string }) => {
    const activePath = completionActivePath;
    return completionDocuments.map((document) =>
      document.path === activePath ? { ...document, content: model.getValue() } : document
    );
  };

  /** 후보 종류를 Monaco 아이콘 종류로 옴깁니다. */
  const completionKind = (candidate: CompletionCandidate) => {
    const kind = monaco.languages.CompletionItemKind;
    switch (candidate.kind) {
      case "variable":
      case "global":
        return kind.Variable;
      case "function":
      case "command":
        return kind.Function;
      case "option":
        return kind.Constant;
      case "keyword":
        return kind.Keyword;
      case "expression":
        return kind.Value;
      default:
        return kind.Snippet;
    }
  };

  /**
   * 후보 생성이 도중에 실패해도 목록이 통째로 비지 않도록 기본 키워드만이라도 내려보냅니다.
   * (자동완성이 "아무것도 안 뜨는" 상황을 막는 안전망입니다.)
   */
  const fallbackSuggestions = (position: { lineNumber: number; column: number }, linePrefix: string) => {
    const indent = linePrefix.length - linePrefix.trimStart().length;
    const where = indent === 0 ? "root" : "body";
    return keywordSpecs
      .filter((spec) => spec.where === "any" || spec.where === where)
      .map((spec) => ({
        label: spec.label,
        kind: spec.group === "expression" ? monaco.languages.CompletionItemKind.Value : monaco.languages.CompletionItemKind.Keyword,
        detail: spec.detail,
        documentation: { value: spec.doc },
        insertText: spec.insert,
        insertTextRules: spec.insert.includes("${")
          ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
          : undefined,
        filterText: [spec.label, spec.insert, ...(spec.match ?? [])].join(" "),
        sortText: spec.label,
        range: {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: position.column,
          endColumn: position.column
        }
      }));
  };

  monaco.languages.registerCompletionItemProvider(LANG_ID, {
    triggerCharacters: ["{", "@", ":"],
    provideCompletionItems: (model, position, context) => {
      const lineContent = model.getLineContent(position.lineNumber);
      const linePrefix = lineContent.slice(0, position.column - 1);
      const word = model.getWordUntilPosition(position);

      // `:` 는 함수 매개변수 타입(`p: player`)·반환형(`:: boolean`)을 적을 때 필요합니다.
      // 그 밖의 `on join:` · `command /x:` · `if ...:` 처럼 블록을 여는 `:` 뒤에서 목록이 뜨면
      // Enter 가 후보 삽입이 되어 다음 줄로 넘어가지 못합니다.
      // 자동 트리거일 때만 막고, 사용자가 Ctrl+Space 로 직접 불렀을 때는 그대로 보여 줍니다.
      // (triggerKind 를 알 수 없는 구현·테스트에서는 막지 않아 기존 동작을 유지합니다)
      const triggerKind = monaco.languages.CompletionTriggerKind;
      const invokedByUser = !triggerKind || context?.triggerKind === triggerKind.Invoke;
      if (!invokedByUser && suppressCompletionAfterColon(linePrefix)) {
        return { suggestions: [] };
      }

      let candidates: CompletionCandidate[];
      try {
        candidates = buildCompletionCandidates({
          environment: completionProject,
          documents: currentDocuments(model),
          activePath: completionActivePath,
          line: position.lineNumber,
          column: position.column,
          linePrefix,
          word: word.word,
          wordStartColumn: word.startColumn,
          // `{` 를 칠 때 에디터가 `}` 를 자동으로 닫아 두었는지 확인합니다.
          nextChar: lineContent.charAt(position.column - 1)
        });
      } catch {
        // 후보를 만들다 실패해도 기본 키워드는 계속 뜨도록 합니다.
        return { suggestions: fallbackSuggestions(position, linePrefix) };
      }

      const suggestions = candidates.map((candidate) => ({
        label: candidate.label,
        kind: completionKind(candidate),
        detail: candidate.detail,
        documentation: { value: candidate.documentation },
        insertText: candidate.insertText,
        insertTextRules: candidate.isSnippet
          ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
          : undefined,
        filterText: candidate.filterText ?? candidate.label,
        sortText: candidate.sortText,
        range: {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: candidate.replaceFromColumn,
          endColumn: position.column
        }
      }));

      return { suggestions };
    }
  });

  const keywordDocs: Record<string, string> = {
    on: "**on … :**\n\n이벤트 트리거입니다. 게임에서 그 상황이 일어나면 아래 블록을 실행합니다. 예: `on join:`",
    every: "**every … :**\n\n주기 트리거입니다. `every 5 seconds:`처럼 시간 단위를 붙입니다. 주기가 짧을수록 서버 부하가 커집니다.",
    command: "**command /이름:**\n\n명령어 트리거입니다. `trigger:` 아래에 실행할 코드를 쓰고, `permission:`으로 권한을 제한할 수 있습니다.",
    function: "**function 이름(인자):**\n\n함수 정의입니다. 다른 곳에서 `이름()`으로 호출합니다. 함수는 호출한 트리거의 흐름 안에서 실행됩니다.",
    trigger: "**trigger:**\n\ncommand 블록에서 실제 실행 코드가 시작되는 섹션입니다.",
    if: "**if 조건:**\n\n조건이 참일 때만 아래 블록을 실행합니다. 여러 조건은 `and` / `or`로 연결합니다.",
    unless: "**unless 조건:**\n\n조건이 거짓일 때 아래 블록을 실행합니다. `if not`과 같은 뜻입니다.",
    loop: "**loop 대상:**\n\n대상을 하나씩 반복합니다. 반복 중 현재 값은 `loop-value`, 플레이어면 `loop-player`입니다. 반복이 많을수록 서버 비용이 커집니다.",
    while: "**while 조건:**\n\n조건이 참인 동안 계속 반복합니다. 조건이 언젠가 거짓이 되도록 꼭 값을 바꿔 주세요.",
    send: "**send \"메시지\" to 대상**\n\n메시지를 보냅니다. 색상 코드는 `&a`, `&c`처럼 문자열 안에 씁니다.",
    set: "**set 대상 to 값**\n\n값을 저장합니다. 변수라면 `{_지역}`(이 트리거 안에서만) 또는 `{전역}`을 구분해서 쓰세요.",
    add: "**add 값 to 대상**\n\n숫자에 더하거나 목록에 항목을 추가합니다.",
    wait: "**wait 시간**\n\n지정한 시간만큼 이 트리거를 멈춥니다. 반복문 안에서 쓰면 반복 전체가 멈춘다는 점을 기억하세요.",
    cancel: "**cancel event**\n\n발생한 이벤트를 취소해 원래 게임 동작을 막습니다.",
    "loop-player": "**loop-player**\n\n`loop all players:` 안에서 현재 반복 중인 플레이어입니다.",
    "loop-value": "**loop-value**\n\n`loop 목록:` 안에서 현재 반복 중인 값입니다."
  };

  monaco.languages.registerHoverProvider(LANG_ID, {
    provideHover: (model, position) => {
      const line = model.getLineContent(position.lineNumber);
      const index = extractSymbols(currentDocuments(model));
      const variableRegex = /\{_?[^{}\n]*\}/g;
      let match = variableRegex.exec(line);
      while (match) {
        const start = match.index + 1;
        const end = match.index + match[0].length + 1;
        if (position.column >= start && position.column <= end) {
          const name = match[0].slice(1, -1);
          const isLocal = name.startsWith("_");
          const base = isLocal
            ? `**{${name}}** · 지역 변수\n\n이 트리거/함수가 끝나면 사라집니다. 다른 트리거와 이름이 겹쳐도 안전합니다.`
            : `**{${name}}** · 전역 변수\n\n서버를 재시작해도 남고 모든 트리거가 공유합니다. 이 트리거 안에서만 쓸 값이면 \`{_${name}}\`를 쓰세요.`;
          const symbolDoc = hoverForWord(index, completionActivePath, position.lineNumber, name);
          return {
            range: new monaco.Range(position.lineNumber, start, position.lineNumber, end),
            contents: [{ value: [base, symbolDoc].filter(Boolean).join("\n\n---\n\n") }]
          };
        }
        match = variableRegex.exec(line);
      }

      const word = model.getWordAtPosition(position);
      if (!word) {
        return null;
      }

      // 워크스페이스에서 정의한 함수·옵션이면 정의 위치까지 보여 줍니다.
      const symbolDoc = hoverForWord(index, completionActivePath, position.lineNumber, word.word);
      const keywordDoc = keywordDocs[word.word.toLowerCase()];
      const value = [symbolDoc, keywordDoc].filter(Boolean).join("\n\n---\n\n");
      if (!value) {
        return null;
      }
      return {
        range: {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn
        },
        contents: [{ value }]
      };
    }
  });

  // 애드온 누락 진단의 빠른 수정: "확장에서 SkBee 추가"
  monaco.editor.registerCommand("skripttool.addAddon", (_accessor, addonId: unknown) => {
    if (typeof addonId === "string" && addonId) {
      addonFixHandler?.(addonId);
    }
  });

  monaco.languages.registerCodeActionProvider(LANG_ID, {
    provideCodeActions: (_model, _range, context) => {
      const seen = new Set<string>();
      const actions: languages.CodeAction[] = [];
      for (const marker of context.markers) {
        const code = typeof marker.code === "string" ? marker.code : marker.code?.value;
        if (!code || !code.startsWith("addon:")) {
          continue;
        }
        const addonId = code.slice("addon:".length);
        if (seen.has(addonId)) {
          continue;
        }
        seen.add(addonId);
        const addonName = findAddonPackage(addonId)?.name ?? addonId;
        actions.push({
          title: `확장에서 ${addonName} 추가`,
          kind: "quickfix",
          diagnostics: [marker],
          command: {
            id: "skripttool.addAddon",
            title: `${addonName} 추가`,
            arguments: [addonId]
          }
        });
      }
      return { actions, dispose: () => undefined };
    }
  });
}
