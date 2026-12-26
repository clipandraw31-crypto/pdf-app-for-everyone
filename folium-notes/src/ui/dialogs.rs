use eframe::egui;

use crate::services::security;
use crate::state::AppState;

pub fn show(ctx: &egui::Context, state: &mut AppState) {
    if state.show_new_folder_dialog {
        egui::Window::new("Create Folder")
            .collapsible(false)
            .resizable(false)
            .anchor(egui::Align2::CENTER_CENTER, [0.0, 0.0])
            .show(ctx, |ui| {
                ui.text_edit_singleline(&mut state.new_folder_draft);
                ui.horizontal(|ui| {
                    if ui.button("Cancel").clicked() {
                        state.show_new_folder_dialog = false;
                        state.new_folder_draft.clear();
                    }
                    if ui.button("Create").clicked() {
                        let name = std::mem::take(&mut state.new_folder_draft);
                        state.create_folder(name);
                        state.show_new_folder_dialog = false;
                    }
                });
            });
    }

    if let Some(note_id) = state.lock_dialog_note_id {
        egui::Window::new("Unlock Note")
            .collapsible(false)
            .resizable(false)
            .anchor(egui::Align2::CENTER_CENTER, [0.0, 0.0])
            .show(ctx, |ui| {
                ui.add(
                    egui::TextEdit::singleline(&mut state.lock_pin_draft)
                        .password(true)
                        .hint_text("Enter PIN (demo: 1234)"),
                );
                if let Some(err) = &state.lock_error {
                    ui.colored_label(egui::Color32::from_rgb(220, 38, 38), err);
                }
                ui.horizontal(|ui| {
                    if ui.button("Cancel").clicked() {
                        state.lock_dialog_note_id = None;
                        state.lock_pin_draft.clear();
                        state.lock_error = None;
                    }
                    if ui.button("Unlock").clicked() {
                        let stored_hash = state
                            .notes
                            .iter()
                            .find(|n| n.id == note_id)
                            .and_then(|n| n.lock_hash.clone());
                        if let Some(hash) = stored_hash {
                            if security::verify_pin(&state.lock_pin_draft, &hash) {
                                state.unlocked_note_ids.insert(note_id);
                                state.lock_dialog_note_id = None;
                                state.lock_pin_draft.clear();
                                state.lock_error = None;
                            } else {
                                state.lock_error = Some("Incorrect PIN.".into());
                            }
                        }
                    }
                });
            });
    }
}
