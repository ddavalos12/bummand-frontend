export type EstadoSolicitudConsolidada =
  | "borrador"
  | "pendiente"
  | "revisado_supervisor"
  | "aprobado_administracion"
  | "aprobado"
  | "rechazado";

export interface RecorridoConsolidable {
  id: number;
  fecha: string;
  tramo: "ida" | "vuelta";
  origen: string;
  destino: string;
  tarifa: number;
  apoyo_realizado: string;
  tiene_gps?: boolean;
  calles_declaradas?: string;
  medio_transporte?: string;
  tipo_actividad?: string;
  detalle_tramos_json?: string;
}

export interface SolicitudConsolidable {
  id: number;
  solicitud_ids?: number[];
  periodos?: string[];
  becario_id?: number;
  ci?: string;
  becario_nombre: string;
  iniciales: string;
  carrera: string;
  unidad: string;
  lugar_practicas: string;
  responsable_mentor: string;
  supervisor_id?: number | null;
  supervisor_correo?: string | null;
  apoyo_resumen: string;
  periodo: string;
  tipo_actividad?: "Prácticas" | "Escuela de Líderes" | "Acciones de Servicio";
  monto_total_centavos: number;
  monto_devolucion_centavos: number;
  multas_asistencia_bs?: number;
  multas_asistencia_centavos?: number;
  monto_liquido_pagable?: number;
  monto_liquido_pagable_centavos?: number;
  estado: EstadoSolicitudConsolidada;
  observaciones?: string;
  fecha_envio: string;
  revisado_por_supervisor?: boolean;
  supervisor_revisor?: string | null;
  fecha_revision_supervisor?: string | null;
  administrador_nombre?: string | null;
  fecha_aprobacion_admin?: string | null;
  recorridos: RecorridoConsolidable[];
}

const PRIORIDAD_ESTADO: Record<EstadoSolicitudConsolidada, number> = {
  pendiente: 5,
  revisado_supervisor: 4,
  borrador: 3,
  rechazado: 2,
  aprobado_administracion: 1,
  aprobado: 0,
};

function normalizarClaveNombre(nombre?: string): string {
  return String(nombre || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function obtenerClaveBecario(solicitud: SolicitudConsolidable): string {
  if (typeof solicitud.becario_id === "number" && solicitud.becario_id > 0) {
    return `becario:${solicitud.becario_id}`;
  }
  const nombre_norm = normalizarClaveNombre(solicitud.becario_nombre);
  if (nombre_norm) {
    return `nombre:${nombre_norm}`;
  }
  return `solicitud:${solicitud.id}`;
}

function esActividadEscuelaLideres(tipo_actividad?: string | null): boolean {
  if (!tipo_actividad) return false;
  const normalizado = tipo_actividad
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  return normalizado.includes("escuela") && normalizado.includes("lider");
}

function resolverEstadoConsolidado(
  a: EstadoSolicitudConsolidada,
  b: EstadoSolicitudConsolidada
): EstadoSolicitudConsolidada {
  return (PRIORIDAD_ESTADO[a] ?? 0) >= (PRIORIDAD_ESTADO[b] ?? 0) ? a : b;
}

/**
 * Consolida una lista de solicitudes de pasajes para garantizar estrictamente
 * UNA sola fila por becario, unificando sus recorridos, montos y periodos.
 */
export function consolidarSolicitudesPorBecario<T extends SolicitudConsolidable>(
  solicitudes: readonly T[]
): T[] {
  const grupos = new Map<string, T[]>();

  for (const solicitud of solicitudes) {
    const clave = obtenerClaveBecario(solicitud);
    const existente = grupos.get(clave);
    if (existente) {
      existente.push(solicitud);
    } else {
      grupos.set(clave, [solicitud]);
    }
  }

  const resultado: T[] = [];

  for (const lista of grupos.values()) {
    const ordenadas = [...lista].sort((a, b) => b.id - a.id);
    const principal = ordenadas[0];

    if (ordenadas.length === 1) {
      resultado.push({
        ...principal,
        solicitud_ids:
          principal.solicitud_ids && principal.solicitud_ids.length > 0
            ? principal.solicitud_ids
            : [principal.id],
        periodos:
          principal.periodos && principal.periodos.length > 0
            ? principal.periodos
            : [principal.periodo],
      });
      continue;
    }

    const ids_unicos = Array.from(
      new Set(
        ordenadas.flatMap((s) =>
          s.solicitud_ids && s.solicitud_ids.length > 0 ? s.solicitud_ids : [s.id]
        )
      )
    );

    const periodos_unicos = Array.from(
      new Set(
        ordenadas
          .flatMap((s) =>
            s.periodos && s.periodos.length > 0 ? s.periodos : [s.periodo]
          )
          .map((p) => String(p || "").trim())
          .filter(Boolean)
      )
    );

    const mapa_recorridos = new Map<number, RecorridoConsolidable>();
    const recorridos_sin_id: RecorridoConsolidable[] = [];
    for (const s of ordenadas) {
      for (const r of s.recorridos || []) {
        if (typeof r.id === "number" && r.id > 0) {
          if (!mapa_recorridos.has(r.id)) {
            mapa_recorridos.set(r.id, r);
          }
        } else {
          recorridos_sin_id.push(r);
        }
      }
    }

    const recorridos_combinados = [
      ...Array.from(mapa_recorridos.values()),
      ...recorridos_sin_id,
    ].sort((a, b) => {
      const cmp_fecha = String(b.fecha || "").localeCompare(String(a.fecha || ""));
      if (cmp_fecha !== 0) return cmp_fecha;
      return (b.id || 0) - (a.id || 0);
    });

    const recorridos_reembolsables = recorridos_combinados.filter(
      (r) => !esActividadEscuelaLideres(r.tipo_actividad)
    );

    const monto_total_centavos =
      recorridos_combinados.length > 0
        ? recorridos_reembolsables.reduce(
            (acc, r) => acc + Math.round(Number(r.tarifa || 0) * 100),
            0
          )
        : ordenadas.reduce((acc, s) => acc + (s.monto_total_centavos || 0), 0);

    const monto_devolucion_centavos = Math.round((monto_total_centavos * 80) / 100);
    const monto_liquido_pagable = Number((monto_devolucion_centavos / 100).toFixed(2));

    const estado_consolidado = ordenadas.reduce<EstadoSolicitudConsolidada>(
      (acc, s) => resolverEstadoConsolidado(acc, s.estado),
      principal.estado
    );

    const fecha_envio_reciente = ordenadas
      .map((s) => s.fecha_envio)
      .filter(Boolean)
      .sort((a, b) => String(b).localeCompare(String(a)))[0] || principal.fecha_envio;

    const observaciones_combinadas = Array.from(
      new Set(
        ordenadas
          .map((s) => (s.observaciones || "").trim())
          .filter(Boolean)
      )
    ).join(" · ");

    resultado.push({
      ...principal,
      solicitud_ids: ids_unicos,
      periodos: periodos_unicos,
      periodo: periodos_unicos.join(" · ") || principal.periodo,
      monto_total_centavos,
      monto_devolucion_centavos,
      monto_liquido_pagable,
      monto_liquido_pagable_centavos: monto_devolucion_centavos,
      estado: estado_consolidado,
      observaciones: observaciones_combinadas || undefined,
      fecha_envio: fecha_envio_reciente,
      revisado_por_supervisor: ordenadas.every(
        (s) =>
          s.revisado_por_supervisor ||
          s.estado === "revisado_supervisor" ||
          s.estado === "aprobado" ||
          s.estado === "aprobado_administracion"
      ),
      supervisor_revisor:
        ordenadas.find((s) => s.supervisor_revisor)?.supervisor_revisor ??
        principal.supervisor_revisor,
      fecha_revision_supervisor:
        ordenadas.find((s) => s.fecha_revision_supervisor)?.fecha_revision_supervisor ??
        principal.fecha_revision_supervisor,
      administrador_nombre:
        ordenadas.find((s) => s.administrador_nombre)?.administrador_nombre ??
        principal.administrador_nombre,
      fecha_aprobacion_admin:
        ordenadas.find((s) => s.fecha_aprobacion_admin)?.fecha_aprobacion_admin ??
        principal.fecha_aprobacion_admin,
      recorridos: recorridos_combinados,
    });
  }

  return resultado;
}
