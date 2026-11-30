//! Пенни переносит указатель, а два клика отпускают его. На время сценки
//! клики забирает короткоживущий хук: окно под курсором может быть любым.

use tauri::WebviewWindow;

#[derive(serde::Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Action {
    Start { x: i32, y: i32, reach: i32, duration: u64 },
    Step { x: i32, y: i32, center: i32, bottom: i32 },
    Stop,
}

#[tauri::command]
pub async fn penny_cursor(window: WebviewWindow, action: Action) -> Result<bool, String> {
    if window.label() != "pet" {
        return Ok(false);
    }
    #[cfg(windows)]
    {
        // У низкоуровневого хука и таймера должна быть очередь сообщений.
        let (send, mut reply) = tauri::async_runtime::channel(1);
        let pet = window.clone();
        window.run_on_main_thread(move || {
            let _ = send.try_send(sys::run(pet, action));
        }).map_err(|err| err.to_string())?;
        reply.recv().await.ok_or_else(|| "Penny's cursor action was interrupted".to_owned())?
    }
    #[cfg(not(windows))]
    {
        let _ = action;
        Ok(false)
    }
}

#[cfg(windows)]
mod sys {
    use super::Action;
    use std::cell::Cell;
    use std::ptr::null_mut;
    use std::sync::atomic::Ordering;
    use std::time::{Duration, Instant};
    use tauri::WebviewWindow;
    use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, WPARAM};
    use windows_sys::Win32::Graphics::Gdi::{MonitorFromPoint, HMONITOR, MONITOR_DEFAULTTONULL};
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VK_CONTROL, VK_LBUTTON, VK_LWIN, VK_MBUTTON, VK_MENU, VK_RBUTTON, VK_RWIN,
        VK_XBUTTON1, VK_XBUTTON2,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, GetCursorPos, KillTimer, SetCursorPos, SetTimer, SetWindowsHookExW,
        UnhookWindowsHookEx, HC_ACTION, HHOOK, WH_MOUSE_LL, WM_LBUTTONDOWN, WM_LBUTTONUP,
        WM_MBUTTONDOWN, WM_MBUTTONUP, WM_RBUTTONDOWN, WM_RBUTTONUP,
    };

    #[derive(Clone, Copy, Default)]
    struct Clicks {
        held: u8,
        count: u8,
    }

    impl Clicks {
        fn consume(&mut self, button: u8, down: bool, running: bool) -> bool {
            if !down {
                let held = self.held & button != 0;
                self.held &= !button;
                return held;
            }
            if self.held & button != 0 {
                return true;
            }
            if !running {
                return false;
            }
            self.held |= button;
            self.count += 1;
            true
        }
    }

    #[derive(Clone, Copy)]
    struct Chase {
        hook: HHOOK,
        timer: usize,
        monitor: HMONITOR,
        deadline: Instant,
        stopped: Option<Instant>,
        clicks: Clicks,
    }

    thread_local! {
        static CHASE: Cell<Option<Chase>> = const { Cell::new(None) };
    }

    fn modified() -> bool {
        [VK_CONTROL, VK_MENU, VK_LWIN, VK_RWIN].into_iter()
            .any(|key| unsafe { GetAsyncKeyState(i32::from(key)) < 0 })
    }

    fn blocked() -> bool {
        !crate::PENNY_ACTIVE.load(Ordering::Relaxed)
            || crate::win::bossed() || crate::game_hidden() || modified()
    }

    impl Chase {
        fn running(self, now: Instant) -> bool {
            self.stopped.is_none() && now < self.deadline && self.clicks.count < 2 && !blocked()
        }

        fn stop(&mut self, now: Instant) {
            self.stopped.get_or_insert(now);
        }
    }

    fn cursor() -> Option<POINT> {
        let mut at = POINT { x: 0, y: 0 };
        (unsafe { GetCursorPos(&mut at) } != 0).then_some(at)
    }

    fn monitor(at: POINT) -> HMONITOR {
        unsafe { MonitorFromPoint(at, MONITOR_DEFAULTTONULL) }
    }

    fn close(slot: &Cell<Option<Chase>>, chase: Chase) {
        slot.set(None);
        unsafe {
            KillTimer(null_mut(), chase.timer);
            UnhookWindowsHookEx(chase.hook);
        }
    }

    unsafe extern "system" fn check(_: HWND, _: u32, timer: usize, _: u32) {
        CHASE.with(|slot| {
            let Some(mut chase) = slot.get().filter(|chase| chase.timer == timer) else { return };
            let now = Instant::now();
            if !chase.running(now) {
                chase.stop(now);
                if chase.clicks.held == 0 || now.saturating_duration_since(chase.stopped.unwrap()) >= Duration::from_secs(1) {
                    close(slot, chase);
                } else {
                    slot.set(Some(chase));
                }
            }
        });
    }

    unsafe extern "system" fn mouse(code: i32, wp: WPARAM, lp: LPARAM) -> LRESULT {
        if code == HC_ACTION as i32 {
            let button = match wp as u32 {
                WM_LBUTTONDOWN => Some((1, true)),
                WM_LBUTTONUP => Some((1, false)),
                WM_RBUTTONDOWN => Some((2, true)),
                WM_RBUTTONUP => Some((2, false)),
                WM_MBUTTONDOWN => Some((4, true)),
                WM_MBUTTONUP => Some((4, false)),
                _ => None,
            };
            if let Some((button, down)) = button {
                let consumed = CHASE.with(|slot| {
                    let Some(mut chase) = slot.get() else { return false };
                    let now = Instant::now();
                    let running = chase.running(now);
                    let consumed = chase.clicks.consume(button, down, running);
                    if !chase.running(now) {
                        chase.stop(now);
                    }
                    slot.set(Some(chase));
                    consumed
                });
                if consumed {
                    return 1;
                }
            }
        }
        unsafe { CallNextHookEx(null_mut(), code, wp, lp) }
    }

    fn start(slot: &Cell<Option<Chase>>, x: i32, y: i32, reach: i32, duration: u64) -> bool {
        if slot.get().is_some() || blocked()
            || [VK_LBUTTON, VK_RBUTTON, VK_MBUTTON, VK_XBUTTON1, VK_XBUTTON2].into_iter()
                .any(|key| unsafe { GetAsyncKeyState(i32::from(key)) < 0 })
        {
            return false;
        }
        let Some(cursor) = cursor() else { return false };
        let screen = monitor(POINT { x, y });
        // Снимок мира мог устареть после клика или движения руки.
        let distance = (f64::from(cursor.x) - f64::from(x)).hypot(f64::from(cursor.y) - f64::from(y));
        if screen.is_null() || monitor(cursor) != screen || distance > f64::from(reach.clamp(0, 320)) {
            return false;
        }
        let hook = unsafe { SetWindowsHookExW(WH_MOUSE_LL, Some(mouse), GetModuleHandleW(null_mut()), 0) };
        if hook.is_null() {
            return false;
        }
        let timer = unsafe { SetTimer(null_mut(), 0, 50, Some(check)) };
        if timer == 0 {
            unsafe { UnhookWindowsHookEx(hook) };
            return false;
        }
        slot.set(Some(Chase {
            hook, timer, monitor: screen, deadline: Instant::now() + Duration::from_millis(duration.clamp(5000, 10000)),
            stopped: None, clicks: Clicks::default(),
        }));
        true
    }

    pub fn run(window: WebviewWindow, action: Action) -> Result<bool, String> {
        CHASE.with(|slot| {
            if let Action::Start { x, y, reach, duration } = action {
                return Ok(start(slot, x, y, reach, duration));
            }
            let Some(mut chase) = slot.get() else { return Ok(false) };
            let now = Instant::now();
            if let Action::Step { x, y, center, bottom } = action {
                if chase.running(now) && monitor(POINT { x, y }) == chase.monitor
                    && cursor().is_some_and(|at| monitor(at) == chase.monitor)
                {
                    crate::world::place_pet(window, center, bottom)?;
                    // После второго клика окно уже может ехать, а указатель должен остаться свободен.
                    if slot.get().is_some_and(|current| current.running(Instant::now()))
                        && unsafe { SetCursorPos(x, y) } != 0
                    {
                        return Ok(true);
                    }
                    chase = slot.get().unwrap_or(chase);
                }
            }
            if slot.get().is_some() {
                chase.stop(now);
                if chase.clicks.held == 0 {
                    close(slot, chase);
                } else {
                    slot.set(Some(chase));
                }
            }
            Ok(false)
        })
    }

    #[cfg(test)]
    mod tests {
        use super::Clicks;

        #[test]
        fn takes_two_clicks_and_their_releases_only() {
            let mut clicks = Clicks::default();
            assert!(clicks.consume(1, true, true));
            assert!(clicks.consume(1, true, true));
            assert!(clicks.consume(1, false, true));
            assert_eq!(clicks.count, 1);
            assert!(clicks.consume(2, true, true));
            assert_eq!(clicks.count, 2);
            assert!(clicks.consume(2, false, false));
            assert!(!clicks.consume(1, true, false));
            assert!(!clicks.consume(1, false, false));
        }
    }
}
