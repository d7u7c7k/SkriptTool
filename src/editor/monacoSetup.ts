import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor/esm/vs/editor/editor.api";
// editor.api 만 쓰면 자동완성 목록(SuggestWidget)·hover·접기·괄호 짝 같은 편집 기능(contribution)이
// 통째로 빠져서, 후보를 등록해도 목록을 띄워 줄 컨트롤러가 없습니다.
// 편집 기능 전체를 함께 불러와야 타자 칠 때 자동완성이 뜹니다.
import "monaco-editor/esm/vs/editor/editor.all.js";
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";

// Electron/오프라인 환경에서도 에디터가 뜨도록 Monaco를 앱에 포함합니다.
(self as unknown as { MonacoEnvironment: { getWorker: () => Worker } }).MonacoEnvironment = {
  getWorker: () => new EditorWorker()
};

loader.config({ monaco });
