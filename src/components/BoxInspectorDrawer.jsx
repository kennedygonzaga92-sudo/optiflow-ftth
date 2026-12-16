import React, { useEffect, useState } from 'react';
import { fetchSubscribersPaged, updateBoxUsedPorts, upsertSubscriber } from '../services/ftthService';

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

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function BoxInspectorDrawer({ box, role, onClose, onUpdateBox, subscriberRevision = 0 }) {
  const [subsState, setSubsState] = useState({
    items: [],
    totalCount: 0,
    page: 1,
    totalPages: 1,
    loading: false,
    error: null,
  });
  const [subForm, setSubForm] = useState({
    full_name: '',
    port_number: '',
    plan_name: '',
    onu_serial: '',
    status: 'ATIVO',
  });
  const [savingSub, setSavingSub] = useState(false);
  const [subFeedback, setSubFeedback] = useState(null);
  const [savingPorts, setSavingPorts] = useState(false);

  const isValidBoxId = Boolean(box?.id && UUID_REGEX.test(String(box.id)));

  useEffect(() => {
    if (!isValidBoxId) return undefined;
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return;
      setSubsState((prev) => ({ ...prev, loading: true, error: null }));
    });

    fetchSubscribersPaged({ ctoBoxId: box.id, page: subsState.page, pageSize: 20 })
      .then((res) => {
        if (!active) return;
        setSubsState({
          items: res.items,
          totalCount: res.totalCount,
          page: res.page,
          totalPages: res.totalPages,
          loading: false,
          error: null,
        });
      })
      .catch((err) => {
        if (!active) return;
        setSubsState((prev) => ({
          ...prev,
          loading: false,
          error: err?.message || 'Erro ao carregar assinantes',
        }));
      });

    return () => {
      active = false;
    };
  }, [box?.id, isValidBoxId, subsState.page, subscriberRevision]);

  if (!box || typeof box !== 'object') return null;

  {
    const roleUpper = String(role || 'FUNCIONARIO').toUpperCase();
    const canEdit = roleUpper === 'MASTER' || roleUpper === 'CHEFE';

    const fiberNum = Math.min(12, Math.max(1, Number(box.fiberNumber) || 1));
    const abnt = ABNT_COLORS[fiberNum - 1] || ABNT_COLORS[0];
    const boxType = String(box.type || box.box_type || 'CTO').toUpperCase();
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
    const usedPorts = Math.min(capacity, Math.max(0, Number(box.usedPorts ?? box.used_ports) || 0));
    const freePorts = Math.max(0, capacity - usedPorts);

    const changeUsedPorts = async (delta) => {
      if (!canEdit || savingPorts) return;
      const nextUsed = Math.min(capacity, Math.max(0, usedPorts + delta));
      const updatedLocal = {
        ...box,
        usedPorts: nextUsed,
        used_ports: nextUsed,
        freePorts: Math.max(0, capacity - nextUsed),
      };

      if (typeof onUpdateBox === 'function') {
        onUpdateBox(updatedLocal);
      }

      if (box?.id && UUID_REGEX.test(String(box.id))) {
        setSavingPorts(true);
        try {
          const saved = await updateBoxUsedPorts(box.id, nextUsed);
          if (saved && typeof onUpdateBox === 'function') {
            onUpdateBox({
              ...updatedLocal,
              ...saved,
              freePorts: Math.max(0, capacity - (saved.usedPorts ?? nextUsed)),
            });
          }
        } catch (err) {
          console.error('[OptiFlow FTTH] Falha ao salvar portas no Supabase:', err);
        } finally {
          setSavingPorts(false);
        }
      }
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
                    disabled={savingPorts}
                    onClick={() => changeUsedPorts(-1)}
                    style={{ background: '#0f172a', border: '1px solid #38bdf8', color: '#38bdf8', borderRadius: 5, padding: '4px 8px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    -1 Uso
                  </button>
                  <button
                    type="button"
                    disabled={savingPorts}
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

        <div style={{ background: '#1e293b', padding: 8, borderRadius: 7, marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ color: '#94a3b8', fontSize: 10, textTransform: 'uppercase', fontWeight: 700 }}>
              Assinantes na Caixa ({subsState.totalCount})
            </span>
            {subsState.loading && <span style={{ color: '#38bdf8', fontSize: 10 }}>Carregando...</span>}
          </div>

          {subsState.error && (
            <div style={{ color: '#fca5a5', fontSize: 11, marginBottom: 4 }}>{subsState.error}</div>
          )}

          {!isValidBoxId || (!subsState.loading && subsState.items.length === 0) ? (
            <div style={{ color: '#94a3b8', fontSize: 11 }}>Nenhum assinante vinculado no banco.</div>
          ) : (
            <div style={{ maxHeight: 150, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {subsState.items.map((sub) => (
                <div
                  key={sub.id}
                  style={{
                    background: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: 5,
                    padding: '5px 7px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 11,
                  }}
                >
                  <div>
                    <strong style={{ color: '#f8fafc' }}>{sub.full_name}</strong>
                    <div style={{ color: '#94a3b8', fontSize: 10 }}>
                      {sub.port_number ? `Porta ${sub.port_number}` : 'Sem porta'} • {sub.onu_serial || 'Sem ONU'}
                    </div>
                  </div>
                  <span style={{ color: '#38bdf8', fontSize: 10, fontWeight: 700 }}>{sub.status || 'ATIVO'}</span>
                </div>
              ))}
            </div>
          )}

          {subsState.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, fontSize: 11 }}>
              <button
                type="button"
                disabled={subsState.page <= 1 || subsState.loading}
                onClick={() => setSubsState((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                style={{ background: '#0f172a', border: '1px solid #475569', color: '#e2e8f0', borderRadius: 4, padding: '2px 8px', cursor: 'pointer' }}
              >
                Anterior
              </button>
              <span style={{ color: '#94a3b8' }}>
                Pág. {subsState.page} / {subsState.totalPages}
              </span>
              <button
                type="button"
                disabled={subsState.page >= subsState.totalPages || subsState.loading}
                onClick={() => setSubsState((prev) => ({ ...prev, page: Math.min(prev.totalPages, prev.page + 1) }))}
                style={{ background: '#0f172a', border: '1px solid #475569', color: '#e2e8f0', borderRadius: 4, padding: '2px 8px', cursor: 'pointer' }}
              >
                Próxima
              </button>
            </div>
          )}
        </div>

        {role === 'master' && isValidBoxId && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!subForm.full_name.trim() || savingSub) return;
              setSavingSub(true);
              setSubFeedback(null);
              try {
                await upsertSubscriber({
                  full_name: subForm.full_name.trim(),
                  port_number: subForm.port_number ? Number(subForm.port_number) : null,
                  plan_name: subForm.plan_name.trim() || null,
                  onu_serial: subForm.onu_serial.trim() || null,
                  status: subForm.status || 'ATIVO',
                  cto_box_id: box.id,
                  city: box.city || null,
                  lat: box.lat ?? null,
                  lng: box.lng ?? null,
                });
                setSubForm({ full_name: '', port_number: '', plan_name: '', onu_serial: '', status: 'ATIVO' });
                setSubFeedback('Assinante salvo na CTO.');
                const res = await fetchSubscribersPaged({ ctoBoxId: box.id, page: subsState.page, pageSize: 20 });
                setSubsState((prev) => ({
                  ...prev,
                  items: res.items,
                  totalCount: res.totalCount,
                  page: res.page,
                  totalPages: res.totalPages,
                  loading: false,
                  error: null,
                }));
              } catch (err) {
                setSubFeedback(err?.message || 'Erro ao salvar assinante.');
              } finally {
                setSavingSub(false);
              }
            }}
            style={{ marginBottom: 10, padding: 8, borderRadius: 6, background: '#0f172a', border: '1px solid #334155', display: 'flex', flexDirection: 'column', gap: 6 }}
          >
            <div style={{ fontWeight: 700, fontSize: 11, color: '#e2e8f0' }}>Vincular Assinante à CTO</div>
            <input
              type="text"
              placeholder="Nome completo do assinante"
              value={subForm.full_name}
              onChange={(e) => setSubForm((p) => ({ ...p, full_name: e.target.value }))}
              style={{ background: '#1e293b', border: '1px solid #475569', color: '#f8fafc', borderRadius: 4, padding: '4px 6px', fontSize: 11 }}
            />
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="number"
                min="1"
                placeholder="Porta"
                value={subForm.port_number}
                onChange={(e) => setSubForm((p) => ({ ...p, port_number: e.target.value }))}
                style={{ width: 68, background: '#1e293b', border: '1px solid #475569', color: '#f8fafc', borderRadius: 4, padding: '4px 6px', fontSize: 11 }}
              />
              <input
                type="text"
                placeholder="Plano / ONU"
                value={subForm.plan_name}
                onChange={(e) => setSubForm((p) => ({ ...p, plan_name: e.target.value }))}
                style={{ flex: 1, minWidth: 0, background: '#1e293b', border: '1px solid #475569', color: '#f8fafc', borderRadius: 4, padding: '4px 6px', fontSize: 11 }}
              />
            </div>
            <button
              type="submit"
              disabled={savingSub || !subForm.full_name.trim()}
              style={{ background: '#0ea5e9', color: '#fff', border: 'none', borderRadius: 4, padding: '5px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
            >
              {savingSub ? 'Salvando...' : 'Salvar Assinante'}
            </button>
            {subFeedback && <div style={{ fontSize: 10, color: '#38bdf8' }}>{subFeedback}</div>}
          </form>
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
  }
}
