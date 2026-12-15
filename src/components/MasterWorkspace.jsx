import React from 'react';

export default function MasterWorkspace({ user }) {
  return (
    <div style={{ padding: 24, maxWidth: 960, margin: '0 auto' }}>
      <p style={{ color: '#fbbf24', fontSize: 12, fontWeight: 700 }}>PAGINA EXCLUSIVA • MASTER</p>
      <h1 style={{ fontSize: 24, marginTop: 4 }}>Central Executiva & Governanca</h1>
      <p style={{ color: '#94a3b8', fontSize: 13, marginTop: 4 }}>
        Usuario: <b>{user.name}</b> ({user.username})
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 20 }}>
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 12, color: '#94a3b8' }}>MRR Estimado</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6 }}>R$ 18.450,00</div>
        </div>
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 12, color: '#94a3b8' }}>Perfis do Sistema</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6 }}>3 Niveis</div>
        </div>
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 12, color: '#94a3b8' }}>Auditoria & Contas</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6, color: '#34d399' }}>Ativa</div>
        </div>
      </div>
    </div>
  );
}
