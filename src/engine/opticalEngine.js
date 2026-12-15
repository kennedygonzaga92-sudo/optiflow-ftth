export const ABNT_FIBERS = [
  { num: 1, name: 'Verde', hex: '#22c55e', text: '#052e16' },
  { num: 2, name: 'Amarelo', hex: '#eab308', text: '#422006' },
  { num: 3, name: 'Branco', hex: '#f8fafc', text: '#0f172a' },
  { num: 4, name: 'Azul', hex: '#3b82f6', text: '#eff6ff' },
  { num: 5, name: 'Vermelho', hex: '#ef4444', text: '#fef2f2' },
  { num: 6, name: 'Violeta', hex: '#a855f7', text: '#faf5ff' },
  { num: 7, name: 'Marrom', hex: '#92400e', text: '#fef3c7' },
  { num: 8, name: 'Rosa', hex: '#f472b6', text: '#500724' },
  { num: 9, name: 'Preto', hex: '#1e293b', text: '#f8fafc' },
  { num: 10, name: 'Cinza', hex: '#94a3b8', text: '#0f172a' },
  { num: 11, name: 'Laranja', hex: '#f97316', text: '#431407' },
  { num: 12, name: 'Aqua', hex: '#06b6d4', text: '#083344' },
];

export const SPLITTER_LOSS_DB = {
  '1:2': 3.7,
  '1:4': 7.3,
  '1:8': 10.6,
  '1:16': 13.9,
  '1:32': 17.2,
};

export function getFiberAbnt(fiberNumber) {
  const idx = (((Number(fiberNumber || 1) - 1) % 12) + 12) % 12;
  return ABNT_FIBERS[idx];
}

export function calcOpticalPowerDbm({
  oltTxDbm = 3.0,
  meters = 400,
  splitterRatio = '1:8',
  fusionCount = 2,
}) {
  const fiberLoss = (Number(meters || 0) / 1000) * 0.35;
  const fusionLoss = Number(fusionCount || 0) * 0.1;
  const splitLoss = SPLITTER_LOSS_DB[splitterRatio] ?? 10.6;
  return Number((Number(oltTxDbm) - fiberLoss - fusionLoss - splitLoss).toFixed(2));
}

export function classifySignal(rxDbm) {
  if (rxDbm >= -24) return { label: 'EXCELENTE', color: '#34d399' };
  if (rxDbm >= -27) return { label: 'ATENCAO', color: '#fbbf24' };
  return { label: 'CRITICO', color: '#f87171' };
}
