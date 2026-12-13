import { Fragment, type ReactNode } from "react";
import { parseRichText } from "./inlineText";

/**
 * 문장 안의 `**굵게**` · `` `코드` `` 를 실제 굵은 글자·코드 칩으로 그립니다.
 * 해석 규칙은 `richText.ts`(순수 모듈)에 있고, 검증(npm run verify:completion)이 그쪽을 검사합니다.
 */

type Props = {
  text: string;
  /** 코드 칩에 붙일 추가 클래스 (예: 작은 글씨) */
  codeClassName?: string;
};

export function RichText({ text, codeClassName }: Props) {
  const tokens = parseRichText(text);
  const nodes: ReactNode[] = tokens.map((token, tokenIndex) => {
    switch (token.type) {
      case "strong":
        return <strong key={tokenIndex}>{token.value}</strong>;
      case "code":
        return (
          <code className={codeClassName ? `rich-code ${codeClassName}` : "rich-code"} key={tokenIndex}>
            {token.value}
          </code>
        );
      case "break":
        return <br key={tokenIndex} />;
      default:
        return <Fragment key={tokenIndex}>{token.value}</Fragment>;
    }
  });
  return <>{nodes}</>;
}
