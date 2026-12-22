// Un número corto que cambia si cambia el valor (FNV-1a).
export function huella(valor: string | number | [number, number] | string[]): string {
  let h = 0x811c9dc5;
  for (const c of JSON.stringify(valor)) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 0x01000193);
  return (h >>> 0).toString(36);
}
