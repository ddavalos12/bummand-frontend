import test from "node:test";
import assert from "node:assert/strict";

function obtenerLetraInciso(indice_cero) {
  if (!Number.isFinite(indice_cero) || indice_cero < 0) return "A";
  let n = Math.floor(indice_cero);
  let resultado = "";
  while (n >= 0) {
    resultado = String.fromCharCode(65 + (n % 26)) + resultado;
    n = Math.floor(n / 26) - 1;
  }
  return resultado;
}

function normalizarIncisoAlfabetico(valor) {
  if (typeof valor !== "string") return "";
  const limpio = valor.trim().toUpperCase().replace(/[).:\s]+$/g, "");
  return /^[A-Z]+$/.test(limpio) ? limpio : "";
}

test("genera letras A..Z, AA..AZ, BA..ZZ, AAA hacia el infinito", () => {
  assert.equal(obtenerLetraInciso(0), "A");
  assert.equal(obtenerLetraInciso(1), "B");
  assert.equal(obtenerLetraInciso(25), "Z");
  assert.equal(obtenerLetraInciso(26), "AA");
  assert.equal(obtenerLetraInciso(27), "AB");
  assert.equal(obtenerLetraInciso(51), "AZ");
  assert.equal(obtenerLetraInciso(52), "BA");
  assert.equal(obtenerLetraInciso(701), "ZZ");
  assert.equal(obtenerLetraInciso(702), "AAA");
});

test("normaliza incisos alfabéticos simples y compuestos sin truncar", () => {
  assert.equal(normalizarIncisoAlfabetico("a"), "A");
  assert.equal(normalizarIncisoAlfabetico(" aa) "), "AA");
  assert.equal(normalizarIncisoAlfabetico("ab."), "AB");
  assert.equal(normalizarIncisoAlfabetico("aaa"), "AAA");
  assert.equal(normalizarIncisoAlfabetico("123"), "");
  assert.equal(normalizarIncisoAlfabetico(""), "");
});
