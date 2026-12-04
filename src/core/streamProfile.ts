export type VideoCodecChoice = 'AV1' | 'HEVC' | 'H264' | 'VP9';
export type ChromaMode = '4:2:0' | '4:4:4';
export type AudioCaptureMode = 'process_exclude_self' | 'system_loopback' | 'muted';

export interface StreamProfileConfig {
  resolutionPreset: 'native' | '2160p' | '1440p' | '1080p' | '720p';
  fps: 30 | 60 | 120 | 144;
  unlimitedBitrate: boolean;
  maxBitrateMbps: number;
  codec: VideoCodecChoice;
  chromaMode: ChromaMode;
  hardwareAccel: boolean;
  skipIdleFrames: boolean;
  hdrToneMap: boolean;
  simulcastSvc: boolean;
  audioMode: AudioCaptureMode;
}

export const DEFAULT_STREAM_PROFILES: Record<string, StreamProfileConfig> = {
  crisp_code_text: {
    resolutionPreset: 'native',
    fps: 60,
    unlimitedBitrate: true,
    maxBitrateMbps: 45,
    codec: 'AV1',
    chromaMode: '4:4:4',
    hardwareAccel: true,
    skipIdleFrames: true,
    hdrToneMap: true,
    simulcastSvc: true,
    audioMode: 'process_exclude_self',
  },
  competitive_gaming_120: {
    resolutionPreset: '1440p',
    fps: 120,
    unlimitedBitrate: false,
    maxBitrateMbps: 35,
    codec: 'HEVC',
    chromaMode: '4:2:0',
    hardwareAccel: true,
    skipIdleFrames: false,
    hdrToneMap: true,
    simulcastSvc: true,
    audioMode: 'process_exclude_self',
  },
  lan_raw_4k: {
    resolutionPreset: '2160p',
    fps: 144,
    unlimitedBitrate: true,
    maxBitrateMbps: 100,
    codec: 'AV1',
    chromaMode: '4:4:4',
    hardwareAccel: true,
    skipIdleFrames: true,
    hdrToneMap: true,
    simulcastSvc: false,
    audioMode: 'process_exclude_self',
  },
};

export function resolveDimensions(preset: StreamProfileConfig['resolutionPreset']): {
  width?: number;
  height?: number;
} {
  switch (preset) {
    case '2160p':
      return { width: 3840, height: 2160 };
    case '1440p':
      return { width: 2560, height: 1440 };
    case '1080p':
      return { width: 1920, height: 1080 };
    case '720p':
      return { width: 1280, height: 720 };
    case 'native':
    default:
      return {};
  }
}

export function buildDisplayMediaOptions(
  profile: StreamProfileConfig
): DisplayMediaStreamOptions {
  const dims = resolveDimensions(profile.resolutionPreset);
  const videoConstraints: MediaTrackConstraints & Record<string, unknown> = {
    frameRate: { ideal: profile.fps, max: profile.fps },
    ...(dims.width ? { width: { ideal: dims.width } } : {}),
    ...(dims.height ? { height: { ideal: dims.height } } : {}),
  };

  return {
    video: videoConstraints,
    audio:
      profile.audioMode === 'muted'
        ? false
        : {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
  };
}

/**
 * Applies unrestricted bitrate, FPS, and contentHint ('detail' for 4:4:4 text,
 * 'motion' for high-FPS video) to a live WebRTC RTCRtpSender.
 */
export async function applySenderOptimizations(
  sender: RTCRtpSender,
  profile: StreamProfileConfig
): Promise<void> {
  if (sender.track && 'contentHint' in sender.track) {
    sender.track.contentHint = profile.chromaMode === '4:4:4' ? 'detail' : 'motion';
  }

  const params = sender.getParameters();
  if (!params.encodings || params.encodings.length === 0) {
    params.encodings = [{}];
  }

  params.degradationPreference =
    profile.chromaMode === '4:4:4' ? 'maintain-resolution' : 'maintain-framerate';

  const maxBitrateBps = profile.unlimitedBitrate
    ? 120_000_000
    : Math.max(1, profile.maxBitrateMbps) * 1_000_000;

  params.encodings = params.encodings.map((enc, idx) => ({
    ...enc,
    maxBitrate: idx === 0 ? maxBitrateBps : Math.round(maxBitrateBps / (idx + 1)),
    maxFramerate: profile.fps,
    priority: 'high',
    networkPriority: 'high',
  }));

  try {
    await sender.setParameters(params);
  } catch {
    // Some browsers disallow modifying certain encoding fields mid-flight
  }
}

/**
 * Estimates hardware encoder/decoder utilization for Windows 10/11 planning telemetry.
 */
export function estimatePipelineLoad(profile: StreamProfileConfig): {
  senderCpuPct: number;
  senderGpuPct: number;
  receiverGpuPct: number;
  targetBandwidthMbps: number;
} {
  const resFactor =
    profile.resolutionPreset === '2160p' || profile.resolutionPreset === 'native'
      ? 1.8
      : profile.resolutionPreset === '1440p'
        ? 1.3
        : profile.resolutionPreset === '1080p'
          ? 1.0
          : 0.6;
  const fpsFactor = profile.fps / 60;
  const idleSaving = profile.skipIdleFrames && profile.chromaMode === '4:4:4' ? 0.55 : 1.0;

  const senderCpuPct = profile.hardwareAccel
    ? Math.round(2.5 * resFactor * idleSaving * 10) / 10
    : Math.round(24 * resFactor * fpsFactor * idleSaving);

  const senderGpuPct = profile.hardwareAccel
    ? Math.round(6.5 * resFactor * fpsFactor * idleSaving * 10) / 10
    : 1;

  const receiverGpuPct = Math.round(4.2 * resFactor * fpsFactor * idleSaving * 10) / 10;
  const targetBandwidthMbps = profile.unlimitedBitrate
    ? Math.round(profile.maxBitrateMbps * idleSaving)
    : profile.maxBitrateMbps;

  return {
    senderCpuPct,
    senderGpuPct,
    receiverGpuPct,
    targetBandwidthMbps,
  };
}
