import React, { useState } from 'react';

export default function SmartCommandBar({
  role,
  boxes = [],
  poles = [],
  cables = [],
  orders = [],
  onLocateItem,
  onFilterFreePorts,
  onlyFreePorts,
  onExportJson,
  onExportKml,
  onLoadDemo,
  onQuickOrder,
}) {
  const [query, setQuery] = useState('');
  const roleUpper = String(role || 'FUNCIONARIO').toUpperCase();

  const ctos = boxes.filter((b) => b.type === 'CTO');
  const totalPorts = ctos.reduce((acc, b) => acc + (Number(b.capacity) || 16), 0);
  const usedPorts = ctos.reduce((acc, b) => acc + (Number(b.usedPorts) || 0), 0);
  const freePorts = Math.max(0, totalPorts - usedPorts);
  const openOrders = orders.filter((o) => o.status !== 'CONCLUIDA').length;

  const handleSearch = (e) => {
    e.preventDefault();
    const q = query.trim().toLowerCase();
    if (!q) return;
    const foundBox = boxes.find(
      (b) => String(b.code || '').toLowerCase().includes(q) || String(b.notes || '').toLowerCase().includes(q)
    );
    if (foundBox) {
      onLocateItem?.(foundBox);
      return;
    }
    const foundPole = poles.find((p) => String(p.code || '').toLowerCase().includes(q));
    if (foundPole) onLocateItem?.(foundPole);
  };

  return (
    <div style={{ background: '#0b1220', borderBottom: '1px solid #1e293b', padding: '8px 14px', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar CTO, CEO ou Poste..."
          style={{ background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', borderRadius: 6, padding: '5px 10px', width: 210, fontSize: 12 }}
        />
        <button type="submit" style={{ background: '#0284c7', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 10px', fontWeight: 700, cursor: 'pointer' }}>
          Ir
        </button>
      </form>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', color: '#cbd5e1', flexWrap: 'wrap' }}>
        <span>Postes: <b style={{ color: '#38bdf8' }}>{poles.length}</b></span>
        <span>Caixas: <b style={{ color: '#a855f7' }}>{boxes.length}</b></span>
        <span>Cabos: <b style={{ color: '#f59e0b' }}>{cables.length}</b></span>
        <span>Portas Livres: <b style={{ color: '#22c55e' }}>{freePorts}/{totalPorts}</b></span>
        <span>OS Abertas: <b style={{ color: '#fb7185' }}>{openOrders}</b></span>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={onFilterFreePorts}
          style={{
            padding: '5px 10px',
            borderRadius: 6,
            border: '1px solid #16a34a',
            background: onlyFreePorts ? '#15803d' : '#0f172a',
            color: '#dcfce7',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {onlyFreePorts ? 'Mostrando CTO Livre' : 'Só CTO Livre'}
        </button>

        <button
          type="button"
          onClick={onLoadDemo}
          style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #f59e0b', background: '#0f172a', color: '#fbbf24', fontWeight: 700, cursor: 'pointer' }}
        >
          Carregar Demo
        </button>

        <button
          type="button"
          onClick={onExportKml}
          style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #a855f7', background: '#0f172a', color: '#d8b4fe', fontWeight: 700, cursor: 'pointer' }}
        >
          Exportar KML
        </button>

        {(roleUpper === 'CHEFE' || roleUpper === 'MASTER') && (
          <button
            type="button"
            onClick={onQuickOrder}
            style={{ padding: '5px 10px', borderRadius: 6, border: 'none', background: '#7c3aed', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
          >
            + Nova OS Campo
          </button>
        )}

        {roleUpper === 'MASTER' && (
          <button
            type="button"
            onClick={onExportJson}
            style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #38bdf8', background: '#0f172a', color: '#38bdf8', fontWeight: 700, cursor: 'pointer' }}
          >
            Backup JSON
          </button>
        )}
      </div>
    </div>
  );
}
