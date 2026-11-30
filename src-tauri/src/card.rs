//! Экспорт открытки. Путь выбирает только системный Save dialog, фронтенд его не задаёт.
use std::sync::atomic::{AtomicBool, Ordering};
use tauri_plugin_dialog::DialogExt;

static SAVING: AtomicBool = AtomicBool::new(false);
struct Saving;
impl Drop for Saving {
    fn drop(&mut self) { SAVING.store(false, Ordering::Release); }
}

fn crc32(bytes: &[u8]) -> u32 {
    let mut crc = !0u32;
    for &b in bytes {
        crc ^= b as u32;
        for _ in 0..8 { crc = (crc >> 1) ^ (0xedb88320 & 0u32.wrapping_sub(crc & 1)); }
    }
    !crc
}

/// Ограничение памяти, геометрии и целостности контейнера PNG перед записью на диск.
fn validate_png(bytes: &[u8]) -> Result<(), String> {
    if bytes.len() < 57 || bytes.len() > 8 * 1024 * 1024 || !bytes.starts_with(b"\x89PNG\r\n\x1a\n") { return Err("Invalid PNG".into()); }
    let mut at = 8usize;
    let mut header = false;
    let mut image = false;
    while at + 12 <= bytes.len() {
        let len = u32::from_be_bytes(bytes[at..at + 4].try_into().unwrap()) as usize;
        let end = at.checked_add(12).and_then(|n| n.checked_add(len)).ok_or("Invalid PNG chunk")?;
        if end > bytes.len() { return Err("Invalid PNG chunk".into()); }
        let kind = &bytes[at + 4..at + 8];
        let crc = u32::from_be_bytes(bytes[end - 4..end].try_into().unwrap());
        if crc32(&bytes[at + 4..end - 4]) != crc { return Err("Invalid PNG checksum".into()); }
        if !header {
            if kind != b"IHDR" || len != 13 { return Err("Invalid PNG header".into()); }
            let width = u32::from_be_bytes(bytes[at + 8..at + 12].try_into().unwrap());
            let height = u32::from_be_bytes(bytes[at + 12..at + 16].try_into().unwrap());
            if width == 0 || width > 1600 || height == 0 || height > 6000 { return Err("PNG dimensions out of bounds".into()); }
            header = true;
        } else if kind == b"IHDR" { return Err("Duplicate PNG header".into()); }
        if kind == b"IDAT" && len > 0 { image = true; }
        if kind == b"IEND" {
            return if len == 0 && image && end == bytes.len() { Ok(()) } else { Err("Invalid PNG ending".into()) };
        }
        at = end;
    }
    Err("Incomplete PNG".into())
}

fn filename(name: &str) -> String {
    if name.len() <= 100 && name.starts_with("DeskPartner-") && name.ends_with(".png")
        && name.bytes().all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(&c)) {
        name.to_string()
    } else { "DeskPartner-card.png".into() }
}

#[tauri::command]
pub async fn save_card_png(window: tauri::WebviewWindow, bytes: Vec<u8>, name: String) -> Result<Option<String>, String> {
    if window.label() != "stats" { return Err("Only Stats can export cards".into()); }
    validate_png(&bytes)?;
    if SAVING.compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire).is_err() { return Err("A save dialog is already open".into()); }
    let guard = Saving;
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = guard;
        let chosen = window.dialog().file().set_parent(&window).set_file_name(filename(&name)).add_filter("PNG image", &["png"]).blocking_save_file();
        let Some(chosen) = chosen else { return Ok(None); };
        let path = chosen.into_path().map_err(|e| e.to_string())?;
        // Не меняем выбранный путь после подтверждения перезаписи в системном диалоге.
        if !path.extension().is_some_and(|e| e.eq_ignore_ascii_case("png")) { return Err("Please choose a .png file".into()); }
        std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
        Ok(Some(path.to_string_lossy().into_owned()))
    }).await.map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    fn chunk(kind: &[u8; 4], data: &[u8]) -> Vec<u8> {
        let mut out = (data.len() as u32).to_be_bytes().to_vec();
        out.extend(kind); out.extend(data);
        out.extend(crc32(&out[4..]).to_be_bytes()); out
    }
    fn png(w: u32, h: u32) -> Vec<u8> {
        let mut out = b"\x89PNG\r\n\x1a\n".to_vec();
        let mut header = w.to_be_bytes().to_vec(); header.extend(h.to_be_bytes()); header.extend([8, 6, 0, 0, 0]);
        out.extend(chunk(b"IHDR", &header)); out.extend(chunk(b"IDAT", &[1])); out.extend(chunk(b"IEND", &[])); out
    }
    #[test] fn bounded_container() {
        assert!(validate_png(&png(900, 1500)).is_ok());
        assert!(validate_png(&png(1601, 1500)).is_err());
        assert!(validate_png(&png(900, 6001)).is_err());
        assert!(validate_png(&png(0, 1)).is_err());
        let mut bad = png(900, 1500); bad[30] ^= 1; assert!(validate_png(&bad).is_err());
        assert!(validate_png(b"not a PNG").is_err());
        let mut trailing = png(900, 1500); trailing.push(0); assert!(validate_png(&trailing).is_err());
        let short = png(900, 1500); assert!(validate_png(&short[..short.len() - 1]).is_err());
    }
    #[test] fn name_cannot_be_a_path() {
        assert_eq!(filename("DeskPartner-week-2026-11-02.png"), "DeskPartner-week-2026-11-02.png");
        assert_eq!(filename("../bad.png"), "DeskPartner-card.png");
        assert_eq!(filename("DeskPartner-C:\\bad.png"), "DeskPartner-card.png");
    }
}
