import React from 'react';

const ABNT_COLORS = [
  { num: 1, name: 'Verde', hex: '#22c55e', text: '#052e16' },
  { num: 2, name: 'Amarelo', hex: '#eab308', text: '#422006' },
  { num: 3, name: 'Branco', hex: '#f8fafc', text: '#0f172a' },
  { num: 4, name: 'Azul', hex: '#3b82f6', text: '#eff6ff' },
  { num: 5, name: 'Vermelho', hex: '#ef4444', text: '#fef2f2' },
  { num: 6, name: 'Violeta', hex: '#a855f7', text: '#faf5ff' },
  { num: 7, name: 'Marrom', hex: '#92400e', text: '#fef3c7' },
  { num: 8, name: 'Rosa', hex: '#f472b6', text: '#500724' },
  { num: 9, name: 'Preto', hex: '#1e293b', text: '#f8fafc' },
  { num: 10, name: 'Cinza', hex: '#94a3b8', text: '#0f172a' },
  { num: 11, name: 'Laranja', hex: '#f97316', text: '#431407' },
  { num: 12, name: 'Aqua', hex: '#06b6d4', text: '#083344' },
];

const SPLITTER_LOSS = {
  '1:2': 3.7,
  '1:4': 7.3,
  '1:8': 10.5,
  '1:16': 13.8,
  '1:32': 17.2,
  'NENHUM': 0,
};

export default function BoxInspectorDrawer({ box, role, onClose, onUpdateBox }) {
  if (!box || typeof box !== 'object') return null;

  try {
    const roleUpper = String(role || 'FUNCIONARIO').toUpperCase();
    const canEdit = roleUpper === 'MASTER' || roleUpper === 'CHEFE';

    const fiberNum = Math.min(12, Math.max(1, Number(box.fiberNumber) || 1));
    const abnt = ABNT_COLORS[fiberNum - 1] || ABNT_COLORS[0];
    const boxType = String(box.type || 'CTO').toUpperCase();
    const splitter = String(box.splitter || (boxType === 'CTO' ? '1:16' : 'NENHUM'));
    const txPower = Number.isFinite(Number(box.txPowerDbm)) ? Number(box.txPowerDbm) : 3.0;
    const distanceKm = Number.isFinite(Number(box.distanceKm)) ? Number(box.distanceKm) : 1.2;
    const splices = Number.isFinite(Number(box.splices)) ? Number(box.splices) : 2;
    const splitterDb = SPLITTER_LOSS[splitter] ?? 0;

    const totalLoss = Number((distanceKm * 0.35 + splices * 0.1 + splitterDb + 0.5).toFixed(2));
    const rxDbm = Number((txPower - totalLoss).toFixed(2));

    const signalColor = rxDbm >= -23 ? '#22c55e' : rxDbm >= -26 ? '#eab308' : '#ef4444';
    const signalLabel = rxDbm >= -23 ? 'Sinal Ótimo' : rxDbm >= -26 ? 'Atenção (Limite)' : 'Crítico (Fora de Padrão)';

    const capacity = Number(box.capacity) > 0 ? Number(box.capacity) : 16;
    const usedPorts = Math.min(capacity, Math.max(0, Number(box.usedPorts) || 0));
    const freePorts = Math.max(0, capacity - usedPorts);

    const changeUsedPorts = (delta) => {
      if (!canEdit || typeof onUpdateBox !== 'function') return;
      const nextUsed = Math.min(capacity, Math.max(0, usedPorts + delta));
      onUpdateBox({
        ...box,
        usedPorts: nextUsed,
        freePorts: Math.max(0, capacity - nextUsed),
      });
    };

    const lat = Number.isFinite(Number(box.lat)) ? Number(box.lat) : -6.065;
    const lng = Number.isFinite(Number(box.lng)) ? Number(box.lng) : -49.899;
    const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

    return (
      <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 10, padding: 12, marginBottom: 12, color: '#f8fafc', fontSize: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div>
            <span style={{ background: boxType === 'CTO' ? '#0284c7' : '#7c3aed', color: '#fff', padding: '2px 7px', borderRadius: 5, fontWeight: 700, fontSize: 11, marginRight: 6 }}>
              {boxType}
            </span>
            <strong style={{ fontSize: 14 }}>{String(box.code || box.id || 'CAIXA')}</strong>
          </div>
          {typeof onClose === 'function' && (
            <button
              type="button"
              onClick={onClose}
              style={{ background: 'transparent', border: '1px solid #475569', color: '#cbd5e1', borderRadius: 5, padding: '2px 7px', cursor: 'pointer' }}
            >
              Fechar
            </button>
          )}
        </div>

        {box.notes && (
          <div style={{ color: '#94a3b8', marginBottom: 10, fontSize: 11 }}>
            {String(box.notes)}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
          <div style={{ background: '#1e293b', padding: 8, borderRadius: 7 }}>
            <div style={{ color: '#94a3b8', fontSize: 10, textTransform: 'uppercase' }}>Fibra ABNT & Splitter</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <span style={{ background: abnt.hex, color: abnt.text, padding: '2px 7px', borderRadius: 4, fontWeight: 700, fontSize: 11 }}>
                #{abnt.num} {abnt.name}
              </span>
              <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{splitter}</span>
            </div>
          </div>

          <div style={{ background: '#1e293b', padding: 8, borderRadius: 7 }}>
            <div style={{ color: '#94a3b8', fontSize: 10, textTransform: 'uppercase' }}>Sinal Estimado</div>
            <div style={{ color: signalColor, fontWeight: 800, fontSize: 15, marginTop: 2 }}>
              {rxDbm} dBm
            </div>
            <div style={{ color: '#94a3b8', fontSize: 10 }}>
              Perda: {totalLoss} dB ({signalLabel})
            </div>
          </div>
        </div>

        {boxType === 'CTO' && (
          <div style={{ background: '#1e293b', padding: 8, borderRadius: 7, marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ color: '#94a3b8', fontSize: 10, textTransform: 'uppercase' }}>Portas CTO</div>
                <div style={{ marginTop: 2 }}>
                  <strong style={{ color: '#22c55e', fontSize: 14 }}>{freePorts} livres</strong>{' '}
                  <span style={{ color: '#94a3b8' }}>({usedPorts}/{capacity} ocupadas)</span>
                </div>
              </div>

              {canEdit && (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => changeUsedPorts(-1)}
                    style={{ background: '#0f172a', border: '1px solid #38bdf8', color: '#38bdf8', borderRadius: 5, padding: '4px 8px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    -1 Uso
                  </button>
                  <button
                    type="button"
                    onClick={() => changeUsedPorts(1)}
                    style={{ background: '#0f172a', border: '1px solid #22c55e', color: '#22c55e', borderRadius: 5, padding: '4px 8px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    +1 Uso
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'block',
            textAlign: 'center',
            background: '#0284c7',
            color: '#fff',
            textDecoration: 'none',
            padding: '7px 10px',
            borderRadius: 6,
            fontWeight: 700,
          }}
        >
          Abrir Rota no Google Maps
        </a>
      </div>
    );
  } catch (err) {
    return (
      <div style={{ padding: 10, background: '#450a0a', color: '#fecaca', borderRadius: 8, fontSize: 11 }}>
        Erro ao exibir ficha da caixa: {String(err?.message || err)}
      </div>
    );
  }
}
