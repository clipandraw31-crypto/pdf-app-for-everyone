use std::fs;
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
