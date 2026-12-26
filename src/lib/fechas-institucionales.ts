export const ZONA_HORARIA_INSTITUCIONAL = "America/La_Paz";

export const NOMBRES_MESES_LARGO = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
] as const;

export const NOMBRES_MESES_CORTO = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
] as const;

export interface PartesFechaInstitucional {
  ano: number;
  mes: number;
  dia: number;
  mes_iso: string;
  fecha_iso: string;
}

export interface RangoMesInstitucional {
  mes_iso: string;
  inicio: string;
  fin: string;
}

export interface RangoFechasInstitucional {
  inicio: string;
  fin: string;
  etiqueta?: string;
}

export interface OpcionMesGestion {
  clave: string;
  valor: string;
  etiqueta: string;
  mes_nombre: string;
  etiqueta_corta: string;
  etiqueta_larga: string;
  etiqueta_con_actual: string;
  es_actual: boolean;
}

function formatearDosDigitos(valor: number): string {
  return String(valor).padStart(2, "0");
}

function obtenerUltimoDiaMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

function parsearMesIso(mes_iso?: string): { ano: number; mes: number } | null {
  const coincidencia = /^(\d{4})-(\d{2})$/.exec((mes_iso || "").trim());
  if (!coincidencia) return null;
  const ano = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  if (mes < 1 || mes > 12) return null;
  return { ano, mes };
}

export function obtenerPartesFechaLaPaz(fecha: Date = new Date()): PartesFechaInstitucional {
  const formateador = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA_INSTITUCIONAL,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const partes = formateador.formatToParts(fecha);
  const mapa: Record<string, string> = {};
  for (const parte of partes) {
    if (parte.type !== "literal") {
      mapa[parte.type] = parte.value;
    }
  }
  const ano = Number(mapa.year);
  const mes = Number(mapa.month);
  const dia = Number(mapa.day);
  const mes_pad = formatearDosDigitos(mes);
  const dia_pad = formatearDosDigitos(dia);
  const mes_iso = `${ano}-${mes_pad}`;
  return {
    ano,
    mes,
    dia,
    mes_iso,
    fecha_iso: `${mes_iso}-${dia_pad}`,
  };
}

export function obtenerHoyLaPaz(): string {
  return obtenerPartesFechaLaPaz().fecha_iso;
}

export function obtenerDiaActualLaPaz(): number {
  return obtenerPartesFechaLaPaz().dia;
}

export const DIA_CORTE_MENSUAL_BANCARIO = 25;
export const DIA_ENVIO_PASAJES = 24;

export function obtenerPeriodoCorteDesdeComponentes(
  ano: number,
  mes: number,
  dia: number
): { ano: number; mes: number } {
  if (dia >= DIA_CORTE_MENSUAL_BANCARIO) {
    return mes === 12 ? { ano: ano + 1, mes: 1 } : { ano, mes: mes + 1 };
  }
  return { ano, mes };
}

export function obtenerPeriodoCorteDesdeFechaIso(fecha_iso?: string | null): string {
  if (!fecha_iso) return obtenerMesActualLaPaz();
  const limpia = String(fecha_iso).trim().slice(0, 10);
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(limpia);
  if (!coincidencia) return obtenerMesActualLaPaz();
  const corte = obtenerPeriodoCorteDesdeComponentes(
    Number(coincidencia[1]),
    Number(coincidencia[2]),
    Number(coincidencia[3])
  );
  return `${corte.ano}-${formatearDosDigitos(corte.mes)}`;
}

export function obtenerMesActualLaPaz(): string {
  const { ano, mes, dia } = obtenerPartesFechaLaPaz();
  const corte = obtenerPeriodoCorteDesdeComponentes(ano, mes, dia);
  return `${corte.ano}-${formatearDosDigitos(corte.mes)}`;
}

export function esDiaCorteHabilitadoLaPaz(dia_corte = DIA_ENVIO_PASAJES): boolean {
  return obtenerDiaActualLaPaz() >= dia_corte;
}

export function esPeriodoHabilitadoEnvio24LaPaz(
  periodo?: string | null,
  simular_dia_24 = false
): boolean {
  if (simular_dia_24) return true;
  const periodo_objetivo =
    periodo && periodo.trim() ? periodo.trim() : obtenerMesActualLaPaz();
  const parsed_iso = parsearMesIso(periodo_objetivo);
  if (parsed_iso) {
    const apertura = `${parsed_iso.ano}-${formatearDosDigitos(parsed_iso.mes)}-24`;
    return obtenerHoyLaPaz() >= apertura;
  }
  const partes = periodo_objetivo.split(/\s+/);
  const ano_sol = Number(partes[partes.length - 1]);
  const idx_mes = NOMBRES_MESES_LARGO.findIndex(
    (m) => m.toLowerCase() === (partes[0] || "").toLowerCase()
  );
  if (!Number.isNaN(anioValido(ano_sol)) && idx_mes >= 0) {
    const apertura = `${ano_sol}-${formatearDosDigitos(idx_mes + 1)}-24`;
    return obtenerHoyLaPaz() >= apertura;
  }
  return esDiaCorteHabilitadoLaPaz();
}

export function obtenerTextoAperturaPeriodo24(periodo?: string | null): string {
  const periodo_objetivo =
    periodo && periodo.trim() ? periodo.trim() : obtenerMesActualLaPaz();
  const parsed_iso = parsearMesIso(periodo_objetivo);
  if (parsed_iso) {
    const nombre_mes = NOMBRES_MESES_LARGO[parsed_iso.mes - 1].toLowerCase();
    return `24 de ${nombre_mes} ${parsed_iso.ano}`;
  }
  const partes = periodo_objetivo.split(/\s+/);
  const ano_sol = Number(partes[partes.length - 1]);
  const idx_mes = NOMBRES_MESES_LARGO.findIndex(
    (m) => m.toLowerCase() === (partes[0] || "").toLowerCase()
  );
  if (!Number.isNaN(anioValido(ano_sol)) && idx_mes >= 0) {
    const nombre_mes = NOMBRES_MESES_LARGO[idx_mes].toLowerCase();
    return `24 de ${nombre_mes} ${ano_sol}`;
  }
  return "24 de cada mes";
}

function anioValido(val: number): number {
  return Number.isFinite(val) && val > 2000 ? val : Number.NaN;
}

export function calcularSegundosEntreHoras(
  hora_ingreso?: string | null,
  hora_salida?: string | null
): number {
  if (!hora_ingreso || !hora_salida) return 0;
  const parsearSegs = (h: string): number | null => {
    const partes = h.trim().split(":");
    if (partes.length < 2 || partes.length > 3) return null;
    if (partes[0] === "" || partes[1] === "") return null;
    const hh = Number(partes[0]);
    const mm = Number(partes[1]);
    const ss = partes[2] !== undefined && partes[2] !== "" ? Number(partes[2]) : 0;
    if (Number.isNaN(hh) || Number.isNaN(mm) || Number.isNaN(ss)) return null;
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) return null;
    return hh * 3600 + mm * 60 + ss;
  };
  const s_ini = parsearSegs(hora_ingreso);
  const s_fin = parsearSegs(hora_salida);
  if (s_ini === null || s_fin === null) return 0;
  return s_fin > s_ini ? s_fin - s_ini : 0;
}

export function formatearSegundosAHhmmss(total_segundos: number): string {
  const signo = total_segundos < 0 ? "-" : "";
  const abs = Math.max(0, Math.round(Math.abs(total_segundos)));
  const hh = Math.floor(abs / 3600);
  const mm = Math.floor((abs % 3600) / 60);
  const ss = abs % 60;
  return `${signo}${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

export function formatearHorasDecimalAHhmmss(horas_decimal?: number | null): string {
  if (horas_decimal === null || horas_decimal === undefined || Number.isNaN(Number(horas_decimal))) {
    return "00:00:00";
  }
  return formatearSegundosAHhmmss(Math.round(Number(horas_decimal) * 3600));
}

export function formatearDuracionAsistencia(
  hora_ingreso?: string | null,
  hora_salida?: string | null,
  horas_decimal?: number | null
): string {
  const segs = calcularSegundosEntreHoras(hora_ingreso, hora_salida);
  if (segs > 0) return formatearSegundosAHhmmss(segs);
  if (horas_decimal !== null && horas_decimal !== undefined && Number(horas_decimal) > 0) {
    return formatearHorasDecimalAHhmmss(horas_decimal);
  }
  return "00:00:00";
}

export function obtenerRangoMes(mes_iso?: string): RangoMesInstitucional {
  const parsed = parsearMesIso(mes_iso);
  const mes_corte = parsearMesIso(obtenerMesActualLaPaz())!;
  const ano = parsed ? parsed.ano : mes_corte.ano;
  const mes = parsed ? parsed.mes : mes_corte.mes;
  const mes_pad = formatearDosDigitos(mes);
  const mes_norm = `${ano}-${mes_pad}`;
  const ano_anterior = mes === 1 ? ano - 1 : ano;
  const mes_anterior = mes === 1 ? 12 : mes - 1;
  return {
    mes_iso: mes_norm,
    inicio: `${ano_anterior}-${formatearDosDigitos(mes_anterior)}-25`,
    fin: `${mes_norm}-24`,
  };
}

export function obtenerRangoMesActualLaPaz(): RangoMesInstitucional {
  return obtenerRangoMes(obtenerMesActualLaPaz());
}

export function obtenerRangoMesAnteriorLaPaz(mes_referencia?: string): RangoMesInstitucional {
  const base_iso = mes_referencia || obtenerMesActualLaPaz();
  const parsed = parsearMesIso(base_iso) || parsearMesIso(obtenerMesActualLaPaz())!;
  const d = new Date(Date.UTC(parsed.ano, parsed.mes - 2, 1));
  const mes_iso = `${d.getUTCFullYear()}-${formatearDosDigitos(d.getUTCMonth() + 1)}`;
  return obtenerRangoMes(mes_iso);
}

export function obtenerRangoSemestreActualLaPaz(): RangoFechasInstitucional & { etiqueta: string } {
  const { ano } = obtenerPartesFechaLaPaz();
  return {
    inicio: `${ano}-07-01`,
    fin: `${ano}-12-31`,
    etiqueta: `Semestre II-${ano}`,
  };
}

export function obtenerRangoUltimoTrimestreLaPaz(): RangoFechasInstitucional {
  const { ano, mes } = obtenerPartesFechaLaPaz();
  const inicio_dt = new Date(Date.UTC(ano, mes - 3, 1));
  const inicio = `${inicio_dt.getUTCFullYear()}-${formatearDosDigitos(inicio_dt.getUTCMonth() + 1)}-01`;
  const fin = obtenerRangoMesActualLaPaz().fin;
  return { inicio, fin };
}

export function obtenerRangoAnioActualLaPaz(): RangoFechasInstitucional {
  const { ano } = obtenerPartesFechaLaPaz();
  return {
    inicio: `${ano}-01-01`,
    fin: `${ano}-12-31`,
  };
}

export function obtenerFechaHaceDiasLaPaz(dias: number): string {
  const { ano, mes, dia } = obtenerPartesFechaLaPaz();
  const d = new Date(Date.UTC(ano, mes - 1, dia - dias));
  return `${d.getUTCFullYear()}-${formatearDosDigitos(d.getUTCMonth() + 1)}-${formatearDosDigitos(d.getUTCDate())}`;
}

export function formatearMesInstitucional(
  mes_iso: string,
  opciones?: { corto?: boolean; marcar_actual?: boolean }
): string {
  const parsed = parsearMesIso(mes_iso);
  if (!parsed) return mes_iso;
  const nombres = opciones?.corto ? NOMBRES_MESES_CORTO : NOMBRES_MESES_LARGO;
  const base = `${nombres[parsed.mes - 1]} ${parsed.ano}`;
  if (opciones?.marcar_actual && mes_iso === obtenerMesActualLaPaz()) {
    return `${base} (Actual)`;
  }
  return base;
}

export const MES_INICIO_GESTION_INSTITUCIONAL = "2026-11";

function avanzarMesIso(mes_iso: string): string {
  const parsed = parsearMesIso(mes_iso);
  if (!parsed) return mes_iso;
  return parsed.mes === 12
    ? `${parsed.ano + 1}-01`
    : `${parsed.ano}-${formatearDosDigitos(parsed.mes + 1)}`;
}

export function generarMesesGestion(opciones?: {
  desde_mes?: string;
  hasta_mes?: string;
  orden?: "desc" | "asc";
}): OpcionMesGestion[] {
  const { dia } = obtenerPartesFechaLaPaz();
  const mes_actual = obtenerMesActualLaPaz();
  const desde_defecto = MES_INICIO_GESTION_INSTITUCIONAL;
  const mes_tope_dinamico =
    dia === DIA_ENVIO_PASAJES ? avanzarMesIso(mes_actual) : mes_actual;
  const hasta_defecto = mes_tope_dinamico > "2026-12" ? mes_tope_dinamico : "2026-12";

  const desde = parsearMesIso(opciones?.desde_mes) || parsearMesIso(desde_defecto)!;
  const hasta = parsearMesIso(opciones?.hasta_mes) || parsearMesIso(hasta_defecto)!;
  const orden = opciones?.orden || "desc";

  const inicio_indice = desde.ano * 12 + (desde.mes - 1);
  const fin_indice = hasta.ano * 12 + (hasta.mes - 1);
  const lista: OpcionMesGestion[] = [];

  for (let idx = inicio_indice; idx <= fin_indice; idx += 1) {
    const ano = Math.floor(idx / 12);
    const mes = (idx % 12) + 1;
    const clave = `${ano}-${formatearDosDigitos(mes)}`;
    const nombre_largo = NOMBRES_MESES_LARGO[mes - 1];
    const nombre_corto = NOMBRES_MESES_CORTO[mes - 1];
    const es_actual = clave === mes_actual;
    const etiqueta_larga = `${nombre_largo} ${ano}`;
    const etiqueta_corta = `${nombre_corto} ${ano}`;
    lista.push({
      clave,
      valor: clave,
      etiqueta: etiqueta_corta,
      mes_nombre: etiqueta_larga,
      etiqueta_corta,
      etiqueta_larga,
      etiqueta_con_actual: es_actual ? `${etiqueta_larga} (Actual)` : etiqueta_larga,
      es_actual,
    });
  }

  return orden === "desc" ? lista.reverse() : lista;
}

export function obtenerEtiquetaRangoGestion(meses?: OpcionMesGestion[]): string {
  const lista =
    meses && meses.length > 0 ? [...meses] : generarMesesGestion({ orden: "asc" });
  lista.sort((a, b) => a.clave.localeCompare(b.clave));
  const primero = lista[0];
  const ultimo = lista[lista.length - 1];
  if (!primero || !ultimo) return formatearMesInstitucional(obtenerMesActualLaPaz());
  if (primero.clave === ultimo.clave) return primero.etiqueta_larga;
  return `${primero.etiqueta_larga} a ${ultimo.etiqueta_larga}`;
}

export function coincideTextoMesPeriodo(
  texto_busqueda: string,
  periodo: string,
  mes_nombre: string
): boolean {
  const texto = texto_busqueda.trim().toLowerCase();
  if (!texto) return false;
  if (
    periodo.toLowerCase().includes(texto) ||
    mes_nombre.toLowerCase().includes(texto)
  ) {
    return true;
  }

  const parsed = parsearMesIso(periodo);
  if (!parsed) return false;
  const largo = NOMBRES_MESES_LARGO[parsed.mes - 1].toLowerCase();
  const corto = NOMBRES_MESES_CORTO[parsed.mes - 1].toLowerCase();
  return texto === largo || texto === corto;
}
