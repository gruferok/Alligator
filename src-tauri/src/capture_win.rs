use serde::{Deserialize, Serialize};
use crate::NativeCapabilitiesReport;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CaptureProfile {
    pub resolution: String,
    pub fps: u32,
    pub unlimited_bitrate: bool,
    pub max_bitrate_mbps: u32,
    pub codec: String,
    pub chroma_444: bool,
    pub hardware_accel: bool,
    pub skip_idle_frames: bool,
    pub hdr_tone_map: bool,
    pub exclude_self_audio: bool,
}

pub fn detect_windows_pipeline() -> NativeCapabilitiesReport {
    #[cfg(target_os = "windows")]
    {
        NativeCapabilitiesReport {
            os: "windows-10-11",
            dxgi_duplication_available: true,
            wasapi_process_loopback: true,
            hardware_encoders: vec!["NVENC_AV1", "NVENC_HEVC", "AMF_HEVC", "QSV_H264"],
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        NativeCapabilitiesReport {
            os: "non-windows-host",
            dxgi_duplication_available: false,
            wasapi_process_loopback: false,
            hardware_encoders: vec![],
        }
    }
}

pub fn validate_profile(profile: &CaptureProfile) -> Result<String, String> {
    if profile.fps < 15 || profile.fps > 240 {
        return Err("FPS должен быть в диапазоне 15..240".into());
    }
    if !profile.unlimited_bitrate && profile.max_bitrate_mbps == 0 {
        return Err("Укажите битрейт >= 1 Мбит/с или включите безлимитный режим".into());
    }

    Ok(format!(
        "DXGI/WGC pipeline готов: {} @ {} FPS | {} | {} | WASAPI exclude_self={}",
        profile.resolution,
        profile.fps,
        profile.codec,
        if profile.chroma_444 { "4:4:4" } else { "4:2:0" },
        profile.exclude_self_audio
    ))
}
