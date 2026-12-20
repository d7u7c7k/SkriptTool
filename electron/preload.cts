import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("skriptApi", {
  platform: process.platform,
  openFolder: () => ipcRenderer.invoke("workspace:openFolder"),
  refreshFolder: (rootPath: string, openedPath?: string | null) =>
    ipcRenderer.invoke("workspace:refresh", rootPath, openedPath ?? null),
  readFile: (filePath: string) => ipcRenderer.invoke("workspace:readFile", filePath),
  writeFile: (filePath: string, content: string) => ipcRenderer.invoke("workspace:writeFile", filePath, content),
  createFile: (rootPath: string, relativePath: string, content: string) =>
    ipcRenderer.invoke("workspace:createFile", rootPath, relativePath, content),
  createFolder: (rootPath: string, relativePath: string) =>
    ipcRenderer.invoke("workspace:createFolder", rootPath, relativePath),
  renameEntry: (rootPath: string, fromRelative: string, toRelative: string) =>
    ipcRenderer.invoke("workspace:rename", rootPath, fromRelative, toRelative),
  deleteEntry: (rootPath: string, relativePath: string) =>
    ipcRenderer.invoke("workspace:delete", rootPath, relativePath),
  saveFileAs: (suggestedName: string, content: string) => ipcRenderer.invoke("workspace:saveAs", suggestedName, content),
  pickProjectLocation: () => ipcRenderer.invoke("project:pickParent"),
  createProject: (parentPath: string, folderName: string, configText: string, mainContent: string) =>
    ipcRenderer.invoke("project:create", parentPath, folderName, configText, mainContent),
  openProject: () => ipcRenderer.invoke("project:open"),
  openProjectAt: (targetPath: string) => ipcRenderer.invoke("project:openAt", targetPath),
  readProjectConfig: (rootPath: string) => ipcRenderer.invoke("project:readConfig", rootPath),
  writeProjectConfig: (rootPath: string, configText: string) =>
    ipcRenderer.invoke("project:writeConfig", rootPath, configText),
  /** 앱 메뉴(파일·편집·보기·도움말)에서 온 액션을 구독합니다. 반환값을 부르면 구독을 끊습니다. */
  onMenuAction: (callback: (action: string) => void) => {
    const listener = (_event: unknown, action: string) => callback(action);
    ipcRenderer.on("menu:action", listener);
    return () => {
      ipcRenderer.removeListener("menu:action", listener);
    };
  },
  /**
   * 커스텀 타이틀바가 그리는 메뉴의 명령을 main 에 넘깁니다.
   * 편집(실행 취소·복사·붙여넣기 …)·개발자 도구·종료는 예전 네이티브 메뉴의 role 이 하던 일입니다.
   */
  menu: {
    exec: (command: string) => ipcRenderer.invoke("menu:exec", command)
  },
  /**
   * 창 상단(타이틀바 오버레이) 색을 현재 테마로 맞춥니다.
   * Windows 에서만 실제로 반영되고, 나머지 플랫폼에서는 main 이 조용히 넘어갑니다.
   */
  chrome: {
    setTheme: (colors: { color: string; symbolColor: string }) => ipcRenderer.send("theme:updateChrome", colors)
  },
  mcLibrary: {
    getStatus: () => ipcRenderer.invoke("mcLibrary:getStatus"),
    sync: (targetMcVersion: string | null) => ipcRenderer.invoke("mcLibrary:sync", targetMcVersion),
    pickPack: () => ipcRenderer.invoke("mcLibrary:pickPack"),
    removeVersion: (versionKey: string) => ipcRenderer.invoke("mcLibrary:removeVersion", versionKey)
  },
  /** 서버 plugins 폴더의 .jar 목록 (plugins 폴더를 열었을 때만 값이 나옵니다) */
  plugins: {
    scanAddons: (rootPath: string) => ipcRenderer.invoke("plugins:scanAddons", rootPath)
  },
  /** server.properties 의 RCON 상태 확인 + 서버 자동 연결 */
  server: {
    rconInfo: (rootPath: string) => ipcRenderer.invoke("server:rconInfo", rootPath),
    autoConnect: (rootPath: string) => ipcRenderer.invoke("server:autoConnect", rootPath)
  },
  /**
   * 에디터 리로드 → RCON `sk reload`.
   * 비밀번호는 main 이 userData(safeStorage)에서 직접 읽으므로 렌더러로 오가지 않습니다.
   */
  rcon: {
    status: (host: string, port: number) => ipcRenderer.invoke("rcon:status", host, port),
    saveSettings: (host: string, port: number, password?: string | null) =>
      ipcRenderer.invoke("rcon:saveSettings", host, port, password),
    importFromServer: (rootPath: string, host: string, port: number) =>
      ipcRenderer.invoke("rcon:importFromServer", rootPath, host, port),
    test: (host: string, port: number) => ipcRenderer.invoke("rcon:test", host, port),
    reload: (host: string, port: number, scriptPath: string | null) =>
      ipcRenderer.invoke("rcon:reload", host, port, scriptPath)
  },
  /**
   * 원격 방 (v2.15) — A컴이 방을 열고 B·C컴이 방 코드로 입장합니다.
   * 파일 작업은 모두 main 이 호스트 서버와 HTTP 로 주고받습니다.
   */
  room: {
    hostPickFolder: () => ipcRenderer.invoke("room:hostPickFolder"),
    hostStart: (input: unknown) => ipcRenderer.invoke("room:hostStart", input),
    hostStop: () => ipcRenderer.invoke("room:hostStop"),
    hostState: () => ipcRenderer.invoke("room:hostState"),
    hostSetPublicAddress: (address: string | null) => ipcRenderer.invoke("room:hostSetPublicAddress", address),
    /** 원클릭 자동 터널 켜기/끄기 (v2.15.1) — cloudflared 를 자동으로 준비해 외부 주소를 만듭니다 */
    hostSetTunnel: (enabled: boolean) => ipcRenderer.invoke("room:hostTunnel", enabled),
    hostPermission: (id: string, permission: "write" | "read") =>
      ipcRenderer.invoke("room:hostPermission", id, permission),
    hostKick: (id: string) => ipcRenderer.invoke("room:hostKick", id),
    join: (input: { code: string; password: string; nickname: string }) => ipcRenderer.invoke("room:join", input),
    leave: () => ipcRenderer.invoke("room:leave"),
    state: () => ipcRenderer.invoke("room:state"),
    snapshot: () => ipcRenderer.invoke("room:snapshot"),
    ping: (code: string) => ipcRenderer.invoke("room:ping", code),
    readFile: (relativePath: string) => ipcRenderer.invoke("room:readFile", relativePath),
    writeFile: (relativePath: string, content: string) =>
      ipcRenderer.invoke("room:writeFile", relativePath, content),
    createFile: (relativePath: string, content: string) =>
      ipcRenderer.invoke("room:createFile", relativePath, content),
    createFolder: (relativePath: string) => ipcRenderer.invoke("room:createFolder", relativePath),
    rename: (fromRelative: string, toRelative: string) => ipcRenderer.invoke("room:rename", fromRelative, toRelative),
    remove: (relativePath: string) => ipcRenderer.invoke("room:delete", relativePath),
    /** 다른 참가자의 변경(파일 저장·생성·삭제·권한 변경·강퇴)을 구독합니다. */
    onEvent: (callback: (event: unknown) => void) => {
      const listener = (_event: unknown, payload: unknown) => callback(payload);
      ipcRenderer.on("room:event", listener);
      return () => {
        ipcRenderer.removeListener("room:event", listener);
      };
    },
    /** 방과 연결이 끊겼을 때(강퇴·만료·네트워크) 알림 */
    onDropped: (callback: (payload: unknown) => void) => {
      const listener = (_event: unknown, payload: unknown) => callback(payload);
      ipcRenderer.on("room:dropped", listener);
      return () => {
        ipcRenderer.removeListener("room:dropped", listener);
      };
    },
    /** 방장 화면의 참가자 목록·코드·비밀번호가 바뀔 때 */
    onHostState: (callback: (state: unknown) => void) => {
      const listener = (_event: unknown, state: unknown) => callback(state);
      ipcRenderer.on("room:hostState", listener);
      return () => {
        ipcRenderer.removeListener("room:hostState", listener);
      };
    }
  },
  updater: {
    getVersion: () => ipcRenderer.invoke("update:getVersion"),
    check: () => ipcRenderer.invoke("update:check"),
    download: () => ipcRenderer.invoke("update:download"),
    install: () => ipcRenderer.invoke("update:install"),
    onStatus: (callback: (status: unknown) => void) => {
      const listener = (_event: unknown, status: unknown) => callback(status);
      ipcRenderer.on("update:status", listener);
      return () => {
        ipcRenderer.removeListener("update:status", listener);
      };
    },
    /** 새 버전을 찾았을 때(다운로드 전) 오는 알림 — 팝업을 띄우는 데 씁니다. */
    onAvailable: (callback: (info: unknown) => void) => {
      const listener = (_event: unknown, info: unknown) => callback(info);
      ipcRenderer.on("update:available", listener);
      return () => {
        ipcRenderer.removeListener("update:available", listener);
      };
    }
  }
});
