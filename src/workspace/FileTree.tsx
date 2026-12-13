import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  PanelLeft,
  Pencil,
  RefreshCw,
  Server,
  Trash2,
  X
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { countFiles, type FileNode, type TreeNode, type WorkspaceState } from "./types";
import { layoutBadge, layoutSummary } from "./layout";

type Props = {
  workspace: WorkspaceState;
  activePath: string | null;
  onOpenFile: (node: FileNode) => void;
  onOpenFolder: () => void;
  onRefresh: () => void;
  onCreateFile: (name: string) => Promise<boolean>;
  /** 빈 폴더 만들기 (v2.15) */
  onCreateFolder: (name: string) => Promise<boolean>;
  /** 이름 바꾸기 (v2.15) — `.sk` 파일 */
  onRenameFile: (node: FileNode, nextName: string) => Promise<boolean>;
  /** 삭제 (v2.15) — 파일 또는 빈 폴더 */
  onDeleteFile: (node: FileNode) => Promise<boolean>;
  /** 읽기 전용(원격 방에 읽기 권한으로 들어옴)이면 만들기·이름 바꾸기·삭제를 감춥니다. */
  readOnly: boolean;
  onCollapse: () => void;
  creating: boolean;
  onRequestCreate: () => void;
  onCancelCreate: () => void;
};

type FileRowActions = {
  readOnly: boolean;
  activePath: string | null;
  onOpenFile: (node: FileNode) => void;
  onRenameFile: (node: FileNode, nextName: string) => Promise<boolean>;
  onDeleteFile: (node: FileNode) => Promise<boolean>;
};

function FolderRows({
  node,
  depth,
  actions,
  onRenameFile,
  onDeleteFile
}: {
  node: Extract<TreeNode, { kind: "folder" }>;
  depth: number;
  actions: FileRowActions;
  onRenameFile: (node: FileNode, nextName: string) => Promise<boolean>;
  onDeleteFile: (node: FileNode) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(true);

  return (
    <div className="tree-group">
      <button className="tree-row folder" style={{ paddingLeft: 8 + depth * 12 }} onClick={() => setOpen((value) => !value)}>
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        {open ? <FolderOpen size={14} /> : <Folder size={14} />}
        <span className="tree-name">{node.name}</span>
      </button>
      {open &&
        node.children.map((child) =>
          child.kind === "folder" ? (
            <FolderRows
              key={child.path}
              node={child}
              depth={depth + 1}
              actions={actions}
              onRenameFile={onRenameFile}
              onDeleteFile={onDeleteFile}
            />
          ) : (
            <FileRow
              key={child.path}
              node={child}
              depth={depth + 1}
              activePath={actions.activePath}
              onOpenFile={actions.onOpenFile}
              readOnly={actions.readOnly}
              onRenameFile={onRenameFile}
              onDeleteFile={onDeleteFile}
            />
          )
        )}
    </div>
  );
}

function FileRow({
  node,
  depth,
  activePath,
  onOpenFile,
  readOnly,
  onRenameFile,
  onDeleteFile
}: {
  node: FileNode;
  depth: number;
  activePath: string | null;
  onOpenFile: (node: FileNode) => void;
  readOnly: boolean;
  onRenameFile: (node: FileNode, nextName: string) => Promise<boolean>;
  onDeleteFile: (node: FileNode) => Promise<boolean>;
}) {
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(node.name);
  const [confirming, setConfirming] = useState(false);
  const active = activePath === node.path;

  const submitRename = async (event: FormEvent) => {
    event.preventDefault();
    const next = draftName.trim();
    if (!next || next === node.name) {
      setRenaming(false);
      return;
    }
    const renamed = await onRenameFile(node, next);
    if (renamed) {
      setRenaming(false);
    }
  };

  if (renaming) {
    return (
      <form className="tree-rename" style={{ paddingLeft: 18 + depth * 12 }} onSubmit={submitRename}>
        <input
          autoFocus
          value={draftName}
          aria-label={`${node.name} 새 이름`}
          onChange={(event) => setDraftName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setRenaming(false);
            }
          }}
        />
        <button className="mini-btn" type="submit" title="이름 바꾸기">
          확인
        </button>
        <button className="icon-btn small" type="button" title="취소" onClick={() => setRenaming(false)}>
          <X size={13} />
        </button>
      </form>
    );
  }

  return (
    <div className={`tree-row-wrap ${active ? "active" : ""}`}>
      <div className={`tree-row file ${active ? "active" : ""}`} style={{ paddingLeft: 18 + depth * 12 }}>
        <button className="tree-row-main" onClick={() => onOpenFile(node)} title={node.relativePath}>
          <FileCode2 size={14} />
          <span className="tree-name">{node.name}</span>
        </button>
        {!readOnly && (
          <span className="tree-row-actions">
            <button
              type="button"
              title="이름 바꾸기"
              aria-label={`${node.name} 이름 바꾸기`}
              onClick={() => {
                setDraftName(node.name);
                setRenaming(true);
                setConfirming(false);
              }}
            >
              <Pencil size={12} />
            </button>
            <button
              type="button"
              className="danger"
              title="삭제"
              aria-label={`${node.name} 삭제`}
              onClick={() => setConfirming((value) => !value)}
            >
              <Trash2 size={12} />
            </button>
          </span>
        )}
      </div>
      {confirming && (
        <div className="tree-confirm">
          <span>
            <strong>{node.name}</strong> 지울까요?
          </span>
          <button
            className="mini-btn danger"
            onClick={() => {
              void onDeleteFile(node).then((deleted) => {
                if (deleted) {
                  setConfirming(false);
                }
              });
            }}
          >
            지우기
          </button>
          <button className="ghost-btn small" onClick={() => setConfirming(false)}>
            취소
          </button>
        </div>
      )}
    </div>
  );
}

export function FileTree({
  workspace,
  activePath,
  onOpenFile,
  onOpenFolder,
  onRefresh,
  onCreateFile,
  onCreateFolder,
  onRenameFile,
  onDeleteFile,
  readOnly,
  onCollapse,
  creating,
  onRequestCreate,
  onCancelCreate
}: Props) {
  const [draftName, setDraftName] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [folderDraft, setFolderDraft] = useState("");
  const actions: FileRowActions = { readOnly, activePath, onOpenFile, onRenameFile, onDeleteFile };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const name = draftName.trim();
    if (!name) {
      return;
    }
    const created = await onCreateFile(name);
    if (created) {
      setDraftName("");
      onCancelCreate();
    }
  };

  const submitFolder = async (event: FormEvent) => {
    event.preventDefault();
    const name = folderDraft.trim();
    if (!name) {
      return;
    }
    const created = await onCreateFolder(name);
    if (created) {
      setFolderDraft("");
      setCreatingFolder(false);
    }
  };

  return (
    <div className="sidebar-inner">
      <div className="sidebar-header">
        <span className="sidebar-title">프로젝트</span>
        <div className="sidebar-actions">
          {!readOnly && (
            <>
              <button className="icon-btn" title="새 .sk 파일 (파일 이름에 폴더 경로도 쓸 수 있어요)" onClick={onRequestCreate}>
                <FilePlus2 size={15} />
              </button>
              <button
                className="icon-btn"
                title="새 폴더 만들기 (예: gui)"
                onClick={() => {
                  setCreatingFolder(true);
                  onCancelCreate();
                }}
              >
                <FolderPlus size={15} />
              </button>
            </>
          )}
          <button className="icon-btn" title="다른 프로젝트 폴더 열기 (Ctrl/Cmd+O)" onClick={onOpenFolder}>
            <FolderOpen size={15} />
          </button>
          <button className="icon-btn" title="폴더 내용이 바뀌었을 때 목록 새로고침" onClick={onRefresh}>
            <RefreshCw size={14} />
          </button>
          <button className="icon-btn" title="사이드바 접기 (Ctrl/Cmd+B)" onClick={onCollapse}>
            <PanelLeft size={15} />
          </button>
        </div>
      </div>

      <div className="tree-root" title={workspace.root.path}>
        <Folder size={13} />
        <span>{workspace.root.name}</span>
        <span className="tree-count">{countFiles(workspace.tree)}</span>
      </div>

      {layoutBadge(workspace.layout) && (
        <div className="tree-layout" title={layoutSummary(workspace.layout)}>
          <Server size={12} />
          <span>{layoutBadge(workspace.layout)}</span>
        </div>
      )}

      {readOnly && (
        <div className="tree-readonly" title="방장이 읽기 전용 권한을 주었습니다">
          읽기 전용 · 저장·만들기·삭제가 잠겨 있어요
        </div>
      )}

      {creating && (
        <form className="new-file-form" onSubmit={submit}>
          <input
            autoFocus
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            placeholder="예: shop.sk 또는 gui/shop.sk"
            aria-label="새 Skript 파일 이름"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                onCancelCreate();
                setDraftName("");
              }
            }}
          />
          <button className="mini-btn" type="submit" title="만들기">
            만들기
          </button>
          <button
            className="icon-btn small"
            type="button"
            title="취소"
            onClick={() => {
              onCancelCreate();
              setDraftName("");
            }}
          >
            <X size={13} />
          </button>
        </form>
      )}

      {creatingFolder && (
        <form className="new-file-form" onSubmit={submitFolder}>
          <input
            autoFocus
            value={folderDraft}
            onChange={(event) => setFolderDraft(event.target.value)}
            placeholder="예: gui"
            aria-label="새 폴더 이름"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setCreatingFolder(false);
                setFolderDraft("");
              }
            }}
          />
          <button className="mini-btn" type="submit" title="폴더 만들기">
            만들기
          </button>
          <button
            className="icon-btn small"
            type="button"
            title="취소"
            onClick={() => {
              setCreatingFolder(false);
              setFolderDraft("");
            }}
          >
            <X size={13} />
          </button>
        </form>
      )}

      <div className="tree-scroll">
        {workspace.tree.length === 0 ? (
          <div className="tree-empty">
            <FilePlus2 size={18} />
            <strong>아직 .sk 파일이 없습니다</strong>
            <p>
              첫 파일을 만들면 바로 손코딩할 수 있습니다. 이름에 <code>gui/shop.sk</code> 처럼 폴더를 함께 쓰면 폴더도
              만들어집니다.
            </p>
            {!readOnly ? (
              <button className="mini-btn" onClick={onRequestCreate}>
                첫 파일 만들기
              </button>
            ) : (
              <p className="tree-readonly-note">방장이 파일을 만들 때까지 기다려 주세요.</p>
            )}
            <button className="ghost-btn small" onClick={onOpenFolder}>
              다른 폴더 열기
            </button>
          </div>
        ) : (
          workspace.tree.map((node) =>
            node.kind === "folder" ? (
              <FolderRows
                key={node.path}
                node={node}
                depth={0}
                actions={actions}
                onRenameFile={onRenameFile}
                onDeleteFile={onDeleteFile}
              />
            ) : (
              <FileRow
                key={node.path}
                node={node}
                depth={0}
                activePath={activePath}
                onOpenFile={onOpenFile}
                readOnly={readOnly}
                onRenameFile={onRenameFile}
                onDeleteFile={onDeleteFile}
              />
            )
          )
        )}
      </div>

      <div className="sidebar-foot">
        <span className={`mode-dot ${workspace.kind}`} />
        {workspace.kind === "electron" && <span>{layoutSummary(workspace.layout)} · 저장하면 서버 scripts 로 바로 저장됩니다</span>}
        {workspace.kind === "browser" && <span>브라우저 폴더 연결</span>}
        {workspace.kind === "memory" && <span>예제 워크스페이스 · 새로고침하면 초기화</span>}
        {workspace.kind === "room" && (
          <span>
            원격 방 · {workspace.room?.permission === "read" ? "읽기 전용" : "읽기+쓰기"} · {workspace.room?.nickname}
          </span>
        )}
      </div>
    </div>
  );
}
