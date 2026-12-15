import React, { useState } from 'react';

export default function FieldOpsDrawer({
  role,
  orders = [],
  boxes = [],
  onCreateOrder,
  onCompleteOrder,
  onFocusBox,
}) {
  const [title, setTitle] = useState('');
  const [boxId, setBoxId] = useState('');
  const roleUpper = String(role || 'FUNCIONARIO').toUpperCase();
  const canCreate = roleUpper === 'CHEFE' || roleUpper === 'MASTER';

  const handleAdd = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const targetBox = boxes.find((b) => String(b.id) === String(boxId)) || boxes[0] || null;
    onCreateOrder?.({
      id: Date.now(),
      title: title.trim(),
      boxId: targetBox?.id || null,
      boxCode: targetBox?.code || 'Geral',
      lat: targetBox?.lat ?? -6.067,
      lng: targetBox?.lng ?? -49.902,
      status: 'ABERTA',
      createdAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    });
    setTitle('');
  };

  return (
    <div style={{ background: '#0f172a', borderTop: '1px solid #1e293b', padding: 10, fontSize: 12, color: '#e2e8f0' }}>
      <div style={{ fontWeight: 700, color: '#38bdf8', marginBottom: 6 }}>
        ORDENS DE SERVIÇO DE CAMPO ({orders.filter((o) => o.status !== 'CONCLUIDA').length} abertas)
      </div>

      {canCreate && (
        <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 8 }}>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex: Ativar cliente Rua 4 / Fusão CEO-02"
            style={{ background: '#020617', border: '1px solid #334155', color: '#f8fafc', borderRadius: 6, padding: '6px 8px', fontSize: 12 }}
          />
          <div style={{ display: 'flex', gap: 6 }}>
            <select
              value={boxId}
              onChange={(e) => setBoxId(e.target.value)}
              style={{ flex: 1, background: '#020617', border: '1px solid #334155', color: '#cbd5e1', borderRadius: 6, padding: '5px 6px', fontSize: 11 }}
            >
              <option value="">Selecionar Caixa CTO/CEO...</option>
              {boxes.map((b) => (
                <option key={b.id} value={b.id}>{b.code} [{b.type}]</option>
              ))}
            </select>
            <button type="submit" style={{ background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 10px', fontWeight: 700, cursor: 'pointer' }}>
              Enviar
            </button>
          </div>
        </form>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 170, overflowY: 'auto' }}>
        {orders.length === 0 && <div style={{ color: '#64748b' }}>Nenhuma OS registrada nesta pasta.</div>}
        {orders.map((o) => (
          <div key={o.id} style={{ background: '#020617', border: '1px solid #1e293b', borderRadius: 6, padding: 7 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b style={{ color: o.status === 'CONCLUIDA' ? '#22c55e' : '#f8fafc' }}>{o.title}</b>
              <span style={{ fontSize: 10, color: '#94a3b8' }}>{o.createdAt}</span>
            </div>
            <div style={{ color: '#94a3b8', fontSize: 11, margin: '3px 0' }}>Caixa: {o.boxCode} • Status: {o.status}</div>
            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
              <button
                type="button"
                onClick={() => onFocusBox?.({ lat: o.lat, lng: o.lng })}
                style={{ background: '#1e293b', color: '#38bdf8', border: 'none', borderRadius: 4, padding: '3px 7px', fontSize: 11, cursor: 'pointer' }}
              >
                Ver Mapa
              </button>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}`}
                target="_blank"
                rel="noreferrer"
                style={{ background: '#0369a1', color: '#fff', textDecoration: 'none', borderRadius: 4, padding: '3px 7px', fontSize: 11, fontWeight: 600 }}
              >
                Rota Maps
              </a>
              {o.status !== 'CONCLUIDA' && (
                <button
                  type="button"
                  onClick={() => onCompleteOrder?.(o.id)}
                  style={{ background: '#15803d', color: '#fff', border: 'none', borderRadius: 4, padding: '3px 7px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                >
                  Concluir
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
