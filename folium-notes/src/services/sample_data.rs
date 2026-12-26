use chrono::Utc;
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
    welcome.content = "# Welcome to Folium

        This pure-Rust desktop app uses **eframe/egui** with offline-first **SQLite + FTS5**.

        - Fast native startup
        - Debounced autosave
        - Content-addressed image & PDF attachments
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
