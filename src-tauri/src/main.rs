pub mod capture_win;
pub mod p2p_net;

use clap::Parser;
use serde::{Deserialize, Serialize};
use tauri::ipc::Channel;

#[derive(Parser, Debug)]
#[command(name = "alligator", about = "Alligator Serverless P2P Client & Seed Node")]
struct CliArgs {
    /// Запустить узел в фоновом режиме без GUI для 24/7 репликации истории (Seed-пир)
    #[arg(long, default_value_t = false)]
    seed: bool,

    /// Порт P2P-транспорта (0 = случайный)
    #[arg(long, default_value_t = 0)]
    port: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NativeCapabilitiesReport {
    pub os: &'static str,
    pub dxgi_duplication_available: bool,
    pub wasapi_process_loopback: bool,
    pub hardware_encoders: Vec<&'static str>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NativeStreamFrameStats {
    pub encoded_fps: u32,
    pub skipped_idle_frames: u64,
    pub bitrate_kbps: u32,
    pub encoder_name: String,
    pub hdr_tonemap_active: bool,
}

#[tauri::command]
fn probe_windows_capabilities() -> NativeCapabilitiesReport {
    capture_win::detect_windows_pipeline()
}

#[tauri::command]
async fn start_native_capture_probe(
    profile: capture_win::CaptureProfile,
    on_stats: Channel<NativeStreamFrameStats>,
) -> Result<String, String> {
    let summary = capture_win::validate_profile(&profile)?;
    let _ = on_stats.send(NativeStreamFrameStats {
        encoded_fps: profile.fps,
        skipped_idle_frames: if profile.skip_idle_frames { 12 } else { 0 },
        bitrate_kbps: if profile.unlimited_bitrate { 85_000 } else { profile.max_bitrate_mbps * 1_000 },
        encoder_name: format!("{} ({})", profile.codec, if profile.hardware_accel { "GPU HW" } else { "CPU" }),
        hdr_tonemap_active: profile.hdr_tone_map,
    });
    Ok(summary)
}

#[tauri::command]
async fn inspect_nat_cascade(ddns_hint: Option<String>) -> Result<p2p_net::NatDiagnostic, String> {
    Ok(p2p_net::build_initial_diagnostic(ddns_hint))
}

fn main() {
    let args = CliArgs::parse();

    if args.seed {
        let rt = tokio::runtime::Runtime::new().expect("tokio runtime");
        rt.block_on(async move {
            println!("[Alligator --seed] Запуск дежурного P2P-пира на порту {}...", args.port);
            p2p_net::run_headless_seed(args.port).await;
        });
        return;
    }

    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            probe_windows_capabilities,
            start_native_capture_probe,
            inspect_nat_cascade
        ])
        .run(tauri::generate_context!())
        .expect("error while running Alligator Tauri application");
}
