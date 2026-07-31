/**
 * Historical track-outline fallback: OpenF1's free REST API. F1's own stream
 * doesn't always broadcast Position.z during live sessions, so this fills in
 * an outline from the latest completed session when live data is thin.
 * Returns [] (not throws) on any failure — the outline is a nice-to-have.
 */
export async function fetchOpenF1TrackOutline(): Promise<[number, number][]> {
  try {
    const res = await fetch('https://api.openf1.org/v1/location?session_key=latest&driver_number=1');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return [];

    const points: [number, number][] = [];
    // Sample every 8th point to keep things lightweight.
    for (let i = 0; i < data.length; i += 8) {
      const pt = data[i];
      if (pt.x != null && pt.y != null) points.push([pt.x, pt.y]);
    }
    return points;
  } catch {
    return [];
  }
}
