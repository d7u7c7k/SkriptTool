/**
 * 편집 중인 스크립트(열린 워크스페이스 파일)에서 자동완성에 쓸 이름들을 정적으로 뽑습니다.
 * Monaco 없이도 돌릴 수 있도록 순수 함수로만 둡니다.
 */

export type CompletionDocument = {
  path: string;
  name: string;
  content: string;
};

export type FunctionParam = {
  name: string;
  type?: string;
  defaultValue?: string;
};

export type FunctionSymbol = {
  name: string;
  params: FunctionParam[];
  /** 화면에 보여 줄 파일 이름 */
  file: string;
  /** 파일 경로 */
  path: string;
  line: number;
};

export type CommandSymbol = {
  name: string;
  file: string;
  path: string;
  line: number;
};

/** `{_name}`(지역) 또는 `{name}`(전역). 리스트는 `::` 뒤에 키가 붙은 형태입니다. */
export type VariableSymbol = {
  /** `_coins` 처럼 중괄호 안 원래 이름 (키 포함) */
  name: string;
  /** `::` 앞부분 (목록의 기본 이름) */
  base: string;
  scope: "local" | "global";
  /** `::` 가 붙은 목록 변수인지 */
  isList: boolean;
  file: string;
  path: string;
  line: number;
  /** 이 변수가 쓰인 트리거/함수의 시작 줄 (지역 변수의 수명 범위) */
  blockStart: number | null;
  /** 이 변수가 `set`/`add` 로 값을 받는지 */
  written: boolean;
};

export type OptionSymbol = {
  key: string;
  value: string;
  file: string;
  path: string;
  line: number;
};

export type TopLevelBlock = {
  /** 블록 제목 줄 (1부터) */
  start: number;
  /** 블록이 끝나는 줄 (1부터, 포함) */
  end: number;
  /** `on`, `command`, `function`, `every`, `options` 같은 제목 */
  header: string;
};

export type SymbolIndex = {
  functions: FunctionSymbol[];
  commands: CommandSymbol[];
  variables: VariableSymbol[];
  options: OptionSymbol[];
  /** 파일 경로 → 그 파일의 들여쓰기 0 블록들 */
  blocks: Record<string, TopLevelBlock[]>;
};

/** 따옴표 안의 #은 주석이 아니므로, 따옴표 밖의 #부터 잘라냅니다. */
export function stripComment(line: string): string {
  let inString = false;
  let escaped = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\") {
      escaped = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (!inString && char === "#") {
      return line.slice(0, index);
    }
  }
  return line;
}

export function measureIndent(raw: string): number {
  const match = /^[ \t]*/.exec(raw);
  const prefix = match ? match[0] : "";
  let indent = 0;
  for (const char of prefix) {
    indent += char === "\t" ? 4 : 1;
  }
  return indent;
}

/** 들여쓰기 0의 블록(트리거/설정) 목록을 찾습니다. */
export function findTopLevelBlocks(content: string): TopLevelBlock[] {
  const lines = content.split(/\r\n|\r|\n/);
  const blocks: TopLevelBlock[] = [];
  let previous: TopLevelBlock | null = null;

  lines.forEach((raw, index) => {
    const code = stripComment(raw).trim();
    if (!code || measureIndent(raw) !== 0) {
      return;
    }
    const headerMatch = /^(on|every|command|function|options|aliases)\b/i.exec(code);
    if (!headerMatch) {
      return;
    }
    if (previous) {
      previous.end = index; // 앞 블록은 이 줄 바로 앞에서 끝납니다.
    }
    previous = { start: index + 1, end: lines.length, header: headerMatch[1].toLowerCase() };
    blocks.push(previous);
  });

  return blocks;
}

/** 이 줄이 속한 들여쓰기 0 블록 (없으면 null). */
export function blockAtLine(blocks: TopLevelBlock[], line: number): TopLevelBlock | null {
  return blocks.find((block) => line >= block.start && line <= block.end) ?? null;
}

function parseFunctionParams(raw: string): FunctionParam[] {
  const text = raw.trim();
  if (!text) {
    return [];
  }
  const params: FunctionParam[] = [];
  for (const part of text.split(",")) {
    const piece = part.trim();
    if (!piece) {
      continue;
    }
    const [left, ...rest] = piece.split("=");
    const [name, type] = left.split(":").map((value) => value.trim());
    if (!name) {
      continue;
    }
    params.push({
      name,
      type: type || undefined,
      defaultValue: rest.length > 0 ? rest.join("=").trim() || undefined : undefined
    });
  }
  return params;
}

function variablesIn(line: string): Array<{ name: string }> {
  const found: Array<{ name: string }> = [];
  const regex = /\{([^{}]+)\}/g;
  let match = regex.exec(line);
  while (match) {
    found.push({ name: match[1].trim() });
    match = regex.exec(line);
  }
  return found;
}

/**
 * 열린 파일들에서 함수·커맨드·변수·옵션을 뽑아 하나의 인덱스로 만듭니다.
 * 같은 이름은 먼저 만난 것(활성 파일 우선)을 남깁니다.
 */
export function extractSymbols(documents: CompletionDocument[]): SymbolIndex {
  const index: SymbolIndex = { functions: [], commands: [], variables: [], options: [], blocks: {} };
  const seenFunctions = new Set<string>();
  const seenCommands = new Set<string>();
  const seenVariables = new Set<string>();
  const seenOptions = new Set<string>();

  for (const document of documents) {
    const lines = document.content.split(/\r\n|\r|\n/);
    const blocks = findTopLevelBlocks(document.content);
    index.blocks[document.path] = blocks;

    lines.forEach((raw, lineIndex) => {
      const line = lineIndex + 1;
      const code = stripComment(raw).trim();
      if (!code) {
        return;
      }
      const block = blockAtLine(blocks, line);
      const indent = measureIndent(raw);

      // 함수 정의
      const functionMatch = /^function\s+([A-Za-z_][\w-]*)\s*(?:\(([^)]*)\))?\s*:$/i.exec(code);
      if (functionMatch) {
        const name = functionMatch[1];
        if (!seenFunctions.has(name.toLowerCase())) {
          seenFunctions.add(name.toLowerCase());
          index.functions.push({
            name,
            params: parseFunctionParams(functionMatch[2] ?? ""),
            file: document.name,
            path: document.path,
            line
          });
        }
      }

      // 명령어 정의 (command /이름 ...)
      const commandMatch = /^command\s+\/?([^\s:<>]+)/i.exec(code);
      if (commandMatch) {
        const name = commandMatch[1];
        if (!seenCommands.has(name.toLowerCase())) {
          seenCommands.add(name.toLowerCase());
          index.commands.push({ name, file: document.name, path: document.path, line });
        }
      }

      // options 블록: 들여쓴 `이름: 값` 줄
      if (block?.header === "options" && indent > 0) {
        const optionMatch = /^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/.exec(code);
        if (optionMatch) {
          const key = optionMatch[1];
          if (!seenOptions.has(key.toLowerCase())) {
            seenOptions.add(key.toLowerCase());
            index.options.push({
              key,
              value: optionMatch[2].trim(),
              file: document.name,
              path: document.path,
              line
            });
          }
        }
      }

      // 변수 (문자열 안 `%변수%` 도 실제 참조이므로 그대로 봅니다)
      const isWrite = /^(set|add|remove|delete|reset)\b/i.test(code);
      for (const variable of variablesIn(code)) {
        const name = variable.name;
        if (!name || name.startsWith("@")) {
          continue;
        }
        const base = name.split("::")[0];
        if (!base || base.includes("%") || /^[0-9]+$/.test(base)) {
          continue;
        }
        const scope: "local" | "global" = base.startsWith("_") ? "local" : "global";
        // 지역 변수는 트리거마다 따로 살아 있으므로 블록 시작 줄까지 키에 넣습니다.
        const key = `${document.path}::${scope}::${base.toLowerCase()}::${
          scope === "local" ? (block?.start ?? 0) : 0
        }`;
        if (seenVariables.has(key)) {
          continue;
        }
        seenVariables.add(key);
        index.variables.push({
          name,
          base,
          scope,
          isList: name.includes("::"),
          file: document.name,
          path: document.path,
          line,
          blockStart: block?.start ?? null,
          written: isWrite
        });
      }
    });
  }

  return index;
}

export type CursorSymbols = {
  functions: FunctionSymbol[];
  commands: CommandSymbol[];
  options: OptionSymbol[];
  /** 지금 트리거(블록) 안에서 쓰인 지역 변수 */
  localVariables: VariableSymbol[];
  /** 어디서나 쓸 수 있는 전역 변수 */
  globalVariables: VariableSymbol[];
  /** 커서가 들어 있는 들여쓰기 0 블록 (없으면 null) */
  block: TopLevelBlock | null;
};

/**
 * 커서 자리에서 실제로 쓸 수 있는 이름만 골라 줍니다.
 * 다른 트리거의 지역 변수는 그 트리거가 끝나면 사라지므로 제외합니다.
 */
export function symbolsAtCursor(
  index: SymbolIndex,
  activePath: string | null,
  line: number
): CursorSymbols {
  const blocks = (activePath ? index.blocks[activePath] : undefined) ?? [];
  const block = blockAtLine(blocks, line);

  const localVariables = index.variables.filter(
    (variable) =>
      variable.scope === "local" &&
      block !== null &&
      variable.path === activePath &&
      variable.blockStart === block.start
  );

  const globalVariables = index.variables.filter((variable) => variable.scope === "global");

  return {
    functions: index.functions,
    commands: index.commands,
    options: index.options,
    localVariables,
    globalVariables,
    block
  };
}
