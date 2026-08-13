use tauri::menu::{Menu, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
use tauri::{Emitter, Manager};

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Set up system tray (optional)
            #[cfg(desktop)]
            {
                let _tray = tauri::tray::TrayIconBuilder::new()
                    .icon(app.default_window_icon().unwrap().clone())
                    .build(app)?;
            }

            // Build custom menu bar
            let menu = Menu::new(app)?;

            // File menu
            let file_new = MenuItemBuilder::new("New Project")
                .id("file-new")
                .accelerator("CmdOrCtrl+N")
                .build(app)?;
            let file_open = MenuItemBuilder::new("Open File...")
                .id("file-open")
                .accelerator("CmdOrCtrl+O")
                .build(app)?;
            let file_save = MenuItemBuilder::new("Save")
                .id("file-save")
                .accelerator("CmdOrCtrl+S")
                .build(app)?;
            let file_save_as = MenuItemBuilder::new("Save As...")
                .id("file-save-as")
                .accelerator("CmdOrCtrl+Shift+S")
                .build(app)?;
            let file_export = MenuItemBuilder::new("Export Data")
                .id("file-export")
                .build(app)?;
            let file_quit = PredefinedMenuItem::quit(app, None)?;

            let file_menu = SubmenuBuilder::new(app, "File")
                .item(&file_new)
                .item(&file_open)
                .separator()
                .item(&file_save)
                .item(&file_save_as)
                .separator()
                .item(&file_export)
                .separator()
                .item(&file_quit)
                .build()?;

            // Edit menu
            let edit_undo = PredefinedMenuItem::undo(app, None)?;
            let edit_redo = PredefinedMenuItem::redo(app, None)?;
            let edit_cut = PredefinedMenuItem::cut(app, None)?;
            let edit_copy = PredefinedMenuItem::copy(app, None)?;
            let edit_paste = PredefinedMenuItem::paste(app, None)?;
            let edit_select_all = PredefinedMenuItem::select_all(app, None)?;

            let edit_menu = SubmenuBuilder::new(app, "Edit")
                .item(&edit_undo)
                .item(&edit_redo)
                .separator()
                .item(&edit_cut)
                .item(&edit_copy)
                .item(&edit_paste)
                .separator()
                .item(&edit_select_all)
                .build()?;

            // View menu
            let view_reload = MenuItemBuilder::new("Reload")
                .id("view-reload")
                .accelerator("CmdOrCtrl+R")
                .build(app)?;
            let view_zoom_in = MenuItemBuilder::new("Zoom In")
                .id("view-zoom-in")
                .accelerator("CmdOrCtrl+Plus")
                .build(app)?;
            let view_zoom_out = MenuItemBuilder::new("Zoom Out")
                .id("view-zoom-out")
                .accelerator("CmdOrCtrl+Minus")
                .build(app)?;
            let view_zoom_reset = MenuItemBuilder::new("Reset Zoom")
                .id("view-zoom-reset")
                .accelerator("CmdOrCtrl+0")
                .build(app)?;
            let view_fullscreen = PredefinedMenuItem::fullscreen(app, None)?;

            let view_menu = SubmenuBuilder::new(app, "View")
                .item(&view_reload)
                .separator()
                .item(&view_zoom_in)
                .item(&view_zoom_out)
                .item(&view_zoom_reset)
                .separator()
                .item(&view_fullscreen)
                .build()?;

            // Help menu
            let help_about = MenuItemBuilder::new("About LabSpindle")
                .id("help-about")
                .build(app)?;
            let help_docs = MenuItemBuilder::new("Documentation")
                .id("help-docs")
                .build(app)?;
            let help_issue = MenuItemBuilder::new("Report Issue")
                .id("help-issue")
                .build(app)?;

            let help_menu = SubmenuBuilder::new(app, "Help")
                .item(&help_about)
                .item(&help_docs)
                .item(&help_issue)
                .build()?;

            menu.append(&file_menu)?;
            menu.append(&edit_menu)?;
            menu.append(&view_menu)?;
            menu.append(&help_menu)?;
            let _ = app.set_menu(menu);

            Ok(())
        })
        .on_menu_event(|app, event| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = match event.id().0.as_str() {
                    "file-new" => window.emit("menu-event", "file-new"),
                    "file-open" => window.emit("menu-event", "file-open"),
                    "file-save" => window.emit("menu-event", "file-save"),
                    "file-save-as" => window.emit("menu-event", "file-save-as"),
                    "file-export" => window.emit("menu-event", "file-export"),
                    "view-reload" => window.eval("location.reload()"),
                    "view-zoom-in" => window.emit("menu-event", "zoom-in"),
                    "view-zoom-out" => window.emit("menu-event", "zoom-out"),
                    "view-zoom-reset" => window.emit("menu-event", "zoom-reset"),
                    "help-about" => window.emit("menu-event", "help-about"),
                    "help-docs" => window.emit("menu-event", "help-docs"),
                    "help-issue" => window.emit("menu-event", "help-issue"),
                    _ => Ok(()),
                };
            }
        })
        .invoke_handler(tauri::generate_handler![])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
