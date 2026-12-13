use tauri::{WebviewUrl, WebviewWindowBuilder};

/// AquaSolve desktop shell (Linux first, Tauri 2).
///
/// The window loads the LOCAL bundled web export (`frontendDist`), never a
/// remote URL, so the app opens and works with local data fully offline.
/// Live features talk to the AquaSolve backend from inside the webview; the
/// injected initialization script (shell-init.js) turns any connection
/// failure into a clear in-app message instead of a dead screen.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("AquaSolve")
                .inner_size(1280.0, 800.0)
                .min_inner_size(360.0, 560.0)
                .center()
                .initialization_script(include_str!("../shell-init.js"))
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running AquaSolve");
}
