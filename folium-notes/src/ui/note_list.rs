use eframe::egui;

use crate::state::AppState;

pub fn show(ctx: &egui::Context, state: &mut AppState) {
    egui::SidePanel::left("folium_note_list")
        .resizable(true)
        .default_width(276.0)
        .min_width(220.0)
        .show(ctx, |ui| {
            ui.add_space(6.0);
            ui.horizontal(|ui| {
                ui.add(
                    egui::TextEdit::singleline(&mut state.search_query)
                        .hint_text("Search title, body, tags...")
                        .desired_width(ui.available_width() - 48.0),
                );
                if ui.button("New").clicked() {
                    state.create_note();
                }
            });
            ui.separator();

            let visible_ids = state.filtered_note_ids();
            if visible_ids.is_empty() {
                ui.label("No matching notes.");
                return;
            }

            egui::ScrollArea::vertical().show(ui, |ui| {
                for id in visible_ids {
                    if let Some(note) = state.notes.iter().find(|n| n.id == id) {
                        let is_selected = state.selected_note_id == Some(id);
                        let is_locked = note.is_locked && !state.unlocked_note_ids.contains(&id);
                        let pin_prefix = if note.is_pinned { "[Pin] " } else { "" };
                        let title = if note.title.trim().is_empty() {
                            "Untitled Note"
                        } else {
                            &note.title
                        };
                        let snippet = if is_locked {
                            "Locked — click to unlock".to_string()
                        } else {
                            note.content.lines().next().unwrap_or("Empty note").chars().take(60).collect()
                        };

                        let resp = ui.selectable_label(
                            is_selected,
                            format!("{pin_prefix}{title}
{snippet}"),
                        );
                        if resp.clicked() {
                            state.selected_note_id = Some(id);
                        }
                        ui.separator();
                    }
                }
            });
        });
}
