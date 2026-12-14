import { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Cpu,
  Download,
  MapPin,
  Radio,
  RotateCcw,
  Send,
  Wifi,
} from 'lucide-react';
import { SENSOR_NODE_BOM, TOTAL_NODE_COST_VND } from '../data/validationData';
import type { AlertEvent, BridgeNode, BridgeStatus } from '../types/bridge';
import { StatusLabel } from './StatusText';

interface HardwareAndLogsViewProps {
  bridges: BridgeNode[];
  alerts: AlertEvent[];
  tokenRequired: boolean;
  onAcknowledgeAlert: (alertId: string) => void;
  onResetState: () => void;
  onOpenGisMap: (bridgeId: string) => void;
}

export function HardwareAndLogsView({
  bridges,
  alerts,
  tokenRequired,
  onAcknowledgeAlert,
  onResetState,
  onOpenGisMap,
}: HardwareAndLogsViewProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | 'overload' | 'anomaly'>('all');
  const [testNodeCode, setTestNodeCode] = useState<string>('BP-HN-01');
  const [testStatus, setTestStatus] = useState<BridgeStatus>('overload');
  const [testPeakG, setTestPeakG] = useState<number>(0.71);
  const [testDeflMm, setTestDeflMm] = useState<number>(8.6);
  const [testMicDb, setTestMicDb] = useState<number>(74.2);
  const [deviceTokenInput, setDeviceTokenInput] = useState<string>('');
  const [apiResponseMsg, setApiResponseMsg] = useState<string | null>(null);
  const [sendingTest, setSendingTest] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'url' | 'code' | null>(null);

  const visibleAlerts = alerts.filter((a) =>
    filterStatus === 'all' ? true : a.status === filterStatus
  );

  const endpointUrl = useMemo(() => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/api/telemetry`;
    }
    return 'https://your-app-url/api/telemetry';
  }, []);

  const arduinoSketch = useMemo(() => {
    return `#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <Wire.h>
#include <driver/i2s.h>

// 1. Cau hinh Wi-Fi (hoac Router 4G dat tai cau)
const char* WIFI_SSID = "TEN_WIFI_CUA_BAN";
const char* WIFI_PASS = "MAT_KHAU_WIFI";

// 2. Dia chi API cua he thong Web GIS BridgePulse
const char* SERVER_URL = "${endpointUrl}";
const char* NODE_CODE  = "${testNodeCode}";
const char* DEVICE_TOKEN = ""; // Dien neu da cai ESP32_INGEST_TOKEN trong Secrets

// Chan I2C cho MPU6050 (SDA=21, SCL=22) & I2S cho INMP441 (WS=25, SCK=26, SD=33)
#define MPU_ADDR 0x68

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x6B); Wire.write(0); // Danh thuc MPU6050
  Wire.endTransmission(true);

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("Dang ket noi Wi-Fi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(400);
    Serial.print(".");
  }
  Serial.println("\\nDa ket noi Wi-Fi! IP: " + WiFi.localIP().toString());
}

// Ham gui ket qua phan loai TinyML (~180 bytes) ve may chu Web GIS
void sendBridgePulseTelemetry(const char* cls, float azPeakG, float deflMm, float micDb, int latencyMs) {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClientSecure client;
  client.setInsecure(); // Dung HTTPS nhanh cho ban thu nghiem (production nen nap Root CA)
  HTTPClient http;
  http.begin(client, SERVER_URL);
  http.addHeader("Content-Type", "application/json");
  if (strlen(DEVICE_TOKEN) > 0) {
    http.addHeader("x-device-token", DEVICE_TOKEN);
  }

  String payload = "{";
  payload += "\\"node\\":\\"" + String(NODE_CODE) + "\\",";
  payload += "\\"cls\\":\\"" + String(cls) + "\\",";
  payload += "\\"az_peak_g\\":" + String(azPeakG, 3) + ",";
  payload += "\\"defl_mm\\":" + String(deflMm, 2) + ",";
  payload += "\\"mic_db\\":" + String(micDb, 1) + ",";
  payload += "\\"lat_ms\\":" + String(latencyMs);
  payload += "}";

  int code = http.POST(payload);
  Serial.printf("POST /api/telemetry -> HTTP %d\\n", code);
  http.end();
}

void loop() {
  // O day: Doc 512 mau MPU6050 + 1024 mau INMP441 -> chay FFT/MFCC + 1D-CNN TFLite Micro
  // Vi du minh hoa gui goi tin khi phat hien su kien qua tai hoac bat thuong:
  // sendBridgePulseTelemetry("overload", 0.68, 8.45, 72.1, 164);
  delay(5000);
}`;
  }, [endpointUrl, testNodeCode]);

  const handleCopy = async (kind: 'url' | 'code', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleSendTestPacket = async () => {
    setSendingTest(true);
    setApiResponseMsg(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (deviceTokenInput.trim()) {
        headers['x-device-token'] = deviceTokenInput.trim();
      }
      const res = await fetch('/api/telemetry', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          node: testNodeCode,
          cls: testStatus,
          az_peak_g: testPeakG,
          defl_mm: testDeflMm,
          mic_db: testMicDb,
          lat_ms: 158,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        bridge?: BridgeNode;
      };
      if (!res.ok || !data.ok) {
        setApiResponseMsg(`Lỗi HTTP ${res.status}: ${data.error ?? 'Không xác định'}`);
      } else {
        setApiResponseMsg(
          `HTTP 200 OK — Server đã cập nhật ${data.bridge?.name} và phát trực tiếp qua SSE tới bản đồ Web GIS.`
        );
      }
    } catch {
      setApiResponseMsg('Không thể kết nối tới máy chủ /api/telemetry.');
    } finally {
      setSendingTest(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Thoi_gian',
      'Ma_nut',
      'Ten_cau',
      'Trang_thai',
      'Gia_toc_dinh_g',
      'Do_vong_mm',
      'Am_thanh_dB',
      'Do_tre_ms',
      'Dung_luong_goi_B',
      'Phan_luong_de_xuat',
    ].join(',');

    const rows = visibleAlerts.map((a) =>
      [
        a.timestamp,
        a.nodeCode,
        `"${a.bridgeName}"`,
        a.status,
        a.peakAccelG.toFixed(2),
        a.deflectionMm.toFixed(2),
        a.acousticImpactDb.toFixed(1),
        a.inferenceLatencyMs,
        a.payloadBytes,
        `"${a.detourSummary}"`,
      ].join(',')
    );

    const csv = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bridgepulse_nhat_ky_canh_bao.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const matchedBridge = bridges.find((b) => b.code === testNodeCode) ?? bridges[0];

  return (
    <div className="space-y-6">
      {/* Live ESP32 Wi-Fi API & Firmware Integration Studio */}
      <div className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <Wifi className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Cổng nhận dữ liệu Wi-Fi trực tiếp từ ESP32 (HTTP POST + SSE)
              </h2>
              <p className="text-xs text-slate-600">
                ESP32 gửi gói JSON gọn (~180 bytes) lên API bên dưới; máy chủ đẩy tức thời ra bản đồ Web GIS qua luồng SSE.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetState}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đặt lại trạng thái cầu</span>
            </button>
          </div>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Endpoint + Live API Test Form */}
          <div className="lg:col-span-5 space-y-4">
            <div>
              <div className="text-xs font-semibold text-slate-700 mb-1.5">
                Địa chỉ Endpoint nhận dữ liệu từ ESP32
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 text-xs font-mono bg-slate-900 text-cyan-300 rounded-md truncate">
                  POST {endpointUrl}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy('url', endpointUrl)}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copiedKey === 'url' ? 'Đã chép' : 'Chép URL'}</span>
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                {tokenRequired
                  ? 'Đang bật xác thực token thiết bị (x-device-token).'
                  : 'Đang mở cho thử nghiệm nhanh (có thể đặt ESP32_INGEST_TOKEN trong Secrets để khóa xác thực).'}
              </p>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="text-xs font-semibold text-slate-900">
                Kiểm thử gửi gói HTTP POST như ESP32 thật
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="esp-node-select"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Mã nút ESP32
                  </label>
                  <select
                    id="esp-node-select"
                    value={testNodeCode}
                    onChange={(e) => setTestNodeCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md bg-white text-slate-900"
                  >
                    {bridges.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.code} ({b.name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="esp-cls-select"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Nhãn TinyML (cls)
                  </label>
                  <select
                    id="esp-cls-select"
                    value={testStatus}
                    onChange={(e) => {
                      const next = e.target.value as BridgeStatus;
                      setTestStatus(next);
                      if (next === 'normal') {
                        setTestPeakG(0.12);
                        setTestDeflMm(1.25);
                        setTestMicDb(55.4);
                      } else if (next === 'overload') {
                        setTestPeakG(0.71);
                        setTestDeflMm(8.6);
                        setTestMicDb(74.2);
                      } else {
                        setTestPeakG(0.52);
                        setTestDeflMm(5.2);
                        setTestMicDb(88.4);
                      }
                    }}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900"
                  >
                    <option value="normal">normal (An toàn)</option>
                    <option value="overload">overload (Xe quá tải)</option>
                    <option value="anomaly">anomaly (Lỏng gối / khe)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor="esp-az"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    az_peak_g
                  </label>
                  <input
                    id="esp-az"
                    type="number"
                    step="0.01"
                    value={testPeakG}
                    onChange={(e) => setTestPeakG(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label
                    htmlFor="esp-defl"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    defl_mm
                  </label>
                  <input
                    id="esp-defl"
                    type="number"
                    step="0.1"
                    value={testDeflMm}
                    onChange={(e) => setTestDeflMm(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label
                    htmlFor="esp-db"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    mic_db
                  </label>
                  <input
                    id="esp-db"
                    type="number"
                    step="0.5"
                    value={testMicDb}
                    onChange={(e) => setTestMicDb(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              {tokenRequired && (
                <div>
                  <label
                    htmlFor="esp-token"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    x-device-token
                  </label>
                  <input
                    id="esp-token"
                    type="password"
                    value={deviceTokenInput}
                    onChange={(e) => setDeviceTokenInput(e.target.value)}
                    placeholder="Nhập ESP32_INGEST_TOKEN"
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={sendingTest}
                  onClick={() => void handleSendTestPacket()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{sendingTest ? 'Đang gửi...' : 'Gửi gói POST tới Server'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenGisMap(matchedBridge.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Xem trên bản đồ GIS</span>
                </button>
              </div>

              {apiResponseMsg && (
                <div className="p-2.5 rounded-md bg-slate-50 border border-slate-200 text-[11px] text-slate-800 leading-relaxed">
                  {apiResponseMsg}
                </div>
              )}
            </div>
          </div>

          {/* Right: Ready-to-flash Arduino / ESP32 Wi-Fi C++ Sketch */}
          <div className="lg:col-span-7 flex flex-col border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-900 text-slate-200 border-b border-slate-800">
              <div className="flex items-center gap-2 text-xs font-medium">
                <Code2 className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                <span>Mã mẫu Arduino IDE cho ESP32 (Wi-Fi HTTP POST)</span>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy('code', arduinoSketch)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-100 whitespace-nowrap"
              >
                <Copy className="w-3 h-3" aria-hidden="true" />
                <span>{copiedKey === 'code' ? 'Đã sao chép' : 'Sao chép mã C++'}</span>
              </button>
            </div>
            <pre className="p-3.5 bg-slate-950 text-slate-200 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-96">
              {arduinoSketch}
            </pre>
          </div>
        </div>
      </div>

      {/* 3-Step BridgePulse Architecture Strip */}
      <div className="border border-slate-200 bg-white rounded-lg p-5">
        <h2 className="text-base font-bold text-slate-900">
          Quy trình 3 bước hệ thống quan trắc biên BridgePulse
        </h2>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-1.5">
            <div className="text-xs font-mono font-semibold text-blue-700">
              01. Thu thập đa kênh tại nhịp cầu
            </div>
            <div className="text-sm font-semibold text-slate-900">
              ESP32 + IMU MPU6050 + Micro INMP441
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Gắn tại nhịp giữa và khe co giãn bằng đế từ tính, ghi đồng bộ sóng gia tốc rung động 3 trục (256 Hz) và âm thanh va đập kim loại (16 kHz I2S).
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-mono font-semibold text-blue-700">
              02. Phân loại thông minh bằng TinyML
            </div>
            <div className="text-sm font-semibold text-slate-900">
              FFT + MFCC + 1D-CNN trực tiếp trên ESP32
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Lọc nhiễu, trích xuất đặc trưng tần số và chạy mạng nơ-ron tích chập 1 chiều lượng tử hóa int8 với độ trễ dưới 300 ms để phân loại 3 trạng thái.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-mono font-semibold text-blue-700">
              03. Cảnh báo & Phân luồng trên Web GIS
            </div>
            <div className="text-sm font-semibold text-slate-900">
              Gửi gói tin gọn qua Wi-Fi & Tính đường vòng
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              ESP32 gửi gói JSON về cổng `/api/telemetry` qua Wi-Fi/4G, server đẩy SSE tới Web GIS để đổi màu cầu và điều hướng xe tải tránh cầu yếu.
            </p>
          </div>
        </div>
      </div>

      {/* Hardware BOM Table (< 300,000 VND) */}
      <div className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Dự toán cấu hình 1 nút cảm biến chi phí thấp
              </h2>
              <p className="text-xs text-slate-600">
                Mục tiêu nghiên cứu dưới 300.000 VNĐ/nút để có thể triển khai đại trà trên cầu dân sinh và cầu vượt cũ.
              </p>
            </div>
          </div>

          <div className="text-right font-mono tabular-nums">
            <div className="text-xs text-slate-500">Tổng chi phí 1 nút hoàn chỉnh</div>
            <div className="text-xl font-bold text-emerald-700">
              {TOTAL_NODE_COST_VND.toLocaleString('vi-VN')} VNĐ
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-slate-500">
                <th className="py-2.5 px-4 text-left font-medium">Linh kiện phần cứng</th>
                <th className="py-2.5 px-4 text-left font-medium">Thông số kỹ thuật</th>
                <th className="py-2.5 px-4 text-left font-medium">Giao tiếp</th>
                <th className="py-2.5 px-4 text-left font-medium">Vai trò trong nút đo</th>
                <th className="py-2.5 px-4 text-right font-medium">Đơn giá (VNĐ)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {SENSOR_NODE_BOM.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-semibold text-slate-900">{item.component}</td>
                  <td className="py-3 px-4 text-slate-600">{item.spec}</td>
                  <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                    {item.interfaceBus}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{item.role}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {item.unitCostVnd.toLocaleString('vi-VN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edge Event Dispatch Logs + CSV Export */}
      <div className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900">
              Nhật ký sự kiện cảnh báo từ nút biên ({visibleAlerts.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
              {[
                { id: 'all', label: 'Tất cả' },
                { id: 'overload', label: 'Xe quá tải' },
                { id: 'anomaly', label: 'Bất thường kết cấu' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterStatus(tab.id as 'all' | 'overload' | 'anomaly')}
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                    filterStatus === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Xuất CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {visibleAlerts.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Không có bản ghi cảnh báo nào trong bộ lọc hiện tại.
            </div>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 bg-slate-50/40">
                  <th className="py-2.5 px-4 text-left font-medium">Thời gian</th>
                  <th className="py-2.5 px-4 text-left font-medium">Cầu / Nút đo</th>
                  <th className="py-2.5 px-4 text-left font-medium">Phân loại TinyML</th>
                  <th className="py-2.5 px-4 text-right font-medium">az / Võng / dB</th>
                  <th className="py-2.5 px-4 text-left font-medium">Phân luồng xử lý</th>
                  <th className="py-2.5 px-4 text-right font-medium">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleAlerts.map((alt) => (
                  <tr key={alt.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {alt.timestamp}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{alt.bridgeName}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {alt.nodeCode} · {alt.payloadBytes}B · {alt.inferenceLatencyMs}ms
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusLabel status={alt.status} compact />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {alt.peakAccelG.toFixed(2)}g · {alt.deflectionMm.toFixed(1)}mm ·{' '}
                      {alt.acousticImpactDb.toFixed(0)}dB
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-xs">{alt.detourSummary}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {alt.acknowledged ? (
                        <span className="text-emerald-700 font-medium">Đã tiếp nhận</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAcknowledgeAlert(alt.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 text-white text-[11px] font-medium hover:bg-slate-800"
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Xác nhận</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
