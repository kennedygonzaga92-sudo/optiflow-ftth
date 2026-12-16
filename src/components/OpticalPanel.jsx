import React, { useMemo, useState } from 'react';
import { calcOpticalPowerDbm, classifySignal, getFiberAbnt, SPLITTER_LOSS_DB } from '../engine/opticalEngine';

export default function OpticalPanel({ box, cables }) {
  const [fiberNum, setFiberNum] = useState(1);
  const [splitter, setSplitter] = useState('1:8');
  const [fusions, setFusions] = useState(2);
  const [oltTx, setOltTx] = useState(3.0);

  const totalMeters = useMemo(
    () => cables.reduce((acc, c) => acc + Number(c.meters || 350), 0) || 400,
    [cables]
  );

  const abnt = getFiberAbnt(fiberNum);
  const rxDbm = calcOpticalPowerDbm({ oltTxDbm: oltTx, meters: totalMeters, splitterRatio: splitter, fusionCount: fusions });
  const status = classifySignal(rxDbm);

  return (
    <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #1e293b', fontSize: 12 }}>
      <div style={{ fontWeight: 700, color: '#38bdf8', marginBottom: 6 }}>ENGENHARIA OPTICA (FASE 4)</div>
      <div style={{ color: '#94a3b8', marginBottom: 8, lineHeight: 1.4 }}>
        <div>Município: <b style={{ color: '#e2e8f0' }}>{box?.municipality || cables?.[0]?.municipality || 'Rede Regional'}</b></div>
        {box?.type === 'CTO' && (
          <div>Portas CTO: <b style={{ color: '#22c55e' }}>{box?.freePorts ?? 0} livres</b> / {box?.capacity ?? 16} cap.</div>
        )}
        <div>Extensão trecho: <b style={{ color: '#f59e0b' }}>{totalMeters} m</b></div>
      </div>
      <div style={{ marginBottom: 8 }}>
        <label style={{ color: '#94a3b8', display: 'block', marginBottom: 4 }}>Fibra (ABNT 1-12)</label>
        <input type='number' min={1} max={144} value={fiberNum} onChange={(e) => setFiberNum(e.target.value)} style={{ width: '100%', padding: 6, borderRadius: 6, border: '1px solid #334155', background: '#020617', color: '#fff' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
          <span style={{ width: 12, height: 12, borderRadius: '50%', background: abnt.hex, border: '1px solid #64748b', display: 'inline-block' }} />
          <span>FO #{fiberNum} — {abnt.color}</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
        <div>
          <label style={{ color: '#94a3b8', display: 'block', marginBottom: 4 }}>Splitter</label>
          <select value={splitter} onChange={(e) => setSplitter(e.target.value)} style={{ width: '100%', padding: 6, borderRadius: 6, border: '1px solid #334155', background: '#020617', color: '#fff' }}>
            {Object.keys(SPLITTER_LOSS_DB).map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </div>
        <div>
          <label style={{ color: '#94a3b8', display: 'block', marginBottom: 4 }}>Fusoes</label>
          <input type='number' min={0} max={20} value={fusions} onChange={(e) => setFusions(e.target.value)} style={{ width: '100%', padding: 6, borderRadius: 6, border: '1px solid #334155', background: '#020617', color: '#fff' }} />
        </div>
      </div>

      <div style={{ marginBottom: 8 }}>
        <label style={{ color: '#94a3b8', display: 'block', marginBottom: 4 }}>TX OLT (dBm)</label>
        <input type='number' step='0.5' value={oltTx} onChange={(e) => setOltTx(e.target.value)} style={{ width: '100%', padding: 6, borderRadius: 6, border: '1px solid #334155', background: '#020617', color: '#fff' }} />
      </div>

      <div style={{ background: '#020617', border: '1px solid #334155', borderRadius: 8, padding: 8 }}>
        <div style={{ color: '#94a3b8' }}>Distancia base: <b>{totalMeters} m</b> • {box?.code || 'Caixa'}</div>
        <div style={{ marginTop: 4, fontSize: 13 }}>
          Potencia Estimada: <b style={{ color: status.color }}>{rxDbm} dBm</b> ({status.label})
        </div>
      </div>
    </div>
  );
}
