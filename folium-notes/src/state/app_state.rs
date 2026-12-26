use std::collections::{HashMap, HashSet};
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
