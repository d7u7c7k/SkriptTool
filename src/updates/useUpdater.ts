import { useCallback, useEffect, useRef, useState } from "react";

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
};

const initialState: UpdateStatus = { state: "idle" };

export function useUpdater() {
  const api = typeof window !== "undefined" ? window.skriptApi?.updater : undefined;
  const [status, setStatus] = useState<UpdateStatus>(initialState);
  const [version, setVersion] = useState<string>(APP_VERSION);
  const mountedRef = useRef(true);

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
      }
    });
    return () => {
      mountedRef.current = false;
      unsubscribe();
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
    try {
      const result = await api.check();
      if (mountedRef.current && result) {
        setStatus(result);
      }
    } catch (error) {
      if (mountedRef.current) {
        setStatus({ state: "error", message: error instanceof Error ? error.message : "업데이트 확인에 실패했습니다." });
      }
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
      }
    } catch (error) {
      if (mountedRef.current) {
        setStatus({ state: "error", message: error instanceof Error ? error.message : "다운로드에 실패했습니다." });
      }
    }
  }, [api]);

  const install = useCallback(async () => {
    if (!api) {
      return;
    }
    await api.install();
  }, [api]);

  return { version, status, check, download, install, isInstalledApp: Boolean(api) };
}
