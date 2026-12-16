import React, { useState } from 'react';
import { fetchSubscribersPaged, upsertSubscriber } from '../services/ftthService';

const INITIAL_FORM = {
  full_name: '',
  port_number: '',
  plan_name: '',
};

export default function SubscriberQuickForm({ box, subsPage = 1, onSubscriberSaved }) {
  const [subForm, setSubForm] = useState(INITIAL_FORM);
  const [savingSub, setSavingSub] = useState(false);
  const [subFeedback, setSubFeedback] = useState(null);

  if (!box?.id) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subForm.full_name.trim() || savingSub) return;
    setSavingSub(true);
    setSubFeedback(null);
    try {
      await upsertSubscriber({
        full_name: subForm.full_name.trim(),
        port_number: subForm.port_number ? Number(subForm.port_number) : null,
        plan_name: subForm.plan_name.trim() || null,
        cto_box_id: box.id,
        city: box.city || null,
        lat: box.lat ?? null,
        lng: box.lng ?? null,
      });
      setSubForm(INITIAL_FORM);
      setSubFeedback('Assinante salvo na CTO.');
      const res = await fetchSubscribersPaged({ ctoBoxId: box.id, page: subsPage, pageSize: 20 });
      if (typeof onSubscriberSaved === 'function') {
        onSubscriberSaved(res);
      }
    } catch (err) {
      setSubFeedback(err?.message || 'Erro ao salvar assinante.');
    } finally {
      setSavingSub(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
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
  );
}
