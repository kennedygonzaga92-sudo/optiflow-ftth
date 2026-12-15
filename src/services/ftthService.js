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
    const term = search.trim();
    query = query.or(
      `full_name.ilike.%${term}%,external_code.ilike.%${term}%,onu_serial.ilike.%${term}%,address.ilike.%${term}%`
    );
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
