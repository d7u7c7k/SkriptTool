/**
 * Monaco 스니펫 파서는 타입 선언을 함께 배포하지 않아, 검증 스크립트에서 쓰는 부분만 선언합니다.
 */
declare module "monaco-editor/esm/vs/editor/contrib/snippet/browser/snippetParser" {
  export class Marker {
    children: Marker[];
    toString(): string;
  }

  export class Text extends Marker {
    value: string;
  }

  export class Placeholder extends Marker {
    index: number;
  }

  export class TextmateSnippet extends Marker {
    placeholders: Placeholder[];
  }

  export class SnippetParser {
    parse(value: string): TextmateSnippet;
  }
}
