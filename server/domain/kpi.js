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
  const source = String(csvText || '');
  const records = [];
  let fields = [];
  let field = '';
  let inQuotes = false;
  let line = 1;
  let recordLine = 1;
  const errors = [];

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (char === '"') {
      if (inQuotes && source[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (inQuotes) {
        inQuotes = false;
      } else if (!field.trim()) {
        field = '';
        inQuotes = true;
      } else {
        field += char;
      }
    } else if (char === ',' && !inQuotes) {
      fields.push(field.trim());
      field = '';
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && source[i + 1] === '\n') i += 1;
      fields.push(field.trim());
      if (fields.some(Boolean)) records.push({ fields, row: recordLine });
      fields = [];
      field = '';
      line += 1;
      recordLine = line;
    } else {
      field += char;
      if (char === '\n' || char === '\r') {
        if (char === '\r' && source[i + 1] === '\n') {
          field += source[i + 1];
          i += 1;
        }
        line += 1;
      }
    }
  }
  fields.push(field.trim());
  if (inQuotes) {
    errors.push({ row: recordLine, error: 'Unterminated quoted field' });
  } else if (fields.some(Boolean)) {
    records.push({ fields, row: recordLine });
  }

  if (records.length === 0) {
    return { readings: [], errors: errors.length ? errors : [{ row: 1, error: 'CSV is empty' }] };
  }

  const validSet = new Set(validKpiIds);
  const readings = [];
  const startIdx = records[0].fields[0].toLowerCase() === 'kpiid' ? 1 : 0;
  for (let i = startIdx; i < records.length; i += 1) {
    const { fields: parts, row: rowNum } = records[i];
    if (parts.length < 2) {
      errors.push({ row: rowNum, error: 'Expected at least kpiId,value' });
      continue;
    }
    const [kpiId, rawVal, measuredAt, ...noteParts] = parts;
    if (!kpiId || (validSet.size > 0 && !validSet.has(kpiId))) {
      errors.push({ row: rowNum, error: `Unknown kpiId '${kpiId}'` });
      continue;
    }
    if (!rawVal) {
      errors.push({ row: rowNum, error: 'Invalid numeric value' });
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
