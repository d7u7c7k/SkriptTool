import type { EnvironmentConfig } from "../catalog";
import type { CustomAddonEntry } from "../catalog/types";
import type { WorkspaceKind } from "../workspace/types";

export type ProjectConfig = {
  /** .skripttool.json 형식 버전 */
  configVersion: number;
  /** 화면에 보여 줄 프로젝트 이름 (폴더 이름과 다를 수 있음) */
  name: string;
  minecraftVersion: string;
  skriptVersion: string;
  /** 설치된 애드온 ID 목록 */
  addons: string[];
  /** 사용자가 직접 추가한 커스텀 애드온 (없는 예전 파일도 그대로 읽습니다) */
  customAddons?: CustomAddonEntry[];
  /**
   * RCON 접속 주소. 비밀번호는 여기에 두지 않고 앱 userData(safeStorage)에 따로 저장합니다.
   * (프로젝트 폴더는 Git 저장소일 수 있어 비밀번호를 두면 커밋됩니다)
   */
  rcon?: RconConfig;
  createdAt?: string;
  updatedAt?: string;
};

/** `.skripttool.json` 에 저장되는 RCON 주소 (비밀번호 없음) */
export type RconConfig = {
  host: string;
  port: number;
};

export const PROJECT_CONFIG_FILE = ".skripttool.json";
export const PROJECT_CONFIG_VERSION = 1;
export const PROJECT_MAIN_FILE = "main.sk";

/** 최근 프로젝트 목록 항목 (localStorage) */
export type RecentProject = {
  /** 프로젝트 루트 경로 (Electron은 실제 경로, 브라우저는 browser://) */
  id: string;
  name: string;
  path: string;
  kind: WorkspaceKind;
  minecraftVersion: string;
  skriptVersion: string;
  addonCount: number;
  openedAt: string;
};

export type NewProjectSpec = {
  name: string;
  /** Electron에서 상위 폴더 (여기에 프로젝트 폴더를 만듭니다) */
  parentPath: string | null;
  environment: EnvironmentConfig;
  /** 예제 코드를 함께 만들지 여부 */
  includeSample?: boolean;
};
