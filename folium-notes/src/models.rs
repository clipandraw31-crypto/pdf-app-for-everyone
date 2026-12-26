use chrono::{DateTime, Utc};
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
