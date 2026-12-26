import assert from "node:assert/strict";
import test from "node:test";
import { consolidarSolicitudesPorBecario } from "./consolidacion-pasajes.ts";

function crearSolicitud(parcial = {}) {
  return {
    id: 1,
    becario_id: 15,
    becario_nombre: "Gonzalo Valencia Laura",
    iniciales: "GV",
    carrera: "Contaduría Pública",
    unidad: "Contabilidad e Impuestos",
    lugar_practicas: "Oficina Central",
    responsable_mentor: "Mentor",
    apoyo_resumen: "Apoyo",
    periodo: "Diciembre 2026",
    tipo_actividad: "Prácticas",
    monto_total_centavos: 0,
    monto_devolucion_centavos: 0,
    monto_liquido_pagable: 0,
    monto_liquido_pagable_centavos: 0,
    estado: "borrador",
    fecha_envio: "2026-12-24",
    recorridos: [],
    ...parcial,
  };
}

test("consolida múltiples solicitudes del mismo becario en una sola fila con montos y recorridos sumados", () => {
  const s1 = crearSolicitud({
    id: 33,
    becario_id: 15,
    becario_nombre: "Gonzalo Valencia Laura",
    periodo: "Diciembre 2026",
    monto_total_centavos: 2400,
    monto_devolucion_centavos: 1920,
    recorridos: [
      { id: 583, fecha: "2026-12-24", tramo: "ida", origen: "Río Seco", destino: "Oficina", tarifa: 12, apoyo_realizado: "" },
      { id: 584, fecha: "2026-12-24", tramo: "vuelta", origen: "Oficina", destino: "Río Seco", tarifa: 12, apoyo_realizado: "" },
    ],
  });
  const s2 = crearSolicitud({
    id: 7,
    becario_id: 15,
    becario_nombre: "Gonzalo Valencia Laura",
    periodo: "Noviembre 2026",
    monto_total_centavos: 8400,
    monto_devolucion_centavos: 6720,
    recorridos: [
      { id: 19, fecha: "2026-11-25", tramo: "ida", origen: "UPEA", destino: "Oficina", tarifa: 42, apoyo_realizado: "" },
      { id: 20, fecha: "2026-11-25", tramo: "vuelta", origen: "Oficina", destino: "UPEA", tarifa: 42, apoyo_realizado: "" },
    ],
  });
  const s3 = crearSolicitud({
    id: 6,
    becario_id: 22,
    becario_nombre: "Matías José Uri Flores",
    iniciales: "MJ",
    periodo: "Diciembre 2026",
    monto_total_centavos: 3700,
    monto_devolucion_centavos: 2960,
    recorridos: [
      { id: 15, fecha: "2026-11-25", tramo: "ida", origen: "23 de Marzo", destino: "Oficina", tarifa: 37, apoyo_realizado: "" },
    ],
  });

  const filas = consolidarSolicitudesPorBecario([s1, s3, s2]);

  assert.equal(filas.length, 2);
  const gonzalo = filas.find((f) => f.becario_id === 15);
  assert.ok(gonzalo);
  assert.deepEqual(gonzalo.solicitud_ids, [33, 7]);
  assert.equal(gonzalo.recorridos.length, 4);
  assert.equal(gonzalo.monto_total_centavos, 10800);
  assert.equal(gonzalo.monto_devolucion_centavos, 8640);
  assert.equal(gonzalo.monto_liquido_pagable, 86.4);
  assert.equal(gonzalo.recorridos[0].fecha, "2026-12-24");
});

test("deduplica recorridos por ID y prioriza estado pendiente sobre aprobado", () => {
  const sAprobada = crearSolicitud({
    id: 10,
    becario_id: 9,
    becario_nombre: "José Marcos",
    estado: "aprobado_administracion",
    recorridos: [
      { id: 100, fecha: "2026-12-10", tramo: "ida", origen: "A", destino: "B", tarifa: 10, apoyo_realizado: "" },
    ],
  });
  const sPendiente = crearSolicitud({
    id: 40,
    becario_id: 9,
    becario_nombre: "José Marcos",
    estado: "pendiente",
    recorridos: [
      { id: 100, fecha: "2026-12-10", tramo: "ida", origen: "A", destino: "B", tarifa: 10, apoyo_realizado: "" },
      { id: 101, fecha: "2026-12-26", tramo: "ida", origen: "A", destino: "B", tarifa: 5, apoyo_realizado: "" },
    ],
  });

  const filas = consolidarSolicitudesPorBecario([sAprobada, sPendiente]);
  assert.equal(filas.length, 1);
  assert.equal(filas[0].estado, "pendiente");
  assert.equal(filas[0].recorridos.length, 2);
  assert.equal(filas[0].monto_total_centavos, 1500);
  assert.equal(filas[0].monto_devolucion_centavos, 1200);
});
