import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("skriptApi", {
  platform: process.platform,
  openFolder: () => ipcRenderer.invoke("workspace:openFolder"),
  refreshFolder: (rootPath: string) => ipcRenderer.invoke("workspace:refresh", rootPath),
  readFile: (filePath: string) => ipcRenderer.invoke("workspace:readFile", filePath),
  writeFile: (filePath: string, content: string) => ipcRenderer.invoke("workspace:writeFile", filePath, content),
  createFile: (rootPath: string, relativePath: string, content: string) =>
    ipcRenderer.invoke("workspace:createFile", rootPath, relativePath, content),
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
  mcLibrary: {
    getStatus: () => ipcRenderer.invoke("mcLibrary:getStatus"),
    sync: (targetMcVersion: string | null) => ipcRenderer.invoke("mcLibrary:sync", targetMcVersion),
    pickPack: () => ipcRenderer.invoke("mcLibrary:pickPack"),
    removeVersion: (versionKey: string) => ipcRenderer.invoke("mcLibrary:removeVersion", versionKey)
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
    }
  }
});
