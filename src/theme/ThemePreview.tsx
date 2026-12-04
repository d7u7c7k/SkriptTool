import { Check } from "lucide-react";
import type { CSSProperties } from "react";
import { hexToRgba, mix, selectionPalette } from "./monacoTheme";
import type { ThemeDefinition } from "./types";

/**
 * 테마 미리보기 카드.
 *
 * 테마를 누르면 바로 앱 전체 색이 바뀌면 되돌리기 어렵고, 어떤 색인지도 알기 어렵습니다.
 * 그래서 실제 Skript 코드가 그 테마의 배경·글자·키워드·선택 색으로 어떻게 보이는지를
 * 먼저 이 카드에 그려 주고, "이 테마 적용"을 눌렀을 때만 진짜로 적용합니다.
 */

type Props = {
  theme: ThemeDefinition;
  /** 지금 적용 중인 테마인지 */
  active?: boolean;
  onApply: () => void;
  onCancel: () => void;
};

type Token = { text: string; kind: "plain" | "keyword" | "string" | "comment" | "number" | "type" | "selected" };

const CODE: Token[][] = [
  [
    { text: "on join:", kind: "keyword" },
    { text: "   ", kind: "plain" },
    { text: "# 입장 메시지", kind: "comment" }
  ],
  [
    { text: "  send ", kind: "plain" },
    { text: '"&a환영합니다, "', kind: "string" },
    { text: " to ", kind: "plain" },
    { text: "player", kind: "selected" }
  ],
  [
    { text: "  set ", kind: "plain" },
    { text: "{_count}", kind: "type" },
    { text: " to ", kind: "plain" },
    { text: "{_count} + 1", kind: "plain" }
  ],
  [
    { text: "  if ", kind: "keyword" },
    { text: "{_count} ", kind: "type" },
    { text: "> ", kind: "plain" },
    { text: "3", kind: "number" },
    { text: ":", kind: "plain" }
  ],
  [
    { text: "    broadcast ", kind: "plain" },
    { text: '"&e%difference between {_count} and 3%명"', kind: "string" }
  ]
];

export function ThemePreview({ theme, active = false, onApply, onCancel }: Props) {
  const { colors } = theme;
  const isLight = theme.appearance === "light";
  const selection = selectionPalette(theme);
  const stringColor = isLight ? mix("#0f766e", colors.text, 0.15) : "#9ad8a8";
  const commentColor = colors.muted;
  const numberColor = isLight ? "#b45309" : "#f3c07b";
  const lineColor = hexToRgba(colors.text, 0.09);

  const tokenStyle = (kind: Token["kind"]): CSSProperties => {
    switch (kind) {
      case "keyword":
        return { color: colors.accent, fontWeight: 700 };
      case "string":
        return { color: stringColor };
      case "comment":
        return { color: commentColor, fontStyle: "italic" };
      case "number":
        return { color: numberColor };
      case "type":
        return { color: isLight ? "#0e7490" : "#8fd7f0" };
      case "selected":
        return { background: selection.background, color: colors.text, borderRadius: 3, padding: "0 2px" };
      default:
        return { color: colors.text };
    }
  };

  return (
    <div className="theme-preview-wrap" aria-label={`${theme.name} 테마 미리보기`}>
      <div className="theme-preview" style={{ borderColor: colors.border, background: colors.background }}>
        <div className="theme-preview-window">
          <div className="theme-preview-top" style={{ background: colors.surface, borderColor: colors.border }}>
            <span className="theme-preview-dot" style={{ background: colors.accent }} />
            <span style={{ color: colors.text }}>{theme.name}</span>
            <span className="theme-preview-badge" style={{ color: colors.muted }}>
              {theme.appearance === "light" ? "라이트" : "다크"}
            </span>
          </div>
          <div className="theme-preview-body">
            <div className="theme-preview-side" style={{ background: colors.background, borderColor: colors.border }}>
              <span style={{ background: hexToRgba(colors.accent, 0.5) }} />
              <span style={{ background: hexToRgba(colors.text, 0.2) }} />
              <span style={{ background: hexToRgba(colors.text, 0.2) }} />
              <span style={{ background: hexToRgba(colors.text, 0.2) }} />
            </div>
            <pre
              className="theme-preview-code"
              style={{
                background: colors.editorBackground,
                color: colors.text,
                fontFamily: theme.editor.fontFamily,
                fontSize: Math.min(12.5, theme.editor.fontSize - 1),
                lineHeight: `${Math.min(20, theme.editor.lineHeight - 3)}px`
              }}
            >
              {CODE.map((line, index) => (
                <div className="theme-preview-line" key={index} style={{ background: index === 1 ? lineColor : undefined }}>
                  <span className="theme-preview-ln" style={{ color: hexToRgba(colors.muted, 0.8) }}>
                    {index + 1}
                  </span>
                  <span>
                    {line.map((token, tokenIndex) => (
                      <span key={tokenIndex} style={tokenStyle(token.kind)}>
                        {token.text}
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </pre>
          </div>
        </div>

        <div className="theme-preview-swatches">
          {[
            { color: colors.background, label: "배경" },
            { color: colors.surface, label: "패널" },
            { color: colors.editorBackground, label: "에디터" },
            { color: colors.accent, label: "포인트" },
            { color: colors.text, label: "글자" },
            { color: selection.background, label: "선택" }
          ].map((item) => (
            <span className="theme-preview-swatch" key={item.label} title={`${item.label} ${item.color}`}>
              <i style={{ background: item.color, borderColor: colors.border }} />
              {item.label}
            </span>
          ))}
        </div>
      </div>

      <div className="theme-preview-actions">
        <span className="theme-preview-hint">
          {active ? "지금 적용 중인 테마입니다." : "미리보기만 한 상태입니다. 적용하려면 오른쪽 버튼을 누르세요."}
        </span>
        <span className="theme-preview-spacer" />
        <button className="ghost-btn" onClick={onCancel}>
          취소
        </button>
        <button className="primary-btn" onClick={onApply} disabled={active}>
          {active ? <Check size={13} /> : null}
          {active ? "적용 중" : "이 테마 적용"}
        </button>
      </div>
    </div>
  );
}
