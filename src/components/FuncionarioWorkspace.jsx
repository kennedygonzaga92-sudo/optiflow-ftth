import React from 'react';

export default function SecundarioWorkspace({ user }) {
  return (
    <div style={{ padding: 24, maxWidth: 960, margin: '0 auto' }}>
      <p style={{ color: '#34d399', fontSize: 12, fontWeight: 700 }}>PAGINA EXCLUSIVA • USUARIO SECUNDARIO (SOMENTE LEITURA)</p>
      <h1 style={{ fontSize: 24, marginTop: 4 }}>Painel Pratico de Campo</h1>
      <p style={{ color: '#94a3b8', fontSize: 13, marginTop: 4 }}>
        Usuario: <b>{user.name}</b> ({user.username})
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 20 }}>
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#34d399' }}>1. Viabilidade</div>
          <p style={{ fontSize: 12, color: '#cbd5e1', marginTop: 6 }}>Ver CTO mais proxima com porta livre.</p>
        </div>
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#34d399' }}>2. Fibra & Cor</div>
          <p style={{ fontSize: 12, color: '#cbd5e1', marginTop: 6 }}>Consulta rapida do padrao ABNT.</p>
        </div>
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#34d399' }}>3. Ativar Porta</div>
          <p style={{ fontSize: 12, color: '#cbd5e1', marginTop: 6 }}>Ativacao segura para o cliente.</p>
        </div>
      </div>
    </div>
  );
}
