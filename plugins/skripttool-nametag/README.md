# SkriptTool-NameTag

플레이어 머리 위 이름표(네임태그)를 Skript 코드로 바꾸는 **SkriptTool 자체 지원 플러그인**입니다.
Paper/Spigot 서버에 이 플러그인 하나를 넣으면 아래 문법이 Skript 에 추가됩니다.

| 문법 | 하는 일 |
| --- | --- |
| `set nametag of %player% to %string%` | 머리 위 이름표 전체 문구를 정합니다. |
| `set nametag prefix of %player% to %string%` | 이름 앞에 붙는 칭호·직책을 정합니다. |
| `set nametag suffix of %player% to %string%` | 이름 뒤에 붙는 표시를 정합니다. |
| `reset nametag of %player%` | 직접 정한 문구·접두사·접미사를 지우고 원래 이름으로 돌립니다. |
| `hide nametag of %player%` | 이름표를 숨깁니다. |
| `show nametag of %player%` | 숨긴 이름표를 다시 보이게 합니다. |
| `nametag of %player%` | 지금 설정된 이름표 문구를 값으로 읽습니다. |

색상 코드(`&6`, `&a` …)와 `%player's name%` 같은 표현식을 문자열 안에 그대로 쓸 수 있습니다.

```skript
on join:
  set nametag prefix of player to "&6[왕] "
  set nametag suffix of player to " &7신입"
  send "&a이름표를 꾸몄습니다." to player

command /칭호 <text>:
  trigger:
    set nametag of player to "&e%{_text}% &f%player's name%"
    send "&a칭호를 바꿨습니다: &e%{_text}%" to player

on quit:
  reset nametag of player
```

## 어떻게 동작하나요

- **스코어보드 팀**으로 바닐라 이름표를 숨깁니다. 플레이어마다 팀 하나(`stnt…`)를 메인 스코어보드에 만들어
  `NAME_TAG_VISIBILITY = NEVER` 로 두므로, 다른 플러그인의 사이드바·점수판은 건드리지 않습니다.
- **TextDisplay** 엔티티(1.19.4+)를 플레이어에 탑승시켜 우리가 만든 문구를 머리 위에 띄웁니다.
  탑승 방식이라 플레이어가 움직여도 부드럽게 따라갑니다. `config.yml` 의 `ride-player: false` 로 두면
  짧은 주기로 머리 위를 순간이동하며 따라가게 할 수 있습니다.
- 설정값은 메모리에 저장됩니다. 서버를 재시작하면 초기화되고, 접속을 끊었다 다시 들어오면 그대로 다시 보입니다.

## 빌드

이 저장소에는 `.jar` 가 들어 있지 않습니다. 아래 순서로 직접 빌드하세요.

1. **JDK 17 이상**을 설치합니다. (`java -version` 으로 확인)
2. 이 폴더(`plugins/skripttool-nametag`)에서 Gradle 을 실행합니다.
   - Gradle 이 설치되어 있다면: `gradle build`
   - Gradle 이 없다면, IntelliJ IDEA 에서 이 폴더를 열고 Gradle 프로젝트로 불러온 뒤 `build` 태스크를 실행해도 됩니다.
   - `gradlew` 가 필요하면 한 번만 `gradle wrapper` 를 실행해 감싸는 파일을 만들 수 있습니다.
3. 결과물은 `build/libs/SkriptTool-NameTag-1.0.0.jar` 입니다.

서버 버전이 기본값(Paper 1.20.4 API + Skript 2.7.3)과 다르면 `gradle.properties` 를 고쳐 빌드하세요.

```properties
# 예: 1.19.4 서버 + Skript 2.7.3
paperApi=1.19.4-R0.1-SNAPSHOT
skriptApi=2.7.3

# 예: 1.21.4 서버 + Skript 2.10.0
paperApi=1.21.4-R0.1-SNAPSHOT
skriptApi=2.10.0
```

`paperApi` 는 [PaperMC 저장소](https://repo.papermc.io/), `skriptApi` 는 [JitPack](https://jitpack.io/#SkriptLang/Skript)
에서 받습니다. 빌드에 실패하면 인터넷 연결과 저장소 접근부터 확인하세요.

## 서버에 설치

1. `build/libs/SkriptTool-NameTag-1.0.0.jar` 를 서버의 `plugins/` 폴더에 넣습니다.
2. 서버를 재시작합니다. (`/reload` 는 Skript 문법 등록이 꼬일 수 있어 권장하지 않습니다.)
3. 콘솔에 아래 두 줄이 보이면 성공입니다.
   ```
   [SkriptTool-NameTag] Skript 이름표 문법 7개를 등록했습니다.
   [SkriptTool-NameTag] SkriptTool-NameTag 1.0.0 활성화 (Skript 문법 포함)
   ```
4. `/skripttoolnametag status` 로 내 이름표 문구를 확인할 수 있습니다. (`/stnt` 로 줄여 쓸 수 있습니다.)

Skript 가 없으면 플러그인은 켜지지만 문법은 등록되지 않고 콘솔에 경고가 남습니다.

## SkriptTool 에서 커스텀 애드온으로 불러오기

SkriptTool 에디터에서 이 jar 를 그대로 **커스텀 애드온**으로 추가할 수 있습니다.

1. SkriptTool → 확장(애드온) 관리 → **커스텀 애드온 추가**
2. **.jar 파일 불러오기** 로 `SkriptTool-NameTag-1.0.0.jar` 선택
3. `plugin.yml` 의 `name` / `version` / `description` 과 `skripttool-syntaxes` 목록이 자동으로 채워집니다.
   (이 플러그인의 `plugin.yml` 에 위 7개 구문이 적혀 있습니다.)
4. **추가** 를 누르면 에디터 자동완성에 이름표 문법이 나옵니다.

같은 이름표 문법은 SkriptTool 카탈로그에도 **SkriptTool NameTag (자체 지원)** 로 들어 있어서,
jar 를 불러오지 않아도 확장 목록에서 바로 추가할 수 있습니다.

## 설정 (`config.yml`)

| 키 | 기본값 | 설명 |
| --- | --- | --- |
| `update-interval-ticks` | `20` | 표시 엔티티가 살아 있는지 확인하는 주기(틱). |
| `view-range` | `2.0` | 이름표가 보이는 거리(블록). |
| `shadow` | `true` | 글자 그림자. |
| `ride-player` | `true` | 이름표 엔티티를 플레이어에 탑승시킬지. |
| `offset-y` | `0.55` | 머리 위로 띄우는 높이(블록). |

## 호환성과 주의

- **Minecraft 1.19.4 ~ 26.x** 를 대상으로 합니다. TextDisplay(1.19.4 추가)와 스코어보드 팀만 쓰기 때문에
  같은 jar 로 넓은 범위를 커버합니다. 다만 빌드 기준 API(`paperApi`)보다 아주 오래된 서버에서는
  플러그인이 켜지지 않을 수 있으니, 그때는 `paperApi` 를 서버 버전으로 낮춰 다시 빌드하세요.
- **Skript 2.7.3 이상**을 기준으로 빌드했습니다. 서버 Skript 가 더 새 버전이면 `skriptApi` 를 그 버전으로
  맞춰 다시 빌드하는 것이 가장 안전합니다.
- 다른 이름표 플러그인(TAB, NametagEdit 등)과 함께 쓰면 서로 이름표를 숨기려 해서 결과가 달라질 수 있습니다.
  한 종류만 쓰세요.
- 이름표 문구는 **메모리**에만 있습니다. 서버 재시작 뒤에도 유지하려면 Skript 쪽에서 접속 시 다시 설정하거나
  `variables.csv` 에 저장한 값을 `on join` 에서 읽어 적용하세요.
- 팀 이름은 플레이어 UUID 앞 8자로 만들어 다른 플러그인의 팀과 겹치지 않게 했습니다.
- 다른 플러그인이 플레이어의 스코어보드를 따로 지정하면(사이드바 플러그인 등) 메인 스코어보드의 팀 숨김이
  적용되지 않아 기본 이름표가 함께 보일 수 있습니다. 그때는 그 플러그인의 이름표 기능을 끄거나,
  이 플러그인과 함께 쓰지 마세요.

## 문제 해결

| 증상 | 확인할 것 |
| --- | --- |
| `set nametag ...` 에서 "unknown effect" 오류 | Skript 가 설치되어 있는지, 콘솔에 문법 등록 실패 경고가 있는지 확인하세요. |
| 이름표가 두 개로 보임 | 다른 이름표 플러그인이 켜져 있는지 확인하세요. |
| 이름표가 안 보임 | `/skripttoolnametag status`, `hide nametag` 를 쓰지 않았는지, `view-range` 값을 확인하세요. |
| 플레이어가 움직일 때 이름표가 늦게 따라옴 | `ride-player: true` 인지 확인하세요. |
| 문법 등록 실패 경고 | `gradle.properties` 의 `skriptApi` 를 서버 Skript 버전으로 맞춰 다시 빌드하세요. |
