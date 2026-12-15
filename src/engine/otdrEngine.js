export function simulateOtdrCut({ cables = [], boxes = [], cutMeters = 250 }) {
  const dist = Math.max(0, Number(cutMeters || 0));
  let accumulated = 0;
  let impactedCable = null;

  for (const c of cables) {
    const len = Number(c.meters || 350);
    if (dist >= accumulated && dist <= accumulated + len) {
      impactedCable = { ...c, localMeters: Math.max(0, dist - accumulated) };
      break;
    }
    accumulated += len;
  }

  if (!impactedCable && cables.length > 0) {
    const last = cables[cables.length - 1];
    impactedCable = { ...last, localMeters: Number(last.meters || 350) };
  }

  const impactedBoxes = boxes.filter((b) => b.folderId === impactedCable?.folderId || b.type === 'CTO');
  const estimatedClients = impactedBoxes.reduce((acc, b) => acc + Math.max(1, 8 - Number(b.freePorts ?? 4)), 0);

  return {
    cutMeters: dist,
    impactedCable,
    impactedBoxes,
    estimatedClients,
  };
}
