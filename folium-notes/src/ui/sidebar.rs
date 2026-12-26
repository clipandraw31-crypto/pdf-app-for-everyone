use eframe::egui;

use crate::state::{AppState, NavFilter};

pub fn show(ctx: &egui::Context, state: &mut AppState) {
    egui::SidePanel::left("folium_sidebar")
        .resizable(false)
        .exact_width(224.0)
        .show(ctx, |ui| {
            ui.add_space(6.0);
            ui.heading("Folium");
            ui.separator();

            ui.label("Library");
            let total = state.notes.len();
            let pinned = state.notes.iter().filter(|n| n.is_pinned).count();
            let locked = state.notes.iter().filter(|n| n.is_locked).count();
            let unfiled = state.notes.iter().filter(|n| n.folder_id.is_none()).count();

            if ui.selectable_label(state.filter == NavFilter::All, format!("All Notes ({total})")).clicked() {
                state.filter = NavFilter::All;
            }
            if ui.selectable_label(state.filter == NavFilter::Pinned, format!("Pinned ({pinned})")).clicked() {
                state.filter = NavFilter::Pinned;
            }
            if ui.selectable_label(state.filter == NavFilter::Locked, format!("Locked ({locked})")).clicked() {
                state.filter = NavFilter::Locked;
            }
            if ui.selectable_label(state.filter == NavFilter::Unfiled, format!("Unfiled ({unfiled})")).clicked() {
                state.filter = NavFilter::Unfiled;
            }

            ui.add_space(12.0);
            ui.horizontal(|ui| {
                ui.label("Folders");
                if ui.small_button("+").clicked() {
                    state.show_new_folder_dialog = true;
                }
            });

            let folders = state.folders.clone();
            let mut folder_to_delete = None;
            for folder in folders {
                let count = state
                    .notes
                    .iter()
                    .filter(|n| n.folder_id == Some(folder.id))
                    .count();
                ui.horizontal(|ui| {
                    let active = state.filter == NavFilter::Folder(folder.id);
                    if ui
                        .selectable_label(active, format!("{} ({count})", folder.name))
                        .clicked()
                    {
                        state.filter = NavFilter::Folder(folder.id);
                    }
                    if ui.small_button("x").clicked() {
                        folder_to_delete = Some(folder.id);
                    }
                });
            }
            if let Some(id) = folder_to_delete {
                state.delete_folder(id);
            }

            ui.add_space(12.0);
            ui.horizontal(|ui| {
                ui.label("Tags");
                if state.active_tag.is_some() && ui.small_button("Clear").clicked() {
                    state.active_tag = None;
                }
            });
            ui.horizontal_wrapped(|ui| {
                for (tag, count) in state.all_tags() {
                    let active = state.active_tag.as_deref() == Some(tag.as_str());
                    if ui
                        .selectable_label(active, format!("#{tag} ({count})"))
                        .clicked()
                    {
                        state.active_tag = if active { None } else { Some(tag) };
                    }
                }
            });

            ui.with_layout(egui::Layout::bottom_up(egui::Align::LEFT), |ui| {
                ui.add_space(6.0);
                let label = if state.settings.dark_mode {
                    "Switch to Light Mode"
                } else {
                    "Switch to Dark Mode"
                };
                if ui.button(label).clicked() {
                    state.toggle_dark_mode();
                }
            });
        });
}
