import React, { useMemo, useRef, useState } from 'react';
import {
  Bold,
  Check,
  CheckSquare,
  Code,
  Download,
  ExternalLink,
  FileText,
  Folder as FolderIcon,
  FolderPlus,
  Heading2,
  Image as ImageIcon,
  Italic,
  List,
  Lock,
  Moon,
  Paperclip,
  PenTool,
  Pin,
  Plus,
  Quote,
  RotateCcw,
  Search,
  Sun,
  Tag,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  Attachment,
  ContentSurface,
  EditorMode,
  Folder,
  Note,
  SystemFilter,
  ThemeMode,
} from '../types/folium';
import { downloadTextFile, formatBytes, formatRelativeDate, hashPin, verifyPin } from '../utils/crypto';
import { MarkdownPreview } from '../utils/markdown';
import { SketchCanvas } from './SketchCanvas';

interface WorkspaceViewProps {
  notes: Note[];
  folders: Folder[];
  selectedNoteId: string | null;
  theme: ThemeMode;
  editorMode: EditorMode;
  saveStatus: 'saved' | 'saving';
  lastSavedAt: string | null;
  onSelectNote: (id: string) => void;
  onCreateNote: (folderId?: string | null) => void;
  onUpdateNote: (id: string, patch: Partial<Note>) => void;
  onDeleteNote: (id: string) => void;
  onCreateFolder: (name: string) => void;
  onRenameFolder: (id: string, name: string) => void;
  onDeleteFolder: (id: string) => void;
  onToggleTheme: () => void;
  onChangeEditorMode: (mode: EditorMode) => void;
  onResetDemoData: () => void;
  onNotify: (message: string) => void;
}

const MAX_ATTACHMENT_BYTES = 1_800_000;

export function WorkspaceView({
  notes,
  folders,
  selectedNoteId,
  theme,
  editorMode,
  saveStatus,
  lastSavedAt,
  onSelectNote,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onToggleTheme,
  onChangeEditorMode,
  onResetDemoData,
  onNotify,
}: WorkspaceViewProps) {
  const [systemFilter, setSystemFilter] = useState<SystemFilter>('all');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [surface, setSurface] = useState<ContentSurface>('markdown');

  // Inline folder CRUD state
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');

  // Tag input
  const [tagDraft, setTagDraft] = useState('');

  // Session-unlocked note IDs
  const [unlockedIds, setUnlockedIds] = useState<Record<string, boolean>>({});

  // Inline dialogs (never window.alert / window.prompt)
  const [lockModal, setLockModal] = useState<null | { mode: 'set' | 'unlock'; noteId: string }>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [confirmDeleteNote, setConfirmDeleteNote] = useState<Note | null>(null);
  const [confirmDeleteFolder, setConfirmDeleteFolder] = useState<Folder | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(null);

  const editorRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const note of notes) {
      for (const tag of note.tags) {
        const clean = tag.trim().toLowerCase();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [notes]);

  const folderCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const note of notes) {
      if (note.folderId) map.set(note.folderId, (map.get(note.folderId) ?? 0) + 1);
    }
    return map;
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((note) => {
        if (activeFolderId && note.folderId !== activeFolderId) return false;
        if (!activeFolderId) {
          if (systemFilter === 'pinned' && !note.isPinned) return false;
          if (systemFilter === 'locked' && !note.isLocked) return false;
          if (systemFilter === 'unfiled' && note.folderId !== null) return false;
        }
        if (activeTag && !note.tags.includes(activeTag)) return false;
        if (q) {
          const inTitle = note.title.toLowerCase().includes(q);
          const inTags = note.tags.some((t) => t.toLowerCase().includes(q));
          const inContent =
            (!note.isLocked || unlockedIds[note.id]) && note.content.toLowerCase().includes(q);
          if (!inTitle && !inTags && !inContent) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [notes, activeFolderId, systemFilter, activeTag, searchQuery, unlockedIds]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId],
  );

  const isSelectedLocked =
    !!selectedNote && selectedNote.isLocked && !unlockedIds[selectedNote.id];

  const handleSelectSystem = (filter: SystemFilter) => {
    setSystemFilter(filter);
    setActiveFolderId(null);
  };

  const handleSubmitNewFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    onCreateFolder(trimmed);
    setNewFolderName('');
    setAddingFolder(false);
  };

  const handleSubmitRenameFolder = (id: string) => {
    const trimmed = editingFolderName.trim();
    if (trimmed) onRenameFolder(id, trimmed);
    setEditingFolderId(null);
    setEditingFolderName('');
  };

  const insertMarkdown = (before: string, after = '', placeholder = 'text') => {
    if (!selectedNote || !editorRef.current) return;
    const el = editorRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = selectedNote.content.slice(start, end) || placeholder;
    const next =
      selectedNote.content.slice(0, start) +
      before +
      selected +
      after +
      selectedNote.content.slice(end);
    onUpdateNote(selectedNote.id, { content: next });
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const handleToggleTaskLine = (lineIdx: number) => {
    if (!selectedNote) return;
    const lines = selectedNote.content.split('\n');
    const line = lines[lineIdx];
    if (!line) return;
    if (/^\s*-\s+\[ \]/.test(line)) {
      lines[lineIdx] = line.replace('[ ]', '[x]');
    } else if (/^\s*-\s+\[[xX]\]/.test(line)) {
      lines[lineIdx] = line.replace(/\[[xX]\]/, '[ ]');
    }
    onUpdateNote(selectedNote.id, { content: lines.join('\n') });
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNote) return;
    const cleaned = tagDraft.trim().toLowerCase().replace(/^#+/, '').replace(/\s+/g, '-');
    if (!cleaned || selectedNote.tags.includes(cleaned)) {
      setTagDraft('');
      return;
    }
    onUpdateNote(selectedNote.id, { tags: [...selectedNote.tags, cleaned] });
    setTagDraft('');
  };

  const handleRemoveTag = (tag: string) => {
    if (!selectedNote) return;
    onUpdateNote(selectedNote.id, { tags: selectedNote.tags.filter((t) => t !== tag) });
  };

  const handleAttachFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedNote || !e.target.files) return;
    const files = Array.from(e.target.files);
    e.target.value = '';

    files.forEach((file) => {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const isImage = file.type.startsWith('image/');
      if (!isPdf && !isImage) {
        onNotify(`Unsupported file type: ${file.name}. Choose an image or PDF.`);
        return;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        onNotify(`${file.name} exceeds 1.8 MB browser storage limit.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const attachment: Attachment = {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          noteId: selectedNote.id,
          kind: isPdf ? 'pdf' : 'image',
          name: file.name,
          mimeType: file.type || (isPdf ? 'application/pdf' : 'image/png'),
          sizeBytes: file.size,
          dataUrl: reader.result,
          createdAt: new Date().toISOString(),
        };
        onUpdateNote(selectedNote.id, {
          attachments: [...selectedNote.attachments, attachment],
        });
        onNotify(`Attached ${file.name}`);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveAttachment = (attachmentId: string) => {
    if (!selectedNote) return;
    onUpdateNote(selectedNote.id, {
      attachments: selectedNote.attachments.filter((a) => a.id !== attachmentId),
    });
  };

  const handleLockClick = () => {
    if (!selectedNote) return;
    setPinInput('');
    setPinError('');
    if (selectedNote.isLocked) {
      if (unlockedIds[selectedNote.id]) {
        // Re-lock right away
        setUnlockedIds((prev) => {
          const next = { ...prev };
          delete next[selectedNote.id];
          return next;
        });
        onNotify('Note locked');
      } else {
        setLockModal({ mode: 'unlock', noteId: selectedNote.id });
      }
    } else {
      setLockModal({ mode: 'set', noteId: selectedNote.id });
    }
  };

  const handleRemoveLock = () => {
    if (!selectedNote) return;
    onUpdateNote(selectedNote.id, { isLocked: false, lockHash: null });
    setUnlockedIds((prev) => {
      const next = { ...prev };
      delete next[selectedNote.id];
      return next;
    });
    onNotify('Lock removed from note');
  };

  const handleConfirmPinModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lockModal) return;
    const note = notes.find((n) => n.id === lockModal.noteId);
    if (!note) return;

    if (lockModal.mode === 'set') {
      if (pinInput.trim().length < 4) {
        setPinError('Enter at least 4 characters.');
        return;
      }
      const hashed = await hashPin(pinInput);
      onUpdateNote(note.id, { isLocked: true, lockHash: hashed });
      setUnlockedIds((prev) => {
        const next = { ...prev };
        delete next[note.id];
        return next;
      });
      setLockModal(null);
      setPinInput('');
      setPinError('');
      onNotify('Note locked with PIN');
    } else {
      const ok = await verifyPin(pinInput, note.lockHash);
      if (!ok) {
        setPinError('Incorrect PIN. Demo locked note uses 1234.');
        return;
      }
      setUnlockedIds((prev) => ({ ...prev, [note.id]: true }));
      setLockModal(null);
      setPinInput('');
      setPinError('');
    }
  };

  const handleExportMarkdown = () => {
    if (!selectedNote) return;
    const slug = (selectedNote.title || 'untitled')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const frontmatter = `---\ntitle: ${selectedNote.title}\ntags: [${selectedNote.tags.join(', ')}]\nupdated: ${selectedNote.updatedAt}\n---\n\n`;
    downloadTextFile(`${slug || 'note'}.md`, frontmatter + selectedNote.content, 'text/markdown');
    onNotify(`Exported ${slug || 'note'}.md`);
  };

  const getSnippet = (note: Note): string => {
    if (note.isLocked && !unlockedIds[note.id]) return 'Locked note — enter PIN to view';
    const stripped = note.content
      .replace(/^#{1,4}\s+/gm, '')
      .replace(/```[\s\S]*?```/g, '[code block]')
      .replace(/[*_`>-]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return stripped.slice(0, 88) || 'Empty note';
  };

  const pinnedCount = notes.filter((n) => n.isPinned).length;
  const lockedCount = notes.filter((n) => n.isLocked).length;
  const unfiledCount = notes.filter((n) => n.folderId === null).length;

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-57px)] min-h-[620px] bg-white dark:bg-[#0d1117]">
      {/* Column 1: Left Navigation Rail (236px) */}
      <aside className="w-full lg:w-[236px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-[#f6f7f9] dark:bg-[#11161d] flex flex-col max-h-[240px] lg:max-h-none overflow-y-auto">
        <div className="p-3 space-y-5 flex-1">
          {/* Primary Views */}
          <div>
            <p className="px-2.5 pb-1.5 text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
              Library
            </p>
            <nav className="space-y-0.5">
              {(
                [
                  { id: 'all', label: 'All Notes', count: notes.length, icon: FileText },
                  { id: 'pinned', label: 'Pinned', count: pinnedCount, icon: Pin },
                  { id: 'locked', label: 'Locked', count: lockedCount, icon: Lock },
                  { id: 'unfiled', label: 'Unfiled', count: unfiledCount, icon: FolderIcon },
                ] as const
              ).map(({ id, label, count, icon: Icon }) => {
                const active = activeFolderId === null && systemFilter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectSystem(id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-800/90 text-slate-950 dark:text-white font-semibold shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/55 dark:hover:bg-slate-800/50 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active ? 'text-accent-600 dark:text-accent-400' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <span className="truncate">{label}</span>
                    </span>
                    <span className="text-[11.5px] font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Folders */}
          <div>
            <div className="flex items-center justify-between px-2.5 pb-1.5">
              <p className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">Folders</p>
              <button
                type="button"
                onClick={() => setAddingFolder((v) => !v)}
                className="p-0.5 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                title="Create folder"
                aria-label="Create folder"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            {addingFolder && (
              <form onSubmit={handleSubmitNewFolder} className="px-1.5 pb-2">
                <div className="flex items-center gap-1">
                  <input
                    autoFocus
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Folder name"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-accent-600/40 dark:focus:ring-accent-400/40"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1.5 rounded-md bg-accent-600 text-white text-xs font-medium hover:bg-accent-700 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-0.5">
              {folders.map((folder) => {
                const active = activeFolderId === folder.id;
                const count = folderCounts.get(folder.id) ?? 0;

                if (editingFolderId === folder.id) {
                  return (
                    <form
                      key={folder.id}
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSubmitRenameFolder(folder.id);
                      }}
                      className="px-1.5 py-1"
                    >
                      <input
                        autoFocus
                        value={editingFolderName}
                        onChange={(e) => setEditingFolderName(e.target.value)}
                        onBlur={() => handleSubmitRenameFolder(folder.id)}
                        className="w-full px-2 py-1 text-xs rounded border border-accent-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none"
                      />
                    </form>
                  );
                }

                return (
                  <div
                    key={folder.id}
                    className={`group flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors ${
                      active
                        ? 'bg-white dark:bg-slate-800/90 text-slate-950 dark:text-white font-semibold shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/55 dark:hover:bg-slate-800/50 font-medium'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFolderId(folder.id);
                        setSystemFilter('all');
                      }}
                      onDoubleClick={() => {
                        setEditingFolderId(folder.id);
                        setEditingFolderName(folder.name);
                      }}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                      title="Double-click to rename"
                    >
                      <FolderIcon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active ? 'text-accent-600 dark:text-accent-400' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <span className="truncate">{folder.name}</span>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[11.5px] font-mono text-slate-400 dark:text-slate-500 tabular-nums group-hover:hidden">
                        {count}
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteFolder(folder)}
                        className="hidden group-hover:inline-flex p-0.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                        title="Delete folder"
                        aria-label={`Delete folder ${folder.name}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tags */}
          <div>
            <div className="flex items-center justify-between px-2.5 pb-1.5">
              <p className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">Tags</p>
              {activeTag && (
                <button
                  type="button"
                  onClick={() => setActiveTag(null)}
                  className="text-[11px] text-accent-600 dark:text-accent-400 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1 px-1.5">
              {allTags.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500 px-1">No tags yet</p>
              ) : (
                allTags.map(([tag, count]) => {
                  const active = activeTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setActiveTag(active ? null : tag)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[12px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-accent-600 text-white dark:bg-accent-400 dark:text-slate-950 font-medium'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>#{tag}</span>
                      <span
                        className={`text-[10.5px] font-mono tabular-nums ${
                          active ? 'opacity-80' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Bottom Utility Actions */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>
          <button
            type="button"
            onClick={onResetDemoData}
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Restore sample notes"
            aria-label="Restore sample notes"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* Column 2: Note List (292px) */}
      <section className="w-full lg:w-[292px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1117] flex flex-col max-h-[260px] lg:max-h-none">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, body, tags..."
              className="w-full pl-8 pr-8 py-2 text-[13px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent-600/35 dark:focus:ring-accent-400/35"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center justify-between text-[11.5px] text-slate-500 dark:text-slate-400 px-0.5">
            <span className="tabular-nums">
              {filteredNotes.length} {filteredNotes.length === 1 ? 'note' : 'notes'}
              {activeTag ? ` in #${activeTag}` : ''}
            </span>
            <button
              type="button"
              onClick={() => onCreateNote(activeFolderId)}
              className="inline-flex items-center gap-1 text-accent-600 dark:text-accent-400 font-medium hover:underline cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Add note</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
          {filteredNotes.length === 0 ? (
            <div className="p-6 text-center space-y-2.5">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No matching notes</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Try clearing your search or create a fresh note in this view.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveTag(null);
                  onCreateNote(activeFolderId);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Note</span>
              </button>
            </div>
          ) : (
            filteredNotes.map((note) => {
              const active = note.id === selectedNoteId;
              const folderName = folders.find((f) => f.id === note.folderId)?.name;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => onSelectNote(note.id)}
                  className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#eef6f5] dark:bg-[#132526]'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className={`text-[13.5px] font-semibold truncate ${
                        active ? 'text-slate-950 dark:text-white' : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {note.title || 'Untitled Note'}
                    </h3>
                    <div className="flex items-center gap-1 shrink-0 pt-0.5 text-slate-400 dark:text-slate-500">
                      {note.isPinned && (
                        <Pin className="w-3 h-3 text-accent-600 dark:text-accent-400" />
                      )}
                      {note.isLocked && <Lock className="w-3 h-3" />}
                    </div>
                  </div>
                  <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {getSnippet(note)}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                    <span>{formatRelativeDate(note.updatedAt)}</span>
                    {folderName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[110px]">{folderName}</span>
                      </>
                    )}
                    {note.attachments.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{note.attachments.length} file</span>
                      </>
                    )}
                    {note.strokes.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>ink</span>
                      </>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Column 3: Main Editor Canvas */}
      <main className="flex-1 flex flex-col min-w-0 bg-white dark:bg-[#0d1117]">
        {!selectedNote ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
            <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
              Select a note or create a new one
            </p>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md">
              Everything you write saves automatically to offline browser storage so you can test
              the exact workflow planned for the pure Rust desktop app.
            </p>
            <button
              type="button"
              onClick={() => onCreateNote(activeFolderId)}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent-600 text-white text-sm font-medium hover:bg-accent-700 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Note</span>
            </button>
          </div>
        ) : (
          <>
            {/* Editor Toolbar */}
            <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0d1117]">
              <div className="flex items-center gap-3 min-w-0">
                <select
                  aria-label="Select folder"
                  value={selectedNote.folderId ?? ''}
                  onChange={(e) =>
                    onUpdateNote(selectedNote.id, { folderId: e.target.value || null })
                  }
                  className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-accent-600/35 cursor-pointer"
                >
                  <option value="">Unfiled</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>

                <span className="text-[11.5px] text-slate-400 dark:text-slate-500 tabular-nums whitespace-nowrap">
                  {saveStatus === 'saving'
                    ? 'Saving...'
                    : lastSavedAt
                      ? `Saved ${formatRelativeDate(lastSavedAt)}`
                      : 'Saved locally'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Content Surface Toggle: Markdown | Sketch */}
                <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setSurface('markdown')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      surface === 'markdown'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <FileText className="w-3 h-3" />
                    <span>Markdown</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSurface('sketch')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      surface === 'sketch'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <PenTool className="w-3 h-3" />
                    <span>Sketch</span>
                  </button>
                </div>

                {surface === 'markdown' && !isSelectedLocked && (
                  <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                    {(['write', 'split', 'preview'] as EditorMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onChangeEditorMode(mode)}
                        className={`px-2 py-1 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          editorMode === mode
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  multiple
                  className="hidden"
                  onChange={handleAttachFiles}
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSelectedLocked}
                  className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors cursor-pointer"
                  title="Attach image or PDF"
                  aria-label="Attach image or PDF"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNote(selectedNote.id, { isPinned: !selectedNote.isPinned })
                  }
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    selectedNote.isPinned
                      ? 'text-accent-600 dark:text-accent-400 bg-accent-600/10 dark:bg-accent-400/15'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title={selectedNote.isPinned ? 'Unpin note' : 'Pin note'}
                  aria-label={selectedNote.isPinned ? 'Unpin note' : 'Pin note'}
                >
                  <Pin className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleLockClick}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    selectedNote.isLocked
                      ? 'text-amber-700 dark:text-amber-400 bg-amber-500/10'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title={
                    selectedNote.isLocked
                      ? unlockedIds[selectedNote.id]
                        ? 'Re-lock note'
                        : 'Unlock note'
                      : 'Lock note with PIN'
                  }
                  aria-label="Lock or unlock note"
                >
                  {selectedNote.isLocked && unlockedIds[selectedNote.id] ? (
                    <Unlock className="w-4 h-4" />
                  ) : (
                    <Lock className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  disabled={isSelectedLocked}
                  className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors cursor-pointer"
                  title="Export as Markdown (.md)"
                  aria-label="Export as Markdown"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteNote(selectedNote)}
                  className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                  title="Delete note"
                  aria-label="Delete note"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {isSelectedLocked ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
                <div className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 mb-4">
                  <Lock className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {selectedNote.title || 'Locked Note'}
                </h2>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-sm">
                  This note is protected with a local PIN hash. Sample locked note PIN is{' '}
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">1234</span>.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPinInput('');
                    setPinError('');
                    setLockModal({ mode: 'unlock', noteId: selectedNote.id });
                  }}
                  className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <Unlock className="w-4 h-4" />
                  <span>Unlock Note</span>
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Title & Tags Header */}
                <div className="px-6 pt-5 pb-3 border-b border-slate-100 dark:border-slate-800/70">
                  <input
                    type="text"
                    value={selectedNote.title}
                    onChange={(e) => onUpdateNote(selectedNote.id, { title: e.target.value })}
                    placeholder="Note title"
                    className="w-full text-[26px] font-bold tracking-tight bg-transparent text-slate-950 dark:text-white placeholder:text-slate-300 dark:placeholder:text-slate-700 focus:outline-none font-display"
                  />
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <Tag className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                    {selectedNote.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300"
                      >
                        <span>#{tag}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="text-slate-400 hover:text-red-500 cursor-pointer"
                          aria-label={`Remove tag ${tag}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    <form onSubmit={handleAddTag} className="inline-flex">
                      <input
                        type="text"
                        value={tagDraft}
                        onChange={(e) => setTagDraft(e.target.value)}
                        placeholder="+ add tag"
                        className="w-24 text-xs bg-transparent text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none"
                      />
                    </form>
                    {selectedNote.isLocked && unlockedIds[selectedNote.id] && (
                      <button
                        type="button"
                        onClick={handleRemoveLock}
                        className="ml-auto text-xs text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        Remove lock
                      </button>
                    )}
                  </div>
                </div>

                {/* Body: Markdown or Sketch */}
                {surface === 'sketch' ? (
                  <div className="flex-1 overflow-hidden">
                    <SketchCanvas
                      strokes={selectedNote.strokes}
                      onChange={(nextStrokes) =>
                        onUpdateNote(selectedNote.id, { strokes: nextStrokes })
                      }
                      isDark={theme === 'dark'}
                    />
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col overflow-hidden">
                    {/* Subtle formatting bar when editing */}
                    {(editorMode === 'write' || editorMode === 'split') && (
                      <div className="px-6 py-1.5 border-b border-slate-100 dark:border-slate-800/70 flex items-center gap-1 overflow-x-auto bg-slate-50/40 dark:bg-slate-900/30">
                        {[
                          { icon: Heading2, label: 'Heading', action: () => insertMarkdown('## ', '', 'Heading') },
                          { icon: Bold, label: 'Bold', action: () => insertMarkdown('**', '**', 'bold') },
                          { icon: Italic, label: 'Italic', action: () => insertMarkdown('*', '*', 'italic') },
                          { icon: Code, label: 'Code', action: () => insertMarkdown('`', '`', 'code') },
                          { icon: List, label: 'Bullet list', action: () => insertMarkdown('- ', '', 'item') },
                          { icon: CheckSquare, label: 'Task item', action: () => insertMarkdown('- [ ] ', '', 'task') },
                          { icon: Quote, label: 'Quote', action: () => insertMarkdown('> ', '', 'quote') },
                        ].map(({ icon: Icon, label, action }) => (
                          <button
                            key={label}
                            type="button"
                            onClick={action}
                            title={label}
                            aria-label={label}
                            className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Editor & Preview Split */}
                    <div
                      className={`flex-1 min-h-0 overflow-hidden grid ${
                        editorMode === 'split'
                          ? 'grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800'
                          : 'grid-cols-1'
                      }`}
                    >
                      {(editorMode === 'write' || editorMode === 'split') && (
                        <textarea
                          ref={editorRef}
                          value={selectedNote.content}
                          onChange={(e) =>
                            onUpdateNote(selectedNote.id, { content: e.target.value })
                          }
                          placeholder="Write Markdown here..."
                          spellCheck
                          className="w-full h-full p-6 resize-none bg-white dark:bg-[#0d1117] text-[14px] leading-[1.7] font-mono text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none overflow-y-auto"
                        />
                      )}
                      {(editorMode === 'preview' || editorMode === 'split') && (
                        <div className="h-full overflow-y-auto p-6 bg-[#fcfcfd] dark:bg-[#0f141b]">
                          <MarkdownPreview
                            markdown={selectedNote.content}
                            onToggleTask={handleToggleTaskLine}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Attachment Tray */}
                {selectedNote.attachments.length > 0 && (
                  <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#11161d]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        Attachments ({selectedNote.attachments.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-[11.5px] text-accent-600 dark:text-accent-400 hover:underline cursor-pointer"
                      >
                        Add file
                      </button>
                    </div>
                    <div className="flex gap-3 overflow-x-auto pb-1">
                      {selectedNote.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="group relative flex items-center gap-3 pr-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shrink-0 max-w-[260px]"
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewAttachment(att)}
                            className="w-16 h-12 shrink-0 bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden cursor-pointer"
                            aria-label={`Preview ${att.name}`}
                          >
                            {att.kind === 'image' ? (
                              <img
                                src={att.dataUrl}
                                alt={att.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <FileText className="w-5 h-5 text-red-600 dark:text-red-400" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewAttachment(att)}
                            className="min-w-0 text-left py-1 cursor-pointer"
                          >
                            <p className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                              {att.name}
                            </p>
                            <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                              {att.kind.toUpperCase()} · {formatBytes(att.sizeBytes)}
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveAttachment(att.id)}
                            className="ml-1 p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            title="Remove attachment"
                            aria-label={`Remove ${att.name}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* PIN Lock / Unlock Modal */}
      {lockModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmPinModal}
            className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl"
          >
            <h3 className="text-base font-semibold text-slate-950 dark:text-white">
              {lockModal.mode === 'set' ? 'Lock Note with PIN' : 'Unlock Note'}
            </h3>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {lockModal.mode === 'set'
                ? 'Choose a 4+ character PIN. The browser stores a SHA-256 hash locally — never the raw PIN.'
                : 'Enter the PIN to unlock this note for this session. Pre-seeded locked note PIN: 1234.'}
            </p>
            <input
              autoFocus
              type="password"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              placeholder="Enter PIN"
              className="mt-4 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-accent-600/40"
            />
            {pinError && (
              <p className="mt-2 text-xs text-red-600 dark:text-red-400">{pinError}</p>
            )}
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setLockModal(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent-600 text-white text-xs font-medium hover:bg-accent-700 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{lockModal.mode === 'set' ? 'Lock Note' : 'Unlock'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Note Modal */}
      {confirmDeleteNote && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-950 dark:text-white">Delete note?</h3>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              &ldquo;{confirmDeleteNote.title || 'Untitled Note'}&rdquo; and its attached files will
              be removed from local storage.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteNote(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteNote(confirmDeleteNote.id);
                  setConfirmDeleteNote(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Folder Modal */}
      {confirmDeleteFolder && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-950 dark:text-white">
              Delete folder?
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Notes inside &ldquo;{confirmDeleteFolder.name}&rdquo; will be kept safely under{' '}
              <strong>Unfiled</strong>.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteFolder(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeFolderId === confirmDeleteFolder.id) setActiveFolderId(null);
                  onDeleteFolder(confirmDeleteFolder.id);
                  setConfirmDeleteFolder(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
              >
                Delete Folder
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attachment Lightbox / PDF Viewer Modal */}
      {previewAttachment && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                {previewAttachment.kind === 'image' ? (
                  <ImageIcon className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                )}
                <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {previewAttachment.name}
                </span>
                <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
                  {formatBytes(previewAttachment.sizeBytes)}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewAttachment.dataUrl}
                  download={previewAttachment.name}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
                {previewAttachment.kind === 'pdf' && (
                  <a
                    href={previewAttachment.dataUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Close preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-slate-100 dark:bg-slate-950 flex items-center justify-center min-h-[360px]">
              {previewAttachment.kind === 'image' ? (
                <img
                  src={previewAttachment.dataUrl}
                  alt={previewAttachment.name}
                  referrerPolicy="no-referrer"
                  className="max-h-[70vh] w-auto rounded-lg object-contain"
                />
              ) : (
                <iframe
                  title={previewAttachment.name}
                  src={previewAttachment.dataUrl}
                  className="w-full h-[65vh] rounded-lg bg-white border border-slate-200 dark:border-slate-800"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
