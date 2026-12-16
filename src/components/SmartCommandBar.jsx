import React, { useState } from 'react';
import { summarizeNetwork } from '../engine/ftthNetworkUtils';
import { fetchSubscribersPaged } from '../services/ftthService';

export default function SmartCommandBar({
  role,
  boxes = [],
  poles = [],
  cables = [],
  orders = [],
  onLocateItem,
  onFilterFreePorts,
  onlyFreePorts,
  selectedMunicipality = 'ALL',
  onSelectMunicipality = () => {},
  onExportJson,
  onExportKml,
  onLoadDemo,
  onQuickOrder,
}) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchInfo, setSearchInfo] = useState('');

  const roleUpper = String(role || 'FUNCIONARIO').toUpperCase();

  const summary = summarizeNetwork({ poles, boxes, cables });
  const sliceSummary = {
    totalKm: summary.totalKm,
    boxesCount: Array.isArray(boxes) ? boxes.length : 0,
    freePorts: summary.freePorts,
  };
  const totalPorts = summary.totalCapacity;
  const freePorts = summary.freePorts;
  const totalKm = summary.totalKm;
  const munEntries = Object.entries(summary.byMunicipality || {})
    .filter(([, m]) => (m.meters || 0) > 0)
    .map(([name, m]) => ({
      shortName: name.includes('Pinhal') ? 'Pinhal' : name.split(' - ')[0],
      km: Number(((m.meters || 0) / 1000).toFixed(1)),
    }));
  const openOrders = orders.filter((o) => o.status !== 'CONCLUIDA').length;

  const handleSelectSubscriber = (sub) => {
    if (typeof sub.lat === 'number' && typeof sub.lng === 'number') {
      onLocateItem?.({
        ...sub,
        code: sub.full_name || sub.external_code || 'Assinante',
        type: 'SUBSCRIBER',
      });
      return;
    }
    if (sub.cto_box_id) {
      const parentBox = boxes.find((b) => String(b.id) === String(sub.cto_box_id));
      if (parentBox) {
        onLocateItem?.(parentBox);
      }
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    const raw = query.trim();
    const q = raw.toLowerCase();
    if (!q) {
      setSearchResults([]);
      setSearchInfo('');
      return;
    }

    const foundBox = boxes.find(
      (b) => String(b.code || '').toLowerCase().includes(q) || String(b.notes || '').toLowerCase().includes(q)
    );
    if (foundBox) {
      setSearchResults([]);
      setSearchInfo('');
      onLocateItem?.(foundBox);
      return;
    }

    const foundPole = poles.find((p) => String(p.code || '').toLowerCase().includes(q));
    if (foundPole) {
      setSearchResults([]);
      setSearchInfo('');
      onLocateItem?.(foundPole);
      return;
    }

    setSearching(true);
    setSearchInfo('');
    try {
      const res = await fetchSubscribersPaged({ page: 1, pageSize: 8, search: raw });
      setSearchResults(res.items || []);
      setSearchInfo(
        res.totalCount > 0
          ? `${res.totalCount} assinante(s) encontrado(s)`
          : 'Nenhum assinante ou elemento encontrado'
      );
      if (res.items && res.items.length === 1) {
        handleSelectSubscriber(res.items[0]);
      }
    } catch (err) {
      console.error('[OptiFlow FTTH] Erro na busca de assinantes:', err);
      setSearchResults([]);
      setSearchInfo('Erro ao consultar assinantes no banco');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div style={{ position: 'relative', background: '#0b1220', borderBottom: '1px solid #1e293b', padding: '8px 14px', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: 6, alignItems: 'center', position: 'relative' }}>
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!e.target.value.trim()) {
              setSearchResults([]);
              setSearchInfo('');
            }
          }}
          placeholder="Buscar CTO, Poste, Assinante ou ONU..."
          style={{ background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', borderRadius: 6, padding: '5px 10px', width: 245, fontSize: 12 }}
        />
        <button
          type="submit"
          disabled={searching}
          style={{ background: '#0284c7', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 10px', fontWeight: 700, cursor: 'pointer' }}
        >
          {searching ? '...' : 'Ir'}
        </button>

        {(searchResults.length > 0 || searchInfo) && (
          <div
            style={{
              position: 'absolute',
              top: '115%',
              left: 0,
              width: 340,
              maxWidth: '90vw',
              background: '#0f172a',
              border: '1px solid #38bdf8',
              borderRadius: 8,
              padding: 8,
              zIndex: 2000,
              boxShadow: '0 10px 25px rgba(0,0,0,0.45)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: 11, color: '#94a3b8' }}>
              <span>{searchInfo}</span>
              <button
                type="button"
                onClick={() => {
                  setSearchResults([]);
                  setSearchInfo('');
                }}
                style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer', fontWeight: 700 }}
              >
                ✕
              </button>
            </div>
            {searchResults.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  handleSelectSubscriber(sub);
                  setSearchResults([]);
                  setSearchInfo('');
                }}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: 6,
                  padding: '6px 8px',
                  marginBottom: 4,
                  color: '#f8fafc',
                  cursor: 'pointer',
                  fontSize: 11,
                }}
              >
                <div style={{ fontWeight: 700 }}>{sub.full_name}</div>
                <div style={{ color: '#94a3b8', fontSize: 10 }}>
                  {sub.external_code ? `Cód: ${sub.external_code} • ` : ''}
                  {sub.onu_serial || 'Sem ONU'} • {sub.address || sub.neighborhood || ''}
                </div>
              </button>
            ))}
          </div>
        )}
      </form>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', color: '#cbd5e1', flexWrap: 'wrap' }}>
        <span>Postes: <b style={{ color: '#38bdf8' }}>{poles.length}</b></span>
        <span>Caixas: <b style={{ color: '#a855f7' }}>{boxes.length}</b></span>
        <span>
          Cabos: <b style={{ color: '#f59e0b' }}>{cables.length}</b>{' '}
          <small style={{ color: '#94a3b8' }}>({totalKm} km)</small>
          {munEntries.length > 0 && (
            <small style={{ color: '#64748b', marginLeft: 4 }}>
              [{munEntries.map((m) => `${m.shortName}: ${m.km}km`).join(' · ')}]
            </small>
          )}
        </span>
        <span>Portas Livres: <b style={{ color: '#22c55e' }}>{freePorts}/{totalPorts}</b></span>
        <span>OS Abertas: <b style={{ color: '#fb7185' }}>{openOrders}</b></span>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <select
          value={selectedMunicipality}
          onChange={(e) => onSelectMunicipality(e.target.value)}
          aria-label="Filtrar por município"
          style={{
            padding: '5px 8px',
            borderRadius: 6,
            border: '1px solid #334155',
            background: '#0f172a',
            color: '#e2e8f0',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <option value="ALL">Todos os municípios</option>
          <option value="Taubaté - SP">Taubaté - SP</option>
          <option value="Santo Antônio do Pinhal - SP">Santo Antônio do Pinhal - SP</option>
        </select>
        <span
          title="Resumo do recorte filtrado"
          style={{
            padding: '4px 8px',
            borderRadius: 6,
            background: '#020617',
            border: '1px solid #1e293b',
            color: '#94a3b8',
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          {sliceSummary.totalKm} km • {sliceSummary.boxesCount} cx • {sliceSummary.freePorts} portas livres
        </span>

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
