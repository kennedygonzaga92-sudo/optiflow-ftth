import React, { useMemo, useState } from 'react';
import { buildNetworkSummary, runAiCommand } from '../engine/ftthAiCopilot';

export default function AiCopilotDrawer({
  role = 'EXECUCAO',
  boxes = [],
  cables = [],
  orders = [],
  onExecuteActions,
}) {
  const [input, setInput] = useState('');
  const [lastReply, setLastReply] = useState(
    'Copiloto pronto. Use um atalho ou digite o que precisa na rede.'
  );

  const isMaster = useMemo(() => {
    const r = String(role || '').toUpperCase();
    return ['CHEFE', 'MASTER', 'ADMIN', 'COORDENADOR'].includes(r);
  }, [role]);

  const summary = useMemo(
    () => buildNetworkSummary({ boxes, cables, orders, role }),
    [boxes, cables, orders, role]
  );

  const quickPrompts = useMemo(() => {
    if (isMaster) {
      return [
        { label: 'Resumo Rede', cmd: 'resumo da rede' },
        { label: 'CTOs Livres', cmd: 'mostrar cto livre' },
        { label: 'OTDR 250m', cmd: 'simula rompimento a 250m' },
        { label: 'Limpar Filtros', cmd: 'limpar filtros' },
      ];
    }
    return [
      { label: 'Focar Caixa', cmd: 'focar caixa' },
        { label: 'Rota Maps', cmd: 'rota google maps' },
      { label: 'Nova OS Vistoria', cmd: 'nova os vistoria em campo' },
      { label: 'Concluir OS', cmd: 'concluir os' },
      { label: 'Resumo Rede', cmd: 'resumo da rede' },
    ];
  }, [isMaster]);

  const submitCommand = (commandText) => {
    const text = String(commandText ?? input).trim();
    if (!text) return;

    const outcome = runAiCommand({
      prompt: text,
      role,
      boxes,
      cables,
      orders,
    });

    setLastReply(outcome.reply);
    if (Array.isArray(outcome.actions) && outcome.actions.length > 0) {
      onExecuteActions?.(outcome.actions);
    }
    if (commandText === undefined) {
      setInput('');
    }
  };

  return (
    <div
      style={{
        boxSizing: 'border-box',
        width: '100%',
        maxWidth: '100%',
        overflow: 'visible',
        flexShrink: 0,
        padding: '10px 12px',
        borderTop: '1px solid #1e293b',
        borderBottom: '1px solid #1e293b',
        background: '#08101e',
        color: '#f8fafc',
        fontSize: 12,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 6,
          gap: 4,
        }}
      >
        <span
          style={{
            fontWeight: 800,
            color: '#38bdf8',
            fontSize: 11,
            letterSpacing: 0.4,
          }}
        >
          COPILOTO IA ({isMaster ? 'MASTER / CHEFE' : 'CAMPO / EQUIPE'})
        </span>
        <span style={{ color: '#94a3b8', fontSize: 10 }}>
          {summary.freePortsTotal} vag. • {summary.openOrdersCount} OS
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 5,
          marginBottom: 7,
        }}
      >
        {quickPrompts.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => submitCommand(item.cmd)}
            style={{
              background: '#0f172a',
              border: '1px solid #334155',
              color: '#e2e8f0',
              borderRadius: 6,
              padding: '4px 7px',
              fontSize: 10,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitCommand();
        }}
        style={{ display: 'flex', gap: 6 }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            isMaster
              ? 'Ex: cto livre, sinal 1:8, focar CTO-01...'
              : 'Ex: nova os vistoria, concluir os...'
          }
          style={{
            flex: 1,
            minWidth: 0,
            background: '#0f172a',
            border: '1px solid #334155',
            color: '#f8fafc',
            borderRadius: 6,
            padding: '5px 8px',
            fontSize: 11,
          }}
        />
        <button
          type="submit"
          style={{
            background: '#0284c7',
            color: '#fff',
            border: 'none',
            borderRadius: 6,
            padding: '5px 10px',
            fontSize: 11,
            fontWeight: 700,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          Executar
        </button>
      </form>

      <div
        style={{
          marginTop: 7,
          padding: '6px 8px',
          borderRadius: 6,
          background: '#0f172a',
          border: '1px solid #1e293b',
          color: '#cbd5e1',
          fontSize: 11,
          lineHeight: 1.35,
        }}
      >
        {lastReply}
      </div>
    </div>
  );
}
