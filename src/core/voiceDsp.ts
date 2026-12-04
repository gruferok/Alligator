export type NoiseSuppressionMode = 'rnnoise' | 'krisp_max' | 'standard' | 'studio';

export interface VoiceDspConfig {
  mode: NoiseSuppressionMode;
  echoCancellation: boolean;
  autoGainControl: boolean;
  highPassFilterHz: number;
  gateThresholdDb: number;
  voiceBoostDb: number;
}

export interface VoiceDspTelemetry {
  inputLevelPct: number;
  outputLevelPct: number;
  noiseFloorDb: number;
  reductionDb: number;
  gateOpen: boolean;
  speaking: boolean;
}

export const DEFAULT_VOICE_DSP: VoiceDspConfig = {
  mode: 'rnnoise',
  echoCancellation: true,
  autoGainControl: true,
  highPassFilterHz: 85,
  gateThresholdDb: -48,
  voiceBoostDb: 3,
};

/**
 * Computes pure DSP gate gain & reduction metrics for a given RMS level and noise floor.
 * Used both by the real-time Web Audio processor and deterministic unit tests.
 */
export function evaluateSpectralVoiceGate(
  rmsLinear: number,
  noiseFloorLinear: number,
  mode: NoiseSuppressionMode,
  gateThresholdDb: number
): { gain: number; reductionDb: number; snrDb: number; gateOpen: boolean } {
  if (mode === 'studio' || mode === 'standard') {
    const db = linearToDb(rmsLinear);
    return {
      gain: 1,
      reductionDb: 0,
      snrDb: Math.max(0, db - linearToDb(Math.max(1e-5, noiseFloorLinear))),
      gateOpen: rmsLinear > 0.002,
    };
  }

  const eps = 1e-6;
  const sigDb = linearToDb(Math.max(eps, rmsLinear));
  const floorDb = linearToDb(Math.max(eps, noiseFloorLinear));
  const snrDb = Math.max(0, sigDb - floorDb);

  const effectiveGateDb =
    mode === 'krisp_max' ? gateThresholdDb + 5 : gateThresholdDb;

  // Speech clearly above noise floor & gate threshold
  if (sigDb >= effectiveGateDb && snrDb >= (mode === 'krisp_max' ? 7 : 4.5)) {
    return { gain: 1, reductionDb: 0, snrDb, gateOpen: true };
  }

  // Soft knee attenuation for background keyboard/fan hum
  const deficitDb = Math.max(0, effectiveGateDb - sigDb);
  const maxAttenDb = mode === 'krisp_max' ? 34 : 24;
  const reductionDb = Math.min(maxAttenDb, 8 + deficitDb * 0.9);
  const gain = Math.pow(10, -reductionDb / 20);

  return {
    gain: Math.max(0.02, Math.min(1, gain)),
    reductionDb: Number(reductionDb.toFixed(1)),
    snrDb: Number(snrDb.toFixed(1)),
    gateOpen: false,
  };
}

export function linearToDb(val: number): number {
  return 20 * Math.log10(Math.max(1e-6, val));
}

export interface VoiceDspHandle {
  processedStream: MediaStream;
  updateConfig: (next: VoiceDspConfig) => void;
  destroy: () => void;
}

/**
 * Builds a real-time Web Audio API DSP chain (High-Pass -> Presence EQ ->
 * Dynamics Compressor -> Adaptive RNNoise/Krisp Spectral Gate -> Output Stream)
 * for live microphone transmission over WebRTC.
 */
export function createVoiceDspPipeline(
  rawStream: MediaStream,
  initialConfig: VoiceDspConfig,
  onTelemetry: (stats: VoiceDspTelemetry) => void
): VoiceDspHandle {
  let config = { ...initialConfig };

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx) {
    return {
      processedStream: rawStream,
      updateConfig: (next) => {
        config = { ...next };
      },
      destroy: () => {},
    };
  }

  const ctx = new AudioCtx();
  const source = ctx.createMediaStreamSource(rawStream);

  const highPass = ctx.createBiquadFilter();
  highPass.type = 'highpass';
  highPass.frequency.value =
    config.mode === 'studio'
      ? 20
      : config.mode === 'krisp_max'
        ? Math.max(105, config.highPassFilterHz)
        : config.highPassFilterHz;

  // Gentle presence contour around 2.8 kHz for crisp vocal intelligibility
  const presenceEq = ctx.createBiquadFilter();
  presenceEq.type = 'peaking';
  presenceEq.frequency.value = 2800;
  presenceEq.Q.value = 1.1;
  presenceEq.gain.value = config.mode === 'studio' ? 0 : config.voiceBoostDb;

  // Broadcast voice leveling compressor
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = config.mode === 'krisp_max' ? -24 : -20;
  compressor.knee.value = 18;
  compressor.ratio.value = config.mode === 'studio' ? 1 : 4.2;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.16;

  const preAnalyser = ctx.createAnalyser();
  preAnalyser.fftSize = 512;

  const gateGain = ctx.createGain();
  gateGain.gain.value = 1;

  const postAnalyser = ctx.createAnalyser();
  postAnalyser.fftSize = 512;

  const dest = ctx.createMediaStreamDestination();

  source.connect(highPass);
  highPass.connect(presenceEq);
  presenceEq.connect(compressor);
  compressor.connect(preAnalyser);
  preAnalyser.connect(gateGain);
  gateGain.connect(postAnalyser);
  postAnalyser.connect(dest);

  const preData = new Float32Array(preAnalyser.fftSize);
  const postData = new Float32Array(postAnalyser.fftSize);

  let noiseFloorLinear = 0.004;

  const applyFilterParams = (cfg: VoiceDspConfig) => {
    const now = ctx.currentTime;
    highPass.frequency.setTargetAtTime(
      cfg.mode === 'studio'
        ? 20
        : cfg.mode === 'krisp_max'
          ? Math.max(105, cfg.highPassFilterHz)
          : cfg.highPassFilterHz,
      now,
      0.03
    );
    presenceEq.gain.setTargetAtTime(
      cfg.mode === 'studio' ? 0 : cfg.voiceBoostDb,
      now,
      0.03
    );
    compressor.ratio.setTargetAtTime(cfg.mode === 'studio' ? 1 : 4.2, now, 0.03);
  };

  const timer = setInterval(() => {
    preAnalyser.getFloatTimeDomainData(preData);
    postAnalyser.getFloatTimeDomainData(postData);

    let sumPre = 0;
    let sumPost = 0;
    for (let i = 0; i < preData.length; i++) {
      sumPre += preData[i] * preData[i];
      sumPost += postData[i] * postData[i];
    }
    const rmsPre = Math.sqrt(sumPre / preData.length);
    const rmsPost = Math.sqrt(sumPost / postData.length);

    // Slow adaptive noise floor tracker when signal is quiet
    if (rmsPre < noiseFloorLinear * 1.8) {
      noiseFloorLinear = noiseFloorLinear * 0.92 + rmsPre * 0.08;
    } else {
      noiseFloorLinear = noiseFloorLinear * 0.996 + rmsPre * 0.004;
    }

    const res = evaluateSpectralVoiceGate(
      rmsPre,
      noiseFloorLinear,
      config.mode,
      config.gateThresholdDb
    );

    const tau = res.gateOpen ? 0.015 : 0.09;
    gateGain.gain.setTargetAtTime(res.gain, ctx.currentTime, tau);

    const inputLevelPct = Math.min(100, Math.round(rmsPre * 420));
    const outputLevelPct = Math.min(100, Math.round(rmsPost * 420));

    onTelemetry({
      inputLevelPct,
      outputLevelPct,
      noiseFloorDb: Math.round(linearToDb(noiseFloorLinear)),
      reductionDb: res.reductionDb,
      gateOpen: res.gateOpen,
      speaking: res.gateOpen && outputLevelPct >= 6,
    });
  }, 45);

  return {
    processedStream: dest.stream,
    updateConfig: (next) => {
      config = { ...next };
      applyFilterParams(config);
    },
    destroy: () => {
      clearInterval(timer);
      try {
        source.disconnect();
        highPass.disconnect();
        presenceEq.disconnect();
        compressor.disconnect();
        preAnalyser.disconnect();
        gateGain.disconnect();
        postAnalyser.disconnect();
        dest.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      ctx.close().catch(() => {});
    },
  };
}
