export function inferMunicipality(item = {}, folderName = '') {
  const txt = `${item.code || ''} ${item.sourceFile || ''} ${folderName || ''}`.toUpperCase();
  if (txt.includes('PINHAL')) return 'Santo Antônio do Pinhal - SP';
  if (txt.includes('TAUBATE') || txt.includes('TAUBATÉ')) return 'Taubaté - SP';
  return 'Rede Regional';
}

export function extractFiberCount(code = '', fallback = 24) {
  const m = String(code).match(/\b(12|24|36|48|72|96|144)\s*(FO|F)?\b/i);
  return m ? Number(m[1]) : fallback;
}

export function estimateCableLossDb(meters = 0, fiberCount = 24) {
  const km = Number(meters || 0) / 1000;
  const spliceAllowance = fiberCount >= 48 ? 0.45 : 0.25;
  return Number((km * 0.35 + spliceAllowance).toFixed(2));
}

export function summarizeNetwork({ folders = [], poles = [], boxes = [], cables = [] }) {
  const folderMap = new Map(folders.map((f) => [f.id, f]));
  const totalMeters = cables.reduce((acc, c) => acc + Number(c.meters || 0), 0);
  const ctos = boxes.filter((b) => b.type === 'CTO');
  const ceos = boxes.filter((b) => b.type === 'CEO');
  const totalCapacity = ctos.reduce((acc, b) => acc + Number(b.capacity || 16), 0);
  const freePorts = ctos.reduce((acc, b) => acc + Number(b.freePorts ?? 0), 0);

  const byMunicipality = {};
  const addMun = (mun, key, val = 1) => {
    if (!byMunicipality[mun]) {
      byMunicipality[mun] = { poles: 0, boxes: 0, ctos: 0, ceos: 0, cables: 0, meters: 0 };
    }
    byMunicipality[mun][key] += val;
  };

  for (const p of poles) {
    addMun(p.municipality || inferMunicipality(p, folderMap.get(p.folderId)?.name), 'poles', 1);
  }
  for (const b of boxes) {
    const mun = b.municipality || inferMunicipality(b, folderMap.get(b.folderId)?.name);
    addMun(mun, 'boxes', 1);
    if (b.type === 'CTO') addMun(mun, 'ctos', 1);
    if (b.type === 'CEO') addMun(mun, 'ceos', 1);
  }
  for (const c of cables) {
    const mun = c.municipality || inferMunicipality(c, folderMap.get(c.folderId)?.name);
    addMun(mun, 'cables', 1);
    addMun(mun, 'meters', Number(c.meters || 0));
  }

  return {
    polesCount: poles.length,
    boxesCount: boxes.length,
    ctosCount: ctos.length,
    ceosCount: ceos.length,
    cablesCount: cables.length,
    totalMeters,
    totalKm: Number((totalMeters / 1000).toFixed(2)),
    totalCapacity,
    freePorts,
    byMunicipality,
  };
}

export function filterNetworkByMunicipality({ folders = [], poles = [], boxes = [], cables = [] }, municipality = 'ALL') {
  if (!municipality || municipality === 'ALL') {
    return { poles, boxes, cables };
  }
  const folderMap = new Map(folders.map((f) => [f.id, f]));
  const match = (item) => {
    const mun = item.municipality || inferMunicipality(item, folderMap.get(item.folderId)?.name);
    return mun === municipality;
  };
  return {
    poles: poles.filter(match),
    boxes: boxes.filter(match),
    cables: cables.filter(match),
  };
}

export function summarizeFilteredSlice({ poles = [], boxes = [], cables = [] }) {
  const totalMeters = cables.reduce((acc, c) => acc + Number(c.meters || 0), 0);
  const ctos = boxes.filter((b) => b.type === 'CTO');
  const freePorts = ctos.reduce((acc, b) => acc + Math.max(0, Number(b.freePorts ?? ((Number(b.capacity) || 16) - (Number(b.usedPorts ?? b.used_ports) || 0)))), 0);
  return {
    polesCount: poles.length,
    boxesCount: boxes.length,
    ctosCount: ctos.length,
    cablesCount: cables.length,
    totalMeters,
    totalKm: Number((totalMeters / 1000).toFixed(2)),
    freePorts,
  };
}
