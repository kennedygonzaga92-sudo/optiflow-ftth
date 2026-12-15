import React from 'react';

const ROLE_META = {
  MASTER: {
    title: 'Workspace Master • Controle Total',
    desc: 'Acesso completo a projetos, execucao, mapa, KML/KMZ, optica e OTDR.',
    accent: '#38bdf8',
  },
  CHEFE: {
    title: 'Workspace Chefe • Coordenacao Operacional',
    desc: 'Gerencia equipes, pastas, camadas, calculo dBm e simulacao de rompimentos.',
    accent: '#a855f7',
  },
  FUNCIONARIO: {
    title: 'Workspace Funcionario • Campo e Execucao',
    desc: 'Consulta de rotas, caixas CTO/CEO, leitura de sinal dBm e apoio de campo.',
    accent: '#22c55e',
  },
};

export default function RoleWorkspaceBanner({ role, mode }) {
  const key = String(role || 'FUNCIONARIO').toUpperCase();
  const info = ROLE_META[key] || ROLE_META.FUNCIONARIO;

  return (
    <div style={{ background: '#0f172a', borderBottom: '1px solid #1e293b', padding: '6px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
      <div>
        <b style={{ color: info.accent }}>{info.title}</b>
        <span style={{ color: '#94a3b8', marginLeft: 8 }}>{info.desc}</span>
      </div>
      <span style={{ padding: '2px 8px', borderRadius: 999, background: '#1e293b', color: '#e2e8f0', fontWeight: 700, fontSize: 11 }}>
        {mode}
      </span>
    </div>
  );
}
