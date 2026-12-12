import type { SnippetDefinition } from "./snippetTypes";

/**
 * 애드온 스니펫.
 *
 * `addon` 에 적은 확장이 프로젝트에 추가되어 있을 때만 자동완성에 나옵니다.
 * 표기나 지원 범위가 Minecraft/Skript 버전에 묶여 있으면 `minecraft`/`skript` 로 제한합니다.
 * 문서(detail·documentation)는 "이 확장이 없으면 이 문법이 동작하지 않는다"는 점까지 알려 주도록 씁니다.
 */
export const addonSnippets: Record<string, SnippetDefinition[]> = {
  "skripttool-nametag": [
    {
      id: "nametag-set",
      addon: "skripttool-nametag",
      group: "effect",
      where: "body",
      summary: "머리 위 이름표 문구",
      order: 360,
      documentation:
        "플레이어 머리 위에 보이는 이름표 전체 문구를 정합니다. `&6` 같은 색상 코드와 `%player's name%` 같은 표현식을 문자열 안에 쓸 수 있습니다.\n\n이 문법은 SkriptTool NameTag 플러그인(자체 지원)이 서버에 설치되어 있을 때만 동작합니다. 이름표를 되돌리려면 `reset nametag of player`를 쓰세요.",
      variants: [
        {
          label: "set nametag of player to ...",
          insert: "set nametag of ${1:player} to \"${2:&6[칭호] &f%player's name%}\""
        }
      ]
    },
    {
      id: "nametag-prefix",
      addon: "skripttool-nametag",
      group: "effect",
      where: "body",
      summary: "이름표 접두사",
      order: 361,
      documentation:
        "이름표의 이름 앞에 붙는 칭호·직책을 정합니다. 접두사만 바꾸면 플레이어 이름은 그대로 두고 앞쪽만 꾸밀 수 있습니다.\n\n`set nametag of player to ...`로 전체 문구를 정한 뒤에는 그 문구 앞에 붙습니다.",
      variants: [
        {
          label: "set nametag prefix of player to ...",
          insert: "set nametag prefix of ${1:player} to \"${2:&6[왕] }\""
        }
      ]
    },
    {
      id: "nametag-suffix",
      addon: "skripttool-nametag",
      group: "effect",
      where: "body",
      summary: "이름표 접미사",
      order: 362,
      documentation:
        "이름표의 이름 뒤에 붙는 문구를 정합니다. 길드명·직업·레벨처럼 이름 뒤에 붙는 표시에 씁니다.\n\n접두사와 접미사는 따로 저장되므로 하나만 지우고 싶을 때는 그 자리에 빈 문자열 `\"\"`을 넣으세요.",
      variants: [
        {
          label: "set nametag suffix of player to ...",
          insert: "set nametag suffix of ${1:player} to \"${2: &7신입}\""
        }
      ]
    },
    {
      id: "nametag-reset",
      addon: "skripttool-nametag",
      group: "effect",
      where: "body",
      summary: "이름표 초기화",
      order: 363,
      documentation:
        "직접 정한 이름표 문구·접두사·접미사를 모두 지우고 원래 플레이어 이름으로 돌립니다. 이벤트가 끝나거나 권한이 바뀌었을 때 되돌리는 용도로 씁니다.\n\n숨겨 둔 이름표도 함께 다시 보이게 됩니다.",
      variants: [{ label: "reset nametag of player", insert: "reset nametag of ${1:player}" }]
    },
    {
      id: "nametag-hide",
      addon: "skripttool-nametag",
      group: "effect",
      where: "body",
      summary: "이름표 숨기기",
      order: 364,
      documentation:
        "플레이어 머리 위 이름표를 숨깁니다. 숨기는 동안에는 다른 플레이어에게 그 플레이어의 이름이 보이지 않습니다.\n\n`show nametag of player`로 다시 보이게 할 수 있고, 숨긴 상태에서도 문구는 저장되어 있습니다.",
      variants: [{ label: "hide nametag of player", insert: "hide nametag of ${1:player}" }]
    },
    {
      id: "nametag-show",
      addon: "skripttool-nametag",
      group: "effect",
      where: "body",
      summary: "이름표 보이기",
      order: 365,
      documentation:
        "`hide nametag of player`로 숨긴 이름표를 다시 보이게 합니다. 저장해 둔 문구·접두사·접미사가 그대로 돌아옵니다.\n\n숨기기 전에 정한 문구가 없으면 원래 플레이어 이름이 보입니다.",
      variants: [{ label: "show nametag of player", insert: "show nametag of ${1:player}" }]
    },
    {
      id: "nametag-expression",
      addon: "skripttool-nametag",
      group: "effect",
      where: "body",
      summary: "현재 이름표 문구",
      order: 366,
      documentation:
        "지금 설정된 이름표 문구(접두사 + 문구 + 접미사)를 값으로 읽습니다. 조건으로 비교하거나 다른 곳에 출력할 때 씁니다.\n\n아직 문구를 정하지 않았으면 플레이어 이름이 나옵니다.",
      variants: [{ label: "nametag of player", insert: "nametag of ${1:player}" }]
    }
  ],

  skbee: [
    {
      id: "skbee-nbt",
      addon: "skbee",
      group: "effect",
      where: "body",
      summary: "NBT 조회",
      documentation:
        "SkBee 의 NBT 표현식입니다. 아이템·엔티티에 붙은 원본 태그를 읽습니다.\n\nSkript 기본 문법에는 없는 기능이라 SkBee 가 없으면 동작하지 않습니다.",
      variants: [{ label: "nbt of ...", insert: "nbt of ${1:player}" }]
    },
    {
      id: "skbee-set-nbt",
      addon: "skbee",
      group: "effect",
      where: "body",
      summary: "NBT 설정",
      documentation:
        "NBT 값을 바꿉니다. `{_nbt}` 처럼 미리 만들어 둔 NBT 를 넣습니다.\n\n아이템 태그를 직접 만질 때는 되돌리기 어려우니 서버 백업 후 시험하세요.",
      variants: [
        {
          label: "set nbt of ... to ...",
          insert: "set nbt of ${1:player} to ${2:{_nbt\\}}"
        }
      ]
    },
    {
      id: "skbee-scoreboard",
      addon: "skbee",
      group: "effect",
      where: "body",
      summary: "스코어보드 objective",
      documentation:
        "SkBee 의 스코어보드 objective 표현식입니다. 점수판을 코드로 만들고 값을 다룰 때 씁니다.\n\n칩셋 이름은 서버에서 `/scoreboard objectives list` 로 확인할 수 있습니다.",
      variants: [
        {
          label: "scoreboard objective",
          insert: "set {_board} to scoreboard objective \"${1:coins}\""
        }
      ]
    },
    {
      id: "skbee-tablist-header",
      addon: "skbee",
      group: "effect",
      where: "body",
      summary: "탭리스트 머리말",
      documentation:
        "플레이어의 탭 목록 위쪽 문구를 바꿉니다. `&6` 같은 색상 코드와 `%player's name%` 을 쓸 수 있습니다.",
      variants: [
        {
          label: "tablist header",
          insert: "set tablist header of ${1:player} to \"${2:&6서버}\""
        }
      ]
    },
    {
      id: "skbee-tablist-footer",
      addon: "skbee",
      group: "effect",
      where: "body",
      summary: "탭리스트 꼬리말",
      documentation: "탭 목록 아래쪽 문구를 바꿉니다. 접속자 수 안내에 자주 씁니다.",
      variants: [
        {
          label: "tablist footer",
          insert: "set tablist footer of ${1:player} to \"${2:&7접속자 %number of all players%명}\""
        }
      ]
    },
    {
      id: "skbee-bossbar",
      addon: "skbee",
      group: "effect",
      where: "body",
      summary: "보스바",
      documentation:
        "화면 위쪽 보스바를 만듭니다. `progress 1` 은 가득 찬 상태이고, 0~1 사이 값으로 줄어듭니다.\n\n이벤트 시간이나 체력 표시에 자주 씁니다.",
      variants: [
        {
          label: "bossbar",
          insert: "set {_bar} to bossbar \"${1:&c보스}\" with progress 1"
        }
      ]
    }
  ],

  "skript-gui": [
    {
      id: "gui-create",
      addon: "skript-gui",
      group: "structure",
      where: "body",
      summary: "GUI 만들기",
      documentation:
        "코드로 GUI(가상 인벤토리)를 만듭니다. `rows` 는 1~6 이고, 이름은 GUI 제목입니다.\n\n만든 GUI 를 변수에 담아 두고 슬롯을 채운 뒤 `open` 으로 엽니다.",
      variants: [
        {
          label: "create a gui",
          insert: "create a gui with ${1:3} rows named \"${2:&8GUI}\":\n  ${0:# 슬롯 구성}"
        }
      ]
    },
    {
      id: "gui-slot",
      addon: "skript-gui",
      group: "effect",
      where: "body",
      summary: "GUI 슬롯 채우기",
      documentation:
        "GUI 의 한 칸에 아이템을 넣습니다. 슬롯 번호는 0부터 시작하고 왼쪽 위에서 오른쪽으로 셉니다.\n\n클릭 시 동작은 `on inventory click:` 에서 슬롯 번호로 나눠 처리합니다.",
      variants: [
        {
          label: "make gui slot",
          insert: "make gui slot ${1:0} of {_gui\\} with ${2:stone}"
        }
      ]
    },
    {
      id: "gui-open",
      addon: "skript-gui",
      group: "effect",
      where: "body",
      summary: "GUI 열기",
      documentation: "만들어 둔 GUI 를 플레이어에게 보여 줍니다. 열기 전에 슬롯을 모두 채워 두면 빈 칸이 생기지 않습니다.\n\n닫기는 `close {_gui}` 로 하고, 클릭 처리는 `on inventory click:` 에서 합니다.",
      variants: [{ label: "open gui", insert: "open {_gui\\} to ${1:player}" }]
    },
    {
      id: "gui-click-handler",
      addon: "skript-gui",
      group: "pattern",
      where: "root",
      summary: "GUI 클릭 처리",
      documentation:
        "GUI 이름으로 클릭 이벤트를 골라 처리합니다. `cancel event` 로 아이템이 옮겨지는 기본 동작을 막는 것이 안전합니다.",
      variants: [
        {
          label: "on inventory click (GUI)",
          insert:
            'on inventory click:\n  if name of event-inventory is "${1:&8GUI}":\n    cancel event\n    ${0:# 슬롯별 처리}'
        }
      ]
    }
  ],

  "skript-reflect": [
    {
      id: "reflect-import",
      addon: "skript-reflect",
      group: "structure",
      where: "root",
      summary: "자바 클래스 import",
      documentation:
        "자바 클래스를 가져옵니다. 파일 맨 위(들여쓰기 0)에 씁니다.\n\nskript-reflect 는 다른 확장이 없는 기능을 자바로 직접 부를 때 쓰는 최후 수단입니다. 가능하면 기본 문법이나 전용 확장을 먼저 찾으세요.",
      variants: [{ label: "import java class", insert: "import ${1:org.bukkit.Bukkit}" }]
    },
    {
      id: "reflect-new",
      addon: "skript-reflect",
      group: "effect",
      where: "body",
      summary: "자바 객체 생성",
      documentation:
        "자바 클래스의 새 인스턴스를 만듭니다. 클래스 이름은 패키지까지 정확히 적어야 합니다.",
      variants: [
        {
          label: "new java object",
          insert: "set {_x} to new ${1:java.util.ArrayList}()"
        }
      ]
    },
    {
      id: "reflect-call",
      addon: "skript-reflect",
      group: "effect",
      where: "body",
      summary: "자바 메서드 호출",
      documentation:
        "객체의 메서드를 부릅니다. 반환값이 있으면 변수에 담아 씁니다.\n\n서버 버전이 바뀌면 클래스·메서드 이름이 달라질 수 있으니 업데이트 후 꼭 다시 시험하세요.",
      variants: [
        {
          label: "call java method",
          insert: "set {_r} to ${1:{_object\\}}.$2(${3})"
        }
      ]
    }
  ],

  "skript-yaml": [
    {
      id: "yaml-load",
      addon: "skript-yaml",
      group: "effect",
      where: "body",
      summary: "YAML 파일 열기",
      documentation:
        "YAML 파일을 이름으로 불러옵니다. 이후 `yaml value \"경로\" of \"이름\"` 처럼 `as` 로 정한 이름(id)으로 값을 읽고 씁니다.\n\n경로는 서버 폴더 기준입니다. 파일이 없으면 먼저 만들어 두세요.",
      variants: [
        {
          label: "load yaml",
          insert: "load yaml \"${1:plugins/MyServer/config.yml}\" as \"${2:cfg}\""
        }
      ]
    },
    {
      id: "yaml-set",
      addon: "skript-yaml",
      group: "effect",
      where: "body",
      summary: "YAML 값 저장",
      documentation:
        "불러온 YAML 파일의 한 경로에 값을 씁니다. `path.to.key` 처럼 점으로 깊이를 구분하고, 마지막 `\"cfg\"` 자리에는 `load yaml ... as \"cfg\"` 로 정한 이름(id)을 넣습니다.\n\n저장 후에는 `save yaml \"cfg\"` 로 디스크에 반영해야 서버 재시작 뒤에도 남습니다.",
      variants: [
        {
          label: "set yaml value",
          insert: "set yaml value \"${1:path}\" of \"${2:cfg}\" to ${3:1}"
        }
      ]
    },
    {
      id: "yaml-get",
      addon: "skript-yaml",
      group: "effect",
      where: "body",
      summary: "YAML 값 읽기",
      documentation:
        "YAML 파일의 값을 읽어 변수에 담습니다. 없는 경로면 값이 비어 있습니다. 경로와 이름(id)은 `load yaml` 에서 정한 것과 같아야 합니다.",
      variants: [
        {
          label: "get yaml value",
          insert: "set {_v} to yaml value \"${1:path}\" of \"${2:cfg}\""
        }
      ]
    }
  ],

  "skript-db": [
    {
      id: "db-query",
      addon: "skript-db",
      group: "effect",
      where: "body",
      summary: "DB 쿼리",
      documentation:
        "데이터베이스에 쿼리를 보냅니다. 접속 정보는 애드온 설정에서 먼저 만들어야 합니다.\n\n값을 다시 읽어 쓸 때는 결과를 변수에 담아 두세요. 테이블 이름·열 이름은 실제 DB 와 맞춰야 합니다.",
      variants: [
        {
          label: "execute query",
          insert: "execute query \"${1:SELECT * FROM table}\""
        }
      ]
    }
  ],

  "skript-placeholders": [
    {
      id: "papi-placeholder",
      addon: "skript-placeholders",
      group: "effect",
      where: "body",
      summary: "PlaceholderAPI 값",
      documentation:
        "PlaceholderAPI 자리표시자를 Skript 값으로 가져옵니다. 문자열 안에서 `%%placeholder_...%%` 처럼 두 번 감싸 씁니다.\n\nPlaceholderAPI 플러그인이 함께 설치되어 있어야 합니다.",
      variants: [
        {
          label: "placeholder from player",
          insert: "placeholder \"${1:player_name}\" from ${2:player}"
        }
      ]
    }
  ],

  "skript-packet": [
    {
      id: "packet-send",
      addon: "skript-packet",
      group: "effect",
      where: "body",
      summary: "패킷 전송",
      documentation:
        "완성한 패킷을 플레이어에게 보냅니다. ProtocolLib 플러그인이 함께 필요합니다.\n\n패킷은 클라이언트 버전에 민감하니, 서버와 클라이언트 버전이 다르면 동작이 달라질 수 있습니다.",
      variants: [
        {
          label: "send packet",
          insert: "send packet ${1:{_packet\\}} to ${2:player}"
        }
      ]
    }
  ],

  "skript-advancements": [
    {
      id: "advancement-check",
      addon: "skript-advancements",
      group: "condition",
      where: "body",
      summary: "발전 과제 보유 확인",
      documentation:
        "플레이어가 그 발전 과제를 이미 받았는지 확인합니다. 아직이면 지급하는 식으로 씁니다.\n\n발전 과제 이름은 `story/root` 처럼 네임스페이스를 포함합니다.",
      variants: [
        {
          label: "advancement of player",
          insert: "if advancement \"${1:story/root}\" of ${2:player} is not granted:"
        }
      ]
    }
  ],

  skrayfall: [
    {
      id: "rayfall-title",
      addon: "skrayfall",
      group: "effect",
      where: "body",
      summary: "타이틀",
      documentation:
        "화면 가운데에 큰 제목과 부제목을 띄웁니다. SkRayFall 은 오래된 편의 문법 모음이라 최신 MC 에서는 다른 확장을 먼저 고려하세요.",
      variants: [
        {
          label: "send title",
          insert: "send title \"${1:&6제목}\" with subtitle \"${2:&f부제목}\" to ${3:player}"
        }
      ]
    }
  ],

  skquery: [
    {
      id: "skquery-virtual-chest",
      addon: "skquery",
      group: "effect",
      where: "body",
      summary: "가상 상자 GUI",
      documentation:
        "SkQuery 방식의 가상 인벤토리를 엽니다. 지금은 기본 문법이나 `skript-gui` 로 대체된 구형 방식입니다.\n\n오래된 서버를 유지할 때만 쓰세요.",
      variants: [
        {
          label: "open virtual chest",
          insert:
            'open virtual chest inventory with ${1:3} rows named "${2:&8GUI}" to ${3:player}'
        }
      ]
    }
  ],

  skellett: [
    {
      id: "skellett-hologram",
      addon: "skellett",
      group: "effect",
      where: "body",
      summary: "홀로그램",
      documentation:
        "공중에 떠 있는 글자를 만듭니다. Skellett 는 오래된 확장이라 지원 MC 범위가 좁습니다.",
      variants: [
        {
          label: "create a hologram",
          insert: "create a hologram at ${1:player's location} with text \"${2:&e안내}\""
        }
      ]
    }
  ],

  tuske: [
    {
      id: "tuske-custom-inventory",
      addon: "tuske",
      group: "structure",
      where: "body",
      summary: "커스텀 인벤토리",
      documentation:
        "TuSKE 방식의 커스텀 인벤토리를 만듭니다. 최신 Skript 와 함께 쓰기 어려운 구형 문법이니 새 프로젝트에는 권하지 않습니다.",
      variants: [
        {
          label: "create a custom inventory",
          insert: "create a custom inventory named \"${1:&8GUI}\" with ${2:3} rows"
        }
      ]
    }
  ]
};

/** 애드온 ID 로 그 애드온의 스니펫 목록을 가져옵니다. */
export function addonSnippetsFor(addonId: string): SnippetDefinition[] {
  return addonSnippets[addonId] ?? [];
}

/** 자동완성 후보를 만들 때 쓰는 전체 애드온 스니펫 (애드온 ID 포함). */
export function allAddonSnippets(): SnippetDefinition[] {
  return Object.values(addonSnippets).flat();
}
