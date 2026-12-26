import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getActiveMasterSession, signOutMasterAccount, subscribeMasterAuthChanges } from './data/authStore';
import { SEED_BOXES, SEED_CABLES, SEED_FOLDERS, SEED_POLES } from './data/seedNetwork';
import FolderLayerSidebar from './components/FolderLayerSidebar';
import FieldNotesBlock from './components/FieldNotesBlock';
import RoleWorkspaceBanner from './components/RoleWorkspaceBanner';
import SmartCommandBar from './components/SmartCommandBar';
import BoxInspectorDrawer from './components/BoxInspectorDrawer';
import MasterAlertBanner from './components/MasterAlertBanner';
import MasterLoginPanel from './components/MasterLoginPanel';
import { createFtthRealtimeController } from './services/ftthRealtimeOrchestrator';
import { buildDemoNetwork, exportNetworkToKml } from './utils/demoAndKml';
import NetworkMap from './components/NetworkMap';
import OtdrPanel from './components/OtdrPanel';
import OpticalPanel from './components/OpticalPanel';
import { calcMeters, parseKmlOrKmz } from './engine/kmlImporter';
import { filterNetworkByMunicipality } from './engine/ftthNetworkUtils';
import { createFiberCable, createNetworkBox, emitFtthMasterSync, fetchBoxesInBounds, fetchFiberCables } from './services/ftthService';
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
    try { localStorage.removeItem("optiflow_session_v1"); localStorage.removeItem("optiflow_master_session_v1"); return null; }
    catch { return null; }
  });
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const loadSavedNet = () => {
    try {
      const raw = localStorage.getItem("optiflow_persisted_state_v1");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  const savedNet = loadSavedNet();
  const [folders, setFolders] = useState(() => {
    if (Array.isArray(savedNet?.folders) && savedNet.folders.length) return savedNet.folders;
    return SEED_FOLDERS;
  });
  const [selectedFolderId, setSelectedFolderId] = useState(() => (
    savedNet?.selectedFolderId || 'fld-taubate-master'
  ));
  const [mode, setMode] = useState(() => savedNet?.mode || 'EXECUCAO');
  const [layers, setLayers] = useState(() => (savedNet?.layers && typeof savedNet.layers === "object") ? savedNet.layers : { poles: true, cables: true, ceo: true, cto: true, freePortsOnly: false });
  const [poles, setPoles] = useState(() => Array.isArray(savedNet?.poles) ? savedNet.poles : SEED_POLES);
  const [boxes, setBoxes] = useState(() => Array.isArray(savedNet?.boxes) ? savedNet.boxes : SEED_BOXES);
  const [cables, setCables] = useState(() => Array.isArray(savedNet?.cables) ? savedNet.cables : SEED_CABLES);


  useEffect(() => {
    const needsFolders = !(Array.isArray(savedNet?.folders) && savedNet.folders.length);
    const needsPoles = !Array.isArray(savedNet?.poles);
    const needsBoxes = !Array.isArray(savedNet?.boxes);
    const needsCables = !Array.isArray(savedNet?.cables);
    if (!needsFolders && !needsPoles && !needsBoxes && !needsCables) return;
    let active = true;
    import("./data/taubatePinhalNetwork").then((mod) => {
      if (!active) return;
      if (needsFolders) {
        setFolders((prev) => {
          const map = new Map(prev.map((x) => [x.id, x]));
          for (const x of mod.TAUBATE_PINHAL_FOLDERS) map.set(x.id, x);
          return Array.from(map.values());
        });
      }
      if (needsPoles) setPoles((prev) => [...prev, ...mod.TAUBATE_PINHAL_POLES]);
      if (needsBoxes) setBoxes((prev) => [...prev, ...mod.TAUBATE_PINHAL_BOXES]);
      if (needsCables) setCables((prev) => [...prev, ...mod.TAUBATE_PINHAL_CABLES]);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("optiflow_persisted_state_v1", JSON.stringify({
        layers,
        poles,
        boxes,
        cables,
        folders,
        selectedFolderId,
        mode,
      }));
    } catch {}
  }, [layers, poles, boxes, cables, folders, selectedFolderId, mode]);
  const [toolMode, setToolMode] = useState('INSPECT');
  const [draftCoords, setDraftCoords] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [subscriberRevision, setSubscriberRevision] = useState(0);
  const [alertsByUser, setAlertsByUser] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("optiflow_master_alerts_by_user_v1") || "{}");
      return saved && typeof saved === "object" ? saved : {};
    } catch {
      return {};
    }
  });
  const [dismissedByUser, setDismissedByUser] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("optiflow_dismissed_alerts_by_user_v1") || "{}");
      return saved && typeof saved === "object" ? saved : {};
    } catch {
      return {};
    }
  });
  const selectedItemIdRef = useRef(selectedItem?.id ?? null);
  const getUserKeys = useCallback((u) => {
    if (!u) return [];
    const vals = [u.username, u.email, u.id, u.name, u.nome]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase().replace(/^@/, ""));
    return Array.from(new Set(vals));
  }, []);

  const getUserKey = useCallback((u) => {
    const keys = getUserKeys(u);
    return keys[0] || "anonimo";
  }, [getUserKeys]);

  const currentUserKey = user ? getUserKey(user) : "";
  const getAllMasterKeys = useCallback(() => {
    const keys = new Set();
    try {
      const users = JSON.parse(localStorage.getItem("optiflow_users_v1") || "[]");
      if (Array.isArray(users)) {
        for (const u of users) {
          if (String(u?.role || "").toUpperCase() === "MASTER") {
            for (const k of getUserKeys(u)) keys.add(k);
          }
        }
      }
    } catch {}
    try {
      const masterSession = JSON.parse(localStorage.getItem("optiflow_master_session_v1") || "null");
      if (masterSession && String(masterSession?.role || "").toUpperCase() === "MASTER") {
        for (const k of getUserKeys(masterSession)) keys.add(k);
      }
    } catch {}
    if (user && String(user?.role || "").toUpperCase() === "MASTER") {
      for (const k of getUserKeys(user)) keys.add(k);
    }
    return Array.from(keys);
  }, [getUserKeys, user]);

  useEffect(() => {
    try {
      localStorage.setItem("optiflow_master_alerts_by_user_v1", JSON.stringify(alertsByUser));
    } catch {}
  }, [alertsByUser]);
  useEffect(() => {
    try {
      localStorage.setItem("optiflow_dismissed_alerts_by_user_v1", JSON.stringify(dismissedByUser));
    } catch {}
  }, [dismissedByUser]);
  useEffect(() => {
  }, [selectedItem?.id]);


  const [pendingGlobalAlerts, setPendingGlobalAlerts] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("optiflow_pending_alerts_v1") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("optiflow_pending_alerts_v1", JSON.stringify(pendingGlobalAlerts));
    } catch {}
  }, [pendingGlobalAlerts]);

  useEffect(() => {
    const myKeys = getUserKeys(user);
    if (!currentUserKey || !myKeys.length) return;
    const dismissedSet = new Set(myKeys.flatMap((k) => (Array.isArray(dismissedByUser[k]) ? dismissedByUser[k] : [])));
    setAlertsByUser((prev) => {
      const mergedExisting = myKeys.flatMap((k) => (Array.isArray(prev[k]) ? prev[k] : []));
      const dedupMap = new Map();
      for (const item of mergedExisting) {
        if (item?.id && !dismissedSet.has(item.id) && !dedupMap.has(item.id)) {
          dedupMap.set(item.id, item);
        }
      }
      const toAdd = (Array.isArray(pendingGlobalAlerts) ? pendingGlobalAlerts : []).filter((item) => {
        const actorKeys = Array.isArray(item?.actorKeys)
          ? item.actorKeys
          : [String(item?.actorNorm || "").trim().toLowerCase().replace(/^@/, "")].filter(Boolean);
        const isSameActor = actorKeys.some((ak) => myKeys.includes(ak));
        return !isSameActor && item?.id && !dedupMap.has(item.id) && !dismissedSet.has(item.id);
      });
      const nextList = [...toAdd, ...Array.from(dedupMap.values())];
      try {
        localStorage.setItem("optiflow_master_alerts_by_user_v1", JSON.stringify({ ...prev, [currentUserKey]: nextList }));
      } catch {}
      const prevCurrent = Array.isArray(prev[currentUserKey]) ? prev[currentUserKey] : [];
      if (!toAdd.length && nextList.length === prevCurrent.length && nextList.every((it, idx) => it.id === prevCurrent[idx]?.id)) {
        return prev;
      }
      return { ...prev, [currentUserKey]: nextList };
    });
  }, [user, currentUserKey, getUserKeys, pendingGlobalAlerts, dismissedByUser]);

  const masterAlerts = useMemo(() => {
    if (!currentUserKey) return [];
    const dismissedSet = new Set(Array.isArray(dismissedByUser[currentUserKey]) ? dismissedByUser[currentUserKey] : []);
    const list = alertsByUser[currentUserKey];
    return Array.isArray(list) ? list.filter((item) => !dismissedSet.has(item.id)) : [];
  }, [alertsByUser, currentUserKey, dismissedByUser]);

  const pushMasterAlert = useCallback((entityLabel, payload) => {
    const u = user || {};
    const fallbackActor = u.username ? `@${u.username}` : (u.name || u.nome || u.email || u.id || 'Usuário do sistema');
    const ev = payload?.eventType || 'ALTERAÇÃO';
    const actionLabel = ev === 'INSERT' ? 'ADICIONOU' : ev === 'UPDATE' ? 'ATUALIZOU' : ev === 'DELETE' ? 'EXCLUIU' : ev;
    const verb = ev === 'INSERT' ? 'adicionou' : ev === 'UPDATE' ? 'atualizou' : ev === 'DELETE' ? 'excluiu' : 'alterou';
    const record = payload?.new || payload?.old || {};
    const detail = record.name || record.nome || record.code || record.titulo || record.title || (record.id ? `#${String(record.id).slice(0, 8)}` : '');
    const eventActor = payload?.actorName || payload?.actor_name || record.updated_by_name || record.actor_name || record.modified_by || record.user_name || record.username || '';
    const actorName = eventActor ? (String(eventActor).startsWith('@') ? String(eventActor) : `@${eventActor}`) : fallbackActor;
    const timeLabel = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      actionLabel,
      actorName,
      summary: `${verb} ${entityLabel}${detail ? ` (${detail})` : ''}.`,
      timeLabel,
    };
    const actorKeys = Array.from(new Set([
      ...getUserKeys(user),
      String(actorName || "").trim().toLowerCase().replace(/^@/, ""),
      String(eventActor || "").trim().toLowerCase().replace(/^@/, ""),
    ].filter(Boolean)));
    const actorNorm = actorKeys[0] || "";
    const enrichedEntry = { ...entry, actorNorm, actorKeys };
    setPendingGlobalAlerts((prev) => (prev.some((p) => p.id === enrichedEntry.id) ? prev : [enrichedEntry, ...prev]));
    const masterKeys = getAllMasterKeys();
    setAlertsByUser((prev) => {
      const nextMap = { ...prev };
      const knownKeys = new Set(Object.keys(nextMap));
      for (const mk of getUserKeys(user)) knownKeys.add(mk);
      for (const msk of masterKeys) knownKeys.add(msk);
      for (const k of knownKeys) {
        if (actorKeys.includes(k)) continue;
        const existing = Array.isArray(nextMap[k]) ? nextMap[k] : [];
        if (existing.some((item) => item.id === entry.id)) continue;
        nextMap[k] = [enrichedEntry, ...existing];
      }
      return nextMap;
    });
  }, [user, getUserKeys, getAllMasterKeys, currentUserKey]);

  const broadcastChange = useCallback((table, eventType, record, entityLabel) => {
    const u = user || {};
    const currentActor = u.username ? `@${u.username}` : (u.name || u.nome || u.email || u.id || 'Usuário do sistema');
    const enrichedRecord = { ...(record || {}), actor_name: (record && record.actor_name) || currentActor };
    const payload = { eventType, new: enrichedRecord, old: enrichedRecord, actorName: currentActor };
    pushMasterAlert(entityLabel, payload);
    emitFtthMasterSync(table, payload);
  }, [user, pushMasterAlert]);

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
        broadcastChange('service_orders', 'INSERT', act.order, 'ordem de serviço');
        upsertServiceOrder(act.order).catch(() => {});
      } else if (act.type === "COMPLETE_ORDER" && act.orderId !== undefined) {
        setOrders((prev) => {
          const targetOrd = orders.find((o) => o.id === act.orderId) || { id: act.orderId, title: `OS #${act.orderId}` };
          const next = prev.map((o) => (o.id === act.orderId ? { ...o, status: "CONCLUIDA" } : o));
          try { localStorage.setItem('optiflow_orders', JSON.stringify(next)); } catch {}
          broadcastChange('service_orders', 'UPDATE', { ...targetOrd, status: "CONCLUIDA" }, 'ordem de serviço');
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
    const unsubscribe = createFtthRealtimeController({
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
  const [fieldNote, setFieldNote] = useState(() => { try { return localStorage.getItem('optiflow_field_notes_v1') || ''; } catch { return ''; } });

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

  const completeMasterLogin = useCallback((u) => {
    if (!u) return;
    setUser(u);
    try { localStorage.setItem("optiflow_session_v1", JSON.stringify(u)); } catch {}
  }, []);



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
  const canEdit = roleUpper === 'MASTER';
  const effectiveMode = mode;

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
      broadcastChange('network_poles', 'INSERT', newPole, 'poste');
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
      broadcastChange('network_boxes', 'INSERT', draftBox, type);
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


  const deleteSelectedItem = () => {
    if (!selectedItem || !canEdit) return;
    if (selectedItem._kind === "pole") {
      setPoles((prev) => prev.filter((p) => p.id !== selectedItem.id));
      broadcastChange("network_poles", "DELETE", selectedItem, "poste");
    } else if (selectedItem._kind === "cable") {
      setCables((prev) => prev.filter((c) => c.id !== selectedItem.id));
      broadcastChange("fiber_cables", "DELETE", selectedItem, "cabo");
    } else {
      setBoxes((prev) => prev.filter((b) => b.id !== selectedItem.id));
      broadcastChange("network_boxes", "DELETE", selectedItem, selectedItem.type || selectedItem.box_type || "caixa");
    }
    setSelectedItem(null);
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
    broadcastChange('fiber_cables', 'INSERT', draftCable, 'cabo óptico');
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
        broadcastChange('network_poles', 'INSERT', { name: `${importedPoles.length} poste(s) (${file.name})` }, 'postes KML');
        for (const pole of importedPoles) {
          upsertNetworkPole(pole).catch(() => {});
        }
      }
      if (importedCables.length) {
        setCables((c) => [...c, ...importedCables]);
        broadcastChange('fiber_cables', 'INSERT', { name: `${importedCables.length} cabo(s) (${file.name})` }, 'cabos KML');
      }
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
      <MasterLoginPanel
        username={username}
        password={password}
        error={error}
        submittingAuth={submittingAuth}
        onSetSubmittingAuth={setSubmittingAuth}
        onUsernameChange={setUsername}
        onPasswordChange={setPassword}
        onClearError={() => setError('')}
        onAuthError={setError}
        onAuthSuccess={completeMasterLogin}
      />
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
    const removedMain = folders.find((f) => String(f.id) === String(folderId));
    broadcastChange('ftth_folders', 'DELETE', { id: folderId, name: removedMain?.name || folderId }, 'pasta');
    for (const remId of toRemove) {
      deleteFolderRemote(remId).catch(() => {});
    }
  };

  return (
    <>
      <MasterAlertBanner
        alerts={masterAlerts}
        onDismiss={(id) => {
          if (!currentUserKey) return;
          setDismissedByUser((prev) => {
            const prevIds = Array.isArray(prev[currentUserKey]) ? prev[currentUserKey] : [];
            if (prevIds.includes(id)) return prev;
            return { ...prev, [currentUserKey]: [...prevIds, id] };
          });
          setAlertsByUser((prev) => {
            const list = Array.isArray(prev[currentUserKey]) ? prev[currentUserKey] : [];
            return { ...prev, [currentUserKey]: list.filter((item) => item.id !== id) };
          });
        }}
        onClearAll={() => {
          if (!currentUserKey) return;
          setDismissedByUser((prev) => {
            const prevIds = new Set(Array.isArray(prev[currentUserKey]) ? prev[currentUserKey] : []);
            for (const item of masterAlerts) {
              if (item?.id) prevIds.add(item.id);
            }
            return { ...prev, [currentUserKey]: Array.from(prevIds) };
          });
          setAlertsByUser((prev) => ({ ...prev, [currentUserKey]: [] }));
        }}
      />
      <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ height: 48, background: '#0f172a', borderBottom: '1px solid #1e293b', padding: '0 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div><b style={{ color: '#38bdf8' }}>OPTIFLOW FTTH</b> <span style={{ fontSize: 12, color: '#94a3b8' }}>• @{user.username || user.name || 'usuario'} • {user.role} • Engenharia FTTH</span></div>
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
          broadcastChange('service_orders', 'INSERT', quickOrder, 'ordem de serviço');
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
            broadcastChange('ftth_folders', 'INSERT', newFolder, parentId ? 'subpasta' : 'pasta');
            upsertFolder(newFolder).catch(() => {});
          }} layers={layers} onToggleLayer={(k) => { setLayers((p) => { const next = { ...p, [k]: !p[k] }; broadcastChange("system_layers", "UPDATE", { name: `Camada ${k}: ${next[k] ? "ATIVA" : "OCULTA"}` }, "camada do mapa"); return next; }); }} onDeleteFolder={deleteFolder} canEdit={canEdit} />
          <FieldNotesBlock user={user} onNoteChange={(evType, note) => broadcastChange("field_notes", evType, { ...note, name: note.message }, "anotação")} />
        </div>
        <main className="optiflow-main">
          {canEdit && (
            <div style={{ position: 'absolute', top: 12, left: 54, zIndex: 500, display: 'flex', gap: 6, background: '#0f172a', padding: 6, borderRadius: 8, border: '1px solid #334155' }}>
              {[['INSPECT', 'Ver'], ['ADD_POLE', '+ Poste'], ['ADD_CEO', '+ CEO'], ['ADD_CTO', '+ CTO'], ['DRAW_CABLE', '+ Cabo']].map(([m, lbl]) => (
                <button key={m} onClick={() => { setToolMode(m); if (m !== 'DRAW_CABLE') setDraftCoords([]); }} style={{ padding: '5px 8px', borderRadius: 6, border: 'none', background: toolMode === m ? '#0284c7' : '#1e293b', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>{lbl}</button>
              ))}
              {toolMode === 'DRAW_CABLE' && draftCoords.length >= 1 && (
    <>
      <button type="button" onClick={() => setDraftCoords((d) => d.slice(0, -1))} style={{ padding: '5px 8px', borderRadius: 6, border: 'none', background: '#d97706', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>Desfazer ponto</button>
      <button type="button" onClick={() => setDraftCoords([])} style={{ padding: '5px 8px', borderRadius: 6, border: 'none', background: '#dc2626', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>Cancelar</button>
    </>
  )}
  {toolMode === 'DRAW_CABLE' && draftCoords.length >= 2 && <button type="button" onClick={saveDraftCable} style={{ padding: '5px 8px', borderRadius: 6, border: 'none', background: '#16a34a', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>Salvar Cabo ({draftCoords.length})</button>}
            </div>
          )}
          <NetworkMap poles={layers.poles ? vPoles : []} boxes={vBoxes} cables={layers.cables ? vCables : []} toolMode={toolMode} draftCoords={draftCoords} impactedIds={impactedIds} focusTarget={focusTarget} onMapClick={handleMapClick} onDraftCableChange={(pts) => setDraftCoords(pts)} onSelectBox={(b) => setSelectedItem({ ...b, _kind: "box" })} onSelectPole={(p) => setSelectedItem({ ...p, _kind: "pole" })} onSelectCable={(c) => setSelectedItem({ ...c, _kind: "cable" })} syncViewportBoxes={false} onViewportBoxesChange={syncViewportBoxes} />
        </main>
        {selectedItem && (
          <aside className="optiflow-inspector">
            {canEdit && (
              <div style={{ padding: "8px 12px", borderBottom: "1px solid #1e293b", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, background: "#111827" }}>
                <span style={{ fontSize: 11, color: "#cbd5e1", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {selectedItem.code || selectedItem.name || selectedItem.id}
                </span>
                <button
                  type="button"
                  onClick={deleteSelectedItem}
                  style={{ background: "#dc2626", color: "#fff", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}
                >
                  Excluir item
                </button>
              </div>
            )}
            <BoxInspectorDrawer
              box={selectedItem}
              role={user.role}
              subscriberRevision={subscriberRevision}
              onClose={() => setSelectedItem(null)}
              onUpdateBox={(updated) => {
                setSelectedItem(updated);
                setBoxes((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
                broadcastChange('network_boxes', 'UPDATE', updated, updated.type || updated.box_type || 'caixa');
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
