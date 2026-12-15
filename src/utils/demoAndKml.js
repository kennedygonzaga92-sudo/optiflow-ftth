export function buildDemoNetwork(folderId = 'default') {
  const baseLat = -6.067;
  const baseLng = -49.902;

  const poles = [
    { id: 'p-demo-1', folderId, code: 'PST-001', lat: baseLat, lng: baseLng, status: 'EXECUCAO' },
    { id: 'p-demo-2', folderId, code: 'PST-002', lat: baseLat + 0.0014, lng: baseLng + 0.0018, status: 'EXECUCAO' },
    { id: 'p-demo-3', folderId, code: 'PST-003', lat: baseLat + 0.0028, lng: baseLng + 0.0036, status: 'EXECUCAO' },
    { id: 'p-demo-4', folderId, code: 'PST-004', lat: baseLat + 0.0041, lng: baseLng + 0.0052, status: 'PROJETO' },
  ];

  const boxes = [
    {
      id: 'b-demo-ceo1',
      folderId,
      code: 'CEO-01',
      type: 'CEO',
      lat: baseLat + 0.0005,
      lng: baseLng + 0.0007,
      fiberNumber: 1,
      splitter: '1:8',
      txPowerDbm: 7,
      distanceKm: 0.4,
      fusionCount: 2,
      capacity: 24,
      usedPorts: 8,
      status: 'EXECUCAO',
      notes: 'Emenda tronco alimentador - Parauapebas',
    },
    {
      id: 'b-demo-cto1',
      folderId,
      code: 'CTO-01',
      type: 'CTO',
      lat: baseLat + 0.0019,
      lng: baseLng + 0.0024,
      fiberNumber: 2,
      splitter: '1:16',
      txPowerDbm: 7,
      distanceKm: 0.9,
      fusionCount: 3,
      capacity: 16,
      usedPorts: 12,
      status: 'EXECUCAO',
      notes: 'Atendimento Rua Principal (4 portas livres)',
    },
    {
      id: 'b-demo-cto2',
      folderId,
      code: 'CTO-02',
      type: 'CTO',
      lat: baseLat + 0.0034,
      lng: baseLng + 0.0043,
      fiberNumber: 3,
      splitter: '1:16',
      txPowerDbm: 7,
      distanceKm: 1.5,
      fusionCount: 4,
      capacity: 16,
      usedPorts: 16,
      status: 'EXECUCAO',
      notes: 'CTO lotada - avaliar expansão',
    },
    {
      id: 'b-demo-cto3',
      folderId,
      code: 'CTO-03',
      type: 'CTO',
      lat: baseLat + 0.0045,
      lng: baseLng + 0.0058,
      fiberNumber: 4,
      splitter: '1:8',
      txPowerDbm: 7,
      distanceKm: 2.1,
      fusionCount: 3,
      capacity: 8,
      usedPorts: 2,
      status: 'PROJETO',
      notes: 'Nova derivação planejada (6 portas livres)',
    },
  ];

  const cables = [
    {
      id: 'c-demo-1',
      folderId,
      code: 'CABO-AS80-12F',
      lengthMeters: 650,
      color: '#f59e0b',
      status: 'EXECUCAO',
      points: [
        [poles[0].lat, poles[0].lng],
        [boxes[0].lat, boxes[0].lng],
        [poles[1].lat, poles[1].lng],
        [boxes[1].lat, boxes[1].lng],
      ],
    },
    {
      id: 'c-demo-2',
      folderId,
      code: 'CABO-AS80-06F',
      lengthMeters: 820,
      color: '#38bdf8',
      status: 'EXECUCAO',
      points: [
        [boxes[1].lat, boxes[1].lng],
        [poles[2].lat, poles[2].lng],
        [boxes[2].lat, boxes[2].lng],
        [poles[3].lat, poles[3].lng],
        [boxes[3].lat, boxes[3].lng],
      ],
    },
  ];

  return { poles, boxes, cables };
}

export function exportNetworkToKml(poles = [], boxes = [], cables = []) {
  const esc = (str = '') =>
    String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const polePlacemarks = poles
    .filter((p) => typeof p.lat === 'number' && typeof p.lng === 'number')
    .map(
      (p) => `<Placemark><name>${esc(p.code || 'Poste')}</name><Point><coordinates>${p.lng},${p.lat},0</coordinates></Point></Placemark>`
    )
    .join('\n');

  const boxPlacemarks = boxes
    .filter((b) => typeof b.lat === 'number' && typeof b.lng === 'number')
    .map(
      (b) => `<Placemark><name>${esc(b.code)} [${esc(b.type)}]</name><description>${esc(b.notes || '')}</description><Point><coordinates>${b.lng},${b.lat},0</coordinates></Point></Placemark>`
    )
    .join('\n');

  const cablePlacemarks = cables
    .map((c) => {
      const pts = c.coords || c.points || [];
      if (pts.length < 2) return '';
      const coordsStr = pts.map((pt) => `${pt[1]},${pt[0]},0`).join(' ');
      return `<Placemark><name>${esc(c.code || 'Cabo')}</name><LineString><coordinates>${coordsStr}</coordinates></LineString></Placemark>`;
    })
    .filter(Boolean)
    .join('\n');

  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>OptiFlow FTTH Export</name>
    <Folder><name>Postes</name>${polePlacemarks}</Folder>
    <Folder><name>Caixas CTO/CEO</name>${boxPlacemarks}</Folder>
    <Folder><name>Cabos Opticos</name>${cablePlacemarks}</Folder>
  </Document>
</kml>`;

  const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'optiflow-ftth-rede.kml';
  a.click();
}
