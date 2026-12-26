export type AppView = 'workspace' | 'planning' | 'architecture' | 'scaffold' | 'features';

export type EditorMode = 'write' | 'split' | 'preview';
export type ContentSurface = 'markdown' | 'sketch';
export type ThemeMode = 'light' | 'dark';

export interface InkPoint {
  x: number;
  y: number;
}

export interface InkStroke {
  id: string;
  tool: 'pen' | 'highlighter' | 'eraser';
  color: string;
  width: number;
  points: InkPoint[];
}

export interface Attachment {
  id: string;
  noteId: string;
  kind: 'image' | 'pdf';
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  createdAt: string;
}

export interface Folder {
  id: string;
  name: string;
  createdAt: string;
  sortOrder: number;
}

export interface Note {
  id: string;
  folderId: string | null;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  isLocked: boolean;
  lockHash: string | null;
  attachments: Attachment[];
  strokes: InkStroke[];
  createdAt: string;
  updatedAt: string;
  syncVersion: number;
}

export interface AppSettings {
  theme: ThemeMode;
  editorMode: EditorMode;
  autosaveDelayMs: number;
}

export interface FoliumStore {
  notes: Note[];
  folders: Folder[];
  settings: AppSettings;
}

export type SystemFilter = 'all' | 'pinned' | 'locked' | 'unfiled';
