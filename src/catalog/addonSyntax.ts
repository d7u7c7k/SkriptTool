/**
 * 애드온이 제공하는 대표 문법 패턴.
 * 프로젝트에 해당 애드온이 없는데 이 패턴이 코드에 나오면 노란줄(경고)로 안내합니다.
 */
export type AddonSyntaxRule = {
  /** 같은 애드온 안에서 유일한 규칙 ID */
  id: string;
  /** 확장 패널·진단에서 보여 줄 대표 문법 */
  sample: string;
  /** 줄 전체에서 찾을 패턴 (문자열·주석은 제거한 코드에 적용) */
  pattern: RegExp;
  /** 안내에 덧붙일 설명 */
  detail?: string;
  /** 이 문법이 무엇을 하는지, 어떻게 쓰는지 (진단 안내에 그대로 붙습니다) */
  documentation?: string;
};

export const addonSyntax: Record<string, AddonSyntaxRule[]> = {
  "skripttool-nametag": [
    {
      id: "nametag-set",
      sample: "set nametag of player to \"...\"",
      pattern: /\bset\s+name[ ]?tag\b/i,
      documentation:
        "머리 위 이름표 문구를 정합니다. `&` 색상 코드와 `%player's name%` 같은 표현식을 문자열 안에 쓸 수 있습니다. 되돌리기는 `reset nametag of player` 입니다."
    },
    {
      id: "nametag-show-hide",
      sample: "hide nametag of player",
      pattern: /\b(?:hide|show|reset)\s+name[ ]?tag\b/i,
      documentation:
        "이름표를 숨기거나 다시 보이게 하고, 직접 정한 문구를 지워 원래 이름으로 돌립니다."
    },
    {
      id: "nametag-expression",
      sample: "nametag of player",
      pattern: /\bname[ ]?tag (?:of|text of)\b/i,
      documentation: "지금 설정된 이름표 문구를 값으로 읽습니다. 아직 정하지 않았으면 플레이어 이름이 나옵니다."
    }
  ],
  skbee: [
    { id: "skbee-nbt", sample: "nbt of player", pattern: /\bnbt (?:of|from)\b/i, detail: "NBT 값은 SkBee의 표현식입니다.", documentation: "`nbt of 대상`은 그 대상에 붙은 원본 태그를 읽습니다. 아이템·엔티티의 세부 값을 다룰 때 쓰고, 보통은 Skript 기본 문법으로 충분합니다." },
    { id: "skbee-set-nbt", sample: "set nbt of player to ...", pattern: /\b(?:set|add|remove)\s+nbt\b/i, documentation: "NBT를 직접 쓰면 되돌리기 어렵습니다. 시험 서버에서 먼저 확인하고, 가능하면 기본 문법이나 SkBee의 전용 표현식을 쓰세요." },
    { id: "skbee-scoreboard", sample: "scoreboard objective ...", pattern: /\bscore ?board(?:s)?\b/i, documentation: "점수판 objective를 코드로 만들고 점수를 읽고 씁니다. 서버에서 `/scoreboard objectives list`로 이름을 확인할 수 있습니다." },
    { id: "skbee-tablist", sample: "tablist header", pattern: /\btab ?list\b/i, documentation: "플레이어의 탭 목록 머리말·꼬리말을 바꿉니다. 접속자 수나 서버 안내를 띄울 때 씁니다." },
    { id: "skbee-bossbar", sample: "bossbar \"...\"", pattern: /\bboss ?bars?\b/i, documentation: "화면 위쪽 보스바를 만들고 진행률(0~1)을 조절합니다. 이벤트 시간이나 보스 체력 표시에 씁니다." },
    { id: "skbee-bound", sample: "bound {_loc} to {_world}", pattern: /\bbound (?:of|to)\b/i },
    { id: "skbee-recipe", sample: "recipe for ...", pattern: /\brecipe (?:for|of)\b/i },
    { id: "skbee-item-component", sample: "item component of ...", pattern: /\bitem components?\b/i }
  ],
  "skript-reflect": [
    { id: "reflect-import", sample: "import org.bukkit.Bukkit", pattern: /^\s*import\s+[\w.]+/i, detail: "자바 클래스 import는 skript-reflect 전용 문법입니다.", documentation: "자바 클래스를 가져와 그 메서드를 부를 수 있게 합니다. 파일 맨 위(들여쓰기 0)에 씁니다." },
    { id: "reflect-new", sample: "new java class ...", pattern: /\bnew\s+[\w.]+\s*\(/i },
    { id: "reflect-keyword", sample: "reflect ...", pattern: /\breflect\b/i },
    { id: "reflect-java", sample: "java class ...", pattern: /\bjava (?:class|type|method|field)\b/i }
  ],
  "skript-gui": [
    { id: "gui-create", sample: "create a gui ...", pattern: /\bcreate (?:a )?gui\b/i, documentation: "코드로 가상 인벤토리(GUI)를 만듭니다. 행 수(1~6)와 제목을 정하고, 슬롯을 채운 뒤 플레이어에게 엽니다." },
    { id: "gui-slot", sample: "make gui slot 0 of {_gui} with stone:", pattern: /\bmake gui slot\b/i, documentation: "GUI의 한 칸에 아이템을 넣습니다. 슬롯 번호는 0부터 왼쪽 위에서 오른쪽으로 셉니다." },
    { id: "gui-open", sample: "open {_gui} to player", pattern: /\bopen (?:the )?gui\b/i },
    { id: "gui-add", sample: "add ... to gui", pattern: /\badd .{0,40}\bto gui\b/i }
  ],
  skquery: [
    { id: "skquery-virtual", sample: "open virtual chest ...", pattern: /\bopen virtual\b/i },
    { id: "skquery-unstealable", sample: "unstealable", pattern: /\bunstealable\b/i }
  ],
  "skript-yaml": [
    {
      id: "yaml-value",
      sample: "set yaml value \"path\" of \"cfg\" to ...",
      pattern: /\byaml (?:value|node|list)\b/i,
      documentation:
        "불러온 YAML 파일의 한 경로에 값을 읽고 씁니다. 경로는 `path.to.key`처럼 점으로 깊이를 구분하고, 뒤의 `\"cfg\"` 는 `load yaml ... as \"cfg\"` 로 정한 이름(id)입니다. 경로가 아니라 이름을 적는다는 점에 주의하세요."
    },
    {
      id: "yaml-load",
      sample: "load yaml \"config.yml\" as \"cfg\"",
      pattern: /\b(?:load|save) yaml\b/i,
      documentation:
        "YAML 파일을 이름으로 불러옵니다. 이후 `yaml value \"경로\" of \"이름\"` 으로 값을 다룹니다. 경로는 서버 폴더 기준입니다."
    }
  ],
  "skript-db": [
    { id: "db-query", sample: "execute query \"SELECT ...\"", pattern: /\bexecute (?:a )?(?:query|statement|update)\b/i },
    { id: "db-connection", sample: "connection to ...", pattern: /\bconnection (?:to|named)\b/i }
  ],
  "skript-placeholders": [
    { id: "papi-placeholder", sample: "placeholder \"player_name\" from player", pattern: /\bplaceholders?\b/i, documentation: "PlaceholderAPI의 자리표시자를 Skript 값으로 가져옵니다. PlaceholderAPI 플러그인이 함께 설치되어 있어야 합니다." }
  ],
  "skript-packet": [
    { id: "packet", sample: "send packet ...", pattern: /\bpackets?\b/i },
    { id: "packet-protocollib", sample: "ProtocolLib", pattern: /\bprotocol ?lib\b/i }
  ],
  "skript-advancements": [
    { id: "advancement", sample: "advancement \"story/root\" of player", pattern: /\badvancements?\b/i, documentation: "발전 과제를 코드로 확인하고 지급합니다. 이름은 `story/root` 처럼 네임스페이스를 포함합니다." }
  ],
  skrayfall: [
    { id: "rayfall-title", sample: "send title \"...\" with subtitle \"...\"", pattern: /\b(?:send|display) titles?\b/i, documentation: "화면 가운데 제목과 부제목을 띄웁니다. SkRayFall은 오래된 확장이라 최신 MC에서는 다른 확장을 먼저 고려하세요." },
    { id: "rayfall-subtitle", sample: "subtitle \"...\"", pattern: /\bsubtitles?\b/i }
  ],
  skellett: [
    { id: "skellett-hologram", sample: "create a hologram ...", pattern: /\bholograms?\b/i },
    { id: "skellett-custom-entity", sample: "custom entity ...", pattern: /\bcustom (?:entity|mob|npc)\b/i }
  ],
  tuske: [
    { id: "tuske-inventory", sample: "create a custom inventory ...", pattern: /\bcustom inventory\b/i },
    { id: "tuske-keyword", sample: "tuske ...", pattern: /\btuske\b/i }
  ]
};

/** 애드온 ID → 이 애드온이 걸리는 문법 목록 (없으면 빈 배열) */
export function syntaxForAddon(addonId: string): AddonSyntaxRule[] {
  return addonSyntax[addonId] ?? [];
}
