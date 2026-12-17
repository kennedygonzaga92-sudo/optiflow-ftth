import React, { useState } from 'react';
import { extractFiberCount, estimateCableLossDb } from '../engine/ftthNetworkUtils';

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getCablePoints(cable) {
  const raw = cable?.points || cable?.coords || cable?.latlngs || [];
  return raw
    .map((pt) =>
      Array.isArray(pt)
        ? { lat: Number(pt[0]), lng: Number(pt[1]) }
        : { lat: Number(pt.lat), lng: Number(pt.lng) }
    )
    .filter((pt) => Number.isFinite(pt.lat) && Number.isFinite(pt.lng));
}

function pointAtDistance(points, targetMeters) {
  if (!points.length) return null;
  if (points.length === 1 || targetMeters <= 0) return points[0];
  let acc = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const seg = haversineMeters(points[i].lat, points[i].lng, points[i + 1].lat, points[i + 1].lng);
    if (acc + seg >= targetMeters) {
      const ratio = seg > 0 ? (targetMeters - acc) / seg : 0;
      return {
        lat: points[i].lat + (points[i + 1].lat - points[i].lat) * ratio,
        lng: points[i].lng + (points[i + 1].lng - points[i].lng) * ratio,
      };
    }
    acc += seg;
  }
  return points[points.length - 1];
}

export default function OtdrPanel({ cables = [], boxes = [], onHighlightBoxes }) {
  const [distance, setDistance] = useState('250');
  const [selectedCableId, setSelectedCableId] = useState('');
  const [result, setResult] = useState(null);
  const activeCable = cables.find((c) => String(c.id) === String(selectedCableId)) || cables[0];
  const activeFibers = activeCable ? (activeCable.fiberCount ?? extractFiberCount(activeCable.code || activeCable.name || '')) : null;
  const activeLossDb = activeCable ? (activeCable.estimatedLossDb ?? estimateCableLossDb(activeCable.meters || 350, activeFibers || 24)) : null;

  const handleSimulate = (e) => {
    e.preventDefault();
    const distMeters = Math.max(0, Number(distance) || 0);
    const cable = activeCable;

    if (!cable) {
      const fallback = boxes.filter((b) => b.type === 'CTO').map((b) => b.id);
      onHighlightBoxes?.(fallback);
      setResult({ count: fallback.length, faultPoint: null, cableName: 'Rede Ativa' });
      return;
    }

    const pts = getCablePoints(cable);
    const faultPoint = pointAtDistance(pts, distMeters);

    const impacted = boxes.filter((b) => {
      if (!faultPoint) return b.type === 'CTO';
      const distFromFault = haversineMeters(faultPoint.lat, faultPoint.lng, Number(b.lat), Number(b.lng));
      return distFromFault <= Math.max(350, distMeters * 0.6) && b.type === 'CTO';
    });

    const finalImpacted = impacted.length ? impacted : boxes.filter((b) => b.type === 'CTO');
    let pathMeters = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      pathMeters += haversineMeters(pts[i].lat, pts[i].lng, pts[i + 1].lat, pts[i + 1].lng);
    }
    const rawMeters = Number(cable.meters) || 0;
    const totalMeters = rawMeters > 0 ? Math.max(rawMeters, Math.round(pathMeters)) : Math.round(pathMeters);
    const maxLossDb = Number(activeLossDb) || 0;
    const rawPartialLoss = Number(estimateCableLossDb(distMeters || 0, activeFibers || 24)) || 0;
    const partialLossDb = maxLossDb > 0 ? Math.min(rawPartialLoss, maxLossDb) : rawPartialLoss;
    const ids = finalImpacted.map((b) => b.id);
    onHighlightBoxes?.(ids);
    setResult({
      count: ids.length,
      faultPoint,
      cableName: cable.code || cable.name || cable.id,
      totalMeters,
      exceedsLength: totalMeters > 0 && distMeters > totalMeters,
      partialLossDb,
      codes: finalImpacted.map((b) => b.code || b.id),
    });
  };

  const handleClear = () => {
    setResult(null);
    onHighlightBoxes?.([]);
  };

  return (
    <div style={{ padding: 10, borderBottom: '1px solid #1e293b', background: '#0b1220', color: '#f8fafc', fontSize: 12 }}>
      <div style={{ fontWeight: 800, color: '#f97316', fontSize: 11, marginBottom: 6, letterSpacing: 0.4 }}>
        SIMULADOR OTDR (FASE 5)
      </div>

      {cables.length > 0 && (
        <select
          value={selectedCableId}
          onChange={(e) => setSelectedCableId(e.target.value)}
          style={{ width: '100%', background: '#0f172a', border: '1px solid #334155', color: '#e2e8f0', borderRadius: 6, padding: '5px 8px', marginBottom: 6, fontSize: 11 }}
        >
          <option value="">Cabo Principal ({cables[0]?.code || cables[0]?.name || 'Auto'})</option>
          {cables.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code || c.name || c.id}
            </option>
          ))}
        </select>
      )}
      {activeCable && (
        <div style={{ color: '#94a3b8', fontSize: 11, marginBottom: 6 }}>
          Fibras: <b style={{ color: '#38bdf8' }}>{activeFibers}FO</b> · Perda est.: <b style={{ color: '#f59e0b' }}>{activeLossDb} dB</b>
        </div>
      )}

      <form onSubmit={handleSimulate} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <input
          type="number"
          min="0"
          step="10"
          value={distance}
          onChange={(e) => setDistance(e.target.value)}
          placeholder="Distância (m)"
          style={{ width: 95, background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', borderRadius: 6, padding: '5px 8px', fontSize: 12 }}
        />
        <button
          type="submit"
          style={{ background: '#ea580c', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 10px', fontWeight: 700, cursor: 'pointer' }}
        >
          Simular
        </button>
        <button
          type="button"
          onClick={handleClear}
          style={{ background: '#1e293b', color: '#cbd5e1', border: '1px solid #334155', borderRadius: 6, padding: '5px 9px', fontWeight: 600, cursor: 'pointer' }}
        >
          Limpar
        </button>
      </form>

      {result && (
        <div style={{ marginTop: 8, padding: 8, borderRadius: 6, background: '#450a0a', border: '1px solid #ef4444', color: '#fecaca', fontSize: 11 }}>
          <div>
            <strong>Evento em {distance}m</strong> ({result.cableName}) · Perda até o ponto: <strong>{result.partialLossDb} dB</strong>
          </div>
          {result.totalMeters > 0 && (
            <div style={{ marginTop: 2, color: result.exceedsLength ? '#fde047' : '#fecaca' }}>
              {result.exceedsLength
                ? `Atenção: ${distance}m passa do tamanho estimado do cabo (${result.totalMeters}m).`
                : `Comprimento estimado do cabo: ${result.totalMeters}m`}
            </div>
          )}
          <div style={{ marginTop: 2 }}>
            Caixas impactadas ({result.count}): <strong>{result.codes?.join(', ') || 'Nenhuma'}</strong>
          </div>
        </div>
      )}
    </div>
  );
}
