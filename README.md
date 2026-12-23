# SkriptTool v2

Minecraft Skript를 **손으로 쓰면서 배우는** 데스크톱 에디터입니다.
AI가 코드를 대신 생성하지 않습니다. 대신 지금 쓴 코드가 **어떤 흐름으로 실행되는지**, 어디가 서버에 부담인지를 옆에서 짚어 줍니다.

## v2에서 달라진 점

- **다크 미니멀 기본 디자인** — VS Code를 흉내 낸 7개 탭·양옆 가득한 패널 구조를 버리고, 파일 트리 + 탭 + 에디터 + 접이식 진단 바 + 토글형 흐름 패널만 남겼습니다.
- **테마** — `Midnight Dark`(기본), `Deep Slate`, `Forest Charcoal`, `Clean Light`, `해변`, `밤바다`, `산속`, `벚꽃`, `노을`, `모노크롬` 프리셋과 배경/패널/강조색/텍스트/에디터 폰트를 직접 조절하는 커스텀 테마. 테마 카드를 누르면 **코드 미리보기**를 먼저 보여 주고, '이 테마 적용'을 눌러야 적용됩니다. 설정은 `localStorage`에 저장됩니다.
- **AI 코드 생성 제거** — `src/aiService.ts`와 외부 AI 호출을 삭제했습니다. 남은 도우미는 순수 정적 파서/분석기뿐입니다.
- **`@tool` 마커 폐기** — `@tool:inventory`, `@tool:send` 강제 마커와 ToolDock을 제거하고, 프로젝트 폴더의 `.sk` 파일을 자유롭게 손코딩하는 구조로 바꿨습니다.
- **프로젝트 폴더 & 멀티 탭** — Electron IPC로 폴더 열기 / `.sk` 트리 / 새 파일 생성 / 저장 / 다른 이름으로 저장. 브라우저 모드에서는 File System Access API, 그것도 없으면 인메모리 예제 워크스페이스로 동작합니다.
- **교육·최적화 진단** — 매 틱 반복, 짧은 주기의 `loop all players`, 반복문 안 `wait`, 전역/지역 변수, `rightclick` 같은 구버전 표기, 탭/스페이스 혼용을 실시간으로 표시합니다.
- **코드 흐름 인스펙터** — 현재 파일의 트리거(`on`, `command`, `function`, `every`)와 선택한 트리거의 실행 단계(이벤트 → 조건 → 반복 → 실행/변수)를 한국어로 보여 주고, 변수 사용을 지역/전역으로 나눠 요약합니다. 항목을 누르면 해당 줄로 이동합니다.
- **문법 위키 (v2.13)** — 코어 146개 · 애드온 42개, 모두 **188개 문법 · 574개 예문**. 코어(event·effect·condition·expression·structure)와 애드온 문법을 함께 담고, 항목마다 **지원 버전 범위 배지**(`MC 1.19.4+`, `Skript 2.10+`, `구형 전용`)와 **지금 프로젝트 버전·애드온 기준 실시간 호환 판정**(`✓ 현재 버전 호환` / `⚠ MC 1.20.5+ 필요` / `🔌 SkBee 필요 (미선택)`)이 붙습니다. 출처 필터(전체·코어·애드온, 애드온별 선택)와 **현재 버전 호환만** 토글로 필요한 문법만 골라 볼 수 있습니다.

## 시작 화면 · 프로젝트 · 확장 (v2.1)

### 시작 화면 (Launcher)
앱을 열면 에디터로 바로 들어가지 않고 Adobe Premiere/Photoshop 스타일의 시작 화면이 먼저 나옵니다.

- **새 프로젝트 만들기** — 이름 → 저장 위치 → Minecraft/Skript 버전 → 애드온 순서의 2단계 모달
- **프로젝트 열기** — `.skripttool.json`이 있으면 저장된 버전·애드온 환경을 그대로 불러옵니다
- **최근 프로젝트** — `localStorage`에 저장되며, 누르면 바로 열립니다 (경로가 사라졌으면 목록에서 자동 제거)
- **예제 워크스페이스로 둘러보기** — 버전·애드온 진단을 바로 볼 수 있는 메모리 프로젝트
- 에디터 상단바에서도 홈 / 새 프로젝트 / 확장으로 바로 이동할 수 있습니다.

### `.skripttool.json`
프로젝트 폴더의 설정 파일입니다. 파일 트리에는 표시되지 않습니다.

```json
{
  "configVersion": 1,
  "name": "서버 상점",
  "minecraftVersion": "1.21.4",
  "skriptVersion": "2.13.0",
  "addons": ["skbee", "skript-gui"],
  "createdAt": "2026-11-17T11:31:04.536Z",
  "updatedAt": "2026-11-17T11:31:15.266Z"
}
```

새 프로젝트는 `main.sk`와 이 파일을 함께 만들고, 버전이나 애드온이 바뀔 때마다 즉시 다시 저장합니다.
설정이 없는 폴더를 열면 기본값으로 열고 `.skripttool.json`을 새로 저장합니다.

커스텀 애드온을 추가하면 `customAddons`가 함께 저장됩니다. 이 키가 없는 예전 파일도 그대로 열립니다.

```json
{
  "configVersion": 1,
  "name": "네임태그 서버",
  "minecraftVersion": "1.21.4",
  "skriptVersion": "2.10.0",
  "addons": ["skripttool-nametag"],
  "customAddons": [
    {
      "id": "custom-skripttool-nametag",
      "name": "SkriptTool-NameTag",
      "version": "1.0.0",
      "description": "플레이어 머리 위 이름표를 바꿉니다.",
      "syntaxes": ["set nametag of %player% to %string%"],
      "source": "jar",
      "enabled": true
    }
  ],
  "createdAt": "2026-12-05T02:00:00.000Z",
  "updatedAt": "2026-12-05T02:00:00.000Z"
}
```

### 확장(애드온) 관리 (Ctrl/Cmd+E)
- 현재 프로젝트의 MC/Skript 버전과 호환되는 애드온만 추가할 수 있습니다. 비호환 애드온은 사유(지원 버전 범위)와 함께 흐리게 표시됩니다.
- 추가/제거는 즉시 `.skripttool.json`에 반영되고, 진단·자동완성·Monaco 빠른 수정이 같은 순간에 갱신됩니다.
- 모든 애드온 카드(새 프로젝트 모달 포함)에 **인게임 지원 버전** 배지(`인게임 MC 1.19.4 ~ 26.4+`)를 항상 표시합니다. 호환/비호환 모두 보입니다. 끝의 `+`는 그 드롭 이후의 26.x까지 지원한다는 뜻입니다.
- `skript-yaml`처럼 구버전 MC와 최신 MC를 같은 버전으로 커버하는 애드온에는 **`구버전~최신 지원`** 배지와 "같은 버전 하나로 구버전 MC 1.8 서버부터 최신 MC 26.4 서버까지 쓸 수 있습니다" 안내를 함께 보여 줍니다.
- **커스텀 애드온** — 카탈로그에 없는 애드온은 **커스텀 애드온 추가**로 직접 붙입니다. `.jar` 파일을 불러오면 안의 `plugin.yml`(또는 `paper-plugin.yml`)에서 이름·버전·설명·지원 구문(`skripttool-syntaxes`)을 읽어 채우고, 손으로 입력할 수도 있습니다. 커스텀 애드온은 카탈로그 애드온처럼 **켜기/끄기·수정·삭제**할 수 있고, 켜 둔 애드온의 지원 구문은 자동완성 후보가 됩니다.

### 공용 마크 리소스 라이브러리 (v2.3)
인게임 마크의 아이템·블록 텍스처를 **앱 공용 데이터 폴더에 버전별로 한 번만** 풀어 두고 모든 프로젝트가 재사용합니다. 프로젝트 폴더에는 아무것도 복사하지 않습니다.

- **저장 위치** — `<앱 데이터>/shared-mc-library/<버전>/textures/{item,block}/*.png` + `index.json`(버전·출처·텍스처 수·용량·생성 시각). Windows는 `%APPDATA%\SkriptTool\shared-mc-library`, macOS는 `~/Library/Application Support/SkriptTool/shared-mc-library` 아래입니다. 정확한 경로는 설정 화면에 표시됩니다.
- **자동 탐색 순서** — ① 설치된 마크의 `versions/<현재 프로젝트 MC 버전>/<버전>.jar` → ② 정확히 없으면 `versions/`의 최신 설치 버전 `.jar` → ③ `versions/`가 비어 있으면 `resourcepacks/`의 최신 팩(`.zip`/폴더). 테스트용으로 `SKRIPTTOOL_MC_HOME` 환경변수로 마크 경로를 바꿀 수 있습니다.
- **중복 방지** — 같은 버전 캐시가 `index.json`과 텍스처까지 온전하면 다시 풀지 않고 즉시 재사용합니다(UI에 `공용 캐시 재사용` 표시).
- **직접 선택** — 「리소스팩 / JAR 직접 선택」으로 `.jar`, 리소스팩 `.zip`, 압축을 푼 팩 폴더를 고를 수 있습니다. 고른 파일은 읽기만 합니다.
- **안전 추출** — `assets/minecraft/textures/item|block` 아래의 진짜 PNG만 저장하고, 절대 경로·`..`·드라이브 문자·비-PNG 파일은 건너뜁니다(Zip Slip 차단).
- **관리** — 설정 화면에서 버전별 목록·총 용량·저장 경로를 보고, 필요 없는 버전은 개별 삭제할 수 있습니다. 상단바 블록 아이콘, 상태바의 `공용 리소스 라이브러리`, 환경 팝오버에서 바로 열립니다.
- **브라우저 모드** — PC 폴더 접근이 필요하므로 Electron 전용입니다. 브라우저에서는 안내 문구만 보여 주고 다른 기능은 그대로 동작합니다.

### 자동완성·스니펫 (v2.4)
자동완성은 **프로젝트의 MC/Skript 버전과 활성 애드온을 그때그때 읽어서** 후보를 만듭니다. 확장을 추가하거나 버전을 바꾸면 에디터를 다시 열지 않아도 다음 자동완성부터 바로 반영됩니다.

- **버전에 맞는 표기 하나만** — `on damage`의 `damage cause of event`(2.8+) / `damage cause is`(2.8 미만), `on right click` / `on rightclick`(2.6 미만)처럼 표기가 갈리는 문법은 지금 Skript 버전 표기만 제안하고, 다른 버전 표기는 목록의 `detail`과 설명 패널에 "Skript 2.8.0 미만에서는 …" 식으로 함께 적습니다.
- **애드온 문법은 추가했을 때만** — `.skripttool.json`의 애드온이면서 지금 MC/Skript 조합과 호환될 때만 후보에 들어갑니다. 호환되지 않는 애드온은 자동완성에도 나오지 않습니다.
- **자리에 맞는 후보** — 들여쓰기 0에서는 `on`·`command`·`function`·`options` 같은 구조 스니펫만, 블록 안에서는 효과·조건·패턴 스니펫과 이 워크스페이스의 함수만 보입니다.
- **워크스페이스에서 이름 추출** — `function` 이름과 매개변수(탭스톱), `command /이름`, 지역 변수(지금 트리거의 것만), 전역/리스트 변수, `options:` 옵션을 열린 파일들에서 정적으로 뽑습니다. `{`를 치면 그 자리에서 실제로 쓸 수 있는 변수만, `{@`면 옵션만 나옵니다.
- **손코딩에 맞춘 삽입** — `on `을 친 뒤 `on join`을 고르면 앞의 `on`까지 지우고 넣고, 블록 안에서는 지금 들여쓰기에 맞춰 본문 줄을 다시 들여씁니다. `{`의 자동 닫힘 `}`가 이미 있으면 그것을 그대로 씁니다.
- **교육용 설명** — 모든 스니펫에 한국어 설명이 붙고, 함수·변수·옵션은 hover에서 정의된 파일과 줄까지 보여 줍니다.

### 문법 진단 색상
| 표시 | 의미 | 예 |
| --- | --- | --- |
| 빨간줄 (Error) | 기본 문법 오류 | `:` 누락, 괄호/중괄호/따옴표/`%` 짝 불일치, `command`의 `trigger:` 누락, 블록 안 들여쓰기 혼용 |
| 노란줄 (Warning) | 선택한 Skript 버전에서 폐기된 예전 문법 | `on rightclick`, `set action bar of ...`, `loop-entity`, `format slot`, `35:14` 같은 데이터 값(MC 1.13+) |
| 노란줄 (Warning) | 선택한 MC/Skript 버전보다 **나중에 생긴** 문법 | `switch`/`case`(Skript 2.10+), `display name of`(2.7+), `damage cause of event`(2.8+), `<#RRGGBB>`(MC 1.16+), `mace`(MC 1.21+), 디스플레이 엔티티(1.19.4+) |
| 노란줄 (Warning) | 프로젝트에 없는 애드온 전용 문법 | `nbt of`, `import ...`, `make gui slot`, `create a gui`, `open virtual`, `yaml value` … |
| 파란 힌트 (Hint) | 학습·최적화 팁 | `every tick` 부하, 넓은 `loop`, 반복문 안 `wait`, 전역 변수 |

애드온 문법 경고는 진단 바에서 **원클릭으로 그 애드온을 추가**하거나 Monaco 전구(빠른 수정)에서 바로 처리할 수 있습니다.

## v2.6 — 실사용 피드백 9가지

1. **Minecraft 26.x 지원** — `26.3`(Wilderness Bound), `26.2`, `26.1`이 버전 목록 맨 앞에 나옵니다. Skript 릴리스도 2.17.2(26.3 지원)까지 넣었고, 애드온 호환은 배열 나열 대신 **버전 범위**로 판정해 새 버전 라인이 나와도 26.3에서 호환이 그대로 보입니다.
2. **기본 키워드 자동완성** — `on`, `command`, `send`, `player`, `loop`, `set`, `if`, `else`, `trigger:`, `wait`, `broadcast`, `give`, `cancel event`, `stop`, `return`, `every`, `function`, `options`, `event-player`, `attacker`, `victim`, `loop-player` 같은 기본 키워드·표현식을 낱개 후보로 추가했습니다. 단어 앞부분만 쳐도 목록에 뜨고, 후보 생성이 실패해도 기본 키워드는 계속 나옵니다.
3. **튜토리얼 시각 안내** — 지금 해야 할 곳(에디터/검사 목록/다음 스텝 버튼)만 밝게 남기는 스포트라이트 오버레이와 플로팅 배지를 띄웁니다. 배지에는 지금 실패한 검사의 안내와 입력 예시가 나오고, 헤더에서 끄고 켤 수 있습니다.
4. **`Ctrl+I` = 도구 팔레트** — `player's inventory` 삽입 대신 시각 도구 팔레트를 엽니다. **상점·GUI 빌더**(줄 수·슬롯 격자·아이템·가격·동작 → `command`+`open chest inventory`+`on inventory click` 코드 실시간 미리보기), **명령어 빌더**, **이벤트 스타터**, **꾸미기(타이틀·액션바·보스바·사운드)** 탭이 있고, 만든 코드를 커서 자리에 한 번에 넣습니다. 예전 저장 단축키는 자동으로 옮겨 줍니다.
5. **코드 흐름 역할 이름** — `player`를 이벤트 문맥에 맞춰 `입장한 플레이어`, `퇴장한 플레이어`, `부활한 플레이어`, `블록을 캔 플레이어`, `명령어를 실행한 플레이어`처럼 바꿔 보여 줍니다. `victim`/`attacker`/`sender`, `loop all players` 안의 `loop-player`도 함께 바뀌고, 원래 코드(`(player)`)를 옆에 붙여 학습에 도움이 되게 했습니다.
6. **진단 메시지 정확성** — `on join`에서 콜론을 빼면 "`on join` — 이벤트 제목인데 줄 끝에 콜론(:)이 없습니다"처럼 **줄 번호·문제 구문·빠진 것**을 함께 보여 주고, `고치는 법`과 `예시`를 붙입니다. 같은 원인으로 아래 줄에 중복 오류를 만들지 않고, 진단 바에 문제가 된 실제 코드 줄도 함께 보입니다.
7. **자동저장 · 복구 선택** — 편집 내용을 1.2초 디바운스로 임시 저장하고, 저장하지 않고 닫았던 프로젝트를 다시 열면 **"가장 마지막 작성으로 돌아오기"** / **"저장된 위치로 돌아오기"**를 고를 수 있습니다. 그 사이 디스크 파일이 바뀌었으면 임시 저장본을 버려 남의 편집을 덮지 않습니다.
8. **선택 영역 색** — 선택·단어 강조·찾기·linked editing까지 Monaco의 선택 관련 색을 모두 테마의 강조색·글자색·에디터 배경에서 계산한 저채도(0.14~0.20) 색으로 바꿔, 테마를 바꾸면 선택 색도 함께 바뀝니다.
9. **테마 미리보기 · 새 프리셋** — 카드를 누르면 실제 Skript 코드가 그 테마 색으로 보이는 미리보기를 띄우고 '이 테마 적용'으로 확정합니다. **해변(연노랑·하늘·주황)**, **밤바다(짙은 파랑·검정·노랑)**, **산속(초록·연초록·갈색)**과 벚꽃·노을·모노크롬을 추가했습니다.

## v2.7 — Minecraft 26.x 전체 · 애드온 26.x 호환

1. **26.4까지 버전 목록** — `26.4`(Deep Freeze, 2026-12-08 출시), `26.3`, `26.2`, `26.1`이 목록 맨 앞에 나오고, **`26.x`(26 라인 전체)** 항목도 새로 넣었습니다. 버전 선택은 `2026년 라인 (26.x)` / `1.21.x 이하` 두 묶음으로 보여 줍니다.
2. **목록에 없는 26.n도 그대로** — `26.5`, `26.10`처럼 아직 목록에 없는 26 라인 버전이나 `26.x` 표기를 골라도 프로젝트가 만들어지고 `.skripttool.json`에 그대로 저장됩니다. `26.x`는 라인 전체를 뜻하므로 범위 판정에서 라인의 가장 낮은·높은 버전이 모두 들어올 때만 호환으로 봅니다(`max: 26.4`에 `26.x`는 들어가지 않음).
3. **Skript 릴리스 범위** — 2.17.2의 Minecraft 범위를 `1.21.5 ~ 27.0`으로 열어 26.4 이후 26.n 드롭까지 이어 쓰게 했습니다. 2.17.1·2.17.0도 릴리스 표에 넣었고, 26 라인을 지원하지 않는 옛 릴리스는 26.5 같은 버전에 붙지 않습니다.
4. **활성 애드온 10종 26.x 전체 호환** — SkBee, skript-gui, skript-reflect, skript-yaml, skript-db, Skript-Placeholders, Skript-Packet, Skript-Advancements, **DiSky(신규)**, SkQuery의 MC 상한을 `27.0`(26 라인 전체)으로 열었습니다. 26.1~26.4는 물론 `26.x`, `26.5`에서도 호환으로 표시되고, 인게임 표기도 `1.19.4 ~ 26.4+`처럼 범위와 맞췄습니다.
5. **구형 애드온은 그대로 차단** — TuSKe·Skellet·SkRayFall(`category: legacy`)은 마지막으로 동작한 판에서 끊어 26.x 어디에서도 추가되지 않습니다. 인게임 표기와 호환 범위가 어긋나는 애드온이 없는지 검증에서 확인합니다.
6. **카탈로그 정확도** — skript-db 2.0.0(1.21~26.3, Skript 2.14+), SkQuery 4.4.0, DiSky 5.0.0-b1(Skript 2.16.1+), skript-yaml 1.7.2, Skript-Placeholders 1.7.1, Skript-Advancements 1.6.3, Skript-Packet 3.0.0, skript-gui 1.4.0으로 최신 릴리스를 맞췄습니다.

## v2.8 — 커스텀 애드온 · 자체 지원 NameTag 플러그인

1. **커스텀 애드온** — 카탈로그 밖의 애드온을 확장 패널에서 직접 추가합니다. **`.jar` 불러오기**는 `fflate`로 ZIP을 열어 `plugin.yml`/`paper-plugin.yml`의 `name`·`version`·`description`·`commands`·`skripttool-syntaxes`를 읽습니다. 브라우저 파일 선택과 Electron 모두 같은 경로로 동작하고, 이름·버전·설명·지원 구문을 손으로 입력할 수도 있습니다.
2. **커스텀 애드온 저장·정규화** — `EnvironmentConfig.customAddons`(id·name·version·description·syntaxes·source·enabled)로 저장하고 `.skripttool.json`에 함께 기록합니다. 이 키가 없는 예전 파일은 빈 목록으로 읽어 그대로 열립니다. 추가·수정·삭제·토글은 순수 함수라 UI 없이도 검증합니다.
3. **자동완성·진단 연동** — 켜 둔 커스텀 애드온의 `syntaxes`가 에디터 자동완성 후보가 되고, `%player%`·`%string%` 자리는 탭으로 넘길 수 있는 칸으로 바뀝니다. 꺼 둔 커스텀 애드온의 구문을 쓰면 노란줄로 알려 줍니다.
4. **SkriptTool NameTag (자체 지원)** — 플레이어 머리 위 이름표를 바꾸는 자체 지원 플러그인을 카탈로그에 넣고 `1.19.4 ~ 26.4+` 전체 호환으로 표시했습니다. `set nametag of/prefix/suffix`, `reset`, `hide`, `show`, `nametag of` 7개 문법의 스니펫·자동완성·진단 규칙을 제공하고, 도구 팔레트 **꾸미기** 탭에 **머리 위 이름표** 예시를 추가했습니다.
5. **실제 서버용 Java 플러그인 소스** — `plugins/skripttool-nametag/`에 Paper + Skript 애드온 프로젝트(Gradle Kotlin DSL, `plugin.yml`, TextDisplay + 스코어보드 팀 매니저, Skript Effect/Expression 7종, README)를 넣었습니다. PC에서 `gradle build`로 `.jar`를 만들어 서버에 넣거나, 그 jar를 SkriptTool 커스텀 애드온으로 불러와 테스트할 수 있습니다.

## v2.9 — 에드온 설명 · 서버 plugins 폴더 · RCON 리로드

1. **확장 카드에 설명 붙임** — 확장 패널의 모든 카드에 **설명**(기본은 접힘)을 달았습니다. 펼치면 ① 기능 요약 문장 ② **대표 구문과 용도**(스니펫의 한 줄 요약 + 자세한 설명) ③ **주의사항**이 나옵니다. 주의사항은 카탈로그의 `notes`와 함께 설치해야 하는 플러그인, 구형 애드온 경고, 인게임 지원 범위를 함께 조합합니다. NameTag 카드는 *TextDisplay(1.19.4+) + 스코어보드 팀 기반*이라는 점과 jar를 서버에 넣어야 한다는 점을 알려 줍니다. 검색은 이 설명·주의사항 문구까지 찾습니다.
2. **서버 `plugins` 폴더를 그대로 워크스페이스로** — `프로젝트 열기`/`새 프로젝트`에서 **일반 스크립트 폴더 또는 서버 plugins 폴더**를 고를 수 있습니다. 고른 폴더가 `plugins`(또는 그 안의 `Skript/scripts`, 서버 폴더)이면 `plugins/Skript/scripts`의 `.sk`를 스크립트 목록으로 읽고 편집·저장하며, `.skripttool.json`도 그 폴더에 둡니다. 이미 있는 `.sk`는 지우지 않고, `Skript/scripts`가 아직 없으면 첫 파일을 만들 때 경로를 만들어 줍니다. 일반 폴더는 예전과 100% 같게 동작합니다(레이아웃 `kind: "scripts"`).
3. **plugins 폴더의 애드온 감지** — plugins 폴더를 열면 확장 패널에 **서버 plugins 폴더** 구역이 생깁니다. `jar 목록 읽기`는 jar를 풀지 않고 `plugin.yml`/`paper-plugin.yml`만 읽어 이름·버전·설명·`depend`·`skripttool-syntaxes`를 보여 주고, 하나씩 또는 **모두 가져오기**로 이 프로젝트의 커스텀 애드온으로 넣습니다(서버 설정은 바뀌지 않습니다).
4. **🔄 리로드 → RCON `sk reload`** — 에디터 탭 바의 **리로드** 버튼이 미저장 변경을 먼저 저장한 뒤, **순수 Node `net` 기반 RCON 클라이언트**로 `sk reload <파일명>`(또는 옵션에서 `sk reload all`)을 보냅니다. 서버 콘솔 응답은 색상 코드를 지워 탭 바 아래 배너에 그대로 보여 주고, 실패하면 이유와 함께 설정을 열 수 있습니다.
5. **RCON 설정 · 비밀번호 분리 보관** — 호스트(기본 `127.0.0.1`)·포트(기본 `25575`)·비밀번호 입력과 **연결 테스트**, 그리고 **server.properties 의 비밀번호 불러오기**를 제공합니다. 호스트·포트만 `.skripttool.json`에 저장하고, **비밀번호는 앱 userData의 `rcon-secrets.json`에 Electron `safeStorage`(OS 키체인)로 암호화**해 보관합니다(파일 권한 0600, Git에 남지 않음). 서버 `plugins` 폴더를 열었다면 상위 `server.properties`의 `enable-rcon`·`rcon.port`·`rcon.password` 상태를 읽어 켜는 방법을 안내합니다.

## v2.10 — 버그 점검·수정 (리로드 경로 · RCON 응답 · 전환 안전장치)

1. **하위 폴더 스크립트 리로드** — `sk reload` 에 파일 이름만 보내던 문제를 고쳤습니다. Skript 의 스크립트 이름은 `scripts` 기준 상대 경로이므로 `gui/shop.sk` 는 `sk reload gui/shop` 으로 보냅니다(절대 경로·`..` 는 파일 이름만). 하위 폴더 파일이 엉뚱한 스크립트를 리로드하거나 "찾을 수 없다"로 실패하던 문제가 사라집니다.
2. **RCON 응답 처리** — 소켓 오류를 삼켜 **빈 응답이 성공으로 보이던** 문제, 응답이 전혀 없을 때 **"인증 실패"로 잘못 안내하던** 문제를 고쳤습니다. 이제 연결 끊김·응답 없음(시간 초과)을 구분해 알려 줍니다. 닫을 때 남아 있던 타이머도 정리합니다.
3. **RCON 비밀번호 보관 일관성** — 다른 PC 로 옮겼거나 OS 키체인을 쓸 수 없어 **복호화할 수 없는 항목**을 "저장된 비밀번호 있음"으로 보지 않습니다(엉뚱한 값으로 인증을 시도하지 않음).
4. **RCON 설정 입력 검증** — 호스트가 비었거나 포트가 1~65535 밖이면 기본값으로 조용히 저장하지 않고 무엇을 고쳐야 하는지 알려 줍니다.
5. **프로젝트 전환 안전장치** — 전환 직전 편집 내용을 임시 저장하고, 새 파일을 읽지 못해도 **이전 프로젝트 탭이 새 워크스페이스에 남지 않게** 탭을 먼저 비웁니다(남아 있으면 저장이 엉뚱한 파일에 쓰입니다). **모두 저장 후 이동**은 저장에 실패하면 홈으로 나가지 않습니다.
6. **다른 이름으로 저장 뒤 리로드 대상** — 저장으로 파일 위치가 바뀌면 탭의 상대 경로도 새 파일 기준으로 맞춥니다.
7. **NameTag 플러그인** — `hide` 가 바닐라 이름표를 함께 숨기지 않던 문제, 오프라인 플레이어 `reset` 이 스코어보드 팀을 남기던 문제, `/skripttoolnametag reload` 가 켜 둔 이름표를 지우던 문제, `nametag of` 표현식이 null 을 돌려주던 문제를 고쳤습니다.
8. **단축키 안내** — "다른 이름으로 저장" 안내를 실제 키(**Ctrl/Cmd+Alt+S**)로 고쳤습니다(Ctrl+Shift+S 는 `send` 코드 삽입 프리셋).

검증: `tsc` · `tsc -p electron` · `npm run build` · `verify:completion` **664/664 통과** (실제 소켓으로 RCON 인증·분할 응답·타임아웃·연결 끊김까지 확인하는 회귀 검사 포함).

## v2.11 — 자동완성 전수 보강 · 버전별 문법 검사 · 친절한 UI

1. **자동완성 문법 전수 점검** — 실제 손코딩에서 자주 쓰는데 빠져 있던 문법을 채웠습니다. 이벤트(`on pickup`·`on drop`·`on move`·`on flight toggle`·`on gamemode change`·`on world change`·`on level change`·`on projectile hit`·`on tame`·`on breed`·`on fish`·`on bed enter`·`on portal`·`on command`·`on script load`·`every X seconds/minutes/tick`), 구조(`options:`·인자를 받는 `command`·`chance of X%:`·`switch`), 조건(`is set`/`is not set`·크기 비교·`is between`·`is not`·`is sneaking`·`is flying`·게임모드·블록 검사), 효과(`set block`·`set (display) name`·`set lore`·`clear`·`apply` 포션·`spawn`·`explode`·`ignite`/`extinguish`·`drop`·`strike lightning`·`kick`/`ban`·`send title`·`hide bossbar`·`execute player command`), 표현식(`player's uuid/world/gamemode/food level/level/tool`·`event-item/location/entity`·`clicked slot/item`·`cursor item`·`block at`·`target block`·`players in radius`·`random number`·`size of`·`difference between`·`loop-index`·`damage cause`·`projectile`/`shooter`)까지 키워드 **129개**(기존 56개에서 +73개, 코어 스니펫 49개와 별도)로 늘렸습니다. 모두 한국어 한 줄 설명·설명 패널·한글 검색어를 갖습니다.
2. **버전에 맞는 표기 하나만** — `damage cause of event`(2.8+)/`damage cause`, `set display name of`(2.7+)/`set name of` 처럼 표기가 갈리는 문법은 키워드도 버전별 표기를 나눠, 고른 Skript 버전 표기만 후보로 나오고 다른 표기는 설명에 안내됩니다. `loop-entity`는 2.7 이상 프로젝트에서 후보에서 빠집니다(진단이 `loop-value`를 권합니다).
3. **버전별 문법 검사(신문법)** — 선택한 버전보다 **나중에 생긴** 문법을 줄 단위로 잡습니다: `switch`/`case`(2.10+), `display name of`(2.7+), `damage cause of event`(2.8+), MiniMessage(2.11+), `<#RRGGBB>`(2.6+·MC1.16+), 네더라이트(1.16+), 메이스·시련 생성기(1.21+), 디스플레이 엔티티(1.19.4+), 구리 장비(1.21.9+). 진단에는 **지금 버전 · 필요한 버전 · 지금 쓸 수 있는 대안 · 예시**가 함께 붙습니다.
4. **버전별 문법 검사(옛 표기)** — `on rightclick`, `format slot`, `loop-entity`, `set action bar of`, `damage cause is` 에 더해 **MC 쪽에서 바뀐 표기**를 새로 잡습니다: `random.levelup` 같은 옛 소리 이름(1.9+), `35:14` 데이터 값(1.13+), 게임모드 숫자 비교(1.13+), `grass` 아이템 이름(1.13+).
5. **오탕 방지 설계** — 문자열·주석을 지운 코드에만 규칙을 적용하고(색상 코드·소리 이름처럼 문자열 안 문법은 따로 처리), `26.x` 같은 라인 표기는 라인 최하단으로 보수적으로 판정합니다. 최신 버전의 정상 코드·구버전 기본 코드에서 버전 진단이 0건인지 회귀 검사로 확인합니다.
6. **환경 메뉴의 문법 안내** — MC·Skript 를 고르는 팝오버에 "이 조합에서 쓸 수 있는 문법"과 "버전을 올리면 쓸 수 있는 문법 + 필요한 버전"을 배지로 보여 주고, 각 선택지가 무엇을 정하는지 설명을 붙였습니다.
7. **친절한 UI** — ① 상단·런처·상태줄에서 열리는 **도움말 창**(3분 시작 가이드 · 진단 색 읽는 법 · 지금 쓰는 단축키 · 막혔을 때 해결), ② 진단 바의 **종류별 필터와 색 범례**, 진단이 없을 때 "무엇을 검사했는지" 안내, ③ 탭 바·상태줄의 **저장됨/수정됨 배지**(누르면 바로 저장), ④ 빈 폴더·빈 검색·트리거 없는 파일의 **다음 할 일 안내**, ⑤ 흐름 패널 첫 안내와 파일 트리 버튼 툴팁을 다듬었습니다.

검증: `tsc` · `tsc -p electron` · `npm run build` · `verify:completion` **735/735 통과** (자동완성 문법 전수·버전 진단 오탕·UI 문구 회귀 검사 71개 추가).

## v2.12 — 문법 위키 (event · effect · condition · expression · structure)

1. **문법 위키** — 코드를 쓰면서 바로 옆에서 찾아보는 사전입니다. 문법을 **event(이벤트)·effect(효과)·condition(조건)·expression(표현식)·structure(구조)** 다섯 갈래로 나누고, 항목마다 ① 어떤 느낌인지 한눈에 들어오는 설명 ② 문법 패턴 ③ **예문 최대 5개**(코드 + 한 줄 설명) ④ 한국어·영어 검색 태그 ⑤ 버전 차이 안내를 담았습니다. **74개 문법 · 232개 예문**. 예를 들어 `on rightclick` 항목에는 `on rightclick:`(우클릭을 눌렀을 때 발동), `on rightclick with diamond:`(다이아를 들고 우클릭을 누를 시), `on rightclick on anvil:`(모루에 우클릭을 할 시), 아이템+블록 조합, 우클릭을 막는 예문까지 5개가 들어 있습니다.
2. **어디서 열리나** — ① 에디터 오른쪽 패널의 **`코드 흐름` | `문법 위키` 탭**, ② 상단 툴바의 **책(BookOpen) 버튼**, ③ 상태줄의 **📖 문법 위키**, ④ 시작 화면의 **문법 위키** 카드(읽기 전용 모달). 에디터에서 파일을 열지 않아도 위키는 볼 수 있습니다.
3. **찾기** — 검색창에 문법 이름(`on join`)·한국어 뜻(`우클릭`, `메시지`, `아이템`, `텔레포트`)·태그를 치면 즉시 걸러지고, 여러 낱말은 모두 들어 있는 항목만 남습니다. 카테고리 탭(`전체` / Event / Effect / Condition / Expression / Structure)에는 항목 수가 붙고, 각 카테고리 머리에 그 갈래가 무엇인지 한 줄 설명이 나옵니다. 결과가 없으면 무엇으로 찾으면 되는지 예시 검색어를 보여 줍니다.
4. **바로 쓰기** — 문법과 예문마다 **복사**와 **에디터에 삽입** 버튼이 있습니다. 삽입은 그 순간 커서가 있는 자리에 코드를 넣고(여러 줄은 지금 들여쓰기에 맞춰 붙습니다) 상태줄에 결과를 알려 줍니다. 시작 화면처럼 에디터가 없을 때는 복사만 보입니다.
5. **테마 대응·검증** — 색은 전부 `useTheme()` 의 CSS 변수(`--surface`·`--border`·`--accent-soft` 등)만 쓰므로 다크·라이트·커스텀 테마 어디서나 같은 모양입니다. `verify:completion` 에 위키 데이터 무결성(id 중복·필수 필드·예문 1~5개), 카테고리별 최소 수록량, 검색 동작, 패널·툴바·런처·모달 진입 경로, 버전 확인을 넣어 **회귀 검사**로 고정했습니다.

검증: `tsc` · `tsc -p electron` · `npm run build` · `verify:completion` **786/786 통과** (위키 데이터 무결성·카테고리별 수록량·검색 동작·UI 진입 경로 회귀 검사 51개 추가).

## v2.13 — 문법 위키 확장 · 버전 호환 체크 · 애드온 문법

1. **코어 문법 대폭 확장 (74 → 146개)** — 실전에서 자주 쓰는 문법을 갈래별로 채웠습니다. 이벤트는 `on portal`·`on consume`·`on craft`·`on shoot`·`on projectile hit`·`on weather change`·`on command`·`on explode`·`on target`·`on tame`·`on sneak toggle`·`on sprint toggle`·`on world change`·`on inventory open/close`·`on tool change`, 효과는 `spawn`·`drop`·`strike lightning`·`push`·`kick`·`ban`·`apply potion effect`·`create explosion`·`set slot`·`execute command`·`play sound`·`stop sound`·`feed`·`ignite`, 조건은 `is flying`·`is on ground`·`is in water`·`is burning`·`has cooldown`·`can hold`·`is sleeping`·`is sprinting`·`is valid`·`is within radius`, 표현식은 `world`·`target block`·`block above/below`·`all players`·`offline player`·`max health`·`food level`·`level`·`level progress`·`now`·`difference between`·`colored/uncolored`·`length of`·`split`·`location of`·`distance between`·헥스 색상·MiniMessage, 구조는 `on script unload`·`local function`·`return`·`continue`·`stop/exit`·`every ... in world`·`catch runtime errors`입니다. 항목마다 느낌 설명·문법 표기·예문 1~5개·태그·버전 안내를 그대로 갖췄습니다.
2. **애드온 문법 42개** — 카탈로그(`src/catalog/addons.ts`)의 실제 애드온과 이름·문법을 맞춰 담았습니다. **SkriptTool NameTag**(`set nametag`·접두사·접미사·`reset`·`hide/show`·`nametag of`), **SkBee**(`nbt of`·`set nbt`·스코어보드·보스바·탭리스트·`register shaped recipe`·`virtual chest inventory`·`bound`·item component), **skript-gui**(`create a gui`·`make gui slot`·`open last gui`·클릭 처리), **SkQuery**(`format slot`·`open virtual chest inventory`·`evaluate`·`unstealable`), **skript-yaml**(`load yaml`·`yaml value`·`save yaml`·경로 확인), **skript-db**(`execute query`·비동기 쿼리), **DiSky**(봇 로그인·`slash command`·`post`·embed·메시지 이벤트), **Skript-Placeholders**, **skript-reflect**, **Skript-Packet**, **Skript-Advancements**, 그리고 구형 **SkRayFall·Skellett·TuSKe**의 대표 문법과 "지금은 이렇게 대신 쓰세요" 안내입니다.
3. **버전 호환성 체크** — `WikiEntry.compatibility`(`minecraft`/`skript`의 `min`·`max`, `legacy`)를 새로 두고, `src/wiki/compatibility.ts`가 카탈로그와 **같은 판정 함수**(`inVersionSpec`·`compareVersions`)로 판정합니다. 애드온 문법은 그 애드온의 호환 범위를 물려받고(예: DiSky는 MC 1.21.5+·Skript 2.16.1+), 항목별로 더 좁힌 범위만 따로 적을 수 있습니다(예: item component는 MC 1.20.5+). 각 항목에는 ① **지원 버전 범위 배지**(`MC 1.19.4+`·`Skript 2.10+`·`구형 전용`) ② **실시간 판정**(`✓ 현재 버전 호환` / `⚠ MC 1.20.5+ 필요` / `⚠ 구형(1.21.2 미만) 권장` / `🔌 SkBee 필요 (미선택)`) ③ 펼치면 **왜 안 되는지**와 지금 버전에서 어떻게 쓰면 되는지가 함께 나옵니다.
4. **필터** — **출처 필터**(`전체` / `코어` / `애드온`, 애드온을 고르면 그 애드온 문법만), **현재 버전 호환만** 토글(켜면 지금 프로젝트 MC/Skript에 맞는 문법만), 검색·카테고리 탭과 함께 조합됩니다. 판정 기준은 화면 위에 `판정 기준 · 현재 프로젝트 · MC 1.21.4 · Skript 2.10.0 · 애드온 2개`처럼 적히고 호환/주의/애드온 필요 개수를 함께 보여 줍니다.
5. **어디서 판정하나** — `App.tsx`가 지금 프로젝트의 `minecraftVersion`·`skriptVersion`·`addons`(+켜 둔 커스텀 애드온 이름)을 `WikiPanel`·`WikiDialog`로 넘기고, 시작 화면(`LauncherScreen`)은 프로젝트가 없으므로 **런처 기본값(최신 MC·Skript)** 을 기준으로 넘깁니다. 기준이 없으면 판정 없이 지원 범위 배지만 보여 주고, 호환 필터는 비활성됩니다.
6. **skript-yaml 표기 통일** — 자동완성 스니펫이 `yaml value "경로" of file "cfg"` 처럼 공식 문법에 없는 `file` 키워드를 넣어 주던 것을, 공식 문법이자 위키 표기인 `yaml value "경로" of "cfg"`로 바꿨습니다. 뒤의 `"cfg"` 는 파일 경로가 아니라 `load yaml ... as "cfg"` 로 정한 **이름(id)** 입니다. 값 읽기·쓰기 스니펫 설명, 애드온 카탈로그 대표 예문(`of {_file}` → `of "cfg"`), 진단 안내 문구도 같은 표기로 맞추고, 스니펫·예문이 다시 `file` 표기로 돌아가지 않는지 검증에 4개 검사를 넣었습니다.

7. **검증** — `verify:completion` 에 ① 수록량(코어 110+·애드온 35+, 카테고리별 최소) ② 애드온 이름↔카탈로그 일치 ③ 요구 문법 72종 존재 ④ 호환 판정 16가지(애드온 미선택·커스텀 애드온 이름·버전 부족·구형 경고·기준 없음 등) ⑤ 출처·애드온별·호환만 필터 ⑥ `versionSyntax` 규칙과 위키 `compatibility` 최소 버전 일치 ⑦ 화면 연결(App·런처·패널·모달·CSS) ⑧ **`react-dom/server` 렌더 스모크**(확장된 위키 UI가 예외 없이 그려지는지, 애드온 유무에 따라 배지가 바뀌는지)를 회귀 검사로 넣었습니다.

검증: `tsc` · `tsc -p electron` · `npm run build` · `verify:completion` **849/849 통과** (위키 확장·호환 판정·애드온 문법·렌더 스모크 회귀 검사 59개 + skript-yaml 표기 회귀 검사 4개 추가).

## v2.13.1 — 자동완성 목록 · 튜토리얼 문구 · 설명 축약 · 설치 파일 안내

1. **타자 칠 때 자동완성 목록이 뜨지 않던 문제 수정 (최우선)** — 원인은 Monaco 를 `editor.api` 만 불러온 것이었습니다. 편집 기능 묶음(`editor.all`)이 빠져 있어 자동완성 **목록을 띄우는 컨트롤러(SuggestController)와 위젯 CSS·아이콘이 번들에 아예 없었습니다**(빌드 산출물에 `suggest-widget` 문자열 0개). `src/editor/monacoSetup.ts` 가 `editor.all.js` 를 함께 불러오도록 고쳐 `on `·`send `·`if ` 처럼 타자 칠 때 목록이 자동으로 뜨고, `Ctrl+Space` 로 직접 띄우기·설명 패널·Tab 자리 이동도 동작합니다.
2. **변수 후보가 목록에서 사라지던 문제 수정** — 후보의 교체 범위가 `{` 부터 시작할 때 `filterText` 에 `{`·`_` 가 없어 Monaco 필터가 전부 걸러 냈습니다(`{`, `{_`, `{@`, `{@p` 에서 후보 0개). 변수·옵션·템플릿 후보의 `filterText` 를 실제 라벨(`{_welcome}`·`{@prefix}`)까지 포함하도록 고쳐, 변수 이름을 치는 도중에도 목록이 유지됩니다. 지금 치고 있는 이름 하나만 보고 잡힌 `{_wel}` 같은 자기 자신 후보도 제외했습니다.
3. **튜토리얼·도움말 표기 오류 수정** — 튜토리얼 힌트의 `else if slot is ...` → `else if event-slot is ...`, 도움말의 `폴더 열기` → `프로젝트 열기`, `상단 리로드` → `탭 줄 오른쪽 리로드`, `상단 MC·Skript 버튼` → `상단 가운데 버전 버튼`, RCON 설정을 여는 위치(`🔄 RCON`) 안내, 시작 화면 단축키 `Ctrl+N 새 파일` → `새 프로젝트`·`Ctrl+E 확장` → `Ctrl+, 설정`. 튜토리얼 첫 화면에는 자동완성 받는 법(↑/↓ · Enter/Tab)과 검사→다음 스텝 흐름을 단계별로 적었습니다.
4. **긴 설명 축약** — 튜토리얼 개념 설명 8스텝을 문단당 1~2문장(평균 114자 → 90자 이하)으로 줄이고, 자동완성 변수·옵션·함수 설명, 진단 고치는 법 문구, 위키 느낌 설명의 장황한 문장을 핵심만 남겼습니다.
5. **설치 파일(.exe) 안내 강화** — `npm run dist:win`(= `install-exe`)을 추가해 빌드가 끝나면 **어떤 .exe 가 어디에 생겼는지 절대 경로·용량까지 출력**합니다(`scripts/print-installer.mjs`). README·도움말에도 "`npm run dist` 는 설치 파일을 만들고, 결과는 `release/SkriptTool-Setup-2.13.1.exe`" 를 명시했습니다. `artifactName` 규칙은 그대로라 자동 업데이트 `latest.yml` 과 호환됩니다.
6. **`No published versions on GitHub` 경고 제거** — 아직 GitHub Releases 가 없을 때 electron-updater 가 내는 오류(`No published versions on GitHub`, `Cannot parse releases feed`, 404)를 첫 릴리스 전의 정상 상태로 판별해, 오른쪽 위 빨간 오류 배너 대신 조용한 `not-available` 상태로 처리합니다. 사용자가 직접 "업데이트 확인"을 누른 경우에만 "지금이 최신 상태예요" 안내가 한 번 뜹니다.

검증: `tsc` · `tsc -p electron` · `npm run build` · `verify:completion` 전부 통과.

## v2.14 — 서버 폴더 자동 연결 · 드래그 선택 색 · `:` 뒤 자동완성 · 튜토리얼 가독성

1. **마크 서버 폴더를 그냥 열면 알아서 연결** — `plugins` 폴더가 아니라 **서버 폴더(구동기)** 나 `start.bat` 을 골라도 됩니다. `server.properties`·`eula.txt`·`start.bat`/`start.sh`/`run.bat`·`server.jar`/`paper-*.jar`·`plugins`·`world`/`logs` 같은 신호로 서버 루트를 판단하고, `plugins/Skript/scripts`(대소문자 무시)를 스크립트 폴더로 자동 매핑합니다. `plugins` 폴더가 아직 없으면 새 파일을 만들 때 경로를 만들어 줍니다. 일반 `scripts` 폴더는 예전과 100% 같게 동작합니다.
2. **`plugins/*.jar` → 애드온 자동 추가** — 서버 `plugins` 의 jar 를 읽어 카탈로그 애드온(SkBee, skript-gui, SkQuery, skript-yaml, skript-db, DiSky, Skript-Reflect, Placeholders, Packet, Advancements, SkRayFall, Skellet, TuSKe, SkriptTool NameTag)과 매칭합니다. `plugin.yml` 이 없어도 파일 이름으로 찾고, **Skript 본체는 제외**합니다. 지금 버전과 호환되는 것만 켜고, 호환되지 않는 것은 이유와 함께 알려 줍니다. 이미 켜 둔 애드온은 끄지 않습니다.
3. **버전 자동 감지** — `version_history.json`(예: `git-Paper-196 (MC: 1.21.4)`) → `logs/latest.log`(`Starting minecraft server version 1.21.4`) → 구동기 jar 이름 순서로 Minecraft 버전을, `plugins` 의 Skript jar 에서 Skript 버전을 읽어 프로젝트에 반영합니다. 목록에 없는 버전(예: `1.21.6`)은 가까운 아래 버전(`1.21.5`)으로 맞추고 그 사실을 알려 줍니다.
4. **`server.properties` RCON 자동 설정** — `enable-rcon=false` 이거나 `rcon.password` 가 비어 있으면 **자동으로 `enable-rcon=true` · `rcon.port=25575`(없을 때만) · 무작위 20자 비밀번호**를 씁니다. 주석·다른 속성·줄 순서·CRLF 줄바꿈·BOM 은 그대로 두고 바뀌는 키만 고치며, 쓰기 전 원본은 `server.properties.skripttool-backup` 으로 남깁니다(임시 파일 → 이름 바꾸기로 중간 실패에도 원본 보존). 비밀번호는 main 프로세스가 `safeStorage` 에 바로 저장하고 **렌더러로 보내지 않습니다**. 설정하면 화면에 “**server.properties에 RCON을 자동 설정했습니다. 마크 서버를 한 번 재시작하면 리로드가 바로 동작합니다.**” 안내가 뜹니다. 이미 켜져 있으면 그 포트·비밀번호로 자동 연결합니다.
5. **드래그(텍스트 선택) 색이 계속 빨강이던 진짜 원인 수정** — Monaco 테마의 색은 `Color.fromHex` → `parseHex` 로만 읽고, `#rgb/#rrggbb/#rrggbbaa` 가 아니면 **빨강(`#FF0000`)** 으로 떨어집니다. v2.6 에서 넣은 `rgba(...)` 값들이 그래서 전부 빨강으로 칠해지고 있었습니다. Monaco 에 넘기는 색을 모두 **hex8(`#rrggbbaa`)** 로 바꾸고(`monacoColor` 안전 변환 포함), 테마마다 `colors.selection` 을 두어 프리셋별 자연스러운 선택 색을 씁니다. 설정의 **커스텀 테마 → 드래그 선택 색**에서 직접 고를 수 있고, 바꾸면 Monaco 와 일반 텍스트 `::selection` 에 즉시 반영됩니다. 테마 색이 전부 hex 인지 검증이 확인합니다.
6. **`:` 뒤에서는 자동완성이 Enter 를 가로채지 않음** — `on join:` · `command /상점:` · `if ...:` · `else:` · `loop ...:` 처럼 블록을 여는 `:` 뒤에서는 자동완성 목록이 뜨지 않아 Enter 가 그대로 줄바꿈입니다. **함수는 예외**로, `function heal(p: ` 처럼 매개변수 타입이나 `:: boolean` 반환형을 적는 자리에서는 목록이 그대로 뜹니다(`Ctrl+Space` 로 직접 부를 때도 동작). 자동완성이 Enter 를 삼켜 한 줄을 더 쳐야 통과하던 문제도 함께 사라집니다.
7. **튜토리얼·도움말 가독성** — 설명 문단을 한 문장 안(90자 이하)으로 줄이고, `**굵게**`(핵심 행동)와 `` `코드` ``(문법·명령)를 실제 굵은 글자·코드 칩으로 그리는 인라인 강조 렌더러를 넣었습니다. 튜토리얼에는 스텝마다 **“줄마다 하는 일”** 을 붙여 그 줄이 마크 서버에서 무엇을 하는지 한 줄로 알려 줍니다.
8. **튜토리얼 통과 판정 버그 수정** — 목표 코드만 정확히 쓰면(마지막 줄에 줄바꿈이 없어도) 바로 통과합니다. 블록 안에 주석 한 줄만 있어도 구조 스텝은 통과하고, Enter 로 생긴 빈 줄·CRLF 로 저장된 코드도 같은 결과입니다. 자동 들여쓰기 규칙이 빈 줄마다 들여쓰기를 지우던 문제(`decreaseIndentPattern: /^\s*$/`)도 고쳐, Enter 후 코드가 블록 밖으로 나가지 않습니다.

검증: `tsc` · `tsc -p electron` · `npm run build` · `verify:completion` **1000/1000 통과**.

## v2.14.1 — 상단바 테마 연동 · 업데이트 팝업

1. **창 위쪽 하얀 띠 제거 — 타이틀바와 메뉴바가 테마를 따라갑니다** — Windows 는 OS 기본 타이틀바와 네이티브 메뉴(`Menu.setApplicationMenu`)를 OS 테마(흰색)로 그려서, 앱 다크/커스텀 테마와 어긋났습니다. 창을 **`titleBarStyle: "hidden"` + `titleBarOverlay`**(높이 34, 배경·기호 색 지정)로 만들고, 앱이 직접 그리는 커스텀 타이틀바(`src/ui/TitleBar.tsx`)를 상단에 두었습니다. 테마가 바뀔 때마다 렌더러가 `theme:updateChrome` IPC 로 현재 표면색·글자색을 보내 `win.setTitleBarOverlay()` 로 최소화·최대화·닫기 버튼 색까지 즉시 바뀝니다(지원하지 않는 플랫폼·구버전에서는 조용히 건너뜁니다).
2. **메뉴는 앱 안에서 그립니다 (파일 · 편집 · 보기 · 도움말)** — 네이티브 메뉴 띠를 Windows 에서 걷어내고(맥은 시스템 메뉴바 유지), 같은 항목을 타이틀바 안 드롭다운 메뉴로 옮겼습니다. 메뉴 정의는 `src/menu/menuModel.ts` 한 곳에 모았고, 창 이동(`-webkit-app-region: drag`)과 버튼(`no-drag`) 영역을 구분했습니다. 항목과 단축키는 예전 그대로입니다 — 새 프로젝트·프로젝트 열기·새 파일·저장·다른 이름으로 저장·종료 / 실행 취소·다시 실행·잘라내기·복사·붙여넣기·모두 선택 / 사이드바·코드 흐름·튜토리얼·설정·개발자 도구 / 업데이트 확인. 편집·개발자 도구·종료는 `menu:exec` IPC 로 main 이 `webContents` 에 실행합니다. 네이티브 메뉴가 사라진 뒤 비던 `Ctrl+Shift+N`·`Ctrl+Shift+T`·`Ctrl+,` 는 렌더러가 직접 받습니다.
3. **앱을 켰을 때 “새 버전이 출시되었어요” 팝업** — 예전에는 새 버전을 찾으면 오른쪽 위 배너만 떴고, 눌러야 다운로드가 시작됐습니다. 이제는 **팝업으로 먼저 물어봅니다**: 제목 “새 버전이 출시되었어요”, 현재 버전 → 새 버전, 릴리스 노트, 버튼 **`업데이트` · `나중에`**. `autoDownload = false` 라서 `업데이트`를 누르기 전에는 아무것도 내려받지 않습니다. 누르면 같은 팝업에서 진행률(%)을 보여 주고, 다 받으면 “설치 준비가 끝났어요” + **지금 재시작해서 설치**로 이어집니다. `나중에`를 누르면 이번 실행에서는 다시 뜨지 않고, 타이틀바의 **새 버전 배지**로 언제든 다시 열 수 있습니다. (상태 기계: `src/updates/updatePromptState.ts`)

검증: `tsc` · `tsc -p electron` · `npm run build` · `verify:completion` **1090/1090 통과** (41~43번: 메뉴 정의·단축키 매칭·타이틀바 배선, 업데이트 팝업 상태 기계, 실제 렌더링).

## v2.15 — 원격 방 (A컴 호스팅 · 방 코드 입장)

정우님 요구: "A컴퓨터에서 방을 파고 폴더를 지정하면 B컴퓨터나 C컴퓨터에서 해당 방을 접속하고 그 워크스페이스에서 작업이 가능". 별도 서버 설치 없이 **앱이 직접 방 서버가 되는** 방식입니다. 외부 패키지는 넣지 않고 Node 표준 `http`·`crypto` 만 씁니다.

1. **방 열기 (A컴 호스팅)** — 시작 화면의 `방 열기` 또는 파일 메뉴의 `방 열기 (내 폴더 공유)…`. 공유할 폴더(지금 연 프로젝트 폴더를 그대로 써도 됨), 방 이름, 방 비밀번호(자동 생성·직접 입력·새로 만들기), 들어오는 사람의 기본 권한(`읽기+쓰기` / `읽기 전용`), 내 닉네임을 정하고 `방 열기`를 누르면 `http://내부IP:47800` 에 방 서버가 열립니다. 47800 이 사용 중이면 다음 포트로 자동 이동합니다.
2. **방 코드 · 비밀번호 · 복사 버튼** — 접속 주소와 방 식별자를 `SKR-` + base64url 코드로 묶어 **방 코드**를 만들고, 방장 화면에서 `방 코드 복사` `비밀번호 복사` `초대 문구 복사`(코드·비밀번호·주소가 한 번에 들어간 안내문)를 바로 쓸 수 있습니다. 비밀번호는 코드에 담기지 않습니다. 같은 와이파이가 아니면 `외부 주소`(터널·포트포워딩, 예: `abc.trycloudflare.com:443`)를 넣으면 코드가 그 주소로 다시 만들어집니다.
3. **보안** — 비밀번호는 scrypt 해시로 저장하고 `crypto.timingSafeEqual` 로 비교합니다. 같은 IP 에서 5번 틀리면 60초 잠그고 남은 초를 알려 줍니다. 모든 파일 요청은 `path.resolve` 로 방 루트 안인지 확인하고, `../` 같은 경로 조각·절대 경로·드라이브 문자·NUL 문자를 막으며, **실제 경로(realpath)** 로도 확인해 심볼릭 링크로 방 밖을 가리키는 요청을 차단합니다. 방 안에서 다루는 파일은 `.sk` 뿐입니다(`.skripttool.json` 은 읽기 전용 스냅샷). **RCON 은 방장(A컴)만** 쓸 수 있고, 호스트 서버에는 RCON 통로 자체가 없습니다 — 참가자가 저장한 파일은 A컴 폴더에 바로 저장되니 A컴에서 리로드하면 됩니다.
4. **방 입장 (B·C컴)** — 시작 화면의 `방 입장` 또는 파일 메뉴의 `방 입장 (방 코드로 접속)…` 에서 **방 코드 + 비밀번호 + 내 닉네임**을 넣습니다. `방 확인`으로 방 이름·공유 폴더를 미리 볼 수 있고, 코드에 담긴 방 식별자가 서버와 다르면(방을 다시 연 경우) 옛 코드로는 들어오지 못합니다. 입장하면 파일 트리·탭·자동완성·문법 검사·위키가 로컬 프로젝트와 똑같이 동작합니다.
5. **실시간 동기화** — 다른 참가자가 파일을 저장·생성·삭제·이름 바꾸면 **롱폴링**(`GET /api/events?since=N&wait=20`)으로 즉시 알려 줍니다. 열려 있는 파일이 바뀌었고 저장하지 않은 편집이 없으면 화면을 새로 불러오고, **편집 중이면 덮어쓰지 않고** `새로고침` / `내 편집 유지` 를 고르는 배너를 띄웁니다. 내가 저장한 변경은 나에게 다시 알리지 않습니다. **방장(A컴) 화면에도** 참가자가 고친 파일이 같은 방식으로 반영됩니다(방장이 그 폴더를 열어 두었을 때).
6. **권한 · 참가자 관리** — 방장 화면에서 참가자 목록(닉네임·접속 시각·권한)을 실시간으로 보고, 개별 `읽기 전용 ↔ 읽기+쓰기` 전환과 `내보내기`(강퇴), `방 닫기`를 할 수 있습니다. 읽기 전용 참가자는 에디터가 잠기고 저장·만들기·이름 바꾸기·삭제 버튼이 사라지며, 서버도 같은 요청을 403으로 막습니다. 권한이 바뀌면 그 참가자 화면에 바로 반영됩니다.
7. **상단 방 상태 바** — 방을 열어 두면 `방 운영 중 · N명 접속 · 코드·비번 보기 · 참가자 관리`, 접속 중이면 `원격 방 접속 중 (닉네임/권한) · 리로드는 방장만 · 나가기` 가 타이틀바 아래에 표시됩니다. 방 연결이 끊기면(방장이 닫음·내보냄·네트워크) 이유를 알려 주고 편집 화면을 정리합니다.
8. **파일 트리에서 바로 폴더·이름·삭제** — 새 폴더 만들기, 파일 이름 바꾸기(인라인 입력), 삭제(한 번 확인)를 로컬·브라우저·원격 방 어디서나 쓸 수 있습니다. 읽기 전용 방에서는 모두 감춥니다.

검증: `tsc` · `tsc -p electron` · `npm run build` · `verify:completion` **1162/1162 통과** (44번: 방 코드 인코딩/디코딩, scrypt·타이밍 안전 비교, 연속 실패 잠금, `../`·심볼릭 링크 경로 탈출 차단, 실제 포트를 연 호스트↔참가자 통신으로 파일 CRUD·권한·강퇴·닫기, 렌더링 확인).

## v2.15.1 — 원클릭 자동 터널 (다른 네트워크에서도 접속)

"방 열기할 때 외부 주소를 어떻게 해야 할지 모르겠음. 사용자는 대부분 코딩을 모르는 유입인데 임시 터널 주소를 만드는 법을 모르잖아", "cloudflared.exe 사용자가 따로 설치해야 해?" 라는 요청을 반영했습니다. 이제 방을 열 때 어려운 외부 주소를 직접 넣지 않아도, 앱이 **Cloudflare 임시 터널(cloudflared)** 을 알아서 준비합니다.

1. **방 열기 화면의 '외부 접속' 선택 (기본: 다른 네트워크도 접속)** — `다른 네트워크도 접속 (자동 터널)` 이 기본으로 켜져 있어, 같은 와이파이가 아닌 친구(모바일 데이터·다른 집)도 들어올 수 있습니다. 같은 공유기에서만 쓸 거면 `같은 와이파이만` 을 고르면 됩니다. 예전의 외부 주소 직접 입력은 **고급(접힘)** 항목으로 옮겼습니다.
2. **도구 자동 준비** — 앱이 `userData/bin/` 에 `cloudflared` 를 한 번만 자동으로 내려받습니다(Cloudflare 공식 GitHub Releases 최신본, Windows x64 는 `cloudflared-windows-amd64.exe`, 리디렉션 추적·시간 초과·오류 처리 포함). 다음 방 열기부터는 내려받지 않고 바로 씁니다.
3. **상태를 쉬운 말로** — `터널 도구 준비 중…` → `외부 주소 만드는 중…` → `외부 접속 가능`. 실패하면 `외부 주소를 만들지 못했습니다` 와 이유가 나오고 `다시 시도` 할 수 있습니다. 방 운영 중 모달과 상단 방 상태 바에도 같은 상태가 보입니다.
4. **방 코드·초대 문구 자동 갱신** — 터널이 `https://<무작위>.trycloudflare.com` 주소를 받으면 방의 외부 접속 주소가 그 주소로 저절로 바뀌고, `SKR-` 방 코드와 `초대 문구 복사` 내용이 즉시 외부 접속용으로 갱신됩니다. 방을 연 뒤에도 `자동 터널 끄기` / `다른 네트워크에서도 접속 허용` 으로 켜고 끌 수 있고, 끄면 같은 와이파이(LAN) 주소(또는 고급 항목에 직접 넣은 주소)로 돌아갑니다.
5. **정리 · 보안 유지** — 방을 닫거나 앱을 종료하면 cloudflared 자식 프로세스를 확실히 끊어 좀비 프로세스가 남지 않습니다. 기존 방 보호(방 비밀번호·scrypt 해시·연속 실패 잠금·경로 차단·RCON 방장 전용)는 그대로입니다.

검증: `tsc` · `tsc -p electron` · `npm run build` · `verify:completion` **1207/1207 통과** (45번: 터널 도구 이름·다운로드 주소, `trycloudflare.com` URL 파싱과 오류 로그 제외, tar.gz 추출, 가짜 다운로드·실행으로 상태 전환·재다운로드 생략·다운로드 실패·시작 시간 초과·연결 끊김·종료 정리, 터널 주소 ↔ `SKR-` 방 코드 자동 갱신, 모달·상태 바 렌더링 확인). 이전 버전의 자세한 변경 내역은 [docs/release-history.md](docs/release-history.md)에 있습니다.

## v2.15.2 — 튜토리얼에서 에디터로 나가기 · 방 주소 자동 재시도

"스크립트 툴 아직도 튜토리얼에서 에디터로 나올 그게 없다"는 제보와, 원격 방(`trycloudflare.com` 임시 주소)에 막 열린 직후 `주소를 찾지 못했습니다`가 떴다가 몇 초 뒤에 되는 문제를 고쳤습니다.

1. **튜토리얼이 타이틀바를 덮지 않음** — 튜토리얼 화면을 타이틀바 높이(34px) 아래에서 시작하게 해 창 최소화·최대화·닫기 버튼이 항상 보입니다. 타이틀바는 튜토리얼·스포트라이트보다 위에 그려집니다.
2. **'에디터로 돌아가기' 버튼** — 튜토리얼 상단 맨 왼쪽에 `← 에디터로 돌아가기` 버튼을 두고, 오른쪽 X 버튼에도 같은 안내(`에디터로 돌아가기 (Esc)`)를 붙였습니다.
3. **Esc 로 나가기** — 튜토리얼이 열려 있을 때 `Esc` 를 누르면 에디터로 돌아갑니다. Monaco 자동완성 목록이 떠 있거나, 다른 입력 칸·모달이 Esc 를 쓰는 중이면 닫지 않고 양보합니다.
4. **방 입장 주소 자동 재시도** — 방 입장에서 `ENOTFOUND`·`EAI_AGAIN`(DNS 전파 지연)이 나면 2초 간격으로 최대 4회(최초 1회 + 재시도 4회, 약 8초) 자동으로 다시 시도하고, 그래도 실패하면 예전처럼 `주소를 찾지 못했습니다` 안내를 보여 줍니다. 다른 네트워크 오류는 곧바로 안내합니다.

검증: `tsc` · `tsc -p electron` · `npm run build` · `verify:completion` **1221/1221 통과** (46번: 튜토리얼 오버레이 오프셋·타이틀바 z-index·돌아가기 버튼·Esc 양보 조건, `ENOTFOUND` 재시도 후 입장 성공·`EAI_AGAIN` 5번 시도 후 실패·`ECONNREFUSED` 는 재시도 안 함). 이전 버전의 자세한 변경 내역은 [docs/release-history.md](docs/release-history.md)에 있습니다.

## 실행

```bash
npm install
npm run dev
```

현재 PC에 `ELECTRON_RUN_AS_NODE=1` 환경변수가 있어도 `npm run dev`는 실행 직전에 해당 값을 제거합니다.

## 빌드 확인

```bash
npm run build
```

`tsc` → `vite build` → `tsc -p electron/tsconfig.json` 순서로 타입 검사와 번들을 모두 확인합니다.

자동완성·스니펫 로직만 따로 검사하려면:

```bash
npm run verify:completion
```

프로젝트 버전/애드온에 따른 후보 필터링, 버전별 표기 선택, 파일·트리거 문맥 추출, 스니펫 탭스톱을 Monaco 없이 확인합니다.
`dist-electron`의 RCON·서버 폴더 모듈도 함께 검사하므로, 이 명령은 먼저 `npm run build:electron`을 실행합니다.

## Windows 설치 파일 (install.exe)

```bash
npm run dist:win
```

- `dist:win` 은 `build` → `electron-builder --win nsis` → **설치 파일 위치 출력** 순서로 실행됩니다. (`install-exe` 도 같은 명령입니다.)
- 결과물: **`release/SkriptTool-Setup-<버전>.exe`** (예: `release/SkriptTool-Setup-2.13.1.exe`)
- 이 `.exe` 를 더블클릭하면 설치되고, 시작 메뉴·바탕화면에 `SkriptTool` 바로가기가 생깁니다.
- `release/` 폴더는 `build.directories.output` 설정값이며, `latest.yml`·`.blockmap` 은 자동 업데이트용입니다. 파일 이름 규칙(`SkriptTool-Setup-<버전>.exe`)을 바꾸면 자동 업데이트가 깨지므로 그대로 두세요.
- `npm run dist` 만 실행하면 빌드만 하고 끝납니다. 어디에 생겼는지 확인하려면 `release` 폴더를 열거나 `npm run dist:win` 을 쓰세요.

## 단축키

| 단축키 | 동작 |
| --- | --- |
| `Ctrl/Cmd + S` | 현재 탭 저장 |
| `Ctrl/Cmd + Alt + S` | 다른 이름으로 저장 (Ctrl/Cmd + Shift + S 는 `send` 코드 삽입 프리셋) |
| `Ctrl/Cmd + O` | 프로젝트 열기 |
| `Ctrl/Cmd + N` | 새 `.sk` 파일 (시작 화면에서는 새 프로젝트) |
| `Ctrl/Cmd + Shift + N` | 새 프로젝트 만들기 |
| `Ctrl/Cmd + Shift + T` | 캠페인 튜토리얼 |
| `Ctrl/Cmd + ,` | 설정 (테마·에디터) |
| `Ctrl/Cmd + E` | 확장(애드온) 관리 (에디터 화면) |
| `Ctrl/Cmd + B` | 사이드바 접기/펼치기 |
| `Ctrl/Cmd + Shift + I` | 코드 흐름 패널 토글 |
| `Ctrl + Space` | 자동완성 목록 직접 열기 (macOS도 Ctrl) |

원격 방은 단축키 대신 시작 화면의 `방 열기` · `방 입장` 또는 파일 메뉴에서 엽니다. Windows 에서 처음 방을 열면 방화벽 허용 창이 뜰 수 있습니다(사설 네트워크 허용 필요, 기본 포트 47800).

## 구조

```
electron/
  main.cts                 창 생성, 프로젝트 생성/열기·설정 파일·파일 IPC, 경로 검증, mcLibrary/RCON/원격 방 IPC
  roomProtocol.cts         방 코드 인코딩/디코딩, 비밀번호 해시·타이밍 안전 비교, 연속 실패 잠금, 경로 안전장치 (순수 로직)
  roomHost.cts             방 호스트 서버(http 롱폴링·세션·권한·참가자 관리·파일 API, 외부 패키지 없음)
  roomTunnel.cts           원클릭 자동 터널(cloudflared 자동 다운로드·실행·URL 파싱·종료 정리, 외부 패키지 없음)
  roomClient.cts           방 참가자 클라이언트(입장·파일 API·실시간 이벤트 감시)
  minecraftLibrary.cts     공용 마크 리소스 라이브러리(마크 경로 탐색·JAR/리소스팩 추출·캐시 관리)
  mcServer.cts             서버 루트·plugins 폴더 레이아웃 감지, server.properties 파싱·RCON 자동 설정, plugins .jar 스캔, 서버 버전 감지
  rconProtocol.cts         RCON 패킷 인코딩·디코딩, sk reload 명령 생성 (순수 함수)
  rcon.cts                 Node net 기반 RCON 클라이언트(인증·명령·응답 조각 수집)
  rconSettings.cts         RCON 비밀번호 보관(userData + safeStorage, 0600)
  preload.cts              contextBridge로 skriptApi 노출
src/
  launcher/                시작 화면과 새 프로젝트 모달
  menu/                    상단 메뉴바 정의(파일·편집·보기·도움말, 단축키 표기·매칭) 순수 로직
  updates/                 자동 업데이트 팝업·상태 기계·상태 배너, useUpdater 훅
  project/                 .skripttool.json 직렬화·복구, 최근 프로젝트, 기본 스크립트 템플릿
  addons/                  확장(애드온) 관리 패널, 카드 설명 생성기(addonGuide)
  rcon/                    리로드 결과 배너·RCON 설정 모달·결과 문구
  room/                    원격 방 UI — 방 열기(호스팅)·방 입장 모달, 상단 상태 바, 실시간 변경 배너, useRoom 훅
  theme/                   CSS 변수 + Monaco 테마, 프리셋/커스텀, localStorage
  workspace/               폴더 트리, 탭, Electron/브라우저/인메모리 파일 어댑터, 레이아웃 문구, 서버 자동 연결 로직(serverConnect)
  ui/                      공용 UI — 커스텀 타이틀바(TitleBar)·도움말·오류·서버 배너, 인라인 강조 렌더러
  diagnostics/             정적 진단 규칙과 접이식 진단 바
  inspector/               트리거 파싱 · 실행 흐름 · 변수 요약
  wiki/                    문법 위키(코어·애드온 자료, 검색·필터, 버전 호환 판정, 우측 패널·모달)
  editor/                  Monaco 에디터 래퍼(마커/테마 연동)
  settings/                테마·에디터 설정 화면, 공용 마크 리소스 라이브러리 섹션
  environment/             MC / Skript 버전 선택 팝오버
  catalog/                 버전·애드온 카탈로그, 호환성 판정, 커스텀 애드온(jar 파서 포함), 코어/애드온 스니펫과 애드온·구버전 문법 패턴
  editor/completion/       자동완성 후보 조합과 파일·트리거 문맥에서 이름 추출(Monaco 비의존 순수 로직)
  skriptLanguage.ts        Skript 문법 하이라이트, 자동완성, hover, 확장 빠른 수정
plugins/
  skripttool-nametag/      자체 지원 NameTag 플러그인 Java 소스(Gradle 빌드, README)
scripts/
  verify-completion.ts     자동완성·스니펫·plugins 폴더·RCON 검증 스크립트
```

## 브라우저 모드

Electron 없이 `npm run preview`로 열면 시작 화면이 나오고, `예제 워크스페이스로 둘러보기`로 바로 편집할 수 있습니다.
Chromium 계열 브라우저에서는 `프로젝트 열기`로 실제 폴더를 연결할 수 있고(File System Access API),
지원하지 않는 브라우저에서는 `새 프로젝트`가 메모리 프로젝트로 만들어집니다 — 이때 `.skripttool.json`은 저장되지 않습니다.
