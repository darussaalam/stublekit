use serde::Serialize;
use std::fs;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::os::windows::process::CommandExt;
use std::path::PathBuf;
use std::process::Command;
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};

const RELAY_PORT: u16 = 47890;
const OVERLAY_HTML: &str = include_str!("../assets/overlay.html");
const MIC_BRIDGE_HTML: &str = include_str!("../assets/mic-bridge.html");

const ES_CONTINUOUS: u32 = 0x8000_0000;
const ES_SYSTEM_REQUIRED: u32 = 0x0000_0001;
const ES_DISPLAY_REQUIRED: u32 = 0x0000_0002;
const VK_F8: i32 = 0x77;
const VK_F9: i32 = 0x78;
const VK_F10: i32 = 0x79;
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[repr(C)]
#[allow(non_snake_case)]
struct ProcessMemoryCounters {
    cb: u32,
    PageFaultCount: u32,
    PeakWorkingSetSize: usize,
    WorkingSetSize: usize,
    QuotaPeakPagedPoolUsage: usize,
    QuotaPagedPoolUsage: usize,
    QuotaPeakNonPagedPoolUsage: usize,
    QuotaNonPagedPoolUsage: usize,
    PagefileUsage: usize,
    PeakPagefileUsage: usize,
}

#[cfg(target_os = "windows")]
#[link(name = "kernel32")]
extern "system" {
    fn SetThreadExecutionState(es_flags: u32) -> u32;
    fn GetCurrentProcess() -> *mut core::ffi::c_void;
    fn K32GetProcessMemoryInfo(
        process: *mut core::ffi::c_void,
        counters: *mut ProcessMemoryCounters,
        cb: u32,
    ) -> i32;
    fn Beep(freq: u32, duration: u32) -> i32;
}

#[cfg(target_os = "windows")]
#[link(name = "user32")]
extern "system" {
    fn GetAsyncKeyState(v_key: i32) -> i16;
}

struct RelayState {
    latest_payload: Mutex<String>,
    sse_clients: Mutex<Vec<TcpStream>>,
}

struct AppRuntime {
    anti_sleep: Mutex<bool>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessStats {
    pid: u32,
    working_set_mb: f64,
    relay_port: u16,
    anti_sleep_native: bool,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct RemoteMicPayload {
    text: String,
    is_final: bool,
    updated_at: u64,
}

fn epoch_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[tauri::command]
fn set_anti_sleep(enabled: bool, state: State<'_, AppRuntime>) -> bool {
    #[cfg(target_os = "windows")]
    unsafe {
        let flags = if enabled {
            ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED
        } else {
            ES_CONTINUOUS
        };
        SetThreadExecutionState(flags);
    }
    if let Ok(mut guard) = state.anti_sleep.lock() {
        *guard = enabled;
    }
    enabled
}

#[tauri::command]
fn get_process_stats(state: State<'_, AppRuntime>) -> ProcessStats {
    let mut working_set_mb = 0.0;
    #[cfg(target_os = "windows")]
    unsafe {
        let mut counters: ProcessMemoryCounters = std::mem::zeroed();
        counters.cb = std::mem::size_of::<ProcessMemoryCounters>() as u32;
        if K32GetProcessMemoryInfo(GetCurrentProcess(), &mut counters, counters.cb) != 0 {
            working_set_mb =
                ((counters.WorkingSetSize as f64 / (1024.0 * 1024.0)) * 10.0).round() / 10.0;
        }
    }
    let anti_sleep_native = state.anti_sleep.lock().map(|g| *g).unwrap_or(false);
    ProcessStats {
        pid: std::process::id(),
        working_set_mb,
        relay_port: RELAY_PORT,
        anti_sleep_native,
    }
}

#[tauri::command]
fn open_overlay_window(app: AppHandle, chroma_green: bool) -> Result<bool, String> {
    let url_str = if chroma_green {
        format!("http://127.0.0.1:{}/overlay?bg=green", RELAY_PORT)
    } else {
        format!("http://127.0.0.1:{}/overlay", RELAY_PORT)
    };
    let title = if chroma_green {
        "Kinetic Subtitle - TikTok Hijau (Chroma)"
    } else {
        "Kinetic Subtitle - Overlay OBS / Streamlabs"
    };

    if let Some(existing) = app.get_webview_window("overlay-live") {
        let js = format!("window.location.replace({:?});", url_str);
        let _ = existing.set_title(title);
        let _ = existing.eval(&js);
        let _ = existing.unminimize();
        let _ = existing.set_focus();
        return Ok(true);
    }

    let parsed = url_str
        .parse::<tauri::Url>()
        .map_err(|e| format!("URL tidak valid: {}", e))?;

    WebviewWindowBuilder::new(&app, "overlay-live", WebviewUrl::External(parsed))
        .title(title)
        .inner_size(1120.0, 420.0)
        .min_inner_size(480.0, 220.0)
        .resizable(true)
        .build()
        .map_err(|e| format!("Gagal membuka jendela overlay: {}", e))?;

    Ok(true)
}

#[tauri::command]
fn open_external_url(url: String) -> Result<bool, String> {
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("Hanya URL http/https yang diizinkan.".to_string());
    }
    if url.chars().any(|c| matches!(c, '\r' | '\n' | '"' | '&' | '|' | '<' | '>')) {
        return Err("URL mengandung karakter tidak valid.".to_string());
    }
    Command::new("rundll32")
        .args(["url.dll,FileProtocolHandler", &url])
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| format!("Gagal membuka browser: {}", e))?;
    Ok(true)
}

fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    let mut table = [255u8; 256];
    for (i, &b) in b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".iter().enumerate() {
        table[b as usize] = i as u8;
    }
    let clean: Vec<u8> = input
        .bytes()
        .filter(|b| !matches!(b, b' ' | b'\n' | b'\r' | b'\t'))
        .collect();
    if clean.len() % 4 != 0 {
        return Err("Panjang data base64 tidak valid.".to_string());
    }
    let mut out = Vec::with_capacity((clean.len() / 4) * 3);
    for chunk in clean.chunks(4) {
        let a = table[chunk[0] as usize];
        let b = table[chunk[1] as usize];
        if a == 255 || b == 255 {
            return Err("Karakter base64 tidak valid.".to_string());
        }
        out.push((a << 2) | (b >> 4));
        if chunk[2] != b'=' {
            let c = table[chunk[2] as usize];
            if c == 255 {
                return Err("Karakter base64 tidak valid.".to_string());
            }
            out.push((b << 4) | (c >> 2));
            if chunk[3] != b'=' {
                let d = table[chunk[3] as usize];
                if d == 255 {
                    return Err("Karakter base64 tidak valid.".to_string());
                }
                out.push((c << 6) | d);
            }
        }
    }
    Ok(out)
}

#[tauri::command]
fn save_recording_file(filename: String, bytes_base64: String) -> Result<String, String> {
    let bytes = decode_base64(&bytes_base64)?;
    let safe_name: String = filename
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
        .collect();
    let final_name = if safe_name.trim_matches('.').is_empty() {
        format!("kinetic-recording-{}.dat", epoch_ms())
    } else {
        safe_name
    };

    let base_dir = std::env::var_os("USERPROFILE")
        .map(|p| PathBuf::from(p).join("Documents").join("KineticSubtitleStudio"))
        .unwrap_or_else(|| PathBuf::from("KineticSubtitleRecordings"));

    fs::create_dir_all(&base_dir).map_err(|e| format!("Gagal membuat folder rekaman: {}", e))?;
    let target = base_dir.join(final_name);
    fs::write(&target, bytes).map_err(|e| format!("Gagal menyimpan file rekaman: {}", e))?;
    Ok(base_dir.to_string_lossy().to_string())
}

fn broadcast_sse(relay: &RelayState, frame: &str) {
    if let Ok(mut clients) = relay.sse_clients.lock() {
        clients.retain_mut(|client| client.write_all(frame.as_bytes()).is_ok());
    }
}

fn write_http_response(
    stream: &mut TcpStream,
    status: &str,
    content_type: &str,
    body: &str,
) {
    let header = format!(
        "HTTP/1.1 {}\r\nContent-Type: {}\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n",
        status,
        content_type,
        body.len()
    );
    let _ = stream.write_all(header.as_bytes());
    let _ = stream.write_all(body.as_bytes());
    let _ = stream.flush();
}

fn handle_http_client(mut stream: TcpStream, relay: Arc<RelayState>, app: AppHandle) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(500)));

    let mut buffer = Vec::with_capacity(4096);
    let mut chunk = [0u8; 2048];
    let header_end;

    loop {
        match stream.read(&mut chunk) {
            Ok(0) => return,
            Ok(n) => {
                buffer.extend_from_slice(&chunk[..n]);
                if let Some(pos) = buffer.windows(4).position(|w| w == b"\r\n\r\n") {
                    header_end = pos + 4;
                    break;
                }
                if buffer.len() > 65536 {
                    write_http_response(&mut stream, "431 Request Header Fields Too Large", "text/plain", "Header terlalu besar");
                    return;
                }
            }
            Err(_) => return,
        }
    }

    let head_str = String::from_utf8_lossy(&buffer[..header_end]).into_owned();
    let mut lines = head_str.lines();
    let request_line = lines.next().unwrap_or("");
    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap_or("GET").to_string();
    let raw_target = parts.next().unwrap_or("/");
    let path = raw_target.split('?').next().unwrap_or("/").to_string();

    if method.eq_ignore_ascii_case("OPTIONS") {
        let resp = "HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nConnection: close\r\n\r\n";
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    if path == "/api/events" && method.eq_ignore_ascii_case("GET") {
        let initial = relay
            .latest_payload
            .lock()
            .map(|g| g.clone())
            .unwrap_or_else(|_| r#"{"type":"state","data":null,"updatedAt":0}"#.to_string());
        let sse_head = "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-cache, no-transform\r\nConnection: keep-alive\r\nAccess-Control-Allow-Origin: *\r\n\r\n";
        let initial_frame = format!("data: {}\n\n", initial);
        if stream.write_all(sse_head.as_bytes()).is_err()
            || stream.write_all(initial_frame.as_bytes()).is_err()
            || stream.flush().is_err()
        {
            return;
        }
        if let Ok(mut clients) = relay.sse_clients.lock() {
            clients.push(stream);
        }
        return;
    }

    let mut content_len: usize = 0;
    for line in lines {
        if let Some((k, v)) = line.split_once(':') {
            if k.trim().eq_ignore_ascii_case("content-length") {
                content_len = v.trim().parse::<usize>().unwrap_or(0).min(2 * 1024 * 1024);
            }
        }
    }

    while buffer.len() < header_end + content_len {
        match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => buffer.extend_from_slice(&chunk[..n]),
            Err(_) => break,
        }
    }

    let body_bytes = &buffer[header_end..buffer.len().min(header_end + content_len)];
    let body_str = String::from_utf8_lossy(body_bytes);

    match (method.as_str(), path.as_str()) {
        ("GET", "/api/sync") => {
            let current = relay
                .latest_payload
                .lock()
                .map(|g| g.clone())
                .unwrap_or_else(|_| r#"{"type":"state","data":null,"updatedAt":0}"#.to_string());
            write_http_response(&mut stream, "200 OK", "application/json", &current);
        }
        ("POST", "/api/sync") => {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&body_str) {
                let wrapped = serde_json::json!({
                    "type": "state",
                    "data": val,
                    "updatedAt": epoch_ms(),
                })
                .to_string();
                if let Ok(mut guard) = relay.latest_payload.lock() {
                    *guard = wrapped.clone();
                }
                broadcast_sse(&relay, &format!("data: {}\n\n", wrapped));
                write_http_response(&mut stream, "200 OK", "application/json", r#"{"ok":true}"#);
            } else {
                write_http_response(&mut stream, "400 Bad Request", "text/plain", "Invalid JSON");
            }
        }
        ("POST", "/api/mic-push") => {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&body_str) {
                let text = val.get("text").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let is_final = val.get("isFinal").and_then(|v| v.as_bool()).unwrap_or(false);
                let ts = epoch_ms();
                let _ = app.emit(
                    "kinetic-remote-mic",
                    RemoteMicPayload {
                        text: text.clone(),
                        is_final,
                        updated_at: ts,
                    },
                );
                let sse_msg = serde_json::json!({
                    "remoteMic": {
                        "text": text,
                        "isFinal": is_final,
                        "updatedAt": ts
                    }
                })
                .to_string();
                broadcast_sse(&relay, &format!("data: {}\n\n", sse_msg));
                write_http_response(&mut stream, "200 OK", "application/json", r#"{"ok":true}"#);
            } else {
                write_http_response(&mut stream, "400 Bad Request", "text/plain", "Invalid JSON");
            }
        }
        ("GET", "/overlay") => {
            write_http_response(&mut stream, "200 OK", "text/html; charset=utf-8", OVERLAY_HTML);
        }
        ("GET", "/mic-bridge") => {
            write_http_response(&mut stream, "200 OK", "text/html; charset=utf-8", MIC_BRIDGE_HTML);
        }
        _ => {
            write_http_response(&mut stream, "200 OK", "text/plain; charset=utf-8", "Kinetic Subtitle Studio Relay Active");
        }
    }
}

fn spawn_relay_server(app: AppHandle) {
    let relay = Arc::new(RelayState {
        latest_payload: Mutex::new(r#"{"type":"state","data":null,"updatedAt":0}"#.to_string()),
        sse_clients: Mutex::new(Vec::new()),
    });

    let relay_keepalive = Arc::clone(&relay);
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(15));
        broadcast_sse(&relay_keepalive, ": ping\n\n");
    });

    std::thread::spawn(move || {
        let addr = format!("127.0.0.1:{}", RELAY_PORT);
        let listener = match TcpListener::bind(&addr) {
            Ok(l) => l,
            Err(_) => return,
        };
        for conn in listener.incoming().flatten() {
            let relay_conn = Arc::clone(&relay);
            let app_conn = app.clone();
            std::thread::spawn(move || handle_http_client(conn, relay_conn, app_conn));
        }
    });
}

fn spawn_hotkey_listener(app: AppHandle) {
    #[cfg(target_os = "windows")]
    std::thread::spawn(move || {
        let mut prev_f8 = false;
        let mut prev_f9 = false;
        let mut prev_f10 = false;
        loop {
            std::thread::sleep(Duration::from_millis(50));
            unsafe {
                let f8 = (GetAsyncKeyState(VK_F8) as u16) & 0x8000 != 0;
                let f9 = (GetAsyncKeyState(VK_F9) as u16) & 0x8000 != 0;
                let f10 = (GetAsyncKeyState(VK_F10) as u16) & 0x8000 != 0;

                if f8 && !prev_f8 {
                    let _ = app.emit("hotkey-toggle-mic", ());
                    Beep(880, 45);
                }
                if f9 && !prev_f9 {
                    let _ = app.emit("hotkey-clear", ());
                    Beep(660, 45);
                }
                if f10 && !prev_f10 {
                    let _ = app.emit("hotkey-toggle-rec", ());
                    Beep(988, 55);
                }

                prev_f8 = f8;
                prev_f9 = f9;
                prev_f10 = f10;
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppRuntime {
            anti_sleep: Mutex::new(false),
        })
        .setup(|app| {
            let handle = app.handle().clone();
            spawn_relay_server(handle.clone());
            spawn_hotkey_listener(handle);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            set_anti_sleep,
            get_process_stats,
            open_overlay_window,
            open_external_url,
            save_recording_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running Kinetic Subtitle Studio");
}
