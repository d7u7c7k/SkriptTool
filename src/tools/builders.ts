/**
 * 시각 도구(도구 팔레트)가 만들어 내는 Skript 코드.
 *
 * React/Monaco를 모르는 순수 함수라 `npm run verify:completion`에서 그대로 검사합니다.
 * 초보자는 GUI 상점 하나를 만드는 데도 "새 인벤토리 → 슬롯 채우기 → 열기 → 클릭 처리"를
 * 손으로 써야 했습니다. 여기서는 그 네 단계를 폼에서 고른 값으로 한 번에 만듭니다.
 */

export type ShopRows = 1 | 2 | 3 | 4 | 5 | 6;

export type ShopActionKind = "buy" | "message" | "command" | "none";

export type ShopSlot = {
  /** 0부터 시작하는 슬롯 번호 (9×줄) */
  slot: number;
  /** Skript 아이템 이름 (예: diamond) */
  material: string;
  /** 화면에 보일 이름 */
  name: string;
  /** 구매 가격 (buy 일 때) */
  price: number;
  /** 지급/회수할 개수 */
  amount: number;
  action: ShopActionKind;
  /** message: 보낼 문구, command: 실행할 명령 */
  text: string;
};

export type ShopSpec = {
  /** 명령어 이름 (/ 없이도 허용) */
  command: string;
  /** GUI 제목 */
  title: string;
  rows: ShopRows;
  currency: string;
  slots: ShopSlot[];
};

export const EMPTY_SLOT_MATERIAL = "barrier";

export const SHOP_MATERIALS: Array<{ value: string; label: string }> = [
  { value: "diamond", label: "다이아몬드" },
  { value: "emerald", label: "에메랄드" },
  { value: "gold_ingot", label: "금괴" },
  { value: "iron_ingot", label: "철괴" },
  { value: "netherite_ingot", label: "네더라이트 주괴" },
  { value: "coal", label: "석탄" },
  { value: "bread", label: "빵" },
  { value: "cooked_beef", label: "스테이크" },
  { value: "golden_apple", label: "황금 사과" },
  { value: "enchanted_golden_apple", label: "인챈트된 황금 사과" },
  { value: "potion", label: "물약" },
  { value: "ender_pearl", label: "엔더 진주" },
  { value: "blaze_rod", label: "블레이즈 막대" },
  { value: "arrow", label: "화살" },
  { value: "oak_log", label: "참나무 원목" },
  { value: "stone", label: "돌" },
  { value: "torch", label: "횃불" },
  { value: "barrier", label: "빈 칸(장벽)" }
];

export function defaultShopSpec(): ShopSpec {
  return {
    command: "상점",
    title: "&6서버 상점",
    rows: 3,
    currency: "코인",
    slots: []
  };
}

/** 슬롯 수 (줄 × 9) */
export function slotCount(rows: ShopRows): number {
  return rows * 9;
}

/** 따옴표가 코드를 깨지 않게 정리합니다. */
export function cleanText(value: string): string {
  return value.replace(/\r?\n/g, " ").replace(/"/g, "'").trim();
}

/** 명령어 이름을 `/이름` 표기로 맞춥니다. */
export function normalizeCommandName(value: string): string {
  const trimmed = cleanText(value).replace(/^\//, "");
  return trimmed || "상점";
}

/** 빈 슬롯을 "무엇으로 채웠는지"만 남기고, 장식용 아이템까지 함께 보여 줍니다. */
function slotLines(slot: ShopSlot, rows: ShopRows): string[] {
  const index = Math.max(0, Math.min(slotCount(rows) - 1, Math.trunc(slot.slot)));
  const material = cleanText(slot.material) || EMPTY_SLOT_MATERIAL;
  const amount = Math.max(1, Math.min(64, Math.trunc(slot.amount) || 1));
  const lines: string[] = [];
  const shownName = cleanText(slot.name);
  const priceNote = slot.action === "buy" && slot.price > 0 ? `&7가격: ${Math.max(0, Math.trunc(slot.price))}` : "";
  lines.push(`    set {_item} to ${amount} ${material}${shownName ? ` named "&f${shownName}"` : ""}`);
  if (priceNote) {
    lines.push(`    set lore of {_item} to "${priceNote}"`);
  }
  lines.push(`    set slot ${index} of {_shop} to {_item}`);
  return lines;
}

/** 한글 단어의 마지막 글자에 받침이 있는지 (조사 이/가 선택용) */
export function hasBatchim(word: string): boolean {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0);
  if (!Number.isFinite(code) || code < 0xac00 || code > 0xd7a3) {
    return false;
  }
  return (code - 0xac00) % 28 !== 0;
}

/** "코인이" / "머니가" 처럼 받침에 맞는 주격 조사를 붙입니다. */
export function withSubjectParticle(word: string): string {
  const clean = word.trim() || "코인";
  return `${clean}${hasBatchim(clean) ? "이" : "가"}`;
}

/**
 * GUI 상점 스크립트를 만듭니다.
 *
 * - `command /상점:` 이 새 인벤토리를 만들어 열고
 * - `on inventory click:` 에서 제목으로 그 GUI를 구분해 취소 + 슬롯별 동작을 실행합니다.
 * - 구매는 별도 경제 플러그인 없이 `{코인::%player's uuid%}` 변수를 화폐로 씁니다.
 */
export function buildShopScript(spec: ShopSpec): string {
  const rows = (Math.max(1, Math.min(6, Math.trunc(spec.rows) || 3)) as ShopRows);
  const command = normalizeCommandName(spec.command);
  const title = cleanText(spec.title) || "&6상점";
  const currency = cleanText(spec.currency) || "코인";
  const currencyVar = `{${currency}::%player's uuid%}`;
  const slots = [...spec.slots]
    .filter((slot) => slot.slot >= 0 && slot.slot < slotCount(rows))
    .sort((left, right) => left.slot - right.slot);

  const lines: string[] = [
    `# SkriptTool 시각 상점 빌더로 만들었습니다. 필요하면 직접 고치세요.`,
    `command /${command}:`,
    `  description: ${title} GUI를 엽니다`,
    `  trigger:`,
    `    set {_shop} to a new chest inventory with ${rows} rows named "${title}"`
  ];

  for (const slot of slots) {
    lines.push(...slotLines(slot, rows));
  }

  lines.push(`    open {_shop} to player`);
  lines.push("");
  lines.push(`on inventory click:`);
  lines.push(`  if name of event-inventory is "${title}":`);
  lines.push(`    cancel event`);

  const actionable = slots.filter((slot) => slot.action !== "none");
  for (const slot of actionable) {
    lines.push(`    if index of event-slot is ${slot.slot}:`);
    const shownName = cleanText(slot.name) || cleanText(slot.material);
    if (slot.action === "message") {
      lines.push(`      send "${cleanText(slot.text) || "&a안녕하세요"}" to player`);
    } else if (slot.action === "command") {
      const target = cleanText(slot.text).replace(/^\//, "") || "spawn";
      lines.push(`      make player execute command "/${target}"`);
    } else if (slot.action === "buy") {
      const price = Math.max(0, Math.trunc(slot.price));
      const amount = Math.max(1, Math.min(64, Math.trunc(slot.amount) || 1));
      lines.push(`      if ${currencyVar} is greater than or equal to ${price}:`);
      lines.push(`        remove ${price} from ${currencyVar}`);
      lines.push(`        give ${amount} ${cleanText(slot.material) || "stone"} to player`);
      lines.push(`        send "&a구매 완료: ${shownName} x${amount}" to player`);
      lines.push(`      else:`);
      lines.push(`        send "&c${withSubjectParticle(currency)} 부족합니다. (필요: ${price})" to player`);
    }
    lines.push(`      stop`);
  }

  return `${lines.join("\n")}\n`;
}

export type CommandSpec = {
  name: string;
  description: string;
  permission: string;
  message: string;
};

export function defaultCommandSpec(): CommandSpec {
  return { name: "안녕", description: "인사를 건넵니다", permission: "", message: "&a안녕하세요!" };
}

export function buildCommandScript(spec: CommandSpec): string {
  const name = normalizeCommandName(spec.name);
  const lines = [`command /${name}:`];
  const description = cleanText(spec.description);
  const permission = cleanText(spec.permission);
  if (description) {
    lines.push(`  description: ${description}`);
  }
  if (permission) {
    lines.push(`  permission: ${permission}`);
    lines.push(`  permission message: &c이 명령어를 쓸 권한이 없습니다`);
  }
  lines.push(`  trigger:`);
  lines.push(`    send "${cleanText(spec.message) || "&a안녕하세요!"}" to player`);
  return `${lines.join("\n")}\n`;
}

export type EventSpec = {
  event: string;
  action: "message" | "broadcast" | "give";
  text: string;
};

export function defaultEventSpec(): EventSpec {
  return { event: "on join:", action: "message", text: "&a서버에 오신 것을 환영합니다" };
}

export const EVENT_CHOICES = [
  { value: "on join:", label: "접속 (on join:)" },
  { value: "on quit:", label: "퇴장 (on quit:)" },
  { value: "on death:", label: "사망 (on death:)" },
  { value: "on chat:", label: "채팅 (on chat:)" },
  { value: "on break of stone:", label: "돌 캐기 (on break of stone:)" },
  { value: "on inventory click:", label: "인벤토리 클릭 (on inventory click:)" }
];

export function buildEventScript(spec: EventSpec): string {
  const event = cleanText(spec.event).endsWith(":") ? cleanText(spec.event) : `${cleanText(spec.event)}:`;
  const text = cleanText(spec.text);
  const body =
    spec.action === "broadcast"
      ? `  broadcast "${text}"`
      : spec.action === "give"
        ? `  give 1 diamond to player`
        : `  send "${text}" to player`;
  return `${event}\n${body}\n`;
}

export type DecorKind = "title" | "actionbar" | "bossbar" | "sound" | "nametag";

export type DecorSpec = {
  kind: DecorKind;
  text: string;
  seconds: number;
};

export function defaultDecorSpec(): DecorSpec {
  return { kind: "title", text: "&e환영합니다!", seconds: 3 };
}

export function buildDecorScript(spec: DecorSpec): string {
  const text = cleanText(spec.text) || "&e안내";
  const seconds = Math.max(1, Math.min(30, Math.trunc(spec.seconds) || 3));
  if (spec.kind === "title") {
    return `send title "${text}" with subtitle "&7잠시만 기다려 주세요" to player\n`;
  }
  if (spec.kind === "actionbar") {
    return `send action bar "${text}" to player\n`;
  }
  if (spec.kind === "bossbar") {
    return [
      `# 주의: 보스바 문법은 SkBee 확장이 있어야 동작합니다.`,
      `show bossbar "${text}" to player`,
      `wait ${seconds} seconds`,
      `hide bossbar "${text}" from player`
    ].join("\n") + "\n";
  }
  if (spec.kind === "nametag") {
    // 자체 지원 플러그인(SkriptTool NameTag)이 있어야 도는 문법입니다.
    return [
      `# 주의: 머리 위 이름표 문법은 SkriptTool NameTag 확장(자체 지원)이 있어야 동작합니다.`,
      `set nametag of player to "${text}"`,
      `wait ${seconds} seconds`,
      `reset nametag of player`
    ].join("\n") + "\n";
  }
  return `play sound "entity.player.levelup" with volume 1 at player\n`;
}

/** 도구 팔레트 탭 */
export type ToolTab = "shop" | "command" | "event" | "decor";

export const TOOL_TABS: Array<{ id: ToolTab; label: string; detail: string }> = [
  { id: "shop", label: "상점 · GUI 빌더", detail: "슬롯을 눌러 아이템·가격·동작을 배치하고 코드를 한 번에 만듭니다." },
  { id: "command", label: "명령어 빌더", detail: "이름·설명·권한·메시지만 골라 command 블록을 만듭니다." },
  { id: "event", label: "이벤트 스타터", detail: "이벤트와 기본 동작을 골라 첫 블록을 만듭니다." },
  { id: "decor", label: "꾸미기", detail: "타이틀·액션바·보스바·사운드·머리 위 이름표 코드를 만듭니다." }
];
