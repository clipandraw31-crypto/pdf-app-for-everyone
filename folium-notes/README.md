# Folium Notes

Offline-first, open-source note-taking app written in **pure Rust** using `eframe/egui` and bundled `SQLite + FTS5`.

## Features
- Create, edit, pin, lock, and delete notes
- Folders and normalized tags with live filtering
- Instant search across title, content, and tags
- Light and dark themes
- Debounced autosave to local SQLite
- Content-addressed image & PDF attachments
- Handwriting-ready vector stroke model

## Run Locally
```bash
cargo run
```

## Build Windows `.exe` Automatically on GitHub
1. Push this folder to a GitHub repository.
2. Open the **Actions** tab and run **Build Release Binaries**, or push a version tag:
   ```bash
   git tag v0.1.0
   git push origin v0.1.0
   ```
3. Download `folium-notes-windows-x64.exe`, Linux, and macOS binaries from **Releases** (or the workflow **Artifacts** section).
