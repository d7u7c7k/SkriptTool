import { AlertTriangle, Check, Keyboard, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  SHORTCUT_TOOL_LABELS,
  SHORTCUT_TOOL_ORDER,
  comboFromEvent,
  comboKey,
  createShortcutId,
  describeAction,
  formatCombo,
  removeShortcut,
  resetShortcuts,
  upsertShortcut,
  type ShortcutAction,
  type ShortcutBinding,
  type ShortcutKeyCombo,
  type ShortcutToolId
} from "./shortcuts";

type Props = {
  shortcuts: ShortcutBinding[];
  onChange: (next: ShortcutBinding[]) => void;
  onStatus: (message: string) => void;
};

type Draft = {
  /** null이면 새 단축키, 값이 있으면 수정 중인 단축키 id */
  id: string | null;
  label: string;
  combo: ShortcutKeyCombo | null;
  actionType: ShortcutAction["type"];
  code: string;
  tool: ShortcutToolId;
};

const emptyDraft: Draft = {
  id: null,
  label: "",
  combo: null,
  actionType: "insert",
  code: "",
  tool: "open-tutorial"
};

export function ShortcutSection({ shortcuts, onChange, onStatus }: Props) {
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  /** 키 녹화 대상: "new" 또는 단축키 id */
  const [recording, setRecording] = useState<string | null>(null);

  useEffect(() => {
    if (!recording) {
      return;
    }
    const handleKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") {
        setRecording(null);
        return;
      }
      const captured = comboFromEvent(event);
      if (!captured) {
        return;
      }
      setRecording(null);

      if (recording === "new") {
        setDraft((previous) => ({ ...previous, combo: captured }));
        return;
      }

      const target = shortcuts.find((binding) => binding.id === recording);
      if (!target) {
        return;
      }
      const owner = shortcuts.find(
        (binding) => binding.id !== target.id && comboKey(binding.combo) === comboKey(captured)
      );
      if (owner) {
        onStatus(`${formatCombo(captured)} 키는 '${owner.label}'이(가) 이미 쓰고 있습니다. 다른 조합을 눌러 주세요.`);
        return;
      }
      onChange(shortcuts.map((binding) => (binding.id === target.id ? { ...binding, combo: captured } : binding)));
      onStatus(`'${target.label}' 단축키를 ${formatCombo(captured)}(으)로 바꿨습니다.`);
    };
    window.addEventListener("keydown", handleKey, true);
    return () => window.removeEventListener("keydown", handleKey, true);
  }, [onChange, onStatus, recording, shortcuts]);

  const startEdit = useCallback((binding: ShortcutBinding) => {
    setRecording(null);
    setDraft({
      id: binding.id,
      label: binding.label,
      combo: binding.combo,
      actionType: binding.action.type,
      code: binding.action.type === "insert" ? binding.action.code : "",
      tool: binding.action.type === "tool" ? binding.action.tool : "open-tutorial"
    });
  }, []);

  const submitDraft = () => {
    if (!draft.combo) {
      onStatus("먼저 키 조합을 녹화해 주세요.");
      return;
    }
    if (draft.actionType === "insert" && !draft.code.trim()) {
      onStatus("삽입할 코드를 입력해 주세요.");
      return;
    }
    const duplicate = shortcuts.find(
      (binding) => binding.id !== draft.id && comboKey(binding.combo) === comboKey(draft.combo!)
    );
    if (duplicate) {
      onStatus(`${formatCombo(draft.combo)} 키는 '${duplicate.label}'이(가) 이미 쓰고 있습니다.`);
      return;
    }

    const action: ShortcutAction =
      draft.actionType === "insert"
        ? { type: "insert", code: draft.code.replace(/\r\n?/g, "\n") }
        : { type: "tool", tool: draft.tool };
    const existing = draft.id ? shortcuts.find((binding) => binding.id === draft.id) : null;
    const binding: ShortcutBinding = {
      id: draft.id ?? createShortcutId(),
      label: draft.label.trim() || describeAction(action),
      combo: draft.combo,
      action,
      enabled: existing ? existing.enabled : true,
      presetId: existing ? existing.presetId : null
    };
    onChange(upsertShortcut(shortcuts, binding));
    onStatus(`${formatCombo(binding.combo)} · '${binding.label}' 단축키를 ${draft.id ? "수정" : "추가"}했습니다.`);
    setDraft(emptyDraft);
  };

  const toggleEnabled = (binding: ShortcutBinding) => {
    onChange(shortcuts.map((item) => (item.id === binding.id ? { ...item, enabled: !item.enabled } : item)));
  };

  return (
    <section className="settings-section">
      <div className="settings-section-head">
        <h3>단축키</h3>
        <span>에디터에서 바로 눌러 코드를 넣거나 도구를 엽니다</span>
      </div>

      <div className="shortcut-list">
        {shortcuts.length === 0 && <p className="shortcut-empty">등록된 단축키가 없습니다. 아래에서 추가하세요.</p>}
        {shortcuts.map((binding) => {
          const duplicated = shortcuts.filter((item) => comboKey(item.combo) === comboKey(binding.combo)).length > 1;
          return (
            <div className={`shortcut-row ${binding.enabled ? "" : "disabled"}`} key={binding.id}>
              <button
                className={`shortcut-key ${recording === binding.id ? "recording" : ""}`}
                title="눌러서 키 조합 다시 녹화"
                onClick={() => setRecording(recording === binding.id ? null : binding.id)}
              >
                {recording === binding.id ? "키 입력…" : formatCombo(binding.combo)}
              </button>
              <div className="shortcut-body">
                <span className="shortcut-label">
                  {binding.label}
                  {duplicated && (
                    <span className="shortcut-warn" title="같은 키를 쓰는 단축키가 있습니다">
                      <AlertTriangle size={11} /> 중복
                    </span>
                  )}
                </span>
                <span className="shortcut-action" title={binding.action.type === "insert" ? binding.action.code : undefined}>
                  {describeAction(binding.action)}
                </span>
              </div>
              <label className="shortcut-toggle" title={binding.enabled ? "사용 중" : "꺼짐"}>
                <input type="checkbox" checked={binding.enabled} onChange={() => toggleEnabled(binding)} />
                <span>사용</span>
              </label>
              <button className="icon-btn" title="수정" onClick={() => startEdit(binding)}>
                <Pencil size={13} />
              </button>
              <button
                className="icon-btn danger"
                title="삭제"
                onClick={() => {
                  onChange(removeShortcut(shortcuts, binding.id));
                  onStatus(`'${binding.label}' 단축키를 삭제했습니다.`);
                }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="shortcut-editor">
        <div className="shortcut-editor-head">
          <Keyboard size={13} />
          <strong>{draft.id ? "단축키 수정" : "단축키 추가"}</strong>
          {draft.id && (
            <button className="mini-btn" onClick={() => setDraft(emptyDraft)}>
              <X size={11} /> 취소
            </button>
          )}
        </div>

        <div className="settings-row two">
          <label className="field">
            <span>키 조합</span>
            <button
              className={`key-recorder ${recording === "new" ? "recording" : ""}`}
              onClick={() => setRecording(recording === "new" ? null : "new")}
            >
              {recording === "new" ? "키를 누르세요… (Esc 취소)" : draft.combo ? formatCombo(draft.combo) : "눌러서 녹화"}
            </button>
          </label>
          <label className="field">
            <span>이름 (비우면 자동)</span>
            <input
              value={draft.label}
              placeholder="예: 상점 GUI 열기"
              onChange={(event) => setDraft((previous) => ({ ...previous, label: event.target.value }))}
            />
          </label>
        </div>

        <div className="settings-row two">
          <label className="field">
            <span>동작 종류</span>
            <select
              value={draft.actionType}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  actionType: event.target.value === "tool" ? "tool" : "insert"
                }))
              }
            >
              <option value="insert">코드 삽입</option>
              <option value="tool">앱 도구 열기</option>
            </select>
          </label>
          {draft.actionType === "tool" ? (
            <label className="field">
              <span>열 도구</span>
              <select
                value={draft.tool}
                onChange={(event) => setDraft((previous) => ({ ...previous, tool: event.target.value as ShortcutToolId }))}
              >
                {SHORTCUT_TOOL_ORDER.map((tool) => (
                  <option key={tool} value={tool}>
                    {SHORTCUT_TOOL_LABELS[tool]}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="field">
              <span>
                삽입할 코드 · <code>$0</code>은 커서 자리
              </span>
              <textarea
                className="shortcut-code"
                value={draft.code}
                rows={3}
                spellCheck={false}
                placeholder={"loop all players:\n  $0"}
                onChange={(event) => setDraft((previous) => ({ ...previous, code: event.target.value }))}
              />
            </label>
          )}
        </div>

        <div className="settings-inline">
          <button className="primary-btn" onClick={submitDraft}>
            {draft.id ? <Check size={13} /> : <Plus size={13} />}
            {draft.id ? "수정 저장" : "단축키 추가"}
          </button>
          <button
            className="mini-btn"
            onClick={() => {
              onChange(resetShortcuts());
              setDraft(emptyDraft);
              onStatus("단축키를 기본값으로 되돌렸습니다.");
            }}
          >
            <RotateCcw size={12} /> 기본값 복원
          </button>
        </div>
        <p className="shortcut-hint">
          같은 키를 앱 기본 단축키(Ctrl+S 저장, Ctrl+O 열기 등)와 함께 쓰면 여기서 만든 단축키가 먼저 실행됩니다. 수정 키만
          누른 상태에서는 녹화가 끝나지 않습니다.
        </p>
      </div>
    </section>
  );
}
