import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  Layers,
  MapPin,
  Navigation,
  Radio,
  RotateCcw,
  Truck,
} from 'lucide-react';
import {
  HANOI_JUNCTIONS,
  HANOI_ROAD_SEGMENTS,
  ROUTE_PRESETS,
  computeDetourRoute,
  getPresetForBridge,
} from '../data/hanoiNetwork';
import type { AlertEvent, BridgeNode, BridgeStatus } from '../types/bridge';
import { snapWaypointsToRoads } from '../utils/osrmRouting';
import { STATUS_META, StatusLabel } from './StatusText';

interface WebGisWorkspaceProps {
  bridges: BridgeNode[];
  alerts: AlertEvent[];
  selectedBridgeId: string;
  onSelectBridge: (bridgeId: string) => void;
  onUpdateBridgeStatus: (bridgeId: string, status: BridgeStatus) => void;
  onAcknowledgeAlert: (alertId: string) => void;
  onInspectSignal: (bridgeId: string) => void;
}

type BasemapStyle = 'osm' | 'esri_street' | 'satellite';

const BASEMAPS: Record<
  BasemapStyle,
  { label: string; url: string; overlayUrl?: string; attribution: string }
> = {
  osm: {
    label: 'OpenStreetMap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  esri_street: {
    label: 'GIS Đường bộ',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
  satellite: {
    label: 'Ảnh vệ tinh',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    overlayUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
};

export function WebGisWorkspace({
  bridges,
  alerts,
  selectedBridgeId,
  onSelectBridge,
  onUpdateBridgeStatus,
  onAcknowledgeAlert,
  onInspectSignal,
}: WebGisWorkspaceProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const overlayLayerRef = useRef<L.TileLayer | null>(null);
  const roadLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const bridgeLayerRef = useRef<L.LayerGroup | null>(null);

  const [basemap, setBasemap] = useState<BasemapStyle>('osm');
  const [showRoadGraph, setShowRoadGraph] = useState(false);
  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lng: number }>({
    lat: 21.0245,
    lng: 105.8412,
  });

  const [originId, setOriginId] = useState<string>(ROUTE_PRESETS[0].originId);
  const [destinationId, setDestinationId] = useState<string>(ROUTE_PRESETS[0].destinationId);
  const [truckWeightTons, setTruckWeightTons] = useState<number>(
    ROUTE_PRESETS[0].truckWeightTons
  );
  const [bridgeFilter, setBridgeFilter] = useState<'all' | 'alert' | 'normal'>('all');
  const [rightTab, setRightTab] = useState<'inspector' | 'routing' | 'alerts'>('inspector');

  const selectedBridge = useMemo(
    () => bridges.find((b) => b.id === selectedBridgeId) ?? bridges[0],
    [bridges, selectedBridgeId]
  );

  const routeResult = useMemo(
    () => computeDetourRoute(originId, destinationId, bridges, truckWeightTons),
    [originId, destinationId, bridges, truckWeightTons]
  );

  const filteredBridges = useMemo(() => {
    if (bridgeFilter === 'alert') return bridges.filter((b) => b.status !== 'normal');
    if (bridgeFilter === 'normal') return bridges.filter((b) => b.status === 'normal');
    return bridges;
  }, [bridges, bridgeFilter]);

  const activeAlertsCount = useMemo(
    () => alerts.filter((a) => !a.acknowledged).length,
    [alerts]
  );

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [21.0245, 105.838],
      zoom: 12,
      zoomControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    const tileLayer = L.tileLayer(BASEMAPS.osm.url, {
      attribution: BASEMAPS.osm.attribution,
      maxZoom: 19,
    }).addTo(map);

    const roadLayer = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);
    const bridgeLayer = L.layerGroup().addTo(map);

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      setCursorCoords({
        lat: Number(e.latlng.lat.toFixed(4)),
        lng: Number(e.latlng.lng.toFixed(4)),
      });
    });

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    roadLayerRef.current = roadLayer;
    routeLayerRef.current = routeLayer;
    bridgeLayerRef.current = bridgeLayer;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch basemap tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (overlayLayerRef.current) {
      map.removeLayer(overlayLayerRef.current);
      overlayLayerRef.current = null;
    }

    const cfg = BASEMAPS[basemap];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 19,
    }).addTo(map);
    tileLayerRef.current.bringToBack();

    if (cfg.overlayUrl) {
      overlayLayerRef.current = L.tileLayer(cfg.overlayUrl, {
        maxZoom: 19,
        opacity: 0.85,
      }).addTo(map);
    }
  }, [basemap]);

  // Draw Hanoi GIS Road Network Graph
  useEffect(() => {
    const roadLayer = roadLayerRef.current;
    if (!roadLayer) return;
    roadLayer.clearLayers();
    if (!showRoadGraph) return;

    for (const seg of HANOI_ROAD_SEGMENTS) {
      const line = L.polyline(seg.coordinates, {
        color: seg.bridgeId ? '#334155' : '#64748b',
        weight: seg.bridgeId ? 3.5 : 2,
        opacity: basemap === 'satellite' ? 0.85 : 0.45,
      });
      line.bindTooltip(`${seg.name} · Tải tối đa ${seg.maxWeightTons}T · ${seg.distanceKm} km`, {
        sticky: true,
      });
      line.addTo(roadLayer);
    }
  }, [showRoadGraph, basemap]);

  // Draw Detour & Blocked Routes (snapped to real Hanoi roads via OSRM)
  useEffect(() => {
    const routeLayer = routeLayerRef.current;
    if (!routeLayer) return;

    const controller = new AbortController();

    const drawRoutes = async () => {
      routeLayer.clearLayers();

      const [snappedOriginal, snappedRecommended] = await Promise.all([
        routeResult.status === 'detour-active' && routeResult.originalPath.length > 1
          ? snapWaypointsToRoads(routeResult.originalPath, controller.signal)
          : Promise.resolve([]),
        routeResult.recommendedPath.length > 1
          ? snapWaypointsToRoads(routeResult.recommendedPath, controller.signal)
          : Promise.resolve([]),
      ]);

      if (controller.signal.aborted) return;
      routeLayer.clearLayers();

      if (snappedOriginal.length > 1) {
        L.polyline(snappedOriginal, {
          color: '#dc2626',
          weight: 4.5,
          opacity: 0.88,
          dashArray: '8, 8',
        })
          .bindTooltip(
            `Tuyến trực tiếp bị hạn chế (${routeResult.blockedBridgeNames.join(', ')})`
          )
          .addTo(routeLayer);
      }

      if (snappedRecommended.length > 1) {
        L.polyline(snappedRecommended, {
          color: '#1d4ed8',
          weight: 5.5,
          opacity: 0.92,
        })
          .bindTooltip(
            `Lộ trình xe tải ${routeResult.truckWeightTons}T: ${routeResult.recommendedDistanceKm} km (~${routeResult.estimatedMinutes} phút)`
          )
          .addTo(routeLayer);

        const startPt = snappedRecommended[0];
        const endPt = snappedRecommended[snappedRecommended.length - 1];

        const makeEndpoint = (label: string, bg: string) =>
          L.divIcon({
            className: 'bridge-marker-icon',
            iconSize: [28, 28],
            iconAnchor: [14, 14],
            html: `<div style="width:24px;height:24px;border-radius:6px;background:${bg};color:#fff;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.35);">${label}</div>`,
          });

        L.marker(startPt, { icon: makeEndpoint('A', '#0f172a') })
          .bindTooltip(`Xuất phát: ${routeResult.originName}`)
          .addTo(routeLayer);
        L.marker(endPt, { icon: makeEndpoint('B', '#1d4ed8') })
          .bindTooltip(`Điểm đến: ${routeResult.destinationName}`)
          .addTo(routeLayer);
      }
    };

    void drawRoutes();

    return () => {
      controller.abort();
    };
  }, [routeResult]);

  // Draw Bridge Sensor Nodes
  useEffect(() => {
    const bridgeLayer = bridgeLayerRef.current;
    if (!bridgeLayer) return;
    bridgeLayer.clearLayers();

    for (const bridge of bridges) {
      const meta = STATUS_META[bridge.status];
      const isSelected = bridge.id === selectedBridgeId;
      const size = isSelected ? 34 : 26;

      const icon = L.divIcon({
        className: 'bridge-marker-icon',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `
          <div style="
            width:${size}px;
            height:${size}px;
            border-radius:9999px;
            background:${meta.hex};
            border:${isSelected ? '3px solid #0f172a' : '2.5px solid #ffffff'};
            box-shadow:0 3px 10px rgba(15,23,42,0.32);
            display:flex;
            align-items:center;
            justify-content:center;
            color:#ffffff;
            font-family:'JetBrains Mono',monospace;
            font-size:${isSelected ? '11px' : '10px'};
            font-weight:700;
            cursor:pointer;
          ">
            ${bridge.status === 'normal' ? 'OK' : bridge.status === 'overload' ? '!' : 'X'}
          </div>
        `,
      });

      const marker = L.marker([bridge.lat, bridge.lng], { icon });
      marker.bindTooltip(
        `<div style="font-family:'IBM Plex Sans',sans-serif;padding:2px 4px;">
          <div style="font-weight:700;font-size:12px;color:#0f172a;">${bridge.name}</div>
          <div style="font-size:11px;color:${meta.hex};font-weight:600;">${meta.glyph} ${meta.shortLabel}</div>
          <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#475569;">az=${bridge.peakAccelG.toFixed(2)}g · ${bridge.acousticImpactDb.toFixed(1)} dB</div>
        </div>`,
        { direction: 'top', offset: [0, -10] }
      );

      marker.on('click', () => {
        onSelectBridge(bridge.id);
        setRightTab('inspector');
      });

      marker.addTo(bridgeLayer);
    }
  }, [bridges, selectedBridgeId, onSelectBridge]);

  const handleFocusBridge = (bridge: BridgeNode) => {
    onSelectBridge(bridge.id);
    mapRef.current?.flyTo([bridge.lat, bridge.lng], 14, { duration: 0.6 });
  };

  const handleResetView = () => {
    mapRef.current?.flyTo([21.0245, 105.838], 12, { duration: 0.6 });
  };

  const handleApplyDetourForBridge = (bridgeId: string) => {
    const preset = getPresetForBridge(bridgeId);
    setOriginId(preset.originId);
    setDestinationId(preset.destinationId);
    setTruckWeightTons(preset.truckWeightTons);
    setRightTab('routing');
    mapRef.current?.flyTo([21.0245, 105.838], 12, { duration: 0.6 });
  };

  const normalCount = bridges.filter((b) => b.status === 'normal').length;
  const overloadCount = bridges.filter((b) => b.status === 'overload').length;
  const anomalyCount = bridges.filter((b) => b.status === 'anomaly').length;

  return (
    <div className="flex flex-col gap-6">
      {/* KPI Overview Strip — Full-Width 4-Column Engineering Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Mạng lưới cầu Hà Nội</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-slate-900">
              {bridges.length}
            </span>
            <span className="text-xs font-mono text-slate-500">nút cảm biến ESP32</span>
          </div>
          <div className="mt-1 text-xs text-slate-600 tabular-nums">
            {normalCount} an toàn · {overloadCount} quá tải · {anomalyCount} bất thường
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Cảnh báo chưa xác nhận</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-2xl font-mono font-bold tabular-nums ${
                activeAlertsCount > 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              {activeAlertsCount}
            </span>
            <span className="text-xs font-mono text-slate-500">sự kiện khẩn</span>
          </div>
          <div className="mt-1 text-xs text-slate-600">
            {activeAlertsCount > 0
              ? 'Đã tự động tính đường vòng cho xe tải'
              : 'Mạng lưới vận hành ổn định'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Độ trễ suy luận TinyML tại biên</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-slate-900">
              {selectedBridge.lastInferenceMs}
            </span>
            <span className="text-xs font-mono text-slate-500">ms (&lt; 300 ms)</span>
          </div>
          <div className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
            1D-CNN int8 · {selectedBridge.code}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Trạng thái phân luồng hiện tại</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-2xl font-mono font-bold tabular-nums ${
                routeResult.status === 'detour-active' ? 'text-blue-700' : 'text-slate-900'
              }`}
            >
              {routeResult.recommendedDistanceKm}
            </span>
            <span className="text-xs font-mono text-slate-500">
              km {routeResult.detourDeltaKm > 0 ? `(+${routeResult.detourDeltaKm} km)` : ''}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-600 truncate">
            {routeResult.status === 'detour-active'
              ? `Né ${routeResult.blockedBridgeNames.join(', ')}`
              : 'Thông xe trực tiếp an toàn'}
          </div>
        </div>
      </div>

      {/* Main Asymmetric Split Console: Map Stage + Right GIS Control Column */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left Main Web GIS Map Stage */}
        <div className="xl:col-span-8 flex flex-col border border-slate-200 bg-white rounded-lg overflow-hidden">
          {/* Map Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <MapPin className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-slate-900">Bản đồ Web GIS Hà Nội</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {cursorCoords.lat.toFixed(4)}°N, {cursorCoords.lng.toFixed(4)}°E
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
                {(Object.keys(BASEMAPS) as BasemapStyle[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setBasemap(key)}
                    className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                      basemap === key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {BASEMAPS[key].label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowRoadGraph((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                  showRoadGraph
                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mạng đường xe tải</span>
              </button>

              <button
                type="button"
                onClick={handleResetView}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Toàn cảnh</span>
              </button>
            </div>
          </div>

          {/* Map Canvas */}
          <div className="relative w-full h-[500px] xl:h-[580px]">
            <div ref={mapContainerRef} className="w-full h-full z-0" />

            {/* Crisp GIS Legend Overlay */}
            <div className="absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg px-3 py-2.5 text-xs text-slate-700 shadow-sm max-w-xs">
              <div className="font-semibold text-slate-900 mb-1.5">Chú giải trạng thái GIS</div>
              <div className="grid grid-cols-1 gap-1">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" />
                  <span>Cầu an toàn, xe đúng tải (OK)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-600 shrink-0" />
                  <span>Xe quá tải vượt cầu (!)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0" />
                  <span>Bất thường gối / khe co giãn (X)</span>
                </div>
                <div className="flex items-center gap-2 pt-1 mt-1 border-t border-slate-200">
                  <span className="w-4 h-1 bg-blue-700 shrink-0" />
                  <span>Đường vòng xe tải đề xuất</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-4 h-0.5 border-t-2 border-dashed border-rose-600 shrink-0" />
                  <span>Tuyến gốc qua cầu yếu (cấm)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Bridge Network Selector Strip Below Map */}
          <div className="border-t border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <span className="text-xs font-semibold text-slate-700">
                Danh sách điểm đo cầu đường bộ ({filteredBridges.length})
              </span>
              <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
                {[
                  { id: 'all', label: 'Tất cả' },
                  { id: 'alert', label: 'Đang cảnh báo' },
                  { id: 'normal', label: 'An toàn' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBridgeFilter(tab.id as 'all' | 'alert' | 'normal')}
                    className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                      bridgeFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
              {filteredBridges.map((bridge) => {
                const meta = STATUS_META[bridge.status];
                const isSelected = bridge.id === selectedBridge.id;
                return (
                  <button
                    key={bridge.id}
                    type="button"
                    onClick={() => handleFocusBridge(bridge)}
                    className={`text-left px-3 py-2 rounded-md border transition-colors ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {bridge.name}
                      </span>
                      <span className={`text-xs font-mono font-bold ${meta.textClass} shrink-0`}>
                        {meta.glyph}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums truncate">
                      {bridge.code} · {bridge.peakAccelG.toFixed(2)}g · {bridge.acousticImpactDb.toFixed(0)} dB
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right GIS Control & Detour Column */}
        <div className="xl:col-span-4 flex flex-col border border-slate-200 bg-white rounded-lg overflow-hidden">
          {/* Segmented Tab Control */}
          <div className="p-2 border-b border-slate-200 bg-slate-50">
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-md">
              <button
                type="button"
                onClick={() => setRightTab('inspector')}
                className={`px-2 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                  rightTab === 'inspector'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Nút cảm biến
              </button>
              <button
                type="button"
                onClick={() => setRightTab('routing')}
                className={`px-2 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                  rightTab === 'routing'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Phân luồng GIS
              </button>
              <button
                type="button"
                onClick={() => setRightTab('alerts')}
                className={`px-2 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                  rightTab === 'alerts'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cảnh báo ({activeAlertsCount})
              </button>
            </div>
          </div>

          <div className="p-4 flex-1 overflow-y-auto space-y-5">
            {rightTab === 'inspector' && (
              <>
                <div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    {selectedBridge.code} · {selectedBridge.district} · {selectedBridge.lastUpdated}
                  </div>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">
                    {selectedBridge.name}
                  </h2>
                  <div className="mt-1.5 text-sm">
                    <StatusLabel status={selectedBridge.status} />
                  </div>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                    {selectedBridge.notes}
                  </p>
                </div>

                {/* Structural & Mount Metadata */}
                <div className="border-t border-slate-200 pt-4 space-y-2 text-xs">
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Kết cấu cầu</span>
                    <span className="font-medium text-slate-900 text-right">
                      {selectedBridge.structureType}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Vị trí gắn ESP32</span>
                    <span className="font-medium text-slate-900 text-right">
                      {selectedBridge.sensorMount}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Tải trọng thiết kế</span>
                    <span className="font-mono tabular-nums font-medium text-slate-900">
                      {selectedBridge.designLoadTons} tấn · Nhịp {selectedBridge.spanLengthM} m
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Tọa độ WGS84</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {selectedBridge.lat.toFixed(4)}, {selectedBridge.lng.toFixed(4)}
                    </span>
                  </div>
                </div>

                {/* Real-time TinyML Edge Telemetry Grid */}
                <div className="border-t border-slate-200 pt-4">
                  <div className="text-xs font-semibold text-slate-700 mb-2.5">
                    Thông số TinyML gửi từ nút biên
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="text-[11px] text-slate-500">Đỉnh gia tốc az</div>
                      <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-slate-900">
                        {selectedBridge.peakAccelG.toFixed(2)} <span className="text-xs font-normal text-slate-500">g</span>
                      </div>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="text-[11px] text-slate-500">Độ võng ước tính</div>
                      <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-slate-900">
                        {selectedBridge.deflectionMm.toFixed(2)} <span className="text-xs font-normal text-slate-500">mm</span>
                      </div>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="text-[11px] text-slate-500">Âm thanh INMP441</div>
                      <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-slate-900">
                        {selectedBridge.acousticImpactDb.toFixed(1)} <span className="text-xs font-normal text-slate-500">dB</span>
                      </div>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="text-[11px] text-slate-500">Tần số dao động riêng</div>
                      <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-slate-900">
                        {selectedBridge.dominantFreqHz.toFixed(2)} <span className="text-xs font-normal text-slate-500">Hz</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                    <span>Độ tin cậy 1D-CNN: {(selectedBridge.confidence * 100).toFixed(1)}%</span>
                    <span>Trễ: {selectedBridge.lastInferenceMs} ms</span>
                  </div>
                </div>

                {/* Interactive State Simulation Triggers */}
                <div className="border-t border-slate-200 pt-4 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700">
                    Kiểm thử phản ứng Web GIS trên cầu này
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateBridgeStatus(selectedBridge.id, 'normal')}
                      className={`px-2 py-2 text-xs font-medium rounded-md border transition-colors ${
                        selectedBridge.status === 'normal'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      An toàn
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateBridgeStatus(selectedBridge.id, 'overload')}
                      className={`px-2 py-2 text-xs font-medium rounded-md border transition-colors ${
                        selectedBridge.status === 'overload'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Quá tải
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateBridgeStatus(selectedBridge.id, 'anomaly')}
                      className={`px-2 py-2 text-xs font-medium rounded-md border transition-colors ${
                        selectedBridge.status === 'anomaly'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Hư hỏng gối
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleApplyDetourForBridge(selectedBridge.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-blue-700 text-white hover:bg-blue-800 whitespace-nowrap transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Tìm đường vòng</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspectSignal(selectedBridge.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 whitespace-nowrap transition-colors"
                    >
                      <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Xem phổ FFT/MFCC</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            {rightTab === 'routing' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Phân luồng xe tải tránh cầu yếu
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Thuật toán Dijkstra tự động loại bỏ các cầu đang cảnh báo quá tải, bất thường kết cấu hoặc vượt tải trọng thiết kế.
                  </p>
                </div>

                {/* Preset corridors */}
                <div>
                  <div className="text-xs font-medium text-slate-600 mb-1.5">
                    Tuyến vận tải mẫu tại Hà Nội
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {ROUTE_PRESETS.map((preset) => {
                      const active =
                        originId === preset.originId &&
                        destinationId === preset.destinationId;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setOriginId(preset.originId);
                            setDestinationId(preset.destinationId);
                            setTruckWeightTons(preset.truckWeightTons);
                          }}
                          className={`text-left px-3 py-2 rounded-md border text-xs transition-colors ${
                            active
                              ? 'border-blue-600 bg-blue-50 text-blue-950'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <div className="font-semibold">{preset.label}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Xe {preset.truckWeightTons} tấn · {preset.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Origin / Destination / Truck Weight */}
                <div className="space-y-3 border-t border-slate-200 pt-3">
                  <div>
                    <label
                      htmlFor="origin-select"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Điểm xuất phát
                    </label>
                    <select
                      id="origin-select"
                      value={originId}
                      onChange={(e) => setOriginId(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white text-slate-900"
                    >
                      {HANOI_JUNCTIONS.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="dest-select"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Điểm đích
                    </label>
                    <select
                      id="dest-select"
                      value={destinationId}
                      onChange={(e) => setDestinationId(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white text-slate-900"
                    >
                      {HANOI_JUNCTIONS.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <label htmlFor="truck-weight" className="font-medium text-slate-700">
                        Tổng tải trọng xe
                      </label>
                      <span className="font-mono tabular-nums font-bold text-slate-900">
                        {truckWeightTons} tấn
                      </span>
                    </div>
                    <input
                      id="truck-weight"
                      type="range"
                      min={10}
                      max={45}
                      step={2}
                      value={truckWeightTons}
                      onChange={(e) => setTruckWeightTons(Number(e.target.value))}
                      className="w-full accent-blue-700"
                    />
                  </div>
                </div>

                {/* Routing Result Summary */}
                <div
                  className={`p-3 rounded-md border text-xs ${
                    routeResult.status === 'detour-active'
                      ? 'bg-blue-50 border-blue-200 text-slate-800'
                      : routeResult.status === 'no-route'
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {routeResult.status === 'detour-active'
                        ? 'Đã kích hoạt lộ trình đường vòng an toàn'
                        : routeResult.status === 'no-route'
                        ? 'Không có tuyến phù hợp tải trọng xe'
                        : 'Tuyến đường trực tiếp an toàn'}
                    </span>
                  </div>

                  {routeResult.blockedBridgeNames.length > 0 && (
                    <div className="mt-1.5 text-rose-700 font-medium">
                      Tránh cầu yếu/hạn chế: {routeResult.blockedBridgeNames.join(', ')}
                    </div>
                  )}

                  {routeResult.status !== 'no-route' && (
                    <>
                      <div className="mt-2 grid grid-cols-3 gap-2 font-mono tabular-nums pt-2 border-t border-slate-200/70">
                        <div>
                          <div className="text-[10px] text-slate-500">Quãng đường</div>
                          <div className="font-bold">{routeResult.recommendedDistanceKm} km</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">Chênh lệch</div>
                          <div className="font-bold">+{routeResult.detourDeltaKm} km</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">Thời gian</div>
                          <div className="font-bold">~{routeResult.estimatedMinutes} phút</div>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-200/70 space-y-1">
                        <div className="text-[11px] font-semibold text-slate-700">
                          Chỉ dẫn trục đường ({routeResult.recommendedSegments.length} đoạn):
                        </div>
                        {routeResult.recommendedSegments.map((seg, idx) => (
                          <div
                            key={seg.id}
                            className="flex items-start gap-1.5 text-[11px] text-slate-700"
                          >
                            <ArrowRight
                              className="w-3 h-3 mt-0.5 text-blue-700 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              {idx + 1}. {seg.name}{' '}
                              <span className="font-mono text-slate-500">
                                ({seg.distanceKm} km)
                              </span>
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {rightTab === 'alerts' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    Cảnh báo gửi đơn vị quản lý
                  </h2>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {alerts.length} bản ghi
                  </span>
                </div>

                {alerts.length === 0 ? (
                  <div className="p-6 text-center border border-slate-200 rounded-md bg-slate-50 text-xs text-slate-600">
                    Chưa có cảnh báo bất thường nào được ghi nhận.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {alerts.map((alt) => (
                      <div
                        key={alt.id}
                        className={`p-3 rounded-md border text-xs ${
                          alt.acknowledged
                            ? 'bg-slate-50 border-slate-200 text-slate-600'
                            : alt.status === 'anomaly'
                            ? 'bg-rose-50/70 border-rose-200 text-slate-900'
                            : 'bg-amber-50/70 border-amber-200 text-slate-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {alt.bridgeName}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {alt.timestamp}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-slate-600 tabular-nums">
                          <Radio className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>
                            {alt.nodeCode} · {alt.payloadBytes}B · {alt.inferenceLatencyMs}ms
                          </span>
                        </div>
                        <p className="mt-1.5 leading-relaxed">{alt.summary}</p>
                        <div className="mt-2 pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-blue-800 font-medium">
                            {alt.detourSummary}
                          </span>
                          {!alt.acknowledged ? (
                            <button
                              type="button"
                              onClick={() => onAcknowledgeAlert(alt.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 text-white text-[11px] font-medium hover:bg-slate-800 whitespace-nowrap shrink-0"
                            >
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>Tiếp nhận</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium shrink-0">
                              <AlertTriangle className="w-3 h-3 hidden" aria-hidden="true" />
                              Đã điều phối
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
