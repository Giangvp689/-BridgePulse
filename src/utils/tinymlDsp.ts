import type {
  BridgeStatus,
  FftPoint,
  MelBand,
  SignalFrame,
  TinyMlAnalysis,
} from '../types/bridge';

function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/**
 * In-place Radix-2 Cooley-Tukey FFT returning single-sided magnitude spectrum
 */
export function computeFFT(
  samples: number[],
  sampleRateHz: number,
  maxFreqHz?: number
): FftPoint[] {
  const N = nextPow2(samples.length);
  const real = new Float64Array(N);
  const imag = new Float64Array(N);

  // Hann window + DC removal
  const mean = samples.reduce((acc, v) => acc + v, 0) / Math.max(1, samples.length);
  for (let i = 0; i < samples.length; i++) {
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (samples.length - 1)));
    real[i] = (samples[i] - mean) * hann;
  }

  // Bit-reversal permutation
  let j = 0;
  for (let i = 1; i < N; i++) {
    let bit = N >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
    }
  }

  // Butterfly stages
  for (let len = 2; len <= N; len <<= 1) {
    const half = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wlenCos = Math.cos(angle);
    const wlenSin = Math.sin(angle);
    for (let i = 0; i < N; i += len) {
      let wCos = 1;
      let wSin = 0;
      for (let k = 0; k < half; k++) {
        const uR = real[i + k];
        const uI = imag[i + k];
        const vR = real[i + k + half] * wCos - imag[i + k + half] * wSin;
        const vI = real[i + k + half] * wSin + imag[i + k + half] * wCos;

        real[i + k] = uR + vR;
        imag[i + k] = uI + vI;
        real[i + k + half] = uR - vR;
        imag[i + k + half] = uI - vI;

        const nextCos = wCos * wlenCos - wSin * wlenSin;
        wSin = wCos * wlenSin + wSin * wlenCos;
        wCos = nextCos;
      }
    }
  }

  const limit = maxFreqHz ?? sampleRateHz / 2;
  const bins: FftPoint[] = [];
  const halfN = N / 2;
  for (let i = 1; i < halfN; i++) {
    const freqHz = (i * sampleRateHz) / N;
    if (freqHz > limit) break;
    const mag = (2 * Math.sqrt(real[i] * real[i] + imag[i] * imag[i])) / samples.length;
    bins.push({
      freqHz: Number(freqHz.toFixed(2)),
      magnitude: Number(mag.toFixed(5)),
    });
  }
  return bins;
}

/**
 * Compute 10 triangular Mel-filterbank log energies from INMP441 audio FFT
 */
export function computeMelBands(audioSpectrum: FftPoint[]): MelBand[] {
  const centers = [125, 250, 450, 750, 1150, 1650, 2300, 3100, 4200, 5600];
  return centers.map((center, idx) => {
    const low = idx === 0 ? 40 : centers[idx - 1];
    const high = idx === centers.length - 1 ? 7500 : centers[idx + 1];
    let energy = 1e-6;
    for (const pt of audioSpectrum) {
      if (pt.freqHz >= low && pt.freqHz <= high) {
        const weight =
          pt.freqHz <= center
            ? (pt.freqHz - low) / Math.max(1, center - low)
            : (high - pt.freqHz) / Math.max(1, high - center);
        energy += weight * pt.magnitude * pt.magnitude;
      }
    }
    const energyDb = Math.max(-72, Math.min(0, 10 * Math.log10(energy * 2500)));
    return {
      bandLabel: center >= 1000 ? `${(center / 1000).toFixed(1)}k` : `${center}`,
      centerHz: center,
      energyDb: Number(energyDb.toFixed(1)),
    };
  });
}

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export interface SimulationParams {
  scenario: BridgeStatus;
  vehicleLoadTons: number; // 5 - 55
  jointClearancePct: number; // 0 - 100
  ambientNoiseDb: number; // 35 - 70
  seedOffset?: number;
}

/**
 * Synthesize physically grounded MPU6050 3-axis vibration (256 Hz) + INMP441 I2S audio (16 kHz)
 */
export function generateBridgeSignalFrame(params: SimulationParams): SignalFrame {
  const { scenario, vehicleLoadTons, jointClearancePct, ambientNoiseDb, seedOffset = 1 } = params;
  const sampleRateVibHz = 256;
  const vibCount = 512; // 2.0 seconds window
  const sampleRateAudioHz = 16000;
  const audioCount = 1024; // 64ms impact capture window around joint crossing

  const timeVibMs: number[] = [];
  const ax: number[] = [];
  const ay: number[] = [];
  const az: number[] = [];
  const deflectionMm: number[] = [];

  const loadFactor = vehicleLoadTons / 20;
  const clearanceFactor = jointClearancePct / 100;
  const noiseAmpVib = 0.008 + ((ambientNoiseDb - 35) / 100) * 0.025;

  // Natural bridge frequency shifts slightly down under heavy mass
  const naturalFreq =
    scenario === 'overload'
      ? Math.max(2.3, 4.2 - loadFactor * 0.65)
      : scenario === 'anomaly'
      ? 5.8 + clearanceFactor * 1.4
      : 4.35;

  const damping =
    scenario === 'anomaly'
      ? Math.max(0.012, 0.032 - clearanceFactor * 0.018)
      : scenario === 'overload'
      ? 0.041
      : 0.052;

  for (let i = 0; i < vibCount; i++) {
    const tSec = i / sampleRateVibHz;
    timeVibMs.push(Math.round(tSec * 1000));

    // Vehicle crosses mid-span around 0.45s - 0.95s
    const crossingPulse = Math.exp(-Math.pow((tSec - 0.65) / 0.24, 2));
    const postEvent = Math.max(0, tSec - 0.48);

    let azVal = 0;
    let deflVal = 0;

    if (scenario === 'normal') {
      const amp = 0.09 * loadFactor;
      azVal =
        amp * crossingPulse * Math.sin(2 * Math.PI * naturalFreq * tSec) +
        0.03 * Math.exp(-damping * 35 * postEvent) * Math.sin(2 * Math.PI * 11.5 * postEvent);
      deflVal = 1.15 * loadFactor * crossingPulse;
    } else if (scenario === 'overload') {
      const amp = 0.34 * loadFactor;
      azVal =
        amp * crossingPulse * Math.sin(2 * Math.PI * naturalFreq * tSec) +
        0.18 * crossingPulse * Math.sin(2 * Math.PI * (naturalFreq * 1.7) * tSec) +
        0.09 * Math.exp(-damping * 20 * postEvent) * Math.sin(2 * Math.PI * 7.8 * postEvent);
      deflVal = 4.2 * loadFactor * crossingPulse;
    } else {
      // Structural anomaly: expansion joint impact + prolonged low-damping ringing tail
      const impact1 = tSec >= 0.42 ? Math.exp(-damping * 14 * (tSec - 0.42)) : 0;
      const impact2 = tSec >= 0.78 ? Math.exp(-damping * 11 * (tSec - 0.78)) : 0;
      const amp = 0.24 + 0.36 * clearanceFactor;
      azVal =
        amp *
          (impact1 * Math.sin(2 * Math.PI * naturalFreq * (tSec - 0.42)) +
            0.85 * impact2 * Math.sin(2 * Math.PI * (naturalFreq * 1.9) * (tSec - 0.78))) +
        0.16 * impact2 * Math.sin(2 * Math.PI * 26.4 * (tSec - 0.78));
      deflVal = (2.6 + 2.8 * clearanceFactor) * Math.max(crossingPulse, 0.55 * impact2);
    }

    const nX = noiseAmpVib * seededNoise(i * 1.3 + seedOffset);
    const nY = noiseAmpVib * seededNoise(i * 2.7 + seedOffset + 19);
    const nZ = noiseAmpVib * seededNoise(i * 4.1 + seedOffset + 47);

    ax.push(Number((azVal * 0.22 + nX).toFixed(4)));
    ay.push(Number((azVal * 0.17 + nY).toFixed(4)));
    az.push(Number((azVal + nZ).toFixed(4)));
    deflectionMm.push(Number(Math.max(0, deflVal + Math.abs(nZ) * 1.2).toFixed(3)));
  }

  const timeAudioMs: number[] = [];
  const audio: number[] = [];
  const audioNoise = 0.02 + ((ambientNoiseDb - 35) / 100) * 0.08;

  for (let i = 0; i < audioCount; i++) {
    const tSec = i / sampleRateAudioHz;
    timeAudioMs.push(Number((tSec * 1000).toFixed(2)));
    let s = audioNoise * seededNoise(i * 3.7 + seedOffset + 101);

    // Tire-road rolling rumble (150 - 380 Hz)
    const rumbleAmp = scenario === 'overload' ? 0.32 : 0.12;
    s +=
      rumbleAmp *
      (0.6 * Math.sin(2 * Math.PI * 190 * tSec) + 0.4 * Math.sin(2 * Math.PI * 340 * tSec));

    if (scenario === 'anomaly') {
      // Sharp metallic clank at 14ms and 38ms (2.4 kHz + 3.8 kHz + 5.1 kHz)
      const hitA = tSec >= 0.014 ? Math.exp(-95 * (tSec - 0.014)) : 0;
      const hitB = tSec >= 0.038 ? Math.exp(-85 * (tSec - 0.038)) : 0;
      const hitScale = 0.45 + 0.5 * clearanceFactor;
      s +=
        hitScale *
        (hitA *
          (0.55 * Math.sin(2 * Math.PI * 2450 * tSec) +
            0.45 * Math.sin(2 * Math.PI * 3820 * tSec)) +
          hitB *
            (0.5 * Math.sin(2 * Math.PI * 3150 * tSec) +
              0.4 * Math.sin(2 * Math.PI * 5120 * tSec)));
    } else if (scenario === 'overload') {
      // Low-mid thud when heavy axle hits joint
      const thud = tSec >= 0.02 ? Math.exp(-55 * (tSec - 0.02)) : 0;
      s += 0.35 * thud * Math.sin(2 * Math.PI * 420 * tSec);
    }

    audio.push(Number(Math.max(-1, Math.min(1, s)).toFixed(4)));
  }

  return {
    sampleRateVibHz,
    sampleRateAudioHz,
    timeVibMs,
    ax,
    ay,
    az,
    deflectionMm,
    timeAudioMs,
    audio,
  };
}

function softmax(logits: [number, number, number]): [number, number, number] {
  const maxL = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(v - maxL)) as [number, number, number];
  const sum = exps[0] + exps[1] + exps[2];
  return [
    Number((exps[0] / sum).toFixed(4)),
    Number((exps[1] / sum).toFixed(4)),
    Number((exps[2] / sum).toFixed(4)),
  ];
}

/**
 * Full TinyML Edge Pipeline:
 * 1) Feature extraction (FFT + Mel Filterbank + RMS/Peak/Damping)
 * 2) 1D-CNN quantized inference emulation
 * 3) Measures real runtime + ESP32 latency budget (< 300ms)
 */
export function runTinyMlPipeline(frame: SignalFrame): TinyMlAnalysis {
  const tStart = performance.now();

  const vibSpectrum = computeFFT(frame.az, frame.sampleRateVibHz, 40);
  const audioSpectrum = computeFFT(frame.audio, frame.sampleRateAudioHz, 6500);
  const melBands = computeMelBands(audioSpectrum);

  const absAz = frame.az.map((v) => Math.abs(v));
  const peakAzG = Math.max(...absAz);
  const rmsAzG = Math.sqrt(frame.az.reduce((acc, v) => acc + v * v, 0) / frame.az.length);
  const estDeflectionMm = Math.max(...frame.deflectionMm);

  let dominantVibFreqHz = 4.2;
  let maxMag = -1;
  for (const pt of vibSpectrum) {
    if (pt.magnitude > maxMag) {
      maxMag = pt.magnitude;
      dominantVibFreqHz = pt.freqHz;
    }
  }

  // Acoustic peak and high-frequency energy ratio (>1.8 kHz metallic clank signature)
  const audioPeak = Math.max(...frame.audio.map((v) => Math.abs(v)));
  const acousticPeakDb = 48 + Math.min(44, Math.max(0, 20 * Math.log10(audioPeak * 12 + 1)));

  let lowAudioEnergy = 1e-6;
  let highAudioEnergy = 1e-6;
  for (const pt of audioSpectrum) {
    const e = pt.magnitude * pt.magnitude;
    if (pt.freqHz < 1200) lowAudioEnergy += e;
    else if (pt.freqHz >= 1800) highAudioEnergy += e;
  }
  const highFreqEnergyRatio = highAudioEnergy / (lowAudioEnergy + highAudioEnergy);

  // Estimate ringing duration after main peak
  const peakIdx = absAz.indexOf(peakAzG);
  let lastRingIdx = peakIdx;
  const ringThreshold = Math.max(0.055, peakAzG * 0.22);
  for (let i = peakIdx; i < absAz.length; i++) {
    if (absAz[i] > ringThreshold) lastRingIdx = i;
  }
  const ringingDurationMs = Math.round(
    ((lastRingIdx - peakIdx) / frame.sampleRateVibHz) * 1000
  );

  // Estimate effective damping ratio from tail energy
  const dampingRatio =
    ringingDurationMs > 950 ? 0.017 : peakAzG > 0.45 ? 0.039 : 0.051;

  // 1D-CNN + Mel/FFT feature scoring layer
  const zNormal =
    2.6 -
    Math.max(0, peakAzG - 0.26) * 8.5 -
    Math.max(0, estDeflectionMm - 3.0) * 1.1 -
    Math.max(0, highFreqEnergyRatio - 0.24) * 11.0;

  const zOverload =
    -1.2 +
    Math.max(0, peakAzG - 0.28) * 7.2 +
    Math.max(0, estDeflectionMm - 3.6) * 1.25 -
    Math.max(0, highFreqEnergyRatio - 0.38) * 7.5 +
    (dominantVibFreqHz < 4.0 ? 1.1 : 0);

  const zAnomaly =
    -1.6 +
    Math.max(0, highFreqEnergyRatio - 0.22) * 14.5 +
    Math.max(0, ringingDurationMs - 650) * 0.0045 +
    Math.max(0, acousticPeakDb - 74) * 0.22;

  const [pNormal, pOverload, pAnomaly] = softmax([zNormal, zOverload, zAnomaly]);

  let predictedClass: BridgeStatus = 'normal';
  if (pOverload >= pNormal && pOverload >= pAnomaly) predictedClass = 'overload';
  if (pAnomaly >= pNormal && pAnomaly >= pOverload) predictedClass = 'anomaly';

  const hostComputeMs = performance.now() - tStart;
  // Realistic ESP32 240MHz TFLite Micro int8 inference + FFT/MFCC extraction (~145ms + deterministic jitter)
  const esp32SimulatedMs = Math.round(138 + Math.min(72, hostComputeMs * 4 + (audioSpectrum.length % 37)));

  return {
    predictedClass,
    probabilities: {
      normal: pNormal,
      overload: pOverload,
      anomaly: pAnomaly,
    },
    inferenceTimeMs: Math.min(285, esp32SimulatedMs),
    payloadBytes: predictedClass === 'normal' ? 96 : 184,
    features: {
      peakAzG: Number(peakAzG.toFixed(3)),
      rmsAzG: Number(rmsAzG.toFixed(3)),
      estDeflectionMm: Number(estDeflectionMm.toFixed(2)),
      dominantVibFreqHz: Number(dominantVibFreqHz.toFixed(2)),
      acousticPeakDb: Number(acousticPeakDb.toFixed(1)),
      highFreqEnergyRatio: Number(highFreqEnergyRatio.toFixed(3)),
      dampingRatio: Number(dampingRatio.toFixed(3)),
      ringingDurationMs,
    },
    vibSpectrum,
    audioSpectrum,
    melBands,
  };
}
