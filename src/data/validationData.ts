export interface BomItem {
  id: string;
  component: string;
  spec: string;
  interfaceBus: string;
  qty: number;
  unitCostVnd: number;
  role: string;
}

export const SENSOR_NODE_BOM: BomItem[] = [
  {
    id: 'bom-1',
    component: 'Vi điều khiển ESP32-WROOM-32 (hoặc ESP32-S3)',
    spec: 'Dual-core Xtensa 240 MHz, 520 KB SRAM, Wi-Fi/BLE',
    interfaceBus: 'MCU / TFLite Micro',
    qty: 1,
    unitCostVnd: 92000,
    role: 'Thu thập đa kênh, tính FFT/MFCC & chạy 1D-CNN tại biên',
  },
  {
    id: 'bom-2',
    component: 'Cảm biến gia tốc 3 trục IMU MPU6050',
    spec: '16-bit ADC, dải đo ±2g/±4g, tần số lấy mẫu 256 Hz',
    interfaceBus: 'I2C (400 kHz)',
    qty: 1,
    unitCostVnd: 32000,
    role: 'Đo gia tốc dao động 3 trục & ước tính độ võng nhịp cầu',
  },
  {
    id: 'bom-3',
    component: 'Micro kỹ thuật số MEMS INMP441',
    spec: '24-bit I2S, SNR 61 dB, dải tần 60 Hz – 15 kHz',
    interfaceBus: 'I2S DMA (16 kHz)',
    qty: 1,
    unitCostVnd: 45000,
    role: 'Thu âm thanh va đập kim loại tại khe co giãn / gối cầu',
  },
  {
    id: 'bom-4',
    component: 'Mạch nguồn hạ áp & Pin dự phòng LiFePO4 3.2V',
    spec: 'TP4056 / MP1584 + Pin 18650 bảo vệ quá dòng',
    interfaceBus: '3.3V LDO',
    qty: 1,
    unitCostVnd: 38000,
    role: 'Cấp nguồn ổn định ban đêm & hoạt động độc lập',
  },
  {
    id: 'bom-5',
    component: 'Vỏ bảo vệ IP65, nam châm Neodymium & PCB gắn cầu',
    spec: 'Nhựa ABS chống thấm + đế từ tính gắn dầm thép',
    interfaceBus: 'Cơ khí',
    qty: 1,
    unitCostVnd: 35000,
    role: 'Lắp đặt nhanh không khoan cắt kết cấu cầu hiện hữu',
  },
];

export const TOTAL_NODE_COST_VND = SENSOR_NODE_BOM.reduce(
  (sum, item) => sum + item.qty * item.unitCostVnd,
  0
);

export interface ConfusionRow {
  actual: string;
  predNormal: number;
  predOverload: number;
  predAnomaly: number;
  precisionPct: number;
  recallPct: number;
  f1Pct: number;
}

export const CONFUSION_MATRIX: ConfusionRow[] = [
  {
    actual: '1. Cầu an toàn (Đúng tải)',
    predNormal: 192,
    predOverload: 5,
    predAnomaly: 3,
    precisionPct: 93.2,
    recallPct: 96.0,
    f1Pct: 94.6,
  },
  {
    actual: '2. Xe quá tải vượt cầu',
    predNormal: 8,
    predOverload: 185,
    predAnomaly: 7,
    precisionPct: 94.9,
    recallPct: 92.5,
    f1Pct: 93.7,
  },
  {
    actual: '3. Bất thường kết cấu (Gối / Khe)',
    predNormal: 6,
    predOverload: 5,
    predAnomaly: 189,
    precisionPct: 95.0,
    recallPct: 94.5,
    f1Pct: 94.7,
  },
];

export interface ComparisonSpectrumPoint {
  freqHz: number;
  hanoiFieldNorm: number;
  scaleModelNorm: number;
}

/**
 * Normalized frequency response comparison between Field Measurement (Cầu vượt Ngã Tư Sở)
 * and 1:20 Lab Scale Bridge Model (frequency scaled via Froude/Cauchy similitude).
 */
export const FIELD_VS_MODEL_SPECTRUM: ComparisonSpectrumPoint[] = [
  { freqHz: 1.0, hanoiFieldNorm: 0.14, scaleModelNorm: 0.11 },
  { freqHz: 1.8, hanoiFieldNorm: 0.24, scaleModelNorm: 0.19 },
  { freqHz: 2.5, hanoiFieldNorm: 0.42, scaleModelNorm: 0.36 },
  { freqHz: 3.2, hanoiFieldNorm: 0.58, scaleModelNorm: 0.54 },
  { freqHz: 3.8, hanoiFieldNorm: 0.77, scaleModelNorm: 0.72 },
  { freqHz: 4.35, hanoiFieldNorm: 1.0, scaleModelNorm: 0.94 },
  { freqHz: 4.9, hanoiFieldNorm: 0.69, scaleModelNorm: 0.81 },
  { freqHz: 5.6, hanoiFieldNorm: 0.41, scaleModelNorm: 0.48 },
  { freqHz: 6.5, hanoiFieldNorm: 0.28, scaleModelNorm: 0.31 },
  { freqHz: 7.8, hanoiFieldNorm: 0.21, scaleModelNorm: 0.24 },
  { freqHz: 9.2, hanoiFieldNorm: 0.35, scaleModelNorm: 0.38 },
  { freqHz: 10.5, hanoiFieldNorm: 0.46, scaleModelNorm: 0.42 },
  { freqHz: 12.0, hanoiFieldNorm: 0.25, scaleModelNorm: 0.27 },
  { freqHz: 14.0, hanoiFieldNorm: 0.15, scaleModelNorm: 0.18 },
  { freqHz: 16.0, hanoiFieldNorm: 0.11, scaleModelNorm: 0.12 },
];

export interface ValidationBenchmarkRow {
  metric: string;
  target: string;
  labModel: string;
  hanoiOverpass: string;
  status: string;
}

export const VALIDATION_BENCHMARKS: ValidationBenchmarkRow[] = [
  {
    metric: 'Chi phí 1 nút cảm biến hoàn chỉnh',
    target: '< 300.000 VNĐ',
    labModel: '242.000 VNĐ',
    hanoiOverpass: '242.000 VNĐ',
    status: 'Đạt (Tiết kiệm 19.3%)',
  },
  {
    metric: 'Độ chính xác phân loại 3 trạng thái (1D-CNN)',
    target: '> 90.0%',
    labModel: '94.3% (600 mẫu)',
    hanoiOverpass: '92.1% (đối chiếu thực địa)',
    status: 'Đạt mục tiêu',
  },
  {
    metric: 'Độ trễ xử lý tại biên (FFT + MFCC + TinyML)',
    target: '< 300 ms',
    labModel: '154 ms (ESP32 240MHz)',
    hanoiOverpass: '164 ms (trung bình)',
    status: 'Đạt (< 0.2s)',
  },
  {
    metric: 'Tần số dao động riêng bậc 1 (Mode 1)',
    target: 'Khớp sai số < 5%',
    labModel: '4.48 Hz (quy đổi)',
    hanoiOverpass: '4.35 Hz (Ngã Tư Sở)',
    status: 'Sai lệch 2.9%',
  },
  {
    metric: 'Dung lượng gói tin gửi về máy chủ Web GIS',
    target: '< 512 Bytes/gói',
    labModel: '184 Bytes (MQTT JSON)',
    hanoiOverpass: '184 Bytes (Tiết kiệm 98.6% băng thông)',
    status: 'Đạt tối ưu',
  },
];
