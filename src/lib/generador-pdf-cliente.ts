import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  calcularSegundosEntreHoras,
  formatearDuracionAsistencia,
  formatearHorasDecimalAHhmmss,
  formatearSegundosAHhmmss,
  NOMBRES_MESES_LARGO,
  obtenerMesActualLaPaz,
  obtenerPartesFechaLaPaz,
  obtenerRangoMes,
  obtenerRangoMesActualLaPaz,
} from "./fechas-institucionales";

// ============================================================================
// CONSTANTES Y PALETA DE COLORES CORPORATIVOS DIACONÍA / BUMAND
// ============================================================================
const COLOR_PRIMARIO: [number, number, number] = [3, 86, 131]; // #035683 Azul Marino Diaconía
const COLOR_SECUNDARIO: [number, number, number] = [0, 171, 189]; // #00ABBD Cian
const COLOR_DORADO: [number, number, number] = [255, 182, 0]; // #FFB600 Amarillo Dorado
const COLOR_GRIS_FONDO: [number, number, number] = [248, 250, 252]; // #F8FAFC
const COLOR_TEXTO_OSCURO: [number, number, number] = [30, 41, 59]; // #1E293B

export interface DatosBecarioPdfCliente {
  id: number;
  nombre: string;
  ci: string;
  carrera: string;
  universidad: string;
  sede: string;
  supervisor_nombre?: string;
  horario_practica?: string;
}

export interface OpcionesFirmaPdfCliente {
  firma_unica_centrada?: string;
  nombre_izquierda?: string;
  cargo_izquierda?: string;
  nombre_derecha?: string;
  cargo_derecha?: string;
  y_contenido_fin?: number;
  compacto?: boolean;
}

export interface RegistroKardexAsistenciaEntrada {
  id?: number;
  fecha: string;
  tipo?: string;
  tipo_actividad?: string;
  hora_ingreso?: string | null;
  hora_salida?: string | null;
  hora_gps?: string | null;
  hora_programada?: string | null;
  horas_trabajadas?: number | string | null;
  horas?: number | string | null;
  minutos_retraso?: number;
  retraso_min?: number;
  confirmado_organizador?: boolean;
  estado?: string;
}

export interface RegistroKardexAsistenciaProcesado {
  fecha: string;
  tipo_actividad: string;
  hora_inicio: string;
  hora_fin: string;
  segundos: number;
  horas_hms: string;
  retraso_min: number;
  estado: string;
}

export interface RecorridoPdfCliente {
  fecha: string;
  origen: string;
  destino: string;
  sentido?: string;
  tipo_actividad?: string;
  tipo_transporte: string;
  costo_pasaje: number;
  monto_reembolso_80: number;
}

export interface FilaPasajesGeneralPdfCliente {
  becario_nombre: string;
  ci: string;
  sede: string;
  cantidad_recorridos: number;
  monto_total_100_bs: number;
  monto_reconocido_80_bs: number;
  descuento_multas_aplicado_bs: number;
  monto_liquido_pagable_bs: number;
  estado: string;
}

export interface FilaDonacionPdfCliente {
  nombre: string;
  nombres?: string;
  apellidos?: string;
  ci: string;
  unidad: string;
  detalle: string;
  monto_bs: number;
}

export interface FilaCorteHorasPdfCliente {
  becario_nombre: string;
  unidad: string;
  requerido: string;
  cumplido: string;
  puntualidad: string;
  retraso: string;
  dictamen: string;
}

export interface FilaRefrigerioPdfCliente {
  fecha: string;
  dupla: string;
  raciones: number;
  monto_total_bs: number;
  receptor: string;
  estado: string;
}

export interface FilaAsistenciaGeneralPdfCliente {
  becario_nombre: string;
  ci: string;
  carrera: string;
  sede: string;
  horas_practicas: number;
  horas_lideres: number;
  total_horas: number;
  retraso_min: number;
  estado: string;
}

export interface FilaJustificacionPdfCliente {
  becario_nombre: string;
  fecha: string;
  motivo: string;
  actividad: string;
  prueba_adjunta: string;
  dictamen: string;
  resolucion_multa: string;
}

export interface FilaEscuelaLideresPdfCliente {
  becario_id?: number;
  becario_nombre: string;
  ci: string;
  fecha: string;
  hora_programada: string;
  hora_gps: string;
  retraso_min: number;
  permiso: string;
  multa_bs: number;
  estado_final: string;
}

function sanitizarTextoPdf(valor: unknown, por_defecto = ""): string {
  const texto = String(valor ?? por_defecto);
  return texto
    .replace(/&rarr;|&#8594;|&#x2192;/gi, "->")
    .replace(/&larr;|&#8592;|&#x2190;/gi, "<-")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&middot;/gi, "·")
    .replace(/&mdash;|&ndash;/gi, "-")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatearEstadoLimpioPdf(estado?: string | null, por_defecto = "PENDIENTE"): string {
  const limpio = sanitizarTextoPdf(estado || por_defecto)
    .trim()
    .toUpperCase();
  if (!limpio) return por_defecto;
  if (limpio === "APROBADO_ADMINISTRACION" || limpio === "APROBADO ADMINISTRACION") {
    return "APROBADO";
  }
  if (limpio === "APROBADA_ADMINISTRACION" || limpio === "APROBADA ADMINISTRACION") {
    return "APROBADA";
  }
  if (limpio === "EN_REVISION" || limpio === "EN REVISION") {
    return "EN REVISIÓN";
  }
  if (limpio === "REVISADO_SUPERVISOR" || limpio === "REVISADO SUPERVISOR") {
    return "REVISADO";
  }
  return limpio
    .replace(/_ADMINISTRACION$/i, "")
    .replace(/\s+ADMINISTRACION$/i, "")
    .replace(/_/g, " ")
    .trim();
}

function separarNombresApellidosCliente(nombre_completo: string): {
  nombres: string;
  apellidos: string;
} {
  const limpio = sanitizarTextoPdf(nombre_completo);
  if (!limpio) return { nombres: "", apellidos: "" };
  const partes = limpio.split(/\s+/).filter(Boolean);
  if (partes.length === 1) return { nombres: partes[0], apellidos: "" };
  if (partes.length === 2) return { nombres: partes[0], apellidos: partes[1] };
  return {
    nombres: partes.slice(0, -2).join(" "),
    apellidos: partes.slice(-2).join(" "),
  };
}

function extraerListaApi(respuesta: unknown): any[] {
  if (Array.isArray(respuesta)) return respuesta;
  if (respuesta && typeof respuesta === "object") {
    const obj = respuesta as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items;
    if (Array.isArray(obj.data)) return obj.data;
    if (Array.isArray(obj.registros)) return obj.registros;
  }
  return [];
}

const NOMBRES_DIAS_CORTOS_CLIENTE = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;

export function esActividadReembolsablePasajeCliente(tipo?: string | null): boolean {
  if (!tipo) return true;
  const normalizado = String(tipo)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return normalizado !== "escuela lideres" && normalizado !== "escuela de lideres";
}

export function normalizarPeriodoCliente(valor?: string | null): string {
  return String(valor || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

export function construirVariantesPeriodoCliente(mes_efectivo: string): Set<string> {
  const limpio = String(mes_efectivo || "").trim();
  const match = /^(\d{4})-(\d{1,2})$/.exec(limpio);
  if (!match) {
    return new Set([normalizarPeriodoCliente(limpio)].filter(Boolean));
  }
  const ano = Number(match[1]);
  const mes = Number(match[2]);
  const mes_pad = String(mes).padStart(2, "0");
  const mes_largo = NOMBRES_MESES_LARGO[mes - 1] || "";
  const mes_corto = mes_largo.slice(0, 3);
  return new Set(
    [
      `${ano}-${mes_pad}`,
      `${ano} ${mes_pad}`,
      `${ano}-${mes}`,
      `${mes_largo} ${ano}`,
      `${mes_corto} ${ano}`,
    ]
      .map((v) => normalizarPeriodoCliente(v))
      .filter(Boolean)
  );
}

export function formatearHorarioPracticaCliente(
  horario_semanal?: Record<string, string> | null,
  horarios_apoyo?: Array<{
    dia_semana: number;
    hora_inicio?: string;
    hora_fin?: string;
    activo?: boolean;
  }> | null
): string {
  const activos = (horarios_apoyo || [])
    .filter((h) => h && h.activo !== false && h.hora_inicio && h.hora_fin)
    .sort((a, b) => Number(a.dia_semana) - Number(b.dia_semana));

  if (activos.length > 0) {
    return activos
      .map((h) => {
        const dia = NOMBRES_DIAS_CORTOS_CLIENTE[Number(h.dia_semana)] || `Día ${h.dia_semana}`;
        const ini = String(h.hora_inicio).slice(0, 5);
        const fin = String(h.hora_fin).slice(0, 5);
        return `${dia} ${ini}-${fin}`;
      })
      .join(" · ");
  }

  if (horario_semanal && typeof horario_semanal === "object") {
    const orden_dias: Array<{ claves: string[]; etiqueta: string }> = [
      { claves: ["lun", "lunes"], etiqueta: "Lun" },
      { claves: ["mar", "martes"], etiqueta: "Mar" },
      { claves: ["mie", "miercoles", "miércoles"], etiqueta: "Mié" },
      { claves: ["jue", "jueves"], etiqueta: "Jue" },
      { claves: ["vie", "viernes"], etiqueta: "Vie" },
      { claves: ["sab", "sabado", "sábado"], etiqueta: "Sáb" },
      { claves: ["dom", "domingo"], etiqueta: "Dom" },
    ];
    const partes: string[] = [];
    for (const dia of orden_dias) {
      let valor: string | undefined;
      for (const clave of dia.claves) {
        const candidato = horario_semanal[clave] || horario_semanal[clave.toUpperCase()];
        if (
          typeof candidato === "string" &&
          candidato.trim() &&
          candidato.trim() !== "-" &&
          candidato.trim() !== "—"
        ) {
          valor = candidato.trim();
          break;
        }
      }
      if (valor) {
        partes.push(`${dia.etiqueta} ${valor}`);
      }
    }
    if (partes.length > 0) {
      return partes.join(" · ");
    }
  }

  return "Horario flexible de prácticas (Meta: 9h/sem · 36h/mes)";
}

export function filtrarRecorridosExpedientePeriodo(
  solicitudes: any[],
  mes_efectivo: string,
  fecha_inicio?: string,
  fecha_fin?: string
): RecorridoPdfCliente[] {
  const rango_periodo = obtenerRangoMes(mes_efectivo);
  const inicio_efectivo = fecha_inicio || rango_periodo.inicio;
  const fin_efectivo = fecha_fin || rango_periodo.fin;
  const variantes_periodo = construirVariantesPeriodoCliente(mes_efectivo);
  const [ano_str, mes_str] = mes_efectivo.split("-");
  const ano_num = Number(ano_str);
  const mes_num = Number(mes_str);

  const ids_vistos = new Set<number>();
  const recorridos_vivos: RecorridoPdfCliente[] = [];

  for (const sol of solicitudes || []) {
    const estado_sol = String(sol?.estado || "").trim().toLowerCase();
    if (estado_sol === "rechazado") continue;

    const periodo_sol_norm = normalizarPeriodoCliente(sol?.periodo);
    const coincide_periodo_sol =
      (periodo_sol_norm !== "" && variantes_periodo.has(periodo_sol_norm)) ||
      (Number(sol?.ano) === ano_num && Number(sol?.mes) === mes_num);

    if (!Array.isArray(sol?.recorridos)) continue;

    for (const r of sol.recorridos) {
      if (!esActividadReembolsablePasajeCliente(r?.tipo_actividad || r?.tipoActividad)) {
        continue;
      }
      const fecha_r = String(r?.fecha || "").slice(0, 10);
      const en_rango = Boolean(
        fecha_r && fecha_r >= inicio_efectivo && fecha_r <= fin_efectivo
      );
      if (!coincide_periodo_sol && !en_rango) {
        continue;
      }
      const id_rec = Number(r?.id);
      if (Number.isFinite(id_rec) && id_rec > 0) {
        if (ids_vistos.has(id_rec)) continue;
        ids_vistos.add(id_rec);
      }

      const costo = Number(r?.costo_pasaje ?? r?.tarifa ?? 0);
      const subsidio_centavos = Math.round(Math.round(costo * 100) * 80 / 100);
      const sentido_limpio = r?.sentido || r?.tramo
        ? sanitizarTextoPdf(r?.sentido || r?.tramo).toUpperCase()
        : undefined;
      recorridos_vivos.push({
        fecha: fecha_r,
        origen: sanitizarTextoPdf(r?.origen || "-").toUpperCase(),
        destino: sanitizarTextoPdf(r?.destino || "-").toUpperCase(),
        sentido: sentido_limpio,
        tipo_actividad: formatearActividadMayusculasCliente(r?.tipo_actividad || r?.tipoActividad),
        tipo_transporte: sanitizarTextoPdf(
          r?.medio_transporte || r?.medioTransporte || r?.tipo_transporte || "MINIBÚS"
        ).toUpperCase(),
        costo_pasaje: costo,
        monto_reembolso_80: Number(r?.monto_reembolso_80 ?? subsidio_centavos / 100),
      });
    }
  }

  recorridos_vivos.sort((a, b) => a.fecha.localeCompare(b.fecha));
  return recorridos_vivos;
}

function formatearActividadMayusculasCliente(tipo?: string | null): string {
  const norm = String(tipo || "practicas")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (norm === "practicas" || norm === "practica") {
    return "PRÁCTICAS";
  }
  if (norm === "acciones_servicio" || norm.includes("servicio")) {
    return "ACCIONES DE SERVICIO";
  }
  if (norm === "escuela_lideres" || norm.includes("lider")) {
    return "ESCUELA DE LÍDERES";
  }
  return sanitizarTextoPdf(tipo || "PRÁCTICAS").toUpperCase();
}

function formatearFechaEmisionLaPaz(fecha: Date = new Date()): string {
  const { dia, mes, ano } = obtenerPartesFechaLaPaz(fecha);
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano}`;
}

export function procesarRegistrosKardexAsistencia(
  registros_raw: RegistroKardexAsistenciaEntrada[] = []
): {
  registros: RegistroKardexAsistenciaProcesado[];
  total_segundos: number;
  total_horas_hms: string;
} {
  const ids_vistos = new Set<number>();
  const claves_vistas = new Set<string>();
  const registros: RegistroKardexAsistenciaProcesado[] = [];

  for (const reg of registros_raw) {
    const id_num = Number(reg?.id);
    if (Number.isFinite(id_num) && id_num > 0) {
      if (ids_vistos.has(id_num)) continue;
      ids_vistos.add(id_num);
    }

    const fecha = String(reg?.fecha || "").slice(0, 10);
    const tipo_norm = String(reg?.tipo || reg?.tipo_actividad || "practicas")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (tipo_norm !== "practicas") {
      continue;
    }

    const hora_ingreso_raw = String(reg?.hora_ingreso ?? reg?.hora_gps ?? "").trim();
    const hora_salida_raw = String(reg?.hora_salida ?? "").trim();
    const ingreso_valido = hora_ingreso_raw && hora_ingreso_raw !== "-" && hora_ingreso_raw !== "—"
      ? hora_ingreso_raw
      : "";
    const salida_valida = hora_salida_raw && hora_salida_raw !== "-" && hora_salida_raw !== "—" && !hora_salida_raw.toLowerCase().includes("curso")
      ? hora_salida_raw
      : "";

    if (fecha && ingreso_valido) {
      const clave_dedup = `${fecha}|${tipo_norm}|${ingreso_valido}|${salida_valida}`;
      if (claves_vistas.has(clave_dedup)) continue;
      claves_vistas.add(clave_dedup);
    }

    let segundos = 0;
    if (ingreso_valido && salida_valida) {
      segundos = calcularSegundosEntreHoras(ingreso_valido, salida_valida);
    } else if (ingreso_valido && !salida_valida) {
      segundos = 0;
    } else {
      const horas_respaldo = Number(reg?.horas_trabajadas ?? reg?.horas ?? 0);
      if (!Number.isNaN(horas_respaldo) && horas_respaldo > 0) {
        segundos = Math.round(horas_respaldo * 3600);
      }
    }

    const retraso_min = Number(reg?.minutos_retraso ?? reg?.retraso_min ?? 0);
    let estado = reg?.estado ? sanitizarTextoPdf(reg.estado) : "";
    if (!estado) {
      if (ingreso_valido && !salida_valida) {
        estado = "Sin salida";
      } else if (retraso_min > 0) {
        estado = `Tardanza (+${retraso_min}m)`;
      } else if (reg?.confirmado_organizador) {
        estado = "Conforme (Confirmado)";
      } else {
        estado = "Puntual Conforme";
      }
    }

    registros.push({
      fecha: fecha || "—",
      tipo_actividad: "PRÁCTICAS",
      hora_inicio: ingreso_valido || "—",
      hora_fin: salida_valida || "—",
      segundos,
      horas_hms: formatearSegundosAHhmmss(segundos),
      retraso_min,
      estado,
    });
  }

  registros.sort((a, b) => {
    if (a.fecha !== b.fecha) return a.fecha.localeCompare(b.fecha);
    return a.hora_inicio.localeCompare(b.hora_inicio);
  });

  const total_segundos = registros.reduce((acc, r) => acc + r.segundos, 0);
  return {
    registros,
    total_segundos,
    total_horas_hms: formatearSegundosAHhmmss(total_segundos),
  };
}

function obtenerLastAutoTableY(doc: jsPDF, respaldo: number): number {
  const autoTableDoc = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return autoTableDoc.lastAutoTable?.finalY ?? respaldo;
}

/**
 * Agrega el membrete institucional oficial en cualquier página PDF
 */
function agregarMembreteInstitucional(
  doc: jsPDF,
  titulo: string,
  subtitulo: string,
  apaisado = false
) {
  const ancho_pagina = apaisado ? 297 : 210;

  // Franja superior azul Diaconía
  doc.setFillColor(...COLOR_PRIMARIO);
  doc.rect(0, 0, ancho_pagina, 18, "F");

  // Franja delgada dorada
  doc.setFillColor(...COLOR_DORADO);
  doc.rect(0, 18, ancho_pagina, 2, "F");

  // Textos del membrete
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Diaconía FRIF-IFD", 14, 11);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("SISTEMA BUMAND · GESTIÓN INTEGRAL DE BECAS", ancho_pagina - 14, 11, {
    align: "right",
  });

  // Título del reporte
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12.5);
  doc.text(sanitizarTextoPdf(titulo), 14, 27);

  // Subtítulo / Metadatos
  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(sanitizarTextoPdf(subtitulo), 14, 32);

  // Fecha de emisión oficial en zona horaria America/La_Paz (DD/MM/YYYY)
  const fecha_emision = `Emisión: ${formatearFechaEmisionLaPaz()}`;
  doc.text(fecha_emision, ancho_pagina - 14, 32, { align: "right" });
}

/**
 * Agrega el pie de página institucional y firmas oficiales
 */
function agregarPiePaginaYFirmas(
  doc: jsPDF,
  apaisado = false,
  opciones_firma?: OpcionesFirmaPdfCliente
) {
  const ancho_pagina = apaisado ? 297 : 210;
  const alto_pagina = apaisado ? 210 : 297;
  const total_paginas = doc.getNumberOfPages();
  doc.setPage(total_paginas);

  // Garantizar espacio generoso arriba de las líneas de firma para firma manuscrita y sello
  const final_y = Math.max(
    obtenerLastAutoTableY(doc, 0),
    opciones_firma?.y_contenido_fin ?? 0
  );
  const umbral_salto = opciones_firma?.compacto ? alto_pagina - 42 : alto_pagina - 50;
  if (final_y > umbral_salto) {
    doc.addPage();
  }

  // Bloque de firmas
  const y_firma = opciones_firma?.compacto ? alto_pagina - 20 : alto_pagina - 24;
  const ancho_linea = apaisado ? 75 : 64;

  const firma_unica = opciones_firma?.firma_unica_centrada
    ? sanitizarTextoPdf(opciones_firma.firma_unica_centrada)
    : "";

  if (firma_unica) {
    const x_firma_centro = (ancho_pagina - ancho_linea) / 2;
    doc.setDrawColor(...COLOR_PRIMARIO);
    doc.setLineWidth(0.5);
    doc.line(x_firma_centro, y_firma, x_firma_centro + ancho_linea, y_firma);

    doc.setTextColor(...COLOR_TEXTO_OSCURO);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text(firma_unica, ancho_pagina / 2, y_firma + 4.5, {
      align: "center",
      maxWidth: ancho_linea + 10,
    });
  } else {
    const nombre_izquierda =
      opciones_firma?.nombre_izquierda !== undefined
        ? sanitizarTextoPdf(opciones_firma.nombre_izquierda)
        : "Coordinación de Mentoría BUMAND";
    const cargo_izquierda =
      opciones_firma?.cargo_izquierda !== undefined
        ? sanitizarTextoPdf(opciones_firma.cargo_izquierda)
        : "MENTORÍA Y SEGUIMIENTO INSTITUCIONAL";
    const nombre_derecha =
      opciones_firma?.nombre_derecha !== undefined
        ? sanitizarTextoPdf(opciones_firma.nombre_derecha)
        : "Directiva Diaconía FRIF-IFD";
    const cargo_derecha =
      opciones_firma?.cargo_derecha !== undefined
        ? sanitizarTextoPdf(opciones_firma.cargo_derecha)
        : "CONFORMIDAD INSTITUCIONAL";

    // Firma 1: Izquierda
    const x_firma1 = apaisado ? 40 : 23;
    doc.setDrawColor(...COLOR_PRIMARIO);
    doc.setLineWidth(0.5);
    doc.line(x_firma1, y_firma, x_firma1 + ancho_linea, y_firma);

    doc.setTextColor(...COLOR_TEXTO_OSCURO);
    if (nombre_izquierda) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.text(nombre_izquierda, x_firma1 + ancho_linea / 2, y_firma + 4, {
        align: "center",
        maxWidth: ancho_linea + 10,
      });
      if (cargo_izquierda) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.text(cargo_izquierda, x_firma1 + ancho_linea / 2, y_firma + 7.5, {
          align: "center",
          maxWidth: ancho_linea + 10,
        });
      }
    } else if (cargo_izquierda) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.text(cargo_izquierda, x_firma1 + ancho_linea / 2, y_firma + 4.5, {
        align: "center",
        maxWidth: ancho_linea + 10,
      });
    }

    // Firma 2: Derecha
    const x_firma2 = apaisado ? ancho_pagina - 40 - ancho_linea : ancho_pagina - 23 - ancho_linea;
    doc.line(x_firma2, y_firma, x_firma2 + ancho_linea, y_firma);

    if (nombre_derecha) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.text(nombre_derecha, x_firma2 + ancho_linea / 2, y_firma + 4, {
        align: "center",
        maxWidth: ancho_linea + 10,
      });
      if (cargo_derecha) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.text(cargo_derecha, x_firma2 + ancho_linea / 2, y_firma + 7.5, {
          align: "center",
          maxWidth: ancho_linea + 10,
        });
      }
    } else if (cargo_derecha) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.text(cargo_derecha, x_firma2 + ancho_linea / 2, y_firma + 4.5, {
        align: "center",
        maxWidth: ancho_linea + 10,
      });
    }
  }

  // Franja inferior con número de página y sello de autenticidad
  const paginas_finales = doc.getNumberOfPages();
  for (let p = 1; p <= paginas_finales; p++) {
    doc.setPage(p);
    doc.setFillColor(...COLOR_GRIS_FONDO);
    doc.rect(0, alto_pagina - 8, ancho_pagina, 8, "F");
    doc.setTextColor(148, 163, 184);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.text(
      `Documento oficial emitido por el Sistema Informático BUMAND v2.0 · Página ${p} de ${paginas_finales}`,
      ancho_pagina / 2,
      alto_pagina - 3,
      { align: "center" }
    );
  }
}

// ============================================================================
// 1. REPORTE EVALUACIÓN SEMESTRAL II (VERTICAL A4)
// ============================================================================
export function generarPdfEvaluacionSemestral(registros_vivos: any[] = []): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  agregarMembreteInstitucional(
    doc,
    "CONSOLIDADO GENERAL DE EVALUACIÓN SEMESTRAL — GESTIÓN II - 2026",
    "Sábana Oficial de Calificaciones 360° (5 Módulos: Iglesia, Académica, Mentor, Líderes, Socioeconómica)",
    false
  );

  const cuerpo_tabla: string[][] = registros_vivos.map((r, i) => [
    String(i + 1),
    sanitizarTextoPdf(r.nombre_completo || r.becario_nombre || `Becario #${i + 1}`),
    sanitizarTextoPdf(r.ci || "S/N"),
    sanitizarTextoPdf(r.universidad || "-"),
    sanitizarTextoPdf(r.carrera || "-"),
    String(r.liderazgo_iglesia ?? r.m1 ?? 0),
    String(r.academica ?? r.m2 ?? 0),
    String(r.practicas_preprofesionales ?? r.m3 ?? 0),
    String(r.escuela_lideres ?? r.m4 ?? 0),
    String(r.socioeconomico ?? r.m5 ?? 0),
    String(r.total ?? 0),
    sanitizarTextoPdf(r.total_calificacion || r.estado || "PENDIENTE"),
    sanitizarTextoPdf(r.comentario_academico || r.comentario_iglesia || r.observaciones || "-"),
  ]);

  autoTable(doc, {
    startY: 36,
    head: [
      [
        "N°",
        "Becario Universitario",
        "C.I.",
        "Univ.",
        "Carrera",
        "M1\nIgl.\n(20p)",
        "M2\nAcad.\n(20p)",
        "M3\nMent.\n(20p)",
        "M4\nLíd.\n(20p)",
        "M5\nSoc.\n(20p)",
        "TOTAL\n(/100p)",
        "Estado",
        "Observaciones",
      ],
    ],
    body:
      cuerpo_tabla.length > 0
        ? cuerpo_tabla
        : [["-", "Sin registros de evaluación semestral en el periodo", "-", "-", "-", "0", "0", "0", "0", "0", "0", "-", "-"]],
    theme: "grid",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 6,
      halign: "center",
      valign: "middle",
    },
    bodyStyles: {
      fontSize: 5.8,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 1.2,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 6 },
      1: { fontStyle: "bold", cellWidth: 31 },
      2: { halign: "center", cellWidth: 13 },
      3: { halign: "center", cellWidth: 11 },
      4: { cellWidth: 21 },
      5: { halign: "center", cellWidth: 11 },
      6: { halign: "center", cellWidth: 11 },
      7: { halign: "center", cellWidth: 11 },
      8: { halign: "center", cellWidth: 11 },
      9: { halign: "center", cellWidth: 11 },
      10: { halign: "center", fontStyle: "bold", cellWidth: 12, textColor: COLOR_PRIMARIO },
      11: { halign: "center", fontStyle: "bold", cellWidth: 17 },
      12: { fontSize: 5.5, cellWidth: 24 },
    },
    margin: { left: 10, right: 10, bottom: 32 },
  });

  agregarPiePaginaYFirmas(doc, false);
  return doc.output("blob");
}

// ============================================================================
// 2. CORTE OFICIAL DE HORAS Y ASISTENCIA
// ============================================================================
export function generarPdfCorteHoras(
  fecha_inicio?: string,
  fecha_fin?: string,
  filas_vivas: FilaCorteHorasPdfCliente[] = [],
  tipo_actividad = "todas"
): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const rango_texto =
    fecha_inicio && fecha_fin ? `${fecha_inicio} al ${fecha_fin}` : "Periodo Vigente";

  agregarMembreteInstitucional(
    doc,
    "CORTE OFICIAL DE ASISTENCIA Y PRÁCTICAS PREPROFESIONALES",
    `Auditoría de horas, geocercas WGS84 y puntualidad (${tipo_actividad}) · Intervalo: ${rango_texto}`
  );

  const cuerpo: string[][] = filas_vivas.map((f, idx) => [
    String(idx + 1),
    sanitizarTextoPdf(f.becario_nombre),
    sanitizarTextoPdf(f.unidad),
    sanitizarTextoPdf(f.requerido),
    sanitizarTextoPdf(f.cumplido),
    sanitizarTextoPdf(f.puntualidad),
    sanitizarTextoPdf(f.retraso),
    sanitizarTextoPdf(f.dictamen),
  ]);

  autoTable(doc, {
    startY: 36,
    head: [["N°", "Becario", "Unidad / Agencia", "Fecha / Prev.", "Cumplido", "Ingreso", "Retraso", "Dictamen"]],
    body:
      cuerpo.length > 0
        ? cuerpo
        : [["-", "Sin marcaciones de asistencia registradas en el intervalo", "-", "-", "0.0 h", "-", "0 min", "SIN REGISTROS"]],
    theme: "striped",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.3,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 6.9,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 1.8,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { fontStyle: "bold", cellWidth: 44 },
      2: { cellWidth: 34 },
      3: { halign: "center", cellWidth: 24 },
      4: { halign: "center", fontStyle: "bold", textColor: COLOR_PRIMARIO, cellWidth: 16 },
      5: { halign: "center", cellWidth: 16 },
      6: { halign: "center", cellWidth: 15 },
      7: { halign: "center", fontStyle: "bold", cellWidth: 25 },
    },
    margin: { left: 14, right: 14, bottom: 32 },
  });

  agregarPiePaginaYFirmas(doc, false);
  return doc.output("blob");
}

// ============================================================================
// 3. REPORTE OFICIAL DE REFRIGERIOS (100% DEVOLUCIÓN Y DUPLAS DE DIRECTIVA)
// ============================================================================
export function generarPdfRefrigerios(
  fecha_inicio?: string,
  fecha_fin?: string,
  filas_vivas: FilaRefrigerioPdfCliente[] = []
): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const rango_texto =
    fecha_inicio && fecha_fin ? ` · Periodo: ${fecha_inicio} al ${fecha_fin}` : "";

  agregarMembreteInstitucional(
    doc,
    "FORMULARIO PARA CONTABILIDAD — REFRIGERIOS BUMAND",
    `BUMAND · Consolidado de Refrigerios y Devoluciones al 100%${rango_texto}`
  );

  // Tarjeta de Presupuesto Oficial
  doc.setFillColor(...COLOR_GRIS_FONDO);
  doc.roundedRect(14, 36, 182, 16, 2, 2, "F");
  doc.setDrawColor(...COLOR_PRIMARIO);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, 36, 182, 16, 2, 2, "D");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("PRESUPUESTO OFICIAL ESCUELA DE LÍDERES:", 18, 42);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text(
    "23 raciones x Bs 5.00 = Bs 115.00 por jornada. Fondo rotativo administrado por las duplas con reembolso del 100%.",
    18,
    47
  );

  const duplas: string[][] = filas_vivas.map((r, idx) => [
    String(idx + 1),
    sanitizarTextoPdf(r.fecha),
    sanitizarTextoPdf(r.dupla),
    String(r.raciones ?? 0),
    `Bs ${Number(r.monto_total_bs || 0).toFixed(2)}`,
    sanitizarTextoPdf(r.receptor || "Pendiente"),
    formatearEstadoLimpioPdf(r.estado, "PROGRAMADO"),
  ]);

  if (filas_vivas.length > 0) {
    const sum_raciones = filas_vivas.reduce((acc, r) => acc + Number(r.raciones || 0), 0);
    const sum_monto = filas_vivas.reduce((acc, r) => acc + Number(r.monto_total_bs || 0), 0);
    duplas.push([
      "",
      "TOTALES PARA CONTABILIDAD:",
      `${filas_vivas.length} jornadas`,
      String(sum_raciones),
      `Bs ${sum_monto.toFixed(2)}`,
      "100% REEMBOLSADO",
      "-",
    ]);
  }

  autoTable(doc, {
    startY: 56,
    head: [["N°", "Fecha Viernes", "Dupla Designada por Directiva", "Raciones", "Monto Total", "Receptor 100%", "Estado"]],
    body:
      duplas.length > 0
        ? duplas
        : [["-", "-", "Sin registros de refrigerios en el periodo seleccionado", "0", "Bs 0.00", "-", "-"]],
    theme: "striped",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 7.2,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 2.2,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { halign: "center", cellWidth: 22 },
      2: { fontStyle: "bold", cellWidth: 56 },
      3: { halign: "center", cellWidth: 16 },
      4: { halign: "right", fontStyle: "bold", cellWidth: 24 },
      5: { cellWidth: 34 },
      6: { halign: "center", fontStyle: "bold", cellWidth: 22 },
    },
    margin: { left: 14, right: 14, bottom: 32 },
  });

  agregarPiePaginaYFirmas(doc, false);
  return doc.output("blob");
}

// ============================================================================
// 4. FORMULARIO F-03: EVALUACIÓN PASTORAL (CON BLOQUE DE FIRMA Y SELLO)
// ============================================================================
export interface DatosFormularioF03PdfCliente {
  becario_id?: number;
  becario_nombre?: string;
  ci?: string;
  carrera?: string;
  iglesia?: string;
  iglesia_direccion?: string;
  pastor?: string;
  pastor_correo?: string;
  pastor_celular?: string;
  lider_nombre?: string;
  lider_cargo?: string;
  supervisor_nombre?: string;
  puntaje?: number | string;
  estado?: string;
  observaciones?: string;
  declara_nombre?: string;
  declara_ci?: string;
  declara_conforme?: boolean;
  reactivos?: Array<[string, string, string, string]>;
}

export function generarPdfFormularioF03Vacio(): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  agregarMembreteInstitucional(
    doc,
    "FORMULARIO F-03: EVALUACIÓN PASTORAL DEL BECARIO",
    "Plantilla Oficial en Blanco · Programa de Becas BUMAN-D (Módulo 01)"
  );

  doc.setFillColor(...COLOR_GRIS_FONDO);
  doc.roundedRect(14, 36, 182, 36, 2, 2, "F");
  doc.setDrawColor(...COLOR_PRIMARIO);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, 36, 182, 36, 2, 2, "D");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("I. DATOS DEL PASTOR, CONGREGACIÓN Y BECARIO:", 18, 42);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text("Becario: ________________________________________________   C.I.: ______________________", 18, 48);
  doc.text("Carrera / Univ.: ________________________________________   Iglesia: ___________________", 18, 54);
  doc.text("Pastor Evaluador: _______________________________________   Cel.: ______________________", 18, 60);
  doc.text("Correo Pastor: __________________________________________   Dirección: _________________", 18, 66);

  const preguntas_vacias: string[][] = [
    ["1", "Nombre completo del becario universitario", ""],
    ["2", "¿Con qué frecuencia el becario asiste a la iglesia?", "[ ] Plena comunión  [ ] Regular  [ ] Ocasional  [ ] Casi no asiste"],
    ["3", "¿Demuestra compromiso con el Señor y la Iglesia?", "[ ] Sí   [ ] En proceso   [ ] No"],
    ["4", "¿Ocupa actualmente algún cargo en la iglesia?", "[ ] Sí   [ ] No  —  Cargo: ___________________________"],
    ["5", "¿Hasta el momento cómo ha cumplido con sus cargos?", "[ ] Muy bien  [ ] Bien  [ ] Regular  [ ] Deficiente"],
    ["6", "¿Demuestra convicción al llamado de Dios? Explique:", ""],
    ["7", "¿En qué áreas demuestra ejemplo en la congregación?", ""],
    ["8", "¿Demuestra compromiso con las capacitaciones y estudios bíblicos?", ""],
    ["9", "¿Cómo es su testimonio como cristiano dentro y fuera de la iglesia?", ""],
    ["10", "¿Cómo se relaciona con los demás miembros y líderes?", ""],
    ["11", "¿Se encuentra desarrollando o mentoreando a nuevos líderes?", ""],
    ["12", "Fortalezas y áreas por mejorar (debilidades) del becario", "Fortalezas:\n\nDebilidades:"],
    ["13", "¿Cuál es su opinión general acerca del becario?", ""],
  ];

  autoTable(doc, {
    startY: 76,
    head: [["#", "Pregunta / Criterio Ministerial", "Respuesta del Pastor"]],
    body: preguntas_vacias,
    theme: "grid",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.8,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 7.3,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 3,
      minCellHeight: 11,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { fontStyle: "bold", cellWidth: 72 },
      2: { cellWidth: 100 },
    },
    margin: { left: 14, right: 14, bottom: 20 },
  });

  doc.addPage();
  agregarMembreteInstitucional(
    doc,
    "FORMULARIO F-03: DECLARACIÓN JURADA Y FIRMAS",
    "Plantilla Oficial en Blanco · Firma del Pastor y Sello de la Iglesia"
  );

  const y_bloque = 42;
  doc.setFillColor(...COLOR_GRIS_FONDO);
  doc.roundedRect(14, y_bloque, 182, 24, 2, 2, "F");
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, y_bloque, 182, 24, 2, 2, "D");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("III. DECLARACIÓN JURADA", 18, y_bloque + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.4);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text(
    "Como pastor de la congregación del/la becario, declaro que todos los datos proporcionados son verídicos.",
    18,
    y_bloque + 12
  );
  doc.text(
    "Nombre del Pastor: _______________________________________   C.I.: ___________________",
    18,
    y_bloque + 19
  );

  const y_firmas = y_bloque + 32;
  doc.setDrawColor(...COLOR_PRIMARIO);
  doc.roundedRect(14, y_firmas, 86, 44, 2, 2, "D");
  doc.line(24, y_firmas + 26, 90, y_firmas + 26);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("FIRMA DEL PASTOR", 57, y_firmas + 32, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text("C.I.: ________________________", 57, y_firmas + 38, { align: "center" });

  doc.setDrawColor(0, 123, 190);
  doc.roundedRect(110, y_firmas, 86, 44, 2, 2, "D");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("SELLO DE LA IGLESIA", 153, y_firmas + 8, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text("Fecha: ____ / ____ / ________", 153, y_firmas + 38, { align: "center" });

  return doc.output("blob");
}

export function generarPdfFormularioF03(
  id_evaluacion = 1,
  datos_vivos?: DatosFormularioF03PdfCliente
): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  agregarMembreteInstitucional(
    doc,
    "FORMULARIO F-03: EVALUACIÓN PASTORAL DEL BECARIO",
    `Programa de Becas · Escuela de Líderes BUMAN-D · Expediente #${id_evaluacion}`
  );

  // Datos del Becario y Congregación
  doc.setFillColor(...COLOR_GRIS_FONDO);
  doc.roundedRect(14, 36, 182, 34, 2, 2, "F");
  doc.setDrawColor(...COLOR_PRIMARIO);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, 36, 182, 34, 2, 2, "D");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("I. DATOS DEL PASTOR, CONGREGACIÓN Y BECARIO:", 18, 42);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text(
    `Becario: ${sanitizarTextoPdf(datos_vivos?.becario_nombre || "Estudiante BUMAN-D")} · C.I.: ${sanitizarTextoPdf(
      datos_vivos?.ci || "S/N"
    )}`,
    18,
    47.5
  );
  doc.text(
    `Iglesia Local: ${sanitizarTextoPdf(datos_vivos?.iglesia || "Sin congregación asignada")} · Dirección: ${sanitizarTextoPdf(
      datos_vivos?.iglesia_direccion || "-"
    )}`,
    18,
    53
  );
  doc.text(
    `Pastor Evaluador: ${sanitizarTextoPdf(datos_vivos?.pastor || "Sin asignar")} · Cel.: ${sanitizarTextoPdf(
      datos_vivos?.pastor_celular || "-"
    )} · Correo: ${sanitizarTextoPdf(datos_vivos?.pastor_correo || "-")}`,
    18,
    58.5
  );
  doc.text(
    `Líder Congregación: ${sanitizarTextoPdf(datos_vivos?.lider_nombre || "-")} (${sanitizarTextoPdf(
      datos_vivos?.lider_cargo || "-"
    )})`,
    18,
    64
  );

  const reactivos: string[][] = (datos_vivos?.reactivos || []).map((r) => [
    r[0],
    r[1],
    r[2],
  ]);

  autoTable(doc, {
    startY: 74,
    head: [["#", "Pregunta / Criterio Ministerial", "Respuesta del Pastor"]],
    body:
      reactivos.length > 0
        ? reactivos
        : [["-", "Sin respuestas registradas en el formulario F-03", "-"]],
    theme: "grid",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.8,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 7.3,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 2.2,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { fontStyle: "bold", cellWidth: 74 },
      2: { cellWidth: 98 },
    },
    margin: { left: 14, right: 14, bottom: 24 },
  });

  // Declaración Jurada + Bloque Firma del Pastor y Sello de la Iglesia SIEMPRE en segunda hoja
  doc.addPage();
  agregarMembreteInstitucional(
    doc,
    "FORMULARIO F-03: DECLARACIÓN JURADA Y FIRMAS",
    `Becario: ${sanitizarTextoPdf(datos_vivos?.becario_nombre || "Estudiante BUMAN-D")} · Expediente #${id_evaluacion}`
  );
  const y_bloque = 40;

  doc.setFillColor(...COLOR_GRIS_FONDO);
  doc.roundedRect(14, y_bloque, 182, 20, 2, 2, "F");
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, y_bloque, 182, 20, 2, 2, "D");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("III. DECLARACIÓN JURADA", 18, y_bloque + 5.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text(
    "Como pastor de la congregación del/la becario, declaro que todos los datos proporcionados son verídicos.",
    18,
    y_bloque + 10.5
  );
  doc.setFont("helvetica", "bold");
  doc.text(
    `Pastor: ${sanitizarTextoPdf(
      datos_vivos?.declara_nombre || datos_vivos?.pastor || "-"
    )} · C.I.: ${sanitizarTextoPdf(datos_vivos?.declara_ci || "-")} · ${
      datos_vivos?.declara_conforme ? "[X] Declaración aceptada" : "[ ] Pendiente"
    }`,
    18,
    y_bloque + 16
  );

  const y_cajas = y_bloque + 24;
  // Caja Izquierda: Firma del Pastor
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...COLOR_PRIMARIO);
  doc.setLineWidth(0.4);
  doc.roundedRect(14, y_cajas, 88, 36, 2, 2, "FD");
  doc.setDrawColor(30, 41, 59);
  doc.line(24, y_cajas + 22, 92, y_cajas + 22);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("FIRMA DEL PASTOR", 58, y_cajas + 27, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text(
    sanitizarTextoPdf(datos_vivos?.declara_nombre || datos_vivos?.pastor || ""),
    58,
    y_cajas + 31.5,
    { align: "center", maxWidth: 80 }
  );
  doc.text(
    `C.I.: ${sanitizarTextoPdf(datos_vivos?.declara_ci || "_______________")}`,
    58,
    y_cajas + 34.8,
    { align: "center" }
  );

  // Caja Derecha: Sello de la Iglesia
  doc.setFillColor(...COLOR_GRIS_FONDO);
  doc.setDrawColor(0, 123, 190);
  doc.roundedRect(108, y_cajas, 88, 36, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("SELLO DE LA IGLESIA", 152, y_cajas + 6.5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(148, 163, 184);
  doc.text("(Espacio reservado para sello oficial)", 152, y_cajas + 19, { align: "center" });
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.setFontSize(7.2);
  doc.text("Fecha: ____ / ____ / ________", 152, y_cajas + 32, { align: "center" });

  // Pie de página
  const total_pags = doc.getNumberOfPages();
  for (let p = 1; p <= total_pags; p++) {
    doc.setPage(p);
    doc.setFillColor(...COLOR_GRIS_FONDO);
    doc.rect(0, 289, 210, 8, "F");
    doc.setTextColor(148, 163, 184);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.text(
      `Formulario F-03 Oficial BUMAN-D · Imprima, haga firmar y sellar en su iglesia y súbalo al sistema · Página ${p} de ${total_pags}`,
      105,
      294,
      { align: "center" }
    );
  }

  return doc.output("blob");
}

export async function descargarPdfFormularioF03DesdeDatos(
  cuerpo: Record<string, unknown>,
  nombre_archivo: string,
  datos_respaldo: DatosFormularioF03PdfCliente
): Promise<void> {
  let blob: Blob | null = null;

  try {
    const { clienteApi } = await import("@/lib/cliente-api");
    const candidato = await clienteApi.descargarBlob("/pdf/evaluacion-f03", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      tiempo_espera_ms: 45000,
    });
    if (candidato && candidato.size > 0) {
      const cabecera = await candidato.slice(0, 5).text();
      if (cabecera === "%PDF-") {
        blob = candidato;
      }
    }
  } catch {
    blob = null;
  }

  if (!blob) {
    blob = generarPdfFormularioF03(
      Number(datos_respaldo.becario_id || 1),
      datos_respaldo
    );
  }

  const url = window.URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre_archivo;
  document.body.appendChild(enlace);
  enlace.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(enlace);
}

// ============================================================================
// 5. ACTA OFICIAL DE EVENTO Y ACCIÓN DE SERVICIO
// ============================================================================
export function generarPdfActaEvento(
  id_evento = 1,
  datos_vivos?: {
    titulo?: string;
    tipo?: string;
    ubicacion?: string;
    radio_m?: number;
    asistencias?: Array<{
      becario_nombre: string;
      carrera: string;
      hora_programada: string;
      hora_gps: string;
      distancia_geocerca: string;
      estado: string;
    }>;
  }
): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  agregarMembreteInstitucional(
    doc,
    "ACTA DE ASISTENCIA Y CONVOCATORIA OFICIAL DE SERVICIO",
    `Control Geodésico Satelital WGS84 — Escuela de Líderes y Acción Diaconal · Acta #${id_evento}`
  );

  doc.setFillColor(...COLOR_GRIS_FONDO);
  doc.roundedRect(14, 36, 182, 20, 2, 2, "F");
  doc.setDrawColor(...COLOR_PRIMARIO);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, 36, 182, 20, 2, 2, "D");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("DETALLES DEL ENCUENTRO INSTITUCIONAL:", 18, 42);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text(
    `Evento: ${sanitizarTextoPdf(
      datos_vivos?.titulo || "Jornada Formativa de Escuela de Líderes"
    )} · Tipo: ${sanitizarTextoPdf(datos_vivos?.tipo || "Presencial")}`,
    18,
    47
  );
  doc.text(
    `Sede: ${sanitizarTextoPdf(
      datos_vivos?.ubicacion || "Oficina Central El Alto"
    )} · Radio de Geocerca GPS: ${datos_vivos?.radio_m ?? 50} metros`,
    18,
    52
  );

  const lista_asistencia: string[][] = (datos_vivos?.asistencias || []).map((a, idx) => [
    String(idx + 1),
    sanitizarTextoPdf(a.becario_nombre),
    sanitizarTextoPdf(a.carrera),
    sanitizarTextoPdf(a.hora_programada),
    sanitizarTextoPdf(a.hora_gps),
    sanitizarTextoPdf(a.distancia_geocerca),
    sanitizarTextoPdf(a.estado),
  ]);

  autoTable(doc, {
    startY: 60,
    head: [["N°", "Becario Universitario", "Carrera", "Hora Prog.", "Hora GPS", "Distancia Geocerca", "Estado"]],
    body:
      lista_asistencia.length > 0
        ? lista_asistencia
        : [["-", "Sin marcaciones de asistencia registradas para este evento", "-", "-", "-", "-", "-"]],
    theme: "striped",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 7,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 2,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { fontStyle: "bold", cellWidth: 50 },
      2: { cellWidth: 38 },
      3: { halign: "center", cellWidth: 18 },
      4: { halign: "center", cellWidth: 18 },
      5: { halign: "center", cellWidth: 28 },
      6: { halign: "center", fontStyle: "bold", textColor: [16, 185, 129], cellWidth: 22 },
    },
    margin: { left: 14, right: 14, bottom: 32 },
  });

  agregarPiePaginaYFirmas(doc, false);
  return doc.output("blob");
}

// ============================================================================
// 6. EXPEDIENTE INDIVIDUAL DE RECORRIDOS (LIQUIDACIÓN 80%)
// ============================================================================
export function generarPdfExpedienteRecorridos(
  becario_id: number,
  mes = obtenerMesActualLaPaz(),
  datos_vivos?: {
    becario?: Partial<DatosBecarioPdfCliente>;
    recorridos?: RecorridoPdfCliente[];
    multas_asistencia?: number;
  }
): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const becario = {
    id: becario_id,
    nombre: sanitizarTextoPdf(datos_vivos?.becario?.nombre || `Estudiante BUMAND #${becario_id}`),
    ci: sanitizarTextoPdf(datos_vivos?.becario?.ci || "S/N"),
    carrera: sanitizarTextoPdf(datos_vivos?.becario?.carrera || "Sin especificar"),
    universidad: sanitizarTextoPdf(datos_vivos?.becario?.universidad || "Sin especificar"),
    sede: sanitizarTextoPdf(
      datos_vivos?.becario?.sede || "Oficina Central Diaconía FRIF-IFD - El Alto"
    ),
    supervisor_nombre: sanitizarTextoPdf(
      datos_vivos?.becario?.supervisor_nombre || "Mentor Asignado"
    ),
  };

  agregarMembreteInstitucional(
    doc,
    "FORMULARIO PARA CONTABILIDAD — PROGRAMA BUMAND",
    `Expediente Mensual de Recorridos y Pasajes (80%) · Periodo: ${mes}`
  );

  // Ficha del Estudiante (compacta para caber en 1 sola hoja vertical A4)
  doc.setFillColor(...COLOR_GRIS_FONDO);
  doc.roundedRect(10, 34, 190, 19, 2, 2, "F");
  doc.setDrawColor(...COLOR_PRIMARIO);
  doc.setLineWidth(0.3);
  doc.roundedRect(10, 34, 190, 19, 2, 2, "D");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text(`ESTUDIANTE: ${becario.nombre.toUpperCase()}  ·  C.I.: ${becario.ci}`, 14, 39);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text(`Carrera: ${becario.carrera} (${becario.universidad})`, 14, 43.8, { maxWidth: 182 });
  doc.text(
    `Unidad: ${becario.sede} · Mentor: ${becario.supervisor_nombre} · Subsidio: 80%`,
    14,
    48.6,
    { maxWidth: 182 }
  );

  // Tabla de Recorridos Diarios (rutas, calles y actividad en MAYÚSCULAS)
  const recorridos = datos_vivos?.recorridos || [];
  const jornadas: string[][] = recorridos.map((r, idx) => {
    const costo = Number(r.costo_pasaje || 0);
    const subsidio = Number(
      r.monto_reembolso_80 ?? Math.round((Math.round(costo * 100) * 80) / 100) / 100
    );
    const origen_mayus = sanitizarTextoPdf(r.origen || "-").toUpperCase();
    const destino_mayus = sanitizarTextoPdf(r.destino || "-").toUpperCase();
    const sentido_etiqueta = r.sentido ? ` (${sanitizarTextoPdf(r.sentido).toUpperCase()})` : "";
    const actividad_mayus = formatearActividadMayusculasCliente(r.tipo_actividad);
    const transporte_mayus = sanitizarTextoPdf(r.tipo_transporte || "MINIBÚS").toUpperCase();
    return [
      String(idx + 1),
      String(r.fecha || "").slice(0, 10),
      actividad_mayus,
      `${origen_mayus} -> ${destino_mayus}${sentido_etiqueta}`,
      transporte_mayus,
      `Bs ${costo.toFixed(2)}`,
      `Bs ${subsidio.toFixed(2)}`,
    ];
  });

  autoTable(doc, {
    startY: 56,
    head: [["#", "Fecha", "Actividad", "Tramo y Recorrido Declarado", "Transporte", "Tarifa (100%)", "Subsidio (80%)"]],
    body:
      jornadas.length > 0
        ? jornadas
        : [["-", "-", "PRÁCTICAS", "SIN RECORRIDOS REGISTRADOS EN EL PERIODO SELECCIONADO", "-", "Bs 0.00", "Bs 0.00"]],
    theme: "striped",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 6.8,
      halign: "center",
      cellPadding: 1.2,
    },
    bodyStyles: {
      fontSize: 6.3,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 1.0,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 7 },
      1: { halign: "center", cellWidth: 18 },
      2: { halign: "center", fontStyle: "bold", cellWidth: 22 },
      3: { cellWidth: 83 },
      4: { halign: "center", cellWidth: 20 },
      5: { halign: "right", cellWidth: 20 },
      6: { halign: "right", fontStyle: "bold", textColor: COLOR_PRIMARIO, cellWidth: 20 },
    },
    margin: { left: 10, right: 10, bottom: 44 },
  });

  // Resumen Financiero (80%) compacto
  const total_centavos = recorridos.reduce(
    (acc, r) => acc + Math.round(Number(r.costo_pasaje || 0) * 100),
    0
  );
  const subsidio_centavos = Math.round((total_centavos * 80) / 100);
  const total_gastado = total_centavos / 100;
  const total_subsidio = subsidio_centavos / 100;
  const liquido_pagable = total_subsidio;

  let y_resumen = obtenerLastAutoTableY(doc, 180) + 3;
  if (y_resumen > 228) {
    doc.addPage();
    y_resumen = 18;
  }

  doc.setFillColor(...COLOR_PRIMARIO);
  doc.roundedRect(10, y_resumen, 190, 13, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(
    `TOTAL (100%): Bs ${total_gastado.toFixed(2)} (${recorridos.length} Tramos) · RECONOCIDO (80%): Bs ${total_subsidio.toFixed(2)}`,
    14,
    y_resumen + 5
  );
  doc.text(`LÍQUIDO PAGABLE (80%): Bs ${liquido_pagable.toFixed(2)}`, 14, y_resumen + 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.text(
    "Formulario para Contabilidad · Programa BUMAND",
    196,
    y_resumen + 10,
    { align: "right", maxWidth: 96 }
  );

  // Declaración jurada compacta
  const y_declaracion = y_resumen + 15.5;
  doc.setFillColor(...COLOR_GRIS_FONDO);
  doc.roundedRect(10, y_declaracion, 190, 12, 2, 2, "F");
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.roundedRect(10, y_declaracion, 190, 12, 2, 2, "D");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("DECLARACIÓN JURADA:", 14, y_declaracion + 4.3);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text(
    "Declaro bajo juramento que los recorridos y gastos de transporte consignados en el presente formulario son verídicos y corresponden a mis actividades autorizadas en el Programa BUMAND.",
    14,
    y_declaracion + 8.2,
    { maxWidth: 182 }
  );

  agregarPiePaginaYFirmas(doc, false, {
    nombre_izquierda: "",
    cargo_izquierda: "Firma del Estudiante",
    nombre_derecha: "",
    cargo_derecha: "Firma y sello del Mentor",
    y_contenido_fin: y_declaracion + 12,
    compacto: true,
  });
  return doc.output("blob");
}

// ============================================================================
// 7. KÁRDEX INDIVIDUAL DE ASISTENCIA MENSUAL (SOLO PRÁCTICAS)
// ============================================================================
export function generarPdfAsistenciaMensual(
  becario_id: number,
  mes = obtenerMesActualLaPaz(),
  datos_vivos?: {
    becario?: Partial<DatosBecarioPdfCliente>;
    registros?: RegistroKardexAsistenciaEntrada[];
  }
): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const becario = {
    id: becario_id,
    nombre: sanitizarTextoPdf(datos_vivos?.becario?.nombre || `Estudiante BUMAND #${becario_id}`),
    ci: sanitizarTextoPdf(datos_vivos?.becario?.ci || "S/N"),
    carrera: sanitizarTextoPdf(datos_vivos?.becario?.carrera || "Sin especificar"),
    sede: sanitizarTextoPdf(
      datos_vivos?.becario?.sede || "Oficina Central Diaconía FRIF-IFD - El Alto"
    ),
    supervisor_nombre: sanitizarTextoPdf(
      datos_vivos?.becario?.supervisor_nombre || "Mentor Asignado"
    ),
    horario_practica: sanitizarTextoPdf(
      datos_vivos?.becario?.horario_practica ||
        "Horario flexible de prácticas (Meta: 9h/sem · 36h/mes)"
    ),
  };

  agregarMembreteInstitucional(
    doc,
    "INFORME MENSUAL DEL BECARIO UNIVERSITARIO BUMAN-D",
    `Apoyo al trabajo de Diaconía FRIF-IFD según convenio de apoyo económico · Periodo: ${mes}`
  );

  // Datos personales (alineado con formato físico institucional)
  doc.setFillColor(...COLOR_GRIS_FONDO);
  doc.roundedRect(14, 36, 182, 28, 2, 2, "F");
  doc.setDrawColor(...COLOR_PRIMARIO);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, 36, 182, 28, 2, 2, "D");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("DATOS PERSONALES", 18, 41.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text(`Nombre: ${becario.nombre} (C.I.: ${becario.ci})`, 18, 46.5);
  doc.text(`Lugar de apoyo: ${becario.sede}`, 18, 51);
  doc.text(`Área / Carrera: ${becario.carrera}`, 18, 55.5);
  doc.text(`Mentor Asignado: ${becario.supervisor_nombre}`, 108, 51);
  doc.text(`Horario de Práctica: ${becario.horario_practica}`, 18, 60.5, { maxWidth: 174 });

  const procesado = procesarRegistrosKardexAsistencia(datos_vivos?.registros || []);
  const filas: string[][] = procesado.registros.map((r, idx) => [
    String(idx + 1),
    r.fecha,
    r.hora_inicio,
    r.hora_fin === "—" ? "Sin salida" : r.hora_fin,
    r.horas_hms,
  ]);

  autoTable(doc, {
    startY: 68,
    head: [["NRO.", "FECHA", "HORA INGRESO", "HORA SALIDA", "TOTAL HORAS"]],
    body:
      filas.length > 0
        ? filas
        : [["-", "—", "Sin marcaciones de prácticas en el periodo", "—", "00:00:00"]],
    theme: "striped",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 7.3,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 2,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 16 },
      1: { halign: "center", cellWidth: 42 },
      2: { halign: "center", cellWidth: 42 },
      3: { halign: "center", cellWidth: 42 },
      4: { halign: "center", fontStyle: "bold", textColor: COLOR_PRIMARIO, cellWidth: 40 },
    },
    margin: { left: 14, right: 14, bottom: 52 },
  });

  const META_MENSUAL_SEGUNDOS = 36 * 3600;
  const porcentaje_meta = Math.round((procesado.total_segundos / META_MENSUAL_SEGUNDOS) * 100);

  let y_resumen = obtenerLastAutoTableY(doc, 220) + 5;
  if (y_resumen > 230) {
    doc.addPage();
    y_resumen = 20;
  }

  doc.setFillColor(...COLOR_PRIMARIO);
  doc.roundedRect(14, y_resumen, 182, 14, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(
    `Total Horas de Prácticas: ${procesado.total_horas_hms}`,
    18,
    y_resumen + 6
  );
  doc.text(
    `Meta Mensual: 36:00:00 (${porcentaje_meta}%)`,
    192,
    y_resumen + 6,
    { align: "right" }
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.text(
    "Horas calculadas al segundo desde Hora Ingreso y Hora Salida (exclusivo Prácticas) · Programa BUMAN-D.",
    18,
    y_resumen + 11
  );

  agregarPiePaginaYFirmas(doc, false, {
    nombre_izquierda: "",
    cargo_izquierda: "Firma del Estudiante",
    nombre_derecha: "",
    cargo_derecha: "Firma y sello del Mentor",
    y_contenido_fin: y_resumen + 14,
  });
  return doc.output("blob");
}

// ============================================================================
// 8. REPORTE DE AUDITORÍA POR INTERVALO Y CONSOLIDADO CONTABILIDAD
// ============================================================================
export function generarPdfAuditoriaIntervalo(
  modulo: string,
  fecha_inicio: string,
  fecha_fin: string,
  filas_vivas: string[][] = []
): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  agregarMembreteInstitucional(
    doc,
    `INFORME OFICIAL DE CONTABILIDAD: ${modulo.toUpperCase()}`,
    `Intervalo de Liquidación: ${fecha_inicio} al ${fecha_fin} · Convalidación Contable y Operativa`
  );

  doc.setFillColor(...COLOR_GRIS_FONDO);
  doc.roundedRect(14, 36, 182, 16, 2, 2, "F");
  doc.setDrawColor(...COLOR_PRIMARIO);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, 36, 182, 16, 2, 2, "D");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_PRIMARIO);
  doc.text("PARÁMETROS DE CONTABILIDAD INSTITUCIONAL:", 18, 42);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text(
    `Módulo: ${modulo} | Desde: ${fecha_inicio} | Hasta: ${fecha_fin} | Registros verificados: ${
      filas_vivas.length
    } | Estado: ${filas_vivas.length > 0 ? "VERIFICADO" : "SIN REGISTROS"}`,
    18,
    47
  );

  autoTable(doc, {
    startY: 56,
    head: [["#", "Estudiante Becario / Responsable", "Unidad / Agencia", "Resultado", "Observaciones Contables", "Dictamen"]],
    body:
      filas_vivas.length > 0
        ? filas_vivas
        : [["-", "Sin registros verificados en el intervalo seleccionado", "-", "-", "-", "-"]],
    theme: "striped",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 7,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 2,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { fontStyle: "bold", cellWidth: 54 },
      2: { cellWidth: 44 },
      3: { halign: "center", cellWidth: 20 },
      4: { cellWidth: 34 },
      5: { halign: "center", fontStyle: "bold", textColor: [16, 185, 129], cellWidth: 22 },
    },
    margin: { left: 14, right: 14, bottom: 32 },
  });

  agregarPiePaginaYFirmas(doc, false);
  return doc.output("blob");
}

export function generarPdfConsolidadoContabilidad(
  fecha_inicio: string,
  fecha_fin: string,
  resumen: {
    total_asistencias: number;
    total_horas: number;
    total_solicitudes_pasajes: number;
    total_monto_pasajes_100: number;
    total_monto_pasajes_80: number;
    total_refrigerios: number;
    total_monto_refrigerios: number;
  }
): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  agregarMembreteInstitucional(
    doc,
    "FORMULARIO PARA CONTABILIDAD Y RSD — CONSOLIDADO INTEGRAL",
    `Intervalo: ${fecha_inicio} al ${fecha_fin} · Excluye descuento de multas de asistencia`
  );

  autoTable(doc, {
    startY: 38,
    head: [["Módulo / Concepto Institucional", "Indicador", "Importe / Valor"]],
    body: [
      ["1. Asistencia y Prácticas Preprofesionales", "Marcaciones verificadas", `${resumen.total_asistencias} registros`],
      ["1. Asistencia y Prácticas Preprofesionales", "Horas acumuladas acreditadas", formatearHorasDecimalAHhmmss(resumen.total_horas)],
      ["2. Liquidación de Pasajes (80% RSD)", "Becarios / Expedientes con recorridos", `${resumen.total_solicitudes_pasajes} registros`],
      ["2. Liquidación de Pasajes (80% RSD)", "Total tarifa declarada (100%)", `Bs ${resumen.total_monto_pasajes_100.toFixed(2)}`],
      ["2. Liquidación de Pasajes (80% RSD)", "Líquido pagable reconocido (80% Neto RSD)", `Bs ${resumen.total_monto_pasajes_80.toFixed(2)}`],
      ["3. Refrigerios Escuela de Líderes (100%)", "Jornadas registradas", `${resumen.total_refrigerios} jornadas`],
      ["3. Refrigerios Escuela de Líderes (100%)", "Monto total reembolsado (100%)", `Bs ${resumen.total_monto_refrigerios.toFixed(2)}`],
    ],
    theme: "grid",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 3,
    },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 72 },
      1: { cellWidth: 68 },
      2: { halign: "right", fontStyle: "bold", textColor: COLOR_PRIMARIO, cellWidth: 42 },
    },
    margin: { left: 14, right: 14, bottom: 36 },
  });

  agregarPiePaginaYFirmas(doc, false);
  return doc.output("blob");
}

// ============================================================================
// 9. FORMULARIO PARA CONTABILIDAD Y RSD — LIQUIDACIÓN GENERAL DE PASAJES
// ============================================================================
export function generarPdfPasajesGeneral(
  fecha_inicio = obtenerRangoMesActualLaPaz().inicio,
  fecha_fin = obtenerRangoMesActualLaPaz().fin,
  descontar_multas = false,
  filas_vivas: FilaPasajesGeneralPdfCliente[] = []
): Blob {
  void descontar_multas;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  agregarMembreteInstitucional(
    doc,
    "FORMULARIO PARA CONTABILIDAD Y RSD — LIQUIDACIÓN DE PASAJES",
    `Liquidación mensual del 80% de pasajes sin descuento de multas · Intervalo: ${fecha_inicio} al ${fecha_fin}`,
    false
  );

  const filas = filas_vivas.map((b, idx) => [
    String(idx + 1),
    sanitizarTextoPdf(b.becario_nombre),
    sanitizarTextoPdf(b.ci || "S/N"),
    sanitizarTextoPdf(b.sede || "Oficina Central"),
    String(b.cantidad_recorridos ?? 0),
    `Bs ${Number(b.monto_total_100_bs || 0).toFixed(2)}`,
    `Bs ${Number(b.monto_reconocido_80_bs || 0).toFixed(2)}`,
    `Bs ${Number(b.monto_reconocido_80_bs || 0).toFixed(2)}`,
    sanitizarTextoPdf(b.estado || "PENDIENTE").toUpperCase(),
  ]);

  if (filas.length > 0) {
    const sum_tramos = filas_vivas.reduce((a, b) => a + Number(b.cantidad_recorridos || 0), 0);
    const sum_100 = filas_vivas.reduce((a, b) => a + Number(b.monto_total_100_bs || 0), 0);
    const sum_80 = filas_vivas.reduce((a, b) => a + Number(b.monto_reconocido_80_bs || 0), 0);
    filas.push([
      "",
      "TOTAL GENERAL",
      "",
      "",
      String(sum_tramos),
      `Bs ${sum_100.toFixed(2)}`,
      `Bs ${sum_80.toFixed(2)}`,
      `Bs ${sum_80.toFixed(2)}`,
      "-",
    ]);
  }

  autoTable(doc, {
    startY: 38,
    head: [["#", "Estudiante Becario", "C.I.", "Unidad Asignada", "Tramos", "Total (100%)", "80% Reconocido", "Líquido Pagable (Neto RSD)", "Estado"]],
    body:
      filas.length > 0
        ? filas
        : [["-", "Sin solicitudes de pasajes registradas en el intervalo", "-", "-", "0", "Bs 0.00", "Bs 0.00", "Bs 0.00", "-"]],
    theme: "striped",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 6.8,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 6.6,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 1.6,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 7 },
      1: { fontStyle: "bold", cellWidth: 38 },
      2: { halign: "center", cellWidth: 16 },
      3: { cellWidth: 32 },
      4: { halign: "center", cellWidth: 12 },
      5: { halign: "right", cellWidth: 20 },
      6: { halign: "right", fontStyle: "bold", textColor: COLOR_PRIMARIO, cellWidth: 21 },
      7: { halign: "right", fontStyle: "bold", textColor: [16, 185, 129], cellWidth: 23 },
      8: { halign: "center", fontStyle: "bold", textColor: [16, 185, 129], cellWidth: 21 },
    },
    margin: { left: 10, right: 10, bottom: 32 },
  });

  agregarPiePaginaYFirmas(doc, false);
  return doc.output("blob");
}

// ============================================================================
// 10. REPORTE GENERAL DE PERMISOS Y JUSTIFICACIONES
// ============================================================================
export function generarPdfJustificacionesGeneral(
  fecha_inicio = obtenerRangoMesActualLaPaz().inicio,
  fecha_fin = obtenerRangoMesActualLaPaz().fin,
  filas_vivas: FilaJustificacionPdfCliente[] = []
): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  agregarMembreteInstitucional(
    doc,
    "REPORTE GENERAL DE PERMISOS Y JUSTIFICACIONES",
    `Bandeja Oficial de Dictámenes Institucionales · Intervalo: ${fecha_inicio} al ${fecha_fin}`,
    false
  );

  const cuerpo: string[][] = filas_vivas.map((j, idx) => [
    String(idx + 1),
    sanitizarTextoPdf(j.becario_nombre),
    sanitizarTextoPdf(j.fecha),
    sanitizarTextoPdf(j.motivo),
    sanitizarTextoPdf(j.actividad),
    sanitizarTextoPdf(j.prueba_adjunta),
    sanitizarTextoPdf(j.dictamen),
    sanitizarTextoPdf(j.resolucion_multa),
  ]);

  autoTable(doc, {
    startY: 38,
    head: [["#", "Becario", "Fecha", "Motivo de la Incidencia", "Actividad", "Prueba Adjunta", "Dictamen", "Resolución Multa"]],
    body:
      cuerpo.length > 0
        ? cuerpo
        : [["-", "Sin solicitudes de permisos o justificaciones en el intervalo", "-", "-", "-", "-", "-", "-"]],
    theme: "striped",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 6.8,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 6.6,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 1.6,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 7 },
      1: { fontStyle: "bold", cellWidth: 34 },
      2: { halign: "center", cellWidth: 18 },
      3: { cellWidth: 44 },
      4: { halign: "center", cellWidth: 21 },
      5: { halign: "center", cellWidth: 18 },
      6: { halign: "center", fontStyle: "bold", textColor: [16, 185, 129], cellWidth: 21 },
      7: { cellWidth: 27 },
    },
    margin: { left: 10, right: 10, bottom: 32 },
  });

  agregarPiePaginaYFirmas(doc, false);
  return doc.output("blob");
}

// ============================================================================
// 11. REPORTE CONSOLIDADO DE ASISTENCIAS Y HORAS
// ============================================================================
export function generarPdfAsistenciaGeneral(
  fecha_inicio = obtenerRangoMesActualLaPaz().inicio,
  fecha_fin = obtenerRangoMesActualLaPaz().fin,
  filas_vivas: FilaAsistenciaGeneralPdfCliente[] = []
): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  agregarMembreteInstitucional(
    doc,
    "REPORTE CONSOLIDADO DE ASISTENCIAS Y CÓMPUTO DE HORAS",
    `Auditoría General de Marcaciones y Geocercas WGS84 · Intervalo: ${fecha_inicio} al ${fecha_fin}`,
    false
  );

  const filas: string[][] = filas_vivas.map((f, idx) => [
    String(idx + 1),
    sanitizarTextoPdf(f.becario_nombre),
    sanitizarTextoPdf(f.ci || "S/N"),
    sanitizarTextoPdf(f.carrera || "-"),
    sanitizarTextoPdf(f.sede || "Oficina Central"),
    formatearHorasDecimalAHhmmss(Number(f.horas_practicas || 0)),
    formatearHorasDecimalAHhmmss(Number(f.horas_lideres || 0)),
    formatearHorasDecimalAHhmmss(Number(f.total_horas || 0)),
    f.retraso_min > 0 ? `+${f.retraso_min} m` : "0 m",
    sanitizarTextoPdf(f.estado || "CONFORME"),
  ]);

  if (filas_vivas.length > 0) {
    const sum_prac = filas_vivas.reduce((a, b) => a + Number(b.horas_practicas || 0), 0);
    const sum_lid = filas_vivas.reduce((a, b) => a + Number(b.horas_lideres || 0), 0);
    const sum_tot = filas_vivas.reduce((a, b) => a + Number(b.total_horas || 0), 0);
    const sum_ret = filas_vivas.reduce((a, b) => a + Number(b.retraso_min || 0), 0);
    filas.push([
      "",
      "TOTAL GENERAL CONSOLIDADO",
      "",
      "",
      `${filas_vivas.length} becarios`,
      formatearHorasDecimalAHhmmss(sum_prac),
      formatearHorasDecimalAHhmmss(sum_lid),
      formatearHorasDecimalAHhmmss(sum_tot),
      `${sum_ret} m`,
      "-",
    ]);
  }

  autoTable(doc, {
    startY: 38,
    head: [["#", "Estudiante Becario", "C.I.", "Carrera", "Sede Asignada", "Horas Práct.", "Esc. Líderes", "Total Horas", "Retraso", "Estado"]],
    body:
      filas.length > 0
        ? filas
        : [["-", "Sin registros de asistencia en el intervalo seleccionado", "-", "-", "-", "00:00:00", "00:00:00", "00:00:00", "0 m", "-"]],
    theme: "striped",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 6.5,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 6.3,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 1.5,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 7 },
      1: { fontStyle: "bold", cellWidth: 34 },
      2: { halign: "center", cellWidth: 15 },
      3: { cellWidth: 26 },
      4: { cellWidth: 26 },
      5: { halign: "center", cellWidth: 16 },
      6: { halign: "center", cellWidth: 16 },
      7: { halign: "center", fontStyle: "bold", textColor: COLOR_PRIMARIO, cellWidth: 17 },
      8: { halign: "center", cellWidth: 13 },
      9: { halign: "center", fontStyle: "bold", textColor: [16, 185, 129], cellWidth: 20 },
    },
    margin: { left: 10, right: 10, bottom: 32 },
  });

  agregarPiePaginaYFirmas(doc, false);
  return doc.output("blob");
}

function normalizarClaveBecarioPdf(valor?: string | null): string {
  return sanitizarTextoPdf(valor || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function dividirListaValoresUnicosPdf(valor?: string | null): string[] {
  return sanitizarTextoPdf(valor || "")
    .split(/\s*[,;/|]\s*/)
    .map((v) => v.trim())
    .filter(Boolean);
}

export function consolidarFilasEscuelaLideresPorBecario(
  filas_vivas: FilaEscuelaLideresPdfCliente[] = []
): FilaEscuelaLideresPdfCliente[] {
  interface AcumuladorEscuelaLideres {
    becario_id?: number;
    becario_nombre: string;
    ci: string;
    fechas: Set<string>;
    horas_programadas: Set<string>;
    horas_gps: Set<string>;
    retraso_min: number;
    permisos: Set<string>;
    multa_bs: number;
    tiene_permiso_aprobado: boolean;
    tiene_permiso_pendiente: boolean;
    claves_registro_vistas: Set<string>;
  }

  const lista_acumuladores: AcumuladorEscuelaLideres[] = [];
  const indice_por_id = new Map<number, AcumuladorEscuelaLideres>();
  const indice_por_nombre = new Map<string, AcumuladorEscuelaLideres>();

  for (const fila of filas_vivas || []) {
    const id_num = Number(fila?.becario_id);
    const id_valido = Number.isFinite(id_num) && id_num > 0 ? id_num : undefined;
    const nombre_limpio = sanitizarTextoPdf(
      fila?.becario_nombre || (id_valido ? `Becario #${id_valido}` : "Estudiante Becario")
    );
    const clave_nombre = normalizarClaveBecarioPdf(nombre_limpio);

    let acumulador =
      (id_valido !== undefined ? indice_por_id.get(id_valido) : undefined) ||
      (clave_nombre ? indice_por_nombre.get(clave_nombre) : undefined);

    if (!acumulador) {
      acumulador = {
        becario_id: id_valido,
        becario_nombre: nombre_limpio,
        ci: "S/N",
        fechas: new Set<string>(),
        horas_programadas: new Set<string>(),
        horas_gps: new Set<string>(),
        retraso_min: 0,
        permisos: new Set<string>(),
        multa_bs: 0,
        tiene_permiso_aprobado: false,
        tiene_permiso_pendiente: false,
        claves_registro_vistas: new Set<string>(),
      };
      lista_acumuladores.push(acumulador);
    }

    if (id_valido !== undefined) {
      if (acumulador.becario_id === undefined) acumulador.becario_id = id_valido;
      indice_por_id.set(id_valido, acumulador);
    }
    if (clave_nombre) {
      indice_por_nombre.set(clave_nombre, acumulador);
    }
    if (nombre_limpio.length > acumulador.becario_nombre.length) {
      acumulador.becario_nombre = nombre_limpio;
    }

    const ci_limpio = sanitizarTextoPdf(fila?.ci || "");
    if (
      ci_limpio &&
      ci_limpio.toUpperCase() !== "S/N" &&
      ci_limpio !== "-" &&
      (acumulador.ci === "S/N" || !acumulador.ci)
    ) {
      acumulador.ci = ci_limpio;
    }

    for (const f of dividirListaValoresUnicosPdf(fila?.fecha)) {
      if (f !== "-" && f !== "—") acumulador.fechas.add(f);
    }
    for (const hp of dividirListaValoresUnicosPdf(fila?.hora_programada)) {
      if (hp !== "-" && hp !== "—") acumulador.horas_programadas.add(hp);
    }
    for (const hg of dividirListaValoresUnicosPdf(fila?.hora_gps)) {
      const hg_norm = hg.toLowerCase();
      if (hg !== "-" && hg !== "—" && !hg_norm.includes("sin marcaci")) {
        acumulador.horas_gps.add(hg);
      }
    }

    const permiso_bruto = sanitizarTextoPdf(fila?.permiso || "");
    const permisos_individuales = dividirListaValoresUnicosPdf(permiso_bruto);
    for (const p of permisos_individuales) {
      const p_limpio = formatearEstadoLimpioPdf(p, "SIN PERMISO");
      const p_upper = p_limpio.toUpperCase();
      if (p_upper !== "SIN PERMISO" && p_upper !== "-" && p_upper !== "—") {
        acumulador.permisos.add(p_limpio);
        if (p_upper.includes("APROBAD") || p_upper.includes("JUSTIFICAD")) {
          acumulador.tiene_permiso_aprobado = true;
        } else if (p_upper.includes("PENDIENTE") || p_upper.includes("REVISI")) {
          acumulador.tiene_permiso_pendiente = true;
        }
      }
    }

    const fecha_clave = sanitizarTextoPdf(fila?.fecha || "-");
    const gps_clave = sanitizarTextoPdf(fila?.hora_gps || "-");
    const retraso_val = Math.max(0, Number(fila?.retraso_min || 0));
    const multa_val = Math.max(0, Number(fila?.multa_bs || 0));
    const clave_reg = `${fecha_clave}|${gps_clave}|${retraso_val}|${multa_val.toFixed(2)}`;
    if (!acumulador.claves_registro_vistas.has(clave_reg)) {
      acumulador.claves_registro_vistas.add(clave_reg);
      acumulador.retraso_min += retraso_val;
      acumulador.multa_bs = Number((acumulador.multa_bs + multa_val).toFixed(2));
    }
  }

  return lista_acumuladores
    .map((acc) => {
      const fechas_ord = Array.from(acc.fechas).sort((a, b) => a.localeCompare(b));
      const horas_prog = Array.from(acc.horas_programadas);
      const horas_gps = Array.from(acc.horas_gps);
      const permisos = Array.from(acc.permisos);

      let estado_final = "Puntual Conforme";
      if (acc.multa_bs > 0) {
        estado_final = acc.tiene_permiso_aprobado
          ? `Permiso / Multa (Bs ${acc.multa_bs.toFixed(2)})`
          : `Multa (Bs ${acc.multa_bs.toFixed(2)})`;
      } else if (acc.tiene_permiso_aprobado) {
        estado_final = acc.retraso_min > 0 ? "Tardanza Justificada" : "Con Permiso Aprobado";
      } else if (acc.retraso_min > 0) {
        estado_final = `Tardanza (+${acc.retraso_min}m)`;
      } else if (acc.tiene_permiso_pendiente) {
        estado_final = "Permiso Pendiente";
      } else if (fechas_ord.length === 0 && horas_gps.length === 0) {
        estado_final = "SIN REGISTROS";
      }

      return {
        becario_id: acc.becario_id,
        becario_nombre: acc.becario_nombre,
        ci: acc.ci || "S/N",
        fecha: fechas_ord.length > 0 ? fechas_ord.join(", ") : "-",
        hora_programada: horas_prog.length > 0 ? horas_prog.join(", ") : "14:30",
        hora_gps: horas_gps.length > 0 ? horas_gps.join(", ") : "Sin marcación",
        retraso_min: acc.retraso_min,
        permiso: permisos.length > 0 ? permisos.join(", ") : "SIN PERMISO",
        multa_bs: Number(acc.multa_bs.toFixed(2)),
        estado_final,
      };
    })
    .sort((a, b) => a.becario_nombre.localeCompare(b.becario_nombre, "es", { sensitivity: "base" }));
}

// ============================================================================
// 11B. REPORTE DE ASISTENCIA DE ESCUELA DE LÍDERES (CON MULTAS Y PERMISOS)
// ============================================================================
export function generarPdfEscuelaLideres(
  fecha_inicio = obtenerRangoMesActualLaPaz().inicio,
  fecha_fin = obtenerRangoMesActualLaPaz().fin,
  filas_vivas: FilaEscuelaLideresPdfCliente[] = []
): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  agregarMembreteInstitucional(
    doc,
    "REPORTE DE ASISTENCIA ESCUELA DE LÍDERES (MULTAS Y PERMISOS)",
    `CONSOLIDADO POR BECARIO DE ASISTENCIAS, PERMISOS Y MULTAS · Hora oficial: 14:30 · Intervalo: ${fecha_inicio} al ${fecha_fin}`,
    false
  );

  const filas_consolidadas = consolidarFilasEscuelaLideresPorBecario(filas_vivas);
  const filas: string[][] = filas_consolidadas.map((f, idx) => [
    String(idx + 1),
    sanitizarTextoPdf(f.becario_nombre),
    sanitizarTextoPdf(f.ci || "S/N"),
    sanitizarTextoPdf(f.fecha || "-"),
    sanitizarTextoPdf(f.hora_programada || "14:30"),
    sanitizarTextoPdf(f.hora_gps || "-"),
    f.retraso_min > 0 ? `+${f.retraso_min} m` : "0 m",
    sanitizarTextoPdf(f.permiso || "SIN PERMISO"),
    `Bs ${Number(f.multa_bs || 0).toFixed(2)}`,
    sanitizarTextoPdf(f.estado_final || "PUNTUAL"),
    "",
  ]);

  autoTable(doc, {
    startY: 38,
    head: [["#", "Estudiante Becario", "C.I.", "Fecha", "Hora Prog.", "Hora GPS", "Retraso", "Permiso", "Multa Bs", "Estado Final", "Firma"]],
    body:
      filas.length > 0
        ? filas
        : [["-", "Sin registros de Escuela de Líderes en el intervalo", "-", "-", "14:30", "-", "0 m", "-", "Bs 0.00", "-", ""]],
    theme: "striped",
    headStyles: {
      fillColor: COLOR_PRIMARIO,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 6.3,
      halign: "center",
    },
    bodyStyles: {
      fontSize: 6.1,
      textColor: COLOR_TEXTO_OSCURO,
      cellPadding: 1.5,
      minCellHeight: 7,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 6 },
      1: { fontStyle: "bold", cellWidth: 30 },
      2: { halign: "center", cellWidth: 14 },
      3: { halign: "center", cellWidth: 16 },
      4: { halign: "center", cellWidth: 11 },
      5: { halign: "center", cellWidth: 14 },
      6: { halign: "center", cellWidth: 11 },
      7: { halign: "center", cellWidth: 22 },
      8: { halign: "right", fontStyle: "bold", cellWidth: 15 },
      9: { halign: "center", fontStyle: "bold", textColor: COLOR_PRIMARIO, cellWidth: 27 },
      10: { halign: "center", cellWidth: 24, fillColor: [255, 255, 255] },
    },
    margin: { left: 10, right: 10, bottom: 32 },
  });

  agregarPiePaginaYFirmas(doc, false, {
    firma_unica_centrada: "Tesorero Bumand",
  });
  return doc.output("blob");
}

// ============================================================================
// 12. PLANILLA OFICIAL DE DONACIÓN (TRANSPORTE / REFRIGERIO) - FALLBACK LIVE
// ============================================================================
export function generarPdfPlanillaDonacionCliente(opciones: {
  tipo: "refrigerio" | "transporte";
  fecha_inicio: string;
  fecha_fin: string;
  con_firma: boolean;
  descontar_multas?: boolean;
  firmante_1_nombre: string;
  firmante_1_cargo: string;
  firmante_2_nombre: string;
  firmante_2_cargo: string;
  filas: FilaDonacionPdfCliente[];
}): Blob {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const es_transporte = opciones.tipo === "transporte";
  const titulo = es_transporte
    ? "DONACIÓN PARA TRANSPORTE BUMAN-D"
    : "DONACIÓN PARA REFRIGERIO BUMAN-D";
  const subtitulo = `Periodo: ${opciones.fecha_inicio} al ${opciones.fecha_fin} · ${
    opciones.con_firma ? "Archivo del Área (Con firma)" : "Contabilidad (Sin firma)"
  }`;

  agregarMembreteInstitucional(doc, titulo, subtitulo, false);

  const encabezados = es_transporte
    ? opciones.con_firma
      ? [["N°", "NOMBRES", "APELLIDOS", "Total Gral por c/u Bs.", "FIRMA"]]
      : [["N°", "NOMBRES", "APELLIDOS", "Total Gral por c/u Bs."]]
    : opciones.con_firma
    ? [["N°", "RESPONSABLE", "TOTAL Bs.", "FIRMA"]]
    : [["N°", "RESPONSABLE", "TOTAL Bs."]];

  const cuerpo =
    opciones.filas.length > 0
      ? opciones.filas.map((f, idx) => {
          const monto_fmt = Number(f.monto_bs || 0).toLocaleString("es-BO", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
          if (es_transporte) {
            const partes =
              f.nombres || f.apellidos
                ? { nombres: f.nombres || "", apellidos: f.apellidos || "" }
                : separarNombresApellidosCliente(f.nombre);
            const fila = [
              String(idx + 1),
              sanitizarTextoPdf(partes.nombres),
              sanitizarTextoPdf(partes.apellidos),
              monto_fmt,
            ];
            return opciones.con_firma ? [...fila, ""] : fila;
          }
          const fila = [String(idx + 1), sanitizarTextoPdf(f.nombre), monto_fmt];
          return opciones.con_firma ? [...fila, ""] : fila;
        })
      : [
          es_transporte
            ? opciones.con_firma
              ? ["-", "Sin registros aprobados en el periodo", "", "0,00", ""]
              : ["-", "Sin registros aprobados en el periodo", "", "0,00"]
            : opciones.con_firma
            ? ["-", "Sin registros aprobados en el periodo", "0,00", ""]
            : ["-", "Sin registros aprobados en el periodo", "0,00"],
        ];

  const total_bs = opciones.filas.reduce((acc, f) => acc + Number(f.monto_bs || 0), 0);
  const total_fmt = total_bs.toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  if (opciones.filas.length > 0) {
    if (es_transporte) {
      cuerpo.push(
        opciones.con_firma
          ? ["", "Total General Bs.", "", total_fmt, ""]
          : ["", "Total General Bs.", "", total_fmt]
      );
    } else {
      cuerpo.push(
        opciones.con_firma
          ? ["", "TOTAL GASTO POR REFRIGERIO", total_fmt, ""]
          : ["", "TOTAL GASTO POR REFRIGERIO", total_fmt]
      );
    }
  }

  autoTable(doc, {
    startY: 36,
    head: encabezados,
    body: cuerpo,
    theme: "grid",
    headStyles: {
      fillColor: [214, 228, 234],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      fontSize: 8,
      halign: "center",
      lineColor: [51, 65, 85],
      lineWidth: 0.25,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [15, 23, 42],
      cellPadding: opciones.con_firma ? 2.8 : 2.1,
      lineColor: [51, 65, 85],
      lineWidth: 0.2,
    },
    columnStyles: es_transporte
      ? {
          0: { halign: "center", cellWidth: 10 },
          1: { cellWidth: opciones.con_firma ? 48 : 62 },
          2: { cellWidth: opciones.con_firma ? 52 : 68 },
          3: { halign: "right", fontStyle: "bold", cellWidth: opciones.con_firma ? 34 : 42 },
          ...(opciones.con_firma ? { 4: { cellWidth: 38 } } : {}),
        }
      : {
          0: { halign: "center", cellWidth: 12 },
          1: { cellWidth: opciones.con_firma ? 96 : 132 },
          2: { halign: "right", fontStyle: "bold", cellWidth: opciones.con_firma ? 34 : 38 },
          ...(opciones.con_firma ? { 3: { cellWidth: 40 } } : {}),
        },
    margin: { left: 14, right: 14, bottom: 48 },
  });

  let y_leyenda = obtenerLastAutoTableY(doc, 180) + 6;
  if (y_leyenda > 245) {
    doc.addPage();
    y_leyenda = 26;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text(
    es_transporte
      ? "El presente detalle consolida los gastos de transporte de los BUMAN-D para el cumplimiento de sus Prácticas Pre Profesionales."
      : "El presente detalle consolida los gastos de refrigerio de las reuniones BUMAN-D.",
    14,
    y_leyenda
  );

  const y_firmas = Math.min(y_leyenda + 22, 266);
  doc.setDrawColor(...COLOR_PRIMARIO);
  doc.setLineWidth(0.35);
  doc.line(20, y_firmas, 90, y_firmas);
  doc.line(120, y_firmas, 190, y_firmas);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_TEXTO_OSCURO);
  doc.text(sanitizarTextoPdf(opciones.firmante_1_nombre), 55, y_firmas + 4, { align: "center" });
  doc.text(sanitizarTextoPdf(opciones.firmante_2_nombre), 155, y_firmas + 4, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.text(sanitizarTextoPdf(opciones.firmante_1_cargo).toUpperCase(), 55, y_firmas + 8, {
    align: "center",
    maxWidth: 68,
  });
  doc.text(sanitizarTextoPdf(opciones.firmante_2_cargo).toUpperCase(), 155, y_firmas + 8, {
    align: "center",
    maxWidth: 68,
  });

  return doc.output("blob");
}

// ============================================================================
// CARGADORES VIVOS PARA FALLBACK CLIENTE
// ============================================================================
async function generarCorteHorasVivo(
  fecha_inicio?: string,
  fecha_fin?: string,
  tipo_actividad?: string
): Promise<Blob> {
  const { clienteApi } = await import("@/lib/cliente-api");
  const rango_defecto = obtenerRangoMes();
  const ini = fecha_inicio || rango_defecto.inicio;
  const fin = fecha_fin || rango_defecto.fin;

  const qs = new URLSearchParams();
  qs.set("fecha_inicio", ini);
  qs.set("fecha_fin", fin);
  if (tipo_actividad && tipo_actividad !== "todas") {
    qs.set("tipo", tipo_actividad);
  }

  let registros: any[] = [];
  try {
    const resp = await clienteApi.get<any[]>(`/asistencia?${qs.toString()}`);
    registros = extraerListaApi(resp);
  } catch {
    registros = [];
  }

  const filas: FilaCorteHorasPdfCliente[] = registros.map((r) => {
    const tipo_efectivo =
      tipo_actividad && tipo_actividad !== "todas" ? tipo_actividad : r.tipo;
    const es_lideres = tipo_efectivo === "escuela_lideres";
    const es_servicio = tipo_efectivo === "acciones_servicio";
    const retraso = Number(r.minutos_retraso || 0);
    const fecha_str = r.fecha ? String(r.fecha).slice(0, 10) : ini;
    const hora_prev = es_lideres
      ? "Todos los viernes 14:30"
      : es_servicio
      ? ""
      : r.hora_prevista || "";
    const cumplido = es_lideres
      ? "00:00:00"
      : !r.hora_salida && !r.horas_trabajadas
      ? "En curso"
      : formatearDuracionAsistencia(
          r.hora_ingreso,
          r.hora_salida,
          Number(r.horas_trabajadas || 0)
        );
    return {
      becario_nombre: r.becario?.usuario?.nombre || r.becario?.nombre || `Becario #${r.becario_id}`,
      unidad: r.bloque || r.becario?.lugar_practica?.nombre || r.becario?.ubicacion || "Oficina Central",
      requerido: es_lideres
        ? "Todos los viernes 14:30"
        : es_servicio
        ? ""
        : hora_prev
        ? `${fecha_str} (${hora_prev})`
        : fecha_str,
      cumplido,
      puntualidad: r.hora_ingreso || "-",
      retraso: retraso > 0 ? `+${retraso}m` : "0m",
      dictamen:
        retraso > 0
          ? `Tardanza (+${retraso}m)`
          : r.dentro_de_radio
          ? "Conforme (GPS)"
          : "Conforme",
    };
  });

  return generarPdfCorteHoras(ini, fin, filas, tipo_actividad || "todas");
}

async function generarAsistenciaGeneralVivo(
  fecha_inicio?: string,
  fecha_fin?: string
): Promise<Blob> {
  const { clienteApi } = await import("@/lib/cliente-api");
  const rango_defecto = obtenerRangoMes();
  const ini = fecha_inicio || rango_defecto.inicio;
  const fin = fecha_fin || rango_defecto.fin;

  const [res_asist, res_bec] = await Promise.allSettled([
    clienteApi.get<any[]>(`/asistencia?fecha_inicio=${encodeURIComponent(ini)}&fecha_fin=${encodeURIComponent(fin)}`),
    clienteApi.get<any>("/becarios"),
  ]);

  const asistencias = res_asist.status === "fulfilled" ? extraerListaApi(res_asist.value) : [];
  const becarios = res_bec.status === "fulfilled" ? extraerListaApi(res_bec.value) : [];

  const mapa_becarios = new Map<number, any>();
  for (const b of becarios) {
    mapa_becarios.set(Number(b.id), b);
  }

  const mapa_resumen = new Map<number, FilaAsistenciaGeneralPdfCliente>();
  for (const a of asistencias) {
    const bid = Number(a.becario_id || a.becario?.id || 0);
    if (!bid) continue;
    const bec = a.becario || mapa_becarios.get(bid);
    const actual = mapa_resumen.get(bid) || {
      becario_nombre: bec?.usuario?.nombre || bec?.nombre || `Becario #${bid}`,
      ci: bec?.ci || "S/N",
      carrera: bec?.carrera || "-",
      sede: bec?.lugar_practica?.nombre || bec?.ubicacion || a.bloque || "Oficina Central",
      horas_practicas: 0,
      horas_lideres: 0,
      total_horas: 0,
      retraso_min: 0,
      estado: "CONFORME",
    };

    const es_lid = a.tipo === "escuela_lideres";
    const segs = es_lid
      ? 0
      : a.hora_ingreso && a.hora_salida
      ? calcularSegundosEntreHoras(a.hora_ingreso, a.hora_salida)
      : a.hora_ingreso
      ? 0
      : Math.round(Number(a.horas_trabajadas || 0) * 3600);
    const h = segs / 3600;
    if (es_lid) actual.horas_lideres += h;
    else actual.horas_practicas += h;
    actual.total_horas = actual.horas_practicas + actual.horas_lideres;
    actual.retraso_min += Number(a.minutos_retraso || 0);
    actual.estado = actual.retraso_min > 0 ? "CON TARDANZAS" : "PUNTUAL CONFORME";
    mapa_resumen.set(bid, actual);
  }

  const filas = Array.from(mapa_resumen.values()).sort((a, b) =>
    a.becario_nombre.localeCompare(b.becario_nombre, "es")
  );
  return generarPdfAsistenciaGeneral(ini, fin, filas);
}

async function generarEscuelaLideresVivo(
  fecha_inicio?: string,
  fecha_fin?: string
): Promise<Blob> {
  const { clienteApi } = await import("@/lib/cliente-api");
  const rango_defecto = obtenerRangoMes();
  const ini = fecha_inicio || rango_defecto.inicio;
  const fin = fecha_fin || rango_defecto.fin;

  const [res_bec, res_asist, res_just, res_multas] = await Promise.allSettled([
    clienteApi.get<any>("/becarios"),
    clienteApi.get<any[]>(
      `/asistencia?tipo=escuela_lideres&fecha_inicio=${encodeURIComponent(ini)}&fecha_fin=${encodeURIComponent(fin)}`
    ),
    clienteApi.get<any[]>("/justificaciones"),
    clienteApi.get<any[]>("/asistencia/multas"),
  ]);

  const becarios = res_bec.status === "fulfilled" ? extraerListaApi(res_bec.value) : [];
  const registros = res_asist.status === "fulfilled" ? extraerListaApi(res_asist.value) : [];
  const just_raw = res_just.status === "fulfilled" ? extraerListaApi(res_just.value) : [];
  const multas_raw = res_multas.status === "fulfilled" ? extraerListaApi(res_multas.value) : [];

  const mapa_bec = new Map<number, any>();
  for (const b of becarios) mapa_bec.set(Number(b.id), b);

  const justificaciones = just_raw.filter((j) => {
    const tipo_inc = String(j.tipo_incidencia || "").toLowerCase();
    if (tipo_inc !== "escuela_lideres") return false;
    const f = String(j.fecha_incidencia || "").slice(0, 10);
    return !f || (f >= ini && f <= fin);
  });

  const ids_asist = new Set(registros.map((r) => Number(r.id)));
  const multas = multas_raw.filter((m) => {
    const f = String(m.fecha_aplicacion || "").slice(0, 10);
    if (f && (f < ini || f > fin)) return false;
    if (m.asistencia_id && ids_asist.has(Number(m.asistencia_id))) return true;
    const motivo = String(m.motivo || "").toLowerCase();
    return (
      motivo.includes("escuela") ||
      motivo.includes("lider") ||
      motivo.includes("líder") ||
      motivo.includes("viernes")
    );
  });

  const mapa_por_becario = new Map<
    string,
    {
      becario_id?: number;
      becario_nombre: string;
      ci: string;
      fechas: Set<string>;
      horas_gps: Set<string>;
      retraso_min: number;
      permisos: Set<string>;
      multa_bs: number;
      tiene_permiso_aprobado: boolean;
      tiene_permiso_pendiente: boolean;
      ids_asist_vistos: Set<number>;
      claves_asist_vistas: Set<string>;
      ids_just_vistos: Set<number>;
      ids_multa_vistos: Set<number>;
    }
  >();

  const obtenerOCrearAcumulador = (becario_id_raw: unknown, bec_obj?: any) => {
    const bid_num = Number(becario_id_raw || bec_obj?.id || 0);
    const bid_valido = Number.isFinite(bid_num) && bid_num > 0 ? bid_num : undefined;
    const bec = bec_obj || (bid_valido ? mapa_bec.get(bid_valido) : undefined);
    const nombre = sanitizarTextoPdf(
      bec?.usuario?.nombre || bec?.nombre || (bid_valido ? `Becario #${bid_valido}` : "Estudiante Becario")
    );
    const clave_nombre = normalizarClaveBecarioPdf(nombre);
    const clave = clave_nombre || (bid_valido ? `id:${bid_valido}` : "sin_id");

    let acc = mapa_por_becario.get(clave);
    if (!acc && bid_valido) {
      for (const existente of mapa_por_becario.values()) {
        if (existente.becario_id === bid_valido) {
          acc = existente;
          break;
        }
      }
    }
    if (!acc) {
      acc = {
        becario_id: bid_valido,
        becario_nombre: nombre,
        ci: sanitizarTextoPdf(bec?.ci || "S/N") || "S/N",
        fechas: new Set<string>(),
        horas_gps: new Set<string>(),
        retraso_min: 0,
        permisos: new Set<string>(),
        multa_bs: 0,
        tiene_permiso_aprobado: false,
        tiene_permiso_pendiente: false,
        ids_asist_vistos: new Set<number>(),
        claves_asist_vistas: new Set<string>(),
        ids_just_vistos: new Set<number>(),
        ids_multa_vistos: new Set<number>(),
      };
      mapa_por_becario.set(clave, acc);
    } else {
      if (acc.becario_id === undefined && bid_valido !== undefined) acc.becario_id = bid_valido;
      if ((acc.ci === "S/N" || !acc.ci) && bec?.ci) acc.ci = sanitizarTextoPdf(bec.ci);
    }
    return acc;
  };

  for (const r of registros) {
    const acc = obtenerOCrearAcumulador(r.becario_id, r.becario);
    const id_asist = Number(r.id);
    if (Number.isFinite(id_asist) && id_asist > 0) {
      if (acc.ids_asist_vistos.has(id_asist)) continue;
      acc.ids_asist_vistos.add(id_asist);
    }
    const f = String(r.fecha || "").slice(0, 10);
    const hora_gps = sanitizarTextoPdf(r.hora_ingreso || "");
    const clave_asist = `${f}|${hora_gps}`;
    if (f && acc.claves_asist_vistas.has(clave_asist)) continue;
    if (f) {
      acc.claves_asist_vistas.add(clave_asist);
      acc.fechas.add(f);
    }
    if (hora_gps && hora_gps !== "-" && hora_gps !== "—") {
      acc.horas_gps.add(hora_gps);
    }
    acc.retraso_min += Math.max(0, Number(r.minutos_retraso || 0));
  }

  for (const j of justificaciones) {
    const acc = obtenerOCrearAcumulador(j.becario_id, j.becario);
    const id_just = Number(j.id);
    if (Number.isFinite(id_just) && id_just > 0) {
      if (acc.ids_just_vistos.has(id_just)) continue;
      acc.ids_just_vistos.add(id_just);
    }
    const f = String(j.fecha_incidencia || "").slice(0, 10);
    if (f) acc.fechas.add(f);
    const est_limpio = formatearEstadoLimpioPdf(j.estado, "PENDIENTE");
    acc.permisos.add(est_limpio);
    const est_norm = String(j.estado || "").toLowerCase();
    if (est_norm === "aprobada" || est_norm === "aprobado" || est_norm === "aprobado_administracion") {
      acc.tiene_permiso_aprobado = true;
    } else if (est_norm.includes("pendiente") || est_norm.includes("revision")) {
      acc.tiene_permiso_pendiente = true;
    }
  }

  for (const m of multas) {
    const acc = obtenerOCrearAcumulador(m.becario_id, m.becario);
    const id_multa = Number(m.id);
    if (Number.isFinite(id_multa) && id_multa > 0) {
      if (acc.ids_multa_vistos.has(id_multa)) continue;
      acc.ids_multa_vistos.add(id_multa);
    }
    const f = String(m.fecha_aplicacion || "").slice(0, 10);
    if (f) acc.fechas.add(f);
    acc.multa_bs = Number((acc.multa_bs + Math.max(0, Number(m.monto_bs || 0))).toFixed(2));
  }

  const filas: FilaEscuelaLideresPdfCliente[] = Array.from(mapa_por_becario.values()).map((acc) => {
    const fechas_ord = Array.from(acc.fechas).sort((a, b) => a.localeCompare(b));
    const horas_gps = Array.from(acc.horas_gps);
    const permisos = Array.from(acc.permisos);

    let estado_final = "Puntual Conforme";
    if (acc.multa_bs > 0) {
      estado_final = acc.tiene_permiso_aprobado
        ? `Permiso / Multa (Bs ${acc.multa_bs.toFixed(2)})`
        : `Multa (Bs ${acc.multa_bs.toFixed(2)})`;
    } else if (acc.tiene_permiso_aprobado) {
      estado_final = acc.retraso_min > 0 ? "Tardanza Justificada" : "Con Permiso Aprobado";
    } else if (acc.retraso_min > 0) {
      estado_final = `Tardanza (+${acc.retraso_min}m)`;
    } else if (acc.tiene_permiso_pendiente) {
      estado_final = "Permiso Pendiente";
    } else if (fechas_ord.length === 0 && horas_gps.length === 0) {
      estado_final = "SIN REGISTROS";
    }

    return {
      becario_id: acc.becario_id,
      becario_nombre: acc.becario_nombre,
      ci: acc.ci || "S/N",
      fecha: fechas_ord.length > 0 ? fechas_ord.join(", ") : "-",
      hora_programada: "14:30",
      hora_gps: horas_gps.length > 0 ? horas_gps.join(", ") : "Sin marcación",
      retraso_min: acc.retraso_min,
      permiso: permisos.length > 0 ? permisos.join(", ") : "SIN PERMISO",
      multa_bs: Number(acc.multa_bs.toFixed(2)),
      estado_final,
    };
  });

  if (filas.length === 0 && becarios.length > 0) {
    for (const b of becarios) {
      filas.push({
        becario_id: Number(b.id) || undefined,
        becario_nombre: b.usuario?.nombre || b.nombre || `Becario #${b.id}`,
        ci: b.ci || "S/N",
        fecha: "-",
        hora_programada: "14:30",
        hora_gps: "Sin marcación",
        retraso_min: 0,
        permiso: "SIN PERMISO",
        multa_bs: 0,
        estado_final: "SIN REGISTROS",
      });
    }
  }

  return generarPdfEscuelaLideres(ini, fin, filas);
}

async function generarRefrigeriosVivo(
  fecha_inicio?: string,
  fecha_fin?: string
): Promise<Blob> {
  const { clienteApi } = await import("@/lib/cliente-api");
  const qs = new URLSearchParams();
  if (fecha_inicio) qs.set("fecha_inicio", fecha_inicio);
  if (fecha_fin) qs.set("fecha_fin", fecha_fin);

  let lista: any[] = [];
  try {
    const resp = await clienteApi.get<any[]>(`/refrigerios${qs.toString() ? `?${qs.toString()}` : ""}`);
    lista = extraerListaApi(resp);
  } catch {
    lista = [];
  }

  const filas: FilaRefrigerioPdfCliente[] = lista
    .filter((r) => {
      const f = String(r.fecha || "").slice(0, 10);
      if (fecha_inicio && f && f < fecha_inicio) return false;
      if (fecha_fin && f && f > fecha_fin) return false;
      return true;
    })
    .map((r) => {
      const dupla =
        [r.becario_encargado_1_nombre, r.becario_encargado_2_nombre]
          .filter(Boolean)
          .join(" & ") ||
        r.becario_nombre ||
        r.responsable?.nombre ||
        "Dupla BUMAND";
      return {
        fecha: String(r.fecha || "").slice(0, 10) || "-",
        dupla,
        raciones: Number(r.cantidad_raciones || 0),
        monto_total_bs: Number(r.monto_devolucion_bs || r.costo_total_bs || 0),
        receptor: r.becario_receptor_devolucion_nombre || "Pendiente",
        estado: String(r.estado_reposicion || "programado"),
      };
    });

  return generarPdfRefrigerios(fecha_inicio, fecha_fin, filas);
}

async function generarPasajesGeneralVivo(
  fecha_inicio?: string,
  fecha_fin?: string
): Promise<Blob> {
  const { clienteApi } = await import("@/lib/cliente-api");
  const rango_defecto = obtenerRangoMes();
  const ini = fecha_inicio || rango_defecto.inicio;
  const fin = fecha_fin || rango_defecto.fin;

  const qs = new URLSearchParams();
  qs.set("fecha_inicio", ini);
  qs.set("fecha_fin", fin);
  qs.set("descontar_multas", "false");

  let filas_vivas: FilaPasajesGeneralPdfCliente[] = [];
  try {
    const resp = await clienteApi.get<any>(`/pasajes/calculo-pago?${qs.toString()}`);
    if (Array.isArray(resp?.becarios)) {
      filas_vivas = resp.becarios;
    }
  } catch {
    filas_vivas = [];
  }

  return generarPdfPasajesGeneral(ini, fin, false, filas_vivas);
}

async function generarConsolidadoContabilidadVivo(
  fecha_inicio?: string,
  fecha_fin?: string
): Promise<Blob> {
  const { clienteApi } = await import("@/lib/cliente-api");
  const rango_defecto = obtenerRangoMes();
  const ini = fecha_inicio || rango_defecto.inicio;
  const fin = fecha_fin || rango_defecto.fin;

  const [res_asist, res_pasajes, res_ref] = await Promise.allSettled([
    clienteApi.get<any[]>(`/asistencia?fecha_inicio=${encodeURIComponent(ini)}&fecha_fin=${encodeURIComponent(fin)}`),
    clienteApi.get<any>(`/pasajes/calculo-pago?fecha_inicio=${encodeURIComponent(ini)}&fecha_fin=${encodeURIComponent(fin)}&descontar_multas=false`),
    clienteApi.get<any[]>(`/refrigerios?fecha_inicio=${encodeURIComponent(ini)}&fecha_fin=${encodeURIComponent(fin)}`),
  ]);

  const asistencias = res_asist.status === "fulfilled" ? extraerListaApi(res_asist.value) : [];
  const becarios_pasajes: any[] =
    res_pasajes.status === "fulfilled" && Array.isArray(res_pasajes.value?.becarios)
      ? res_pasajes.value.becarios
      : [];
  const refrigerios = res_ref.status === "fulfilled" ? extraerListaApi(res_ref.value) : [];

  const total_horas = asistencias.reduce(
    (acc, a) => acc + (a.tipo === "escuela_lideres" ? 0 : Number(a.horas_trabajadas || 0)),
    0
  );
  const total_monto_pasajes_100 = becarios_pasajes.reduce(
    (acc, b) => acc + Number(b.monto_total_100_bs || 0),
    0
  );
  const total_monto_pasajes_80 = becarios_pasajes.reduce(
    (acc, b) => acc + Number(b.monto_reconocido_80_bs || 0),
    0
  );
  const total_monto_refrigerios = refrigerios.reduce(
    (acc, r) => acc + Number(r.monto_devolucion_bs || r.costo_total_bs || 0),
    0
  );

  return generarPdfConsolidadoContabilidad(ini, fin, {
    total_asistencias: asistencias.length,
    total_horas,
    total_solicitudes_pasajes: becarios_pasajes.length,
    total_monto_pasajes_100,
    total_monto_pasajes_80,
    total_refrigerios: refrigerios.length,
    total_monto_refrigerios,
  });
}

// ============================================================================
// FUNCIÓN UNIVERSAL DE DESCARGA: DESCARGA LOCAL O SERVIDOR CON RESILIENCIA
// ============================================================================
export async function descargarPdfConResiliencia(
  endpoint: string,
  nombre_archivo: string,
  tipo:
    | "evaluacion_semestral_ii"
    | "horas"
    | "refrigerios"
    | "f03"
    | "f03_vacio"
    | "evento"
    | "recorridos_estudiante"
    | "asistencia_estudiante"
    | "pasajes_general"
    | "justificaciones_general"
    | "asistencia_general"
    | "escuela_lideres"
    | "auditoria"
    | "corte_asistencia"
    | "consolidado_auditoria",
  params?: {
    becario_id?: number | string;
    mes?: string;
    fecha_inicio?: string;
    fecha_fin?: string;
    modulo?: string;
    tipo?: string;
    nombre_becario?: string;
    supervisor_nombre?: string;
    horario_practica?: string;
    titulo?: string;
    evento_id?: number | string;
    descontar_multas?: boolean;
  }
): Promise<void> {
  let blob: Blob | null = null;
  const mes_defecto = obtenerMesActualLaPaz();

  // 1. Intento primario con servidor backend (con timeout ampliado a 90s para reportes complejos)
  try {
    const { clienteApi } = await import("@/lib/cliente-api");
    const candidato = await clienteApi.descargarBlob(endpoint, { tiempo_espera_ms: 90000 });
    if (
      candidato &&
      candidato.size > 0 &&
      (!candidato.type || !candidato.type.includes("application/json"))
    ) {
      const cabecera = await candidato.slice(0, 5).text();
      if (cabecera === "%PDF-") {
        blob = candidato;
      }
    }
  } catch {
    // Si el backend no responde o devuelve 503 en cloud, activamos el generador cliente con datos vivos
    blob = null;
  }

  // 2. Si el backend no devolvió un PDF válido, generamos el documento PDF estilizado con datos vivos
  if (!blob) {
    const id_becario = params?.becario_id ? Number(params.becario_id) || 1 : 1;
    const mes_efectivo = params?.mes || mes_defecto;

    const es_escuela_lideres =
      tipo === "escuela_lideres" ||
      params?.modulo === "escuela_lideres" ||
      endpoint.includes("asistencia-escuela-lideres");

    if (es_escuela_lideres) {
      blob = await generarEscuelaLideresVivo(params?.fecha_inicio, params?.fecha_fin);
    } else {
      switch (tipo) {
        case "evaluacion_semestral_ii": {
          const { clienteApi } = await import("@/lib/cliente-api");
          let registros: any[] = [];
          try {
            const resp = await clienteApi.get<any>("/evaluaciones/consolidado-semestral");
            registros = extraerListaApi(resp);
          } catch {
            registros = [];
          }
          blob = generarPdfEvaluacionSemestral(registros);
          break;
        }
        case "horas":
        case "corte_asistencia":
          blob = await generarCorteHorasVivo(
            params?.fecha_inicio,
            params?.fecha_fin,
            params?.tipo
          );
          break;
        case "refrigerios":
          blob = await generarRefrigeriosVivo(params?.fecha_inicio, params?.fecha_fin);
          break;
        case "f03_vacio":
          blob = generarPdfFormularioF03Vacio();
          break;
        case "f03": {
          const { clienteApi } = await import("@/lib/cliente-api");
          let evaluacion: any = null;
          try {
            evaluacion = await clienteApi.get<any>(`/evaluaciones/${id_becario}`);
          } catch {
            try {
              const lista = await clienteApi.get<any[]>(`/evaluaciones/becario/${id_becario}`);
              evaluacion = extraerListaApi(lista)[0] || null;
            } catch {
              evaluacion = null;
            }
          }
          const campos = evaluacion?.detalle_pastor?.campos_formulario || {};
          const reactivos: Array<[string, string, string, string]> = Object.entries(campos).map(
            ([clave, valor], idx) => [
              String(idx + 1),
              clave.replace(/_/g, " ").toUpperCase(),
              sanitizarTextoPdf(valor),
              "Validado",
            ]
          );
          blob = generarPdfFormularioF03(evaluacion?.id || id_becario, {
            becario_nombre:
              evaluacion?.becario?.usuario?.nombre ||
              evaluacion?.becario?.nombre ||
              params?.nombre_becario,
            ci: evaluacion?.becario?.ci,
            carrera: evaluacion?.becario?.carrera,
            iglesia: evaluacion?.becario?.iglesia?.nombre,
            pastor: evaluacion?.evaluador?.nombre,
            supervisor_nombre:
              evaluacion?.becario?.supervisor?.nombre || params?.supervisor_nombre,
            puntaje: evaluacion?.puntaje,
            estado: evaluacion?.estado,
            observaciones: evaluacion?.observaciones,
            reactivos,
          });
          break;
        }
        case "evento": {
          const { clienteApi } = await import("@/lib/cliente-api");
          const id_evento = params?.evento_id ? Number(params.evento_id) || 1 : 1;
          const [res_ev, res_as] = await Promise.allSettled([
            clienteApi.get<any>(`/eventos/${id_evento}`),
            clienteApi.get<any[]>(`/eventos/${id_evento}/asistencias`),
          ]);
          const ev = res_ev.status === "fulfilled" ? res_ev.value : null;
          const asist = res_as.status === "fulfilled" ? extraerListaApi(res_as.value) : [];
          blob = generarPdfActaEvento(id_evento, {
            titulo: ev?.titulo || params?.titulo,
            tipo: ev?.tipo_evento || ev?.tipo,
            ubicacion: ev?.ubicacion || ev?.direccion,
            radio_m: ev?.radio_metros ?? 50,
            asistencias: asist.map((a) => ({
              becario_nombre: a.becario?.usuario?.nombre || `Becario #${a.becario_id}`,
              carrera: a.becario?.carrera || "-",
              hora_programada: ev?.hora_inicio || "14:30",
              hora_gps: a.hora_marcacion || "-",
              distancia_geocerca:
                a.distancia_m !== undefined && a.distancia_m !== null
                  ? `${Math.round(Number(a.distancia_m))} m`
                  : "N/A",
              estado: a.dentro_de_radio ? "PRESENTE" : "FUERA DE RADIO",
            })),
          });
          break;
        }
        case "recorridos_estudiante": {
          const { clienteApi } = await import("@/lib/cliente-api");
          const [res_becario, res_solicitudes] = await Promise.allSettled([
            clienteApi
              .get<any>(`/becarios/${id_becario}`)
              .catch(() => clienteApi.get<any>("/becarios/me")),
            clienteApi.get<any[]>(`/pasajes/becario/${id_becario}`),
          ]);

          const raw_bec = res_becario.status === "fulfilled" ? res_becario.value : null;
          const becario_vivo: Partial<DatosBecarioPdfCliente> = {
            id: id_becario,
            nombre: raw_bec?.usuario?.nombre || raw_bec?.nombre || params?.nombre_becario,
            ci: raw_bec?.ci ? String(raw_bec.ci) : undefined,
            carrera: raw_bec?.carrera,
            universidad: raw_bec?.universidad,
            sede: raw_bec?.lugar_practica?.nombre || raw_bec?.ubicacion,
            supervisor_nombre:
              raw_bec?.supervisor?.nombre ||
              raw_bec?.supervisor_nombre ||
              raw_bec?.mentor?.nombre ||
              raw_bec?.mentor_nombre ||
              params?.supervisor_nombre ||
              "Mentor Asignado",
          };

          const solicitudes =
            res_solicitudes.status === "fulfilled" ? extraerListaApi(res_solicitudes.value) : [];
          const recorridos_vivos = filtrarRecorridosExpedientePeriodo(
            solicitudes,
            mes_efectivo,
            params?.fecha_inicio,
            params?.fecha_fin
          );

          blob = generarPdfExpedienteRecorridos(id_becario, mes_efectivo, {
            becario: becario_vivo,
            recorridos: recorridos_vivos,
            multas_asistencia: 0,
          });
          break;
        }
        case "asistencia_estudiante": {
          const { clienteApi } = await import("@/lib/cliente-api");
          const rango_mes = obtenerRangoMes(mes_efectivo);
          const ini = params?.fecha_inicio || rango_mes.inicio;
          const fin = params?.fecha_fin || rango_mes.fin;
          const [res_bec, res_asist] = await Promise.allSettled([
            clienteApi
              .get<any>(`/becarios/${id_becario}`)
              .catch(() => clienteApi.get<any>("/becarios/me")),
            clienteApi.get<any[]>(
              `/asistencia?becario_id=${id_becario}&tipo=practicas&fecha_inicio=${encodeURIComponent(
                ini
              )}&fecha_fin=${encodeURIComponent(fin)}`
            ),
          ]);
          const raw_bec = res_bec.status === "fulfilled" ? res_bec.value : null;
          const registros_raw =
            res_asist.status === "fulfilled" ? extraerListaApi(res_asist.value) : [];
          const horario_practica =
            params?.horario_practica ||
            formatearHorarioPracticaCliente(raw_bec?.horario_semanal, raw_bec?.horarios_apoyo);

          blob = generarPdfAsistenciaMensual(id_becario, mes_efectivo, {
            becario: {
              id: id_becario,
              nombre: raw_bec?.usuario?.nombre || raw_bec?.nombre || params?.nombre_becario,
              ci: raw_bec?.ci ? String(raw_bec.ci) : undefined,
              carrera: raw_bec?.carrera,
              sede: raw_bec?.lugar_practica?.nombre || raw_bec?.ubicacion,
              supervisor_nombre:
                raw_bec?.supervisor?.nombre ||
                raw_bec?.supervisor_nombre ||
                raw_bec?.mentor?.nombre ||
                raw_bec?.mentor_nombre ||
                params?.supervisor_nombre ||
                "Mentor Asignado",
              horario_practica,
            },
            registros: registros_raw,
          });
          break;
        }
        case "pasajes_general":
          blob = await generarPasajesGeneralVivo(params?.fecha_inicio, params?.fecha_fin);
          break;
        case "justificaciones_general": {
          const { clienteApi } = await import("@/lib/cliente-api");
          const rango_defecto = obtenerRangoMes();
          const ini = params?.fecha_inicio || rango_defecto.inicio;
          const fin = params?.fecha_fin || rango_defecto.fin;
          let lista: any[] = [];
          try {
            const resp = await clienteApi.get<any[]>("/justificaciones");
            lista = extraerListaApi(resp);
          } catch {
            lista = [];
          }
          const filas: FilaJustificacionPdfCliente[] = lista
            .filter((j) => {
              const f = String(j.fecha_incidencia || "").slice(0, 10);
              return !f || (f >= ini && f <= fin);
            })
            .map((j) => ({
              becario_nombre: j.becario?.usuario?.nombre || `Becario #${j.becario_id}`,
              fecha: String(j.fecha_incidencia || "").slice(0, 10) || "-",
              motivo: j.motivo || j.descripcion || "Motivo declarado",
              actividad: String(j.tipo_incidencia || "practicas").replace(/_/g, " ").toUpperCase(),
              prueba_adjunta: j.archivo_prueba_url ? "Sí (Adjunto)" : "Sin adjunto",
              dictamen: String(j.estado || "PENDIENTE").toUpperCase(),
              resolucion_multa: j.observacion_admin || j.observacion_supervisor || "En revisión",
            }));
          blob = generarPdfJustificacionesGeneral(ini, fin, filas);
          break;
        }
        case "asistencia_general":
          blob = await generarAsistenciaGeneralVivo(params?.fecha_inicio, params?.fecha_fin);
          break;
        case "consolidado_auditoria":
        case "auditoria": {
          const modulo = (params?.modulo || "").toLowerCase();
          if (modulo === "pasajes") {
            blob = await generarPasajesGeneralVivo(params?.fecha_inicio, params?.fecha_fin);
          } else if (modulo === "asistencia") {
            blob = await generarCorteHorasVivo(params?.fecha_inicio, params?.fecha_fin);
          } else if (modulo === "evaluaciones") {
            const { clienteApi } = await import("@/lib/cliente-api");
            let registros: any[] = [];
            try {
              const resp = await clienteApi.get<any>("/evaluaciones/consolidado-semestral");
              registros = extraerListaApi(resp);
            } catch {
              registros = [];
            }
            blob = generarPdfEvaluacionSemestral(registros);
          } else if (modulo === "refrigerios") {
            blob = await generarRefrigeriosVivo(params?.fecha_inicio, params?.fecha_fin);
          } else {
            blob = await generarConsolidadoContabilidadVivo(
              params?.fecha_inicio,
              params?.fecha_fin
            );
          }
          break;
        }
        default:
          blob = generarPdfEvaluacionSemestral();
          break;
      }
    }
  }

  // 3. Descarga directa en el navegador
  const url = window.URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre_archivo;
  document.body.appendChild(enlace);
  enlace.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(enlace);
}
