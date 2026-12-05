export function computeKpiAchievement(kpi, latestValue) {
  if (!kpi || latestValue === null || latestValue === undefined || Number.isNaN(Number(latestValue))) {
    return null;
  }
  const baseline = Number(kpi.baseline);
  const target = Number(kpi.target);
  const val = Number(latestValue);
  const span = Math.abs(target - baseline);

  if (span === 0) {
    if (kpi.direction === 'lower') return val <= target ? 100 : 0;
    return val >= target ? 100 : 0;
  }

  let pct;
  if (kpi.direction === 'lower') {
    pct = ((baseline - val) / (baseline - target)) * 100;
  } else {
    pct = ((val - baseline) / (target - baseline)) * 100;
  }
  return Math.max(0, Math.min(150, Math.round(pct * 10) / 10));
}

export function summarizePilotKpis(challengeKpis = [], kpiReadings = []) {
  return challengeKpis.map((kpi) => {
    const readings = kpiReadings.filter((r) => r.kpiId === kpi.id);
    const latest = readings.length > 0 ? readings[readings.length - 1] : null;
    const achievementPct = latest ? computeKpiAchievement(kpi, latest.value) : null;
    return {
      ...kpi,
      latestValue: latest ? latest.value : null,
      readingsCount: readings.length,
      achievementPct,
    };
  });
}

export function parseKpiCsv(csvText, validKpiIds = []) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { readings: [], errors: [{ row: 1, error: 'CSV is empty' }] };
  }

  const validSet = new Set(validKpiIds);
  const readings = [];
  const errors = [];

  const startIdx = lines[0].toLowerCase().startsWith('kpiid,') ? 1 : 0;
  for (let i = startIdx; i < lines.length; i += 1) {
    const rowNum = i + 1;
    const parts = lines[i].split(',').map((p) => p.trim());
    if (parts.length < 2) {
      errors.push({ row: rowNum, error: 'Expected at least kpiId,value' });
      continue;
    }
    const [kpiId, rawVal, measuredAt, ...noteParts] = parts;
    if (!kpiId || (validSet.size > 0 && !validSet.has(kpiId))) {
      errors.push({ row: rowNum, error: `Unknown kpiId '${kpiId}'` });
      continue;
    }
    const value = Number(rawVal);
    if (!Number.isFinite(value)) {
      errors.push({ row: rowNum, error: `Invalid numeric value '${rawVal}'` });
      continue;
    }
    readings.push({
      kpiId,
      value,
      measuredAt: measuredAt || new Date().toISOString(),
      note: noteParts.join(',').trim(),
      row: rowNum,
    });
  }

  return { readings, errors };
}
