/**
 * Utilidades para incisos alfabéticos infinitos (secuencia biyectiva base 26):
 * 0 -> "A", 1 -> "B", ..., 25 -> "Z", 26 -> "AA", 27 -> "AB", ..., 701 -> "ZZ", 702 -> "AAA", ...
 */

export function obtenerLetraInciso(indice_cero: number): string {
  if (!Number.isFinite(indice_cero) || indice_cero < 0) {
    return "A";
  }
  let n = Math.floor(indice_cero);
  let resultado = "";
  while (n >= 0) {
    resultado = String.fromCharCode(65 + (n % 26)) + resultado;
    n = Math.floor(n / 26) - 1;
  }
  return resultado;
}

export function normalizarIncisoAlfabetico(valor: unknown): string {
  if (typeof valor !== "string") return "";
  const limpio = valor.trim().toUpperCase().replace(/[).:\s]+$/g, "");
  return /^[A-Z]+$/.test(limpio) ? limpio : "";
}

export function esIncisoAlfabeticoValido(valor: unknown): boolean {
  return normalizarIncisoAlfabetico(valor).length > 0;
}

export function reindexarOpcionesInciso<T extends { inciso: string }>(
  opciones: T[]
): T[] {
  return opciones.map((opcion, indice) => ({
    ...opcion,
    inciso: obtenerLetraInciso(indice),
  }));
}
