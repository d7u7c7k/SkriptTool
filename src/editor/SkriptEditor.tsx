import Editor, { type Monaco, type OnMount } from "@monaco-editor/react";
import type { editor } from "monaco-editor";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { Diagnostic } from "../diagnostics/types";
import { detectIndent, prepareInsertion, registerSnippetInserter } from "../settings/shortcuts";
import type { EditorSettings } from "../settings/types";
import { applyMonacoTheme, monacoThemeId } from "../theme/monacoTheme";
import type { ThemeDefinition } from "../theme/types";
import { registerSkriptLanguage } from "../skriptLanguage";
import type { OpenTab } from "../workspace/types";

type Props = {
  tab: OpenTab;
  theme: ThemeDefinition;
  settings: EditorSettings;
  diagnostics: Diagnostic[];
  /** 원격 방에서 읽기 전용 권한이면 글자를 고칠 수 없습니다. (v2.15) */
  readOnly?: boolean;
  onContentChange: (value: string) => void;
  onCursorChange: (line: number, column: number) => void;
  onEditorReady?: (mounted: editor.IStandaloneCodeEditor) => void;
};

const markerSeverity = (monaco: Monaco, severity: Diagnostic["severity"]) => {
  if (severity === "error") {
    return monaco.MarkerSeverity.Error;
  }
  if (severity === "warning") {
    return monaco.MarkerSeverity.Warning;
  }
  // 팁은 밑줄 없이 hover에서만 보이도록 Hint를 씁니다.
  return monaco.MarkerSeverity.Hint;
};

export function SkriptEditor({ tab, theme, settings, diagnostics, readOnly, onContentChange, onCursorChange, onEditorReady }: Props) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const diagnosticsRef = useRef(diagnostics);
  const decorationsRef = useRef<string[]>([]);
  const cursorHandlerRef = useRef(onCursorChange);
  const themeId = useMemo(() => monacoThemeId(theme), [theme]);

  diagnosticsRef.current = diagnostics;
  cursorHandlerRef.current = onCursorChange;

  const applyMarkers = useCallback(() => {
    const monaco = monacoRef.current;
    const mounted = editorRef.current;
    if (!monaco || !mounted) {
      return;
    }
    const model = mounted.getModel();
    if (!model) {
      return;
    }

    const current = diagnosticsRef.current;
    const lastLine = model.getLineCount();
    const clampLine = (line: number) => Math.min(Math.max(1, line), lastLine);
    monaco.editor.setModelMarkers(
      model,
      "skript-v2",
      current.map((item) => ({
        startLineNumber: clampLine(item.line),
        endLineNumber: clampLine(item.line),
        startColumn: 1,
        endColumn: Math.max(2, model.getLineMaxColumn(clampLine(item.line))),
        message: [item.message, item.tip ? `TIP: ${item.tip}` : "", item.example ? `예시: ${item.example}` : ""]
          .filter(Boolean)
          .join("\n"),
        severity: markerSeverity(monaco, item.severity),
        source: "SkriptTool",
        code: item.addonId ? `addon:${item.addonId}` : item.category
      }))
    );

    decorationsRef.current = mounted.deltaDecorations(
      decorationsRef.current,
      current
        .filter((item) => item.severity !== "tip")
        .map((item) => ({
          range: new monaco.Range(clampLine(item.line), 1, clampLine(item.line), 1),
          options: {
            isWholeLine: true,
            className: item.severity === "error" ? "diag-line-error" : "diag-line-warning"
          }
        }))
    );
  }, []);

  useEffect(() => {
    applyMarkers();
  }, [applyMarkers, diagnostics, tab.path]);

  useEffect(() => {
    const monaco = monacoRef.current;
    if (monaco) {
      applyMonacoTheme(monaco, theme);
    }
  }, [theme]);

  /**
   * 단축키(코드 삽입) 실행 지점.
   * 키 매칭은 App의 window 캡처 단계에서 먼저 일어나므로 Monaco 기본 키바인딩(Ctrl+I 등)보다 앞섭니다.
   * 여기서는 현재 커서/선택 영역에 코드를 넣고 `$0` 자리로 커서를 옮깁니다.
   */
  const insertCodeAtCursor = useCallback((code: string) => {
    const mounted = editorRef.current;
    const model = mounted?.getModel();
    if (!mounted || !model) {
      return false;
    }
    const selection = mounted.getSelection();
    const position = selection ? selection.getStartPosition() : mounted.getPosition();
    if (!position) {
      return false;
    }
    const lineText = model.getLineContent(position.lineNumber);
    const indent = detectIndent(lineText.slice(0, Math.max(0, position.column - 1)));
    const { text, cursorOffset } = prepareInsertion(code, indent);

    mounted.pushUndoStop();
    mounted.executeEdits("skript-shortcut", [
      {
        range: selection && !selection.isEmpty()
          ? selection
          : {
              startLineNumber: position.lineNumber,
              startColumn: position.column,
              endLineNumber: position.lineNumber,
              endColumn: position.column
            },
        text,
        forceMoveMarkers: true
      }
    ]);
    mounted.pushUndoStop();

    const insertedBeforeCursor = text.slice(0, cursorOffset);
    const newlineCount = (insertedBeforeCursor.match(/\n/g) ?? []).length;
    const afterLastBreak = insertedBeforeCursor.slice(insertedBeforeCursor.lastIndexOf("\n") + 1);
    mounted.setPosition({
      lineNumber: position.lineNumber + newlineCount,
      column: newlineCount === 0 ? position.column + cursorOffset : afterLastBreak.length + 1
    });
    mounted.revealPositionInCenterIfOutsideViewport(mounted.getPosition()!);
    mounted.focus();
    return true;
  }, []);

  const handleMount: OnMount = (mounted, monaco) => {
    editorRef.current = mounted;
    monacoRef.current = monaco;
    onEditorReady?.(mounted);
    applyMarkers();

    const disposeInserter = registerSnippetInserter(insertCodeAtCursor);

    const cursorSubscription = mounted.onDidChangeCursorPosition((event) => {
      cursorHandlerRef.current(event.position.lineNumber, event.position.column);
    });
    const modelSubscription = mounted.onDidChangeModel(() => {
      applyMarkers();
    });
    mounted.onDidDispose(() => {
      cursorSubscription.dispose();
      modelSubscription.dispose();
      disposeInserter();
    });
  };

  return (
    <Editor
      path={tab.path}
      language="skript"
      theme={themeId}
      value={tab.content}
      beforeMount={(monaco) => {
        registerSkriptLanguage(monaco);
        applyMonacoTheme(monaco, theme);
      }}
      onMount={handleMount}
      onChange={(value) => onContentChange(value ?? "")}
      loading={<div className="editor-loading">에디터를 준비하는 중…</div>}
      options={{
        automaticLayout: true,
        fontFamily: theme.editor.fontFamily,
        fontSize: theme.editor.fontSize,
        lineHeight: theme.editor.lineHeight,
        tabSize: settings.tabSize,
        insertSpaces: true,
        wordWrap: settings.wordWrap ? "on" : "off",
        minimap: { enabled: settings.showMinimap, renderCharacters: false },
        smoothScrolling: true,
        cursorBlinking: "smooth",
        cursorSmoothCaretAnimation: "on",
        renderLineHighlight: "line",
        renderWhitespace: "selection",
        scrollBeyondLastLine: false,
        padding: { top: 16, bottom: 32 },
        lineNumbersMinChars: 3,
        glyphMargin: false,
        folding: true,
        overviewRulerLanes: 0,
        hideCursorInOverviewRuler: true,
        stickyScroll: { enabled: false },
        bracketPairColorization: { enabled: true },
        guides: { bracketPairs: true, indentation: true },
        quickSuggestions: { other: true, comments: false, strings: false },
        suggestOnTriggerCharacters: true,
        tabCompletion: "on",
        acceptSuggestionOnEnter: "smart",
        scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
        fixedOverflowWidgets: true,
        contextmenu: true,
        readOnly: Boolean(readOnly),
        ariaLabel: "Skript 코드 에디터"
      }}
    />
  );
}
