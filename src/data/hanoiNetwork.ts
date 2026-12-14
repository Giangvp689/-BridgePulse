import type {
  AlertEvent,
  BridgeNode,
  DetourRouteResult,
  RoadJunction,
  RoadSegment,
} from '../types/bridge.ts';

export const INITIAL_BRIDGES: BridgeNode[] = [
  {
    id: 'nga-tu-so',
    code: 'BP-HN-01',
    name: 'Cầu vượt Ngã Tư Sở',
    district: 'Đống Đa – Thanh Xuân',
    structureType: 'Cầu vượt dầm hộp thép liên hợp',
    lat: 21.0033,
    lng: 105.8205,
    spanLengthM: 42.5,
    designLoadTons: 30,
    sensorMount: 'Nhịp giữa N2 & Khe co giãn mố M1',
    status: 'normal',
    lastInferenceMs: 148,
    confidence: 0.96,
    peakAccelG: 0.14,
    rmsAccelG: 0.048,
    deflectionMm: 1.45,
    dominantFreqHz: 4.35,
    acousticImpactDb: 58.2,
    dampingRatio: 0.048,
    nodeCostVnd: 242000,
    lastUpdated: 'Vừa cập nhật',
    routeEdgeIds: ['seg-ngatuso-bridge'],
    notes: 'Điểm đo đối chiếu thực nghiệm chuẩn của đề tài tại Hà Nội.',
  },
  {
    id: 'thai-ha-chua-boc',
    code: 'BP-HN-02',
    name: 'Cầu vượt Thái Hà – Chùa Bộc',
    district: 'Đống Đa',
    structureType: 'Cầu vượt thép lắp ghép chữ C',
    lat: 21.0094,
    lng: 105.8249,
    spanLengthM: 36.0,
    designLoadTons: 25,
    sensorMount: 'Gối cầu trụ P3 & Nhịp chính',
    status: 'normal',
    lastInferenceMs: 156,
    confidence: 0.94,
    peakAccelG: 0.12,
    rmsAccelG: 0.041,
    deflectionMm: 1.22,
    dominantFreqHz: 4.82,
    acousticImpactDb: 55.6,
    dampingRatio: 0.051,
    nodeCostVnd: 242000,
    lastUpdated: '18 giây trước',
    routeEdgeIds: ['seg-thaiha-bridge'],
    notes: 'Mật độ xe buýt và xe tải nhẹ cao vào giờ cao điểm.',
  },
  {
    id: 'nguyen-chi-thanh',
    code: 'BP-HN-03',
    name: 'Cầu vượt Nguyễn Chí Thanh',
    district: 'Ba Đình – Đống Đa',
    structureType: 'Cầu vượt dầm thép bản mặt trực hướng',
    lat: 21.0289,
    lng: 105.8117,
    spanLengthM: 38.0,
    designLoadTons: 28,
    sensorMount: 'Khe co giãn răng lược phía Kim Mã',
    status: 'normal',
    lastInferenceMs: 142,
    confidence: 0.95,
    peakAccelG: 0.11,
    rmsAccelG: 0.039,
    deflectionMm: 1.18,
    dominantFreqHz: 4.65,
    acousticImpactDb: 54.8,
    dampingRatio: 0.052,
    nodeCostVnd: 242000,
    lastUpdated: '32 giây trước',
    routeEdgeIds: ['seg-nct-bridge'],
    notes: 'Cầu lắp ghép đô thị chịu rung động liên tục.',
  },
  {
    id: 'mai-dich',
    code: 'BP-HN-04',
    name: 'Cầu vượt Mai Dịch',
    district: 'Cầu Giấy – Nam Từ Liêm',
    structureType: 'Cầu vượt bê tông cốt thép dự ứng lực',
    lat: 21.0365,
    lng: 105.7801,
    spanLengthM: 48.0,
    designLoadTons: 40,
    sensorMount: 'Nhịp thông xe trục Phạm Văn Đồng – Phạm Hùng',
    status: 'overload',
    lastInferenceMs: 168,
    confidence: 0.93,
    peakAccelG: 0.64,
    rmsAccelG: 0.245,
    deflectionMm: 8.15,
    dominantFreqHz: 2.95,
    acousticImpactDb: 71.4,
    dampingRatio: 0.041,
    nodeCostVnd: 242000,
    lastUpdated: '12 giây trước',
    routeEdgeIds: ['seg-maidich-bridge'],
    notes: 'Phát hiện xe tải nặng vượt ngưỡng tải trọng lưu thông hướng Vành đai 3.',
  },
  {
    id: 'lang-ha',
    code: 'BP-HN-05',
    name: 'Cầu vượt Láng Hạ – Huỳnh Thúc Kháng',
    district: 'Đống Đa',
    structureType: 'Cầu vượt dầm thép lắp ghép',
    lat: 21.0155,
    lng: 105.8141,
    spanLengthM: 34.5,
    designLoadTons: 25,
    sensorMount: 'Gối cao su cốt thép trụ P2',
    status: 'normal',
    lastInferenceMs: 151,
    confidence: 0.97,
    peakAccelG: 0.13,
    rmsAccelG: 0.043,
    deflectionMm: 1.29,
    dominantFreqHz: 4.91,
    acousticImpactDb: 56.3,
    dampingRatio: 0.049,
    nodeCostVnd: 242000,
    lastUpdated: '41 giây trước',
    routeEdgeIds: ['seg-langha-bridge'],
    notes: 'Trạng thái ổn định, dao động tắt dần nhanh.',
  },
  {
    id: 'chuong-duong',
    code: 'BP-HN-06',
    name: 'Cầu Chương Dương',
    district: 'Hoàn Kiếm – Long Biên',
    structureType: 'Cầu giàn thép qua sông Hồng',
    lat: 21.0384,
    lng: 105.8626,
    spanLengthM: 88.0,
    designLoadTons: 18,
    sensorMount: 'Khe co giãn nhịp số 4 & Gối thép',
    status: 'anomaly',
    lastInferenceMs: 179,
    confidence: 0.95,
    peakAccelG: 0.49,
    rmsAccelG: 0.168,
    deflectionMm: 4.92,
    dominantFreqHz: 6.45,
    acousticImpactDb: 86.7,
    dampingRatio: 0.017,
    nodeCostVnd: 242000,
    lastUpdated: '6 giây trước',
    routeEdgeIds: ['seg-chuongduong-bridge'],
    notes: 'Cảnh báo tiếng va đập kim loại tần số cao (3.4 kHz) và rung dư chấn kéo dài tại khe co giãn.',
  },
  {
    id: 'long-bien',
    code: 'BP-HN-07',
    name: 'Cầu Long Biên',
    district: 'Hoàn Kiếm – Long Biên',
    structureType: 'Cầu giàn thép lịch sử',
    lat: 21.0432,
    lng: 105.8594,
    spanLengthM: 75.0,
    designLoadTons: 8,
    sensorMount: 'Nút giàn mạ thượng nhịp 9',
    status: 'normal',
    lastInferenceMs: 162,
    confidence: 0.92,
    peakAccelG: 0.16,
    rmsAccelG: 0.052,
    deflectionMm: 1.75,
    dominantFreqHz: 3.78,
    acousticImpactDb: 61.5,
    dampingRatio: 0.044,
    nodeCostVnd: 242000,
    lastUpdated: '55 giây trước',
    routeEdgeIds: [],
    notes: 'Cầu hạn chế tải trọng nặng, chỉ cho xe máy và đường sắt.',
  },
  {
    id: 'vinh-tuy',
    code: 'BP-HN-08',
    name: 'Cầu Vĩnh Tuy',
    district: 'Hai Bà Trưng – Long Biên',
    structureType: 'Cầu bê tông dự ứng lực đúc hẫng',
    lat: 21.0028,
    lng: 105.8758,
    spanLengthM: 135.0,
    designLoadTons: 55,
    sensorMount: 'Nhịp chính vượt luồng thông thuyền',
    status: 'normal',
    lastInferenceMs: 139,
    confidence: 0.98,
    peakAccelG: 0.09,
    rmsAccelG: 0.032,
    deflectionMm: 1.05,
    dominantFreqHz: 3.12,
    acousticImpactDb: 53.1,
    dampingRatio: 0.056,
    nodeCostVnd: 242000,
    lastUpdated: '24 giây trước',
    routeEdgeIds: ['seg-vinhtuy-bridge'],
    notes: 'Tuyến phân luồng thay thế chính khi cầu Chương Dương gặp sự cố.',
  },
  {
    id: 'thanh-tri',
    code: 'BP-HN-09',
    name: 'Cầu Thanh Trì',
    district: 'Hoàng Mai – Gia Lâm',
    structureType: 'Cầu dầm hộp liên tục Vành đai 3',
    lat: 20.9927,
    lng: 105.9012,
    spanLengthM: 130.0,
    designLoadTons: 60,
    sensorMount: 'Khe co giãn trụ T12 & Dầm biên',
    status: 'normal',
    lastInferenceMs: 145,
    confidence: 0.97,
    peakAccelG: 0.11,
    rmsAccelG: 0.037,
    deflectionMm: 1.34,
    dominantFreqHz: 2.84,
    acousticImpactDb: 57.9,
    dampingRatio: 0.053,
    nodeCostVnd: 242000,
    lastUpdated: '19 giây trước',
    routeEdgeIds: ['seg-thanhtri-bridge'],
    notes: 'Trục tải trọng lớn kết nối QL1A – QL5 – cao tốc Hà Nội Hải Phòng.',
  },
  {
    id: 'nhat-tan',
    code: 'BP-HN-10',
    name: 'Cầu Nhật Tân',
    district: 'Tây Hồ – Đông Anh',
    structureType: 'Cầu dây văng 5 trụ tháp',
    lat: 21.0933,
    lng: 105.8211,
    spanLengthM: 300.0,
    designLoadTons: 60,
    sensorMount: 'Cáp văng T3 & Bản mặt cầu giữa nhịp',
    status: 'normal',
    lastInferenceMs: 152,
    confidence: 0.98,
    peakAccelG: 0.08,
    rmsAccelG: 0.029,
    deflectionMm: 0.95,
    dominantFreqHz: 1.92,
    acousticImpactDb: 51.8,
    dampingRatio: 0.059,
    nodeCostVnd: 242000,
    lastUpdated: '29 giây trước',
    routeEdgeIds: ['seg-nhattan-bridge'],
    notes: 'Tuyến tránh phía Bắc cho xe tải từ hướng Nội Bài / KCN Bắc Thăng Long.',
  },
];

export const INITIAL_ALERTS: AlertEvent[] = [
  {
    id: 'alt-001',
    timestamp: '02:14:38',
    bridgeId: 'chuong-duong',
    bridgeName: 'Cầu Chương Dương',
    nodeCode: 'BP-HN-06',
    status: 'anomaly',
    summary: 'Phát hiện xung va đập kim loại tần số cao (3.4 kHz, 86.7 dB) kèm rung dư chấn kéo dài tại khe co giãn nhịp 4.',
    peakAccelG: 0.49,
    deflectionMm: 4.92,
    acousticImpactDb: 86.7,
    inferenceLatencyMs: 179,
    payloadBytes: 184,
    detourSummary: 'Phân luồng xe tải qua Cầu Vĩnh Tuy hoặc Cầu Thanh Trì (+4.6 km)',
    acknowledged: false,
  },
  {
    id: 'alt-002',
    timestamp: '01:52:11',
    bridgeId: 'mai-dich',
    bridgeName: 'Cầu vượt Mai Dịch',
    nodeCode: 'BP-HN-04',
    status: 'overload',
    summary: 'Xe tải trọng lớn lưu thông ban đêm gây biên độ gia tốc đứng 0.64g và độ võng ước tính 8.15 mm vượt ngưỡng.',
    peakAccelG: 0.64,
    deflectionMm: 8.15,
    acousticImpactDb: 71.4,
    inferenceLatencyMs: 168,
    payloadBytes: 176,
    detourSummary: 'Chuyển hướng qua Đường dưới gầm cầu / Phạm Hùng – Vành đai 3 dưới thấp (+1.8 km)',
    acknowledged: false,
  },
];

export const HANOI_JUNCTIONS: RoadJunction[] = [
  { id: 'j-hadong', name: 'Hà Đông (Quang Trung – Nguyễn Trãi)', lat: 20.9756, lng: 105.7812 },
  { id: 'j-khuatduytien', name: 'Nút giao Khuất Duy Tiến – Nguyễn Trãi', lat: 20.9922, lng: 105.8024 },
  { id: 'j-ngatuso-w', name: 'Đầu cầu Ngã Tư Sở (Tây)', lat: 21.0018, lng: 105.8178 },
  { id: 'j-ngatuso-e', name: 'Đầu cầu Ngã Tư Sở (Đông – Trường Chinh)', lat: 21.0044, lng: 105.8233 },
  { id: 'j-ngatuvong', name: 'Nút giao Ngã Tư Vọng', lat: 20.9996, lng: 105.8421 },
  { id: 'j-phapvan', name: 'Bến xe Nước Ngầm / Pháp Vân (QL1A)', lat: 20.9614, lng: 105.8419 },
  { id: 'j-linhdam', name: 'Vành đai 3 – Linh Đàm', lat: 20.9682, lng: 105.8271 },
  { id: 'j-minhkhai', name: 'Minh Khai – Chân cầu Vĩnh Tuy (Tây)', lat: 20.9985, lng: 105.8683 },
  { id: 'j-vinhtuy-e', name: 'Đầu cầu Vĩnh Tuy (Long Biên)', lat: 21.0088, lng: 105.8861 },
  { id: 'j-thanhtri-w', name: 'Đầu cầu Thanh Trì (Hoàng Mai)', lat: 20.9814, lng: 105.8902 },
  { id: 'j-thanhtri-e', name: 'Đầu cầu Thanh Trì (Gia Lâm – QL5)', lat: 21.0056, lng: 105.9145 },
  { id: 'j-longbien-ql5', name: 'Nút giao Cổ Linh – QL5 (Long Biên)', lat: 21.0285, lng: 105.8942 },
  { id: 'j-chuongduong-w', name: 'Trần Quang Khải – Đầu cầu Chương Dương', lat: 21.0342, lng: 105.8568 },
  { id: 'j-chuongduong-e', name: 'Nguyễn Văn Cừ – Đầu cầu Chương Dương', lat: 21.0428, lng: 105.8708 },
  { id: 'j-nguyenvancu', name: 'Ngã tư Nguyễn Văn Cừ – Cầu Chui', lat: 21.0504, lng: 105.8856 },
  { id: 'j-thaiha-s', name: 'Tây Sơn – Chùa Bộc (Nam cầu vượt)', lat: 21.0074, lng: 105.8245 },
  { id: 'j-thaiha-n', name: 'Thái Hà – Chùa Bộc (Bắc cầu vượt)', lat: 21.0114, lng: 105.8253 },
  { id: 'j-langha-s', name: 'Láng Hạ – Đường Láng', lat: 21.0135, lng: 105.8124 },
  { id: 'j-langha-n', name: 'Láng Hạ – Giảng Võ', lat: 21.0188, lng: 105.8185 },
  { id: 'j-nct-s', name: 'Nguyễn Chí Thanh – Liễu Giai', lat: 21.0268, lng: 105.8112 },
  { id: 'j-nct-n', name: 'Kim Mã – Đào Tấn', lat: 21.0315, lng: 105.8124 },
  { id: 'j-caugiay', name: 'Nút giao Cầu Giấy – Bưởi', lat: 21.0308, lng: 105.8022 },
  { id: 'j-maidich-s', name: 'Phạm Hùng – Xuân Thủy (Nam Mai Dịch)', lat: 21.0322, lng: 105.7804 },
  { id: 'j-maidich-n', name: 'Phạm Văn Đồng (Bắc cầu Mai Dịch)', lat: 21.0412, lng: 105.7798 },
  { id: 'j-hoangquocviet', name: 'Phạm Văn Đồng – Hoàng Quốc Việt', lat: 21.0468, lng: 105.7818 },
  { id: 'j-nhattan-s', name: 'Võ Chí Công – Đầu cầu Nhật Tân', lat: 21.0764, lng: 105.8135 },
  { id: 'j-nhattan-n', name: 'Võ Nguyên Giáp – Đông Anh', lat: 21.1112, lng: 105.8288 },
  { id: 'j-donganh', name: 'QL3 – Đông Anh / Bắc Thăng Long', lat: 21.1245, lng: 105.8542 },
];

export const HANOI_ROAD_SEGMENTS: RoadSegment[] = [
  {
    id: 'seg-hadong-kdt',
    name: 'Nguyễn Trãi (Hà Đông – Khuất Duy Tiến)',
    from: 'j-hadong',
    to: 'j-khuatduytien',
    distanceKm: 3.1,
    maxWeightTons: 55,
    coordinates: [
      [20.9756, 105.7812],
      [20.9845, 105.7921],
      [20.9922, 105.8024],
    ],
  },
  {
    id: 'seg-kdt-ngatuso',
    name: 'Nguyễn Trãi (Khuất Duy Tiến – Ngã Tư Sở)',
    from: 'j-khuatduytien',
    to: 'j-ngatuso-w',
    distanceKm: 1.9,
    maxWeightTons: 50,
    coordinates: [
      [20.9922, 105.8024],
      [20.9974, 105.8105],
      [21.0018, 105.8178],
    ],
  },
  {
    id: 'seg-ngatuso-bridge',
    name: 'Cầu vượt Ngã Tư Sở (Nhịp chính)',
    from: 'j-ngatuso-w',
    to: 'j-ngatuso-e',
    distanceKm: 0.7,
    maxWeightTons: 30,
    bridgeId: 'nga-tu-so',
    coordinates: [
      [21.0018, 105.8178],
      [21.0033, 105.8205],
      [21.0044, 105.8233],
    ],
  },
  {
    id: 'seg-ngatuso-vong',
    name: 'Trường Chinh – Vành đai 2 (Ngã Tư Sở – Ngã Tư Vọng)',
    from: 'j-ngatuso-e',
    to: 'j-ngatuvong',
    distanceKm: 2.1,
    maxWeightTons: 55,
    coordinates: [
      [21.0044, 105.8233],
      [21.0015, 105.8328],
      [20.9996, 105.8421],
    ],
  },
  {
    id: 'seg-vong-minhkhai',
    name: 'Đại La – Minh Khai (Vành đai 2)',
    from: 'j-ngatuvong',
    to: 'j-minhkhai',
    distanceKm: 2.9,
    maxWeightTons: 55,
    coordinates: [
      [20.9996, 105.8421],
      [20.9972, 105.8548],
      [20.9985, 105.8683],
    ],
  },
  {
    id: 'seg-kdt-linhdam',
    name: 'Vành đai 3 (Khuất Duy Tiến – Linh Đàm)',
    from: 'j-khuatduytien',
    to: 'j-linhdam',
    distanceKm: 3.8,
    maxWeightTons: 60,
    coordinates: [
      [20.9922, 105.8024],
      [20.9794, 105.8142],
      [20.9682, 105.8271],
    ],
  },
  {
    id: 'seg-linhdam-phapvan',
    name: 'Vành đai 3 (Linh Đàm – Pháp Vân)',
    from: 'j-linhdam',
    to: 'j-phapvan',
    distanceKm: 1.8,
    maxWeightTons: 60,
    coordinates: [
      [20.9682, 105.8271],
      [20.9636, 105.8351],
      [20.9614, 105.8419],
    ],
  },
  {
    id: 'seg-phapvan-vong',
    name: 'Giải Phóng (Nước Ngầm – Ngã Tư Vọng)',
    from: 'j-phapvan',
    to: 'j-ngatuvong',
    distanceKm: 4.3,
    maxWeightTons: 50,
    coordinates: [
      [20.9614, 105.8419],
      [20.9805, 105.8420],
      [20.9996, 105.8421],
    ],
  },
  {
    id: 'seg-phapvan-thanhtri',
    name: 'Vành đai 3 (Pháp Vân – Đầu cầu Thanh Trì)',
    from: 'j-phapvan',
    to: 'j-thanhtri-w',
    distanceKm: 5.6,
    maxWeightTons: 60,
    coordinates: [
      [20.9614, 105.8419],
      [20.9688, 105.8691],
      [20.9814, 105.8902],
    ],
  },
  {
    id: 'seg-thanhtri-bridge',
    name: 'Cầu Thanh Trì (Sông Hồng)',
    from: 'j-thanhtri-w',
    to: 'j-thanhtri-e',
    distanceKm: 3.1,
    maxWeightTons: 60,
    bridgeId: 'thanh-tri',
    coordinates: [
      [20.9814, 105.8902],
      [20.9927, 105.9012],
      [21.0056, 105.9145],
    ],
  },
  {
    id: 'seg-thanhtri-ql5',
    name: 'QL5 / Cổ Linh (Thanh Trì – Long Biên)',
    from: 'j-thanhtri-e',
    to: 'j-longbien-ql5',
    distanceKm: 3.4,
    maxWeightTons: 60,
    coordinates: [
      [21.0056, 105.9145],
      [21.0182, 105.9041],
      [21.0285, 105.8942],
    ],
  },
  {
    id: 'seg-vinhtuy-bridge',
    name: 'Cầu Vĩnh Tuy (Sông Hồng)',
    from: 'j-minhkhai',
    to: 'j-vinhtuy-e',
    distanceKm: 2.3,
    maxWeightTons: 55,
    bridgeId: 'vinh-tuy',
    coordinates: [
      [20.9985, 105.8683],
      [21.0028, 105.8758],
      [21.0088, 105.8861],
    ],
  },
  {
    id: 'seg-vinhtuy-ql5',
    name: 'Đàm Quang Trung – Cổ Linh (Vĩnh Tuy – QL5)',
    from: 'j-vinhtuy-e',
    to: 'j-longbien-ql5',
    distanceKm: 2.4,
    maxWeightTons: 55,
    coordinates: [
      [21.0088, 105.8861],
      [21.0189, 105.8912],
      [21.0285, 105.8942],
    ],
  },
  {
    id: 'seg-minhkhai-cd',
    name: 'Nguyễn Khoái – Trần Quang Khải',
    from: 'j-minhkhai',
    to: 'j-chuongduong-w',
    distanceKm: 4.2,
    maxWeightTons: 35,
    coordinates: [
      [20.9985, 105.8683],
      [21.0172, 105.8645],
      [21.0342, 105.8568],
    ],
  },
  {
    id: 'seg-chuongduong-bridge',
    name: 'Cầu Chương Dương (Sông Hồng)',
    from: 'j-chuongduong-w',
    to: 'j-chuongduong-e',
    distanceKm: 1.8,
    maxWeightTons: 18,
    bridgeId: 'chuong-duong',
    coordinates: [
      [21.0342, 105.8568],
      [21.0384, 105.8626],
      [21.0428, 105.8708],
    ],
  },
  {
    id: 'seg-cd-nvc',
    name: 'Nguyễn Văn Cừ (Chương Dương – Cầu Chui)',
    from: 'j-chuongduong-e',
    to: 'j-nguyenvancu',
    distanceKm: 1.9,
    maxWeightTons: 40,
    coordinates: [
      [21.0428, 105.8708],
      [21.0468, 105.8781],
      [21.0504, 105.8856],
    ],
  },
  {
    id: 'seg-ql5-nvc',
    name: 'Ngô Gia Tự / QL5 (Long Biên – Cầu Chui)',
    from: 'j-longbien-ql5',
    to: 'j-nguyenvancu',
    distanceKm: 2.7,
    maxWeightTons: 55,
    coordinates: [
      [21.0285, 105.8942],
      [21.0398, 105.8902],
      [21.0504, 105.8856],
    ],
  },
  {
    id: 'seg-ngatuso-thaiha',
    name: 'Tây Sơn (Ngã Tư Sở – Thái Hà)',
    from: 'j-ngatuso-w',
    to: 'j-thaiha-s',
    distanceKm: 0.9,
    maxWeightTons: 35,
    coordinates: [
      [21.0018, 105.8178],
      [21.0052, 105.8215],
      [21.0074, 105.8245],
    ],
  },
  {
    id: 'seg-thaiha-bridge',
    name: 'Cầu vượt Thái Hà – Chùa Bộc',
    from: 'j-thaiha-s',
    to: 'j-thaiha-n',
    distanceKm: 0.5,
    maxWeightTons: 25,
    bridgeId: 'thai-ha-chua-boc',
    coordinates: [
      [21.0074, 105.8245],
      [21.0094, 105.8249],
      [21.0114, 105.8253],
    ],
  },
  {
    id: 'seg-ngatuso-langha',
    name: 'Đường Láng (Ngã Tư Sở – Láng Hạ)',
    from: 'j-ngatuso-w',
    to: 'j-langha-s',
    distanceKm: 1.5,
    maxWeightTons: 45,
    coordinates: [
      [21.0018, 105.8178],
      [21.0081, 105.8148],
      [21.0135, 105.8124],
    ],
  },
  {
    id: 'seg-langha-bridge',
    name: 'Cầu vượt Láng Hạ – Huỳnh Thúc Kháng',
    from: 'j-langha-s',
    to: 'j-langha-n',
    distanceKm: 0.9,
    maxWeightTons: 25,
    bridgeId: 'lang-ha',
    coordinates: [
      [21.0135, 105.8124],
      [21.0155, 105.8141],
      [21.0188, 105.8185],
    ],
  },
  {
    id: 'seg-thaiha-langha-n',
    name: 'Huỳnh Thúc Kháng – Thái Hà (Tuyến tránh)',
    from: 'j-thaiha-n',
    to: 'j-langha-n',
    distanceKm: 1.1,
    maxWeightTons: 40,
    coordinates: [
      [21.0114, 105.8253],
      [21.0151, 105.8219],
      [21.0188, 105.8185],
    ],
  },
  {
    id: 'seg-lang-nct',
    name: 'Đường Láng (Láng Hạ – Nguyễn Chí Thanh)',
    from: 'j-langha-s',
    to: 'j-nct-s',
    distanceKm: 1.6,
    maxWeightTons: 45,
    coordinates: [
      [21.0135, 105.8124],
      [21.0204, 105.8108],
      [21.0268, 105.8112],
    ],
  },
  {
    id: 'seg-nct-bridge',
    name: 'Cầu vượt Nguyễn Chí Thanh – Kim Mã',
    from: 'j-nct-s',
    to: 'j-nct-n',
    distanceKm: 0.6,
    maxWeightTons: 28,
    bridgeId: 'nguyen-chi-thanh',
    coordinates: [
      [21.0268, 105.8112],
      [21.0289, 105.8117],
      [21.0315, 105.8124],
    ],
  },
  {
    id: 'seg-nct-caugiay',
    name: 'Đường Láng – Bưởi (Cầu Giấy)',
    from: 'j-nct-s',
    to: 'j-caugiay',
    distanceKm: 1.1,
    maxWeightTons: 45,
    coordinates: [
      [21.0268, 105.8112],
      [21.0292, 105.8065],
      [21.0308, 105.8022],
    ],
  },
  {
    id: 'seg-caugiay-nct-n',
    name: 'Kim Mã – Cầu Giấy (Tuyến tránh dưới cầu vượt)',
    from: 'j-caugiay',
    to: 'j-nct-n',
    distanceKm: 1.2,
    maxWeightTons: 40,
    coordinates: [
      [21.0308, 105.8022],
      [21.0312, 105.8075],
      [21.0315, 105.8124],
    ],
  },
  {
    id: 'seg-kdt-maidich',
    name: 'Phạm Hùng – Vành đai 3 (Khuất Duy Tiến – Mai Dịch)',
    from: 'j-khuatduytien',
    to: 'j-maidich-s',
    distanceKm: 5.1,
    maxWeightTons: 60,
    coordinates: [
      [20.9922, 105.8024],
      [21.0124, 105.7885],
      [21.0322, 105.7804],
    ],
  },
  {
    id: 'seg-caugiay-maidich',
    name: 'Xuân Thủy – Cầu Giấy',
    from: 'j-caugiay',
    to: 'j-maidich-s',
    distanceKm: 2.3,
    maxWeightTons: 45,
    coordinates: [
      [21.0308, 105.8022],
      [21.0342, 105.7912],
      [21.0322, 105.7804],
    ],
  },
  {
    id: 'seg-maidich-bridge',
    name: 'Cầu vượt Mai Dịch (Vành đai 3 trên cao)',
    from: 'j-maidich-s',
    to: 'j-maidich-n',
    distanceKm: 1.0,
    maxWeightTons: 40,
    bridgeId: 'mai-dich',
    coordinates: [
      [21.0322, 105.7804],
      [21.0365, 105.7801],
      [21.0412, 105.7798],
    ],
  },
  {
    id: 'seg-maidich-bypass',
    name: 'Đường dưới thấp Hồ Tùng Mậu – Lê Đức Thọ – Hoàng Quốc Việt',
    from: 'j-maidich-s',
    to: 'j-hoangquocviet',
    distanceKm: 2.6,
    maxWeightTons: 50,
    coordinates: [
      [21.0322, 105.7804],
      [21.0368, 105.7712],
      [21.0445, 105.7745],
      [21.0468, 105.7818],
    ],
  },
  {
    id: 'seg-maidich-hqv',
    name: 'Phạm Văn Đồng (Mai Dịch – Hoàng Quốc Việt)',
    from: 'j-maidich-n',
    to: 'j-hoangquocviet',
    distanceKm: 0.7,
    maxWeightTons: 60,
    coordinates: [
      [21.0412, 105.7798],
      [21.0442, 105.7809],
      [21.0468, 105.7818],
    ],
  },
  {
    id: 'seg-hqv-buoi',
    name: 'Hoàng Quốc Việt (Phạm Văn Đồng – Bưởi)',
    from: 'j-hoangquocviet',
    to: 'j-caugiay',
    distanceKm: 2.9,
    maxWeightTons: 50,
    coordinates: [
      [21.0468, 105.7818],
      [21.0462, 105.7942],
      [21.0308, 105.8022],
    ],
  },
  {
    id: 'seg-buoi-nhattan',
    name: 'Võ Chí Công – Vành đai 2 (Bưởi – Nhật Tân)',
    from: 'j-caugiay',
    to: 'j-nhattan-s',
    distanceKm: 5.4,
    maxWeightTons: 60,
    coordinates: [
      [21.0308, 105.8022],
      [21.0552, 105.8078],
      [21.0764, 105.8135],
    ],
  },
  {
    id: 'seg-hqv-nhattan',
    name: 'Nguyễn Hoàng Tôn – Võ Chí Công',
    from: 'j-hoangquocviet',
    to: 'j-nhattan-s',
    distanceKm: 4.8,
    maxWeightTons: 55,
    coordinates: [
      [21.0468, 105.7818],
      [21.0642, 105.7965],
      [21.0764, 105.8135],
    ],
  },
  {
    id: 'seg-nhattan-bridge',
    name: 'Cầu Nhật Tân (Sông Hồng)',
    from: 'j-nhattan-s',
    to: 'j-nhattan-n',
    distanceKm: 4.2,
    maxWeightTons: 60,
    bridgeId: 'nhat-tan',
    coordinates: [
      [21.0764, 105.8135],
      [21.0933, 105.8211],
      [21.1112, 105.8288],
    ],
  },
  {
    id: 'seg-nhattan-donganh',
    name: 'Quốc lộ 5 kéo dài (Nhật Tân – Đông Anh)',
    from: 'j-nhattan-n',
    to: 'j-donganh',
    distanceKm: 3.3,
    maxWeightTons: 60,
    coordinates: [
      [21.1112, 105.8288],
      [21.1191, 105.8422],
      [21.1245, 105.8542],
    ],
  },
  {
    id: 'seg-nvc-donganh',
    name: 'Quốc lộ 5 kéo dài / Cầu Đông Trù (Long Biên – Đông Anh)',
    from: 'j-nguyenvancu',
    to: 'j-donganh',
    distanceKm: 9.2,
    maxWeightTons: 60,
    coordinates: [
      [21.0504, 105.8856],
      [21.0842, 105.8721],
      [21.1245, 105.8542],
    ],
  },
  {
    id: 'seg-cd-nhattan-w',
    name: 'Yên Phụ – Nghi Tàm – Âu Cơ',
    from: 'j-chuongduong-w',
    to: 'j-nhattan-s',
    distanceKm: 6.5,
    maxWeightTons: 40,
    coordinates: [
      [21.0342, 105.8568],
      [21.0545, 105.8384],
      [21.0764, 105.8135],
    ],
  },
];

export interface RoutePreset {
  id: string;
  label: string;
  originId: string;
  destinationId: string;
  truckWeightTons: number;
  description: string;
}

export const ROUTE_PRESETS: RoutePreset[] = [
  {
    id: 'preset-hadong-longbien',
    label: 'Hà Đông → KCN Long Biên (QL5)',
    originId: 'j-hadong',
    destinationId: 'j-nguyenvancu',
    truckWeightTons: 28,
    description: 'Tuyến vận tải qua nội đô hoặc phân luồng Vành đai 2 / Cầu Vĩnh Tuy – Cầu Thanh Trì.',
  },
  {
    id: 'preset-phapvan-donganh',
    label: 'Pháp Vân → Đông Anh (Bắc Thăng Long)',
    originId: 'j-phapvan',
    destinationId: 'j-donganh',
    truckWeightTons: 36,
    description: 'Xe tải nặng trục Bắc – Nam né cầu yếu khu vực trung tâm.',
  },
  {
    id: 'preset-hadong-hoangquocviet',
    label: 'Hà Đông → Phạm Văn Đồng (Vành đai 3)',
    originId: 'j-hadong',
    destinationId: 'j-hoangquocviet',
    truckWeightTons: 32,
    description: 'Kiểm tra phân luồng né Cầu vượt Mai Dịch hoặc Cầu vượt Ngã Tư Sở.',
  },
  {
    id: 'preset-cd-bypass',
    label: 'Hoàn Kiếm → Long Biên (Cầu Chương Dương)',
    originId: 'j-chuongduong-w',
    destinationId: 'j-nguyenvancu',
    truckWeightTons: 22,
    description: 'Phân luồng trực tiếp khi Cầu Chương Dương cảnh báo bất thường khe co giãn.',
  },
];

function runDijkstra(
  originId: string,
  destinationId: string,
  bridges: BridgeNode[],
  truckWeightTons: number,
  ignoreAlerts: boolean
): { segments: RoadSegment[]; totalDistanceKm: number } | null {
  const bridgeMap = new Map(bridges.map((b) => [b.id, b]));
  const dist = new Map<string, number>();
  const prev = new Map<string, { junctionId: string; segment: RoadSegment }>();
  const visited = new Set<string>();

  for (const j of HANOI_JUNCTIONS) {
    dist.set(j.id, Infinity);
  }
  dist.set(originId, 0);

  while (true) {
    let currentId: string | null = null;
    let smallest = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < smallest) {
        smallest = d;
        currentId = id;
      }
    }
    if (!currentId || currentId === destinationId || smallest === Infinity) {
      break;
    }
    visited.add(currentId);

    for (const seg of HANOI_ROAD_SEGMENTS) {
      let neighborId: string | null = null;
      if (seg.from === currentId) neighborId = seg.to;
      else if (seg.to === currentId) neighborId = seg.from;

      if (!neighborId || visited.has(neighborId)) continue;

      if (!ignoreAlerts) {
        if (seg.bridgeId) {
          const bridge = bridgeMap.get(seg.bridgeId);
          if (bridge && bridge.status !== 'normal') {
            continue;
          }
          if (bridge && truckWeightTons > bridge.designLoadTons) {
            continue;
          }
        }
        if (truckWeightTons > seg.maxWeightTons) {
          continue;
        }
      }

      const alt = smallest + seg.distanceKm;
      if (alt < (dist.get(neighborId) ?? Infinity)) {
        dist.set(neighborId, alt);
        prev.set(neighborId, { junctionId: currentId, segment: seg });
      }
    }
  }

  if (!prev.has(destinationId) && originId !== destinationId) {
    return null;
  }

  const orderedSegments: RoadSegment[] = [];
  let curr = destinationId;
  while (curr !== originId) {
    const step = prev.get(curr);
    if (!step) break;
    orderedSegments.unshift(step.segment);
    curr = step.junctionId;
  }

  return {
    segments: orderedSegments,
    totalDistanceKm: Number((dist.get(destinationId) ?? 0).toFixed(2)),
  };
}

function segmentsToPolyline(
  segments: RoadSegment[],
  originId: string
): [number, number][] {
  const coords: [number, number][] = [];
  let currentJunction = originId;

  for (const seg of segments) {
    const forward = seg.from === currentJunction;
    const pts = forward ? seg.coordinates : [...seg.coordinates].reverse();
    for (const pt of pts) {
      const last = coords[coords.length - 1];
      if (!last || last[0] !== pt[0] || last[1] !== pt[1]) {
        coords.push(pt);
      }
    }
    currentJunction = forward ? seg.to : seg.from;
  }
  return coords;
}

export function computeDetourRoute(
  originId: string,
  destinationId: string,
  bridges: BridgeNode[],
  truckWeightTons: number
): DetourRouteResult {
  const junctionMap = new Map(HANOI_JUNCTIONS.map((j) => [j.id, j]));
  const bridgeMap = new Map(bridges.map((b) => [b.id, b]));

  const originName = junctionMap.get(originId)?.name ?? originId;
  const destinationName = junctionMap.get(destinationId)?.name ?? destinationId;

  const unconstrained = runDijkstra(originId, destinationId, bridges, truckWeightTons, true);
  const safe = runDijkstra(originId, destinationId, bridges, truckWeightTons, false);

  const blockedBridgeNames: string[] = [];
  if (unconstrained) {
    for (const seg of unconstrained.segments) {
      if (seg.bridgeId) {
        const b = bridgeMap.get(seg.bridgeId);
        if (b && (b.status !== 'normal' || truckWeightTons > b.designLoadTons)) {
          blockedBridgeNames.push(b.name);
        }
      }
    }
  }

  if (!safe) {
    return {
      originName,
      destinationName,
      truckWeightTons,
      recommendedPath: [],
      recommendedSegments: [],
      recommendedDistanceKm: 0,
      estimatedMinutes: 0,
      blockedBridgeNames,
      originalPath: unconstrained ? segmentsToPolyline(unconstrained.segments, originId) : [],
      originalDistanceKm: unconstrained?.totalDistanceKm ?? 0,
      detourDeltaKm: 0,
      status: 'no-route',
    };
  }

  const recommendedPath = segmentsToPolyline(safe.segments, originId);
  const originalPath = unconstrained
    ? segmentsToPolyline(unconstrained.segments, originId)
    : recommendedPath;
  const originalDist = unconstrained?.totalDistanceKm ?? safe.totalDistanceKm;
  const delta = Number(Math.max(0, safe.totalDistanceKm - originalDist).toFixed(2));
  const isDetour = blockedBridgeNames.length > 0 || delta > 0.05;

  return {
    originName,
    destinationName,
    truckWeightTons,
    recommendedPath,
    recommendedSegments: safe.segments,
    recommendedDistanceKm: safe.totalDistanceKm,
    estimatedMinutes: Math.round((safe.totalDistanceKm / 34) * 60),
    blockedBridgeNames,
    originalPath,
    originalDistanceKm: originalDist,
    detourDeltaKm: delta,
    status: isDetour ? 'detour-active' : 'direct-safe',
  };
}

export function getPresetForBridge(bridgeId: string): RoutePreset {
  switch (bridgeId) {
    case 'chuong-duong':
      return ROUTE_PRESETS[3];
    case 'mai-dich':
      return ROUTE_PRESETS[2];
    case 'nga-tu-so':
    case 'thai-ha-chua-boc':
    case 'lang-ha':
    case 'nguyen-chi-thanh':
      return ROUTE_PRESETS[0];
    default:
      return ROUTE_PRESETS[1];
  }
}
