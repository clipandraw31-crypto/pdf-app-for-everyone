import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { LogoMark } from './components/LogoMark';
import { WorkspaceView } from './components/WorkspaceView';
import {
  ArchitectureView,
  FeaturesView,
  PlanningView,
  ScaffoldView,
} from './components/BlueprintViews';
import { createSampleStore } from './data/sampleNotes';
import { AppView, EditorMode, FoliumStore, Note } from './types/folium';

const STORAGE_KEY = 'folium_notes_store_v1';

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'planning', label: 'Planning' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'scaffold', label: 'Scaffold' },
  { id: 'features', label: 'Features' },
];

export default function App() {
  const [view, setView] = useState<AppView>('workspace');
  const [store, setStore] = useState<FoliumStore | null>(null);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Initial load from offline-first localStorage (or seed sample data)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as FoliumStore;
          if (Array.isArray(parsed.notes) && Array.isArray(parsed.folders)) {
            if (!cancelled) {
              setStore(parsed);
              setSelectedNoteId(parsed.notes[0]?.id ?? null);
              setLastSavedAt(parsed.notes[0]?.updatedAt ?? null);
            }
            return;
          }
        }
      } catch {
        // Ignore corrupted localStorage and fall through to sample seed
      }

      const seeded = await createSampleStore();
      if (!cancelled) {
        setStore(seeded);
        setSelectedNoteId(seeded.notes[0]?.id ?? null);
        setLastSavedAt(new Date().toISOString());
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        } catch {
          // Storage full or disabled
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync Tailwind v4 class-based dark mode cleanly
  useEffect(() => {
    if (!store) return;
    document.documentElement.classList.toggle('dark', store.settings.theme === 'dark');
  }, [store?.settings.theme]);

  // Debounced autosave to localStorage
  useEffect(() => {
    if (!store) return;
    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);

    saveTimerRef.current = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
        setLastSavedAt(new Date().toISOString());
      } catch {
        // Keep UI responsive even if quota is exceeded
      } finally {
        setSaveStatus('saved');
      }
    }, store.settings.autosaveDelayMs);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [store]);

  const notify = (message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  const handleCreateNote = (folderId: string | null = null) => {
    if (!store) return;
    const now = new Date().toISOString();
    const note: Note = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      folderId,
      title: 'Untitled Note',
      content: '',
      tags: [],
      isPinned: false,
      isLocked: false,
      lockHash: null,
      attachments: [],
      strokes: [],
      createdAt: now,
      updatedAt: now,
      syncVersion: 1,
    };
    setStore((prev) => (prev ? { ...prev, notes: [note, ...prev.notes] } : prev));
    setSelectedNoteId(note.id);
    setView('workspace');
  };

  const handleUpdateNote = (id: string, patch: Partial<Note>) => {
    const now = new Date().toISOString();
    setStore((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === id
            ? { ...n, ...patch, updatedAt: now, syncVersion: n.syncVersion + 1 }
            : n,
        ),
      };
    });
  };

  const handleDeleteNote = (id: string) => {
    setStore((prev) => {
      if (!prev) return prev;
      const remaining = prev.notes.filter((n) => n.id !== id);
      if (selectedNoteId === id) {
        setSelectedNoteId(remaining[0]?.id ?? null);
      }
      return { ...prev, notes: remaining };
    });
    notify('Note deleted');
  };

  const handleCreateFolder = (name: string) => {
    const folder = {
      id: `fld-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      createdAt: new Date().toISOString(),
      sortOrder: store?.folders.length ?? 0,
    };
    setStore((prev) => (prev ? { ...prev, folders: [...prev.folders, folder] } : prev));
    notify(`Created folder "${name}"`);
  };

  const handleRenameFolder = (id: string, name: string) => {
    setStore((prev) =>
      prev
        ? { ...prev, folders: prev.folders.map((f) => (f.id === id ? { ...f, name } : f)) }
        : prev,
    );
  };

  const handleDeleteFolder = (id: string) => {
    setStore((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        folders: prev.folders.filter((f) => f.id !== id),
        notes: prev.notes.map((n) => (n.folderId === id ? { ...n, folderId: null } : n)),
      };
    });
    notify('Folder deleted — notes moved to Unfiled');
  };

  const handleToggleTheme = () => {
    setStore((prev) =>
      prev
        ? {
            ...prev,
            settings: {
              ...prev.settings,
              theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
            },
          }
        : prev,
    );
  };

  const handleChangeEditorMode = (editorMode: EditorMode) => {
    setStore((prev) => (prev ? { ...prev, settings: { ...prev.settings, editorMode } } : prev));
  };

  const handleResetDemoData = async () => {
    const seeded = await createSampleStore();
    setStore((prev) => ({
      ...seeded,
      settings: prev ? prev.settings : seeded.settings,
    }));
    setSelectedNoteId(seeded.notes[0]?.id ?? null);
    notify('Restored sample notes');
  };

  if (!store) {
    return (
      <div className="min-h-screen bg-[#f7f8fa] dark:bg-[#0d1117] flex items-center justify-center text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f8fa] dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-[57px] px-5 md:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0d1117]/95 backdrop-blur-sm flex items-center justify-between gap-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => setView('workspace')}
          className="inline-flex items-center gap-2 text-[17px] font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0 cursor-pointer font-display"
        >
          <LogoMark className="w-[19px] h-[19px] text-accent-600 dark:text-accent-400" />
          <span>Folium</span>
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="flex items-center gap-4 md:gap-6 overflow-x-auto no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`relative py-1 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-accent-600 dark:bg-accent-400" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          onClick={() => handleCreateNote()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent-600 text-white text-xs font-medium hover:bg-accent-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Note</span>
        </button>
      </header>

      {/* Active View */}
      <div className="flex-1">
        {view === 'workspace' && (
          <WorkspaceView
            notes={store.notes}
            folders={store.folders}
            selectedNoteId={selectedNoteId}
            theme={store.settings.theme}
            editorMode={store.settings.editorMode}
            saveStatus={saveStatus}
            lastSavedAt={lastSavedAt}
            onSelectNote={setSelectedNoteId}
            onCreateNote={handleCreateNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onCreateFolder={handleCreateFolder}
            onRenameFolder={handleRenameFolder}
            onDeleteFolder={handleDeleteFolder}
            onToggleTheme={handleToggleTheme}
            onChangeEditorMode={handleChangeEditorMode}
            onResetDemoData={handleResetDemoData}
            onNotify={notify}
          />
        )}

        {view === 'planning' && (
          <PlanningView onNextStage={() => setView('architecture')} onNotify={notify} />
        )}

        {view === 'architecture' && (
          <ArchitectureView onNextStage={() => setView('scaffold')} onNotify={notify} />
        )}

        {view === 'scaffold' && (
          <ScaffoldView onNextStage={() => setView('features')} onNotify={notify} />
        )}

        {view === 'features' && <FeaturesView />}
      </div>

      {/* Transient toast notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
