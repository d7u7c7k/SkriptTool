import {
  AlertTriangle,
  Boxes,
  Check,
  ChevronDown,
  ChevronUp,
  FileArchive,
  Info,
  Pencil,
  Plus,
  Power,
  Search,
  Server,
  Trash2,
  Upload,
  X
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  addCustomAddon,
  addonNameFromFileName,
  inGameVersionLabel,
  legacyAndLatestHint,
  listAddonAvailability,
  normalizeCustomSyntaxes,
  readAddonJar,
  removeCustomAddon,
  toggleCustomAddon,
  updateCustomAddon,
  type AddonAvailability,
  type AddonCategory,
  type EnvironmentConfig
} from "../catalog";
import { hasPluginsFolder, layoutSummary } from "../workspace/layout";
import { scanWorkspacePlugins } from "../workspace/fileSystem";
import type { PluginJarInfo, PluginScanResult, WorkspaceState } from "../workspace/types";
import { addonGuideMatches, buildAddonGuide } from "./addonGuide";

type Props = {
  open: boolean;
  environment: EnvironmentConfig;
  /** 설정이 저장되는 위치 설명 (.skripttool.json) */
  configPathLabel: string;
  /** 진단에서 "확장에서 추가"를 눌렀을 때 강조할 애드온 */
  focusAddonId: string | null;
  /** 서버 plugins 폴더를 열었으면 그 안의 .jar 를 가져올 수 있습니다 */
  workspace?: WorkspaceState | null;
  onClose: () => void;
  onChange: (next: EnvironmentConfig) => void;
};

type Filter = "all" | "installed" | "available" | "blocked";

const categoryLabel: Record<AddonCategory, string> = {
  core: "핵심",
  gui: "GUI",
  data: "데이터",
  integration: "연동",
  legacy: "구형"
};

type CustomDraft = {
  name: string;
  version: string;
  description: string;
  syntaxes: string;
};

const EMPTY_DRAFT: CustomDraft = { name: "", version: "1.0.0", description: "", syntaxes: "" };

function draftFromEntry(entry: NonNullable<AddonAvailability["custom"]>): CustomDraft {
  return {
    name: entry.name,
    version: entry.version,
    description: entry.description,
    syntaxes: entry.syntaxes.join("\n")
  };
}

export function AddonManager({ open, environment, configPathLabel, focusAddonId, workspace, onClose, onChange }: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [customFormOpen, setCustomFormOpen] = useState(false);
  const [customDraft, setCustomDraft] = useState<CustomDraft>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [jarNotice, setJarNotice] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** 설명을 펼친 카드 (기본은 접힘 — 카드가 길어지지 않게) */
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  /** plugins 폴더의 jar 스캔 결과 */
  const [scan, setScan] = useState<PluginScanResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [imported, setImported] = useState<Set<string>>(() => new Set());
  const rowRefs = useRef(new Map<string, HTMLDivElement>());

  const entries = useMemo(
    () => listAddonAvailability(environment.minecraftVersion, environment.skriptVersion, environment.customAddons ?? []),
    [environment.minecraftVersion, environment.skriptVersion, environment.customAddons]
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    setQuery("");
    setFilter("all");
    setCustomFormOpen(false);
    setCustomDraft(EMPTY_DRAFT);
    setEditingId(null);
    setFormError(null);
    setJarNotice(null);
    setNotice(null);
    setExpanded(new Set());
    setScan(null);
    setScanning(false);
    setImported(new Set());
  }, [open]);

  useEffect(() => {
    if (!open || !focusAddonId) {
      return;
    }
    const node = rowRefs.current.get(focusAddonId);
    node?.scrollIntoView({ block: "center" });
  }, [focusAddonId, open]);

  if (!open) {
    return null;
  }

  const installedCatalog = environment.addons.filter((id) => entries.some((entry) => entry.addon.id === id));
  const enabledCustom = (environment.customAddons ?? []).filter((entry) => entry.enabled !== false);
  const installedCount = installedCatalog.length + enabledCustom.length;
  const installed = new Set(environment.addons);

  const isInstalledEntry = (entry: AddonAvailability): boolean =>
    entry.custom ? entry.custom.enabled !== false : installed.has(entry.addon.id);

  const availableCount = entries.filter((entry) => entry.compatible && !isInstalledEntry(entry)).length;
  const blockedCount = entries.filter((entry) => !entry.compatible).length;

  const visible = entries.filter((entry) => {
    const isInstalled = isInstalledEntry(entry);
    if (filter === "installed" && !isInstalled) {
      return false;
    }
    if (filter === "available" && (!entry.compatible || isInstalled)) {
      return false;
    }
    if (filter === "blocked" && entry.compatible) {
      return false;
    }
    if (!query.trim()) {
      return true;
    }
    return addonGuideMatches(entry.addon, entry.custom, query);
  });

  const toggleExpanded = (id: string) => {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  /** 서버 plugins 폴더의 .jar 들을 읽어 옵니다. */
  const runScan = async () => {
    if (!workspace || scanning) {
      return;
    }
    setScanning(true);
    try {
      const result = await scanWorkspacePlugins(workspace);
      setScan(result);
      setNotice(result.message);
    } catch (error) {
      setScan(null);
      setNotice(error instanceof Error ? error.message : "plugins 폴더를 읽지 못했습니다.");
    } finally {
      setScanning(false);
    }
  };

  /** 스캔한 jar 하나를 커스텀 애드온으로 추가합니다. */
  const importJar = (item: PluginJarInfo) => {
    const result = addCustomAddon(environment, {
      name: item.name,
      version: item.version || "1.0.0",
      description: item.description,
      syntaxes: item.syntaxes,
      source: "jar"
    });
    if (result.blockedReason) {
      setNotice(result.blockedReason);
      return;
    }
    onChange(result.environment);
    setImported((previous) => new Set(previous).add(item.fileName));
    setNotice(
      `${item.name}을(를) 커스텀 애드온으로 가져왔습니다${
        item.syntaxes.length > 0 ? ` · 지원 구문 ${item.syntaxes.length}개` : " · 지원 구문은 직접 채워 주세요"
      }`
    );
  };

  /** 스캔한 jar 중 아직 안 가져온 것을 모두 추가합니다. */
  const importAllJars = () => {
    if (!scan) {
      return;
    }
    let next = environment;
    const done = new Set(imported);
    let added = 0;
    for (const item of scan.items) {
      if (item.error || done.has(item.fileName)) {
        continue;
      }
      const result = addCustomAddon(next, {
        name: item.name,
        version: item.version || "1.0.0",
        description: item.description,
        syntaxes: item.syntaxes,
        source: "jar"
      });
      if (result.entry) {
        next = result.environment;
        done.add(item.fileName);
        added += 1;
      }
    }
    if (added > 0) {
      onChange(next);
      setImported(done);
      setNotice(`plugins 폴더의 플러그인 ${added}개를 커스텀 애드온으로 가져왔습니다.`);
    } else {
      setNotice("새로 가져올 플러그인이 없습니다.");
    }
  };

  const pluginsLayout = workspace?.layout;
  const canScanPlugins = hasPluginsFolder(pluginsLayout);

  const toggle = (entry: AddonAvailability) => {
    if (entry.custom) {
      const result = toggleCustomAddon(environment, entry.addon.id);
      if (result.blockedReason) {
        setNotice(result.blockedReason);
        return;
      }
      setNotice(
        result.entry?.enabled === false
          ? `${entry.addon.name}을(를) 껐습니다. 자동완성·진단에서 빠집니다.`
          : `${entry.addon.name}을(를) 켰습니다. 진단과 자동완성이 갱신됩니다.`
      );
      onChange(result.environment);
      return;
    }
    if (!entry.compatible) {
      return;
    }
    if (installed.has(entry.addon.id)) {
      onChange({ ...environment, addons: environment.addons.filter((id) => id !== entry.addon.id) });
      return;
    }
    onChange({ ...environment, addons: [...environment.addons, entry.addon.id] });
  };

  const openCustomForm = (entry?: NonNullable<AddonAvailability["custom"]>) => {
    setCustomFormOpen(true);
    setFormError(null);
    setJarNotice(null);
    if (entry) {
      setEditingId(entry.id);
      setCustomDraft(draftFromEntry(entry));
    } else {
      setEditingId(null);
      setCustomDraft(EMPTY_DRAFT);
    }
  };

  const closeCustomForm = () => {
    setCustomFormOpen(false);
    setEditingId(null);
    setCustomDraft(EMPTY_DRAFT);
    setFormError(null);
    setJarNotice(null);
  };

  const saveCustom = () => {
    const input = {
      name: customDraft.name,
      version: customDraft.version,
      description: customDraft.description,
      syntaxes: normalizeCustomSyntaxes(customDraft.syntaxes)
    };
    if (!input.name.trim()) {
      setFormError("애드온 이름을 입력해 주세요.");
      return;
    }
    const result = editingId
      ? updateCustomAddon(environment, editingId, input)
      : addCustomAddon(environment, input);
    if (result.blockedReason || !result.entry) {
      setFormError(result.blockedReason ?? "커스텀 애드온을 저장하지 못했습니다.");
      return;
    }
    onChange(result.environment);
    setNotice(
      editingId
        ? `${result.entry.name} 정보를 고쳤습니다.`
        : `${result.entry.name} 커스텀 애드온을 추가했습니다 · 구문 ${result.entry.syntaxes.length}개`
    );
    closeCustomForm();
  };

  const deleteCustom = (entry: NonNullable<AddonAvailability["custom"]>) => {
    onChange(removeCustomAddon(environment, entry.id));
    if (editingId === entry.id) {
      closeCustomForm();
    }
    setNotice(`${entry.name} 커스텀 애드온을 삭제했습니다.`);
  };

  const loadJar = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setJarNotice("jar을 읽는 중…");
    try {
      const buffer = await file.arrayBuffer();
      const parsed = readAddonJar(new Uint8Array(buffer));
      if (parsed.entry) {
        setCustomDraft({
          name: parsed.entry.name,
          version: parsed.entry.version,
          description: parsed.entry.description,
          syntaxes: parsed.entry.syntaxes.join("\n")
        });
        const extras = parsed.manifest
          ? [
              parsed.manifest.commands.length > 0 ? `명령어 ${parsed.manifest.commands.length}개` : "",
              parsed.manifest.syntaxes.length > 0 ? `지원 구문 ${parsed.manifest.syntaxes.length}개` : ""
            ]
              .filter(Boolean)
              .join(" · ")
          : "";
        setJarNotice(
          `${parsed.manifest?.sourceFile ?? "plugin.yml"}에서 이름·버전을 읽었습니다${extras ? ` · ${extras}` : ""}. 저장을 눌러 추가하세요.`
        );
        return;
      }
      setCustomDraft((draft) => ({ ...draft, name: draft.name || addonNameFromFileName(file.name) }));
      setJarNotice(parsed.error ?? "plugin.yml을 찾지 못했습니다. 이름·버전을 직접 채워 주세요.");
    } catch {
      setCustomDraft((draft) => ({ ...draft, name: draft.name || addonNameFromFileName(file.name) }));
      setJarNotice("jar을 읽지 못했습니다. 이름·버전을 직접 채워 주세요.");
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
      <div className="addon-panel" role="dialog" aria-label="확장(애드온) 관리">
        <header className="settings-header">
          <div className="settings-heading">
            <div>
              <h2>확장 (애드온)</h2>
              <p>
                이 프로젝트의 버전에 맞는 애드온만 추가할 수 있습니다. 추가·제거는 즉시 진단과 자동완성에 반영됩니다.
                <br />
                <span className="addon-legend">
                  <span className="addon-legend-item">「인게임 MC …」 그 애드온이 실제 서버에서 도는 Minecraft 버전</span>
                  <span className="addon-legend-item both">「구버전~최신 지원」 구버전부터 최신 버전까지 한 버전으로 커버</span>
                  <span className="addon-legend-item custom">「커스텀」 직접 추가한 애드온 (버전 판정 없음)</span>
                </span>
                {pluginsLayout && pluginsLayout.kind !== "scripts" && (
                  <>
                    <br />
                    <span className="addon-server-note">
                      <Server size={11} /> {layoutSummary(pluginsLayout)}
                      {pluginsLayout.pluginsRoot ? ` · ${pluginsLayout.pluginsRoot}` : ""}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={15} />
          </button>
        </header>

        <div className="addon-toolbar">
          <div className="addon-version-chips">
            <span className="addon-chip">Minecraft {environment.minecraftVersion}</span>
            <span className="addon-chip">Skript {environment.skriptVersion}</span>
            <span className="addon-chip accent">설치 {installedCount}</span>
            {enabledCustom.length > 0 && <span className="addon-chip">커스텀 {enabledCustom.length}</span>}
          </div>
          <button className="ghost-btn addon-custom-open" onClick={() => openCustomForm()}>
            <Plus size={13} /> 커스텀 애드온 추가
          </button>
          <div className="addon-search">
            <Search size={13} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="애드온 · 문법 검색" />
          </div>
        </div>

        {(canScanPlugins || scan) && (
          <section className="plugin-scan" aria-label="서버 plugins 폴더 애드온">
            <div className="plugin-scan-head">
              <span>
                <Server size={13} /> 서버 plugins 폴더
              </span>
              <button className="mini-btn" onClick={() => void runScan()} disabled={scanning}>
                {scanning ? "읽는 중…" : scan ? "다시 읽기" : "jar 목록 읽기"}
              </button>
              {scan && scan.items.some((item) => !item.error) && (
                <button className="ghost-btn" onClick={importAllJars}>
                  <Plus size={12} /> 모두 가져오기
                </button>
              )}
            </div>
            <p className="plugin-scan-path">{scan?.pluginsRoot ?? pluginsLayout?.pluginsRoot}</p>
            {scan && scan.items.length === 0 && <p className="plugin-scan-empty">{scan.message}</p>}
            {scan && scan.items.length > 0 && (
              <ul className="plugin-scan-list">
                {scan.items.map((item) => (
                  <li key={item.path} className={item.error ? "blocked" : ""}>
                    <span className="plugin-scan-name">
                      {item.name}
                      {item.version && <em>{item.version}</em>}
                      {item.skriptAddon && <span className="addon-self">Skript 확장</span>}
                    </span>
                    <span className="plugin-scan-file">{item.fileName}</span>
                    {item.error ? (
                      <span className="plugin-scan-error">
                        <AlertTriangle size={11} /> {item.error}
                      </span>
                    ) : (
                      <button
                        className="addon-toggle add"
                        onClick={() => importJar(item)}
                        disabled={imported.has(item.fileName)}
                      >
                        <Plus size={12} /> {imported.has(item.fileName) ? "가져옴" : "가져오기"}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="plugin-scan-hint">
              jar 안의 plugin.yml 에서 이름·버전·지원 구문을 읽습니다. 읽은 애드온은 이 프로젝트에만 적용되고 서버 설정은
              바뀌지 않습니다.
            </p>
          </section>
        )}

        <div className="addon-filters">
          {(
            [
              { id: "all", label: `전체 ${entries.length}` },
              { id: "installed", label: `설치됨 ${installedCount}` },
              { id: "available", label: `추가 가능 ${availableCount}` },
              { id: "blocked", label: `비호환 ${blockedCount}` }
            ] as Array<{ id: Filter; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              className={`addon-filter ${filter === item.id ? "active" : ""}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {customFormOpen && (
          <section className="custom-addon-form" aria-label="커스텀 애드온 추가">
            <div className="custom-addon-form-head">
              <span>
                <FileArchive size={13} /> {editingId ? "커스텀 애드온 수정" : "커스텀 애드온 추가"}
              </span>
              <button className="icon-btn" onClick={closeCustomForm} aria-label="입력 닫기">
                <X size={13} />
              </button>
            </div>
            <p className="custom-addon-hint">
              카탈로그에 없는 애드온을 직접 붙입니다. 입력한 지원 구문은 이 프로젝트의 자동완성 후보가 되고, 서버에는 해당
              플러그인의 <code>.jar</code>가 설치되어 있어야 실제로 동작합니다.
            </p>
            <label className="custom-addon-jar">
              <Upload size={13} />
              <span>.jar 파일 불러오기</span>
              <input
                type="file"
                accept=".jar,application/java-archive"
                onChange={(event) => {
                  void loadJar(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
            {jarNotice && <p className="custom-addon-jar-note">{jarNotice}</p>}
            <div className="custom-addon-grid">
              <label className="field">
                <span>이름 *</span>
                <input
                  value={customDraft.name}
                  onChange={(event) => setCustomDraft({ ...customDraft, name: event.target.value })}
                  placeholder="예: SkriptTool NameTag"
                />
              </label>
              <label className="field">
                <span>버전</span>
                <input
                  value={customDraft.version}
                  onChange={(event) => setCustomDraft({ ...customDraft, version: event.target.value })}
                  placeholder="1.0.0"
                />
              </label>
            </div>
            <label className="field">
              <span>설명</span>
              <input
                value={customDraft.description}
                onChange={(event) => setCustomDraft({ ...customDraft, description: event.target.value })}
                placeholder="이 애드온이 무엇을 하는지 한 줄로 적어 주세요"
              />
            </label>
            <label className="field">
              <span>지원 구문 (한 줄에 하나)</span>
              <textarea
                rows={4}
                value={customDraft.syntaxes}
                onChange={(event) => setCustomDraft({ ...customDraft, syntaxes: event.target.value })}
                placeholder={"set nametag of %player% to %string%\nreset nametag of %player%"}
              />
            </label>
            <p className="custom-addon-hint">
              <code>%player%</code>, <code>%string%</code>처럼 적으면 자동완성에서 그 자리를 탭으로 넘길 수 있는 칸으로
              바꿉니다. <code>on ...</code>으로 시작하는 구문은 들여쓰기 0(트리거 자리)에서 나옵니다.
            </p>
            {formError && (
              <p className="custom-addon-error">
                <AlertTriangle size={12} /> {formError}
              </p>
            )}
            <div className="custom-addon-actions">
              <button className="ghost-btn" onClick={closeCustomForm}>
                취소
              </button>
              <button className="ghost-btn primary" onClick={saveCustom}>
                <Check size={13} /> {editingId ? "수정 저장" : "추가"}
              </button>
            </div>
          </section>
        )}

        <div className="addon-scroll">
          {visible.length === 0 && (
            <div className="addon-empty">
              <Boxes size={18} />
              <strong>조건에 맞는 애드온이 없습니다</strong>
              <p>
                검색어 <code>{query || "(없음)"}</code> 나 필터 때문에 모두 숨겨졌습니다. 검색어를 지우거나 필터를
                ‘전체’로 바꾸면 다시 보입니다.
              </p>
              <button
                className="ghost-btn"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
              >
                검색·필터 초기화
              </button>
            </div>
          )}
          {visible.map((entry) => {
            const isInstalled = isInstalledEntry(entry);
            const focused = focusAddonId === entry.addon.id;
            const custom = entry.custom;
            const guide = buildAddonGuide(entry.addon, custom);
            const isExpanded = expanded.has(entry.addon.id);
            return (
              <div
                key={entry.addon.id}
                ref={(node) => {
                  if (node) {
                    rowRefs.current.set(entry.addon.id, node);
                  } else {
                    rowRefs.current.delete(entry.addon.id);
                  }
                }}
                className={`addon-row ${isInstalled ? "installed" : ""} ${entry.compatible ? "" : "blocked"} ${
                  focused ? "focused" : ""
                } ${custom ? "custom" : ""}`}
              >
                <div className="addon-row-body">
                  <div className="addon-row-title">
                    <span className="addon-name">{entry.addon.name}</span>
                    <span className="addon-ver">{entry.latestVersion}</span>
                    {custom ? (
                      <span className="addon-cat custom">커스텀</span>
                    ) : (
                      <span className={`addon-cat ${entry.addon.category}`}>{categoryLabel[entry.addon.category]}</span>
                    )}
                    {entry.addon.selfSupported && <span className="addon-self">자체 지원</span>}
                    <span
                      className="addon-mc"
                      title={
                        custom
                          ? "커스텀 애드온은 버전 판정을 하지 않습니다. 서버에서 직접 확인해 주세요."
                          : `인게임 지원 버전: Minecraft ${entry.addon.inGameVersions}`
                      }
                    >
                      {custom ? "버전 직접 확인" : inGameVersionLabel(entry.addon)}
                    </span>
                    {entry.addon.supportsLegacyAndLatest && (
                      <span className="addon-both" title={legacyAndLatestHint(entry.addon)}>
                        구버전~최신 지원
                      </span>
                    )}
                    {entry.addon.requires && <span className="addon-needs">+ {entry.addon.requires.join(", ")}</span>}
                  </div>
                  <p className="addon-desc">{entry.addon.description}</p>
                  {legacyAndLatestHint(entry.addon) && (
                    <p className="addon-legacy-note">{legacyAndLatestHint(entry.addon)}</p>
                  )}
                  {entry.addon.sample && <code className="addon-sample">{entry.addon.sample}</code>}
                  {isExpanded && (
                    <div className="addon-guide">
                      {guide.summary.length > 1 && (
                        <div className="addon-guide-block">
                          <span className="addon-guide-title">
                            <Info size={11} /> 기능
                          </span>
                          <ul className="addon-guide-summary">
                            {guide.summary.map((sentence) => (
                              <li key={sentence}>{sentence}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {guide.syntaxGuide.length > 0 && (
                        <div className="addon-guide-block">
                          <span className="addon-guide-title">대표 구문과 용도</span>
                          <ul className="addon-guide-syntax">
                            {guide.syntaxGuide.map((item) => (
                              <li key={item.label}>
                                <code>{item.label}</code>
                                <span className="addon-guide-usage">{item.usage}</span>
                                {item.detail && <span className="addon-guide-detail">{item.detail}</span>}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {guide.cautions.length > 0 && (
                        <div className="addon-guide-block cautions">
                          <span className="addon-guide-title">
                            <AlertTriangle size={11} /> 주의사항
                          </span>
                          <ul className="addon-guide-cautions">
                            {guide.cautions.map((caution) => (
                              <li key={caution}>{caution}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                  {!custom && (entry.addon.examples?.length ?? 0) > 1 && (
                    <div className="addon-examples">
                      {entry.addon.examples!.slice(1, 7).map((syntax) => (
                        <code className="addon-sample" key={syntax}>
                          {syntax}
                        </code>
                      ))}
                    </div>
                  )}
                  {custom && custom.syntaxes.length > 1 && (
                    <div className="addon-examples">
                      {custom.syntaxes.slice(1, 7).map((syntax) => (
                        <code className="addon-sample" key={syntax}>
                          {syntax}
                        </code>
                      ))}
                    </div>
                  )}
                  {custom && (
                    <p className="addon-custom-source">
                      {custom.source === "jar" ? "jar에서 읽음" : "직접 입력"} · 지원 구문 {custom.syntaxes.length}개
                      {custom.enabled === false ? " · 꺼짐" : ""}
                    </p>
                  )}
                  {!entry.compatible && (
                    <div className="addon-reason">
                      <AlertTriangle size={12} />
                      {entry.reasons.join(" · ")}
                    </div>
                  )}
                </div>
                <div className="addon-row-actions">
                  <button
                    className={`addon-toggle guide ${isExpanded ? "open" : ""}`}
                    onClick={() => toggleExpanded(entry.addon.id)}
                    title={isExpanded ? "설명 접기" : "기능 설명·대표 구문·주의사항 보기"}
                    aria-expanded={isExpanded}
                  >
                    {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    설명
                  </button>
                  <button
                    className={`addon-toggle ${isInstalled ? "remove" : "add"}`}
                    disabled={!entry.compatible}
                    onClick={() => toggle(entry)}
                    title={
                      custom
                        ? custom.enabled === false
                          ? "켜기 (자동완성·진단에 포함)"
                          : "끄기 (자동완성·진단에서 제외)"
                        : entry.compatible
                          ? isInstalled
                            ? "제거"
                            : "추가"
                          : entry.reasons.join(" · ")
                    }
                  >
                    {custom ? <Power size={13} /> : isInstalled ? <Trash2 size={13} /> : <Plus size={13} />}
                    {custom ? (isInstalled ? "끄기" : "켜기") : isInstalled ? "제거" : "추가"}
                  </button>
                  {custom && (
                    <>
                      <button
                        className="addon-toggle edit"
                        onClick={() => openCustomForm(custom)}
                        title="이름·버전·지원 구문 수정"
                      >
                        <Pencil size={13} /> 수정
                      </button>
                      <button
                        className="addon-toggle remove"
                        onClick={() => deleteCustom(custom)}
                        title="커스텀 애드온 삭제"
                      >
                        <Trash2 size={13} /> 삭제
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <footer className="addon-footer">
          <span className="addon-footer-status">
            <Check size={12} /> {installedCount}개 설치됨
            {enabledCustom.length > 0 ? ` (커스텀 ${enabledCustom.length})` : ""}
          </span>
          {notice && <span className="addon-footer-notice">{notice}</span>}
          <span className="addon-footer-path">{configPathLabel}</span>
        </footer>
      </div>
    </div>
  );
}
