const routeGeometryCache = new Map<string, [number, number][]>();

/**
 * Snap a sequence of [lat, lng] GIS waypoints to real Hanoi streets via OSRM.
 * Falls back cleanly to the input waypoints if the network request fails.
 */
export async function snapWaypointsToRoads(
  waypoints: [number, number][],
  signal?: AbortSignal
): Promise<[number, number][]> {
  if (waypoints.length < 2) return waypoints;

  // Deduplicate adjacent identical coordinates
  const deduped: [number, number][] = [];
  for (const pt of waypoints) {
    const prev = deduped[deduped.length - 1];
    if (!prev || Math.abs(prev[0] - pt[0]) > 1e-5 || Math.abs(prev[1] - pt[1]) > 1e-5) {
      deduped.push(pt);
    }
  }
  if (deduped.length < 2) return waypoints;

  // Subsample if too many intermediate vertices while keeping start, end, and bridge midpoints
  let sampled = deduped;
  if (deduped.length > 22) {
    sampled = deduped.filter((_, idx) => idx === 0 || idx === deduped.length - 1 || idx % 2 === 0);
  }

  const key = sampled.map(([lat, lng]) => `${lat.toFixed(4)},${lng.toFixed(4)}`).join(';');
  const cached = routeGeometryCache.get(key);
  if (cached) return cached;

  const coordString = sampled.map(([lat, lng]) => `${lng},${lat}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`;

  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return waypoints;
    const data = (await res.json()) as {
      code?: string;
      routes?: Array<{ geometry?: { coordinates?: [number, number][] } }>;
    };
    const coords = data.routes?.[0]?.geometry?.coordinates;
    if (!coords || coords.length < 2) return waypoints;

    // GeoJSON returns [lng, lat] -> convert to Leaflet [lat, lng]
    const leafletCoords: [number, number][] = coords.map(([lng, lat]) => [lat, lng]);
    routeGeometryCache.set(key, leafletCoords);
    return leafletCoords;
  } catch {
    return waypoints;
  }
}
