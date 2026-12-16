export default function MasterAlertBanner({ alerts, onDismiss, onClearAll }) {
  if (!Array.isArray(alerts) || alerts.length === 0) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 14,
        right: 14,
        zIndex: 1400,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        maxWidth: 420,
        width: 'calc(100vw - 28px)',
        pointerEvents: 'none',
      }}
      role="region"
      aria-label="Alertas de alterações da equipe master"
    >
      {alerts.length > 1 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', pointerEvents: 'auto' }}>
          <button
            type="button"
            onClick={onClearAll}
            style={{
              background: '#450a0a',
              color: '#fecaca',
              border: '1px solid #ef4444',
              borderRadius: 6,
              padding: '3px 8px',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Limpar ({alerts.length})
          </button>
        </div>
      )}

      {alerts.map((item) => (
        <div
          key={item.id}
          style={{
            pointerEvents: 'auto',
            background: '#7f1d1d',
            color: '#ffffff',
            border: '1px solid #f87171',
            borderLeft: '5px solid #ef4444',
            borderRadius: 8,
            padding: '10px 12px',
            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.45)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 12, lineHeight: 1.4 }}>
            <div style={{ fontWeight: 800, color: '#fecaca', marginBottom: 2 }}>
              ALERTA MASTER · {item.actionLabel}
            </div>
            <div>
              <strong>{item.actorName}</strong> {item.summary}
            </div>
            {item.timeLabel && (
              <div style={{ fontSize: 10, color: '#fca5a5', marginTop: 3 }}>
                {item.timeLabel}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(item.id)}
            aria-label="Fechar alerta"
            style={{
              background: 'rgba(0,0,0,0.25)',
              color: '#fecaca',
              border: '1px solid rgba(254,202,202,0.35)',
              borderRadius: 5,
              padding: '2px 6px',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
