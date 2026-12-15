import React from 'react';

export default function ChefeWorkspace({ user }) {
  return (
    <div style={{ padding: 24, maxWidth: 960, margin: '0 auto' }}>
      <p style={{ color: '#22d3ee', fontSize: 12, fontWeight: 700 }}>PAGINA EXCLUSIVA • CHEFE</p>
      <h1 style={{ fontSize: 24, marginTop: 4 }}>Operacao Regional & Engenharia</h1>
      <p style={{ color: '#94a3b8', fontSize: 13, marginTop: 4 }}>
        Usuario: <b>{user.name}</b> ({user.username})
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 20 }}>
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#22d3ee' }}>Pastas & Camadas</div>
          <p style={{ fontSize: 12, color: '#cbd5e1', marginTop: 6 }}>Execucao, Projeto e KML/KMZ.</p>
        </div>
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#22d3ee' }}>Fusoes & Sinal dBm</div>
          <p style={{ fontSize: 12, color: '#cbd5e1', marginTop: 6 }}>Padrao ABNT, splitters e CTOs.</p>
        </div>
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 12, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#22d3ee' }}>OTDR Virtual</div>
          <p style={{ fontSize: 12, color: '#cbd5e1', marginTop: 6 }}>Localizacao de rompimentos.</p>
        </div>
      </div>
    </div>
  );
}
