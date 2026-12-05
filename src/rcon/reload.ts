import type { RconConfig } from "../project/types";
import type { ServerRconInfoResult } from "../workspace/types";

/**
 * 에디터 리로드(RCON `sk reload`) 결과를 화면 문구로 바꾸는 순수 함수 모음.
 * 화면(App·배너·설정)과 검증(verify:completion)이 같은 문구를 씁니다.
 */

export type ReloadScope = "file" | "all";

export type ReloadOutcome = {
  ok: boolean;
  /** 실제로 보낸 명령 (예: sk reload shop) */
  command: string;
  /** 서버 콘솔 응답 */
  response: string;
  message?: string;
  elapsedMs?: number;
  scope: ReloadScope;
  /** 리로드한 스크립트 이름 (전체면 null) */
  scriptName: string | null;
  at: string;
};

export function reloadScopeLabel(scope: ReloadScope): string {
  return scope === "all" ? "전체 리로드" : "이 파일 리로드";
}

/** 상태 배너 제목·본문 */
export function describeReloadOutcome(outcome: ReloadOutcome): { title: string; body: string; tone: "ok" | "error" } {
  const command = outcome.command || (outcome.scope === "all" ? "sk reload all" : "");
  if (outcome.ok) {
    return {
      title: `${reloadScopeLabel(outcome.scope)} 완료 · ${command}`,
      body: outcome.response || "서버가 오류 없이 응답했습니다.",
      tone: "ok"
    };
  }
  return {
    title: `${reloadScopeLabel(outcome.scope)} 실패${command ? ` · ${command}` : ""}`,
    body: outcome.message || outcome.response || "서버에 RCON 명령을 보내지 못했습니다.",
    tone: "error"
  };
}

/** 서버 응답이 오류를 담고 있는지 (성공 응답에 섞여 오는 경우가 많습니다) */
export function responseLooksLikeError(response: string): boolean {
  return /(error|exception|unknown command|cannot|failed|not found|오류|실패)/i.test(response);
}

export function rconEndpointLabel(config: RconConfig): string {
  return `${config.host}:${config.port}`;
}

export type ServerPropertiesGuideState = "ok" | "disabled" | "missing-password" | "not-found" | "unknown";

/** server.properties 확인 결과를 안내 문단으로 바꿉니다. */
export function serverPropertiesGuide(info: ServerRconInfoResult | null): {
  state: ServerPropertiesGuideState;
  title: string;
  lines: string[];
} {
  if (!info || !info.found) {
    return {
      state: "not-found",
      title: "server.properties 를 찾지 못했습니다",
      lines: [
        info?.message ?? "서버 폴더의 server.properties 를 읽을 수 없습니다.",
        "서버의 plugins 폴더나 서버 폴더를 열면 자동으로 확인합니다.",
        "RCON 을 켜려면 server.properties 에 다음 세 줄이 있어야 합니다:",
        "enable-rcon=true",
        "rcon.port=25575",
        "rcon.password=원하는비밀번호",
        "저장한 뒤에는 서버를 완전히 재시작해야 RCON 이 열립니다."
      ]
    };
  }
  if (!info.enableRcon) {
    return {
      state: "disabled",
      title: "server.properties 의 RCON 이 꺼져 있습니다",
      lines: [
        "server.properties 의 enable-rcon=false 를 enable-rcon=true 로 바꿔 주세요.",
        info.port ? `rcon.port=${info.port} (같은 포트로 접속하면 됩니다)` : "rcon.port=25575",
        "rcon.password=원하는비밀번호 (이 값을 SkriptTool 설정에 넣습니다)",
        "저장한 뒤 서버를 완전히 재시작해야 RCON 이 열립니다. /reload 로는 열리지 않습니다.",
        "서버는 켜져 있는데 연결이 안 되면 방화벽에서 그 포트를 허용했는지 확인하세요."
      ]
    };
  }
  if (!info.hasPassword) {
    return {
      state: "missing-password",
      title: "RCON 은 켜져 있지만 rcon.password 가 비어 있습니다",
      lines: [
        "server.properties 의 rcon.password 에 비밀번호를 정해 적고 서버를 재시작해야 RCON 이 열립니다.",
        `접속 포트: ${info.port ?? 25575}`,
        info.path ? `파일: ${info.path}` : "",
        "비밀번호는 SkriptTool 이 앱 데이터(safeStorage)에만 저장하고 프로젝트 폴더에는 남기지 않습니다."
      ].filter(Boolean)
    };
  }
  return {
    state: "ok",
    title: "server.properties 에 RCON 이 켜져 있습니다",
    lines: [
      `rcon.port=${info.port ?? 25575} · rcon.password 있음`,
      "server.properties 의 비밀번호를 그대로 SkriptTool 에 저장하면 바로 리로드할 수 있습니다.",
      info.path ? `파일: ${info.path}` : ""
    ].filter(Boolean)
  };
}

/** 최근 리로드 결과를 상태줄에 한 줄로 남깁니다. */
export function reloadStatusLine(outcome: ReloadOutcome): string {
  const command = outcome.command || "sk reload";
  if (outcome.ok) {
    const firstLine = outcome.response.split("\n")[0]?.trim();
    return `RCON · ${command} 성공${firstLine ? ` · ${firstLine}` : ""}`;
  }
  return `RCON · ${command} 실패 · ${outcome.message ?? "서버 응답 없음"}`;
}
