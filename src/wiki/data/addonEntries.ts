import type { WikiEntry } from "../types";

/**
 * 애드온 문법 — 확장(애드온)을 설치해야 쓰는 문법.
 * `addon` 에 적는 이름은 `src/catalog/addons.ts` 의 `AddonPackage.name` 과 정확히 같습니다.
 * (검증에서 이름→id 매핑이 되는지 확인합니다. 그래야 위키의 "이 애드온 필요" 안내와
 *  확장 패널·자동완성이 같은 애드온을 가리킵니다.)
 *
 * `compatibility` 를 적지 않은 항목은 그 애드온의 카탈로그 호환 범위를 물려받습니다.
 * 항목에 적을 때는 카탈로그 범위보다 넓어질 수 없습니다(검증 확인).
 */
export const addonEntries: WikiEntry[] = [
  // ── SkriptTool NameTag ────────────────────────────────────────────────
  {
    id: "nametag-set",
    category: "effect",
    title: "set nametag of player to ...",
    feeling: "플레이어 머리 위에 보이는 이름표 문구를 통째로 정해요. 색 코드와 표현식을 문자열 안에 쓸 수 있습니다.",
    syntax: "set nametag of <플레이어> to <글>",
    addon: "SkriptTool NameTag",
    examples: [
      {
        code: 'set nametag of player to "&6[왕] &f%player\'s name%"',
        description: "이름 앞에 [왕] 칭호를 붙입니다."
      },
      {
        code: 'set nametag of player to "&b%player\'s name% &7- &aLv.%level of player%"',
        description: "이름과 레벨을 함께 보여 줍니다."
      },
      {
        code: 'on join:\n  set nametag prefix of player to "&7[신입] "\n  set nametag of player to "&f%player\'s name%"',
        description: "접속할 때 기본 이름표를 만들어 줍니다."
      }
    ],
    keywords: ["이름표", "네임태그", "nametag", "칭호", "표시"],
    versionNote: "SkriptTool이 직접 만든 자체 지원 플러그인(SkriptTool-NameTag.jar)이 서버에 있어야 동작합니다. TextDisplay를 쓰므로 MC 1.19.4 이상을 권합니다."
  },
  {
    id: "nametag-prefix",
    category: "effect",
    title: "set nametag prefix of player to ...",
    feeling: "이름표에서 이름 앞에 붙는 칭호만 따로 정해요. 길드·직책을 바꿀 때 전체 문구를 다시 쓰지 않아도 됩니다.",
    syntax: "set nametag prefix of <플레이어> to <글>",
    addon: "SkriptTool NameTag",
    examples: [
      {
        code: 'set nametag prefix of player to "&6[길드] "',
        description: "길드 이름을 접두사로 붙입니다."
      },
      {
        code: 'if player is op:\n  set nametag prefix of player to "&c[관리자] "',
        description: "관리자에게만 다른 접두사를 줍니다."
      },
      {
        code: 'set nametag prefix of player to ""',
        description: "접두사만 지웁니다(이름과 접미사는 그대로)."
      }
    ],
    keywords: ["접두사", "prefix", "이름표", "칭호", "길드"]
  },
  {
    id: "nametag-suffix",
    category: "effect",
    title: "set nametag suffix of player to ...",
    feeling: "이름 뒤에 붙는 문구를 정해요. 직업·레벨·소속처럼 이름 뒤에 따라붙는 표시에 씁니다.",
    syntax: "set nametag suffix of <플레이어> to <글>",
    addon: "SkriptTool NameTag",
    examples: [
      {
        code: 'set nametag suffix of player to " &7신입"',
        description: "이름 뒤에 '신입'을 붙입니다."
      },
      {
        code: 'set nametag suffix of player to " &a[Lv.%level of player%]"',
        description: "레벨을 접미사로 보여 줍니다."
      },
      {
        code: 'set nametag suffix of player to ""',
        description: "접미사만 지웁니다."
      }
    ],
    keywords: ["접미사", "suffix", "이름표", "레벨", "직업"]
  },
  {
    id: "nametag-reset",
    category: "effect",
    title: "reset nametag of player",
    feeling: "직접 정한 이름표 문구·접두사·접미사를 모두 지우고 원래 플레이어 이름으로 되돌려요. 숨긴 이름표도 다시 보입니다.",
    syntax: "reset nametag of <플레이어>",
    addon: "SkriptTool NameTag",
    examples: [
      {
        code: "reset nametag of player",
        description: "이름표를 원래 이름으로 되돌립니다."
      },
      {
        code: "on quit:\n  reset nametag of player",
        description: "나갈 때 이름표 설정을 정리합니다."
      },
      {
        code: "command /이름표초기화:\n  trigger:\n    reset nametag of player\n    send \"&7이름표를 되돌렸습니다\" to player",
        description: "명령어로 되돌립니다."
      }
    ],
    keywords: ["초기화", "reset", "이름표", "되돌리기", "원래 이름"]
  },
  {
    id: "nametag-hide-show",
    category: "effect",
    title: "hide / show nametag of player",
    feeling: "머리 위 이름표를 숨기거나 다시 보이게 해요. 관전자·비밀 임무처럼 이름을 감출 때 씁니다.",
    syntax: "(hide|show) nametag of <플레이어>",
    addon: "SkriptTool NameTag",
    examples: [
      {
        code: "hide nametag of player",
        description: "이름표를 숨깁니다."
      },
      {
        code: "on join:\n  if player is op:\n    hide nametag of player",
        description: "관리자가 접속하면 이름표를 숨깁니다."
      },
      {
        code: "show nametag of player",
        description: "숨긴 이름표를 다시 보이게 합니다."
      }
    ],
    keywords: ["숨기기", "보이기", "hide", "show", "이름표", "관전"]
  },
  {
    id: "nametag-expression",
    category: "expression",
    title: "nametag of player",
    feeling: "지금 설정된 이름표 문구를 값으로 읽어요. 조건으로 비교하거나 다른 메시지에 그대로 쓸 때 유용합니다.",
    syntax: "nametag of <플레이어>",
    addon: "SkriptTool NameTag",
    examples: [
      {
        code: 'send "&7지금 이름표: %nametag of player%" to player',
        description: "현재 이름표 문구를 보여 줍니다."
      },
      {
        code: 'if nametag of player contains "관리자":\n  send "&c관리자 이름표를 쓰고 있습니다" to player',
        description: "문구에 특정 글자가 있는지 확인합니다."
      },
      {
        code: 'set {_n} to nametag of player\nsend "&7길이: %length of {_n}%" to player',
        description: "문구를 담아 다른 식에 씁니다."
      }
    ],
    keywords: ["이름표 문구", "nametag", "읽기", "값", "표현식"]
  },

  // ── SkBee ─────────────────────────────────────────────────────────────
  {
    id: "skbee-nbt",
    category: "expression",
    title: "nbt of ...",
    feeling: "아이템·엔티티에 붙은 원본 NBT 태그를 읽어요. 게임에는 없는 세부 값을 확인할 때 씁니다.",
    syntax: "nbt of <대상>",
    addon: "SkBee",
    examples: [
      {
        code: "send \"&7NBT: %nbt of player's tool%\" to player",
        description: "든 아이템의 NBT를 보여 줍니다."
      },
      {
        code: "set {_nbt} to nbt compound from nbt of player's tool",
        description: "NBT를 변수에 담아 다룹니다."
      },
      {
        code: 'if "%nbt of player\'s tool%" contains "Unbreakable":\n  send "&a이 도구는 부서지지 않습니다" to player',
        description: "특정 태그가 있는지 확인합니다."
      }
    ],
    keywords: ["nbt", "태그", "skbee", "아이템", "데이터"],
    versionNote: "NBT는 서버 버전마다 구조가 조금씩 다릅니다. 1.20.5부터는 아이템 구성 요소(item components)가 우선이라 NBT만으로는 보이지 않는 값이 있습니다."
  },
  {
    id: "skbee-set-nbt",
    category: "effect",
    title: "set nbt of ... to ...",
    feeling: "NBT 태그를 직접 바꿔요. 커스텀 아이템·엔티티를 세밀하게 만들 때 쓰지만, 잘못 쓰면 되돌리기 어렵습니다.",
    syntax: "set nbt of <대상> to <nbt>",
    addon: "SkBee",
    examples: [
      {
        code: "set {_nbt} to nbt compound from nbt of player's tool\nset {_nbt} to {_nbt} with \"CustomModelData\" set to 100\nset nbt of player's tool to {_nbt}",
        description: "든 아이템에 모델 데이터를 넣습니다."
      },
      {
        code: "set {_tag} to nbt compound from \"{CustomModelData:100}\"\nset nbt of {_item} to {_tag}",
        description: "문자열로 만든 NBT를 아이템에 붙입니다."
      },
      {
        code: "on script load:\n  set {_tag} to nbt compound from \"{display:{Name:'{\\\"text\\\":\\\"특별한 검\\\"}'}}\"",
        description: "이름을 NBT로 직접 넣습니다(1.20.4 이하)."
      }
    ],
    keywords: ["nbt 설정", "set nbt", "skbee", "커스텀", "태그"],
    versionNote: "되돌리기 어려운 작업입니다. 시험 서버에서 먼저 확인하고, 가능하면 SkBee의 item component 문법을 쓰세요."
  },
  {
    id: "skbee-scoreboard",
    category: "expression",
    title: "scoreboard objective / scoreboard of player",
    feeling: "점수판(objective)을 코드로 만들고 값을 읽고 써요. 화폐·킬 수처럼 숫자를 화면에 보여 줄 때 씁니다.",
    syntax: "[a] [new] scoreboard / scoreboard objective <이름>",
    addon: "SkBee",
    examples: [
      {
        code: 'set {_board} to a new scoreboard\nset {_obj} to scoreboard objective "coins" of {_board}',
        description: "새 점수판과 objective를 만듭니다."
      },
      {
        code: 'set score "coins" of player in scoreboard objective "coins" to 100',
        description: "플레이어의 점수를 100으로 정합니다."
      },
      {
        code: 'send "&e코인: %score \"coins\" of player in scoreboard objective \"coins\"%" to player',
        description: "점수를 읽어 보여 줍니다."
      }
    ],
    keywords: ["스코어보드", "점수판", "objective", "skbee", "점수", "화폐"],
    versionNote: "서버에 이미 있는 objective 이름은 `/scoreboard objectives list`로 확인할 수 있습니다. 이름이 다르면 값이 비어 보입니다."
  },
  {
    id: "skbee-bossbar",
    category: "effect",
    title: "bossbar",
    feeling: "화면 위쪽 보스바를 만들어 진행률을 보여 줘요. 보스 체력이나 이벤트 남은 시간 표시에 씁니다.",
    syntax: "set <변수> to bossbar <이름> [with progress <0~1>]",
    addon: "SkBee",
    examples: [
      {
        code: 'set {_bar} to bossbar "&c보스" with progress 1',
        description: "가득 찬 보스바를 만듭니다."
      },
      {
        code: 'set {_bar} to bossbar "&e이벤트" with progress 0.5\nadd player to viewers of {_bar}',
        description: "플레이어에게 보스바를 보여 줍니다."
      },
      {
        code: "set progress of {_bar} to 0.25",
        description: "진행률을 25%로 줄입니다."
      }
    ],
    keywords: ["보스바", "bossbar", "skbee", "진행률", "체력 바"]
  },
  {
    id: "skbee-tablist",
    category: "effect",
    title: "tablist header / footer",
    feeling: "탭 목록 위아래 문구를 바꿔요. 서버 이름·접속자 수·공지처럼 늘 보이는 정보를 넣습니다.",
    syntax: "set tablist (header|footer) of <플레이어> to <글>",
    addon: "SkBee",
    examples: [
      {
        code: 'set tablist header of player to "&6&l내 서버"',
        description: "탭 목록 위쪽에 서버 이름을 넣습니다."
      },
      {
        code: 'set tablist footer of player to "&7접속자 %number of all players%명"',
        description: "아래쪽에 접속자 수를 보여 줍니다."
      },
      {
        code: 'on join:\n  set tablist header of player to "&6&l내 서버"\n  set tablist footer of player to "&7즐겁게 놀아요"',
        description: "접속할 때 한 번에 설정합니다."
      }
    ],
    keywords: ["탭리스트", "tablist", "머리말", "꼬리말", "skbee"]
  },
  {
    id: "skbee-shaped-recipe",
    category: "structure",
    title: "register shaped recipe:",
    feeling: "조합법을 코드로 등록해요. 모양(shape)과 재료(ingredients)를 적으면 서버에 새 조합법이 생깁니다.",
    syntax: "register [a] [new] shaped recipe:",
    addon: "SkBee",
    examples: [
      {
        code: 'register shaped recipe:\n  id: "custom:elder_blade"\n  result: netherite sword named "&6장로의 검"\n  shape: "aba", "c c", "aba"\n  ingredients:\n    set ingredient of "a" to netherite ingot\n    set ingredient of "b" to diamond block\n    set ingredient of "c" to stick',
        description: "모양이 있는 조합법을 등록합니다."
      },
      {
        code: 'register shaped recipe:\n  id: "custom:compressed_stone"\n  result: 1 stone\n  shape: "aa", "aa"\n  ingredients:\n    set ingredient of "a" to cobblestone',
        description: "2×2 조합법을 만듭니다."
      },
      {
        code: 'on script load:\n  unregister recipe "custom:elder_blade"\n  register shaped recipe:\n    id: "custom:elder_blade"\n    result: netherite sword\n    shape: "a"\n    ingredients:\n      set ingredient of "a" to netherite ingot',
        description: "리로드 때 이전 조합법을 지우고 다시 등록합니다."
      }
    ],
    keywords: ["조합법", "recipe", "shaped", "skbee", "커스텀 제작"],
    versionNote: "예전 표기 `register new shaped recipe for <아이템> using ... with id \"...\"`도 동작하지만, 최신 SkBee는 이 구역(section) 표기를 권합니다. 리로드하면 조합법이 겹칠 수 있으니 `unregister recipe`로 먼저 지우세요."
  },
  {
    id: "skbee-virtual-inventory",
    category: "expression",
    title: "virtual chest inventory",
    feeling: "실제 블록 없이 존재하는 가상 인벤토리를 만들어요. GUI 상점·메뉴를 만들 때 상자 블록을 두지 않아도 됩니다.",
    syntax: "virtual (chest|hopper|anvil|...) inventory [with <줄> rows] [(named|with name) <제목>]",
    addon: "SkBee",
    examples: [
      {
        code: 'set {_gui} to a virtual chest inventory with 3 rows named "&8메뉴"',
        description: "3줄(27칸) 가상 상자를 만듭니다."
      },
      {
        code: "set slot 0 of {_gui} to diamond named \"&b보상\"\nopen {_gui} to player",
        description: "칸을 채우고 플레이어에게 엽니다."
      },
      {
        code: 'set {_bin} to a virtual hopper inventory with 1 rows named "&7정리함"',
        description: "작은 창도 만들 수 있습니다."
      }
    ],
    keywords: ["가상 인벤토리", "virtual chest", "gui", "skbee", "메뉴"]
  },
  {
    id: "skbee-bound",
    category: "expression",
    title: "bound (영역)",
    feeling: "두 좌표로 만든 3차원 영역을 값으로 다뤄요. 보호 구역·영역 확인을 계산으로 처리할 때 씁니다.",
    syntax: "bound <위치> (to|and) <위치> / bound blocks within <bound>",
    addon: "SkBee",
    examples: [
      {
        code: "set {_area} to bound location(0, 0, 0) and location(10, 255, 10)",
        description: "두 좌표로 영역을 만듭니다."
      },
      {
        code: 'on break:\n  if location of event-block is within {_area}:\n    cancel event\n    send "&c보호 구역입니다" to player',
        description: "영역 안의 블록 캐기를 막습니다."
      },
      {
        code: "loop bound blocks within {_area}:\n  if loop-block is air:\n    set loop-block to stone",
        description: "영역 안의 빈 칸을 돌로 채웁니다."
      }
    ],
    keywords: ["영역", "bound", "보호 구역", "좌표", "skbee"]
  },
  {
    id: "skbee-item-component",
    category: "expression",
    title: "item component of ...",
    feeling: "1.20.5부터 생긴 아이템 구성 요소(item components)를 읽고 써요. NBT 대신 쓰는 최신 방식입니다.",
    syntax: "set item component <구성 요소> of <아이템> to <값>",
    addon: "SkBee",
    compatibility: { minecraft: { min: "1.20.5" } },
    examples: [
      {
        code: 'set item component "custom_model_data" of player\'s tool to 100',
        description: "모델 데이터를 구성 요소로 넣습니다."
      },
      {
        code: 'set item component "max_damage" of player\'s tool to 500',
        description: "내구도를 구성 요소로 정합니다."
      },
      {
        code: 'if item component "enchantment_glint_override" of player\'s tool is set:\n  send "&a반짝임 설정이 있습니다" to player',
        description: "구성 요소가 있는지 확인합니다."
      }
    ],
    keywords: ["아이템 구성 요소", "item component", "1.20.5", "skbee", "nbt 대체"],
    versionNote: "Minecraft 1.20.5 이상에서만 있습니다. 그 아래 서버는 NBT(`set nbt of ...`)를 쓰세요."
  },

  // ── skript-gui ────────────────────────────────────────────────────────
  {
    id: "gui-create",
    category: "structure",
    title: "create a gui:",
    feeling: "코드로 GUI 창을 만들어요. 줄 수와 제목을 정하고, 그 아래에 칸마다 아이템과 클릭 동작을 적습니다.",
    syntax: "create [a] [new] gui [[with id] <이름>] with <줄> rows [(named|with name) <제목>]:",
    addon: "skript-gui",
    examples: [
      {
        code: 'create a gui named "shop" with 3 rows named "&8상점":\n  make gui slot 0 with diamond named "&b다이아":\n    send "&b다이아를 골랐습니다" to player\n    close player\'s inventory',
        description: "한 칸짜리 동작이 붙은 GUI를 만듭니다."
      },
      {
        code: 'create a gui named "menu" with 6 rows named "&6메뉴":\n  make gui slot 4 with nether star named "&e시작":\n    broadcast "&a게임을 시작합니다"',
        description: "가운데 칸에 시작 버튼을 둡니다."
      },
      {
        code: 'on join:\n  open gui "menu" to player',
        description: "만들어 둔 GUI를 이름으로 엽니다."
      }
    ],
    keywords: ["gui", "만들기", "create a gui", "skript-gui", "메뉴"],
    versionNote: "GUI를 만드는 시점은 스크립트가 로드될 때입니다. `on join` 같은 이벤트 안에서 만들면 매번 새로 만들어져 느려집니다."
  },
  {
    id: "gui-slot",
    category: "effect",
    title: "make gui slot",
    feeling: "GUI의 한 칸에 아이템을 넣어요. 슬롯 번호는 0부터 왼쪽 위에서 오른쪽으로 셉니다.",
    syntax: "make gui slot <번호> [of <gui>] with <아이템> [named <이름>]:",
    addon: "skript-gui",
    examples: [
      {
        code: "make gui slot 0 of {_gui} with stone",
        description: "0번 칸에 돌을 넣습니다."
      },
      {
        code: 'make gui slot 8 of {_gui} with barrier named "&c닫기":\n  close player\'s inventory',
        description: "마지막 칸에 닫기 버튼을 만듭니다."
      },
      {
        code: "make gui slot 13 of {_gui} with player's head named \"&a내 정보\":\n  send \"&7레벨: %level of player%\" to player",
        description: "클릭하면 정보를 보여 주는 칸입니다."
      }
    ],
    keywords: ["gui 슬롯", "make gui slot", "칸", "skript-gui", "아이템"]
  },
  {
    id: "gui-open-last",
    category: "effect",
    title: "open last gui",
    feeling: "방금 만든 GUI를 바로 열어요. `create a gui:` 블록 안에서 만든 창을 따로 이름 붙이지 않고 열 때 씁니다.",
    syntax: "(open|show) [the] (last[ly] [created|edited]|created) gui (to|for) <플레이어>",
    addon: "skript-gui",
    examples: [
      {
        code: "open last gui to player",
        description: "마지막으로 만든 GUI를 엽니다."
      },
      {
        code: "command /메뉴:\n  trigger:\n    open gui \"menu\" to player",
        description: "이름으로 GUI를 엽니다."
      },
      {
        code: 'open last gui to player\nsend "&7GUI를 열었습니다" to player',
        description: "연 뒤 안내를 붙입니다."
      }
    ],
    keywords: ["gui 열기", "open last gui", "skript-gui", "메뉴", "열기"]
  },
  {
    id: "gui-click",
    category: "event",
    title: "on inventory click (GUI 클릭)",
    feeling: "GUI 칸을 클릭했을 때 동작을 정해요. `cancel event`로 아이템이 빠져나가는 기본 동작을 막는 것이 안전합니다.",
    syntax: "on inventory click:",
    addon: "skript-gui",
    examples: [
      {
        code: 'on inventory click:\n  if gui of player is set:\n    cancel event',
        description: "GUI를 열어 둔 동안 아이템 이동을 막습니다."
      },
      {
        code: 'on inventory click:\n  if name of event-inventory is "&8상점":\n    cancel event\n    if index of event-slot is 0:\n      give 1 diamond to player',
        description: "제목으로 내 GUI인지 확인하고 칸별로 처리합니다."
      },
      {
        code: "on inventory click:\n  if name of event-inventory is \"&8상점\":\n    cancel event\n    if event-slot is not set:\n      stop",
        description: "빈 칸을 눌렀을 때 오류를 피합니다."
      }
    ],
    keywords: ["gui 클릭", "inventory click", "skript-gui", "슬롯", "cancel"]
  },

  // ── SkQuery ───────────────────────────────────────────────────────────
  {
    id: "skquery-format-slot",
    category: "effect",
    title: "format slot (구형 GUI)",
    feeling: "SkQuery 방식으로 인벤토리 한 칸을 꾸며요. 오래된 튜토리얼에서 자주 보이는 표기입니다.",
    syntax: "format slot <번호> of <플레이어> with <아이템> [to (close|run <코드>)]",
    addon: "SkQuery",
    examples: [
      {
        code: 'format slot 0 of player with diamond named "&b보상" to close',
        description: "0번 칸에 다이아를 넣고 누르면 창을 닫습니다."
      },
      {
        code: 'format slot 4 of player with compass named "&e스폰" to run "spawn"',
        description: "누르면 명령어를 실행합니다."
      },
      {
        code: 'open virtual chest inventory with 3 rows named "&8메뉴" to player\nformat slot 0 of player with diamond named "&b보상" to close',
        description: "가상 상자를 연 뒤 칸을 채웁니다."
      }
    ],
    keywords: ["format slot", "skquery", "구형", "gui", "칸"],
    versionNote: "오래된 방식입니다. 새 프로젝트라면 `skript-gui`의 `create a gui:`를 쓰세요. SkQuery 4.4.0은 Skript 2.17.1로 빌드되어 아주 오래된 Skript에서는 문법이 등록되지 않을 수 있습니다."
  },
  {
    id: "skquery-virtual-chest",
    category: "effect",
    title: "open virtual chest inventory",
    feeling: "SkQuery로 블록 없이 가상 상자 창을 열어요. 예전 GUI 강좌에서 가장 많이 쓰던 한 줄입니다.",
    syntax: "open virtual chest inventory with <줄> rows [named <제목>] to <플레이어>",
    addon: "SkQuery",
    examples: [
      {
        code: 'open virtual chest inventory with 3 rows named "&8메뉴" to player',
        description: "3줄짜리 가상 상자를 엽니다."
      },
      {
        code: 'open virtual chest inventory with 6 rows named "&6상점" to player',
        description: "6줄짜리 큰 창을 엽니다."
      },
      {
        code: 'command /메뉴:\n  trigger:\n    open virtual chest inventory with 3 rows named "&8메뉴" to player',
        description: "명령어로 엽니다."
      }
    ],
    keywords: ["가상 상자", "virtual chest", "skquery", "gui", "열기"]
  },
  {
    id: "skquery-evaluate",
    category: "effect",
    title: "evaluate (코드를 문자열로 실행)",
    feeling: "문자열로 적힌 Skript 코드를 그 자리에서 실행해요. 설정 파일에서 읽은 코드를 돌릴 때 쓰지만, 위험할 수 있습니다.",
    syntax: "evaluate <글>",
    addon: "SkQuery",
    examples: [
      {
        code: 'set {_code} to "send ""&a안녕"" to player"\nevaluate {_code}',
        description: "문자열을 코드로 실행합니다."
      },
      {
        code: 'if {_cmd} is "spawn":\n  evaluate "teleport player to location(0, 65, 0)"',
        description: "입력에 따라 다른 코드를 실행합니다."
      },
      {
        code: 'evaluate "broadcast ""&e점검 5분 전입니다"""',
        description: "한 줄짜리 코드를 바로 실행합니다."
      }
    ],
    keywords: ["evaluate", "실행", "문자열", "skquery", "동적 코드"],
    versionNote: "사용자 입력을 그대로 evaluate 하면 서버를 망칠 수 있는 코드가 실행됩니다. 입력은 반드시 허용 목록으로 걸러 내세요."
  },
  {
    id: "skquery-unstealable",
    category: "condition",
    title: "unstealable (칸 이동 막기)",
    feeling: "SkQuery GUI에서 아이템을 빼 가지 못하게 표시해요. 예전 상점 GUI에서 '이 칸은 못 옮깁니다'를 만들 때 썼습니다.",
    syntax: "[format slot] ... with <아이템> [to run ...] [and] unstealable",
    addon: "SkQuery",
    examples: [
      {
        code: 'format slot 0 of player with diamond named "&b전시용" unstealable',
        description: "칸을 옮길 수 없게 합니다."
      },
      {
        code: 'format slot 4 of player with chest named "&e보관함" to close unstealable',
        description: "눌러도 아이템은 못 빼 가게 합니다."
      },
      {
        code: 'on inventory click:\n  cancel event',
        description: "아예 모든 이동을 막는 더 확실한 방법입니다."
      }
    ],
    keywords: ["unstealable", "이동 막기", "skquery", "gui", "보호"]
  },

  // ── skript-yaml ───────────────────────────────────────────────────────
  {
    id: "yaml-load",
    category: "effect",
    title: "load yaml",
    feeling: "YAML 파일을 이름으로 불러와요. 이후 그 이름으로 값을 읽고 씁니다. 경로는 서버 폴더 기준입니다.",
    syntax: "[re]load yaml <경로> [as <이름>]",
    addon: "skript-yaml",
    examples: [
      {
        code: 'load yaml "plugins/MyServer/config.yml" as "cfg"',
        description: "설정 파일을 cfg라는 이름으로 불러옵니다."
      },
      {
        code: 'on script load:\n  load yaml "plugins/MyServer/users.yml" as "users"',
        description: "스크립트가 로드될 때 함께 불러옵니다."
      },
      {
        code: 'if yaml "cfg" is not loaded:\n  load yaml "plugins/MyServer/config.yml" as "cfg"',
        description: "아직 안 불러왔을 때만 불러옵니다."
      }
    ],
    keywords: ["yaml", "불러오기", "load yaml", "설정", "파일"],
    versionNote: "파일이 없으면 읽을 값도 없습니다. 서버 폴더 기준 경로인지 먼저 확인하세요."
  },
  {
    id: "yaml-value",
    category: "expression",
    title: "yaml value",
    feeling: "불러온 YAML 파일의 한 경로에 값을 읽고 써요. `path.to.key`처럼 점으로 깊이를 구분합니다.",
    syntax: "yaml value <경로> (of|in|from) <이름>",
    addon: "skript-yaml",
    examples: [
      {
        code: 'set yaml value "coins.%player\'s uuid%" of "users" to 100',
        description: "플레이어별 코인 값을 저장합니다."
      },
      {
        code: 'send "&e코인: %yaml value "coins.%player\'s uuid%" of "users"%\" to player',
        description: "저장한 값을 읽어 보여 줍니다."
      },
      {
        code: 'if yaml value "vip" of "users" is true:\n  send "&6VIP입니다" to player',
        description: "참·거짓 값도 그대로 읽습니다."
      }
    ],
    keywords: ["yaml 값", "yaml value", "저장", "읽기", "경로"]
  },
  {
    id: "yaml-save",
    category: "effect",
    title: "save yaml",
    feeling: "메모리에서 바꾼 YAML 값을 파일에 실제로 써요. 저장하지 않으면 서버를 끌 때 값이 사라집니다.",
    syntax: "save yaml <이름>",
    addon: "skript-yaml",
    examples: [
      {
        code: 'save yaml "users"',
        description: "users 파일에 지금 값을 씁니다."
      },
      {
        code: 'on quit:\n  set yaml value "last.%player\'s uuid%" of "users" to now\n  save yaml "users"',
        description: "나갈 때 저장합니다."
      },
      {
        code: 'every 5 minutes:\n  save yaml "users"',
        description: "주기적으로 안전하게 저장합니다."
      }
    ],
    keywords: ["yaml 저장", "save yaml", "파일", "디스크", "백업"]
  },
  {
    id: "yaml-path-check",
    category: "condition",
    title: "yaml node exists",
    feeling: "YAML 파일에 그 경로가 있는지 확인해요. 처음 쓰는 값이면 기본값을 넣는 식으로 자주 씁니다.",
    syntax: "[skript-]yaml (node|path) <경로> (of|in|from) <이름> exists",
    addon: "skript-yaml",
    examples: [
      {
        code: 'if yaml node "coins.%player\'s uuid%" of "users" does not exist:\n  set yaml value "coins.%player\'s uuid%" of "users" to 0',
        description: "처음 온 플레이어에게 기본값을 넣습니다."
      },
      {
        code: 'if yaml path "vip" of "users" exists:\n  send "&6VIP 설정이 있습니다" to player',
        description: "경로가 있는지 확인합니다."
      },
      {
        code: 'if yaml "users" has a list "friends.%player\'s uuid%":\n  send "&a친구 목록이 있습니다" to player',
        description: "목록 경로인지 확인합니다."
      }
    ],
    keywords: ["yaml 경로", "exists", "기본값", "확인", "조건"]
  },

  // ── skript-db ─────────────────────────────────────────────────────────
  {
    id: "db-execute-query",
    category: "effect",
    title: "execute query",
    feeling: "데이터베이스에 SQL 쿼리를 보내요. 접속 정보는 애드온 설정에서 먼저 만들어야 합니다.",
    syntax: "execute [a] [new] query <SQL> [and store [the] result in <변수>]",
    addon: "skript-db",
    examples: [
      {
        code: 'execute query "SELECT * FROM players" and store the result in {_rows::*}',
        description: "조회 결과를 변수에 담습니다."
      },
      {
        code: 'execute query "INSERT INTO players (uuid, coins) VALUES (?, ?)" with player\'s uuid, 100',
        description: "값을 넣어 새 행을 추가합니다."
      },
      {
        code: 'execute query "UPDATE players SET coins = ? WHERE uuid = ?" with 200, player\'s uuid',
        description: "조건에 맞는 행을 고칩니다."
      }
    ],
    keywords: ["sql", "쿼리", "database", "skript-db", "execute query"],
    versionNote: "2.0.0은 MC 1.21 이상 · Skript 2.14 이상이 필요합니다. 테이블·열 이름은 실제 DB와 정확히 같아야 합니다."
  },
  {
    id: "db-async-result",
    category: "effect",
    title: "execute async query",
    feeling: "DB 작업을 서버 틱 밖에서 처리해요. 결과는 조금 뒤에 채워지므로, 결과를 바로 읽지 말고 다음 코드에서 쓰는 것이 안전합니다.",
    syntax: "execute [a] [new] async[hronous] query <SQL> [and store [the] result in <변수>]",
    addon: "skript-db",
    examples: [
      {
        code: 'execute async query "SELECT coins FROM players WHERE uuid = ?" with player\'s uuid and store the result in {_result}',
        description: "비동기로 조회합니다."
      },
      {
        code: 'execute async query "INSERT INTO logs (text) VALUES (?)" with message',
        description: "로그 저장을 비동기로 넘깁니다."
      },
      {
        code: 'on join:\n  execute async query "SELECT * FROM players WHERE uuid = ?" with player\'s uuid and store the result in {_row}',
        description: "접속할 때 조회를 걸어 둡니다."
      }
    ],
    keywords: ["비동기", "async", "sql", "skript-db", "성능"],
    versionNote: "비동기 쿼리는 결과가 나중에 채워집니다. 같은 트리거에서 곧바로 `{_result}`를 읽으면 비어 있을 수 있으니, 결과를 기다리는 코드(예: 조건 반복)에서 사용하세요."
  },

  // ── DiSky ─────────────────────────────────────────────────────────────
  {
    id: "disky-bot-login",
    category: "structure",
    title: "define bot named ... / login",
    feeling: "디스코드 봇을 Skript로 켜요. 토큰을 넣고 이름을 정하면 그 이름으로 봇이 접속합니다.",
    syntax: "define [the] [new] bot (named|with name) <이름> / login <봇> as <이름>",
    addon: "DiSky",
    examples: [
      {
        code: 'define bot named "my-bot":\n  token: "YOUR-TOKEN"\n  intents: default intents',
        description: "설정 블록으로 봇을 정의하고 접속합니다."
      },
      {
        code: 'on load:\n  set {_bot} to a new discord bot\n  set token of {_bot} to "YOUR-TOKEN"\n  login {_bot} as "my-bot"',
        description: "직접 만들어 로그인하는 방식입니다."
      },
      {
        code: 'on unload:\n  shutdown the bot named "my-bot"',
        description: "스크립트를 내릴 때 봇을 끕니다."
      }
    ],
    keywords: ["디스코드", "봇", "disky", "login", "token"],
    versionNote: "DiSky 5.0.0-b1은 Paper 1.21.5 이상 · Skript 2.16.1 이상이 필요합니다. 토큰은 스크립트에 그대로 두지 말고 별도 파일에 두세요."
  },
  {
    id: "disky-slash-command",
    category: "structure",
    title: "slash command",
    feeling: "디스코드 슬래시 명령어를 스크립트로 선언해요. `trigger:` 안에 답하는 코드를 씁니다.",
    syntax: "slash command <이름> [<인자: 종류>]:",
    addon: "DiSky",
    examples: [
      {
        code: 'slash command ping:\n  description: 봇이 살아 있는지 확인\n  trigger:\n    reply with hidden "Pong!"',
        description: "핑 명령어를 만듭니다."
      },
      {
        code: 'slash command say <text: string>:\n  description: 봇이 대신 말합니다\n  trigger:\n    reply with {_text}',
        description: "인자를 받아 그대로 답합니다."
      },
      {
        code: 'on guild ready:\n  update the discord commands (all structured application commands) in event-guild',
        description: "선언한 명령어를 디스코드에 등록합니다."
      }
    ],
    keywords: ["슬래시 명령어", "slash command", "disky", "디스코드", "명령어"],
    versionNote: "선언만으로는 디스코드에 나타나지 않습니다. `on ready`·`on guild ready`에서 `update the discord commands ...`를 실행해야 등록됩니다."
  },
  {
    id: "disky-post-message",
    category: "effect",
    title: "post message to channel",
    feeling: "디스코드 채널에 글을 보내요. 마인크래프트 채팅을 디스코드로 중계할 때 가장 먼저 쓰는 문법입니다.",
    syntax: "(post|dispatch) <글> (in|to) [the] [channel] <채널>",
    addon: "DiSky",
    examples: [
      {
        code: 'on chat:\n  post "[%player\'s name%] %message%" to channel named "general"',
        description: "마인크래프트 채팅을 디스코드로 보냅니다."
      },
      {
        code: 'post "서버 점검 5분 전입니다" to event-channel',
        description: "이벤트가 일어난 채널에 답합니다."
      },
      {
        code: 'reply with "명령어를 받았습니다"',
        description: "슬래시 명령어에 답합니다."
      }
    ],
    keywords: ["디스코드 메시지", "post", "전송", "disky", "중계"]
  },
  {
    id: "disky-embed",
    category: "expression",
    title: "a new discord embed",
    feeling: "디스코드 임베드(색 있는 카드)를 만들어요. 제목·설명·색을 정해 보기 좋은 공지를 보낼 수 있습니다.",
    syntax: "[a] new [discord] [message] embed",
    addon: "DiSky",
    examples: [
      {
        code: 'set {_e} to a new embed\nset title of {_e} to "서버 공지"\nset description of {_e} to "오늘 22시 점검"\nset color of {_e} to orange\npost {_e} to channel named "notice"',
        description: "제목과 설명이 있는 공지를 보냅니다."
      },
      {
        code: 'set {_e} to a new embed\nset title of {_e} to "접속자"\nset description of {_e} to "%number of all players%명"',
        description: "현재 접속자 수를 카드로 보여 줍니다."
      },
      {
        code: 'reply with {_e}',
        description: "만든 임베드를 명령어 답으로 보냅니다."
      }
    ],
    keywords: ["임베드", "embed", "disky", "디스코드", "공지"]
  },
  {
    id: "disky-message-event",
    category: "event",
    title: "on message received seen by ...",
    feeling: "디스코드 채팅을 마인크래프트로 가져와요. `!명령`처럼 접두어로 동작을 나눌 때 씁니다.",
    syntax: "on message receive[d] [seen by <봇 이름>]:",
    addon: "DiSky",
    examples: [
      {
        code: 'on message received seen by "my-bot":\n  if discord content of event-message is "!server":\n    reply with "접속자 %number of all players%명"',
        description: "!server 라고 치면 접속자 수를 답합니다."
      },
      {
        code: 'on message received seen by "my-bot":\n  broadcast "&9[디스코드] %discord content of event-message%"',
        description: "디스코드 글을 마인크래프트에 중계합니다."
      },
      {
        code: 'on message received seen by "my-bot":\n  if author of event-message is a bot:\n    stop\n  broadcast "&9[디스코드] %discord content of event-message%"',
        description: "다른 봇의 글은 무시합니다(무한 반복 방지)."
      }
    ],
    keywords: ["디스코드 이벤트", "message received", "disky", "중계", "채팅"]
  },

  // ── Skript-Placeholders ───────────────────────────────────────────────
  {
    id: "placeholder-value",
    category: "expression",
    title: "placeholder \"...\" from player",
    feeling: "PlaceholderAPI 자리표시자 값을 Skript 값으로 가져와요. 다른 플러그인의 숫자를 코드에서 쓰고 싶을 때 유용합니다.",
    syntax: "placeholder <이름> (from|of) <플레이어>",
    addon: "Skript-Placeholders",
    examples: [
      {
        code: 'send "&e잔액: %placeholder "vault_eco_balance" from player%" to player',
        description: "경제 플러그인의 잔액을 보여 줍니다."
      },
      {
        code: 'if placeholder "player_health" from player is not set:\n  stop',
        description: "값이 없으면 아래 코드를 건너뜁니다."
      },
      {
        code: 'set {_level} to placeholder "player_level" from player',
        description: "값을 변수에 담아 씁니다."
      }
    ],
    keywords: ["placeholderapi", "자리표시자", "연동", "papi", "값"],
    versionNote: "PlaceholderAPI 플러그인이 함께 설치되어 있어야 합니다. 문자열 안에서 쓸 때는 `%%placeholder_name%%`처럼 두 번 감쌉니다."
  },

  // ── skript-reflect ────────────────────────────────────────────────────
  {
    id: "reflect-import",
    category: "structure",
    title: "import java class",
    feeling: "자바 클래스를 가져와 그 기능을 직접 불러요. 다른 애드온이 없는 기능을 마지막 수단으로 쓸 때입니다.",
    syntax: "import <패키지.클래스>",
    addon: "skript-reflect",
    examples: [
      {
        code: "import org.bukkit.Bukkit",
        description: "Bukkit 클래스를 가져옵니다."
      },
      {
        code: "import java.util.ArrayList\nset {_list} to new ArrayList()",
        description: "자바 컬렉션을 만들어 씁니다."
      },
      {
        code: "on load:\n  set {_tps} to Bukkit.getTPS()",
        description: "서버 TPS를 자바 메서드로 읽습니다."
      }
    ],
    keywords: ["자바", "import", "skript-reflect", "클래스", "메서드"],
    versionNote: "자바 클래스·메서드 이름은 서버 버전마다 달라집니다. 서버를 올린 뒤에는 꼭 다시 시험하고, 전용 애드온이 있으면 그쪽을 먼저 쓰세요."
  },

  // ── 구형(legacy) 애드온 ───────────────────────────────────────────────
  {
    id: "skrayfall-title",
    category: "effect",
    title: "send title ... with subtitle ...",
    feeling: "화면 가운데 큰 제목과 부제목을 띄워요. 예전에는 이 한 줄을 위해 SkRayFall을 설치했습니다.",
    syntax: "send title <제목> [with subtitle <부제목>] to <플레이어> [for <기간>]",
    addon: "SkRayFall",
    examples: [
      {
        code: 'send title "&6환영합니다" with subtitle "&7즐겁게 놀아요" to player for 3 seconds',
        description: "제목과 부제목을 3초 띄웁니다."
      },
      {
        code: 'on join:\n  send title "&e서버 접속" with subtitle "&f/vote 로 보상 받기" to player',
        description: "접속할 때 안내를 띄웁니다."
      },
      {
        code: 'send title "&c보스 등장" with subtitle "&7긴장하세요" to all players for 5 seconds',
        description: "모두에게 띄웁니다."
      }
    ],
    keywords: ["타이틀", "제목", "skrayfall", "구형", "안내"],
    versionNote: "구형 애드온입니다(Minecraft 1.21.2부터 호환 아님). 같은 기능을 Skript 기본 `send title`로 대신할 수 있으니 기본 문법을 먼저 쓰세요."
  },
  {
    id: "skellett-hologram",
    category: "effect",
    title: "create a hologram",
    feeling: "공중에 떠 있는 글자를 만들어요. 예전 서버의 순위표·안내판이 대부분 이 문법으로 만들어졌습니다.",
    syntax: "create a hologram [named <이름>] at <위치> [with text <글>] [for <기간>]",
    addon: "Skellett",
    examples: [
      {
        code: 'create a hologram named "info" at location(0, 66, 0) with text "&e서버에 오신 것을 환영합니다"',
        description: "스폰 위에 안내 홀로그램을 만듭니다."
      },
      {
        code: 'set line 2 of hologram "info" to "&7접속자: %number of all players%명"',
        description: "둘째 줄을 바꿉니다."
      },
      {
        code: 'on script unload:\n  delete hologram "info"',
        description: "스크립트를 내릴 때 홀로그램을 지웁니다."
      }
    ],
    keywords: ["홀로그램", "hologram", "skellett", "구형", "안내판"],
    versionNote: "구형 애드온입니다(Minecraft 1.20.5부터 호환 아님). 최신 버전에서는 `TextDisplay` 엔티티나 SkBee로 대신 만드는 편이 안전합니다."
  },
  {
    id: "skellett-custom-entity",
    category: "effect",
    title: "custom entity (커스텀 몹)",
    feeling: "Skellett로 이름·체력이 다른 커스텀 몹을 만들어요. 예전 RPG 서버에서 몹을 꾸밀 때 썼습니다.",
    syntax: "spawn [a] custom entity <종류> at <위치>",
    addon: "Skellett",
    examples: [
      {
        code: 'spawn a custom entity zombie at location(0, 65, 0) named "&c좀비 왕"',
        description: "이름이 붙은 커스텀 좀비를 만듭니다."
      },
      {
        code: 'set max health of last spawned custom entity to 60',
        description: "방금 만든 몹의 체력을 올립니다."
      },
      {
        code: 'on death of custom entity:\n  broadcast "&c커스텀 몹이 쓰러졌습니다"',
        description: "커스텀 몹이 죽으면 알립니다."
      }
    ],
    keywords: ["커스텀 몹", "custom entity", "skellett", "구형", "rpg"],
    versionNote: "구형 애드온입니다. 최신 버전에서는 기본 Skript의 `spawn`과 `set max health of ...`로 같은 일을 할 수 있습니다."
  },
  {
    id: "tuske-custom-inventory",
    category: "effect",
    title: "create a custom inventory",
    feeling: "TuSKE 방식으로 커스텀 인벤토리를 만들어요. 아주 오래된 GUI 강좌에서 쓰던 문법입니다.",
    syntax: "create a custom inventory named <이름> with <줄> rows",
    addon: "TuSKe",
    examples: [
      {
        code: 'create a custom inventory named "&8메뉴" with 3 rows',
        description: "3줄짜리 커스텀 인벤토리를 만듭니다."
      },
      {
        code: 'open custom inventory "&8메뉴" to player',
        description: "만들어 둔 인벤토리를 엽니다."
      },
      {
        code: 'on inventory click:\n  if name of event-inventory is "&8메뉴":\n    cancel event',
        description: "클릭 시 아이템이 빠지지 않게 막습니다."
      }
    ],
    keywords: ["tuske", "커스텀 인벤토리", "구형", "gui", "메뉴"],
    versionNote: "구형 애드온입니다(Minecraft 1.19.5부터 호환 아님). 새 프로젝트에는 `skript-gui`를 쓰세요."
  },
  {
    id: "packet-send",
    category: "effect",
    title: "send packet",
    feeling: "완성한 패킷을 플레이어에게 보내요. 게임에 없는 화면 효과를 만들 때 쓰지만, 클라이언트 버전에 아주 민감합니다.",
    syntax: "send packet <패킷> to <플레이어>",
    addon: "Skript-Packet",
    examples: [
      {
        code: "send packet {_packet} to player",
        description: "만들어 둔 패킷을 보냅니다."
      },
      {
        code: "on join:\n  send packet {_titlePacket} to player",
        description: "접속할 때 패킷으로 연출합니다."
      },
      {
        code: "set {_packet} to a new play sound packet",
        description: "보낼 패킷을 새로 만듭니다."
      }
    ],
    keywords: ["패킷", "packet", "skript-packet", "연동", "protocollib"],
    versionNote: "ProtocolLib 플러그인이 함께 필요합니다. 서버와 클라이언트 버전이 다르면 다르게 보이거나 오류가 날 수 있습니다."
  },
  {
    id: "advancement-check",
    category: "condition",
    title: "advancement of player is granted",
    feeling: "플레이어가 그 발전 과제를 받았는지 확인해요. 아직이면 지급하는 식으로 업적 시스템을 만듭니다.",
    syntax: "[if] advancement <이름> of <플레이어> is [not] granted",
    addon: "Skript-Advancements",
    examples: [
      {
        code: 'if advancement "story/root" of player is not granted:\n  send "&7아직 발전 과제를 시작하지 않았습니다" to player',
        description: "아직 안 받았을 때 안내합니다."
      },
      {
        code: 'on break of diamond ore:\n  if advancement "story/mine_diamond" of player is granted:\n    give 1 diamond to player',
        description: "업적을 이미 달성한 사람에게 보너스를 줍니다."
      },
      {
        code: 'if advancement "story/mine_stone" of player is granted:\n  send "&a돌 캐기 업적을 달성했습니다" to player',
        description: "업적 달성 여부를 조건으로 씁니다."
      }
    ],
    keywords: ["발전 과제", "advancement", "업적", "skript-advancements", "조건"],
    versionNote: "발전 과제 이름은 `story/root`처럼 네임스페이스를 포함합니다. 서버에 없는 이름을 쓰면 조건이 항상 거짓이 됩니다."
  },
];
