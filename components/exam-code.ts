const CODE_PATTERN = /^([A-Z0-9-]{1,24})_([A-Z0-9]{1,8})_(\d{8})(?:_(\d{3,}))?$/;

export function examCodeBase(termCode: string, waveCode: string, startsAt: string) {
  const date = new Date(startsAt);
  if (!Number.isFinite(date.valueOf())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${termCode.toUpperCase()}_${waveCode.toUpperCase()}_${values.year}${values.day}${values.month}`;
}

export function nextExamCode(termCode: string, waveCode: string, startsAt: string, usedCodes: Array<string | null | undefined>, minimumSequence = 0) {
  const base = examCodeBase(termCode, waveCode, startsAt);
  if (!base) return '';
  const existing = usedCodes.filter((code): code is string => typeof code === 'string');
  const used = new Set(existing.flatMap((code) => {
    const match = CODE_PATTERN.exec(code);
    return match?.[1] === termCode.toUpperCase() && match[2] === waveCode.toUpperCase() && match[3] === base.slice(base.lastIndexOf('_') + 1) && match[4]
      ? [Number(match[4])]
      : [];
  }));
  if (minimumSequence === 0 && !existing.includes(base)) return base;
  let sequence = Math.max(1, minimumSequence);
  while (used.has(sequence)) sequence += 1;
  return `${base}_${String(sequence).padStart(3, '0')}`;
}

export function examCodeSequence(value: string) {
  const match = CODE_PATTERN.exec(value.trim().toUpperCase());
  return match?.[4] ? Number(match[4]) : 0;
}
