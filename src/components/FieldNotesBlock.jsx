import React, { useEffect, useState } from 'react';

const STORAGE_KEY = 'optiflow_saved_notes_v1';

export default function FieldNotesBlock({ user }) {
  const [text, setText] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [notes, setNotes] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {}
  }, [notes]);

  const handleSave = (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    const author = user?.username ? `@${user.username}` : (user?.role || 'usuario');
    const now = new Date();
    const timeLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author,
      time: timeLabel,
      message: clean,
    };
    setNotes((prev) => [entry, ...prev]);
    setText('');
  };

  const handleDelete = (id) => {
    if (expandedId === id) setExpandedId(null);
    setNotes((prev) => prev.filter((item) => item.id !== id));
  };

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div style={{ background: '#0f172a', borderTop: '1px solid #1e293b', padding: 10, fontSize: 12, color: '#e2e8f0', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 700, color: '#38bdf8' }}>BLOCO DE ANOTAÇÕES</span>
        <span style={{ fontSize: 10, color: '#94a3b8' }}>{notes.length} {notes.length === 1 ? 'nota' : 'notas'}</span>
      </div>

      <form onSubmit={handleSave} style={{ display: 'flex', gap: 6 }}>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escreva a anotação..."
          style={{ flex: 1, minWidth: 0, borderRadius: 6, border: '1px solid #334155', background: '#020617', color: '#e2e8f0', padding: '6px 8px', fontSize: 12, outline: 'none' }}
        />
        <button
          type="submit"
          style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #0284c7', background: '#0369a1', color: '#f8fafc', fontSize: 11, fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}
        >
          Salvar
        </button>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 190, overflowY: 'auto' }}>
        {notes.length === 0 ? (
          <div style={{ fontSize: 11, color: '#64748b', padding: '4px 2px' }}>Nenhuma anotação salva ainda.</div>
        ) : (
          notes.map((item) => {
            const isExpanded = expandedId === item.id;
            return (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: isExpanded ? 'flex-start' : 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  background: isExpanded ? '#0b192c' : '#020617',
                  border: isExpanded ? '1px solid #0284c7' : '1px solid #1e293b',
                  borderRadius: 6,
                  padding: '6px 8px',
                }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleExpand(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleExpand(item.id);
                    }
                  }}
                  title={isExpanded ? 'Clique para recolher' : 'Clique para ler a mensagem completa'}
                  style={{
                    display: 'flex',
                    flexDirection: isExpanded ? 'column' : 'row',
                    alignItems: isExpanded ? 'flex-start' : 'baseline',
                    gap: isExpanded ? 3 : 6,
                    minWidth: 0,
                    flex: 1,
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ fontSize: 10, color: '#38bdf8', fontWeight: 700, flexShrink: 0 }}>
                    {item.author} · {item.time} {isExpanded ? '▾' : '▸'}
                  </span>
                  <span
                    style={{
                      fontSize: 12,
                      color: '#e2e8f0',
                      whiteSpace: isExpanded ? 'pre-wrap' : 'nowrap',
                      overflow: isExpanded ? 'visible' : 'hidden',
                      textOverflow: isExpanded ? 'clip' : 'ellipsis',
                      wordBreak: 'break-word',
                      width: '100%',
                    }}
                  >
                    {item.message}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  title="Excluir anotação"
                  style={{ padding: '2px 6px', borderRadius: 4, border: '1px solid #450a0a', background: '#2a0808', color: '#fca5a5', fontSize: 10, cursor: 'pointer', flexShrink: 0 }}
                >
                  Excluir
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
