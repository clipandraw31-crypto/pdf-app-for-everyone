use std::path::Path;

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
