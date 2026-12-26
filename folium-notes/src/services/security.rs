use sha2::{Digest, Sha256};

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
