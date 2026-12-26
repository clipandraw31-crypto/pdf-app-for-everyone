export interface ScaffoldFile {
  path: string;
  group: 'root' | 'release' | 'core' | 'state' | 'services' | 'ui';
  language: string;
  summary: string;
  code: string;
}

export const SCAFFOLD_FILES: ScaffoldFile[] = [
  {
    path: 'Cargo.toml',
    group: 'root',
    language: 'toml',
    summary: 'Project manifest with pinned pure-Rust dependencies (egui/eframe, bundled SQLite, serde, SHA-256, native file dialogs).',
    code: `[package]
name = "folium-notes"
version = "0.1.0"
edition = "2021"
license = "MIT OR Apache-2.0"
description = "Offline-first pure Rust desktop note-taking application"

[dependencies]
eframe = "0.29"
rusqlite = { version = "0.32", features = ["bundled"] }
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
uuid = { version = "1.10", features = ["v4", "serde"] }
chrono = { version = "0.4", features = ["serde"] }
directories = "5.0"
sha2 = "0.10"
rfd = "0.15"
thiserror = "1.0"

[profile.release]
opt-level = 3
lto = "thin"
strip = true
`,
  },
  {
    path: 'src/main.rs',
    group: 'core',
    language: 'rust',
    summary: 'Application entry point that resolves the OS data folder, opens SQLite storage, seeds sample notes on first launch, and starts eframe.',
    code: `mod models;
mod services;
mod state;
mod storage;
mod ui;

use eframe::egui;
use state::AppState;
use storage::SqliteStorage;

fn main() -> eframe::Result<()> {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("Folium Notes")
            .with_inner_size([1240.0, 780.0])
            .with_min_inner_size([860.0, 560.0]),
        ..Default::default()
    };

    eframe::run_native(
        "Folium Notes",
        options,
        Box::new(|cc| Ok(Box::new(FoliumApp::new(cc)))),
    )
}

pub struct FoliumApp {
    state: AppState,
}

impl FoliumApp {
    fn new(cc: &eframe::CreationContext<'_>) -> Self {
        let data_dir = directories::ProjectDirs::from("org", "folium", "FoliumNotes")
            .map(|dirs| dirs.data_local_dir().to_path_buf())
            .unwrap_or_else(|| std::path::PathBuf::from("./folium-data"));

        std::fs::create_dir_all(&data_dir).expect("failed to create app data directory");
        let db_path = data_dir.join("folium.db");
        let blobs_dir = data_dir.join("blobs");
        std::fs::create_dir_all(&blobs_dir).expect("failed to create attachment blob directory");

        let storage = SqliteStorage::open(&db_path).expect("failed to open SQLite database");
        let mut state = AppState::load(storage, blobs_dir);

        if state.notes.is_empty() && state.folders.is_empty() {
            services::sample_data::seed(&mut state);
        }

        ui::theme::apply(&cc.egui_ctx, state.settings.dark_mode);
        Self { state }
    }
}

impl eframe::App for FoliumApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        self.state.tick_autosave();

        if self.state.consume_theme_dirty() {
            ui::theme::apply(ctx, self.state.settings.dark_mode);
        }

        ui::sidebar::show(ctx, &mut self.state);
        ui::note_list::show(ctx, &mut self.state);
        ui::editor::show(ctx, &mut self.state);
        ui::dialogs::show(ctx, &mut self.state);

        if self.state.has_pending_save() {
            ctx.request_repaint_after(std::time::Duration::from_millis(120));
        }
    }
}
`,
  },
  {
    path: 'src/models.rs',
    group: 'core',
    language: 'rust',
    summary: 'Core domain structs designed for offline-first SQLite storage, future sync tombstones, and vector handwriting layers.',
    code: `use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Folder {
    pub id: Uuid,
    pub name: String,
    pub sort_order: i32,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub is_deleted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Tag {
    pub id: Uuid,
    pub name: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum AttachmentKind {
    Image,
    Pdf,
}

impl AttachmentKind {
    pub fn as_str(self) -> &'static str {
        match self {
            AttachmentKind::Image => "image",
            AttachmentKind::Pdf => "pdf",
        }
    }

    pub fn from_db(raw: &str) -> Self {
        match raw {
            "pdf" => AttachmentKind::Pdf,
            _ => AttachmentKind::Image,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Attachment {
    pub id: Uuid,
    pub note_id: Uuid,
    pub kind: AttachmentKind,
    pub file_name: String,
    pub sha256: String,
    pub size_bytes: i64,
    pub created_at: DateTime<Utc>,
}

/// Handwriting-ready vector point stored normalized (0.0..=1.0).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InkPoint {
    pub x: f32,
    pub y: f32,
    pub pressure: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InkStroke {
    pub id: Uuid,
    pub color_rgba: [u8; 4],
    pub width: f32,
    pub points: Vec<InkPoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Note {
    pub id: Uuid,
    pub folder_id: Option<Uuid>,
    pub title: String,
    pub content: String,
    pub tags: Vec<String>,
    pub is_pinned: bool,
    pub is_locked: bool,
    pub lock_hash: Option<String>,
    pub attachments: Vec<Attachment>,
    pub ink_strokes: Vec<InkStroke>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub sync_version: i64,
    pub is_deleted: bool,
}

impl Note {
    pub fn new(folder_id: Option<Uuid>, title: impl Into<String>) -> Self {
        let now = Utc::now();
        Self {
            id: Uuid::new_v4(),
            folder_id,
            title: title.into(),
            content: String::new(),
            tags: Vec::new(),
            is_pinned: false,
            is_locked: false,
            lock_hash: None,
            attachments: Vec::new(),
            ink_strokes: Vec::new(),
            created_at: now,
            updated_at: now,
            sync_version: 1,
            is_deleted: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Settings {
    pub dark_mode: bool,
    pub autosave_ms: u64,
    pub default_editor_preview: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            dark_mode: false,
            autosave_ms: 400,
            default_editor_preview: false,
        }
    }
}
`,
  },
  {
    path: 'src/storage.rs',
    group: 'core',
    language: 'rust',
    summary: 'Repository trait + SQLite implementation using WAL mode, foreign keys, FTS5 search table, and soft-delete tombstones.',
    code: `use std::path::Path;

use chrono::{DateTime, Utc};
use rusqlite::{params, Connection};
use thiserror::Error;
use uuid::Uuid;

use crate::models::{Attachment, AttachmentKind, Folder, Note, Settings};

#[derive(Debug, Error)]
pub enum StorageError {
    #[error("SQLite error: {0}")]
    Sql(#[from] rusqlite::Error),
    #[error("Serialization error: {0}")]
    Json(#[from] serde_json::Error),
}

pub trait NoteRepository {
    fn list_folders(&self) -> Result<Vec<Folder>, StorageError>;
    fn upsert_folder(&self, folder: &Folder) -> Result<(), StorageError>;
    fn delete_folder(&self, id: Uuid) -> Result<(), StorageError>;

    fn list_notes(&self) -> Result<Vec<Note>, StorageError>;
    fn upsert_note(&self, note: &Note) -> Result<(), StorageError>;
    fn soft_delete_note(&self, id: Uuid) -> Result<(), StorageError>;

    fn save_attachment(&self, attachment: &Attachment) -> Result<(), StorageError>;
    fn delete_attachment(&self, id: Uuid) -> Result<(), StorageError>;

    fn load_settings(&self) -> Result<Settings, StorageError>;
    fn save_settings(&self, settings: &Settings) -> Result<(), StorageError>;
}

pub struct SqliteStorage {
    pub conn: Connection,
}

impl SqliteStorage {
    pub fn open(path: &Path) -> Result<Self, StorageError> {
        let conn = Connection::open(path)?;
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "foreign_keys", "ON")?;
        let storage = Self { conn };
        storage.migrate()?;
        Ok(storage)
    }

    fn migrate(&self) -> Result<(), StorageError> {
        self.conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS folders (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                is_deleted INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS notes (
                id TEXT PRIMARY KEY,
                folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                tags_json TEXT NOT NULL DEFAULT '[]',
                ink_json TEXT NOT NULL DEFAULT '[]',
                is_pinned INTEGER NOT NULL DEFAULT 0,
                is_locked INTEGER NOT NULL DEFAULT 0,
                lock_hash TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                sync_version INTEGER NOT NULL DEFAULT 1,
                is_deleted INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS attachments (
                id TEXT PRIMARY KEY,
                note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
                kind TEXT NOT NULL,
                file_name TEXT NOT NULL,
                sha256 TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value_json TEXT NOT NULL
            );

            CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(
                note_id UNINDEXED,
                title,
                content,
                tags
            );
            ",
        )?;
        Ok(())
    }

    fn reindex_fts(&self, note: &Note) -> Result<(), StorageError> {
        let id_str = note.id.to_string();
        self.conn.execute("DELETE FROM notes_fts WHERE note_id = ?1", params![id_str])?;
        if !note.is_deleted && !note.is_locked {
            let tags_joined = note.tags.join(" ");
            self.conn.execute(
                "INSERT INTO notes_fts (note_id, title, content, tags) VALUES (?1, ?2, ?3, ?4)",
                params![id_str, note.title, note.content, tags_joined],
            )?;
        }
        Ok(())
    }

    fn load_attachments(&self, note_id: Uuid) -> Result<Vec<Attachment>, StorageError> {
        let mut stmt = self.conn.prepare(
            "SELECT id, note_id, kind, file_name, sha256, size_bytes, created_at
             FROM attachments WHERE note_id = ?1 ORDER BY created_at ASC",
        )?;
        let rows = stmt.query_map(params![note_id.to_string()], |row| {
            let id: String = row.get(0)?;
            let nid: String = row.get(1)?;
            let kind: String = row.get(2)?;
            let created: String = row.get(6)?;
            Ok(Attachment {
                id: Uuid::parse_str(&id).unwrap_or_else(|_| Uuid::new_v4()),
                note_id: Uuid::parse_str(&nid).unwrap_or(note_id),
                kind: AttachmentKind::from_db(&kind),
                file_name: row.get(3)?,
                sha256: row.get(4)?,
                size_bytes: row.get(5)?,
                created_at: parse_dt(&created),
            })
        })?;
        Ok(rows.filter_map(Result::ok).collect())
    }
}

impl NoteRepository for SqliteStorage {
    fn list_folders(&self) -> Result<Vec<Folder>, StorageError> {
        let mut stmt = self.conn.prepare(
            "SELECT id, name, sort_order, created_at, updated_at, is_deleted
             FROM folders WHERE is_deleted = 0 ORDER BY sort_order ASC, name ASC",
        )?;
        let rows = stmt.query_map([], |row| {
            let id: String = row.get(0)?;
            let created: String = row.get(3)?;
            let updated: String = row.get(4)?;
            Ok(Folder {
                id: Uuid::parse_str(&id).unwrap_or_else(|_| Uuid::new_v4()),
                name: row.get(1)?,
                sort_order: row.get(2)?,
                created_at: parse_dt(&created),
                updated_at: parse_dt(&updated),
                is_deleted: row.get::<_, i64>(5)? != 0,
            })
        })?;
        Ok(rows.filter_map(Result::ok).collect())
    }

    fn upsert_folder(&self, folder: &Folder) -> Result<(), StorageError> {
        self.conn.execute(
            "INSERT INTO folders (id, name, sort_order, created_at, updated_at, is_deleted)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(id) DO UPDATE SET
               name = excluded.name,
               sort_order = excluded.sort_order,
               updated_at = excluded.updated_at,
               is_deleted = excluded.is_deleted",
            params![
                folder.id.to_string(),
                folder.name,
                folder.sort_order,
                folder.created_at.to_rfc3339(),
                folder.updated_at.to_rfc3339(),
                folder.is_deleted as i64,
            ],
        )?;
        Ok(())
    }

    fn delete_folder(&self, id: Uuid) -> Result<(), StorageError> {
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
    }

    fn list_notes(&self) -> Result<Vec<Note>, StorageError> {
        let mut stmt = self.conn.prepare(
            "SELECT id, folder_id, title, content, tags_json, ink_json,
                    is_pinned, is_locked, lock_hash, created_at, updated_at,
                    sync_version, is_deleted
             FROM notes WHERE is_deleted = 0
             ORDER BY is_pinned DESC, updated_at DESC",
        )?;
        let raw_notes: Vec<Note> = stmt
            .query_map([], |row| {
                let id = Uuid::parse_str(&row.get::<_, String>(0)?).unwrap_or_else(|_| Uuid::new_v4());
                let folder_id = row
                    .get::<_, Option<String>>(1)?
                    .and_then(|s| Uuid::parse_str(&s).ok());
                let tags_json: String = row.get(4)?;
                let ink_json: String = row.get(5)?;
                Ok(Note {
                    id,
                    folder_id,
                    title: row.get(2)?,
                    content: row.get(3)?,
                    tags: serde_json::from_str(&tags_json).unwrap_or_default(),
                    ink_strokes: serde_json::from_str(&ink_json).unwrap_or_default(),
                    is_pinned: row.get::<_, i64>(6)? != 0,
                    is_locked: row.get::<_, i64>(7)? != 0,
                    lock_hash: row.get(8)?,
                    attachments: Vec::new(),
                    created_at: parse_dt(&row.get::<_, String>(9)?),
                    updated_at: parse_dt(&row.get::<_, String>(10)?),
                    sync_version: row.get(11)?,
                    is_deleted: row.get::<_, i64>(12)? != 0,
                })
            })?
            .filter_map(Result::ok)
            .collect();

        let mut notes = Vec::with_capacity(raw_notes.len());
        for mut note in raw_notes {
            note.attachments = self.load_attachments(note.id)?;
            notes.push(note);
        }
        Ok(notes)
    }

    fn upsert_note(&self, note: &Note) -> Result<(), StorageError> {
        let tags_json = serde_json::to_string(&note.tags)?;
        let ink_json = serde_json::to_string(&note.ink_strokes)?;
        self.conn.execute(
            "INSERT INTO notes (
                id, folder_id, title, content, tags_json, ink_json,
                is_pinned, is_locked, lock_hash, created_at, updated_at,
                sync_version, is_deleted
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
             ON CONFLICT(id) DO UPDATE SET
                folder_id = excluded.folder_id,
                title = excluded.title,
                content = excluded.content,
                tags_json = excluded.tags_json,
                ink_json = excluded.ink_json,
                is_pinned = excluded.is_pinned,
                is_locked = excluded.is_locked,
                lock_hash = excluded.lock_hash,
                updated_at = excluded.updated_at,
                sync_version = excluded.sync_version,
                is_deleted = excluded.is_deleted",
            params![
                note.id.to_string(),
                note.folder_id.map(|id| id.to_string()),
                note.title,
                note.content,
                tags_json,
                ink_json,
                note.is_pinned as i64,
                note.is_locked as i64,
                note.lock_hash,
                note.created_at.to_rfc3339(),
                note.updated_at.to_rfc3339(),
                note.sync_version,
                note.is_deleted as i64,
            ],
        )?;
        self.reindex_fts(note)?;
        Ok(())
    }

    fn soft_delete_note(&self, id: Uuid) -> Result<(), StorageError> {
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            "UPDATE notes SET is_deleted = 1, updated_at = ?2 WHERE id = ?1",
            params![id.to_string(), now],
        )?;
        self.conn.execute(
            "DELETE FROM notes_fts WHERE note_id = ?1",
            params![id.to_string()],
        )?;
        Ok(())
    }

    fn save_attachment(&self, att: &Attachment) -> Result<(), StorageError> {
        self.conn.execute(
            "INSERT OR REPLACE INTO attachments (id, note_id, kind, file_name, sha256, size_bytes, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                att.id.to_string(),
                att.note_id.to_string(),
                att.kind.as_str(),
                att.file_name,
                att.sha256,
                att.size_bytes,
                att.created_at.to_rfc3339(),
            ],
        )?;
        Ok(())
    }

    fn delete_attachment(&self, id: Uuid) -> Result<(), StorageError> {
        self.conn.execute("DELETE FROM attachments WHERE id = ?1", params![id.to_string()])?;
        Ok(())
    }

    fn load_settings(&self) -> Result<Settings, StorageError> {
        let res: Result<String, _> = self.conn.query_row(
            "SELECT value_json FROM settings WHERE key = 'app'",
            [],
            |row| row.get(0),
        );
        match res {
            Ok(json) => Ok(serde_json::from_str(&json).unwrap_or_default()),
            Err(_) => Ok(Settings::default()),
        }
    }

    fn save_settings(&self, settings: &Settings) -> Result<(), StorageError> {
        let json = serde_json::to_string(settings)?;
        self.conn.execute(
            "INSERT INTO settings (key, value_json) VALUES ('app', ?1)
             ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json",
            params![json],
        )?;
        Ok(())
    }
}

fn parse_dt(raw: &str) -> DateTime<Utc> {
    DateTime::parse_from_rfc3339(raw)
        .map(|dt| dt.with_timezone(&Utc))
        .unwrap_or_else(|_| Utc::now())
}
`,
  },
  {
    path: 'src/state/mod.rs',
    group: 'state',
    language: 'rust',
    summary: 'Module export for centralized application state.',
    code: `pub mod app_state;

pub use app_state::{AppState, NavFilter};
`,
  },
  {
    path: 'src/state/app_state.rs',
    group: 'state',
    language: 'rust',
    summary: 'Single source of truth for UI state, CRUD actions, tag filtering, dirty-flag debounced autosave, and PIN unlock session tracking.',
    code: `use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::time::{Duration, Instant};

use chrono::Utc;
use uuid::Uuid;

use crate::models::{Folder, Note, Settings};
use crate::services::search;
use crate::storage::{NoteRepository, SqliteStorage};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NavFilter {
    All,
    Pinned,
    Locked,
    Unfiled,
    Folder(Uuid),
}

pub struct AppState {
    pub storage: SqliteStorage,
    pub blobs_dir: PathBuf,
    pub notes: Vec<Note>,
    pub folders: Vec<Folder>,
    pub settings: Settings,

    pub filter: NavFilter,
    pub active_tag: Option<String>,
    pub search_query: String,
    pub selected_note_id: Option<Uuid>,
    pub preview_mode: bool,

    pub new_folder_draft: String,
    pub new_tag_draft: String,
    pub show_new_folder_dialog: bool,
    pub unlocked_note_ids: HashSet<Uuid>,
    pub lock_dialog_note_id: Option<Uuid>,
    pub lock_pin_draft: String,
    pub lock_error: Option<String>,

    dirty_notes: HashMap<Uuid, Instant>,
    theme_dirty: bool,
}

impl AppState {
    pub fn load(storage: SqliteStorage, blobs_dir: PathBuf) -> Self {
        let folders = storage.list_folders().unwrap_or_default();
        let notes = storage.list_notes().unwrap_or_default();
        let settings = storage.load_settings().unwrap_or_default();
        let selected_note_id = notes.first().map(|n| n.id);
        let preview_mode = settings.default_editor_preview;

        Self {
            storage,
            blobs_dir,
            notes,
            folders,
            settings,
            filter: NavFilter::All,
            active_tag: None,
            search_query: String::new(),
            selected_note_id,
            preview_mode,
            new_folder_draft: String::new(),
            new_tag_draft: String::new(),
            show_new_folder_dialog: false,
            unlocked_note_ids: HashSet::new(),
            lock_dialog_note_id: None,
            lock_pin_draft: String::new(),
            lock_error: None,
            dirty_notes: HashMap::new(),
            theme_dirty: false,
        }
    }

    pub fn create_note(&mut self) {
        let folder_id = match self.filter {
            NavFilter::Folder(id) => Some(id),
            _ => None,
        };
        let note = Note::new(folder_id, "Untitled Note");
        let id = note.id;
        let _ = self.storage.upsert_note(&note);
        self.notes.insert(0, note);
        self.selected_note_id = Some(id);
    }

    pub fn mark_note_dirty(&mut self, note_id: Uuid) {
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
    }

    pub fn has_pending_save(&self) -> bool {
        !self.dirty_notes.is_empty()
    }

    pub fn delete_note(&mut self, note_id: Uuid) {
        let _ = self.storage.soft_delete_note(note_id);
        self.notes.retain(|n| n.id != note_id);
        self.dirty_notes.remove(&note_id);
        if self.selected_note_id == Some(note_id) {
            self.selected_note_id = self.notes.first().map(|n| n.id);
        }
    }

    pub fn create_folder(&mut self, name: String) {
        let trimmed = name.trim();
        if trimmed.is_empty() {
            return;
        }
        let now = Utc::now();
        let folder = Folder {
            id: Uuid::new_v4(),
            name: trimmed.to_string(),
            sort_order: self.folders.len() as i32,
            created_at: now,
            updated_at: now,
            is_deleted: false,
        };
        let _ = self.storage.upsert_folder(&folder);
        self.folders.push(folder);
    }

    pub fn delete_folder(&mut self, folder_id: Uuid) {
        let _ = self.storage.delete_folder(folder_id);
        self.folders.retain(|f| f.id != folder_id);
        for note in &mut self.notes {
            if note.folder_id == Some(folder_id) {
                note.folder_id = None;
            }
        }
        if self.filter == NavFilter::Folder(folder_id) {
            self.filter = NavFilter::All;
        }
    }

    pub fn toggle_dark_mode(&mut self) {
        self.settings.dark_mode = !self.settings.dark_mode;
        let _ = self.storage.save_settings(&self.settings);
        self.theme_dirty = true;
    }

    pub fn consume_theme_dirty(&mut self) -> bool {
        let was_dirty = self.theme_dirty;
        self.theme_dirty = false;
        was_dirty
    }

    pub fn all_tags(&self) -> Vec<(String, usize)> {
        let mut counts: HashMap<String, usize> = HashMap::new();
        for note in &self.notes {
            for tag in &note.tags {
                *counts.entry(tag.clone()).or_insert(0) += 1;
            }
        }
        let mut list: Vec<_> = counts.into_iter().collect();
        list.sort_by(|a, b| a.0.cmp(&b.0));
        list
    }

    pub fn filtered_note_ids(&self) -> Vec<Uuid> {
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
    }
}
`,
  },
  {
    path: 'src/services/mod.rs',
    group: 'services',
    language: 'rust',
    summary: 'Module exports for search, security, attachments, and sample seed services.',
    code: `pub mod attachments;
pub mod sample_data;
pub mod search;
pub mod security;
`,
  },
  {
    path: 'src/services/search.rs',
    group: 'services',
    language: 'rust',
    summary: 'SQLite FTS5 prefix search across note titles, bodies, and tags with safe in-memory fallback.',
    code: `use std::collections::HashSet;

use uuid::Uuid;

use crate::models::Note;
use crate::storage::SqliteStorage;

pub fn filter_ids(storage: &SqliteStorage, notes: &[Note], query: &str) -> HashSet<Uuid> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return notes.iter().map(|n| n.id).collect();
    }

    // Build FTS5 prefix query (e.g., "rust note" -> "\"rust\"* \"note\"*")
    let fts_query: String = trimmed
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
    }

    // Case-insensitive substring fallback for partial matches or symbols
    let needle = trimmed.to_lowercase();
    notes
        .iter()
        .filter(|n| {
            n.title.to_lowercase().contains(&needle)
                || (!n.is_locked && n.content.to_lowercase().contains(&needle))
                || n.tags.iter().any(|t| t.to_lowercase().contains(&needle))
        })
        .map(|n| n.id)
        .collect()
}
`,
  },
  {
    path: 'src/services/security.rs',
    group: 'services',
    language: 'rust',
    summary: 'MVP SHA-256 PIN hashing helper. Documents where to drop in Argon2id + XChaCha20-Poly1305 for production encryption.',
    code: `use sha2::{Digest, Sha256};

const APP_SALT: &str = "folium-local-mvp-salt";

/// Computes a deterministic hash for MVP note-lock gating.
/// Production upgrade: replace with Argon2id (per-note random salt)
/// and encrypt note content with XChaCha20-Poly1305 AEAD.
pub fn hash_pin(pin: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(APP_SALT.as_bytes());
    hasher.update(b":");
    hasher.update(pin.trim().as_bytes());
    format!("{:x}", hasher.finalize())
}

pub fn verify_pin(pin: &str, stored_hash: &str) -> bool {
    hash_pin(pin) == stored_hash
}
`,
  },
  {
    path: 'src/services/attachments.rs',
    group: 'services',
    language: 'rust',
    summary: 'Content-addressed SHA-256 blob storage helper for image and PDF attachments.',
    code: `use std::fs;
use std::path::Path;

use chrono::Utc;
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::models::{Attachment, AttachmentKind};

pub fn import_file(source: &Path, blobs_dir: &Path, note_id: Uuid) -> std::io::Result<Attachment> {
    let bytes = fs::read(source)?;
    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    let sha256 = format!("{:x}", hasher.finalize());

    let dest = blobs_dir.join(&sha256);
    if !dest.exists() {
        fs::write(&dest, &bytes)?;
    }

    let file_name = source
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("attachment")
        .to_string();

    let kind = if source
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("pdf"))
        .unwrap_or(false)
    {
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
}
`,
  },
  {
    path: 'src/services/sample_data.rs',
    group: 'services',
    language: 'rust',
    summary: 'Seeds friendly sample folders and notes on the very first run so the desktop window never opens blank.',
    code: `use chrono::Utc;
use uuid::Uuid;

use crate::models::{Folder, Note};
use crate::services::security;
use crate::state::AppState;
use crate::storage::NoteRepository;

pub fn seed(state: &mut AppState) {
    let now = Utc::now();
    let rust_folder = Folder {
        id: Uuid::new_v4(),
        name: "Rust Architecture".into(),
        sort_order: 0,
        created_at: now,
        updated_at: now,
        is_deleted: false,
    };
    let personal_folder = Folder {
        id: Uuid::new_v4(),
        name: "Personal".into(),
        sort_order: 1,
        created_at: now,
        updated_at: now,
        is_deleted: false,
    };

    let _ = state.storage.upsert_folder(&rust_folder);
    let _ = state.storage.upsert_folder(&personal_folder);

    let mut welcome = Note::new(Some(rust_folder.id), "Welcome to Folium Notes");
    welcome.is_pinned = true;
    welcome.tags = vec!["rust".into(), "mvp".into()];
    welcome.content = "# Welcome to Folium\n\n\
        This pure-Rust desktop app uses **eframe/egui** with offline-first **SQLite + FTS5**.\n\n\
        - Fast native startup\n\
        - Debounced autosave\n\
        - Content-addressed image & PDF attachments\n\
        - Handwriting-ready normalized vector strokes"
        .into();

    let mut locked = Note::new(Some(personal_folder.id), "Locked Sample Note");
    locked.is_locked = true;
    locked.lock_hash = Some(security::hash_pin("1234"));
    locked.tags = vec!["private".into()];
    locked.content = "Demo unlocked content. Default PIN is 1234.".into();

    let _ = state.storage.upsert_note(&welcome);
    let _ = state.storage.upsert_note(&locked);

    state.selected_note_id = Some(welcome.id);
    state.folders = vec![rust_folder, personal_folder];
    state.notes = vec![welcome, locked];
}
`,
  },
  {
    path: 'src/ui/mod.rs',
    group: 'ui',
    language: 'rust',
    summary: 'Module exports for the egui interface panels and theme system.',
    code: `pub mod dialogs;
pub mod editor;
pub mod note_list;
pub mod sidebar;
pub mod theme;
`,
  },
  {
    path: 'src/ui/theme.rs',
    group: 'ui',
    language: 'rust',
    summary: 'Clean light and dark egui Visuals with spruce accent selection and calm slate surfaces.',
    code: `use eframe::egui;

pub fn apply(ctx: &egui::Context, dark_mode: bool) {
    let mut visuals = if dark_mode {
        egui::Visuals::dark()
    } else {
        egui::Visuals::light()
    };

    visuals.selection.bg_fill = if dark_mode {
        egui::Color32::from_rgb(79, 209, 197)
    } else {
        egui::Color32::from_rgb(15, 107, 102)
    };
    visuals.selection.stroke = egui::Stroke::new(1.0, egui::Color32::WHITE);
    visuals.window_rounding = egui::Rounding::same(10.0);
    visuals.widgets.noninteractive.rounding = egui::Rounding::same(6.0);
    visuals.widgets.inactive.rounding = egui::Rounding::same(6.0);
    visuals.widgets.hovered.rounding = egui::Rounding::same(6.0);
    visuals.widgets.active.rounding = egui::Rounding::same(6.0);

    ctx.set_visuals(visuals);
}
`,
  },
  {
    path: 'src/ui/sidebar.rs',
    group: 'ui',
    language: 'rust',
    summary: 'Left navigation rail with Library filters, Folder CRUD, Tag filtering, and Dark Mode toggle.',
    code: `use eframe::egui;

use crate::state::{AppState, NavFilter};

pub fn show(ctx: &egui::Context, state: &mut AppState) {
    egui::SidePanel::left("folium_sidebar")
        .resizable(false)
        .exact_width(224.0)
        .show(ctx, |ui| {
            ui.add_space(6.0);
            ui.heading("Folium");
            ui.separator();

            ui.label("Library");
            let total = state.notes.len();
            let pinned = state.notes.iter().filter(|n| n.is_pinned).count();
            let locked = state.notes.iter().filter(|n| n.is_locked).count();
            let unfiled = state.notes.iter().filter(|n| n.folder_id.is_none()).count();

            if ui.selectable_label(state.filter == NavFilter::All, format!("All Notes ({total})")).clicked() {
                state.filter = NavFilter::All;
            }
            if ui.selectable_label(state.filter == NavFilter::Pinned, format!("Pinned ({pinned})")).clicked() {
                state.filter = NavFilter::Pinned;
            }
            if ui.selectable_label(state.filter == NavFilter::Locked, format!("Locked ({locked})")).clicked() {
                state.filter = NavFilter::Locked;
            }
            if ui.selectable_label(state.filter == NavFilter::Unfiled, format!("Unfiled ({unfiled})")).clicked() {
                state.filter = NavFilter::Unfiled;
            }

            ui.add_space(12.0);
            ui.horizontal(|ui| {
                ui.label("Folders");
                if ui.small_button("+").clicked() {
                    state.show_new_folder_dialog = true;
                }
            });

            let folders = state.folders.clone();
            let mut folder_to_delete = None;
            for folder in folders {
                let count = state
                    .notes
                    .iter()
                    .filter(|n| n.folder_id == Some(folder.id))
                    .count();
                ui.horizontal(|ui| {
                    let active = state.filter == NavFilter::Folder(folder.id);
                    if ui
                        .selectable_label(active, format!("{} ({count})", folder.name))
                        .clicked()
                    {
                        state.filter = NavFilter::Folder(folder.id);
                    }
                    if ui.small_button("x").clicked() {
                        folder_to_delete = Some(folder.id);
                    }
                });
            }
            if let Some(id) = folder_to_delete {
                state.delete_folder(id);
            }

            ui.add_space(12.0);
            ui.horizontal(|ui| {
                ui.label("Tags");
                if state.active_tag.is_some() && ui.small_button("Clear").clicked() {
                    state.active_tag = None;
                }
            });
            ui.horizontal_wrapped(|ui| {
                for (tag, count) in state.all_tags() {
                    let active = state.active_tag.as_deref() == Some(tag.as_str());
                    if ui
                        .selectable_label(active, format!("#{tag} ({count})"))
                        .clicked()
                    {
                        state.active_tag = if active { None } else { Some(tag) };
                    }
                }
            });

            ui.with_layout(egui::Layout::bottom_up(egui::Align::LEFT), |ui| {
                ui.add_space(6.0);
                let label = if state.settings.dark_mode {
                    "Switch to Light Mode"
                } else {
                    "Switch to Dark Mode"
                };
                if ui.button(label).clicked() {
                    state.toggle_dark_mode();
                }
            });
        });
}
`,
  },
  {
    path: 'src/ui/note_list.rs',
    group: 'ui',
    language: 'rust',
    summary: 'Searchable middle column listing filtered notes with pinned sorting and locked snippet masking.',
    code: `use eframe::egui;

use crate::state::AppState;

pub fn show(ctx: &egui::Context, state: &mut AppState) {
    egui::SidePanel::left("folium_note_list")
        .resizable(true)
        .default_width(276.0)
        .min_width(220.0)
        .show(ctx, |ui| {
            ui.add_space(6.0);
            ui.horizontal(|ui| {
                ui.add(
                    egui::TextEdit::singleline(&mut state.search_query)
                        .hint_text("Search title, body, tags...")
                        .desired_width(ui.available_width() - 48.0),
                );
                if ui.button("New").clicked() {
                    state.create_note();
                }
            });
            ui.separator();

            let visible_ids = state.filtered_note_ids();
            if visible_ids.is_empty() {
                ui.label("No matching notes.");
                return;
            }

            egui::ScrollArea::vertical().show(ui, |ui| {
                for id in visible_ids {
                    if let Some(note) = state.notes.iter().find(|n| n.id == id) {
                        let is_selected = state.selected_note_id == Some(id);
                        let is_locked = note.is_locked && !state.unlocked_note_ids.contains(&id);
                        let pin_prefix = if note.is_pinned { "[Pin] " } else { "" };
                        let title = if note.title.trim().is_empty() {
                            "Untitled Note"
                        } else {
                            &note.title
                        };
                        let snippet = if is_locked {
                            "Locked — click to unlock".to_string()
                        } else {
                            note.content.lines().next().unwrap_or("Empty note").chars().take(60).collect()
                        };

                        let resp = ui.selectable_label(
                            is_selected,
                            format!("{pin_prefix}{title}\n{snippet}"),
                        );
                        if resp.clicked() {
                            state.selected_note_id = Some(id);
                        }
                        ui.separator();
                    }
                }
            });
        });
}
`,
  },
  {
    path: 'src/ui/editor.rs',
    group: 'ui',
    language: 'rust',
    summary: 'Main editor canvas supporting title editing, pinning, locking, tag creation, native attachment import, and autosave.',
    code: `use eframe::egui;

use crate::services::attachments;
use crate::state::AppState;
use crate::storage::NoteRepository;

pub fn show(ctx: &egui::Context, state: &mut AppState) {
    egui::CentralPanel::default().show(ctx, |ui| {
        let Some(selected_id) = state.selected_note_id else {
            ui.centered_and_justified(|ui| {
                ui.label("Select a note or click New to start writing.");
            });
            return;
        };

        let is_locked = state
            .notes
            .iter()
            .find(|n| n.id == selected_id)
            .map(|n| n.is_locked && !state.unlocked_note_ids.contains(&selected_id))
            .unwrap_or(false);

        if is_locked {
            ui.vertical_centered(|ui| {
                ui.add_space(120.0);
                ui.heading("Locked Note");
                ui.label("Enter your PIN to view and edit this note.");
                ui.add_space(8.0);
                if ui.button("Unlock Note").clicked() {
                    state.lock_dialog_note_id = Some(selected_id);
                    state.lock_pin_draft.clear();
                    state.lock_error = None;
                }
            });
            return;
        }

        let mut changed = false;
        let mut request_delete = false;
        let mut request_attach = false;

        if let Some(note) = state.notes.iter_mut().find(|n| n.id == selected_id) {
            ui.horizontal(|ui| {
                let pin_label = if note.is_pinned { "Unpin" } else { "Pin" };
                if ui.button(pin_label).clicked() {
                    note.is_pinned = !note.is_pinned;
                    changed = true;
                }
                if ui.button("Attach Image/PDF").clicked() {
                    request_attach = true;
                }
                if ui.button("Delete").clicked() {
                    request_delete = true;
                }
            });

            ui.separator();

            if ui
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

            ui.horizontal(|ui| {
                for tag in &note.tags {
                    ui.label(format!("#{tag}"));
                }
                ui.add(
                    egui::TextEdit::singleline(&mut state.new_tag_draft)
                        .hint_text("+ tag")
                        .desired_width(90.0),
                );
                if ui.small_button("Add").clicked() {
                    let clean = state.new_tag_draft.trim().to_lowercase();
                    if !clean.is_empty() && !note.tags.contains(&clean) {
                        note.tags.push(clean);
                        changed = true;
                    }
                    state.new_tag_draft.clear();
                }
            });

            ui.separator();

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

            if !note.attachments.is_empty() {
                ui.separator();
                ui.label(format!("Attachments ({})", note.attachments.len()));
                for att in &note.attachments {
                    ui.label(format!("{} — {} bytes", att.file_name, att.size_bytes));
                }
            }
        }

        if request_attach {
            if let Some(path) = rfd::FileDialog::new()
                .add_filter("Images & PDF", &["png", "jpg", "jpeg", "webp", "pdf"])
                .pick_file()
            {
                if let Ok(att) = attachments::import_file(&path, &state.blobs_dir, selected_id) {
                    let _ = state.storage.save_attachment(&att);
                    if let Some(note) = state.notes.iter_mut().find(|n| n.id == selected_id) {
                        note.attachments.push(att);
                        changed = true;
                    }
                }
            }
        }

        if changed {
            state.mark_note_dirty(selected_id);
        }

        if request_delete {
            state.delete_note(selected_id);
        }
    });
}
`,
  },
  {
    path: 'src/ui/dialogs.rs',
    group: 'ui',
    language: 'rust',
    summary: 'Modal windows for creating new folders and unlocking PIN-protected notes.',
    code: `use eframe::egui;

use crate::services::security;
use crate::state::AppState;

pub fn show(ctx: &egui::Context, state: &mut AppState) {
    if state.show_new_folder_dialog {
        egui::Window::new("Create Folder")
            .collapsible(false)
            .resizable(false)
            .anchor(egui::Align2::CENTER_CENTER, [0.0, 0.0])
            .show(ctx, |ui| {
                ui.text_edit_singleline(&mut state.new_folder_draft);
                ui.horizontal(|ui| {
                    if ui.button("Cancel").clicked() {
                        state.show_new_folder_dialog = false;
                        state.new_folder_draft.clear();
                    }
                    if ui.button("Create").clicked() {
                        let name = std::mem::take(&mut state.new_folder_draft);
                        state.create_folder(name);
                        state.show_new_folder_dialog = false;
                    }
                });
            });
    }

    if let Some(note_id) = state.lock_dialog_note_id {
        egui::Window::new("Unlock Note")
            .collapsible(false)
            .resizable(false)
            .anchor(egui::Align2::CENTER_CENTER, [0.0, 0.0])
            .show(ctx, |ui| {
                ui.add(
                    egui::TextEdit::singleline(&mut state.lock_pin_draft)
                        .password(true)
                        .hint_text("Enter PIN (demo: 1234)"),
                );
                if let Some(err) = &state.lock_error {
                    ui.colored_label(egui::Color32::from_rgb(220, 38, 38), err);
                }
                ui.horizontal(|ui| {
                    if ui.button("Cancel").clicked() {
                        state.lock_dialog_note_id = None;
                        state.lock_pin_draft.clear();
                        state.lock_error = None;
                    }
                    if ui.button("Unlock").clicked() {
                        let stored_hash = state
                            .notes
                            .iter()
                            .find(|n| n.id == note_id)
                            .and_then(|n| n.lock_hash.clone());
                        if let Some(hash) = stored_hash {
                            if security::verify_pin(&state.lock_pin_draft, &hash) {
                                state.unlocked_note_ids.insert(note_id);
                                state.lock_dialog_note_id = None;
                                state.lock_pin_draft.clear();
                                state.lock_error = None;
                            } else {
                                state.lock_error = Some("Incorrect PIN.".into());
                            }
                        }
                    }
                });
            });
    }
}
`,
  },
  {
    path: '.github/workflows/release.yml',
    group: 'release',
    language: 'yaml',
    summary: 'GitHub Actions workflow that automatically compiles Windows (.exe), Linux, and macOS binaries and uploads them to GitHub Releases.',
    code: `name: Build Release Binaries

on:
  push:
    tags:
      - "v*"
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build:
    name: Build \${{ matrix.name }}
    runs-on: \${{ matrix.os }}
    strategy:
      fail-fast: false
      matrix:
        include:
          - name: windows-x64
            os: windows-latest
            bin: target/release/folium-notes.exe
            asset: folium-notes-windows-x64.exe
          - name: linux-x64
            os: ubuntu-latest
            bin: target/release/folium-notes
            asset: folium-notes-linux-x64
          - name: macos-arm64
            os: macos-latest
            bin: target/release/folium-notes
            asset: folium-notes-macos-arm64

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Install Linux GUI dependencies
        if: runner.os == 'Linux'
        run: |
          sudo apt-get update
          sudo apt-get install -y libxcb-render0-dev libxcb-shape0-dev libxcb-xfixes0-dev libxkbcommon-dev libgtk-3-dev

      - name: Install Rust toolchain
        uses: dtolnay/rust-toolchain@stable

      - name: Cache Cargo registry
        uses: Swatinem/rust-cache@v2

      - name: Build release binary
        run: cargo build --release

      - name: Stage release artifact
        shell: bash
        run: cp "\${{ matrix.bin }}" "\${{ matrix.asset }}"

      - name: Upload workflow artifact
        uses: actions/upload-artifact@v4
        with:
          name: \${{ matrix.asset }}
          path: \${{ matrix.asset }}

      - name: Publish to GitHub Release
        if: startsWith(github.ref, 'refs/tags/v')
        uses: softprops/action-gh-release@v2
        with:
          files: \${{ matrix.asset }}
`,
  },
  {
    path: '.gitignore',
    group: 'release',
    language: 'text',
    summary: 'Ignores Cargo build artifacts and local SQLite test databases before pushing to GitHub.',
    code: `/target
/folium-data
*.db
*.db-shm
*.db-wal
.DS_Store
`,
  },
  {
    path: 'README.md',
    group: 'release',
    language: 'markdown',
    summary: 'Ready-to-publish GitHub README covering local build, features, and automatic .exe release builds.',
    code: `# Folium Notes

Offline-first, open-source note-taking app written in **pure Rust** using \`eframe/egui\` and bundled \`SQLite + FTS5\`.

## Features
- Create, edit, pin, lock, and delete notes
- Folders and normalized tags with live filtering
- Instant search across title, content, and tags
- Light and dark themes
- Debounced autosave to local SQLite
- Content-addressed image & PDF attachments
- Handwriting-ready vector stroke model

## Run Locally
\`\`\`bash
cargo run
\`\`\`

## Build Windows \`.exe\` Automatically on GitHub
1. Push this folder to a GitHub repository.
2. Open the **Actions** tab and run **Build Release Binaries**, or push a version tag:
   \`\`\`bash
   git tag v0.1.0
   git push origin v0.1.0
   \`\`\`
3. Download \`folium-notes-windows-x64.exe\`, Linux, and macOS binaries from **Releases** (or the workflow **Artifacts** section).
`,
  },
];

/**
 * Generates a single portable shell script using single-quoted heredocs
 * so Rust lifetimes, macros, and symbols are never mutated by the shell.
 */
export function buildScaffoldShellScript(): string {
  const header = `#!/usr/bin/env bash
set -euo pipefail

APP_DIR="\${1:-folium-notes}"
mkdir -p "$APP_DIR/src/state" "$APP_DIR/src/services" "$APP_DIR/src/ui" "$APP_DIR/.github/workflows"
cd "$APP_DIR"
`;

  const blocks = SCAFFOLD_FILES.map((file) => {
    const body = file.code.endsWith('\n') ? file.code : `${file.code}\n`;
    return `cat <<'FOLIUM_EOF' > "${file.path}"\n${body}FOLIUM_EOF`;
  }).join('\n\n');

  const footer = `\n\necho "Created Folium Notes project in $(pwd)"\necho "Run: cargo run"\n`;
  return `${header}\n${blocks}${footer}`;
}
