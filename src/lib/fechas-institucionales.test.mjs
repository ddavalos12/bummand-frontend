import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DIA_CORTE_MENSUAL_BANCARIO,
  DIA_ENVIO_PASAJES,
  esPeriodoHabilitadoEnvio24LaPaz,
  generarMesesGestion,
  obtenerEtiquetaRangoGestion,
  obtenerMesActualLaPaz,
  obtenerPeriodoCorteDesdeComponentes,
  obtenerPeriodoCorteDesdeFechaIso,
  obtenerRangoMes,
  obtenerRangoMesAnteriorLaPaz,
  obtenerTextoAperturaPeriodo24,
} from "./fechas-institucionales.ts";

describe("Utilidades de fechas institucionales y corte bancario día 25 (25..24)", () => {
  it("usa día 25 como corte mensual bancario y día 24 como cierre/envío de pasajes", () => {
    assert.equal(DIA_CORTE_MENSUAL_BANCARIO, 25);
    assert.equal(DIA_ENVIO_PASAJES, 24);

    assert.deepEqual(obtenerPeriodoCorteDesdeComponentes(2026, 12, 24), {
      ano: 2026,
      mes: 12,
    });
    assert.deepEqual(obtenerPeriodoCorteDesdeComponentes(2026, 12, 25), {
      ano: 2027,
      mes: 1,
    });
    assert.deepEqual(obtenerPeriodoCorteDesdeComponentes(2027, 1, 24), {
      ano: 2027,
      mes: 1,
    });
    assert.deepEqual(obtenerPeriodoCorteDesdeComponentes(2027, 1, 25), {
      ano: 2027,
      mes: 2,
    });
  });

  it("calcula el periodo de corte desde fecha ISO con cruce de año 2026 -> 2027", () => {
    assert.equal(obtenerPeriodoCorteDesdeFechaIso("2026-11-24"), "2026-11");
    assert.equal(obtenerPeriodoCorteDesdeFechaIso("2026-11-25"), "2026-12");
    assert.equal(obtenerPeriodoCorteDesdeFechaIso("2026-12-24"), "2026-12");
    assert.equal(obtenerPeriodoCorteDesdeFechaIso("2026-12-25"), "2027-01");
    assert.equal(obtenerPeriodoCorteDesdeFechaIso("2027-01-24"), "2027-01");
    assert.equal(obtenerPeriodoCorteDesdeFechaIso("2027-01-25"), "2027-02");
  });

  it("calcula el rango oficial 25..24 para cada mes institucional incluyendo cruce de año", () => {
    assert.deepEqual(obtenerRangoMes("2026-12"), {
      mes_iso: "2026-12",
      inicio: "2026-11-25",
      fin: "2026-12-24",
    });
    assert.deepEqual(obtenerRangoMes("2027-01"), {
      mes_iso: "2027-01",
      inicio: "2026-12-25",
      fin: "2027-01-24",
    });
    assert.deepEqual(obtenerRangoMes("2027-02"), {
      mes_iso: "2027-02",
      inicio: "2027-01-25",
      fin: "2027-02-24",
    });
  });

  it("inicia en Noviembre 2026 (sin meses vacíos de octubre para atrás) e incluye Diciembre 2026 y Enero 2027", () => {
    const meses = generarMesesGestion();
    const claves = meses.map((m) => m.clave);
    assert.ok(!claves.includes("2026-10"), "No debe incluir Octubre 2026");
    assert.ok(!claves.includes("2026-03"), "No debe incluir Marzo 2026");
    assert.ok(claves.includes("2026-11"), "Debe incluir Noviembre 2026");
    assert.ok(claves.includes("2026-12"), "Debe incluir Diciembre 2026");
    assert.ok(claves.includes("2027-01"), "Debe incluir Enero 2027");
    assert.equal(claves[claves.length - 1], "2026-11");

    const actual = meses.find((m) => m.es_actual);
    assert.equal(actual?.clave, obtenerMesActualLaPaz());

    const etiqueta = obtenerEtiquetaRangoGestion(meses);
    assert.ok(etiqueta.startsWith("Noviembre 2026 a "));
  });

  it("habilita envío de Diciembre 2026 el 24/12/2026 y bloquea Enero 2027 hasta el 24 de enero 2027", () => {
    assert.equal(obtenerTextoAperturaPeriodo24("Diciembre 2026"), "24 de diciembre 2026");
    assert.equal(obtenerTextoAperturaPeriodo24("Enero 2027"), "24 de enero 2027");
    assert.equal(obtenerTextoAperturaPeriodo24("2027-01"), "24 de enero 2027");

    // Con simular_dia_24 = false, el 24/12/2026 Diciembre 2026 está habilitado y Enero 2027 no
    assert.equal(esPeriodoHabilitadoEnvio24LaPaz("Diciembre 2026", false), true);
    assert.equal(esPeriodoHabilitadoEnvio24LaPaz("Enero 2027", false), false);
    assert.equal(esPeriodoHabilitadoEnvio24LaPaz("Enero 2027", true), true);
  });

  it("retrocede correctamente mes por mes con obtenerRangoMesAnteriorLaPaz cruzando 2027 -> 2026", () => {
    const dic_2026 = obtenerRangoMesAnteriorLaPaz("2027-01");
    assert.deepEqual(dic_2026, {
      mes_iso: "2026-12",
      inicio: "2026-11-25",
      fin: "2026-12-24",
    });

    const nov_2026 = obtenerRangoMesAnteriorLaPaz(dic_2026.mes_iso);
    assert.deepEqual(nov_2026, {
      mes_iso: "2026-11",
      inicio: "2026-10-25",
      fin: "2026-11-24",
    });
  });
});
