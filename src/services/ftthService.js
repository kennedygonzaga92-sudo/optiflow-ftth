import { supabase } from '../lib/supabase';

/**
 * Busca caixas (CEO, CTO, DIO, SPLITTER, OTHER) dentro do retângulo visível do mapa.
 * Normaliza `type` a partir de `box_type` para compatibilidade com o mapa.
 * @param {{ north: number, south: number, east: number, west: number }} bounds
 */
export async function fetchBoxesInBounds(bounds) {
  if (!bounds) return [];
  const { north, south, east, west } = bounds;

  const { data, error } = await supabase
    .from('network_boxes')
    .select('id, code, box_type, label, lat, lng, capacity, used_ports, status, notes')
    .gte('lat', south)
    .lte('lat', north)
    .gte('lng', west)
    .lte('lng', east)
    .limit(500);

  if (error) throw error;

  return (data ?? []).map((row) => ({
    ...row,
    type: row.box_type,
    usedPorts: row.used_ports ?? 0,
  }));
}

/**
 * Cria uma nova caixa (CTO/CEO/etc.) no Supabase e retorna normalizada.
 */
export async function createNetworkBox(box) {
  if (!box) return null;
  const boxType = String(box.type || box.box_type || 'CTO').toUpperCase();
  const capacity = Number(box.capacity) > 0 ? Number(box.capacity) : 16;
  const usedPorts = Math.min(capacity, Math.max(0, Number(box.usedPorts ?? box.used_ports) || 0));

  const payload = {
    code: box.code || `${boxType}-${Math.floor(100 + Math.random() * 899)}`,
    box_type: boxType,
    label: box.label || box.code || null,
    lat: Number(box.lat),
    lng: Number(box.lng),
    capacity,
    used_ports: usedPorts,
    status: box.status || 'EXECUCAO',
    notes: box.notes || null,
  };

  const { data, error } = await supabase
    .from('network_boxes')
    .insert(payload)
    .select('id, code, box_type, label, lat, lng, capacity, used_ports, status, notes')
    .single();

  if (error) throw error;

  return {
    ...box,
    ...data,
    type: data.box_type,
    usedPorts: data.used_ports ?? 0,
  };
}

/**
 * Atualiza a quantidade de portas ocupadas de uma caixa no Supabase.
 */
export async function updateBoxUsedPorts(boxId, usedPorts) {
  if (!boxId) return null;
  const safeUsed = Math.max(0, Number(usedPorts) || 0);

  const { data, error } = await supabase
    .from('network_boxes')
    .update({ used_ports: safeUsed })
    .eq('id', boxId)
    .select('id, code, box_type, label, lat, lng, capacity, used_ports, status, notes')
    .single();

  if (error) throw error;
  return data ? { ...data, type: data.box_type, usedPorts: data.used_ports ?? 0 } : null;
}

/**
 * Busca cabos ópticos cadastrados.
 */
export async function fetchFiberCables() {
  const { data, error } = await supabase
    .from('fiber_cables')
    .select('id, code, name, strand_count, cable_type, origin_box_id, dest_box_id, path_geojson, length_meters, status')
    .order('code', { ascending: true });

  if (error) throw error;
  return data ?? [];
}

/**
 * Cria um cabo óptico no Supabase convertendo `coords` ([lat, lng]) em LineString GeoJSON.
 */
export async function createFiberCable(cable) {
  if (!cable) return null;
  const coords = Array.isArray(cable.coords) ? cable.coords : [];
  const lineCoords = coords
    .map(([lat, lng]) => [Number(lng), Number(lat)])
    .filter(([lng, lat]) => Number.isFinite(lng) && Number.isFinite(lat));

  const payload = {
    code: cable.code || `CABO-${Math.floor(10 + Math.random() * 89)}FO`,
    name: cable.name || cable.code || 'Cabo Óptico',
    strand_count: Number(cable.strand_count || cable.fibers) || 12,
    cable_type: cable.cable_type || 'DROP_AS80',
    origin_box_id: cable.origin_box_id || null,
    dest_box_id: cable.dest_box_id || null,
    path_geojson: cable.path_geojson || (lineCoords.length >= 2 ? { type: 'LineString', coordinates: lineCoords } : null),
    length_meters: Number.isFinite(Number(cable.meters ?? cable.length_meters))
      ? Number(cable.meters ?? cable.length_meters)
      : 0,
    status: cable.status || 'EXECUCAO',
  };

  const { data, error } = await supabase
    .from('fiber_cables')
    .insert(payload)
    .select('id, code, name, strand_count, cable_type, origin_box_id, dest_box_id, path_geojson, length_meters, status')
    .single();

  if (error) throw error;

  return {
    ...cable,
    ...data,
    meters: data.length_meters ?? cable.meters ?? 0,
  };
}

/**
 * Busca assinantes com paginação server-side (dimensionado para 15.000+ registros).
 */
export async function fetchSubscribersPaged({
  page = 1,
  pageSize = 20,
  search = '',
  ctoBoxId = null,
  bounds = null,
} = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(200, Math.max(1, Number(pageSize) || 20));
  const from = (safePage - 1) * safeSize;
  const to = from + safeSize - 1;

  let query = supabase
    .from('subscribers')
    .select(
      'id, external_code, full_name, phone, address, neighborhood, city, lat, lng, cto_box_id, port_number, onu_serial, plan_name, status',
      { count: 'exact' }
    )
    .order('full_name', { ascending: true })
    .range(from, to);

  if (ctoBoxId) {
    query = query.eq('cto_box_id', ctoBoxId);
  }

  if (bounds) {
    query = query
      .gte('lat', bounds.south)
      .lte('lat', bounds.north)
      .gte('lng', bounds.west)
      .lte('lng', bounds.east);
  }

  if (search && search.trim().length > 0) {
    const term = search.trim().replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (term) {
      query = query.or(
        `full_name.ilike.%${term}%,external_code.ilike.%${term}%,onu_serial.ilike.%${term}%,address.ilike.%${term}%`
      );
    }
  }

  const { data, error, count } = await query;
  if (error) throw error;

  const totalCount = count ?? 0;

  return {
    items: data ?? [],
    totalCount,
    page: safePage,
    pageSize: safeSize,
    totalPages: Math.max(1, Math.ceil(totalCount / safeSize)),
  };
}

/**
 * Assina eventos em tempo real (INSERT, UPDATE, DELETE) nas tabelas FTTH.
 * Retorna função de limpeza (unsubscribe) para evitar vazamento em 1.000+ sessões.
 * @param {{
 *   onBoxChange?: (payload: any) => void,
 *   onCableChange?: (payload: any) => void,
 *   onSubscriberChange?: (payload: any) => void,
 *   onStatusChange?: (status: string) => void,
 * }} handlers
 */
export function subscribeFtthRealtime({
  onBoxChange,
  onCableChange,
  onPoleChange,
  onSubscriberChange,
  onFolderChange,
  onOrderChange,
  onStatusChange,
} = {}) {
  const channelName = `optiflow-master-sync-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const channel = supabase.channel(channelName);
  const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("optiflow-master-broadcast") : null;
  const onStorage = (ev) => {
    if (ev.key !== "optiflow_master_sync_event" || !ev.newValue) return;
    try {
      const msg = JSON.parse(ev.newValue);
      if (!msg || !msg.table || !msg.payload) return;
      if (msg.table === "network_boxes" && typeof onBoxChange === "function") onBoxChange(msg.payload);
      else if (msg.table === "fiber_cables" && typeof onCableChange === "function") onCableChange(msg.payload);
      else if (msg.table === "network_poles" && typeof onPoleChange === "function") onPoleChange(msg.payload);
      else if (msg.table === "subscribers" && typeof onSubscriberChange === "function") onSubscriberChange(msg.payload);
      else if (msg.table === "ftth_folders" && typeof onFolderChange === "function") onFolderChange(msg.payload);
      else if (msg.table === "service_orders" && typeof onOrderChange === "function") onOrderChange(msg.payload);
    } catch {}
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  if (bc) {
    bc.onmessage = (ev) => {
      onStorage({ key: "optiflow_master_sync_event", newValue: JSON.stringify(ev.data || {}) });
    };
  }

  if (typeof onBoxChange === 'function') {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'network_boxes' },
      (payload) => onBoxChange(payload)
    );
  }

  if (typeof onCableChange === 'function') {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'fiber_cables' },
      (payload) => onCableChange(payload)
    );
  }

  if (typeof onPoleChange === 'function') {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'network_poles' },
      (payload) => onPoleChange(payload)
    );
  }

  if (typeof onSubscriberChange === 'function') {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'subscribers' },
      (payload) => onSubscriberChange(payload)
    );
  }

  if (typeof onFolderChange === 'function') {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'ftth_folders' },
      (payload) => onFolderChange(payload)
    );
  }

  if (typeof onOrderChange === 'function') {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'service_orders' },
      (payload) => onOrderChange(payload)
    );
  }

  channel.subscribe((status) => {
    if (typeof onStatusChange === 'function') {
      onStatusChange(status);
    }
  });

  return () => {
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
    if (bc) bc.close();
    supabase.removeChannel(channel);
  };
}

/**
 * Busca pastas e subpastas FTTH cadastradas no Supabase.
 */
export async function fetchFolders() {
  const { data, error } = await supabase
    .from('ftth_folders')
    .select('id, name, parent_id, municipality, updated_at')
    .order('name', { ascending: true });

  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    parentId: row.parent_id ?? null,
    municipality: row.municipality ?? null,
    updated_at: row.updated_at,
  }));
}

/**
 * Cria ou atualiza uma pasta/subpasta no Supabase.
 */
export async function upsertFolder(folder) {
  if (!folder?.id || !folder?.name) return null;
  const payload = {
    id: String(folder.id),
    name: String(folder.name).trim(),
    parent_id: folder.parentId ?? folder.parent_id ?? null,
    municipality: folder.municipality ?? null,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('ftth_folders')
    .upsert(payload, { onConflict: 'id' })
    .select('id, name, parent_id, municipality, updated_at')
    .single();

  if (error) throw error;
  return {
    id: data.id,
    name: data.name,
    parentId: data.parent_id ?? null,
    municipality: data.municipality ?? null,
    updated_at: data.updated_at,
  };
}

/**
 * Remove uma pasta/subpasta no Supabase pelo ID.
 */
export async function deleteFolderRemote(folderId) {
  if (!folderId) return;
  const { error } = await supabase
    .from('ftth_folders')
    .delete()
    .eq('id', String(folderId));

  if (error) throw error;
}

function mapOrderRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title || 'Ordem de Serviço',
    boxId: row.box_id ?? row.boxId ?? null,
    boxCode: row.box_code ?? row.boxCode ?? '',
    lat: row.lat ?? null,
    lng: row.lng ?? null,
    status: row.status || 'ABERTA',
    createdAt: row.created_at_label ?? row.createdAt ?? 'Agora',
    updated_at: row.updated_at,
  };
}

/**
 * Busca ordens de serviço cadastradas no Supabase.
 */
export async function fetchServiceOrders() {
  const { data, error } = await supabase
    .from('service_orders')
    .select('id, title, box_id, box_code, lat, lng, status, created_at_label, updated_at')
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map(mapOrderRow).filter(Boolean);
}

/**
 * Cria ou atualiza uma ordem de serviço no Supabase por ID.
 */
export async function upsertServiceOrder(order) {
  if (!order || order.id === undefined || order.id === null) return null;
  const payload = {
    id: String(order.id),
    title: String(order.title || 'Ordem de Serviço').trim(),
    box_id: order.boxId ?? order.box_id ?? null,
    box_code: order.boxCode ?? order.box_code ?? null,
    lat: Number.isFinite(Number(order.lat)) ? Number(order.lat) : null,
    lng: Number.isFinite(Number(order.lng)) ? Number(order.lng) : null,
    status: String(order.status || 'ABERTA').toUpperCase(),
    created_at_label: order.createdAt ?? order.created_at_label ?? 'Agora',
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('service_orders')
    .upsert(payload, { onConflict: 'id' })
    .select('id, title, box_id, box_code, lat, lng, status, created_at_label, updated_at')
    .single();

  if (error) throw error;
  return mapOrderRow(data);
}

/**
 * Marca uma ordem de serviço como CONCLUIDA no Supabase pelo ID.
 */
export async function completeServiceOrderRemote(orderId) {
  if (orderId === undefined || orderId === null) return null;
  const { data, error } = await supabase
    .from('service_orders')
    .update({ status: 'CONCLUIDA', updated_at: new Date().toISOString() })
    .eq('id', String(orderId))
    .select('id, title, box_id, box_code, lat, lng, status, created_at_label, updated_at')
    .maybeSingle();

  if (error) throw error;
  return mapOrderRow(data);
}

function mapPoleRow(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    folderId: row.folder_id ?? row.folderId ?? null,
    code: row.code || '',
    lat: Number(row.lat),
    lng: Number(row.lng),
    status: row.status || 'EXECUCAO',
    updated_at: row.updated_at,
  };
}

/**
 * Busca postes cadastrados no Supabase.
 */
export async function fetchNetworkPoles() {
  const { data, error } = await supabase
    .from('network_poles')
    .select('id, folder_id, code, lat, lng, status, updated_at');

  if (error) throw error;
  return (data ?? []).map(mapPoleRow).filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng));
}

/**
 * Cria ou atualiza um poste no Supabase por ID.
 */
export async function upsertNetworkPole(pole) {
  if (!pole || pole.id === undefined || pole.id === null) return null;
  const lat = Number(pole.lat);
  const lng = Number(pole.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const payload = {
    id: String(pole.id),
    folder_id: pole.folderId ?? pole.folder_id ?? null,
    code: pole.code || `PST-${String(pole.id).slice(-4)}`,
    lat,
    lng,
    status: pole.status || 'EXECUCAO',
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('network_poles')
    .upsert(payload, { onConflict: 'id' })
    .select('id, folder_id, code, lat, lng, status, updated_at')
    .single();

  if (error) throw error;
  return mapPoleRow(data);
}

/**
 * Cria ou atualiza um assinante vinculado a uma CTO no Supabase.
 */
export async function upsertSubscriber(subscriber) {
  if (!subscriber) return null;
  const payload = {
    id: subscriber.id ? String(subscriber.id) : `sub-${Date.now()}`,
    external_code: subscriber.external_code ?? subscriber.externalCode ?? null,
    full_name: String(subscriber.full_name ?? subscriber.fullName ?? '').trim(),
    phone: subscriber.phone ?? null,
    address: subscriber.address ?? null,
    neighborhood: subscriber.neighborhood ?? null,
    city: subscriber.city ?? null,
    lat: Number.isFinite(Number(subscriber.lat)) ? Number(subscriber.lat) : null,
    lng: Number.isFinite(Number(subscriber.lng)) ? Number(subscriber.lng) : null,
    cto_box_id: subscriber.cto_box_id ?? subscriber.ctoBoxId ?? null,
    port_number: subscriber.port_number ?? subscriber.portNumber ?? null,
    onu_serial: subscriber.onu_serial ?? subscriber.onuSerial ?? null,
    plan_name: subscriber.plan_name ?? subscriber.planName ?? null,
    status: subscriber.status || 'ATIVO',
  };

  if (!payload.full_name) {
    throw new Error('Nome do assinante é obrigatório.');
  }

  const { data, error } = await supabase
    .from('subscribers')
    .upsert(payload, { onConflict: 'id' })
    .select(
      'id, external_code, full_name, phone, address, neighborhood, city, lat, lng, cto_box_id, port_number, onu_serial, plan_name, status'
    )
    .single();

  if (error) throw error;
  return data;
}

export function emitFtthMasterSync(table, payload) {
  const data = { table, payload, ts: Date.now() };
  try {
    localStorage.setItem("optiflow_master_sync_event", JSON.stringify(data));
  } catch {}
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel("optiflow-master-broadcast");
      bc.postMessage(data);
      bc.close();
    }
  } catch {}
}
