import { Check, ClipboardCopy, Package, Plus, Trash2, Wrench, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  EVENT_CHOICES,
  SHOP_MATERIALS,
  TOOL_TABS,
  buildCommandScript,
  buildDecorScript,
  buildEventScript,
  buildShopScript,
  defaultCommandSpec,
  defaultDecorSpec,
  defaultEventSpec,
  defaultShopSpec,
  normalizeCommandName,
  slotCount,
  type CommandSpec,
  type DecorKind,
  type DecorSpec,
  type EventSpec,
  type ShopActionKind,
  type ShopRows,
  type ShopSlot,
  type ShopSpec,
  type ToolTab
} from "./builders";

type Props = {
  open: boolean;
  onClose: () => void;
  /** 에디터 커서 자리에 코드를 넣습니다. */
  onInsert: (code: string, label: string) => void;
  onStatus: (message: string) => void;
};

const ACTION_LABELS: Array<{ value: ShopActionKind; label: string }> = [
  { value: "buy", label: "구매 (화폐 차감 + 아이템 지급)" },
  { value: "message", label: "메시지만 보내기" },
  { value: "command", label: "명령어 실행" },
  { value: "none", label: "동작 없음 (눌러도 아무 일 없음)" }
];

const DECOR_LABELS: Array<{ value: DecorKind; label: string }> = [
  { value: "title", label: "타이틀 + 부제목" },
  { value: "actionbar", label: "액션바 안내" },
  { value: "bossbar", label: "보스바 (SkBee 필요)" },
  { value: "sound", label: "효과음" },
  { value: "nametag", label: "머리 위 이름표 (NameTag)" }
];

function materialLabel(value: string): string {
  return SHOP_MATERIALS.find((item) => item.value === value)?.label ?? value;
}

export function ToolPalette({ open, onClose, onInsert, onStatus }: Props) {
  const [tab, setTab] = useState<ToolTab>("shop");
  const [shop, setShop] = useState<ShopSpec>(defaultShopSpec);
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const [commandSpec, setCommandSpec] = useState<CommandSpec>(defaultCommandSpec);
  const [eventSpec, setEventSpec] = useState<EventSpec>(defaultEventSpec);
  const [decorSpec, setDecorSpec] = useState<DecorSpec>(defaultDecorSpec);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  const code = useMemo(() => {
    if (tab === "shop") {
      return buildShopScript(shop);
    }
    if (tab === "command") {
      return buildCommandScript(commandSpec);
    }
    if (tab === "event") {
      return buildEventScript(eventSpec);
    }
    return buildDecorScript(decorSpec);
  }, [commandSpec, decorSpec, eventSpec, shop, tab]);

  if (!open) {
    return null;
  }

  const updateSlot = (index: number, patch: Partial<ShopSlot>) => {
    setShop((previous) => {
      const existing = previous.slots.find((slot) => slot.slot === index);
      if (existing) {
        return {
          ...previous,
          slots: previous.slots.map((slot) => (slot.slot === index ? { ...slot, ...patch } : slot))
        };
      }
      const created: ShopSlot = {
        slot: index,
        material: "diamond",
        name: "",
        price: 100,
        amount: 1,
        action: "buy",
        text: "",
        ...patch
      };
      return { ...previous, slots: [...previous.slots, created] };
    });
  };

  const removeSlot = (index: number) => {
    setShop((previous) => ({ ...previous, slots: previous.slots.filter((slot) => slot.slot !== index) }));
    setActiveSlot(null);
  };

  const active = activeSlot === null ? null : shop.slots.find((slot) => slot.slot === activeSlot) ?? null;
  const total = slotCount(shop.rows);

  const apply = () => {
    onInsert(code, TOOL_TABS.find((item) => item.id === tab)?.label ?? "도구");
    onClose();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      onStatus("만든 코드를 클립보드에 복사했습니다.");
    } catch {
      onStatus("클립보드에 복사하지 못했습니다. 미리보기 코드를 직접 선택해 복사해 주세요.");
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="tool-palette" role="dialog" aria-label="도구 팔레트">
        <header className="tool-palette-head">
          <div className="tool-palette-title">
            <Wrench size={16} />
            <div>
              <h2>도구 팔레트</h2>
              <p>클릭으로 GUI·명령어·이벤트 코드를 만들고 에디터 커서에 넣습니다</p>
            </div>
          </div>
          <span className="tool-palette-key">Ctrl / Cmd + I</span>
          <button className="icon-btn" onClick={onClose} title="닫기 (Esc)">
            <X size={16} />
          </button>
        </header>

        <nav className="tool-tabs" aria-label="도구 종류">
          {TOOL_TABS.map((item) => (
            <button
              key={item.id}
              className={`tool-tab ${tab === item.id ? "active" : ""}`}
              onClick={() => setTab(item.id)}
              title={item.detail}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="tool-body">
          <section className="tool-form">
            {tab === "shop" ? (
              <>
                <div className="tool-row">
                  <label className="field">
                    <span>명령어</span>
                    <div className="tool-input-prefix">
                      <span>/</span>
                      <input
                        value={shop.command}
                        onChange={(event) => setShop({ ...shop, command: event.target.value })}
                        placeholder="상점"
                      />
                    </div>
                  </label>
                  <label className="field">
                    <span>GUI 제목</span>
                    <input
                      value={shop.title}
                      onChange={(event) => setShop({ ...shop, title: event.target.value })}
                      placeholder="&6서버 상점"
                    />
                  </label>
                </div>

                <div className="tool-row">
                  <label className="field">
                    <span>줄 수</span>
                    <select
                      value={shop.rows}
                      onChange={(event) => {
                        const rows = Number(event.target.value) as ShopRows;
                        setShop((previous) => ({
                          ...previous,
                          rows,
                          slots: previous.slots.filter((slot) => slot.slot < slotCount(rows))
                        }));
                      }}
                    >
                      {[1, 2, 3, 4, 5, 6].map((rows) => (
                        <option key={rows} value={rows}>
                          {rows}줄 ({rows * 9}칸)
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>화폐 변수 이름</span>
                    <input
                      value={shop.currency}
                      onChange={(event) => setShop({ ...shop, currency: event.target.value })}
                      placeholder="코인"
                    />
                  </label>
                </div>

                <div className="tool-grid-label">
                  슬롯 격자 — 칸을 눌러 아이템·가격·동작을 정하세요 ({shop.slots.length}/{total}칸 사용)
                </div>
                <div className="tool-slot-grid" style={{ gridTemplateColumns: "repeat(9, minmax(0, 1fr))" }}>
                  {Array.from({ length: total }, (_, index) => {
                    const slot = shop.slots.find((item) => item.slot === index);
                    return (
                      <button
                        key={index}
                        className={`tool-slot ${slot ? "filled" : ""} ${activeSlot === index ? "active" : ""} ${
                          slot && slot.action !== "none" ? "actionable" : ""
                        }`}
                        onClick={() => setActiveSlot(index)}
                        title={
                          slot
                            ? `${index}번 칸 · ${materialLabel(slot.material)} ${slot.name || ""}`.trim()
                            : `${index}번 칸 (비어 있음)`
                        }
                      >
                        <span className="tool-slot-no">{index}</span>
                        {slot ? (
                          <span className="tool-slot-name">{slot.name || materialLabel(slot.material)}</span>
                        ) : (
                          <Plus size={11} className="tool-slot-plus" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {activeSlot !== null && (
                  <div className="tool-slot-editor">
                    <div className="tool-slot-editor-head">
                      <strong>{activeSlot}번 칸</strong>
                      {active ? (
                        <button className="mini-btn danger" onClick={() => removeSlot(activeSlot)}>
                          <Trash2 size={11} /> 비우기
                        </button>
                      ) : (
                        <span className="tool-slot-editor-hint">아이템을 고르면 이 칸이 채워집니다.</span>
                      )}
                      <button className="icon-btn" onClick={() => setActiveSlot(null)} title="칸 편집 닫기">
                        <X size={13} />
                      </button>
                    </div>
                    <div className="tool-row">
                      <label className="field">
                        <span>아이템</span>
                        <select
                          value={active?.material ?? "diamond"}
                          onChange={(event) => updateSlot(activeSlot, { material: event.target.value })}
                        >
                          {SHOP_MATERIALS.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        <span>보일 이름</span>
                        <input
                          value={active?.name ?? ""}
                          onChange={(event) => updateSlot(activeSlot, { name: event.target.value })}
                          placeholder={materialLabel(active?.material ?? "diamond")}
                        />
                      </label>
                    </div>
                    <div className="tool-row">
                      <label className="field">
                        <span>눌렀을 때</span>
                        <select
                          value={active?.action ?? "buy"}
                          onChange={(event) => updateSlot(activeSlot, { action: event.target.value as ShopActionKind })}
                        >
                          {ACTION_LABELS.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        <span>개수</span>
                        <input
                          type="number"
                          min={1}
                          max={64}
                          value={active?.amount ?? 1}
                          onChange={(event) => updateSlot(activeSlot, { amount: Number(event.target.value) })}
                        />
                      </label>
                    </div>
                    {(active?.action ?? "buy") === "buy" && (
                      <label className="field">
                        <span>가격 ({shop.currency || "코인"})</span>
                        <input
                          type="number"
                          min={0}
                          value={active?.price ?? 100}
                          onChange={(event) => updateSlot(activeSlot, { price: Number(event.target.value) })}
                        />
                      </label>
                    )}
                    {(active?.action ?? "buy") === "message" && (
                      <label className="field">
                        <span>보낼 메시지</span>
                        <input
                          value={active?.text ?? ""}
                          onChange={(event) => updateSlot(activeSlot, { text: event.target.value })}
                          placeholder="&a안녕하세요"
                        />
                      </label>
                    )}
                    {active?.action === "command" && (
                      <label className="field">
                        <span>실행할 명령어 (/ 제외)</span>
                        <input
                          value={active?.text ?? ""}
                          onChange={(event) => updateSlot(activeSlot, { text: event.target.value })}
                          placeholder="spawn"
                        />
                      </label>
                    )}
                  </div>
                )}

                <p className="tool-note">
                  구매는 별도 경제 플러그인 없이 <code>{`{${shop.currency || "코인"}::%player's uuid%}`}</code> 변수를 화폐로
                  씁니다. 이미 다른 화폐가 있다면 미리보기 코드에서 변수 이름만 바꾸세요.
                </p>
              </>
            ) : null}

            {tab === "command" ? (
              <>
                <div className="tool-row">
                  <label className="field">
                    <span>명령어</span>
                    <div className="tool-input-prefix">
                      <span>/</span>
                      <input
                        value={commandSpec.name}
                        onChange={(event) => setCommandSpec({ ...commandSpec, name: event.target.value })}
                        placeholder="안녕"
                      />
                    </div>
                  </label>
                  <label className="field">
                    <span>권한 (비워 두면 누구나)</span>
                    <input
                      value={commandSpec.permission}
                      onChange={(event) => setCommandSpec({ ...commandSpec, permission: event.target.value })}
                      placeholder="my.admin"
                    />
                  </label>
                </div>
                <label className="field">
                  <span>설명</span>
                  <input
                    value={commandSpec.description}
                    onChange={(event) => setCommandSpec({ ...commandSpec, description: event.target.value })}
                    placeholder="인사를 건넵니다"
                  />
                </label>
                <label className="field">
                  <span>실행 메시지</span>
                  <input
                    value={commandSpec.message}
                    onChange={(event) => setCommandSpec({ ...commandSpec, message: event.target.value })}
                    placeholder="&a안녕하세요!"
                  />
                </label>
                <p className="tool-note">
                  `/{(normalizeCommandName(commandSpec.name) || "안녕")}` 을 치면 메시지가 나옵니다. 실행할 코드를 더 넣으려면
                  미리보기 코드의 trigger 아래에 줄을 추가하세요.
                </p>
              </>
            ) : null}

            {tab === "event" ? (
              <>
                <label className="field">
                  <span>이벤트</span>
                  <select
                    value={eventSpec.event}
                    onChange={(event) => setEventSpec({ ...eventSpec, event: event.target.value })}
                  >
                    {EVENT_CHOICES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="tool-row">
                  <label className="field">
                    <span>기본 동작</span>
                    <select
                      value={eventSpec.action}
                      onChange={(event) =>
                        setEventSpec({ ...eventSpec, action: event.target.value as EventSpec["action"] })
                      }
                    >
                      <option value="message">플레이어에게 메시지</option>
                      <option value="broadcast">전체 공지</option>
                      <option value="give">다이아몬드 1개 지급</option>
                    </select>
                  </label>
                  <label className="field">
                    <span>문구</span>
                    <input
                      value={eventSpec.text}
                      onChange={(event) => setEventSpec({ ...eventSpec, text: event.target.value })}
                      placeholder="&a환영합니다"
                    />
                  </label>
                </div>
                <p className="tool-note">첫 블록만 만들어 줍니다. 조건이나 반복은 만든 뒤 그 아래에 이어서 쓰세요.</p>
              </>
            ) : null}

            {tab === "decor" ? (
              <>
                <label className="field">
                  <span>종류</span>
                  <select
                    value={decorSpec.kind}
                    onChange={(event) => setDecorSpec({ ...decorSpec, kind: event.target.value as DecorKind })}
                  >
                    {DECOR_LABELS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>문구</span>
                  <input
                    value={decorSpec.text}
                    onChange={(event) => setDecorSpec({ ...decorSpec, text: event.target.value })}
                    placeholder="&e환영합니다!"
                  />
                </label>
                {decorSpec.kind === "bossbar" && (
                  <label className="field">
                    <span>보여 줄 시간(초)</span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={decorSpec.seconds}
                      onChange={(event) => setDecorSpec({ ...decorSpec, seconds: Number(event.target.value) })}
                    />
                  </label>
                )}
                <p className="tool-note">
                  색은 `&6`(금색), `&a`(초록), `&c`(빨강)처럼 문자열 안에 넣습니다. 보스바는 SkBee, 이름표는 SkriptTool
                  NameTag 확장이 필요합니다.
                </p>
              </>
            ) : null}
          </section>

          <section className="tool-preview">
            <div className="tool-preview-head">
              <span>
                <Package size={12} /> 실시간 미리보기
              </span>
              <span className="tool-preview-count">{code.split("\n").length - 1}줄</span>
            </div>
            <pre className="tool-preview-code">{code}</pre>
            <div className="tool-preview-foot">
              <button className="mini-btn" onClick={() => void copy()}>
                {copied ? <Check size={12} /> : <ClipboardCopy size={12} />} {copied ? "복사됨" : "코드 복사"}
              </button>
              <span className="tool-preview-spacer" />
              <button className="ghost-btn" onClick={onClose}>
                취소
              </button>
              <button className="primary-btn" onClick={apply}>
                에디터에 넣기
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
