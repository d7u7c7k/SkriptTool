import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { createUpdatePromptState, updatePromptReducer } from "./updatePromptState";

/** vite define으로 주입되는 앱 버전 (package.json). 브라우저 미리보기에서도 표시됩니다. */
export const APP_VERSION: string = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "2.5.0";

export type UpdatePhase =
  | "idle"
  | "checking"
  | "available"
  | "not-available"
  | "downloading"
  | "downloaded"
  | "error"
  | "disabled";

export type UpdateStatus = {
  state: UpdatePhase;
  /** 새 버전 번호 */
  version?: string;
  /** 다운로드 진행률 0~100 */
  percent?: number;
  message?: string;
  releaseDate?: string;
  /** 릴리스 노트 (있으면 팝업에 보여 줍니다) */
  notes?: string | null;
  /** 사용자가 직접 "업데이트 확인"을 눌러 받은 결과인지 (조용한 상태도 한 번은 알려 줌) */
  notice?: boolean;
};

/** 새 버전을 찾았을 때 오는 알림 (main 의 `update:available`) */
export type UpdateAvailable = {
  version: string;
  currentVersion: string;
  releaseDate?: string | null;
  notes?: string | null;
};

const initialState: UpdateStatus = { state: "idle" };

export function useUpdater() {
  const api = typeof window !== "undefined" ? window.skriptApi?.updater : undefined;
  const [status, setStatus] = useState<UpdateStatus>(initialState);
  const [version, setVersion] = useState<string>(APP_VERSION);
  const [prompt, dispatchPrompt] = useReducer(updatePromptReducer, undefined, createUpdatePromptState);
  const mountedRef = useRef(true);
  /** 방금 "업데이트 확인"을 직접 눌렀는지 — 결과가 조용한 상태여도 한 번은 알려 주려고 씁니다. */
  const manualCheckRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    if (!api) {
      return () => {
        mountedRef.current = false;
      };
    }
    void api
      .getVersion()
      .then((info) => {
        if (mountedRef.current) {
          setVersion(info.version || APP_VERSION);
        }
      })
      .catch(() => undefined);

    const unsubscribe = api.onStatus((next) => {
      if (mountedRef.current) {
        setStatus(next);
        dispatchPrompt({ type: "status", status: next });
      }
    });
    // main 이 새 버전을 찾았을 때만 오는 알림. (다운로드가 아니라 "알려 주기"까지만)
    const unsubscribeAvailable = api.onAvailable?.((info) => {
      if (mountedRef.current) {
        dispatchPrompt({ type: "status", status: { state: "available", version: info.version, message: info.notes ?? undefined } });
      }
    });
    return () => {
      mountedRef.current = false;
      unsubscribe();
      unsubscribeAvailable?.();
    };
  }, [api]);

  const check = useCallback(async () => {
    if (!api) {
      setStatus({
        state: "disabled",
        message: "브라우저 미리보기에서는 자동 업데이트를 확인할 수 없습니다. 설치형 앱에서 사용해 주세요."
      });
      return;
    }
    setStatus({ state: "checking", message: "새 버전을 확인하는 중…" });
    manualCheckRef.current = true;
    try {
      const result = await api.check();
      if (mountedRef.current && result) {
        const manual = manualCheckRef.current;
        // 첫 릴리스 전(아직 GitHub 릴리스가 없음)은 오류가 아니라 "지금 버전 사용 중"으로 알려 줍니다.
        setStatus(result.state === "not-available" && manual ? { ...result, notice: true } : result);
      }
    } catch (error) {
      if (mountedRef.current) {
        setStatus({ state: "error", message: error instanceof Error ? error.message : "업데이트 확인에 실패했습니다." });
      }
    } finally {
      manualCheckRef.current = false;
    }
  }, [api]);

  const download = useCallback(async () => {
    if (!api) {
      return;
    }
    try {
      const result = await api.download();
      if (mountedRef.current && result) {
        setStatus(result);
        // downloadUpdate 가 돌려준 마지막 상태(다 받음·오류)도 팝업에 반영합니다.
        dispatchPrompt({ type: "status", status: result });
      }
    } catch (error) {
      if (mountedRef.current) {
        const message = error instanceof Error ? error.message : "다운로드에 실패했습니다.";
        setStatus({ state: "error", message });
        dispatchPrompt({ type: "status", status: { state: "error", message } });
      }
    }
  }, [api]);

  const install = useCallback(async () => {
    if (!api) {
      return;
    }
    await api.install();
  }, [api]);

  /** 팝업의 `업데이트` — 다운로드를 시작합니다. (`나중에`를 눌렀을 때는 아무것도 받지 않습니다) */
  const startUpdate = useCallback(async () => {
    dispatchPrompt({ type: "start" });
    await download();
  }, [download]);

  /** 팝업의 `나중에` — 이번 실행에서는 다시 열지 않습니다. */
  const laterUpdate = useCallback(() => {
    dispatchPrompt({ type: "later" });
  }, []);

  /** 팝업 닫기(다운로드 중·설치 준비처럼 이어지는 상태에서) */
  const dismissUpdatePrompt = useCallback(() => {
    dispatchPrompt({ type: "dismiss" });
  }, []);

  /** 상단 배지·버전 칩에서 팝업을 다시 엽니다. */
  const reopenUpdatePrompt = useCallback(() => {
    dispatchPrompt({ type: "reopen" });
  }, []);

  return {
    version,
    status,
    prompt,
    check,
    download,
    install,
    startUpdate,
    laterUpdate,
    dismissUpdatePrompt,
    reopenUpdatePrompt,
    isInstalledApp: Boolean(api)
  };
}
