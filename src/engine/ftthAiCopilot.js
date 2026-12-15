import { calcOpticalPowerDbm, classifySignal } from './opticalEngine';

function normalizeText(value = '') {
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function getBoxFreePorts(box) {
  const total = Number(box?.totalPorts ?? box?.ports ?? box?.capacity ?? 16);
  const used = Number(box?.usedPorts ?? box?.occupiedPorts ?? 0);
  if (!Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, total - (Number.isFinite(used) ? used : 0));
}

function findMatchingBox(text, boxes = []) {
  const norm = normalizeText(text);
  for (const box of boxes) {
    const code = normalizeText(box?.code || '');
    const name = normalizeText(box?.name || '');
    const id = normalizeText(String(box?.id ?? ''));
    if (code && norm.includes(code)) return box;
    if (name && norm.includes(name)) return box;
    if (id && id.length >= 2 && new RegExp(`\\b${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(norm)) {
      return box;
    }
  }
  return null;
}

export function buildNetworkSummary({ boxes = [], cables = [], orders = [], role = 'EXECUCAO' }) {
  const ctos = boxes.filter((b) => String(b?.type || '').toUpperCase() === 'CTO');
  const ceos = boxes.filter((b) => String(b?.type || '').toUpperCase() === 'CEO');
  const freePortsTotal = ctos.reduce((acc, b) => acc + getBoxFreePorts(b), 0);
  const boxesWithFreePorts = boxes.filter((b) => getBoxFreePorts(b) > 0);
  const openOrders = orders.filter((o) => String(o?.status || '').toUpperCase() !== 'CONCLUIDA');
  const totalMeters = cables.reduce((acc, c) => acc + Number(c?.meters || 350), 0);

  return {
    role,
    totalBoxes: boxes.length,
    ctoCount: ctos.length,
    ceoCount: ceos.length,
    cableCount: cables.length,
    totalMeters,
    freePortsTotal,
    boxesWithFreePortsCount: boxesWithFreePorts.length,
    openOrdersCount: openOrders.length,
    doneOrdersCount: orders.length - openOrders.length,
  };
}

export function runAiCommand({
  prompt = '',
  role = 'EXECUCAO',
  boxes = [],
  cables = [],
  orders = [],
}) {
  const raw = String(prompt || '').trim();
  const norm = normalizeText(raw);
  const isMaster = ['CHEFE', 'MASTER', 'ADMIN', 'COORDENADOR'].includes(
    normalizeText(role).toUpperCase()
  );

  if (!norm) {
    return {
      reply: 'Digite um comando ou toque em um atalho rapido para eu agir no mapa, nas caixas ou nas OS.',
      actions: [],
    };
  }

  const summary = buildNetworkSummary({ boxes, cables, orders, role });
  const matchedBox = findMatchingBox(norm, boxes);

  // 1. Resumo / status geral da rede (especialmente util para Chefe/Master e Campo)
  if (
    norm.includes('resumo') ||
    norm.includes('status') ||
    norm.includes('saude') ||
    norm.includes('diagnostico') ||
    norm.includes('panorama')
  ) {
    const perfilLabel = isMaster ? 'Chefe / Master' : 'Funcionario / Campo';
    return {
      reply:
        `Perfil ${perfilLabel}: ${summary.totalBoxes} caixa(s) (${summary.ctoCount} CTO, ${summary.ceoCount} CEO), ` +
        `${summary.cableCount} cabo(s) (~${summary.totalMeters} m), ${summary.freePortsTotal} porta(s) livre(s) e ` +
        `${summary.openOrdersCount} OS aberta(s).`,
      actions: [],
    };
  }

  // 2. Filtrar caixas com portas livres
  if (
    (norm.includes('porta') && (norm.includes('livre') || norm.includes('vaga') || norm.includes('disponivel'))) ||
    norm.includes('so cto livre') ||
    norm.includes('cto livre')
  ) {
    const enableFilter = !norm.includes('mostrar todas') && !norm.includes('limpar filtro');
    return {
      reply: enableFilter
        ? `Filtro de portas livres ativado: ${summary.boxesWithFreePortsCount} caixa(s) com vaga (${summary.freePortsTotal} porta(s) livre(s) no total).`
        : 'Filtro de portas livres removido; exibindo todas as caixas.',
      actions: [{ type: 'SET_ONLY_FREE_PORTS', value: enableFilter }],
    };
  }

  // 3. Focar / localizar / abrir caixa ou ponto no mapa
  if (
    norm.includes('focar') ||
    norm.includes('localizar') ||
    norm.includes('ir para') ||
    norm.includes('mostrar') ||
    norm.includes('inspecionar') ||
    matchedBox
  ) {
    const targetBox = matchedBox || boxes[0];
    if (!targetBox) {
      return {
        reply: 'Nao encontrei nenhuma caixa cadastrada na area atual para focar.',
        actions: [],
      };
    }
    const freePorts = getBoxFreePorts(targetBox);
    return {
      reply: `Focando ${targetBox.code || targetBox.name || 'Caixa'} no mapa (${freePorts} porta(s) livre(s)).`,
      actions: [
        { type: 'SELECT_BOX', box: targetBox },
        {
          type: 'FOCUS_TARGET',
          target: {
            id: targetBox.id,
            code: targetBox.code || targetBox.name,
            lat: Number(targetBox.lat ?? -6.067),
            lng: Number(targetBox.lng ?? -49.902),
          },
        },
      ],
    };
  }

  // 4. Criar Ordem de Servico (OS)
  if (
    norm.includes('nova os') ||
    norm.includes('criar os') ||
    norm.includes('abrir os') ||
    norm.includes('vistoria') ||
    norm.includes('ativacao') ||
    norm.includes('ordem de servico')
  ) {
    const box = matchedBox || boxes[0];
    const cleanTitle = raw.length > 4 ? raw : `Vistoria / Ativacao - ${box?.code || 'CTO-01'}`;
    const newOrder = {
      id: Date.now(),
      title: cleanTitle,
      boxId: box?.id ?? null,
      boxCode: box?.code || box?.name || 'CTO-01',
      lat: Number(box?.lat ?? -6.067),
      lng: Number(box?.lng ?? -49.902),
      status: 'ABERTA',
      createdAt: 'Agora (IA)',
    };

    return {
      reply: `OS criada para ${newOrder.boxCode}: "${newOrder.title}".`,
      actions: [
        { type: 'CREATE_ORDER', order: newOrder },
        {
          type: 'FOCUS_TARGET',
          target: {
            id: newOrder.boxId,
            code: newOrder.boxCode,
            lat: newOrder.lat,
            lng: newOrder.lng,
          },
        },
      ],
    };
  }

  // 5. Concluir OS aberta mais recente
  if (norm.includes('concluir os') || norm.includes('finalizar os') || norm.includes('fechar os')) {
    const openOrder = orders.find((o) => String(o?.status || '').toUpperCase() !== 'CONCLUIDA');
    if (!openOrder) {
      return {
        reply: 'Nao ha nenhuma OS aberta no momento para concluir.',
        actions: [],
      };
    }
    return {
      reply: `OS "${openOrder.title || openOrder.boxCode || openOrder.id}" marcada como CONCLUIDA.`,
      actions: [{ type: 'COMPLETE_ORDER', orderId: openOrder.id }],
    };
  }

  // 6. Calculo optico rapido (dBm / splitter / fusoes)
  if (norm.includes('dbm') || norm.includes('optica') || norm.includes('sinal') || norm.includes('splitter')) {
    const splitterMatch = raw.match(/1:\d+/);
    const splitterRatio = splitterMatch ? splitterMatch[0] : '1:8';
    const fusionsMatch = norm.match(/(\d+)\s*fus/);
    const fusionCount = fusionsMatch ? Number(fusionsMatch[1]) : 2;
    const rxDbm = calcOpticalPowerDbm({
      oltTxDbm: 3.0,
      meters: summary.totalMeters || 400,
      splitterRatio,
      fusionCount,
    });
    const signal = classifySignal(rxDbm);

    return {
      reply: `Estimativa optica (${splitterRatio}, ${fusionCount} fusao(oes), ~${summary.totalMeters || 400} m): ${rxDbm} dBm (${signal.label}).`,
      actions: [],
    };
  }

  // 7. Limpar destaques / filtros
  if (norm.includes('limpar') || norm.includes('resetar')) {
    return {
      reply: 'Destaques OTDR e filtros limpos no painel.',
      actions: [
        { type: 'CLEAR_HIGHLIGHTS' },
        { type: 'SET_ONLY_FREE_PORTS', value: false },
      ],
    };
  }

  return {
    reply:
      'Comando nao reconhecido ainda. Tente pedir: "resumo da rede", "mostrar cto livre", "focar CTO-01", "nova os vistoria" ou "concluir os".',
    actions: [],
  };
}
