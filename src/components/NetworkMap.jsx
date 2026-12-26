import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { fetchBoxesInBounds } from '../services/ftthService';

export default function NetworkMap({
  poles = [],
  boxes = [],
  cables = [],
  toolMode = 'NONE',
  draftCoords = [],
  impactedIds = [],
  focusTarget = null,
  syncViewportBoxes = false,
  onViewportBoxesChange,
  onMapClick,
  onDraftCableChange,
  onSelectBox,
  onSelectPole,
  onSelectCable,
}) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const layerGroup = useRef(null);
  const previewLineRef = useRef(null);
  const isDrawingRef = useRef(false);
  const dragPointsRef = useRef([]);
  const rafRef = useRef(null);
  const lastLatLngRef = useRef(null);
  const toolModeRef = useRef(toolMode);
  const onMapClickRef = useRef(onMapClick);
  const onDraftCableChangeRef = useRef(onDraftCableChange);
  toolModeRef.current = toolMode;
  onMapClickRef.current = onMapClick;
  onDraftCableChangeRef.current = onDraftCableChange;
  const debounceTimer = useRef(null);
  const [remoteBoxes, setRemoteBoxes] = useState([]);

  const loadBoxesForCurrentView = useCallback(async () => {
    const map = mapInstance.current;
    if (!map || !syncViewportBoxes) return;

    const b = map.getBounds();
    const bounds = {
      north: b.getNorth(),
      south: b.getSouth(),
      east: b.getEast(),
      west: b.getWest(),
    };

    try {
      const rows = await fetchBoxesInBounds(bounds);
      setRemoteBoxes(rows);
      onViewportBoxesChange?.(rows);
    } catch (err) {
      console.error('[OptiFlow FTTH] Erro ao buscar caixas por área:', err);
    }
  }, [syncViewportBoxes, onViewportBoxesChange]);

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;
    const map = L.map(mapRef.current).setView([-23.0226, -45.5558], 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    const group = L.layerGroup().addTo(map);
    const handleClick = (e) => { if (toolModeRef.current === "DRAW_CABLE") return; onMapClickRef.current?.(e.latlng); };
    const handleDown = (e) => {
      if (toolModeRef.current !== "DRAW_CABLE") return;
      if (e.originalEvent?.button !== undefined && e.originalEvent.button !== 0) return;
      cleanupCableDrag(map);
      isDrawingRef.current = true;
      dragPointsRef.current = [[e.latlng.lat, e.latlng.lng]];
      lastLatLngRef.current = e.latlng;
      if (e.originalEvent) { L.DomEvent.stop(e.originalEvent); } map.dragging.disable(); if (map.dragging._draggable) map.dragging._draggable._enabled = false;
      previewLineRef.current = L.polyline([e.latlng, e.latlng], { color: "#22d3ee", weight: 3, dashArray: "6 4" }).addTo(map);
    };
    const handleMove = (e) => {
      if (!isDrawingRef.current || toolModeRef.current !== "DRAW_CABLE") return;
      lastLatLngRef.current = e.latlng;
      if (rafRef.current) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const cur = lastLatLngRef.current;
        if (!isDrawingRef.current || !cur || !previewLineRef.current) return;
        const pts = dragPointsRef.current;
        const last = pts[pts.length - 1];
        if (last && map.distance(L.latLng(last[0], last[1]), cur) >= 12) pts.push([cur.lat, cur.lng]);
        previewLineRef.current.setLatLngs([...pts, [cur.lat, cur.lng]]);
      });
    };
    const finishDrag = (ev) => { if (ev && typeof ev.clientX === "number" && typeof ev.clientY === "number" && mapRef.current) { const rect = mapRef.current.getBoundingClientRect(); if (ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom) { lastLatLngRef.current = map.containerPointToLatLng([ev.clientX - rect.left, ev.clientY - rect.top]); } }
      if (!isDrawingRef.current) return;
      const pts = [...dragPointsRef.current];
      const cur = lastLatLngRef.current;
      if (cur) {
        const last = pts[pts.length - 1];
        if (!last || map.distance(L.latLng(last[0], last[1]), cur) > 2) pts.push([cur.lat, cur.lng]);
      }
      cleanupCableDrag(map);
      if (pts.length >= 2) {
        if (onDraftCableChangeRef.current) onDraftCableChangeRef.current(pts);
        else pts.forEach(([lat, lng]) => onMapClickRef.current?.({ lat, lng }));
      }
    };
    map.on("click", handleClick);
    map.on("mousedown", handleDown);
    map.on("mousemove", handleMove);
    map.on("mouseup", finishDrag);
    const el = map.getContainer();
    const onTS = (ev) => { if (toolModeRef.current !== "DRAW_CABLE" || !ev.touches?.length) return; const t = ev.touches[0]; handleDown({ latlng: map.containerPointToLatLng(map.mouseEventToContainerPoint(t)), originalEvent: ev }); };
    const onTM = (ev) => { if (!isDrawingRef.current || toolModeRef.current !== "DRAW_CABLE" || !ev.touches?.length) return; ev.preventDefault(); const t = ev.touches[0]; handleMove({ latlng: map.containerPointToLatLng(map.mouseEventToContainerPoint(t)), originalEvent: ev }); };
    const onTE = (ev) => finishDrag(ev.changedTouches?.[0] || ev);
    el.addEventListener("touchstart", onTS, { passive: false });
    el.addEventListener("touchmove", onTM, { passive: false });
    el.addEventListener("touchend", onTE);
    window.addEventListener("mouseup", finishDrag);
    mapInstance.current = map;
    layerGroup.current = group;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    const ro = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => map.invalidateSize())
      : null;
    if (ro && mapRef.current) ro.observe(mapRef.current);

    const onWinResize = () => map.invalidateSize();
    window.addEventListener("resize", onWinResize);

    const syncDragLock = () => { if (toolModeRef.current === "DRAW_CABLE") { map.dragging.disable(); } else if (!isDrawingRef.current) { map.dragging.enable(); } };
    const dragSyncTimer = setInterval(syncDragLock, 150);
    return () => {
      clearInterval(dragSyncTimer);
      clearTimeout(timer);
      if (ro) ro.disconnect();
      window.removeEventListener("resize", onWinResize);
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      map.remove();
      mapInstance.current = null;
      layerGroup.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !syncViewportBoxes) return;

    const scheduleFetch = () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        loadBoxesForCurrentView();
      }, 250);
    };

    loadBoxesForCurrentView();
    map.on('moveend', scheduleFetch);
    map.on('zoomend', scheduleFetch);

    return () => {
      map.off('moveend', scheduleFetch);
      map.off('zoomend', scheduleFetch);
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [syncViewportBoxes, loadBoxesForCurrentView]);

  useEffect(() => {
    if (!mapInstance.current || !focusTarget) return;
    if (typeof focusTarget.lat === 'number' && typeof focusTarget.lng === 'number') {
      mapInstance.current.flyTo([focusTarget.lat, focusTarget.lng], 18, { duration: 0.8 });
    }
  }, [focusTarget]);

  useEffect(() => {
    const group = layerGroup.current;
    if (!group) return;
    group.clearLayers();

    poles.forEach((p) => {
      if (typeof p.lat !== 'number' || typeof p.lng !== 'number') return;
      const pm = L.circleMarker([p.lat, p.lng], {
        radius: 5, color: '#38bdf8', weight: 1.5, fillColor: '#0284c7', fillOpacity: 0.9,
      }).bindTooltip(p.code || 'Poste').addTo(group);
      pm.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectPole?.(p);
      });
    });

    const activeBoxes = syncViewportBoxes ? remoteBoxes : boxes;
    const alertSet = new Set(impactedIds || []);
    activeBoxes.forEach((b) => {
      if (typeof b.lat !== 'number' || typeof b.lng !== 'number') return;
      const boxKind = b.type || b.box_type || 'CTO';
      const isHit = alertSet.has(b.id);
      const m = L.circleMarker([b.lat, b.lng], {
        radius: isHit ? 10 : 7,
        color: isHit ? '#ef4444' : '#fff',
        weight: isHit ? 3 : 1.5,
        fillColor: isHit ? '#dc2626' : (boxKind === 'CEO' ? '#a855f7' : '#10b981'),
        fillOpacity: 0.95,
      }).bindTooltip(`${b.code} [${boxKind}]${isHit ? ' • AFETADA OTDR' : ''}`).addTo(group);
      m.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectBox?.(b);
      });
    });

    cables.forEach((c) => {
      const pts = c.coords || c.points || [];
      if (pts.length >= 2) {
        const line = L.polyline(pts, { color: c.color || '#f59e0b', weight: 4 }).bindTooltip(c.code || c.name || 'Cabo').addTo(group);
        line.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          onSelectCable?.(c);
        });
      }
    });

    if (draftCoords?.length >= 1) {
      L.polyline(draftCoords, { color: '#22d3ee', weight: 2, dashArray: '6 4' }).addTo(group);
    }

    const pts = [];
    poles.forEach((p) => { if (p.lat && p.lng) pts.push([p.lat, p.lng]); });
    boxes.forEach((b) => { if (b.lat && b.lng) pts.push([b.lat, b.lng]); });
    cables.forEach((c) => { (c.coords || []).forEach(([la, ln]) => { if (la && ln) pts.push([la, ln]); }); });
    if (pts.length > 0 && !focusTarget) {
      try {
        mapInstance.current.fitBounds(pts, { padding: [30, 30], maxZoom: 16 });
      } catch {}
    }
  }, [poles, boxes, remoteBoxes, syncViewportBoxes, cables, draftCoords, impactedIds, toolMode, onSelectBox, focusTarget]);

  const handleLocateMe = () => {
    if (!navigator.geolocation || !mapInstance.current) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const { latitude, longitude } = pos.coords;
      mapInstance.current.flyTo([latitude, longitude], 17, { duration: 0.8 });
      L.circleMarker([latitude, longitude], {
        radius: 8, color: '#fff', weight: 2, fillColor: '#2563eb', fillOpacity: 0.95,
      }).bindTooltip('Minha Localização GPS').addTo(layerGroup.current);
    });
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', minHeight: 360 }}>
      <div ref={mapRef} style={{ width: '100%', height: '100%' }} />
      <button
        type="button"
        onClick={handleLocateMe}
        style={{
          position: 'absolute',
          bottom: 24,
          left: 12,
          zIndex: 1000,
          background: '#0f172a',
          color: '#38bdf8',
          border: '1px solid #334155',
          borderRadius: 8,
          padding: '7px 12px',
          fontSize: 12,
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        📍 Meu GPS
      </button>
    </div>
  );
}
