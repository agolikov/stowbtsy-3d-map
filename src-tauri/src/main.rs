// No console window beside the town.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // the opener sends links of the page (OpenStreetMap, photographs) to the usual browser
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("the window could not be opened");
}
