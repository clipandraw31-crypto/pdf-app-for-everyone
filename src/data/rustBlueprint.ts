export interface FrameworkRow {
  name: string;
  pureRust: string;
  startup: string;
  canvasInk: string;
  verdict: string;
  recommended?: boolean;
}

export const FRAMEWORK_COMPARISON: FrameworkRow[] = [
  {
    name: 'eframe / egui',
    pureRust: 'Yes (zero WebView)',
    startup: 'Very fast (<80 ms)',
    canvasInk: 'Built-in 2D Painter',
    verdict: 'Best fit for offline-first MVP and future handwriting canvas',
    recommended: true,
  },
  {
    name: 'iced',
    pureRust: 'Yes (Elm architecture)',
    startup: 'Very fast',
    canvasInk: 'Good (Canvas widget)',
    verdict: 'Great alternative if you prefer strict message-passing state',
  },
  {
    name: 'Slint',
    pureRust: 'Yes (DSL + Rust)',
    startup: 'Very fast',
    canvasInk: 'Moderate',
    verdict: 'Polished declarative UI; extra DSL file & commercial licensing nuance',
  },
  {
    name: 'Tauri v2',
    pureRust: 'Backend only (uses WebView)',
    startup: 'Fast (OS WebView)',
    canvasInk: 'HTML5 Canvas',
    verdict: 'Ruled out by pure-Rust constraint',
  },
  {
    name: 'Floem',
    pureRust: 'Yes (reactive)',
    startup: 'Very fast',
    canvasInk: 'Good',
    verdict: 'Promising, smaller beginner ecosystem than egui',
  },
];

export const FOLDER_STRUCTURE = `folium-notes/
├── Cargo.toml
├── LICENSE-MIT
├── LICENSE-APACHE
├── README.md
└── src/
    ├── main.rs                 # Window boot, data path setup, eframe loop
    ├── models.rs               # Note, Folder, Tag, Attachment, InkStroke, Settings
    ├── storage.rs              # NoteRepository trait + SQLite/WAL/FTS5 backend
    ├── state/
    │   ├── mod.rs
    │   └── app_state.rs        # Centralized UI state, filters, debounced autosave
    ├── services/
    │   ├── mod.rs
    │   ├── search.rs           # SQLite FTS5 query builder + substring fallback
    │   ├── security.rs         # PIN hashing (swap in Argon2id + XChaCha20 later)
    │   ├── attachments.rs      # SHA-256 content-addressed blob storage
    │   └── sample_data.rs      # First-run friendly sample folders and notes
    └── ui/
        ├── mod.rs
        ├── theme.rs            # Light & dark egui Visuals + spruce accent
        ├── sidebar.rs          # Library views, Folder CRUD, Tag filter, theme toggle
        ├── note_list.rs        # Search bar, pinned grouping, locked masking
        ├── editor.rs           # Title, tags, Markdown editor, attachments, autosave
        └── dialogs.rs          # New folder & PIN unlock modals`;

export const ARCHITECTURE_DIAGRAM = `┌─────────────────────────────────────────────────────────────────────┐
│                         eframe / egui Window                        │
│  ┌──────────────┐  ┌──────────────────┐  ┌───────────────────────┐  │
│  │  ui::sidebar │  │  ui::note_list   │  │      ui::editor       │  │
│  │  Folders     │  │  Search input    │  │  Title & Tag bar      │  │
│  │  Tags        │  │  Pinned / Locked │  │  Markdown / Ink layer │  │
│  │  Theme switch│  │  Sort & select   │  │  Attachment tray      │  │
│  └──────┬───────┘  └────────┬─────────┘  └───────────┬───────────┘  │
└─────────┼───────────────────┼────────────────────────┼──────────────┘
          │                   │                        │
          └───────────────────▼────────────────────────┘
                 ┌──────────────────────────┐
                 │     state::AppState      │
                 │  notes, folders, filters │
                 │  dirty_notes debounce    │
                 │  unlocked_note_ids       │
                 └────────────┬─────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌───────────────┐   ┌──────────────────┐   ┌────────────────────┐
│ services::    │   │ services::       │   │ services::         │
│ search (FTS5) │   │ security (PIN /  │   │ attachments        │
│               │   │ Argon2id later)  │   │ SHA-256 blob store │
└───────┬───────┘   └────────┬─────────┘   └─────────┬──────────┘
        │                    │                       │
        └────────────────────▼───────────────────────┘
              ┌─────────────────────────────┐
              │    trait NoteRepository     │  ◄── Future sync adapter
              │  storage::SqliteStorage     │      (CRDT / REST / WebDAV)
              │  WAL mode + FTS5 + blobs/   │
              └─────────────────────────────┘`;

export const BUILD_ORDER = [
  {
    step: '01',
    title: 'Bootstrap the eframe window and theme',
    detail: 'Verify your Rust toolchain compiles a minimal empty window with light and dark egui Visuals.',
  },
  {
    step: '02',
    title: 'Define models in src/models.rs',
    detail: 'Lock in Note, Folder, Tag, Attachment, InkStroke, and Settings with UUIDs and UTC timestamps.',
  },
  {
    step: '03',
    title: 'Build SQLite storage & migrations',
    detail: 'Open folium.db with bundled rusqlite, enable WAL + foreign keys, and create the FTS5 virtual table.',
  },
  {
    step: '04',
    title: 'Centralize AppState and autosave',
    detail: 'Track dirty note IDs with Instant timestamps so typing stays instant while disk writes debounce at 400 ms.',
  },
  {
    step: '05',
    title: 'Wire sidebar, note list, and editor',
    detail: 'Connect folder navigation, tag filters, pinning, search input, and Markdown note editing.',
  },
  {
    step: '06',
    title: 'Add attachments and note locking',
    detail: 'Store image/PDF files as SHA-256 blobs under app_data/blobs/ and gate locked notes behind PIN verification.',
  },
  {
    step: '07',
    title: 'Add Markdown preview & PDF thumbnails',
    detail: 'Render formatted headings, checklists, and code blocks with egui_commonmark and PDF preview via pdfium-render.',
  },
  {
    step: '08',
    title: 'Layer vector handwriting & future sync',
    detail: 'Capture normalized stylus points in egui::Painter and implement a second NoteRepository adapter for encrypted sync.',
  },
];

export interface CrateEntry {
  name: string;
  version: string;
  purpose: string;
  phase: 'MVP' | 'Future';
  license: string;
}

export const CRATE_DEPENDENCIES: CrateEntry[] = [
  { name: 'eframe / egui', version: '0.29', purpose: 'Pure Rust native desktop window & immediate-mode UI', phase: 'MVP', license: 'MIT/Apache-2.0' },
  { name: 'rusqlite', version: '0.32 (bundled)', purpose: 'Embedded SQLite database with FTS5 full-text search', phase: 'MVP', license: 'MIT' },
  { name: 'serde / serde_json', version: '1.0', purpose: 'Serialize settings, tag lists, and ink stroke vectors', phase: 'MVP', license: 'MIT/Apache-2.0' },
  { name: 'uuid', version: '1.10 (v4, serde)', purpose: 'Globally unique offline-safe record IDs (ready for sync)', phase: 'MVP', license: 'MIT/Apache-2.0' },
  { name: 'chrono', version: '0.4 (serde)', purpose: 'UTC timestamps for sorting and conflict resolution', phase: 'MVP', license: 'MIT/Apache-2.0' },
  { name: 'directories', version: '5.0', purpose: 'Cross-platform OS app data path (Linux/macOS/Windows)', phase: 'MVP', license: 'MIT/Apache-2.0' },
  { name: 'sha2', version: '0.10', purpose: 'Content-addressed attachment hashes & MVP PIN digest', phase: 'MVP', license: 'MIT/Apache-2.0' },
  { name: 'rfd', version: '0.15', purpose: 'Native OS file picker for image & PDF import', phase: 'MVP', license: 'MIT' },
  { name: 'thiserror', version: '1.0', purpose: 'Clean ergonomic error enums for storage and services', phase: 'MVP', license: 'MIT/Apache-2.0' },
  { name: 'argon2', version: '0.5', purpose: 'Memory-hard password/PIN key derivation for locked notes', phase: 'Future', license: 'MIT/Apache-2.0' },
  { name: 'chacha20poly1305', version: '0.10', purpose: 'Authenticated encryption (XChaCha20) for locked note bodies', phase: 'Future', license: 'MIT/Apache-2.0' },
  { name: 'zeroize', version: '1.8', purpose: 'Wipe decrypted keys and PIN buffers from RAM on drop', phase: 'Future', license: 'MIT/Apache-2.0' },
  { name: 'egui_commonmark', version: '0.18', purpose: 'Rich Markdown rendering directly inside egui panels', phase: 'Future', license: 'MIT/Apache-2.0' },
  { name: 'image', version: '0.25', purpose: 'Decode PNG/JPEG thumbnails for inline attachment preview', phase: 'Future', license: 'MIT/Apache-2.0' },
];

export const MVP_VS_FUTURE = [
  { area: 'Core CRUD', mvp: 'Create, edit, delete notes and folders', future: 'Nested sub-folders, trash recovery bin, templates' },
  { area: 'Organization', mvp: 'Pin notes, flat tags, library filters', future: 'Smart saved searches, custom sort rules, color labels' },
  { area: 'Search', mvp: 'SQLite FTS5 prefix search + substring fallback', future: 'Fuzzy typo matching, PDF text extraction indexing' },
  { area: 'Editor', mvp: 'Fast monospace Markdown editor + dark/light theme', future: 'Split live preview, slash commands, table editor' },
  { area: 'Attachments', mvp: 'Import images/PDFs into SHA-256 local blobs', future: 'Inline zoomed image viewer & PDF page annotation' },
  { area: 'Security', mvp: 'Local PIN gate hiding locked note content', future: 'Argon2id + XChaCha20-Poly1305 encryption & idle auto-lock' },
  { area: 'Handwriting', mvp: 'Normalized InkStroke struct & JSON column reserved', future: 'Low-latency stylus canvas, smoothing, SVG/PDF export' },
  { area: 'Sync', mvp: 'UUID, updated_at, sync_version & soft deletes', future: 'Optional E2EE sync server, WebDAV, or local folder sync' },
];

export interface FeatureGuide {
  id: string;
  number: string;
  title: string;
  filePath: string;
  summary: string;
  whyItMatters: string;
  code: string;
}

export const FEATURE_GUIDES: FeatureGuide[] = [
  {
    id: 'editor',
    number: '01',
    title: 'Note Editor',
    filePath: 'src/ui/editor.rs',
    summary: 'Full-width title input, inline tag bar, monospace Markdown body editor, pin/delete controls, and locked-note guard inside egui::CentralPanel.',
    whyItMatters: 'Keeping the editor decoupled from SQLite means every keystroke updates in-memory state in microseconds without blocking the GPU frame.',
    code: `if ui
    .add(
        egui::TextEdit::singleline(&mut note.title)
            .hint_text("Note title")
            .font(egui::TextStyle::Heading)
            .desired_width(f32::INFINITY),
    )
    .changed()
{
    changed = true;
}

egui::ScrollArea::vertical().show(ui, |ui| {
    if ui
        .add(
            egui::TextEdit::multiline(&mut note.content)
                .hint_text("Write Markdown here...")
                .desired_width(f32::INFINITY)
                .desired_rows(24)
                .font(egui::TextStyle::Monospace),
        )
        .changed()
    {
        changed = true;
    }
});

if changed {
    state.mark_note_dirty(selected_id);
}`,
  },
  {
    id: 'note-list',
    number: '02',
    title: 'Note List Sidebar',
    filePath: 'src/ui/note_list.rs',
    summary: 'Displays filtered notes sorted with pinned items first, shows a clean snippet preview, and masks the content preview whenever a note is locked.',
    whyItMatters: 'Always computing visible IDs through AppState::filtered_note_ids keeps pinning, folder scoping, tag filtering, and search in sync.',
    code: `pub fn filtered_note_ids(&self) -> Vec<Uuid> {
    let matches = search::filter_ids(&self.storage, &self.notes, &self.search_query);
    let mut list: Vec<&Note> = self
        .notes
        .iter()
        .filter(|n| matches.contains(&n.id))
        .filter(|n| match self.filter {
            NavFilter::All => true,
            NavFilter::Pinned => n.is_pinned,
            NavFilter::Locked => n.is_locked,
            NavFilter::Unfiled => n.folder_id.is_none(),
            NavFilter::Folder(fid) => n.folder_id == Some(fid),
        })
        .filter(|n| match &self.active_tag {
            Some(tag) => n.tags.iter().any(|t| t == tag),
            None => true,
        })
        .collect();

    list.sort_by(|a, b| {
        b.is_pinned
            .cmp(&a.is_pinned)
            .then_with(|| b.updated_at.cmp(&a.updated_at))
    });
    list.into_iter().map(|n| n.id).collect()
}`,
  },
  {
    id: 'folders',
    number: '03',
    title: 'Folder Navigation',
    filePath: 'src/ui/sidebar.rs + src/storage.rs',
    summary: 'Create folders via a modal dialog, display live note counts, switch views with one click, and safely move notes to Unfiled when a folder is deleted.',
    whyItMatters: 'Setting folder_id = NULL instead of cascading deletes ensures users never lose notes accidentally when tidying folders.',
    code: `fn delete_folder(&self, id: Uuid) -> Result<(), StorageError> {
    let now = Utc::now().to_rfc3339();
    self.conn.execute(
        "UPDATE notes SET folder_id = NULL, updated_at = ?2 WHERE folder_id = ?1",
        params![id.to_string(), now],
    )?;
    self.conn.execute(
        "UPDATE folders SET is_deleted = 1, updated_at = ?2 WHERE id = ?1",
        params![id.to_string(), now],
    )?;
    Ok(())
}`,
  },
  {
    id: 'tags',
    number: '04',
    title: 'Tag Filtering',
    filePath: 'src/state/app_state.rs + src/ui/sidebar.rs',
    summary: 'Aggregates unique tags and counts across all notes dynamically, letting users toggle any tag pill in the sidebar to filter immediately.',
    whyItMatters: 'Normalizing tags to lowercase prevents duplicate "#Rust" and "#rust" buckets and makes FTS5 tag queries predictable.',
    code: `pub fn all_tags(&self) -> Vec<(String, usize)> {
    let mut counts: HashMap<String, usize> = HashMap::new();
    for note in &self.notes {
        for tag in &note.tags {
            *counts.entry(tag.clone()).or_insert(0) += 1;
        }
    }
    let mut list: Vec<_> = counts.into_iter().collect();
    list.sort_by(|a, b| a.0.cmp(&b.0));
    list
}`,
  },
  {
    id: 'autosave',
    number: '05',
    title: 'Debounced Autosave',
    filePath: 'src/state/app_state.rs + src/main.rs',
    summary: 'Marks edited notes dirty with an Instant timestamp and flushes to SQLite once the user pauses for 400 ms—while requesting a gentle repaint while pending.',
    whyItMatters: 'Eliminates manual Ctrl+S anxiety and prevents hammering SQLite on every single keystroke.',
    code: `pub fn mark_note_dirty(&mut self, note_id: Uuid) {
    if let Some(note) = self.notes.iter_mut().find(|n| n.id == note_id) {
        note.updated_at = Utc::now();
        note.sync_version += 1;
    }
    self.dirty_notes.insert(note_id, Instant::now());
}

pub fn tick_autosave(&mut self) {
    let delay = Duration::from_millis(self.settings.autosave_ms);
    let ready: Vec<Uuid> = self
        .dirty_notes
        .iter()
        .filter(|(_, ts)| ts.elapsed() >= delay)
        .map(|(id, _)| *id)
        .collect();

    for id in ready {
        self.dirty_notes.remove(&id);
        if let Some(note) = self.notes.iter().find(|n| n.id == id) {
            let _ = self.storage.upsert_note(note);
        }
    }
}`,
  },
  {
    id: 'persistence',
    number: '06',
    title: 'Local Persistence',
    filePath: 'src/storage.rs',
    summary: 'Bundled SQLite database stored inside the OS-standard local data folder via directories::ProjectDirs, configured with WAL mode and foreign keys.',
    whyItMatters: 'Using a NoteRepository trait lets you swap or layer a cloud/CRDT sync backend later without touching any UI code.',
    code: `pub fn open(path: &Path) -> Result<Self, StorageError> {
    let conn = Connection::open(path)?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    let storage = Self { conn };
    storage.migrate()?;
    Ok(storage)
}`,
  },
  {
    id: 'attachments',
    number: '07',
    title: 'Attachment Support (Images & PDFs)',
    filePath: 'src/services/attachments.rs',
    summary: 'Opens native OS file dialogs via rfd, hashes imported bytes with SHA-256, deduplicates files in app_data/blobs/, and stores lightweight metadata rows in SQLite.',
    whyItMatters: 'Keeping large binary images and PDFs out of SQLite keeps folium.db tiny, fast to search, and trivial to back up.',
    code: `pub fn import_file(source: &Path, blobs_dir: &Path, note_id: Uuid) -> std::io::Result<Attachment> {
    let bytes = fs::read(source)?;
    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    let sha256 = format!("{:x}", hasher.finalize());

    let dest = blobs_dir.join(&sha256);
    if !dest.exists() {
        fs::write(&dest, &bytes)?;
    }

    let file_name = source.file_name().and_then(|n| n.to_str()).unwrap_or("attachment").to_string();
    let kind = if source.extension().and_then(|e| e.to_str()).map(|e| e.eq_ignore_ascii_case("pdf")).unwrap_or(false) {
        AttachmentKind::Pdf
    } else {
        AttachmentKind::Image
    };

    Ok(Attachment {
        id: Uuid::new_v4(),
        note_id,
        kind,
        file_name,
        sha256,
        size_bytes: bytes.len() as i64,
        created_at: Utc::now(),
    })
}`,
  },
  {
    id: 'search',
    number: '08',
    title: 'Search Across Title & Content',
    filePath: 'src/services/search.rs',
    summary: 'Runs ranked SQLite FTS5 prefix queries across title, content, and tags—automatically skipping locked notes from the search index and falling back to case-insensitive matching.',
    whyItMatters: 'Excluding locked note contents from notes_fts guarantees sensitive text never leaks through search snippets.',
    code: `let fts_query: String = trimmed
    .split_whitespace()
    .map(|term| format!("\"{}\"*", term.replace('"', "")))
    .collect::<Vec<_>>()
    .join(" ");

if let Ok(mut stmt) = storage
    .conn
    .prepare("SELECT note_id FROM notes_fts WHERE notes_fts MATCH ?1 ORDER BY rank")
{
    if let Ok(rows) = stmt.query_map([&fts_query], |row| row.get::<_, String>(0)) {
        let set: HashSet<Uuid> = rows
            .filter_map(Result::ok)
            .filter_map(|id| Uuid::parse_str(&id).ok())
            .collect();
        if !set.is_empty() {
            return set;
        }
    }
}`,
  },
];
