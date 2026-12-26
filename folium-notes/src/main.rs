mod models;
mod services;
mod state;
mod storage;
mod ui;

use eframe::egui;
use state::AppState;
use storage::SqliteStorage;

fn main() -> eframe::Result<()> {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("Folium Notes")
            .with_inner_size([1240.0, 780.0])
            .with_min_inner_size([860.0, 560.0]),
        ..Default::default()
    };

    eframe::run_native(
        "Folium Notes",
        options,
        Box::new(|cc| Ok(Box::new(FoliumApp::new(cc)))),
    )
}

pub struct FoliumApp {
    state: AppState,
}

impl FoliumApp {
    fn new(cc: &eframe::CreationContext<'_>) -> Self {
        let data_dir = directories::ProjectDirs::from("org", "folium", "FoliumNotes")
            .map(|dirs| dirs.data_local_dir().to_path_buf())
            .unwrap_or_else(|| std::path::PathBuf::from("./folium-data"));

        std::fs::create_dir_all(&data_dir).expect("failed to create app data directory");
        let db_path = data_dir.join("folium.db");
        let blobs_dir = data_dir.join("blobs");
        std::fs::create_dir_all(&blobs_dir).expect("failed to create attachment blob directory");

        let storage = SqliteStorage::open(&db_path).expect("failed to open SQLite database");
        let mut state = AppState::load(storage, blobs_dir);

        if state.notes.is_empty() && state.folders.is_empty() {
            services::sample_data::seed(&mut state);
        }

        ui::theme::apply(&cc.egui_ctx, state.settings.dark_mode);
        Self { state }
    }
}

impl eframe::App for FoliumApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        self.state.tick_autosave();

        if self.state.consume_theme_dirty() {
            ui::theme::apply(ctx, self.state.settings.dark_mode);
        }

        ui::sidebar::show(ctx, &mut self.state);
        ui::note_list::show(ctx, &mut self.state);
        ui::editor::show(ctx, &mut self.state);
        ui::dialogs::show(ctx, &mut self.state);

        if self.state.has_pending_save() {
            ctx.request_repaint_after(std::time::Duration::from_millis(120));
        }
    }
}
