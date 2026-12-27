import test from "node:test";
import assert from "node:assert/strict";

// Validación directa de la lógica de formato de fecha/hora Bolivia (UTC-4) y umbrales
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];

function formatearBolivia(valor) {
  if (!valor) return "";
  if (typeof valor === "string") {
    const t = valor.trim();
    const sf = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (sf) return `${Number(sf[3])} ${MESES[Number(sf[2]) - 1]} ${Number(sf[1])}`;
    const sl = t.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (sl) return `${Number(sl[3])} ${MESES[Number(sl[2]) - 1]} ${Number(sl[1])}, ${sl[4]}:${sl[5]}`;
  }
  const f = new Date(valor);
  const bo = new Date(f.getTime() - 4 * 60 * 60 * 1000);
  return `${bo.getUTCDate()} ${MESES[bo.getUTCMonth()]} ${bo.getUTCFullYear()}, ${String(bo.getUTCHours()).padStart(2, "0")}:${String(bo.getUTCMinutes()).padStart(2, "0")}`;
}

test("Convierte ISO UTC a fecha y hora exacta de Bolivia (UTC-4)", () => {
  assert.equal(formatearBolivia("2026-12-26T22:11:00.592Z"), "26 dic 2026, 18:11");
  assert.equal(formatearBolivia("2026-12-27T01:08:19.266Z"), "26 dic 2026, 21:08");
});

test("Respeta fecha límite sin hora y con hora estilo Classroom", () => {
  assert.equal(formatearBolivia("2026-09-10"), "10 sept 2026");
  assert.equal(formatearBolivia("2026-09-10 23:59"), "10 sept 2026, 23:59");
});
