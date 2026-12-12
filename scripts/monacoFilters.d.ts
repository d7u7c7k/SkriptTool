/**
 * Monaco 의 자동완성 필터(fuzzyScore)는 타입 선언을 함께 배포하지 않아,
 * 검증 스크립트에서 쓰는 부분만 선언합니다.
 * 앱은 이 모듈을 쓰지 않고, "Monaco 가 실제로 목록을 거를 때 쓰는 점수 계산"을
 * 테스트에서 그대로 재현하려고 가져옵니다.
 */
declare module "monaco-editor/esm/vs/base/common/filters.js" {
  export type FuzzyScore = [score: number, wordStart: number, wordMatch: number, scoreable: boolean];

  export const FuzzyScoreOptions: { default: unknown };

  export function fuzzyScore(
    word: string,
    wordLow: string,
    wordPos: number,
    pattern: string,
    patternLow: string,
    patternPos: number,
    options?: unknown
  ): FuzzyScore | undefined;
}
