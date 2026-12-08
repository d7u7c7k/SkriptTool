import { AlertTriangle, Check, KeyRound, Loader2, Server, ShieldCheck, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { RconConfig } from "../project/types";
import { defaultRconConfig } from "../project/config";
import { describeError } from "../lib/errors";
import { rconEndpointLabel, serverPropertiesGuide } from "./reload";
import { readWorkspaceRconInfo } from "../workspace/fileSystem";
import type { ServerRconInfoResult, WorkspaceState } from "../workspace/types";

type Props = {
  open: boolean;
  config: RconConfig;
  workspace: WorkspaceState | null;
  onClose: () => void;
  onConfigChange: (next: RconConfig) => void;
  onStatus: (message: string) => void;
};

/**
 * RCON 설정 모달.
 *
 * - 호스트·포트는 `.skripttool.json` 에 저장됩니다(비밀번호는 저장하지 않습니다).
 * - 비밀번호는 앱 userData 의 safeStorage 보관소에만 저장되고, 화면에도 다시 표시하지 않습니다.
 * - 서버 plugins 폴더를 열었다면 server.properties 의 RCON 상태를 읽어 켜는 방법을 안내합니다.
 */
export function RconSettingsDialog({ open, config, workspace, onClose, onConfigChange, onStatus }: Props) {
  const [host, setHost] = useState(config.host);
  const [port, setPort] = useState(String(config.port));
  const [password, setPassword] = useState("");
  const [hasPassword, setHasPassword] = useState(false);
  const [storageLabel, setStorageLabel] = useState<string | null>(null);
  const [serverInfo, setServerInfo] = useState<ServerRconInfoResult | null>(null);
  const [busy, setBusy] = useState<"save" | "test" | "import" | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const api = window.skriptApi;

  useEffect(() => {
    if (!open) {
      return;
    }
    setHost(config.host);
    setPort(String(config.port));
    setPassword("");
    setTestResult(null);
    setError(null);
  }, [config.host, config.port, open]);

  useEffect(() => {
    if (!open || !api?.rcon) {
      return;
    }
    let cancelled = false;
    void api.rcon.status(config.host, config.port).then((result) => {
      if (cancelled || !result.ok) {
        return;
      }
      setHasPassword(Boolean(result.hasPassword));
      setStorageLabel(result.storage ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [api, config.host, config.port, open]);

  useEffect(() => {
    if (!open || !workspace || workspace.kind !== "electron") {
      setServerInfo(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const info = await readWorkspaceRconInfo(workspace);
        if (!cancelled) {
          setServerInfo(info);
        }
      } catch {
        if (!cancelled) {
          setServerInfo(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, workspace]);

  if (!open) {
    return null;
  }

  const parsedPort = Number.parseInt(port, 10);
  const portValid = Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535;
  const hostValid = host.trim().length > 0 && !/[\s/\\]/.test(host.trim());
  const nextConfig = defaultRconConfig({ host, port: portValid ? parsedPort : undefined });
  const guide = serverPropertiesGuide(serverInfo);
  /**
   * 저장·테스트 전에 입력값을 확인합니다. 값이 틀리면 기본값(127.0.0.1:25575)으로
   * 조용히 바꾸어 저장하지 않고, 무엇을 고쳐야 하는지 알려 줍니다.
   */
  const validateInput = (): string | null => {
    if (!hostValid) {
      return "호스트를 입력해 주세요. (예: 127.0.0.1 또는 play.example.com)";
    }
    if (!portValid) {
      return "포트는 1~65535 사이 숫자여야 합니다. (기본 25575)";
    }
    return null;
  };

  const applyConfig = () => {
    onConfigChange(nextConfig);
    return nextConfig;
  };

  const save = async () => {
    if (!api?.rcon) {
      setError("이 빌드에는 RCON 기능이 없습니다. 앱을 다시 빌드(npm run build)한 뒤 실행해 주세요.");
      return;
    }
    const invalid = validateInput();
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy("save");
    setError(null);
    try {
      const saved = await api.rcon.saveSettings(
        nextConfig.host,
        nextConfig.port,
        password.trim() ? password : undefined
      );
      if (!saved.ok) {
        setError(saved.message ?? "RCON 설정을 저장하지 못했습니다.");
        return;
      }
      applyConfig();
      setHasPassword(Boolean(saved.hasPassword));
      setStorageLabel(saved.storage ?? null);
      setPassword("");
      onStatus(
        `${rconEndpointLabel(nextConfig)} RCON 설정을 저장했습니다${saved.hasPassword ? " · 비밀번호 저장됨" : ""}`
      );
    } catch (failure) {
      setError(describeError(failure));
    } finally {
      setBusy(null);
    }
  };

  /** 저장된 비밀번호를 지웁니다 (주소는 그대로). */
  const clearPassword = async () => {
    if (!api?.rcon) {
      return;
    }
    setBusy("save");
    setError(null);
    try {
      const result = await api.rcon.saveSettings(nextConfig.host, nextConfig.port, null);
      if (!result.ok) {
        setError(result.message ?? "저장된 비밀번호를 지우지 못했습니다.");
        return;
      }
      setHasPassword(false);
      setTestResult(null);
      onStatus(result.message ?? "저장된 RCON 비밀번호를 지웠습니다.");
    } catch (failure) {
      setError(describeError(failure));
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    if (!api?.rcon) {
      setError("이 빌드에는 RCON 기능이 없습니다.");
      return;
    }
    const invalid = validateInput();
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy("test");
    setError(null);
    setTestResult(null);
    try {
      applyConfig();
      const result = await api.rcon.test(nextConfig.host, nextConfig.port);
      setTestResult({
        ok: result.ok,
        text: result.ok
          ? `${result.message ?? "연결 성공"}${result.response ? ` · ${result.response}` : ""}`
          : result.message ?? "연결에 실패했습니다."
      });
      onStatus(result.ok ? `RCON 연결 성공 · ${rconEndpointLabel(nextConfig)}` : `RCON 연결 실패 · ${result.message ?? ""}`);
    } catch (failure) {
      setTestResult({ ok: false, text: describeError(failure) });
    } finally {
      setBusy(null);
    }
  };

  const importPassword = async () => {
    if (!api?.rcon || !workspace) {
      return;
    }
    setBusy("import");
    setError(null);
    try {
      const result = await api.rcon.importFromServer(workspace.root.path, nextConfig.host, serverInfo?.port ?? nextConfig.port);
      if (!result.ok) {
        setError(result.message ?? "server.properties 의 비밀번호를 읽지 못했습니다.");
        return;
      }
      if (result.port) {
        onConfigChange({ host: result.host ?? nextConfig.host, port: result.port });
      }
      setHasPassword(Boolean(result.hasPassword));
      setStorageLabel(result.storage ?? null);
      onStatus(result.message ?? "server.properties 의 비밀번호를 저장했습니다.");
    } catch (failure) {
      setError(describeError(failure));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="rcon-dialog" role="dialog" aria-label="리로드(RCON) 설정">
        <header className="settings-header">
          <div className="settings-heading">
            <div>
              <h2>리로드 · RCON 설정</h2>
              <p>
                에디터의 🔄 리로드가 서버 콘솔에 <code>sk reload</code> 를 보냅니다. 서버에 RCON 이 켜져 있어야 합니다.
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={15} />
          </button>
        </header>

        <div className="rcon-body">
          <section className="rcon-section">
            <div className="rcon-grid">
              <label className="field">
                <span>호스트</span>
                <input value={host} onChange={(event) => setHost(event.target.value)} placeholder="127.0.0.1" />
              </label>
              <label className="field">
                <span>포트</span>
                <input
                  value={port}
                  onChange={(event) => setPort(event.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="25575"
                  inputMode="numeric"
                />
              </label>
            </div>
            <label className="field">
              <span>비밀번호 (server.properties 의 rcon.password)</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={hasPassword ? "저장된 비밀번호가 있습니다 (바꿀 때만 입력)" : "비밀번호를 입력하세요"}
                autoComplete="off"
              />
            </label>
            <p className="rcon-hint">
              <KeyRound size={11} /> 비밀번호는 프로젝트 폴더(<code>.skripttool.json</code>)에 저장하지 않습니다.{" "}
              {storageLabel ?? "앱 데이터에 따로 저장합니다."}
            </p>
            <div className="rcon-actions">
              <button className="ghost-btn" onClick={() => void importPassword()} disabled={busy !== null || !workspace}>
                {busy === "import" ? <Loader2 size={13} className="spin" /> : <Server size={13} />} server.properties 에서
                불러오기
              </button>
              <button className="ghost-btn" onClick={() => void test()} disabled={busy !== null}>
                {busy === "test" ? <Loader2 size={13} className="spin" /> : <ShieldCheck size={13} />} 연결 테스트
              </button>
              <button className="primary-btn" onClick={() => void save()} disabled={busy !== null}>
                {busy === "save" ? <Loader2 size={13} className="spin" /> : <Check size={13} />} 저장
              </button>
              {hasPassword && (
                <button
                  className="ghost-btn danger"
                  onClick={() => void clearPassword()}
                  disabled={busy !== null}
                >
                  <X size={13} /> 비밀번호 지우기
                </button>
              )}
            </div>
            {hasPassword && <p className="rcon-status-ok">이 주소에 저장된 비밀번호가 있습니다.</p>}
            {testResult && (
              <p className={testResult.ok ? "rcon-status-ok" : "rcon-status-error"}>
                {testResult.ok ? <Check size={12} /> : <AlertTriangle size={12} />} {testResult.text}
              </p>
            )}
            {error && (
              <p className="rcon-status-error">
                <AlertTriangle size={12} /> {error}
              </p>
            )}
          </section>

          <section className={`rcon-section server-guide ${guide.state}`}>
            <h3>{guide.title}</h3>
            <ul>
              {guide.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {workspace?.layout?.pluginsRoot && (
              <p className="rcon-hint">
                plugins 폴더: <code>{workspace.layout.pluginsRoot}</code>
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
