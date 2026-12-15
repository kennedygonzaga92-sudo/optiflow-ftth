import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export default function NetworkMap({
  poles = [],
  boxes = [],
  cables = [],
  toolMode = 'NONE',
  draftCoords = [],
  impactedIds = [],
  focusTarget = null,
  onMapClick,
  onSelectBox,
}) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const layerGroup = useRef(null);

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;
    const map = L.map(mapRef.current).setView([-6.067, -49.902], 14);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    const group = L.layerGroup().addTo(map);
    map.on('click', (e) => onMapClick?.(e.latlng));
    mapInstance.current = map;
    layerGroup.current = group;
  }, [onMapClick]);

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
      if (typeof p.lat !== 'number') return;
      L.circleMarker([p.lat, p.lng], {
        radius: 5, color: '#38bdf8', weight: 1.5, fillColor: '#0284c7', fillOpacity: 0.9,
      }).bindTooltip(p.code || 'Poste').addTo(group);
    });

    const alertSet = new Set(impactedIds || []);
    boxes.forEach((b) => {
      if (typeof b.lat !== 'number') return;
      const isHit = alertSet.has(b.id);
      const m = L.circleMarker([b.lat, b.lng], {
        radius: isHit ? 10 : 7,
        color: isHit ? '#ef4444' : '#fff',
        weight: isHit ? 3 : 1.5,
        fillColor: isHit ? '#dc2626' : (b.type === 'CEO' ? '#a855f7' : '#10b981'),
        fillOpacity: 0.95,
      }).bindTooltip(`${b.code} [${b.type}]${isHit ? ' • AFETADA OTDR' : ''}`).addTo(group);
      m.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectBox?.(b);
      });
    });

    cables.forEach((c) => {
      const pts = c.coords || c.points || [];
      if (pts.length >= 2) {
        L.polyline(pts, { color: c.color || '#f59e0b', weight: 3 }).addTo(group);
      }
    });

    if (draftCoords?.length >= 1) {
      L.polyline(draftCoords, { color: '#22d3ee', weight: 2, dashArray: '6 4' }).addTo(group);
    }
  }, [poles, boxes, cables, draftCoords, impactedIds, toolMode, onSelectBox]);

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
