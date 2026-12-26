use std::collections::HashSet;

use uuid::Uuid;

use crate::models::Note;
use crate::storage::SqliteStorage;

pub fn filter_ids(storage: &SqliteStorage, notes: &[Note], query: &str) -> HashSet<Uuid> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return notes.iter().map(|n| n.id).collect();
    }

    // Build FTS5 prefix query (e.g., "rust note" -> ""rust"* "note"*")
    let fts_query: String = trimmed
        .split_whitespace()
        .map(|term| format!(""{}"*", term.replace('"', "")))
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
