import React, { useState } from 'react';

export default function FolderLayerSidebar({ folders, selectedFolderId, onSelectFolder, onAddFolder, layers, onToggleLayer, canEdit }) {
  const [name, setName] = useState('');
  const [asSubfolder, setAsSubfolder] = useState(true);

  const selectedFolder = folders.find((f) => f.id === selectedFolderId) || null;
  const effectiveParentId = asSubfolder && selectedFolder ? selectedFolder.id : null;

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim() || !canEdit) return;
    onAddFolder(name.trim(), effectiveParentId);
    setName('');
  };

  return (
    <aside style={{ width: 260, background: '#0f172a', borderRight: '1px solid #1e293b', padding: 14, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#38bdf8', marginBottom: 8 }}>PASTAS</div>
        {folders.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => onSelectFolder(f.id)}
            style={{
              display: 'block',
              width: '100%',
              textAlign: 'left',
              padding: '6px 8px',
              paddingLeft: f.parentId ? 22 : 10,
              boxSizing: 'border-box',
              marginBottom: 4,
              borderRadius: 6,
              border: f.id === selectedFolderId ? '1px solid #0284c7' : '1px solid transparent',
              background: f.id === selectedFolderId ? 'rgba(2,132,199,0.2)' : 'transparent',
              color: '#e2e8f0',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            {f.name}
          </button>
        ))}

        {canEdit && (
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={() => setAsSubfolder(false)}
                style={{
                  flex: 1,
                  padding: '4px 6px',
                  borderRadius: 6,
                  border: !asSubfolder ? '1px solid #0284c7' : '1px solid #334155',
                  background: !asSubfolder ? 'rgba(2,132,199,0.25)' : '#020617',
                  color: '#e2e8f0',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Pasta
              </button>
              <button
                type="button"
                onClick={() => setAsSubfolder(true)}
                disabled={!selectedFolder}
                style={{
                  flex: 1,
                  padding: '4px 6px',
                  borderRadius: 6,
                  border: asSubfolder && selectedFolder ? '1px solid #0284c7' : '1px solid #334155',
                  background: asSubfolder && selectedFolder ? 'rgba(2,132,199,0.25)' : '#020617',
                  color: selectedFolder ? '#e2e8f0' : '#64748b',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: selectedFolder ? 'pointer' : 'not-allowed',
                }}
              >
                Subpasta
              </button>
            </div>

            {asSubfolder && selectedFolder && (
              <div style={{ fontSize: 10, color: '#94a3b8' }}>
                Dentro de: <b style={{ color: '#cbd5e1' }}>{selectedFolder.name}</b>
              </div>
            )}

            <div style={{ display: 'flex', gap: 6 }}>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={asSubfolder && selectedFolder ? 'Nome da subpasta...' : 'Nome da pasta...'}
                style={{ flex: 1, padding: 6, borderRadius: 6, border: '1px solid #334155', background: '#020617', color: '#fff', fontSize: 12 }}
              />
              <button type="submit" style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#0284c7', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                +
              </button>
            </div>
          </form>
        )}
      </div>

      <div style={{ borderTop: '1px solid #1e293b', paddingTop: 14 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#38bdf8', marginBottom: 8 }}>CAMADAS</div>
        {[['poles', 'Postes'], ['cables', 'Cabos'], ['ceo', 'CEO'], ['cto', 'CTO'], ['freePortsOnly', 'CTO c/ Porta Livre']].map(([k, lbl]) => (
          <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#cbd5e1', marginBottom: 6, cursor: 'pointer' }}>
            <input type="checkbox" checked={!!layers[k]} onChange={() => onToggleLayer(k)} />
            <span>{lbl}</span>
          </label>
        ))}
      </div>
    </aside>
  );
}
