import { clienteApi } from "./cliente-api";

// Vercel Serverless Functions impone un límite estricto de 4.5 MB por cuerpo HTTP.
// Todo archivo superior a 2.5 MB se lee a memoria y se envía en fragmentos de 1 MB en base64 JSON
// (~1.33 MB/petición), evitando errores ERR_UPLOAD_FILE_CHANGED, 413 y cortes multipart/WAF.
export const UMBRAL_SUBIDA_FRAGMENTADA_BYTES = Math.floor(2.5 * 1024 * 1024);
export const TAMANO_FRAGMENTO_BYTES = 1024 * 1024; // 1 MB exacto

function convertirUint8ArrayABase64(bytes: Uint8Array): string {
  const tamano_bloque = 0x8000;
  let binario = "";
  for (let i = 0; i < bytes.length; i += tamano_bloque) {
    const sub = bytes.subarray(i, i + tamano_bloque);
    binario += String.fromCharCode(...sub);
  }
  return btoa(binario);
}

async function leerBytesArchivoEnMemoria(archivo: File): Promise<Uint8Array> {
  try {
    const buffer = await archivo.arrayBuffer();
    return new Uint8Array(buffer);
  } catch (error) {
    const detalle = error instanceof Error ? error.message : String(error);
    throw new Error(
      `No se pudo leer el archivo desde tu equipo (verifica que no esté bloqueado o en la nube sin descargar): ${detalle}`
    );
  }
}

async function ejecutarConReintentos<T>(
  fn: () => Promise<T>,
  max_reintentos = 3
): Promise<T> {
  let ultimo_error: unknown;
  for (let intento = 0; intento <= max_reintentos; intento++) {
    try {
      return await fn();
    } catch (error) {
      ultimo_error = error;
      if (intento < max_reintentos) {
        await new Promise((r) => setTimeout(r, 800 * Math.pow(2, intento)));
      }
    }
  }
  throw ultimo_error;
}

const MESES_CORTOS_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sept",
  "oct",
  "nov",
  "dic",
] as const;

function generarUploadId(prefijo: string): string {
  const aleatorio = Math.random().toString(36).slice(2, 10);
  return `${prefijo}_${Date.now()}_${aleatorio}`;
}

export function formatearFechaHoraDocumentoBolivia(
  valor?: string | Date | null
): string {
  if (!valor) return "";

  if (typeof valor === "string") {
    const texto = valor.trim();
    if (!texto) return "";

    // Caso fecha sin hora: YYYY-MM-DD
    const solo_fecha = texto.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (solo_fecha) {
      const anio = Number(solo_fecha[1]);
      const mes = Number(solo_fecha[2]) - 1;
      const dia = Number(solo_fecha[3]);
      if (mes >= 0 && mes <= 11) {
        return `${dia} ${MESES_CORTOS_ES[mes]} ${anio}`;
      }
      return texto;
    }

    // Caso fecha y hora local sin zona horaria: YYYY-MM-DD HH:mm(:ss)? o YYYY-MM-DDTHH:mm
    const local_sin_tz = texto.match(
      /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/
    );
    if (local_sin_tz) {
      const anio = Number(local_sin_tz[1]);
      const mes = Number(local_sin_tz[2]) - 1;
      const dia = Number(local_sin_tz[3]);
      const hh = local_sin_tz[4];
      const mm = local_sin_tz[5];
      if (mes >= 0 && mes <= 11) {
        return `${dia} ${MESES_CORTOS_ES[mes]} ${anio}, ${hh}:${mm}`;
      }
      return texto;
    }
  }

  const fecha = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(fecha.getTime())) {
    return typeof valor === "string" ? valor : "";
  }

  // Convertir a hora de Bolivia (UTC-4 fija, sin cambio de horario)
  const bolivia_ms = fecha.getTime() - 4 * 60 * 60 * 1000;
  const bo = new Date(bolivia_ms);
  const dia = bo.getUTCDate();
  const mes = MESES_CORTOS_ES[bo.getUTCMonth()];
  const anio = bo.getUTCFullYear();
  const hh = String(bo.getUTCHours()).padStart(2, "0");
  const mm = String(bo.getUTCMinutes()).padStart(2, "0");
  return `${dia} ${mes} ${anio}, ${hh}:${mm}`;
}

export function formatearFechaHoraCompletaBolivia(
  valor?: string | Date | null
): string {
  if (!valor) return "";
  const fecha = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(fecha.getTime())) {
    return formatearFechaHoraDocumentoBolivia(valor);
  }
  const bolivia_ms = fecha.getTime() - 4 * 60 * 60 * 1000;
  const bo = new Date(bolivia_ms);
  const dd = String(bo.getUTCDate()).padStart(2, "0");
  const mm_mes = String(bo.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = bo.getUTCFullYear();
  const hh = String(bo.getUTCHours()).padStart(2, "0");
  const min = String(bo.getUTCMinutes()).padStart(2, "0");
  const ss = String(bo.getUTCSeconds()).padStart(2, "0");
  return `${dd}/${mm_mes}/${yyyy} ${hh}:${min}:${ss} (Hora Bolivia)`;
}

export function dividirFechaYHoraLimite(fecha_limite?: string | null): {
  fecha: string;
  hora: string;
} {
  const texto = (fecha_limite || "").trim();
  const match_con_hora = texto.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
  if (match_con_hora) {
    return { fecha: match_con_hora[1], hora: match_con_hora[2] };
  }
  const match_solo_fecha = texto.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match_solo_fecha) {
    return { fecha: match_solo_fecha[1], hora: "23:59" };
  }
  return { fecha: "2026-12-20", hora: "23:59" };
}

export function combinarFechaYHoraLimite(fecha: string, hora?: string): string {
  const f = (fecha || "").trim();
  if (!f) return "";
  const h = (hora || "").trim();
  if (/^\d{2}:\d{2}$/.test(h)) {
    return `${f} ${h}`;
  }
  return f;
}

export async function subirEvidenciaTareaConFragmentacion(parametros: {
  tarea_numero: number;
  archivo: File;
  becario_id: number;
  periodo_id?: number;
  comentario_becario?: string;
  reemplazar_archivos?: boolean;
  alProgresar?: (porcentaje: number) => void;
}): Promise<any> {
  const {
    tarea_numero,
    archivo,
    becario_id,
    periodo_id,
    comentario_becario,
    reemplazar_archivos,
    alProgresar,
  } = parametros;

  // Leer bytes completos en RAM para evitar ERR_UPLOAD_FILE_CHANGED en Chrome/OneDrive/WhatsApp
  const bytes_archivo = await leerBytesArchivoEnMemoria(archivo);

  if (bytes_archivo.length <= UMBRAL_SUBIDA_FRAGMENTADA_BYTES) {
    alProgresar?.(25);
    const res = await ejecutarConReintentos(async () => {
      const form_data = new FormData();
      form_data.append(
        "archivo",
        new Blob([bytes_archivo as BlobPart], {
          type: archivo.type || "application/octet-stream",
        }),
        archivo.name
      );
      form_data.append("becario_id", String(becario_id));
      if (periodo_id !== undefined && periodo_id !== null) {
        form_data.append("periodo_id", String(periodo_id));
      }
      if (comentario_becario) {
        form_data.append("comentario_becario", comentario_becario);
      }
      if (reemplazar_archivos) {
        form_data.append("reemplazar_archivos", "true");
      }

      return clienteApi.post<any>(
        `/evaluaciones/escuela-lideres/tarea/${tarea_numero}/evidencia`,
        form_data,
        { tiempo_espera_ms: 90000, reintentos: 0 }
      );
    }, 2);
    alProgresar?.(100);
    return res;
  }

  // Subida fragmentada en bloques de 1 MB codificados en base64 JSON (~1.33 MB por petición)
  const total_fragmentos = Math.ceil(bytes_archivo.length / TAMANO_FRAGMENTO_BYTES);
  const upload_id = generarUploadId(`t${tarea_numero}b${becario_id}`);

  for (let indice = 0; indice < total_fragmentos; indice++) {
    const inicio = indice * TAMANO_FRAGMENTO_BYTES;
    const fin = Math.min(bytes_archivo.length, inicio + TAMANO_FRAGMENTO_BYTES);
    const sub_bytes = bytes_archivo.subarray(inicio, fin);
    const datos_base64 = convertirUint8ArrayABase64(sub_bytes);

    try {
      await ejecutarConReintentos(
        () =>
          clienteApi.post(
            `/evaluaciones/escuela-lideres/tarea/${tarea_numero}/evidencia/fragmento-b64`,
            {
              upload_id,
              indice,
              total_fragmentos,
              datos_base64,
            },
            { tiempo_espera_ms: 90000, reintentos: 0 }
          ),
        3
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Fallo al subir parte ${indice + 1}/${total_fragmentos} (${(
          bytes_archivo.length /
          (1024 * 1024)
        ).toFixed(1)} MB): ${msg}`
      );
    }

    const pct = Math.min(90, Math.round(((indice + 1) / total_fragmentos) * 90));
    alProgresar?.(pct);
  }

  const respuesta = await ejecutarConReintentos(
    () =>
      clienteApi.post<any>(
        `/evaluaciones/escuela-lideres/tarea/${tarea_numero}/evidencia/completar`,
        {
          upload_id,
          total_fragmentos,
          nombre_archivo: archivo.name,
          tipo_mime: archivo.type || undefined,
          becario_id,
          ...(periodo_id !== undefined && periodo_id !== null ? { periodo_id } : {}),
          ...(comentario_becario ? { comentario_becario } : {}),
          ...(reemplazar_archivos ? { reemplazar_archivos: true } : {}),
        },
        { tiempo_espera_ms: 90000, reintentos: 0 }
      ),
    1
  );
  alProgresar?.(100);
  return respuesta;
}

export async function subirLecturaCatalogoConFragmentacion(parametros: {
  archivo: File;
  alProgresar?: (porcentaje: number) => void;
}): Promise<{
  url?: string;
  nombre?: string;
  tamano_legible?: string;
  fecha_subida?: string;
}> {
  const { archivo, alProgresar } = parametros;
  const bytes_archivo = await leerBytesArchivoEnMemoria(archivo);

  if (bytes_archivo.length <= UMBRAL_SUBIDA_FRAGMENTADA_BYTES) {
    alProgresar?.(25);
    const res = await ejecutarConReintentos(async () => {
      const form_data = new FormData();
      form_data.append(
        "archivo",
        new Blob([bytes_archivo as BlobPart], {
          type: archivo.type || "application/octet-stream",
        }),
        archivo.name
      );
      return clienteApi.post<{
        url?: string;
        nombre?: string;
        tamano_legible?: string;
        fecha_subida?: string;
      }>("/evaluaciones/escuela-lideres/catalogo-tareas/subir-lectura", form_data, {
        tiempo_espera_ms: 90000,
        reintentos: 0,
      });
    }, 2);
    alProgresar?.(100);
    return res;
  }

  const total_fragmentos = Math.ceil(bytes_archivo.length / TAMANO_FRAGMENTO_BYTES);
  const upload_id = generarUploadId("lec");

  for (let indice = 0; indice < total_fragmentos; indice++) {
    const inicio = indice * TAMANO_FRAGMENTO_BYTES;
    const fin = Math.min(bytes_archivo.length, inicio + TAMANO_FRAGMENTO_BYTES);
    const sub_bytes = bytes_archivo.subarray(inicio, fin);
    const datos_base64 = convertirUint8ArrayABase64(sub_bytes);

    await ejecutarConReintentos(
      () =>
        clienteApi.post(
          "/evaluaciones/escuela-lideres/catalogo-tareas/lectura-fragmento-b64",
          {
            upload_id,
            indice,
            total_fragmentos,
            datos_base64,
          },
          { tiempo_espera_ms: 90000, reintentos: 0 }
        ),
      3
    );
    alProgresar?.(Math.min(90, Math.round(((indice + 1) / total_fragmentos) * 90)));
  }

  const res = await ejecutarConReintentos(
    () =>
      clienteApi.post<{
        url?: string;
        nombre?: string;
        tamano_legible?: string;
        fecha_subida?: string;
      }>(
        "/evaluaciones/escuela-lideres/catalogo-tareas/lectura-completar",
        {
          upload_id,
          total_fragmentos,
          nombre_archivo: archivo.name,
          tipo_mime: archivo.type || undefined,
        },
        { tiempo_espera_ms: 90000, reintentos: 0 }
      ),
    1
  );
  alProgresar?.(100);
  return res;
}
