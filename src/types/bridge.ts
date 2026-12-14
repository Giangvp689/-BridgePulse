export type BridgeStatus = 'normal' | 'overload' | 'anomaly';

export interface BridgeNode {
  id: string;
  code: string;
  name: string;
  district: string;
  structureType: string;
  lat: number;
  lng: number;
  spanLengthM: number;
  designLoadTons: number;
  sensorMount: string;
  status: BridgeStatus;
  lastInferenceMs: number;
  confidence: number;
  peakAccelG: number;
  rmsAccelG: number;
  deflectionMm: number;
  dominantFreqHz: number;
  acousticImpactDb: number;
  dampingRatio: number;
  nodeCostVnd: number;
  lastUpdated: string;
  routeEdgeIds: string[];
  notes: string;
}

export interface AlertEvent {
  id: string;
  timestamp: string;
  bridgeId: string;
  bridgeName: string;
  nodeCode: string;
  status: Exclude<BridgeStatus, 'normal'>;
  summary: string;
  peakAccelG: number;
  deflectionMm: number;
  acousticImpactDb: number;
  inferenceLatencyMs: number;
  payloadBytes: number;
  detourSummary: string;
  acknowledged: boolean;
}

export interface RoadJunction {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface RoadSegment {
  id: string;
  name: string;
  from: string;
  to: string;
  distanceKm: number;
  maxWeightTons: number;
  bridgeId?: string;
  coordinates: [number, number][];
}

export interface DetourRouteResult {
  originName: string;
  destinationName: string;
  truckWeightTons: number;
  recommendedPath: [number, number][];
  recommendedSegments: RoadSegment[];
  recommendedDistanceKm: number;
  estimatedMinutes: number;
  blockedBridgeNames: string[];
  originalPath: [number, number][];
  originalDistanceKm: number;
  detourDeltaKm: number;
  status: 'direct-safe' | 'detour-active' | 'no-route';
}

export interface SignalFrame {
  sampleRateVibHz: number;
  sampleRateAudioHz: number;
  timeVibMs: number[];
  ax: number[];
  ay: number[];
  az: number[];
  deflectionMm: number[];
  timeAudioMs: number[];
  audio: number[];
}

export interface FftPoint {
  freqHz: number;
  magnitude: number;
}

export interface MelBand {
  bandLabel: string;
  centerHz: number;
  energyDb: number;
}

export interface TinyMlAnalysis {
  predictedClass: BridgeStatus;
  probabilities: {
    normal: number;
    overload: number;
    anomaly: number;
  };
  inferenceTimeMs: number;
  payloadBytes: number;
  features: {
    peakAzG: number;
    rmsAzG: number;
    estDeflectionMm: number;
    dominantVibFreqHz: number;
    acousticPeakDb: number;
    highFreqEnergyRatio: number;
    dampingRatio: number;
    ringingDurationMs: number;
  };
  vibSpectrum: FftPoint[];
  audioSpectrum: FftPoint[];
  melBands: MelBand[];
}
