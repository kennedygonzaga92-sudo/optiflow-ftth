import JSZip from 'jszip';
import { kml } from '@tmcw/togeojson';

export function calcMeters(coords = []) {
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const [a1, o1] = coords[i];
    const [a2, o2] = coords[i + 1];
    const R = 6371000;
    const p1 = (a1 * Math.PI) / 180;
    const p2 = (a2 * Math.PI) / 180;
    const dp = ((a2 - a1) * Math.PI) / 180;
    const dl = ((o2 - o1) * Math.PI) / 180;
    const x = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    total += R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }
  return Math.round(total);
}

export async function parseKmlOrKmz(file, folderId, status) {
  let xml = '';
  if (file.name.toLowerCase().endsWith('.kmz')) {
    const zip = await JSZip.loadAsync(file);
    const kmlName = Object.keys(zip.files).find((n) => n.toLowerCase().endsWith('.kml'));
    if (!kmlName) throw new Error('KMZ sem arquivo KML interno.');
    xml = await zip.files[kmlName].async('text');
  } else {
    xml = await file.text();
  }
  const geo = kml(new DOMParser().parseFromString(xml, 'text/xml'));
  const importedPoles = [];
  const importedCables = [];
  (geo.features || []).forEach((f, i) => {
    const g = f.geometry;
    if (!g) return;
    if (g.type === 'Point') {
      const [lng, lat] = g.coordinates;
      importedPoles.push({ id: `kml-p-${Date.now()}-${i}`, folderId, code: f.properties?.name || `PST-KML-${i + 1}`, lat, lng, status });
    } else if (g.type === 'LineString') {
      const coords = g.coordinates.map(([lng, lat]) => [lat, lng]);
      importedCables.push({ id: `kml-c-${Date.now()}-${i}`, folderId, code: f.properties?.name || `CABO-KML-${i + 1}`, coords, meters: calcMeters(coords), status });
    }
  });
  return { importedPoles, importedCables };
}
