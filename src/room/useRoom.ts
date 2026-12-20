import { useCallback, useEffect, useRef, useState } from "react";

/** 원격 방 상태 (호스트·게스트)를 한 곳에서 관리하는 훅 (v2.15) */
export function useRoom(options: { onStatus: (message: string) => void; onDropped: (message: string) => void }) {
  const [hostState, setHostState] = useState<RoomHostStateDto | null>(null);
  const [guestState, setGuestState] = useState<RoomGuestSnapshotDto | null>(null);
  const droppedRef = useRef(options.onDropped);
  const statusRef = useRef(options.onStatus);
  droppedRef.current = options.onDropped;
  statusRef.current = options.onStatus;

  useEffect(() => {
    const api = window.skriptApi;
    if (!api?.room) {
      return;
    }
    let cancelled = false;
    void api.room
      .hostState()
      .then((state) => {
        if (!cancelled) {
          setHostState(state);
        }
      })
      .catch(() => undefined);
    void api.room
      .state()
      .then((state) => {
        if (!cancelled) {
          setGuestState(state);
        }
      })
      .catch(() => undefined);
    const offHost = api.room.onHostState((state) => setHostState(state));
    const offDropped = api.room.onDropped((payload) => {
      setGuestState(null);
      droppedRef.current(payload?.message ?? "방 연결이 끊겼습니다.");
    });
    return () => {
      cancelled = true;
      offHost();
      offDropped();
    };
  }, []);

  const startHost = useCallback(
    async (input: {
      folderPath: string;
      roomName: string;
      password: string;
      nickname: string;
      permission: "write" | "read";
      publicAddress: string | null;
      tunnel: boolean;
    }) => {
      const api = window.skriptApi;
      if (!api?.room) {
        throw new Error("원격 방은 데스크톱 앱에서만 열 수 있습니다.");
      }
      const result = await api.room.hostStart(input);
      if (result.ok && result.state) {
        setHostState(result.state);
        statusRef.current(
          input.tunnel
            ? `방을 열었습니다 · ${result.state.roomName} · 외부 주소를 만드는 중입니다.`
            : `방을 열었습니다 · ${result.state.roomName} · 참가자는 방 코드와 비밀번호로 들어옵니다.`
        );
      } else if (!result.ok) {
        statusRef.current(result.message ?? "방을 열지 못했습니다.");
      }
      return result;
    },
    []
  );

  const stopHost = useCallback(async () => {
    const api = window.skriptApi;
    if (!api?.room) {
      return;
    }
    const result = await api.room.hostStop();
    setHostState(null);
    statusRef.current(result.message ?? "방을 닫았습니다.");
  }, []);

  const setPublicAddress = useCallback(async (address: string | null) => {
    const api = window.skriptApi;
    if (!api?.room) {
      return null;
    }
    const result = await api.room.hostSetPublicAddress(address);
    if (result.state) {
      setHostState(result.state);
    }
    statusRef.current(result.message ?? "");
    return result;
  }, []);

  /** 자동 터널 켜기/끄기 (v2.15.1) */
  const setTunnel = useCallback(async (enabled: boolean) => {
    const api = window.skriptApi;
    if (!api?.room) {
      return { ok: false, message: "원격 방은 데스크톱 앱에서만 쓸 수 있습니다.", state: null };
    }
    const result = await api.room.hostSetTunnel(enabled);
    if (result.state) {
      setHostState(result.state);
    }
    statusRef.current(result.message ?? "");
    return result;
  }, []);

  const setParticipantPermission = useCallback(async (id: string, permission: "write" | "read") => {
    const api = window.skriptApi;
    if (!api?.room) {
      return;
    }
    const result = await api.room.hostPermission(id, permission);
    statusRef.current(result.message ?? "");
  }, []);

  const kickParticipant = useCallback(async (id: string) => {
    const api = window.skriptApi;
    if (!api?.room) {
      return;
    }
    const result = await api.room.hostKick(id);
    statusRef.current(result.message ?? "");
  }, []);

  const join = useCallback(async (code: string, password: string, nickname: string) => {
    const api = window.skriptApi;
    if (!api?.room) {
      throw new Error("원격 방은 데스크톱 앱에서만 쓸 수 있습니다.");
    }
    const result = await api.room.join({ code, password, nickname });
    if (result.ok) {
      setGuestState(result.snapshot);
    }
    return result;
  }, []);

  const leave = useCallback(async () => {
    const api = window.skriptApi;
    setGuestState(null);
    if (!api?.room) {
      return;
    }
    const result = await api.room.leave();
    statusRef.current(result.message ?? "방에서 나왔습니다.");
  }, []);

  return {
    supported: typeof window !== "undefined" && Boolean(window.skriptApi?.room),
    hostState,
    guestState,
    startHost,
    stopHost,
    setPublicAddress,
    setTunnel,
    setParticipantPermission,
    kickParticipant,
    join,
    leave
  };
}
