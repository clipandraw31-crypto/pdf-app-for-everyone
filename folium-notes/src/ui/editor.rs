use eframe::egui;

use crate::services::attachments;
use crate::state::AppState;
use crate::storage::NoteRepository;

pub fn show(ctx: &egui::Context, state: &mut AppState) {
    egui::CentralPanel::default().show(ctx, |ui| {
        let Some(selected_id) = state.selected_note_id else {
            ui.centered_and_justified(|ui| {
                ui.label("Select a note or click New to start writing.");
            });
            return;
        };

        let is_locked = state
            .notes
            .iter()
            .find(|n| n.id == selected_id)
            .map(|n| n.is_locked && !state.unlocked_note_ids.contains(&selected_id))
            .unwrap_or(false);

        if is_locked {
            ui.vertical_centered(|ui| {
                ui.add_space(120.0);
                ui.heading("Locked Note");
                ui.label("Enter your PIN to view and edit this note.");
                ui.add_space(8.0);
                if ui.button("Unlock Note").clicked() {
                    state.lock_dialog_note_id = Some(selected_id);
                    state.lock_pin_draft.clear();
                    state.lock_error = None;
                }
            });
            return;
        }

        let mut changed = false;
        let mut request_delete = false;
        let mut request_attach = false;

        if let Some(note) = state.notes.iter_mut().find(|n| n.id == selected_id) {
            ui.horizontal(|ui| {
                let pin_label = if note.is_pinned { "Unpin" } else { "Pin" };
                if ui.button(pin_label).clicked() {
                    note.is_pinned = !note.is_pinned;
                    changed = true;
                }
                if ui.button("Attach Image/PDF").clicked() {
                    request_attach = true;
                }
                if ui.button("Delete").clicked() {
                    request_delete = true;
                }
            });

            ui.separator();

            if ui
                .add(
                    egui::TextEdit::singleline(&mut note.title)
                        .hint_text("Note title")
                        .font(egui::TextStyle::Heading)
                        .desired_width(f32::INFINITY),
                )
                .changed()
            {
                changed = true;
            }

            ui.horizontal(|ui| {
                for tag in &note.tags {
                    ui.label(format!("#{tag}"));
                }
                ui.add(
                    egui::TextEdit::singleline(&mut state.new_tag_draft)
                        .hint_text("+ tag")
                        .desired_width(90.0),
                );
                if ui.small_button("Add").clicked() {
                    let clean = state.new_tag_draft.trim().to_lowercase();
                    if !clean.is_empty() && !note.tags.contains(&clean) {
                        note.tags.push(clean);
                        changed = true;
                    }
                    state.new_tag_draft.clear();
                }
            });

            ui.separator();

            egui::ScrollArea::vertical().show(ui, |ui| {
                if ui
                    .add(
                        egui::TextEdit::multiline(&mut note.content)
                            .hint_text("Write Markdown here...")
                            .desired_width(f32::INFINITY)
                            .desired_rows(24)
                            .font(egui::TextStyle::Monospace),
                    )
                    .changed()
                {
                    changed = true;
                }
            });

            if !note.attachments.is_empty() {
                ui.separator();
                ui.label(format!("Attachments ({})", note.attachments.len()));
                for att in &note.attachments {
                    ui.label(format!("{} — {} bytes", att.file_name, att.size_bytes));
                }
            }
        }

        if request_attach {
            if let Some(path) = rfd::FileDialog::new()
                .add_filter("Images & PDF", &["png", "jpg", "jpeg", "webp", "pdf"])
                .pick_file()
            {
                if let Ok(att) = attachments::import_file(&path, &state.blobs_dir, selected_id) {
                    let _ = state.storage.save_attachment(&att);
                    if let Some(note) = state.notes.iter_mut().find(|n| n.id == selected_id) {
                        note.attachments.push(att);
                        changed = true;
                    }
                }
            }
        }

        if changed {
            state.mark_note_dirty(selected_id);
        }

        if request_delete {
            state.delete_note(selected_id);
        }
    });
}
