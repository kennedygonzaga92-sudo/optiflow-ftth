import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getActiveMasterSession, signInMasterAccount, signOutMasterAccount, subscribeMasterAuthChanges } from './data/authStore';
import { SEED_BOXES, SEED_CABLES, SEED_FOLDERS, SEED_POLES } from './data/seedNetwork';
import {
  TAUBATE_PINHAL_BOXES,
  TAUBATE_PINHAL_CABLES,
  TAUBATE_PINHAL_FOLDERS,
  TAUBATE_PINHAL_POLES,
} from './data/taubatePinhalNetwork';
import FolderLayerSidebar from './components/FolderLayerSidebar';
import RoleWorkspaceBanner from './components/RoleWorkspaceBanner';
import SmartCommandBar from './components/SmartCommandBar';
import FieldOpsDrawer from './components/FieldOpsDrawer';
import AiCopilotDrawer from './components/AiCopilotDrawer';
import BoxInspectorDrawer from './components/BoxInspectorDrawer';
import MasterAlertBanner from './components/MasterAlertBanner';
import { buildDemoNetwork, exportNetworkToKml } from './utils/demoAndKml';
import NetworkMap from './components/NetworkMap';
import OtdrPanel from './components/OtdrPanel';
import OpticalPanel from './components/OpticalPanel';
import { calcMeters, parseKmlOrKmz } from './engine/kmlImporter';
import { filterNetworkByMunicipality } from './engine/ftthNetworkUtils';
import { createFiberCable, createNetworkBox, fetchBoxesInBounds, fetchFiberCables } from './services/ftthService';
import {
  completeServiceOrderRemote,
  deleteFolderRemote,
  fetchFolders,
  fetchNetworkPoles,
  fetchServiceOrders,
  subscribeFtthRealtime,
  upsertFolder,
  upsertNetworkPole,
  upsertServiceOrder,
} from './services/ftthService';

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("optiflow_session_v1")); }
    catch { return null; }
  });
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [folders, setFolders] = useState(() => {
    const map = new Map(SEED_FOLDERS.map((x) => [x.id, x]));
    for (const x of TAUBATE_PINHAL_FOLDERS) map.set(x.id, x);
    return Array.from(map.values());
  });
  const [selectedFolderId, setSelectedFolderId] = useState(() => (
    TAUBATE_PINHAL_FOLDERS.some((x) => x.id === 'fld-taubate-master') ? 'fld-taubate-master' : 'fld-taubate-master'
  ));
  const [mode, setMode] = useState('EXECUCAO');
  const [layers, setLayers] = useState({ poles: true, cables: true, ceo: true, cto: true, freePortsOnly: false });
  const [poles, setPoles] = useState(() => [...SEED_POLES, ...TAUBATE_PINHAL_POLES]);
  const [boxes, setBoxes] = useState(() => [...SEED_BOXES, ...TAUBATE_PINHAL_BOXES]);
  const [cables, setCables] = useState(() => [...SEED_CABLES, ...TAUBATE_PINHAL_CABLES]);
  const [toolMode, setToolMode] = useState('INSPECT');
  const [draftCoords, setDraftCoords] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [subscriberRevision, setSubscriberRevision] = useState(0);
  const [masterAlerts, setMasterAlerts] = useState([]);
  const selectedItemIdRef = useRef(selectedItem?.id ?? null);
  useEffect(() => {
  }, [selectedItem?.id]);


  const pushMasterAlert = useCallback((entityLabel, payload) => {
    const u = user || {};
    const fallbackActor = u.name || u.nome || u.email || u.username || u.id || 'Operador Master';
    const ev = payload?.eventType || 'ALTERAÇÃO';
    const actionLabel = ev === 'INSERT' ? 'ADICIONOU' : ev === 'UPDATE' ? 'ATUALIZOU' : ev === 'DELETE' ? 'EXCLUIU' : ev;
    const verb = ev === 'INSERT' ? 'adicionou' : ev === 'UPDATE' ? 'atualizou' : ev === 'DELETE' ? 'excluiu' : 'alterou';
    const record = payload?.new || payload?.old || {};
    const detail = record.name || record.nome || record.code || record.titulo || record.title || (record.id ? `#${String(record.id).slice(0, 8)}` : '');
    const actorName = record.updated_by_name || record.actor_name || record.modified_by || fallbackActor;
    const timeLabel = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      actionLabel,
      actorName,
      summary: `${verb} ${entityLabel}${detail ? ` (${detail})` : ''}.`,
      timeLabel,
    };
    setMasterAlerts((prev) => [entry, ...prev].slice(0, 3));
  }, [user]);

  const [impactedIds, setImpactedIds] = useState([]);
  const [focusTarget, setFocusTarget] = useState(null);
  const [onlyFreePorts, setOnlyFreePorts] = useState(false);
  const [orders, setOrders] = useState(() => {
    try { return JSON.parse(localStorage.getItem('optiflow_orders') || '[]'); } catch { return []; }
  });


  const handleCopilotActions = useCallback((actions = []) => {
    for (const act of actions) {
      if (!act || !act.type) continue;
      if (act.type === "SET_ONLY_FREE_PORTS") {
        setOnlyFreePorts(Boolean(act.value));
      } else if (act.type === "SELECT_BOX") {
        setSelectedItem(act.box || null);
      } else if (act.type === "FOCUS_TARGET" && act.target) {
        setFocusTarget({ ...act.target, _ts: Date.now() });
      } else if (act.type === "CREATE_ORDER" && act.order) {
        setOrders((prev) => {
          const next = [act.order, ...prev];
          try { localStorage.setItem('optiflow_orders', JSON.stringify(next)); } catch {}
          return next;
        });
        upsertServiceOrder(act.order).catch(() => {});
      } else if (act.type === "COMPLETE_ORDER" && act.orderId !== undefined) {
        setOrders((prev) => {
          const next = prev.map((o) => (o.id === act.orderId ? { ...o, status: "CONCLUIDA" } : o));
          try { localStorage.setItem('optiflow_orders', JSON.stringify(next)); } catch {}
          return next;
        });
        completeServiceOrderRemote(act.orderId).catch(() => {});
      } else if (act.type === "OPEN_MAPS_ROUTE" && Number.isFinite(Number(act.lat)) && Number.isFinite(Number(act.lng))) {
        const url = `https://www.google.com/maps/search/?api=1&query=${Number(act.lat)},${Number(act.lng)}`;
        window.open(url, "_blank", "noopener,noreferrer");
      } else if (act.type === "HIGHLIGHT_BOXES") {
        setImpactedIds(Array.isArray(act.ids) ? act.ids : []);
      } else if (act.type === "CLEAR_HIGHLIGHTS") {
        setImpactedIds([]);
      }
    }
  }, []);

  const [selectedMunicipality, setSelectedMunicipality] = useState('ALL');
  const targetFolder = folders.find((f) => f.id === selectedFolderId && f.parentId) || folders.find((f) => f.parentId) || folders[0];

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchBoxesInBounds({ north: 90, south: -90, east: 180, west: -180 })
      .then((remoteBoxes) => {
        if (!active || !Array.isArray(remoteBoxes) || !remoteBoxes.length) return;
        setBoxes((prev) => {
          const seen = new Set(prev.map((x) => String(x.id)));
          const mapped = remoteBoxes.map((rb) => ({
            ...rb,
            folderId: rb.folderId || targetFolder?.id || 'fld-taubate-master',
            status: rb.status || 'EXECUCAO',
            freePorts: Math.max(0, (Number(rb.capacity) || 16) - (Number(rb.usedPorts ?? rb.used_ports) || 0)),
          }));
          return [...prev, ...mapped.filter((m) => !seen.has(String(m.id)))];
        });
      })
      .catch(() => {});

    fetchFiberCables()
      .then((remoteCables) => {
        if (!active || !Array.isArray(remoteCables) || !remoteCables.length) return;
        setCables((prev) => {
          const seen = new Set(prev.map((x) => String(x.id)));
          const mapped = remoteCables.map((rc) => {
            const geoCoords = Array.isArray(rc.path_geojson?.coordinates)
              ? rc.path_geojson.coordinates.map(([lng, lat]) => [Number(lat), Number(lng)])
              : [];
            return {
              ...rc,
              folderId: rc.folderId || targetFolder?.id || 'fld-taubate-master',
              status: rc.status || 'EXECUCAO',
              coords: Array.isArray(rc.coords) && rc.coords.length ? rc.coords : geoCoords,
              meters: Number(rc.length_meters ?? rc.meters) || 0,
            };
          }).filter((m) => Array.isArray(m.coords) && m.coords.length >= 2);
          return [...prev, ...mapped.filter((m) => !seen.has(String(m.id)))];
        });
      })
      .catch(() => {});

    fetchFolders()
      .then((remoteFolders) => {
        if (!active || !Array.isArray(remoteFolders) || !remoteFolders.length) return;
        setFolders((prev) => {
          const map = new Map(prev.map((x) => [String(x.id), x]));
          for (const rf of remoteFolders) {
            map.set(String(rf.id), { ...map.get(String(rf.id)), ...rf });
          }
          return Array.from(map.values());
        });
      })
      .catch(() => {});

    fetchServiceOrders()
      .then((remoteOrders) => {
        if (!active || !Array.isArray(remoteOrders) || !remoteOrders.length) return;
        setOrders((prev) => {
          const map = new Map(remoteOrders.map((o) => [String(o.id), o]));
          for (const localOrder of prev) {
            const key = String(localOrder.id);
            if (!map.has(key)) map.set(key, localOrder);
          }
          const merged = Array.from(map.values());
          try { localStorage.setItem('optiflow_orders', JSON.stringify(merged)); } catch {}
          return merged;
        });
      })
      .catch(() => {});

    fetchNetworkPoles()
      .then((remotePoles) => {
        if (!active || !Array.isArray(remotePoles) || !remotePoles.length) return;
        setPoles((prev) => {
          const map = new Map(prev.map((p) => [String(p.id), p]));
          for (const rp of remotePoles) {
            const key = String(rp.id);
            map.set(key, { ...map.get(key), ...rp });
          }
          return Array.from(map.values());
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user, targetFolder?.id, pushMasterAlert]);

  useEffect(() => {
    if (!user) return;

    const fallbackFolderId = targetFolder?.id || 'fld-taubate-master';

    const mapBoxRow = (row) => {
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
    };

    const mapCableRow = (row) => {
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
    };

    const unsubscribe = subscribeFtthRealtime({
      onBoxChange: (payload) => {
        const eventType = payload?.eventType;
        if (eventType === 'DELETE') {
          const oldId = payload?.old?.id;
          if (!oldId) return;
          setBoxes((prev) => prev.filter((item) => String(item.id) !== String(oldId)));
          return;
        }
        const row = payload?.new;
        if (!row?.id) return;
        const mapped = mapBoxRow(row);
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
          setCables((prev) => prev.filter((item) => String(item.id) !== String(oldId)));
          return;
        }
        const row = payload?.new;
        if (!row?.id) return;
        const mapped = mapCableRow(row);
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
          setPoles((prev) => prev.filter((item) => String(item.id) !== String(oldId)));
          return;
        }
        const row = payload?.new;
        if (!row?.id) return;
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
        pushMasterAlert('assinante', payload);
        const changedBoxId = payload?.new?.cto_box_id ?? payload?.new?.box_id ?? payload?.old?.cto_box_id ?? payload?.old?.box_id ?? null;
        const activeBoxId = selectedItemIdRef.current;
        if (!changedBoxId || !activeBoxId || String(changedBoxId) === String(activeBoxId)) {
          setSubscriberRevision((n) => n + 1);
        }
      },
      onFolderChange: (payload) => {
        const eventType = payload?.eventType;
        if (eventType === 'DELETE') {
          const oldId = payload?.old?.id;
          if (!oldId) return;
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
          setOrders((prev) => {
            const next = prev.filter((item) => String(item.id) !== String(oldId));
            try { localStorage.setItem('optiflow_orders', JSON.stringify(next)); } catch {}
            return next;
          });
          return;
        }
        const row = payload?.new;
        if (!row?.id) return;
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

    return () => {
      unsubscribe();
    };
  }, [user, targetFolder?.id, pushMasterAlert]);


  const syncViewportBoxes = useCallback(async (bounds) => {
    if (!bounds) return;
    try {
      const remoteBoxes = await fetchBoxesInBounds(bounds);
      if (!Array.isArray(remoteBoxes) || !remoteBoxes.length) return;
      setBoxes((prev) => {
        const seen = new Set(prev.map((x) => String(x.id)));
        const mapped = remoteBoxes
          .filter((rb) => !seen.has(String(rb.id)))
          .map((rb) => ({
            ...rb,
            folderId: rb.folderId || targetFolder?.id || 'fld-taubate-master',
            status: rb.status || 'EXECUCAO',
            freePorts: Math.max(0, (Number(rb.capacity) || 16) - (Number(rb.usedPorts ?? rb.used_ports) || 0)),
          }));
        return mapped.length ? [...prev, ...mapped] : prev;
      });
    } catch (err) { console.error('[OptiFlow FTTH] syncViewportBoxes:', err); }
  }, [targetFolder?.id]);

  const handleLoadDemo = () => {
    const firstActiveId = (typeof activeIds !== 'undefined' && activeIds && activeIds.size > 0)
      ? Array.from(activeIds)[0]
      : (selectedFolderId || 'default');
    const currentStatus = typeof effectiveMode !== 'undefined' ? effectiveMode : 'EXECUCAO';
    const demo = buildDemoNetwork(firstActiveId);
    const taggedPoles = demo.poles.map((x) => ({ ...x, status: currentStatus }));
    const taggedBoxes = demo.boxes.map((x) => ({ ...x, status: currentStatus }));
    const taggedCables = demo.cables.map((x) => ({ ...x, status: currentStatus }));
    setPoles((prev) => [...prev.filter((x) => !String(x.id).startsWith('p-demo-')), ...taggedPoles]);
    setBoxes((prev) => [...prev.filter((x) => !String(x.id).startsWith('b-demo-')), ...taggedBoxes]);
    setCables((prev) => [...prev.filter((x) => !String(x.id).startsWith('c-demo-')), ...taggedCables]);
    setFocusTarget({ lat: -23.0226, lng: -45.5558, _ts: Date.now() });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ poles, boxes, cables, orders }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'optiflow-ftth-backup.json';
    a.click();
  };

  const [submittingAuth, setSubmittingAuth] = useState(false);

  useEffect(() => {
    let active = true;
    getActiveMasterSession().then((sessionUser) => {
      if (!active || !sessionUser) return;
      setUser(sessionUser);
      try { localStorage.setItem("optiflow_session_v1", JSON.stringify(sessionUser)); } catch {}
    });

    const unsubscribeAuth = subscribeMasterAuthChanges((nextUser, event) => {
      if (!active) return;
      if (event === 'SIGNED_OUT' || !nextUser) {
        setUser((prev) => (prev?.provider === 'supabase' ? null : prev));
        return;
      }
      setUser(nextUser);
      try { localStorage.setItem("optiflow_session_v1", JSON.stringify(nextUser)); } catch {}
    });

    return () => {
      active = false;
      unsubscribeAuth();
    };
  }, []);

  const login = async (e) => {
    e.preventDefault();
    if (submittingAuth) return;
    setSubmittingAuth(true);
    setError('');
    try {
      const { user: u, error: authErr } = await signInMasterAccount(username, password);
      if (!u || authErr) {
        setError(authErr || 'Usuario ou senha invalidos.');
        return;
      }
      setUser(u);
      try { localStorage.setItem("optiflow_session_v1", JSON.stringify(u)); } catch {}
    } finally {
      setSubmittingAuth(false);
    }
  };

  const activeIds = (() => {
    const s = new Set([selectedFolderId]);
    let changed = true;
    while (changed) {
      changed = false;
      folders.forEach((f) => { if (f.parentId && s.has(f.parentId) && !s.has(f.id)) { s.add(f.id); changed = true; } });
    }
    return s;
  })();

  const roleUpper = String(user?.role || '').toUpperCase();
  const canEdit = roleUpper === 'MASTER' || roleUpper === 'CHEFE';
  const effectiveMode = roleUpper === 'FUNCIONARIO' ? 'EXECUCAO' : mode;

  const handleMapClick = async (latlng) => {
    if (!canEdit || !latlng) return;
    const lat = Number(latlng.lat);
    const lng = Number(latlng.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    if (toolMode === 'ADD_POLE') {
      const newPole = {
        id: `pst-${Date.now()}`,
        folderId: targetFolder.id,
        code: `PST-${Math.floor(100 + Math.random() * 899)}`,
        lat,
        lng,
        status: mode,
      };
      setPoles((p) => [...p, newPole]);
      upsertNetworkPole(newPole).catch(() => {});
    } else if (toolMode === 'ADD_CTO' || toolMode === 'ADD_CEO') {
      const type = toolMode === 'ADD_CTO' ? 'CTO' : 'CEO';
      const draftBox = {
        id: `box-${Date.now()}`,
        folderId: targetFolder.id,
        type,
        code: `${type}-${Math.floor(100 + Math.random() * 899)}`,
        lat,
        lng,
        status: mode,
        capacity: 16,
        usedPorts: 0,
        freePorts: type === 'CTO' ? 16 : 0,
      };
      setBoxes((b) => [...b, draftBox]);
      try {
        const savedBox = await createNetworkBox(draftBox);
        if (savedBox?.id) {
          setBoxes((b) => b.map((item) => (item.id === draftBox.id ? { ...draftBox, ...savedBox, folderId: draftBox.folderId } : item)));
        }
      } catch (err) {
        console.warn("[OptiFlow FTTH] Caixa mantida localmente (Supabase):", err?.message || err);
      }
    } else if (toolMode === 'DRAW_CABLE') {
      setDraftCoords((d) => [...d, [lat, lng]]);
    }
  };

  const saveDraftCable = async () => {
    if (draftCoords.length < 2) return;
    const meters = calcMeters(draftCoords);
    const draftCable = {
      id: `cab-${Date.now()}`,
      folderId: targetFolder.id,
      code: `CABO-${Math.floor(10 + Math.random() * 89)}FO`,
      coords: draftCoords,
      meters,
      status: mode,
    };
    setCables((c) => [...c, draftCable]);
    setDraftCoords([]);
    setToolMode('INSPECT');
    try {
      const savedCable = await createFiberCable(draftCable);
      if (savedCable?.id) {
        setCables((c) => c.map((item) => (item.id === draftCable.id ? { ...draftCable, ...savedCable, folderId: draftCable.folderId, coords: draftCable.coords } : item)));
      }
    } catch (err) {
      console.warn("[OptiFlow FTTH] Cabo mantido localmente (Supabase):", err?.message || err);
    }
  };

  const onKmlChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !canEdit) return;
    try {
      const { importedPoles, importedCables } = await parseKmlOrKmz(file, targetFolder.id, mode);
      if (importedPoles.length) {
        setPoles((p) => [...p, ...importedPoles]);
        for (const pole of importedPoles) {
          upsertNetworkPole(pole).catch(() => {});
        }
      }
      if (importedCables.length) setCables((c) => [...c, ...importedCables]);
      setSelectedItem({ kml: file.name, postes: importedPoles.length, cabos: importedCables.length });
    } catch (err) { setError(err.message); }
  };

  const effectiveFreePortsOnly = Boolean(onlyFreePorts || layers.freePortsOnly);
  const munFiltered = filterNetworkByMunicipality({ folders, poles, boxes, cables }, selectedMunicipality);
  const vPoles = munFiltered.poles.filter((x) => activeIds.has(x.folderId) && x.status === effectiveMode);
  const vBoxes = munFiltered.boxes.filter((x) => activeIds.has(x.folderId) && x.status === effectiveMode && (x.type === 'CEO' ? layers.ceo : layers.cto) && (!effectiveFreePortsOnly || Number(x.freePorts ?? 0) > 0));
  const vCables = munFiltered.cables.filter((x) => activeIds.has(x.folderId) && x.status === effectiveMode);

  if (!user) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <form onSubmit={login} style={{ width: '100%', maxWidth: 360, background: '#0f172a', border: '1px solid #1e293b', borderRadius: 14, padding: 24 }}>
          <h1 style={{ fontSize: 20, fontWeight: 700 }}>OptiFlow FTTH</h1>
          <p style={{ fontSize: 12, color: '#94a3b8', marginBottom: 14 }}>Engenharia FTTH • Mapa GIS, Cabos e KML/KMZ</p>
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder='Usuario' style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #334155', background: '#020617', color: '#fff', marginBottom: 10 }} />
          <input type='password' value={password} onChange={(e) => setPassword(e.target.value)} placeholder='Senha (123)' style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #334155', background: '#020617', color: '#fff', marginBottom: 10 }} />
          {error && <p style={{ fontSize: 12, color: '#f87171', marginBottom: 8 }}>{error}</p>}
          <button type='submit' style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#0284c7', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Entrar</button>
        </form>
      </div>
    );
  }

  const deleteFolder = (folderId) => {
    if (!canEdit || !folderId || folders.length <= 1) return;
    const toRemove = new Set([folderId]);
    let added = true;
    while (added) {
      added = false;
      for (const f of folders) {
        if (f.parentId && toRemove.has(f.parentId) && !toRemove.has(f.id)) {
          toRemove.add(f.id);
          added = true;
        }
      }
    }
    const nextFolders = folders.filter((f) => !toRemove.has(f.id));
    if (!nextFolders.length) return;
    setFolders(nextFolders);
    if (toRemove.has(selectedFolderId)) {
      setSelectedFolderId(nextFolders[0].id);
    }
    for (const remId of toRemove) {
      deleteFolderRemote(remId).catch(() => {});
    }
  };

  return (
    <>
      <MasterAlertBanner
        alerts={masterAlerts}
        onDismiss={(id) => setMasterAlerts((prev) => prev.filter((item) => item.id !== id))}
        onClearAll={() => setMasterAlerts([])}
      />
      <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ height: 48, background: '#0f172a', borderBottom: '1px solid #1e293b', padding: '0 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div><b style={{ color: '#38bdf8' }}>OPTIFLOW FTTH</b> <span style={{ fontSize: 12, color: '#94a3b8' }}>• {user.role} • Engenharia FTTH</span></div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {canEdit && <label style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #334155', background: '#020617', fontSize: 12, cursor: 'pointer' }}>KML/KMZ<input type='file' accept='.kml,.kmz' onChange={onKmlChange} style={{ display: 'none' }} /></label>}
          <button onClick={() => setMode((m) => (m === 'EXECUCAO' ? 'PROJETO' : 'EXECUCAO'))} style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #334155', background: '#1e293b', color: '#38bdf8', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Modo: {effectiveMode}</button>
          <button onClick={() => { signOutMasterAccount(user); setUser(null); }} style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #334155', background: '#1e293b', color: '#fff', fontSize: 12, cursor: 'pointer' }}>Sair</button>
        </div>
      </header>
      <RoleWorkspaceBanner role={user.role} mode={effectiveMode} />
      <SmartCommandBar
        role={user.role}
        boxes={vBoxes}
        poles={vPoles}
        cables={vCables}
        orders={orders}
        onlyFreePorts={effectiveFreePortsOnly}
        selectedMunicipality={selectedMunicipality}
        onSelectMunicipality={setSelectedMunicipality}
        onFilterFreePorts={() => { const nextVal = !effectiveFreePortsOnly; setOnlyFreePorts(nextVal); setLayers((p) => ({ ...p, freePortsOnly: nextVal })); }}
        onLocateItem={(item) => { if (!item) return; const safeItem = { ...item, lat: Number(item.lat ?? -6.065), lng: Number(item.lng ?? -49.899) }; setFocusTarget({ ...safeItem, _ts: Date.now() }); setSelectedItem(safeItem); }}
        onExportJson={handleExportJson}
        onExportKml={() => exportNetworkToKml(vPoles.length ? vPoles : poles, vBoxes.length ? vBoxes : boxes, vCables.length ? vCables : cables)}
        onLoadDemo={handleLoadDemo}
        onQuickOrder={() => {
          const b = vBoxes[0];
          const quickOrder = { id: String(Date.now()), title: 'Vistoria / Ativação Rápida', boxId: b?.id || null, boxCode: b?.code || 'CTO-01', lat: b?.lat ?? -23.0226, lng: b?.lng ?? -45.5558, status: 'ABERTA', createdAt: 'Agora' };
          setOrders((prev) => {
            const next = [quickOrder, ...prev];
            try { localStorage.setItem('optiflow_orders', JSON.stringify(next)); } catch {}
            return next;
          });
          upsertServiceOrder(quickOrder).catch(() => {});
        }}
      />
<style>{`
        .optiflow-workspace { flex: 1; display: flex; overflow: hidden; min-height: 0; }
        .optiflow-sidebar { box-sizing: border-box; display: flex; flex-direction: column; width: 256px; flex-shrink: 0; background: #0f172a; border-right: 1px solid #1e293b; overflow-x: hidden; overflow-y: auto; }
        .optiflow-main { flex: 1; position: relative; min-width: 0; min-height: 360px; }
        .optiflow-inspector { width: 250px; flex-shrink: 0; background: #0f172a; border-left: 1px solid #1e293b; padding: 14px; font-size: 12px; overflow-y: auto; }
        @media (max-width: 768px) {
          .optiflow-workspace { flex-direction: column; overflow-y: auto; }
          .optiflow-sidebar { width: 100%; max-height: none; min-height: 280px; border-right: none; border-bottom: 1px solid #1e293b; }
          .optiflow-main { flex: none; width: 100%; height: 60vh; min-height: 360px; }
          .optiflow-inspector { width: 100%; border-left: none; border-top: 1px solid #1e293b; }
        }
      `}</style>
      <div className="optiflow-workspace">
                  <OtdrPanel cables={vCables} boxes={vBoxes} onHighlightBoxes={setImpactedIds} />
        <div className="optiflow-sidebar">
          <FolderLayerSidebar folders={folders} selectedFolderId={selectedFolderId} onSelectFolder={setSelectedFolderId} onAddFolder={(name, parentId) => {
            const newFolder = { id: 'fld-' + Date.now(), name, parentId: parentId || null };
            setFolders((p) => [...p, newFolder]);
            upsertFolder(newFolder).catch(() => {});
          }} layers={layers} onToggleLayer={(k) => setLayers((p) => ({ ...p, [k]: !p[k] }))} onDeleteFolder={deleteFolder} canEdit={canEdit} />
          <AiCopilotDrawer
            role={user.role}
            boxes={vBoxes.length ? vBoxes : boxes}
            cables={vCables.length ? vCables : cables}
            orders={orders}
            onExecuteActions={handleCopilotActions}
          />
          <FieldOpsDrawer
            role={user.role}
            orders={orders}
            boxes={vBoxes.length ? vBoxes : boxes}
            onCreateOrder={(newOrder) => {
              const normalized = { ...newOrder, id: String(newOrder?.id ?? Date.now()) };
              setOrders((prev) => {
                const next = [normalized, ...prev];
                try { localStorage.setItem('optiflow_orders', JSON.stringify(next)); } catch {}
                return next;
              });
              upsertServiceOrder(normalized).catch(() => {});
            }}
            onCompleteOrder={(id) => {
              setOrders((prev) => {
                const next = prev.map((o) => (String(o.id) === String(id) ? { ...o, status: 'CONCLUIDA' } : o));
                try { localStorage.setItem('optiflow_orders', JSON.stringify(next)); } catch {}
                return next;
              });
              completeServiceOrderRemote(id).catch(() => {});
            }}
            onFocusBox={(target) => {
              if (!target) return;
              setFocusTarget({
                ...target,
                lat: Number(target.lat ?? -6.067),
                lng: Number(target.lng ?? -49.902),
                _ts: Date.now(),
              });
            }}
          />
        </div>
        <main className="optiflow-main">
          {canEdit && (
            <div style={{ position: 'absolute', top: 12, left: 54, zIndex: 500, display: 'flex', gap: 6, background: '#0f172a', padding: 6, borderRadius: 8, border: '1px solid #334155' }}>
              {[['INSPECT', 'Ver'], ['ADD_POLE', '+ Poste'], ['ADD_CEO', '+ CEO'], ['ADD_CTO', '+ CTO'], ['DRAW_CABLE', '+ Cabo']].map(([m, lbl]) => (
                <button key={m} onClick={() => { setToolMode(m); if (m !== 'DRAW_CABLE') setDraftCoords([]); }} style={{ padding: '5px 8px', borderRadius: 6, border: 'none', background: toolMode === m ? '#0284c7' : '#1e293b', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>{lbl}</button>
              ))}
              {toolMode === 'DRAW_CABLE' && draftCoords.length >= 2 && <button onClick={saveDraftCable} style={{ padding: '5px 8px', borderRadius: 6, border: 'none', background: '#16a34a', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>Salvar Cabo ({draftCoords.length})</button>}
            </div>
          )}
          <NetworkMap poles={layers.poles ? vPoles : []} boxes={vBoxes} cables={layers.cables ? vCables : []} toolMode={toolMode} draftCoords={draftCoords} impactedIds={impactedIds} focusTarget={focusTarget} onMapClick={handleMapClick} onSelectBox={setSelectedItem} syncViewportBoxes={false} onViewportBoxesChange={syncViewportBoxes} />
        </main>
        {selectedItem && (
          <aside className="optiflow-inspector">
            <BoxInspectorDrawer
              box={selectedItem}
              role={user.role}
              subscriberRevision={subscriberRevision}
              onClose={() => setSelectedItem(null)}
              onUpdateBox={(updated) => {
                setSelectedItem(updated);
                setBoxes((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
              }}
            />

            {selectedItem && (selectedItem.type || selectedItem.code) && <OpticalPanel box={selectedItem} cables={vCables} />}
          </aside>
        )}
      </div>
    </div>
    </>
  );
}
