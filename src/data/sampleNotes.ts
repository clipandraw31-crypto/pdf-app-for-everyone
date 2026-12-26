import { FoliumStore } from '../types/folium';
import { hashPin } from '../utils/crypto';
import { buildSamplePdfDataUrl } from '../utils/pdf';

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

export async function createSampleStore(): Promise<FoliumStore> {
  const demoPinHash = await hashPin('1234');
  const samplePdfUrl = buildSamplePdfDataUrl('Folium Storage & Sync Spec', [
    'Engine: SQLite (rusqlite bundled) with WAL journal mode enabled.',
    'Search: FTS5 virtual table mirroring note titles, bodies, and tags.',
    'Attachments: Content-addressed SHA-256 blobs under app_data/blobs/.',
    'Locking: Per-note XChaCha20-Poly1305 AEAD with Argon2id key derivation.',
    'Future Sync: Every record carries UUIDv7, updated_at, sync_version, and is_deleted.',
    'Handwriting: InkLayer stores normalized vector strokes for lossless zoom.',
  ]);

  return {
    folders: [
      { id: 'fld-rust', name: 'Rust Architecture', createdAt: minsAgo(4800), sortOrder: 0 },
      { id: 'fld-design', name: 'UI & Layout', createdAt: minsAgo(3600), sortOrder: 1 },
      { id: 'fld-journal', name: 'Daily Notes', createdAt: minsAgo(2400), sortOrder: 2 },
      { id: 'fld-private', name: 'Personal', createdAt: minsAgo(1800), sortOrder: 3 },
    ],
    notes: [
      {
        id: 'note-welcome',
        folderId: 'fld-rust',
        title: 'Folium MVP Architecture Decisions',
        content: `# Folium — Pure Rust Desktop Notes

We chose **eframe + egui** with **rusqlite (SQLite + FTS5)** so the first release stays pure Rust, compiles to a single native binary, and opens instantaneously with zero WebView overhead.

## Core Principles
- **Offline-first**: every note commits to local SQLite immediately.
- **Sync-ready**: every entity tracks \`updated_at\`, \`sync_version\`, and soft-delete tombstones.
- **Original identity**: custom geometry, calm slate palette, spruce accents, zero copied assets.

## Launch Checklist
- [x] Pick pure Rust desktop UI framework (eframe / egui)
- [x] Define Note, Folder, Tag, Attachment, and Settings models
- [x] Add debounced autosave and SQLite FTS5 indexing
- [ ] Add Argon2id + XChaCha20-Poly1305 per-note encryption
- [ ] Wire pressure-sensitive vector ink canvas layer

\`\`\`rust
pub struct Note {
    pub id: Uuid,
    pub folder_id: Option<Uuid>,
    pub title: String,
    pub content: String,
    pub is_pinned: bool,
    pub is_locked: bool,
    pub sync_version: i64,
}
\`\`\`

> Switch to **Sketch** above to test the vector-stroke layer, or open **Scaffold** in the top bar to copy the compile-ready Cargo project.`,
        tags: ['rust', 'architecture', 'mvp'],
        isPinned: true,
        isLocked: false,
        lockHash: null,
        attachments: [
          {
            id: 'att-diagram-1',
            noteId: 'note-welcome',
            kind: 'image',
            name: 'layered-architecture-concept.jpg',
            mimeType: 'image/jpeg',
            sizeBytes: 248_320,
            dataUrl: '/src/assets/images/note_attach_diagram_1798252589211.jpg',
            createdAt: minsAgo(90),
          },
          {
            id: 'att-pdf-1',
            noteId: 'note-welcome',
            kind: 'pdf',
            name: 'folium-storage-spec.pdf',
            mimeType: 'application/pdf',
            sizeBytes: samplePdfUrl.length,
            dataUrl: samplePdfUrl,
            createdAt: minsAgo(75),
          },
        ],
        strokes: [],
        createdAt: minsAgo(640),
        updatedAt: minsAgo(14),
        syncVersion: 3,
      },
      {
        id: 'note-layout-wireframe',
        folderId: 'fld-design',
        title: 'Spatial Layout & Notebook Ergonomics',
        content: `# Three-Pane Desktop Rhythm

To feel fast and calm on a 1440px display without copying any existing note brand:

1. **Left Navigation Rail (232px)** — All Notes, Pinned, Locked, user Folders, and interactive Tag filters.
2. **Note List Column (288px)** — Instant search, pinned section pinned to the top, crisp unboxed timestamps.
3. **Editor Canvas (Flex)** — Generous reading measure (~70ch), quiet Markdown formatting strip, attachment tray, and optional Sketch surface.

## Typography
- Headings: **Manrope** (SemiBold / Bold)
- Body: **DM Sans** (Regular / Medium)
- Code & Counts: **JetBrains Mono** with tabular numerals`,
        tags: ['design', 'ui'],
        isPinned: true,
        isLocked: false,
        lockHash: null,
        attachments: [
          {
            id: 'att-sketch-1',
            noteId: 'note-layout-wireframe',
            kind: 'image',
            name: 'wireframe-flow-sketch.jpg',
            mimeType: 'image/jpeg',
            sizeBytes: 312_480,
            dataUrl: '/src/assets/images/note_attach_sketch_1798252588642.jpg',
            createdAt: minsAgo(180),
          },
        ],
        strokes: [],
        createdAt: minsAgo(1200),
        updatedAt: minsAgo(68),
        syncVersion: 2,
      },
      {
        id: 'note-handwriting',
        folderId: 'fld-rust',
        title: 'Handwriting Engine Roadmap (Post-MVP)',
        content: `## Why Vector Strokes Beat Raster Bitmaps

When adding stylus or mouse drawing later inside \`egui::Painter\`:

- Store normalized points \`(x, y, pressure, t_ms)\` rather than PNG pixels.
- Smooth raw pointer samples with **Catmull-Rom** or quadratic Bézier segments.
- Persist each page layer in a separate \`ink_strokes\` SQLite table so undo/redo stays instant.
- Export to SVG or PDF seamlessly at any zoom level.

Try the **Sketch** toggle right above this editor to draw vector strokes stored directly on this note.`,
        tags: ['rust', 'handwriting', 'roadmap'],
        isPinned: false,
        isLocked: false,
        lockHash: null,
        attachments: [],
        strokes: [
          {
            id: 'stroke-demo-1',
            tool: 'pen',
            color: '#0f6b66',
            width: 3,
            points: [
              { x: 0.14, y: 0.32 },
              { x: 0.22, y: 0.28 },
              { x: 0.31, y: 0.34 },
              { x: 0.42, y: 0.26 },
              { x: 0.54, y: 0.30 },
              { x: 0.65, y: 0.24 },
              { x: 0.78, y: 0.29 },
            ],
          },
          {
            id: 'stroke-demo-2',
            tool: 'highlighter',
            color: '#f59e0b',
            width: 14,
            points: [
              { x: 0.16, y: 0.52 },
              { x: 0.34, y: 0.51 },
              { x: 0.52, y: 0.52 },
              { x: 0.72, y: 0.50 },
            ],
          },
        ],
        createdAt: minsAgo(1600),
        updatedAt: minsAgo(240),
        syncVersion: 1,
      },
      {
        id: 'note-release-checklist',
        folderId: 'fld-journal',
        title: 'Open-Source Release Preparation',
        content: `## Before Publishing the Repository

- [x] Pick dual MIT / Apache-2.0 license (standard Rust ecosystem)
- [x] Write clean README with build instructions for Linux, macOS, and Windows
- [ ] Add GitHub Actions matrix for \`cargo test\` and \`cargo clippy\`
- [ ] Include original app icon SVG + generated \`icon.png\`
- [ ] Document local database path so users know how to back up notes

### First Milestone Tag
Run \`cargo test --all-targets\` before tagging \`v0.1.0\`.`,
        tags: ['opensource', 'checklist'],
        isPinned: false,
        isLocked: false,
        lockHash: null,
        attachments: [],
        strokes: [],
        createdAt: minsAgo(2200),
        updatedAt: minsAgo(420),
        syncVersion: 1,
      },
      {
        id: 'note-locked-demo',
        folderId: 'fld-private',
        title: 'Private Recovery Notes (Locked)',
        content: `# Private Vault Sample

This note demonstrates client-side locking.

- Demo PIN: \`1234\`
- In the pure Rust desktop app, locking uses **Argon2id** key derivation paired with **XChaCha20-Poly1305** authenticated encryption so the note body is unreadable even if someone opens \`folium.db\` directly.
- Never store plaintext PINs or passwords in SQLite or config files.`,
        tags: ['security', 'personal'],
        isPinned: false,
        isLocked: true,
        lockHash: demoPinHash,
        attachments: [],
        strokes: [],
        createdAt: minsAgo(2800),
        updatedAt: minsAgo(560),
        syncVersion: 1,
      },
    ],
    settings: {
      theme: 'light',
      editorMode: 'split',
      autosaveDelayMs: 400,
    },
  };
}
