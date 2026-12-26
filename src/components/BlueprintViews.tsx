import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Copy,
  Download,
  FileCode2,
  FolderOpen,
  Terminal,
} from 'lucide-react';
import {
  ARCHITECTURE_DIAGRAM,
  BUILD_ORDER,
  CRATE_DEPENDENCIES,
  FEATURE_GUIDES,
  FOLDER_STRUCTURE,
  FRAMEWORK_COMPARISON,
  MVP_VS_FUTURE,
} from '../data/rustBlueprint';
import { SCAFFOLD_FILES, buildScaffoldShellScript } from '../data/rustScaffold';
import { downloadTextFile } from '../utils/crypto';
import { CodeBlock } from './CodeBlock';

interface NavProps {
  onNextStage?: () => void;
  onNotify: (msg: string) => void;
}

export function PlanningView({ onNextStage }: NavProps) {
  return (
    <div className="max-w-[1100px] mx-auto px-6 py-10 md:py-14 space-y-14">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-medium text-accent-600 dark:text-accent-400">
          Stage 1 · Planning
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-950 dark:text-white leading-tight">
          Pure Rust desktop architecture for an offline-first note app
        </h1>
        <p className="text-[15.5px] leading-relaxed text-slate-600 dark:text-slate-300">
          Folium starts as a fast, native desktop binary with zero WebView, original branding, local
          SQLite storage, and clean module boundaries so you can open-source it or add encrypted
          sync and handwriting later without rewriting the core.
        </p>
      </header>

      {/* Recommended Framework */}
      <section className="space-y-5">
        <div className="space-y-1.5">
          <h2 className="text-xl font-semibold text-slate-950 dark:text-white">
            01. Best Rust framework recommendation: eframe / egui
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 max-w-3xl">
            <strong className="text-slate-900 dark:text-white">eframe / egui</strong> is the most
            practical fit for a beginner-friendly, pure-Rust desktop note app. It needs no HTML,
            JavaScript, or external DSL, ships a built-in GPU 2D Painter ready for future stylus
            handwriting strokes, and compiles to a single native executable across Linux, macOS, and
            Windows.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-950">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4 font-semibold">Framework</th>
                <th className="py-3 px-4 font-semibold">Pure Rust</th>
                <th className="py-3 px-4 font-semibold">Startup</th>
                <th className="py-3 px-4 font-semibold">Handwriting Canvas</th>
                <th className="py-3 px-4 font-semibold">Assessment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {FRAMEWORK_COMPARISON.map((row) => (
                <tr
                  key={row.name}
                  className={
                    row.recommended
                      ? 'bg-[#eef6f5]/70 dark:bg-[#132526]/70'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-900/40'
                  }
                >
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {row.name}
                    {row.recommended && (
                      <span className="ml-2 text-[11px] font-medium text-accent-600 dark:text-accent-400">
                        Recommended
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{row.pureRust}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    {row.startup}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{row.canvasInk}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{row.verdict}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* MVP vs Storage */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-950 dark:text-white">
            02. MVP feature checklist
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Ship a calm, dependable writing tool first; leave heavy crypto, PDF rendering, and live
            sync behind clean service traits until the local loop feels effortless.
          </p>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800 text-sm">
            {[
              'Create, edit, pin, and soft-delete notes',
              'Folder creation, navigation, and safe deletion',
              'Flat normalized tags with sidebar filtering',
              'Instant search across title, content, and tags',
              'Dark and light theme toggle persisted locally',
              'Debounced autosave (400 ms) with zero UI stutter',
              'Image & PDF attachment import to SHA-256 blobs',
              'PIN-gated locked notes (upgradable to Argon2id + AEAD)',
              'Markdown-first text editor with reserved ink stroke model',
            ].map((item, idx) => (
              <li
                key={item}
                className="py-2.5 flex items-baseline gap-3 text-slate-700 dark:text-slate-200"
              >
                <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-950 dark:text-white">
            03. Recommended storage: SQLite (rusqlite)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Use <strong className="text-slate-900 dark:text-white">rusqlite</strong> with the{' '}
            <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
              bundled
            </code>{' '}
            feature so every user gets SQLite + FTS5 without installing system libraries.
          </p>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 bg-white dark:bg-slate-950 space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">Why SQLite beats plain JSON files</p>
              <p className="mt-1 leading-relaxed">
                Atomic WAL transactions prevent half-written files on crash, FTS5 indexes thousands
                of notes instantaneously, and relational foreign keys keep folders and attachments
                consistent.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <p className="font-semibold text-slate-900 dark:text-white">Why binary blobs live outside the DB</p>
              <p className="mt-1 leading-relaxed">
                Large images and PDFs are stored on disk under{' '}
                <code className="font-mono text-xs">blobs/&lt;sha256&gt;</code>, keeping{' '}
                <code className="font-mono text-xs">folium.db</code> tiny, deduplicated, and quick to back up.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Folder structure & ASCII architecture diagram */}
      <section className="space-y-5">
        <h2 className="text-xl font-semibold text-slate-950 dark:text-white">
          04. Folder structure &amp; architecture diagram
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5">
            <CodeBlock
              title="Project layout"
              language="tree"
              code={FOLDER_STRUCTURE}
              showLineNumbers={false}
            />
          </div>
          <div className="lg:col-span-7">
            <CodeBlock
              title="Data flow diagram"
              language="ascii"
              code={ARCHITECTURE_DIAGRAM}
              showLineNumbers={false}
            />
          </div>
        </div>
      </section>

      {/* Step-by-step build order */}
      <section className="space-y-5">
        <h2 className="text-xl font-semibold text-slate-950 dark:text-white">
          05. Recommended step-by-step build order
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
          {BUILD_ORDER.map((item) => (
            <div
              key={item.step}
              className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1.5"
            >
              <p className="text-xs font-mono text-accent-600 dark:text-accent-400 tabular-nums">
                Step {item.step}
              </p>
              <h3 className="text-[15.5px] font-semibold text-slate-900 dark:text-white">
                {item.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {onNextStage && (
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onNextStage}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span>Continue to Stage 2: Architecture</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export function ArchitectureView({ onNextStage }: NavProps) {
  const modelSnippet = `// Core models designed for SQLite persistence & future sync
pub struct Note {
    pub id: Uuid,                  // Client-generated offline-safe ID
    pub folder_id: Option<Uuid>,   // None == Unfiled
    pub title: String,
    pub content: String,           // Markdown source (encrypted when locked in v2)
    pub tags: Vec<String>,         // Lowercase normalized tags
    pub is_pinned: bool,
    pub is_locked: bool,
    pub lock_hash: Option<String>,
    pub attachments: Vec<Attachment>,
    pub ink_strokes: Vec<InkStroke>, // Handwriting-ready normalized strokes
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub sync_version: i64,         // Monotonic counter for conflict checks
    pub is_deleted: bool,          // Soft-delete tombstone for future sync
}

pub struct Folder {
    pub id: Uuid,
    pub name: String,
    pub sort_order: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub is_deleted: bool,
}

pub struct Attachment {
    pub id: Uuid,
    pub note_id: Uuid,
    pub kind: AttachmentKind,      // Image | Pdf
    pub file_name: String,
    pub sha256: String,            // Filename inside app_data/blobs/
    pub size_bytes: i64,
    pub created_at: DateTime<Utc>,
}`;

  const schemaSnippet = `CREATE TABLE notes (
  id           TEXT PRIMARY KEY,
  folder_id    TEXT REFERENCES folders(id) ON DELETE SET NULL,
  title        TEXT NOT NULL,
  content      TEXT NOT NULL,
  tags_json    TEXT NOT NULL DEFAULT '[]',
  ink_json     TEXT NOT NULL DEFAULT '[]',
  is_pinned    INTEGER NOT NULL DEFAULT 0,
  is_locked    INTEGER NOT NULL DEFAULT 0,
  lock_hash    TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  sync_version INTEGER NOT NULL DEFAULT 1,
  is_deleted   INTEGER NOT NULL DEFAULT 0
);

CREATE VIRTUAL TABLE notes_fts USING fts5(
  note_id UNINDEXED,
  title,
  content,
  tags
);`;

  return (
    <div className="max-w-[1100px] mx-auto px-6 py-10 md:py-14 space-y-14">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-medium text-accent-600 dark:text-accent-400">
          Stage 2 · Architecture
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-950 dark:text-white leading-tight">
          Clean modular layers built to scale from MVP to sync
        </h1>
        <p className="text-[15.5px] leading-relaxed text-slate-600 dark:text-slate-300">
          By isolating UI panels, centralized state, domain services, and a trait-backed SQLite
          repository, every future upgrade—encryption, vector ink, or cloud sync—plugs in cleanly
          without breaking existing views.
        </p>
      </header>

      {/* Crates & Dependencies */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-slate-950 dark:text-white">
          01. Recommended crates &amp; dependencies
        </h2>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-950">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-4 font-semibold">Crate</th>
                <th className="py-2.5 px-4 font-semibold">Version</th>
                <th className="py-2.5 px-4 font-semibold">Phase</th>
                <th className="py-2.5 px-4 font-semibold">Purpose</th>
                <th className="py-2.5 px-4 font-semibold">License</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {CRATE_DEPENDENCIES.map((crate) => (
                <tr key={crate.name} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  <td className="py-2.5 px-4 font-mono font-medium text-slate-900 dark:text-white whitespace-nowrap">
                    {crate.name}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    {crate.version}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <span
                      className={
                        crate.phase === 'MVP'
                          ? 'text-accent-600 dark:text-accent-400 font-medium'
                          : 'text-slate-500 dark:text-slate-400'
                      }
                    >
                      {crate.phase}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{crate.purpose}</td>
                  <td className="py-2.5 px-4 text-slate-400 dark:text-slate-500 whitespace-nowrap">
                    {crate.license}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Data Models & SQL Schema */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-slate-950 dark:text-white">
          02. Domain data models &amp; SQLite schema
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7">
            <CodeBlock title="src/models.rs (summary)" code={modelSnippet} language="rust" />
          </div>
          <div className="lg:col-span-5">
            <CodeBlock title="SQLite tables" code={schemaSnippet} language="sql" />
          </div>
        </div>
      </section>

      {/* Layer explanations */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <h3 className="text-base font-semibold text-slate-950 dark:text-white">
            Storage Layer &amp; Sync Readiness
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Every UI and state operation targets the <code className="font-mono text-xs">NoteRepository</code>{' '}
            trait rather than raw SQLite calls. Each record carries a UUID, UTC{' '}
            <code className="font-mono text-xs">updated_at</code>, incrementing{' '}
            <code className="font-mono text-xs">sync_version</code>, and soft-delete{' '}
            <code className="font-mono text-xs">is_deleted</code> tombstone so a future sync worker
            can push and reconcile deltas safely.
          </p>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <h3 className="text-base font-semibold text-slate-950 dark:text-white">
            UI Layer &amp; State Management
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            In <code className="font-mono text-xs">egui</code>, the entire UI is a pure function of{' '}
            <code className="font-mono text-xs">AppState</code>. Three panels render cleanly
            (sidebar, note list, central editor). Typing flips a dirty flag with an{' '}
            <code className="font-mono text-xs">Instant</code>; SQLite commits only after a 400 ms
            pause, keeping typing buttery smooth.
          </p>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <h3 className="text-base font-semibold text-slate-950 dark:text-white">
            How Search Works
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            When a note is saved, <code className="font-mono text-xs">notes_fts</code> updates its
            tokenized title, body, and tags. User queries become prefix FTS5 queries (
            <code className="font-mono text-xs">"rust"*</code>) ranked by relevance, with a
            case-insensitive substring fallback for partial punctuation or code symbols.
          </p>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <h3 className="text-base font-semibold text-slate-950 dark:text-white">
            Locking &amp; Security Path
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            The MVP gates locked notes with a PIN hash and excludes them from{' '}
            <code className="font-mono text-xs">notes_fts</code> so private text never leaks in
            search. Before public v1.0, upgrade{' '}
            <code className="font-mono text-xs">services::security</code> to derive a key with{' '}
            <strong>Argon2id</strong> (random salt per note), encrypt bodies via{' '}
            <strong>XChaCha20-Poly1305</strong>, and wipe keys with <strong>zeroize</strong>.
          </p>
        </div>
      </section>

      {/* MVP vs Future Matrix */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-slate-950 dark:text-white">
          03. MVP scope vs future roadmap
        </h2>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-950">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4 font-semibold">Area</th>
                <th className="py-3 px-4 font-semibold">MVP (Build Now)</th>
                <th className="py-3 px-4 font-semibold">Future (Keep Ready)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {MVP_VS_FUTURE.map((row) => (
                <tr key={row.area}>
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {row.area}
                  </td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-200">{row.mvp}</td>
                  <td className="py-3 px-4 text-slate-500 dark:text-slate-400">{row.future}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {onNextStage && (
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onNextStage}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span>Continue to Stage 3: Project Scaffold</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export function ScaffoldView({ onNextStage, onNotify }: NavProps) {
  const [activePath, setActivePath] = useState<string>(SCAFFOLD_FILES[0].path);

  const selectedFile = useMemo(
    () => SCAFFOLD_FILES.find((f) => f.path === activePath) ?? SCAFFOLD_FILES[0],
    [activePath],
  );

  const handleDownloadScript = () => {
    const script = buildScaffoldShellScript();
    downloadTextFile('create-folium-notes.sh', script, 'text/x-shellscript');
    onNotify('Downloaded create-folium-notes.sh — run bash create-folium-notes.sh');
  };

  const handleCopyQuickStart = async () => {
    const cmd = 'bash create-folium-notes.sh\ncd folium-notes\ncargo run';
    try {
      await navigator.clipboard.writeText(cmd);
      onNotify('Copied quick-start commands');
    } catch {
      onNotify('Could not access clipboard');
    }
  };

  const groups: { key: 'root' | 'release' | 'core' | 'state' | 'services' | 'ui'; label: string }[] = [
    { key: 'root', label: 'Manifest' },
    { key: 'release', label: 'GitHub / Release' },
    { key: 'core', label: 'Core' },
    { key: 'state', label: 'src/state' },
    { key: 'services', label: 'src/services' },
    { key: 'ui', label: 'src/ui' },
  ];

  return (
    <div className="max-w-[1260px] mx-auto px-6 py-10 md:py-12 space-y-8">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-medium text-accent-600 dark:text-accent-400">
            Stage 3 · Project Scaffold
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white leading-tight">
            Compile-ready pure Rust starter ({SCAFFOLD_FILES.length} files)
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Browse every module below, copy individual files, or download a single shell script that
            creates the entire <code className="font-mono text-xs">folium-notes</code> Cargo project
            with note CRUD, folder CRUD, search, dark mode, attachments, and sample data.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleCopyQuickStart}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Run Commands</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadScript}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent-600 text-white text-xs font-medium hover:bg-accent-700 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Scaffold Script</span>
          </button>
        </div>
      </header>

      {/* Interactive File Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#f6f7f9] dark:bg-[#11161d] p-3 space-y-4">
          {groups.map((group) => {
            const files = SCAFFOLD_FILES.filter((f) => f.group === group.key);
            return (
              <div key={group.key}>
                <div className="flex items-center gap-1.5 px-2 pb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <FolderOpen className="w-3 h-3" />
                  <span>{group.label}</span>
                </div>
                <div className="space-y-0.5">
                  {files.map((file) => {
                    const active = file.path === activePath;
                    const shortName = file.path.split('/').pop() ?? file.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setActivePath(file.path)}
                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[12.5px] font-mono text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-slate-800 text-accent-700 dark:text-accent-300 font-semibold shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-70" />
                        <span className="truncate">{shortName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </aside>

        <div className="lg:col-span-9 space-y-3 min-w-0">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-3">
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{selectedFile.path}</p>
            <p className="mt-1 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {selectedFile.summary}
            </p>
          </div>
          <CodeBlock
            filename={selectedFile.path}
            language={selectedFile.language}
            code={selectedFile.code}
            maxHeightClass="max-h-[620px]"
          />
          <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-xs text-slate-600 dark:text-slate-300">
            <Terminal className="w-4 h-4 shrink-0 mt-0.5 text-slate-500" />
            <p className="leading-relaxed">
              <strong>Build tip:</strong> On Linux, install window dependencies once if needed:{' '}
              <code className="font-mono">
                sudo apt install libxcb-render0-dev libxcb-shape0-dev libxcb-xfixes0-dev libxkbcommon-dev libgtk-3-dev
              </code>
              . On macOS and Windows, <code className="font-mono">cargo run</code> compiles directly.
            </p>
          </div>
        </div>
      </div>

      {onNextStage && (
        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onNextStage}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span>Continue to Stage 4: Feature Implementation</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export function FeaturesView() {
  const [selectedId, setSelectedId] = useState<string>(FEATURE_GUIDES[0].id);
  const current = FEATURE_GUIDES.find((f) => f.id === selectedId) ?? FEATURE_GUIDES[0];

  return (
    <div className="max-w-[1160px] mx-auto px-6 py-10 md:py-14 space-y-10">
      <header className="max-w-3xl space-y-3">
        <p className="text-xs font-medium text-accent-600 dark:text-accent-400">
          Stage 4 · Feature Implementation
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-950 dark:text-white leading-tight">
          How each core feature fits into the Rust codebase
        </h1>
        <p className="text-[15.5px] leading-relaxed text-slate-600 dark:text-slate-300">
          Select any feature below to see where it lives, why it is designed that way, and the
          exact compile-friendly Rust code backing it.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <nav className="lg:col-span-4 space-y-1">
          {FEATURE_GUIDES.map((guide) => {
            const active = guide.id === selectedId;
            return (
              <button
                key={guide.id}
                type="button"
                onClick={() => setSelectedId(guide.id)}
                className={`w-full text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'border-accent-600/40 dark:border-accent-400/40 bg-[#eef6f5] dark:bg-[#132526]'
                    : 'border-transparent hover:bg-slate-100/70 dark:hover:bg-slate-900/60'
                }`}
              >
                <div className="flex items-baseline gap-2.5">
                  <span className="text-xs font-mono text-accent-600 dark:text-accent-400 tabular-nums">
                    {guide.number}
                  </span>
                  <span
                    className={`text-sm font-semibold ${
                      active ? 'text-slate-950 dark:text-white' : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {guide.title}
                  </span>
                </div>
                <p className="mt-1 pl-6 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  {guide.filePath}
                </p>
              </button>
            );
          })}
        </nav>

        <article className="lg:col-span-8 space-y-5 min-w-0">
          <div className="space-y-2">
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {current.filePath}
            </p>
            <h2 className="text-2xl font-bold text-slate-950 dark:text-white tracking-tight">
              {current.number}. {current.title}
            </h2>
            <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
              {current.summary}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50/70 dark:bg-slate-900/40">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Why this design works well
            </p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {current.whyItMatters}
            </p>
          </div>

          <CodeBlock title={current.filePath} language="rust" code={current.code} />
        </article>
      </div>
    </div>
  );
}
