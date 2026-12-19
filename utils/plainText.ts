const namedEntities: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(value: string) {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    const lowerCode = code.toLowerCase();
    if (lowerCode.startsWith('#x')) {
      const point = Number.parseInt(lowerCode.slice(2), 16);
      return Number.isFinite(point) && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
    }
    if (lowerCode.startsWith('#')) {
      const point = Number.parseInt(lowerCode.slice(1), 10);
      return Number.isFinite(point) && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
    }
    return namedEntities[lowerCode] ?? entity;
  });
}

/** Converts rich-text fragments from imported exam data into safe readable text. */
export function plainText(value: string | null | undefined) {
  if (!value) return '';
  return decodeEntities(value
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(p|div|li|h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]*>/g, ''))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
