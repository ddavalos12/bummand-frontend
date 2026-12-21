import type { HorarioApoyoSesion, Usuario } from "@/contextos/autenticacion-contexto";

export const ZONA_HORARIA_RECORDATORIOS = "America/La_Paz";
export const DESFASE_UTC_BOLIVIA_HORAS = -4;
export const ANTICIPACIONES_RECORDATORIO_MINUTOS = [30, 20, 10] as const;
export const DIAS_HORIZONTE_RECORDATORIOS = 10;
export const MAXIMO_RECORDATORIOS_PROGRAMADOS = 60;

const MINUTOS_INICIO_ESCUELA_LIDERES = 14 * 60 + 30;
const MINUTOS_FIN_ESCUELA_LIDERES = 16 * 60 + 30;
const MINUTOS_INICIO_RESPALDO = 8 * 60 + 30;
const MINUTOS_FIN_RESPALDO = 12 * 60 + 30;
const DURACION_DEFECTO_PRACTICA_MIN = 240;

const CLAVES_DIAS_SEMANA: Record<number, string[]> = {
  0: ["dom", "domingo"],
  1: ["lun", "lunes"],
  2: ["mar", "martes"],
  3: ["mie", "mié", "miercoles", "miércoles"],
  4: ["jue", "jueves"],
  5: ["vie", "viernes"],
  6: ["sab", "sáb", "sabado", "sábado"],
};

export type TipoRecordatorioSesion = "asistencia" | "pasajes";
export type OrigenJornadaWeb =
  | "practicas"
  | "escuela_lideres"
  | "evento"
  | "respaldo_institucional";

export interface EventoResumenRecordatorio {
  id: number;
  titulo: string;
  tipo_evento?: string;
  fecha: string;
  hora_inicio: string;
  hora_fin?: string;
  estado?: string;
  mi_asistencia?: unknown;
}

export interface EstadoRegistrosDiaWeb {
  fechas_asistencia_practicas: Set<string>;
  fechas_asistencia_escuela_lideres: Set<string>;
  eventos_asistidos_ids: Set<number>;
  fechas_pasajes_registrados: Set<string>;
}

export interface RecordatorioSesionWeb {
  id_clave: string;
  tipo: TipoRecordatorioSesion;
  origen: OrigenJornadaWeb;
  fecha_iso: string;
  hora_objetivo: string;
  minutos_antes: number;
  momento_disparo_ms: number;
  titulo: string;
  mensaje: string;
  etiqueta_jornada: string;
  evento_id?: number;
}

interface BloqueJornadaWeb {
  origen: OrigenJornadaWeb;
  etiqueta: string;
  minutos_inicio: number;
  minutos_fin: number;
  evento_id?: number;
}

function dosDigitos(valor: number): string {
  return String(valor).padStart(2, "0");
}

function formatearFechaIso(anio: number, mes: number, dia: number): string {
  return `${String(anio).padStart(4, "0")}-${dosDigitos(mes)}-${dosDigitos(dia)}`;
}

function formatearHoraMinutos(minutos_totales: number): string {
  const seguro = Math.max(0, Math.min(23 * 60 + 59, minutos_totales));
  return `${dosDigitos(Math.floor(seguro / 60))}:${dosDigitos(seguro % 60)}`;
}

function construirInstanteMsDesdeBolivia(
  anio: number,
  mes: number,
  dia: number,
  hora: number,
  minuto: number
): number {
  return Date.UTC(anio, mes - 1, dia, hora - DESFASE_UTC_BOLIVIA_HORAS, minuto, 0, 0);
}

export function parsearMinutosHora(texto?: string | null): number | null {
  if (!texto) return null;
  const coincidencia = /^(\d{1,2}):(\d{2})(?::\d{2})?/.exec(texto.trim());
  if (!coincidencia) return null;
  const hora = Number(coincidencia[1]);
  const minuto = Number(coincidencia[2]);
  if (
    Number.isNaN(hora) ||
    Number.isNaN(minuto) ||
    hora < 0 ||
    hora > 23 ||
    minuto < 0 ||
    minuto > 59
  ) {
    return null;
  }
  return hora * 60 + minuto;
}

export function parsearRangoHorarioWeb(
  rango?: string | null
): { inicio: number; fin: number } | null {
  if (!rango) return null;
  const limpio = rango.trim();
  if (!limpio || limpio === "-" || limpio === "—") return null;

  const coincidencias = [...limpio.matchAll(/(\d{1,2}:\d{2})/g)];
  if (coincidencias.length === 0) return null;

  const inicio = parsearMinutosHora(coincidencias[0][1]);
  if (inicio === null) return null;

  let fin = Math.min(23 * 60 + 30, inicio + DURACION_DEFECTO_PRACTICA_MIN);
  if (coincidencias.length >= 2) {
    const fin_parseado = parsearMinutosHora(coincidencias[1][1]);
    if (fin_parseado !== null && fin_parseado > inicio) {
      fin = fin_parseado;
    }
  }
  return { inicio, fin };
}

function tieneHorarioSemanalValido(
  horario_semanal?: Record<string, string> | null
): boolean {
  if (!horario_semanal || typeof horario_semanal !== "object") return false;
  return Object.values(horario_semanal).some(
    (valor) => parsearRangoHorarioWeb(valor) !== null
  );
}

function obtenerBloquesApoyoParaDia(
  horarios_apoyo: HorarioApoyoSesion[],
  dia_semana: number
): BloqueJornadaWeb[] {
  const bloques: BloqueJornadaWeb[] = [];
  for (const horario of horarios_apoyo) {
    if (horario.dia_semana !== dia_semana || horario.activo === false) continue;
    const inicio = parsearMinutosHora(horario.hora_inicio);
    if (inicio === null) continue;
    const fin_crudo = parsearMinutosHora(horario.hora_fin);
    const fin =
      fin_crudo !== null && fin_crudo > inicio
        ? fin_crudo
        : Math.min(23 * 60 + 30, inicio + DURACION_DEFECTO_PRACTICA_MIN);
    const turno = (horario.turno || "").trim();
    bloques.push({
      origen: "practicas",
      etiqueta: turno ? `jornada de prácticas (${turno})` : "jornada de prácticas",
      minutos_inicio: inicio,
      minutos_fin: fin,
    });
  }
  return bloques;
}

function obtenerBloqueSemanalParaDia(
  horario_semanal: Record<string, string> | null | undefined,
  dia_semana: number
): BloqueJornadaWeb | null {
  if (!horario_semanal) return null;
  const claves_validas = CLAVES_DIAS_SEMANA[dia_semana] || [];
  for (const [clave, valor] of Object.entries(horario_semanal)) {
    if (!claves_validas.includes(clave.trim().toLowerCase())) continue;
    const rango = parsearRangoHorarioWeb(valor);
    if (!rango) continue;
    return {
      origen: "practicas",
      etiqueta: "jornada de prácticas",
      minutos_inicio: rango.inicio,
      minutos_fin: rango.fin,
    };
  }
  return null;
}

function tieneAsistenciaRegistrada(
  estado: EstadoRegistrosDiaWeb,
  fecha_iso: string,
  origen: OrigenJornadaWeb,
  evento_id?: number
): boolean {
  if (origen === "evento") {
    return evento_id !== undefined && estado.eventos_asistidos_ids.has(evento_id);
  }
  if (origen === "escuela_lideres") {
    return estado.fechas_asistencia_escuela_lideres.has(fecha_iso);
  }
  return estado.fechas_asistencia_practicas.has(fecha_iso);
}

export function crearEstadoRegistrosVacio(): EstadoRegistrosDiaWeb {
  return {
    fechas_asistencia_practicas: new Set<string>(),
    fechas_asistencia_escuela_lideres: new Set<string>(),
    eventos_asistidos_ids: new Set<number>(),
    fechas_pasajes_registrados: new Set<string>(),
  };
}

export function extraerEstadoRegistrosWeb(parametros: {
  historial_asistencias?: Array<Record<string, unknown>>;
  solicitudes_pasajes?: Array<{ recorridos?: Array<{ fecha?: string }> }>;
  eventos?: EventoResumenRecordatorio[];
}): EstadoRegistrosDiaWeb {
  const estado = crearEstadoRegistrosVacio();

  for (const registro of parametros.historial_asistencias || []) {
    const fecha_cruda = String(registro.fecha ?? registro.created_at ?? "").trim();
    const coincidencia = /^(\d{4}-\d{2}-\d{2})/.exec(fecha_cruda);
    if (!coincidencia) continue;
    const tipo = String(registro.tipo ?? registro.tipo_asistencia ?? "practicas")
      .toLowerCase()
      .trim();
    if (tipo.includes("escuela")) {
      estado.fechas_asistencia_escuela_lideres.add(coincidencia[1]);
    } else {
      estado.fechas_asistencia_practicas.add(coincidencia[1]);
    }
  }

  for (const evento of parametros.eventos || []) {
    if (evento.mi_asistencia) {
      estado.eventos_asistidos_ids.add(evento.id);
    }
  }

  for (const solicitud of parametros.solicitudes_pasajes || []) {
    for (const recorrido of solicitud.recorridos || []) {
      const coincidencia = /^(\d{4}-\d{2}-\d{2})/.exec(String(recorrido.fecha ?? "").trim());
      if (coincidencia) {
        estado.fechas_pasajes_registrados.add(coincidencia[1]);
      }
    }
  }

  return estado;
}

export function calcularRecordatoriosSesionWeb(parametros: {
  usuario: Usuario | null;
  ahora_referencia?: Date;
  eventos_proximos?: EventoResumenRecordatorio[];
  estado_registros?: EstadoRegistrosDiaWeb;
  dias_horizonte?: number;
  maximo_notificaciones?: number;
}): RecordatorioSesionWeb[] {
  const { usuario } = parametros;
  if (!usuario || usuario.rol.toLowerCase().trim() !== "becario") {
    return [];
  }

  const ahora_ms = (parametros.ahora_referencia ?? new Date()).getTime();
  const dias_horizonte = parametros.dias_horizonte ?? DIAS_HORIZONTE_RECORDATORIOS;
  const maximo = parametros.maximo_notificaciones ?? MAXIMO_RECORDATORIOS_PROGRAMADOS;
  const estado = parametros.estado_registros ?? crearEstadoRegistrosVacio();

  const calendario_bo = new Date(ahora_ms + DESFASE_UTC_BOLIVIA_HORAS * 3600 * 1000);
  const base_utc_ms = Date.UTC(
    calendario_bo.getUTCFullYear(),
    calendario_bo.getUTCMonth(),
    calendario_bo.getUTCDate()
  );

  const horarios_apoyo_activos = (usuario.horarios_apoyo || []).filter(
    (h) => h.activo !== false && h.dia_semana >= 0 && h.dia_semana <= 6
  );
  const tiene_horario_explicito =
    horarios_apoyo_activos.length > 0 ||
    tieneHorarioSemanalValido(usuario.horario_semanal);

  const eventos_por_fecha = new Map<string, EventoResumenRecordatorio[]>();
  for (const evento of parametros.eventos_proximos || []) {
    const estado_ev = (evento.estado || "programado").toLowerCase().trim();
    if (estado_ev !== "programado" && estado_ev !== "en_curso") continue;
    const fecha_limpia = String(evento.fecha || "").trim().slice(0, 10);
    if (fecha_limpia.length !== 10) continue;
    const existentes = eventos_por_fecha.get(fecha_limpia) || [];
    existentes.push(evento);
    eventos_por_fecha.set(fecha_limpia, existentes);
  }

  const texto_modalidad =
    (usuario.modalidad_pasajes || "").toLowerCase().trim() === "solo_ida"
      ? "solo ida"
      : "ida y vuelta";

  const lista: RecordatorioSesionWeb[] = [];
  const claves_usadas = new Set<string>();

  for (let desfase = 0; desfase <= dias_horizonte; desfase += 1) {
    const fecha_dia = new Date(base_utc_ms + desfase * 86400 * 1000);
    const anio = fecha_dia.getUTCFullYear();
    const mes = fecha_dia.getUTCMonth() + 1;
    const dia = fecha_dia.getUTCDate();
    const dia_semana = fecha_dia.getUTCDay();
    const fecha_iso = formatearFechaIso(anio, mes, dia);

    const bloques: BloqueJornadaWeb[] = [];

    if (tiene_horario_explicito) {
      const apoyo = obtenerBloquesApoyoParaDia(horarios_apoyo_activos, dia_semana);
      if (apoyo.length > 0) {
        bloques.push(...apoyo);
      } else {
        const semanal = obtenerBloqueSemanalParaDia(usuario.horario_semanal, dia_semana);
        if (semanal) bloques.push(semanal);
      }
    } else if (dia_semana >= 1 && dia_semana <= 5) {
      bloques.push({
        origen: "respaldo_institucional",
        etiqueta: "jornada de prácticas",
        minutos_inicio: MINUTOS_INICIO_RESPALDO,
        minutos_fin: MINUTOS_FIN_RESPALDO,
      });
    }

    const eventos_dia = eventos_por_fecha.get(fecha_iso) || [];
    let existe_escuela = false;
    for (const evento of eventos_dia) {
      if (
        (evento.tipo_evento || "").toLowerCase().includes("escuela_lideres") ||
        (evento.titulo || "").toLowerCase().includes("escuela de líderes")
      ) {
        existe_escuela = true;
      }
      const inicio_ev = parsearMinutosHora(evento.hora_inicio);
      if (inicio_ev === null) continue;
      const fin_crudo = parsearMinutosHora(evento.hora_fin);
      const fin_ev =
        fin_crudo !== null && fin_crudo > inicio_ev
          ? fin_crudo
          : Math.min(23 * 60 + 30, inicio_ev + 120);
      bloques.push({
        origen: "evento",
        etiqueta: evento.titulo.trim() || "evento institucional",
        minutos_inicio: inicio_ev,
        minutos_fin: fin_ev,
        evento_id: evento.id,
      });
    }

    if (dia_semana === 5 && !existe_escuela) {
      bloques.push({
        origen: "escuela_lideres",
        etiqueta: "Escuela de Líderes",
        minutos_inicio: MINUTOS_INICIO_ESCUELA_LIDERES,
        minutos_fin: MINUTOS_FIN_ESCUELA_LIDERES,
      });
    }

    if (bloques.length === 0) continue;

    let ultimo_cierre = -1;
    let indice_practica = 0;
    let indice_evento = 0;

    for (const bloque of bloques) {
      if (bloque.minutos_fin > ultimo_cierre) {
        ultimo_cierre = bloque.minutos_fin;
      }
      const indice_bloque =
        bloque.origen === "evento"
          ? indice_evento++
          : bloque.origen === "escuela_lideres"
          ? 0
          : indice_practica++;

      if (tieneAsistenciaRegistrada(estado, fecha_iso, bloque.origen, bloque.evento_id)) {
        continue;
      }

      const inicio_ms = construirInstanteMsDesdeBolivia(
        anio,
        mes,
        dia,
        Math.floor(bloque.minutos_inicio / 60),
        bloque.minutos_inicio % 60
      );
      const hora_objetivo = formatearHoraMinutos(bloque.minutos_inicio);

      for (const minutos_antes of ANTICIPACIONES_RECORDATORIO_MINUTOS) {
        const disparo_ms = inicio_ms - minutos_antes * 60 * 1000;
        if (disparo_ms <= ahora_ms) continue;
        const id_clave = `asistencia_${bloque.origen}_${fecha_iso}_${indice_bloque}_${minutos_antes}`;
        if (claves_usadas.has(id_clave)) continue;
        claves_usadas.add(id_clave);

        lista.push({
          id_clave,
          tipo: "asistencia",
          origen: bloque.origen,
          fecha_iso,
          hora_objetivo,
          minutos_antes,
          momento_disparo_ms: disparo_ms,
          titulo: `Recordatorio de asistencia (${minutos_antes} min)`,
          mensaje: `En ${minutos_antes} minutos inicia tu ${bloque.etiqueta} (${hora_objetivo}). No olvides registrar tu asistencia en BUMAND.`,
          etiqueta_jornada: bloque.etiqueta,
          evento_id: bloque.evento_id,
        });
      }
    }

    if (ultimo_cierre > 0 && !estado.fechas_pasajes_registrados.has(fecha_iso)) {
      const cierre_ms = construirInstanteMsDesdeBolivia(
        anio,
        mes,
        dia,
        Math.floor(ultimo_cierre / 60),
        ultimo_cierre % 60
      );
      const hora_cierre = formatearHoraMinutos(ultimo_cierre);

      for (const minutos_antes of ANTICIPACIONES_RECORDATORIO_MINUTOS) {
        const disparo_ms = cierre_ms - minutos_antes * 60 * 1000;
        if (disparo_ms <= ahora_ms) continue;
        const id_clave = `pasajes_${fecha_iso}_${minutos_antes}`;
        if (claves_usadas.has(id_clave)) continue;
        claves_usadas.add(id_clave);

        lista.push({
          id_clave,
          tipo: "pasajes",
          origen: bloques[0].origen,
          fecha_iso,
          hora_objetivo: hora_cierre,
          minutos_antes,
          momento_disparo_ms: disparo_ms,
          titulo: `Recordatorio de pasajes (${minutos_antes} min)`,
          mensaje: `Faltan ${minutos_antes} minutos para el cierre de tu jornada (${hora_cierre}). No olvides registrar tus pasajes de ${texto_modalidad} en BUMAND.`,
          etiqueta_jornada: "Cierre de jornada",
        });
      }
    }
  }

  lista.sort((a, b) => a.momento_disparo_ms - b.momento_disparo_ms);
  return lista.slice(0, maximo);
}
