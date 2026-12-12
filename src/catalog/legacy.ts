import { atLeast } from "./versions";

/**
 * 선택한 Skript 버전에서 더 이상 권장되지 않거나 제거된 "예전 문법".
 * `since` 이상 버전을 프로젝트에서 쓰면 노란줄(경고)로 안내합니다.
 *
 * Minecraft 쪽에서 이름이 바뀐 표기는 `minecraftSince` 로 따로 표시합니다.
 * (예: 데이터 값 번호 `35:14` 는 MC 1.13부터 쓸 수 없습니다. Skript 버전과 무관합니다.)
 */
export type LegacyRule = {
  id: string;
  pattern: RegExp;
  /** 이 Skript 버전부터 비권장/폐기 */
  since: string;
  /** 이 Minecraft 버전부터 옛 표기가 된 경우 (Skript 버전과 별개) */
  minecraftSince?: string;
  /** 문법이 문자열 안에 들어가는 경우 (예: 소리 이름) — 따옴표 안 글자까지 보고 검사합니다. */
  inString?: boolean;
  /** 이 버전부터 제거되어 동작하지 않음 (알 수 없으면 생략) */
  removedIn?: string;
  /** 한 줄 요약 */
  message: string;
  /** 지금은 이렇게 쓰세요 */
  alternative: string;
  example?: string;
};

export const legacyRules: LegacyRule[] = [
  {
    id: "rightclick",
    pattern: /\bon\s+rightclick\b/i,
    since: "2.6.0",
    message: "`on rightclick`은 예전 표기입니다.",
    alternative: "이벤트 이름을 띄어 쓴 `on right click`을 사용하세요.",
    example: "on right click:"
  },
  {
    id: "leftclick",
    pattern: /\bon\s+leftclick\b/i,
    since: "2.6.0",
    message: "`on leftclick`은 예전 표기입니다.",
    alternative: "이벤트 이름을 띄어 쓴 `on left click`을 사용하세요.",
    example: "on left click:"
  },
  {
    id: "format-slot",
    pattern: /\bformat slot\b/i,
    since: "2.6.0",
    message: "`format slot`은 구형 SkQuery GUI 문법입니다.",
    alternative: "Skript 기본 GUI(`open chest inventory`)나 skript-gui의 `make gui slot`을 쓰세요.",
    example: 'open chest inventory with 3 rows named "&8상점" to player'
  },
  {
    id: "set-action-bar",
    pattern: /\bset action ?bar (?:of|to)\b/i,
    since: "2.4.0",
    message: "`set action bar of ...`는 구형 표기입니다.",
    alternative: "`send action bar \"...\" to player`로 바꾸세요.",
    example: 'send action bar "&e체력 3" to player'
  },
  {
    id: "loop-entity",
    pattern: /\bloop-(?:entity|entities)\b/i,
    since: "2.7.0",
    message: "`loop-entity`는 구형 반복 변수 표기입니다.",
    alternative: "플레이어라면 `loop-player`, 그 밖의 대상은 `loop-value`를 쓰세요.",
    example: "loop all players:\n  send loop-player's name to player"
  },
  {
    id: "unstealable",
    pattern: /\bunstealable\b/i,
    since: "2.6.0",
    message: "`unstealable`은 구형 SkQuery GUI 문법입니다.",
    alternative: "GUI 슬롯은 클릭 이벤트에서 `cancel event`로 막는 방식이 지금의 표준입니다.",
    example: "on inventory click:\n  cancel event"
  },
  {
    id: "damage-cause",
    pattern: /\bdamage cause (?:is|=)\b/i,
    since: "2.8.0",
    message: "`damage cause`는 최신 Skript에서 `damage cause of event` 형태를 권장합니다.",
    alternative: "`if damage cause of event is ...`처럼 대상을 붙여 쓰세요.",
    example: "if damage cause of event is fall:"
  },
  {
    id: "mc-old-sound",
    pattern: /\b(?:random|mob|step|tile)\.(?:levelup|orb|click|pop|explode|bow|break|fizz|door_open)\b/i,
    inString: true,
    minecraftSince: "1.9",
    since: "0.0.0",
    message: "`random.levelup` 같은 옛 소리 이름은 MC 1.9에서 이름이 바뀌었습니다.",
    alternative: "지금은 `entity.player.levelup`, `entity.experience_orb.pickup` 처럼 개체 기준 이름을 씁니다.",
    example: 'play sound "entity.player.levelup" with volume 1 at player'
  },
  {
    id: "mc-data-value",
    pattern: /\b(?:give|take|drop|set|add)\b[^:"]*\b\d{1,3}:\d{1,2}\b/i,
    minecraftSince: "1.13",
    since: "0.0.0",
    message: "아이템 데이터 값 번호(`35:14` 같은 표기)는 MC 1.13에서 없어졌습니다.",
    alternative: "이제는 이름 하나가 한 아이템입니다. `35:14` 대신 `red wool`, `1:1` 대신 `granite` 처럼 쓰세요.",
    example: "give 1 red wool to player"
  },
  {
    id: "mc-gamemode-number",
    pattern: /\bgamemode (?:of [^ ]+ )?(?:is|=) [0-3]\b/i,
    minecraftSince: "1.13",
    since: "0.0.0",
    message: "게임모드를 숫자(0~3)로 비교하는 표기는 MC 1.13에서 없어졌습니다.",
    alternative: "`survival` / `creative` / `adventure` / `spectator` 이름으로 비교하세요.",
    example: 'if gamemode of player is creative:'
  },
  {
    id: "mc-grass-item",
    pattern: /\b(?:give|take)\s+\d+\s+grass\s+to\b/i,
    minecraftSince: "1.13",
    since: "0.0.0",
    message: "`grass` 라는 아이템 이름은 MC 1.13에서 `grass block` 으로 바뀌었습니다.",
    alternative: "블록은 `grass block`, 풀은 `short grass` 로 적으세요.",
    example: "give 1 grass block to player"
  }
];

/**
 * 지금 프로젝트 버전에서 "옛 표기"가 되는 규칙만 골라 돌려줍니다.
 * Minecraft 쪽 규칙은 `minecraftVersion` 을 넘겼을 때만 판정합니다.
 */
export function activeLegacyRules(skriptVersion: string, minecraftVersion?: string | null): LegacyRule[] {
  return legacyRules.filter((rule) => {
    if (!atLeast(skriptVersion, rule.since)) {
      return false;
    }
    if (rule.minecraftSince) {
      if (!minecraftVersion) {
        return false;
      }
      const minecraft = minecraftVersion.replace(/\.x$/i, ".0");
      return atLeast(minecraft, rule.minecraftSince);
    }
    return true;
  });
}

/** 이 버전에서 이미 제거된 문법인지 (메시지를 더 강하게) */
export function isRemoved(rule: LegacyRule, skriptVersion: string): boolean {
  return Boolean(rule.removedIn) && atLeast(skriptVersion, rule.removedIn as string);
}
