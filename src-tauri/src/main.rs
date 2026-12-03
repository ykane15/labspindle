use tauri::menu::{Menu, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
use tauri::{Emitter, Listener, Manager};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};

/// Buffers file paths delivered via macOS Finder / file associations.
/// Cold-start `RunEvent::Opened` fires before the webview has registered
/// its `open-files` listener, so paths are queued here and flushed once
/// the frontend announces itself with a `frontend-ready` event.
#[derive(Default)]
struct PendingOpens {
    paths: Mutex<Vec<String>>,
    ready: AtomicBool,
}

fn flush_pending_opens(app: &tauri::AppHandle) {
    let state = app.state::<PendingOpens>();
    if !state.ready.load(Ordering::SeqCst) {
        return;
    }
    let mut pending = match state.paths.lock() {
        Ok(p) => p,
        Err(_) => return,
    };
    if pending.is_empty() {
        return;
    }
    if let Some(window) = app.get_webview_window("main") {
        let paths: Vec<String> = pending.drain(..).collect();
        let _ = window.emit("open-files", paths);
    }
}

fn main() {
    tauri::Builder::default()
        .manage(PendingOpens::default())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_http::init())
        .setup(|app| {
            #[cfg(desktop)]
            {
                let _tray = tauri::tray::TrayIconBuilder::new()
                    .icon(app.default_window_icon().unwrap().clone())
                    .build(app)?;
            }

            let menu = Menu::new(app)?;

            // -- File --
            let file_new = MenuItemBuilder::new("New Project")
                .id("file-new")
                .accelerator("CmdOrCtrl+N")
                .build(app)?;
            let file_open = MenuItemBuilder::new("Open File...")
                .id("file-open")
                .accelerator("CmdOrCtrl+O")
                .build(app)?;
            let file_close = PredefinedMenuItem::close_window(app, None)?;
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
            let file_prefs = MenuItemBuilder::new("Preferences...")
                .id("file-prefs")
                .accelerator("CmdOrCtrl+,")
                .build(app)?;
            let file_quit = PredefinedMenuItem::quit(app, None)?;

            let file_menu = SubmenuBuilder::new(app, "File")
                .item(&file_new)
                .item(&file_open)
                .item(&file_close)
                .separator()
                .item(&file_save)
                .item(&file_save_as)
                .separator()
                .item(&file_export)
                .separator()
                .item(&file_prefs)
                .separator()
                .item(&file_quit)
                .build()?;

            // -- Edit --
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

            // -- View --
            let view_goto_dash = MenuItemBuilder::new("Dashboard")
                .id("view-dashboard")
                .accelerator("CmdOrCtrl+Shift+D")
                .build(app)?;
            let view_goto_projects = MenuItemBuilder::new("Projects")
                .id("view-projects")
                .accelerator("CmdOrCtrl+Shift+P")
                .build(app)?;
            let view_goto_schedule = MenuItemBuilder::new("Schedule")
                .id("view-schedule")
                .build(app)?;
            let view_goto_lit = MenuItemBuilder::new("Literature")
                .id("view-literature")
                .accelerator("CmdOrCtrl+Shift+L")
                .build(app)?;
            let view_goto_proto = MenuItemBuilder::new("BoxOffice")
                .id("view-protocols")
                .accelerator("CmdOrCtrl+Shift+T")
                .build(app)?;
            let view_goto_settings = MenuItemBuilder::new("Settings")
                .id("view-settings")
                .build(app)?;

            let view_appearance = SubmenuBuilder::new(app, "Appearance")
                .item(&MenuItemBuilder::new("Light").id("theme-light").build(app)?)
                .item(&MenuItemBuilder::new("Dark").id("theme-dark").build(app)?)
                .item(&MenuItemBuilder::new("System").id("theme-system").build(app)?)
                .build()?;

            let view_sidebar = MenuItemBuilder::new("Toggle Sidebar")
                .id("view-sidebar")
                .accelerator("CmdOrCtrl+B")
                .build(app)?;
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
                .item(&view_goto_dash)
                .item(&view_goto_projects)
                .item(&view_goto_schedule)
                .item(&view_goto_lit)
                .item(&view_goto_proto)
                .separator()
                .item(&view_appearance)
                .separator()
                .item(&view_sidebar)
                .separator()
                .item(&view_reload)
                .separator()
                .item(&view_zoom_in)
                .item(&view_zoom_out)
                .item(&view_zoom_reset)
                .separator()
                .item(&view_fullscreen)
                .separator()
                .item(&view_goto_settings)
                .build()?;

            // -- Help --
            let help_about = MenuItemBuilder::new("About LabSpindle")
                .id("help-about")
                .build(app)?;
            let help_docs = MenuItemBuilder::new("Documentation")
                .id("help-docs")
                .build(app)?;
            let help_shortcuts = MenuItemBuilder::new("Keyboard Shortcuts")
                .id("help-shortcuts")
                .accelerator("CmdOrCtrl+?")
                .build(app)?;
            let help_updates = MenuItemBuilder::new("Check for Updates")
                .id("help-updates")
                .build(app)?;
            let help_release = MenuItemBuilder::new("Release Notes")
                .id("help-release")
                .build(app)?;
            let help_issue = MenuItemBuilder::new("Report Issue")
                .id("help-issue")
                .build(app)?;

            let help_menu = SubmenuBuilder::new(app, "Help")
                .item(&help_about)
                .separator()
                .item(&help_docs)
                .item(&help_shortcuts)
                .item(&help_release)
                .separator()
                .item(&help_updates)
                .item(&help_issue)
                .build()?;

            menu.append(&file_menu)?;
            menu.append(&edit_menu)?;
            menu.append(&view_menu)?;
            menu.append(&help_menu)?;
            let _ = app.set_menu(menu);

            // Flush queued Finder-open paths once the frontend listener is up.
            let handle = app.handle().clone();
            app.listen("frontend-ready", move |_| {
                {
                    let state = handle.state::<PendingOpens>();
                    state.ready.store(true, Ordering::SeqCst);
                }
                flush_pending_opens(&handle);
            });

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
                    "file-prefs" => window.emit("menu-event", "file-prefs"),
                    "theme-light" => window.emit("menu-event", "theme-light"),
                    "theme-dark" => window.emit("menu-event", "theme-dark"),
                    "theme-system" => window.emit("menu-event", "theme-system"),
                    "view-sidebar" => window.emit("menu-event", "view-sidebar"),
                    "view-reload" => window.eval("location.reload()"),
                    "view-dashboard" => window.emit("menu-event", "view-dashboard"),
                    "view-projects" => window.emit("menu-event", "view-projects"),
                    "view-schedule" => window.emit("menu-event", "view-schedule"),
                    "view-literature" => window.emit("menu-event", "view-literature"),
                    "view-protocols" => window.emit("menu-event", "view-protocols"),
                    "view-settings" => window.emit("menu-event", "view-settings"),
                    "view-zoom-in" => window.emit("menu-event", "zoom-in"),
                    "view-zoom-out" => window.emit("menu-event", "zoom-out"),
                    "view-zoom-reset" => window.emit("menu-event", "zoom-reset"),
                    "help-about" => window.emit("menu-event", "help-about"),
                    "help-docs" => window.emit("menu-event", "help-docs"),
                    "help-shortcuts" => window.emit("menu-event", "help-shortcuts"),
                    "help-updates" => window.emit("menu-event", "help-updates"),
                    "help-release" => window.emit("menu-event", "help-release"),
                    "help-issue" => window.emit("menu-event", "help-issue"),
                    _ => Ok(()),
                };
            }
        })
        .on_window_event(|window, event| {
            // When the main window is closed, close all detached document windows
            // so they cannot attempt to save after the main SQLite instance is gone.
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                if window.label() == "main" {
                    for (label, w) in window.app_handle().webview_windows() {
                        if label.starts_with("doc-") {
                            let _ = w.close();
                        }
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![])
        .build(tauri::generate_context!())
        .expect("error while running tauri application")
        .run(|app_handle, event| {
            if let tauri::RunEvent::Opened { urls } = event {
                // Convert file URLs to plain filesystem paths — the
                // frontend expects paths, not "file://..." strings.
                let paths: Vec<String> = urls
                    .iter()
                    .filter_map(|u| u.to_file_path().ok())
                    .map(|p| p.to_string_lossy().into_owned())
                    .collect();
                if !paths.is_empty() {
                    {
                        let state = app_handle.state::<PendingOpens>();
                        let lock = state.paths.lock();
                        if let Ok(mut pending) = lock {
                            pending.extend(paths);
                        }
                    }
                    flush_pending_opens(app_handle);
                }
            }
        });
}
