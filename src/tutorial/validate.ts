/**
 * 튜토리얼용 정적 코드 검사 도구.
 *
 * 학생이 직접 쓴 코드의 구조(블록·들여쓰기·조건)를 읽어 통과 여부를 판정합니다.
 * 코드를 대신 만들어 주지 않고, 무엇이 빠졌는지만 알려 줍니다.
 * React/Monaco를 모르는 순수 모듈이라 `npm run verify:completion`에서 검사합니다.
 */

export type TutorialCheck = {
  id: string;
  label: string;
  ok: boolean;
  /** 통과하지 못했을 때 보여 줄 안내 */
  detail?: string;
};

export type TutorialValidation = {
  passed: boolean;
  checks: TutorialCheck[];
};

export type CodeLine = {
  /** 원문 줄 (주석 포함) */
  raw: string;
  /** 주석을 지우고 앞뒤 공백을 없앤 코드 */
  text: string;
  /** 공백 1칸 = 1, 탭 = 4로 센 들여쓰기 */
  indent: number;
  /** 원문에서의 줄 번호 (0부터) */
  index: number;
};

/** 문자열 안의 `#`은 주석이 아니므로 따옴표 밖의 #부터 잘라냅니다. */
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
  let indent = 0;
  for (const char of raw) {
    if (char === " ") {
      indent += 1;
    } else if (char === "\t") {
      indent += 4;
    } else {
      break;
    }
  }
  return indent;
}

/** 주석을 지우고 앞뒤 공백을 없벤 코드 (CRLF 포함) */
export function normalizeTutorialCode(code: string): string {
  return String(code ?? "")
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n");
}

/**
 * 블록 헤더 다음 줄(주석·빈 줄 포함)이 들여쓰였는지만 보는 검사.
 * "이벤트를 열었다"처럼 구조만 확인하는 스텝에서, 주석 한 줄만 있는 학생도 통과시키기 위해 씁니다.
 * (엔터를 짚어 줄바꿈만 하고 끝난 경우도 통과해야 다음 스텝으로 넘어갑니다)
 */
export function hasIndentedBodyLine(code: string, headerPattern: RegExp): boolean {
  const rawLines = normalizeTutorialCode(code).split("\n");
  const headerIndex = rawLines.findIndex(
    (raw) => measureIndent(raw) === 0 && headerPattern.test(stripComment(raw).trim())
  );
  if (headerIndex < 0) {
    return false;
  }
  for (let index = headerIndex + 1; index < rawLines.length; index += 1) {
    const raw = rawLines[index];
    if (!raw.trim()) {
      continue;
    }
    return measureIndent(raw) > 0;
  }
  return false;
}

/** 주석과 빈 줄을 뺀 코드 줄 목록 */
export function readLines(code: string): CodeLine[] {
  const result: CodeLine[] = [];
  normalizeTutorialCode(code)
    .split("\n")
    .forEach((raw, index) => {
      const text = stripComment(raw).trim();
      if (!text) {
        return;
      }
      result.push({ raw, text, indent: measureIndent(raw), index });
    });
  return result;
}

/** `lines[index]`가 여는 블록의 본문 (들여쓰기가 더 깊은 연속 줄) */
export function blockFromLines(lines: CodeLine[], index: number): CodeLine[] {
  const header = lines[index];
  if (!header) {
    return [];
  }
  const body: CodeLine[] = [];
  for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
    if (lines[cursor].indent <= header.indent) {
      break;
    }
    body.push(lines[cursor]);
  }
  return body;
}

/** `lines[index]` 블록의 마지막 줄 다음 위치 (배타) */
export function blockEnd(lines: CodeLine[], index: number): number {
  const header = lines[index];
  if (!header) {
    return index;
  }
  let cursor = index + 1;
  while (cursor < lines.length && lines[cursor].indent > header.indent) {
    cursor += 1;
  }
  return cursor;
}

export type CodeBlock = {
  header: CodeLine;
  headerIndex: number;
  body: CodeLine[];
};

export function findBlocks(code: string, headerPattern: RegExp): CodeBlock[] {
  const lines = readLines(code);
  const blocks: CodeBlock[] = [];
  lines.forEach((line, index) => {
    if (headerPattern.test(line.text)) {
      blocks.push({ header: line, headerIndex: index, body: blockFromLines(lines, index) });
    }
  });
  return blocks;
}

export function findBlock(code: string, headerPattern: RegExp): CodeBlock | null {
  return findBlocks(code, headerPattern)[0] ?? null;
}

/** 줄 목록에서 정규식과 맞는 첫 줄을 찾습니다. */
export function findLine(lines: CodeLine[], pattern: RegExp): CodeLine | undefined {
  return lines.find((line) => pattern.test(line.text));
}

export function countLines(lines: CodeLine[], pattern: RegExp): number {
  return lines.filter((line) => pattern.test(line.text)).length;
}

/** 주석을 뺀 코드 전체에서 정규식과 맞는 줄 수 */
export function countInCode(code: string, pattern: RegExp): number {
  return countLines(readLines(code), pattern);
}

export function hasLine(lines: CodeLine[], pattern: RegExp): boolean {
  return lines.some((line) => pattern.test(line.text));
}

/** 문자열 리터럴 중 비어 있지 않은 것을 찾습니다. */
export function findStringLiteral(text: string): string | null {
  const match = /"((?:\\.|[^"\\])*)"/.exec(text);
  return match ? match[1] : null;
}

export type CommandBlock = {
  name: string;
  block: CodeBlock;
  trigger: CodeBlock | null;
};

const COMMAND_PATTERN = /^command\s+\/(\S+)\s*:\s*$/i;

/** 명령어 블록과 그 안의 trigger 블록을 찾습니다. */
export function findCommand(code: string, name?: string): CommandBlock | null {
  const lines = readLines(code);
  const commandIndex = lines.findIndex((line) => {
    const match = COMMAND_PATTERN.exec(line.text);
    if (!match) {
      return false;
    }
    return name ? match[1] === name : true;
  });
  if (commandIndex === -1) {
    return null;
  }
  const header = lines[commandIndex];
  const nameMatch = COMMAND_PATTERN.exec(header.text);
  const end = blockEnd(lines, commandIndex);
  const body = lines.slice(commandIndex + 1, end);

  const triggerRelative = body.findIndex((line) => /^trigger\s*:\s*$/i.test(line.text));
  let trigger: CodeBlock | null = null;
  if (triggerRelative !== -1) {
    const triggerIndex = commandIndex + 1 + triggerRelative;
    trigger = {
      header: lines[triggerIndex],
      headerIndex: triggerIndex,
      body: blockFromLines(lines, triggerIndex)
    };
  }

  return { name: nameMatch ? nameMatch[1] : "", block: { header, headerIndex: commandIndex, body }, trigger };
}

/** 모든 검사가 통과했는지로 결과를 만듭니다. */
export function buildValidation(checks: TutorialCheck[]): TutorialValidation {
  return { passed: checks.every((check) => check.ok), checks };
}

export function check(id: string, label: string, ok: boolean, detail?: string): TutorialCheck {
  return { id, label, ok, detail: ok ? undefined : detail };
}

/** 이벤트 블록 안에 특정 문장이 있는지 (하위 블록 포함) */
export function blockHas(block: CodeBlock | null, pattern: RegExp): boolean {
  return Boolean(block && block.body.some((line) => pattern.test(line.text)));
}
