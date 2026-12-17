function mapBoxRow(row, fallbackFolderId) {
  const capacity = Number(row.capacity) || 16;
  const usedPorts = Number(row.usedPorts ?? row.used_ports) || 0;
  return {
    ...row,
    type: row.type || row.box_type || 'CTO',
    usedPorts,
    freePorts: Math.max(0, capacity - usedPorts),
    folderId: row.folderId || fallbackFolderId,
    status: row.status || 'EXECUCAO',
  };
}

function mapCableRow(row, fallbackFolderId) {
  const geoCoords = Array.isArray(row.path_geojson?.coordinates)
    ? row.path_geojson.coordinates.map(([lng, lat]) => [Number(lat), Number(lng)])
    : [];
  const coords = Array.isArray(row.coords) && row.coords.length ? row.coords : geoCoords;
  return {
    ...row,
    coords,
    meters: Number(row.length_meters ?? row.meters) || 0,
    folderId: row.folderId || fallbackFolderId,
    status: row.status || 'EXECUCAO',
  };
}

export function createFtthRealtimeController({
  subscribeFtthRealtime,
  fallbackFolderId,
  selectedItemIdRef,
  pushMasterAlert,
  setBoxes,
  setCables,
  setPoles,
  setSubscriberRevision,
  setFolders,
  setOrders,
}) {
  if (typeof subscribeFtthRealtime !== 'function') {
    return () => {};
  }

  const notify = (label, payload) => {
    if (typeof pushMasterAlert === 'function' && payload) {
      pushMasterAlert(label, payload);
    }
  };

  return subscribeFtthRealtime({
    onBoxChange: (payload) => {
      const eventType = payload?.eventType;
      if (eventType === 'DELETE') {
        const oldId = payload?.old?.id;
        if (!oldId) return;
        notify('caixa (CTO/CEO)', payload);
        setBoxes((prev) => prev.filter((item) => String(item.id) !== String(oldId)));
        return;
      }
      const row = payload?.new;
      if (!row?.id) return;
      notify(row.type || row.box_type || 'caixa', payload);
      const mapped = mapBoxRow(row, fallbackFolderId);
      setBoxes((prev) => {
        const idx = prev.findIndex((item) => String(item.id) === String(mapped.id));
        if (idx === -1) return [...prev, mapped];
        const next = [...prev];
        next[idx] = { ...next[idx], ...mapped };
        return next;
      });
    },
    onCableChange: (payload) => {
      const eventType = payload?.eventType;
      if (eventType === 'DELETE') {
        const oldId = payload?.old?.id;
        if (!oldId) return;
        notify('cabo óptico', payload);
        setCables((prev) => prev.filter((item) => String(item.id) !== String(oldId)));
        return;
      }
      const row = payload?.new;
      if (!row?.id) return;
      notify('cabo óptico', payload);
      const mapped = mapCableRow(row, fallbackFolderId);
      if (!Array.isArray(mapped.coords) || mapped.coords.length < 2) return;
      setCables((prev) => {
        const idx = prev.findIndex((item) => String(item.id) === String(mapped.id));
        if (idx === -1) return [...prev, mapped];
        const next = [...prev];
        next[idx] = { ...next[idx], ...mapped };
        return next;
      });
    },
    onPoleChange: (payload) => {
      const eventType = payload?.eventType;
      if (eventType === 'DELETE') {
        const oldId = payload?.old?.id;
        if (!oldId) return;
        notify('poste', payload);
        setPoles((prev) => prev.filter((item) => String(item.id) !== String(oldId)));
        return;
      }
      const row = payload?.new;
      if (!row?.id) return;
      notify('poste', payload);
      const lat = Number(row.lat);
      const lng = Number(row.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const mapped = {
        id: String(row.id),
        folderId: row.folder_id ?? null,
        code: row.code || '',
        lat,
        lng,
        status: row.status || 'EXECUCAO',
      };
      setPoles((prev) => {
        const idx = prev.findIndex((item) => String(item.id) === String(mapped.id));
        if (idx === -1) return [...prev, mapped];
        const next = [...prev];
        next[idx] = { ...next[idx], ...mapped };
        return next;
      });
    },
    onSubscriberChange: (payload) => {
      if (!payload) return;
      notify('assinante', payload);
      const changedBoxId = payload?.new?.cto_box_id ?? payload?.new?.box_id ?? payload?.old?.cto_box_id ?? payload?.old?.box_id ?? null;
      const activeBoxId = selectedItemIdRef?.current ?? null;
      if (!changedBoxId || !activeBoxId || String(changedBoxId) === String(activeBoxId)) {
        setSubscriberRevision((n) => n + 1);
      }
    },
    onFolderChange: (payload) => {
      const eventType = payload?.eventType;
      if (eventType === 'DELETE') {
        const oldId = payload?.old?.id;
        if (!oldId) return;
        notify('pasta', payload);
        setFolders((prev) => {
          const toRemove = new Set([String(oldId)]);
          let added = true;
          while (added) {
            added = false;
            for (const f of prev) {
              if (f.parentId && toRemove.has(String(f.parentId)) && !toRemove.has(String(f.id))) {
                toRemove.add(String(f.id));
                added = true;
              }
            }
          }
          const next = prev.filter((item) => !toRemove.has(String(item.id)));
          return next.length ? next : prev;
        });
        return;
      }
      const row = payload?.new;
      if (!row?.id || !row?.name) return;
      notify('pasta', payload);
      const mapped = {
        id: String(row.id),
        name: row.name,
        parentId: row.parent_id ?? row.parentId ?? null,
        municipality: row.municipality ?? null,
      };
      setFolders((prev) => {
        const idx = prev.findIndex((item) => String(item.id) === String(mapped.id));
        if (idx === -1) return [...prev, mapped];
        const next = [...prev];
        next[idx] = { ...next[idx], ...mapped };
        return next;
      });
    },
    onOrderChange: (payload) => {
      const eventType = payload?.eventType;
      if (eventType === 'DELETE') {
        const oldId = payload?.old?.id;
        if (oldId === undefined || oldId === null) return;
        notify('ordem de serviço', payload);
        setOrders((prev) => {
          const next = prev.filter((item) => String(item.id) !== String(oldId));
          try { localStorage.setItem('optiflow_orders', JSON.stringify(next)); } catch {}
          return next;
        });
        return;
      }
      const row = payload?.new;
      if (!row?.id) return;
      notify('ordem de serviço', payload);
      const mapped = {
        id: String(row.id),
        title: row.title || 'Ordem de Serviço',
        boxId: row.box_id ?? null,
        boxCode: row.box_code ?? '',
        lat: row.lat ?? null,
        lng: row.lng ?? null,
        status: row.status || 'ABERTA',
        createdAt: row.created_at_label || 'Agora',
      };
      setOrders((prev) => {
        const idx = prev.findIndex((item) => String(item.id) === String(mapped.id));
        const next = idx === -1
          ? [mapped, ...prev]
          : prev.map((item, i) => (i === idx ? { ...item, ...mapped } : item));
        try { localStorage.setItem('optiflow_orders', JSON.stringify(next)); } catch {}
        return next;
      });
    },
  });
}
