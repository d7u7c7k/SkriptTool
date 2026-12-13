/**
 * 짧은 인라인 강조 해석기 (React 없이 도는 순수 모듈).
 *
 * 설명 문단이 길어지면 눈에 들어오지 않습니다. 튜토리얼·도움말 문구는
 * `**굵게**`(행동·핵심 단어)와 `` `코드` ``(문법·명령)만 쓰고, 화면(`RichText.tsx`)이
 * 굵은 글자와 코드 칩으로 그려 줍니다.
 *
 * 예) "이벤트 뒤에는 **콜론(:)** 이 필요합니다. `on join:` 처럼 쓰세요."
 */

export type RichToken =
  | { type: "text"; value: string }
  | { type: "strong"; value: string }
  | { type: "code"; value: string }
  | { type: "break" };

/**
 * `**굵게**` · `` `코드` `` · 줄바꿈만 해석합니다.
 * 별표나 백틱이 짝을 맞추지 못하면 그 글자를 그대로 둡니다(문구가 깨지지 않게).
 */
export function parseRichText(input: string): RichToken[] {
  const text = String(input ?? "");
  const tokens: RichToken[] = [];
  let buffer = "";
  let index = 0;

  const flush = () => {
    if (buffer) {
      tokens.push({ type: "text", value: buffer });
      buffer = "";
    }
  };

  while (index < text.length) {
    const char = text[index];

    if (char === "\n") {
      flush();
      tokens.push({ type: "break" });
      index += 1;
      continue;
    }

    if (char === "*" && text[index + 1] === "*") {
      const end = text.indexOf("**", index + 2);
      if (end > index + 2) {
        flush();
        tokens.push({ type: "strong", value: text.slice(index + 2, end) });
        index = end + 2;
        continue;
      }
    }

    if (char === "`") {
      const end = text.indexOf("`", index + 1);
      if (end > index + 1) {
        flush();
        tokens.push({ type: "code", value: text.slice(index + 1, end) });
        index = end + 1;
        continue;
      }
    }

    buffer += char;
    index += 1;
  }

  flush();
  return tokens;
}

/** 문자열에서 강조 표시를 걷어 낸 순수 글자 (검색·테스트용) */
export function richTextPlain(input: string): string {
  return parseRichText(input)
    .map((token) => (token.type === "break" ? "\n" : token.value))
    .join("");
}
