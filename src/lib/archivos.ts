export type TipoArchivoVisualizable = "pdf" | "imagen" | "otro";

export interface EstadoErrorArchivo {
  titulo: string;
  mensaje: string;
  codigo_error?: string;
  codigo_estado?: number;
  detalle_tecnico?: string;
}

const PATRON_IMAGEN = /\.(png|jpe?g|webp|gif|svg|bmp|avif)$/i;

function obtenerBaseApiArchivos(api_base_explicita?: string): string {
  const url_base = (
    api_base_explicita ??
    (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL
      ? process.env.NEXT_PUBLIC_API_URL
      : "")
  )
    .trim()
    .replace(/\/+$/, "");

  if (!url_base) return "";

  if (typeof window !== "undefined") {
    const host_actual = window.location.hostname;
    const es_host_local =
      host_actual === "localhost" || host_actual === "127.0.0.1";
    const base_es_local =
      url_base.includes("://localhost") || url_base.includes("://127.0.0.1");

    if (!es_host_local && base_es_local) {
      return "";
    }
  }

  return url_base;
}

export function extraerRutaRelativaR2(url?: string | null): string | null {
  const url_limpia = (url || "").trim();
  if (
    !url_limpia ||
    (!url_limpia.startsWith("http://") && !url_limpia.startsWith("https://"))
  ) {
    return null;
  }

  try {
    const parsed = new URL(url_limpia);
    const host = parsed.hostname.toLowerCase();
    if (!host.endsWith(".r2.dev")) {
      return null;
    }

    const segmentos = parsed.pathname.split("/").filter(Boolean);
    if (segmentos.length !== 2) {
      return null;
    }

    return `${segmentos[0]}/${segmentos[1]}`;
  } catch {
    return null;
  }
}

export function construirUrlProxyUploads(
  ruta_relativa: string,
  api_base_explicita?: string
): string {
  const ruta_limpia = (ruta_relativa || "").trim().replace(/^\/+/, "");
  if (!ruta_limpia) return "";

  const url_base = obtenerBaseApiArchivos(api_base_explicita);
  if (!url_base) {
    return `/api/uploads/${ruta_limpia}`;
  }

  if (url_base.toLowerCase().endsWith("/api")) {
    return `${url_base}/uploads/${ruta_limpia}`;
  }

  return `${url_base}/api/uploads/${ruta_limpia}`;
}

export function resolverUrlArchivo(
  url?: string | null,
  api_base_explicita?: string
): string {
  const url_limpia = (url || "").trim();
  if (!url_limpia) return "";

  if (url_limpia.startsWith("data:") || url_limpia.startsWith("blob:")) {
    return url_limpia;
  }

  if (url_limpia.startsWith("http://") || url_limpia.startsWith("https://")) {
    const ruta_r2 = extraerRutaRelativaR2(url_limpia);
    if (ruta_r2) {
      return construirUrlProxyUploads(ruta_r2, api_base_explicita);
    }
    return url_limpia;
  }

  if (url_limpia.startsWith("/")) {
    const url_base = obtenerBaseApiArchivos(api_base_explicita);
    if (!url_base) return url_limpia;

    if (
      url_base.toLowerCase().endsWith("/api") &&
      url_limpia.toLowerCase().startsWith("/api/")
    ) {
      return `${url_base}${url_limpia.slice(4)}`;
    }

    return `${url_base}${url_limpia}`;
  }

  return url_limpia;
}

export function obtenerUrlsCandidatasArchivo(
  url?: string | null,
  api_base_explicita?: string
): string[] {
  const url_limpia = (url || "").trim();
  if (!url_limpia) return [];

  const candidatas: string[] = [];
  const agregar = (candidata: string) => {
    const limpia = (candidata || "").trim();
    if (limpia && !candidatas.includes(limpia)) {
      candidatas.push(limpia);
    }
  };

  const url_principal = resolverUrlArchivo(url_limpia, api_base_explicita);
  agregar(url_principal);

  const ruta_r2 = extraerRutaRelativaR2(url_limpia);
  if (ruta_r2) {
    agregar(`/api/uploads/${ruta_r2}`);
    agregar(url_limpia);
  } else if (url_limpia.startsWith("/uploads/")) {
    const ruta_relativa = url_limpia.slice("/uploads/".length).replace(/^\/+/, "");
    if (ruta_relativa) {
      agregar(construirUrlProxyUploads(ruta_relativa, api_base_explicita));
      agregar(`/api/uploads/${ruta_relativa}`);
    }
  } else if (url_limpia.startsWith("/api/uploads/")) {
    agregar(url_limpia);
  }

  return candidatas;
}

export function extraerNombreArchivoDeUrl(
  url?: string | null,
  respaldo: string = "documento"
): string {
  const url_limpia = (url || "").trim();
  if (!url_limpia) return respaldo;
  if (url_limpia.startsWith("data:") || url_limpia.startsWith("blob:")) {
    return respaldo;
  }

  const sin_query = url_limpia.split("?")[0].split("#")[0];
  const segmentos = sin_query.split("/").filter(Boolean);
  const ultimo = segmentos[segmentos.length - 1];
  if (!ultimo) return respaldo;

  try {
    return decodeURIComponent(ultimo);
  } catch {
    return ultimo;
  }
}

export function obtenerExtensionArchivo(
  url?: string | null,
  nombre?: string | null
): string {
  const candidatos = [nombre, url].filter(Boolean) as string[];
  for (const candidato of candidatos) {
    const limpio = candidato.trim().toLowerCase();
    if (!limpio || limpio.startsWith("data:") || limpio.startsWith("blob:")) {
      continue;
    }
    const sin_query = limpio.split("?")[0].split("#")[0];
    const ultimo_segmento = sin_query.split("/").pop() || "";
    const punto_idx = ultimo_segmento.lastIndexOf(".");
    if (punto_idx > 0 && punto_idx < ultimo_segmento.length - 1) {
      return ultimo_segmento.slice(punto_idx + 1);
    }
  }
  return "";
}

export function esArchivoPdf(url?: string | null, nombre?: string | null): boolean {
  const url_limpia = (url || "").trim().toLowerCase();
  const nombre_limpio = (nombre || "").trim().toLowerCase();
  const ruta_sin_query = url_limpia.split("?")[0].split("#")[0];

  return (
    url_limpia.startsWith("data:application/pdf") ||
    ruta_sin_query.endsWith(".pdf") ||
    nombre_limpio.endsWith(".pdf")
  );
}

export function esArchivoImagen(url?: string | null, nombre?: string | null): boolean {
  if (esArchivoPdf(url, nombre)) return false;

  const url_limpia = (url || "").trim().toLowerCase();
  const nombre_limpio = (nombre || "").trim().toLowerCase();
  const ruta_sin_query = url_limpia.split("?")[0].split("#")[0];

  return (
    url_limpia.startsWith("data:image/") ||
    PATRON_IMAGEN.test(ruta_sin_query) ||
    PATRON_IMAGEN.test(nombre_limpio)
  );
}

export function detectarTipoArchivo(parametros: {
  url?: string | null;
  nombre_archivo?: string | null;
  content_type?: string | null;
  tipo_forzado?: TipoArchivoVisualizable;
}): TipoArchivoVisualizable {
  if (parametros.tipo_forzado) {
    return parametros.tipo_forzado;
  }

  const mime_normalizado = (parametros.content_type || "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  if (mime_normalizado === "application/pdf") {
    return "pdf";
  }
  if (mime_normalizado.startsWith("image/")) {
    return "imagen";
  }

  if (esArchivoPdf(parametros.url, parametros.nombre_archivo)) {
    return "pdf";
  }
  if (esArchivoImagen(parametros.url, parametros.nombre_archivo)) {
    return "imagen";
  }

  return "otro";
}

export function esUrlPublicaExterna(url_resuelta?: string | null): boolean {
  const url_limpia = (url_resuelta || "").trim();
  if (!url_limpia) return false;
  if (url_limpia.startsWith("data:") || url_limpia.startsWith("blob:")) {
    return false;
  }

  try {
    const parsed = new URL(url_limpia);
    const host = parsed.hostname.toLowerCase();
    return (
      host.endsWith(".r2.dev") ||
      host.endsWith(".r2.cloudflarestorage.com") ||
      host.includes(".supabase.co")
    );
  } catch {
    return false;
  }
}

export function debeAdjuntarAutorizacion(
  url_resuelta?: string | null,
  api_base_explicita?: string
): boolean {
  const url_limpia = (url_resuelta || "").trim();
  if (!url_limpia) return false;
  if (url_limpia.startsWith("data:") || url_limpia.startsWith("blob:")) {
    return false;
  }
  if (esUrlPublicaExterna(url_limpia)) {
    return false;
  }

  if (url_limpia.startsWith("/")) {
    return true;
  }

  const api_base = (
    api_base_explicita ??
    (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL
      ? process.env.NEXT_PUBLIC_API_URL
      : "")
  )
    .trim()
    .replace(/\/+$/, "");

  try {
    const url_obj = new URL(url_limpia);
    if (url_obj.pathname.startsWith("/uploads/") || url_obj.pathname.startsWith("/api/")) {
      if (!api_base) return true;
      const base_obj = new URL(api_base);
      return url_obj.origin === base_obj.origin;
    }
    if (api_base) {
      const base_obj = new URL(api_base);
      return url_obj.origin === base_obj.origin;
    }
  } catch {
    return false;
  }

  return false;
}

export function formatearTamanoBytes(bytes?: number | null): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return "";
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function etiquetaTipoDocumento(
  tipo: TipoArchivoVisualizable,
  extension?: string
): string {
  if (tipo === "pdf") return "PDF";
  if (tipo === "imagen") return "Imagen";
  const ext = (extension || "").trim().toLowerCase();
  if (ext === "doc" || ext === "docx") return "Word";
  if (ext === "xls" || ext === "xlsx" || ext === "csv") return "Hoja de cálculo";
  if (ext === "ppt" || ext === "pptx") return "Presentación";
  if (ext === "txt") return "Texto";
  return "Documento";
}

export function detectarJsonErrorEnTexto(texto?: string | null): {
  es_error: boolean;
  codigo_error?: string;
  mensaje?: string;
} {
  const limpio = (texto || "").trim();
  if (!limpio.startsWith("{")) {
    return { es_error: false };
  }

  try {
    const objeto = JSON.parse(limpio);
    if (typeof objeto !== "object" || objeto === null) {
      return { es_error: false };
    }
    const codigo_error =
      typeof objeto.codigo_error === "string"
        ? objeto.codigo_error
        : typeof objeto.error === "string"
        ? objeto.error
        : undefined;
    const mensaje =
      typeof objeto.mensaje === "string"
        ? objeto.mensaje
        : typeof objeto.message === "string"
        ? objeto.message
        : Array.isArray(objeto.message)
        ? objeto.message.join(", ")
        : undefined;
    const status_code =
      typeof objeto.statusCode === "number"
        ? objeto.statusCode
        : typeof objeto.codigo_estado === "number"
        ? objeto.codigo_estado
        : undefined;

    if (codigo_error || (status_code !== undefined && status_code >= 400)) {
      return { es_error: true, codigo_error, mensaje };
    }
    return { es_error: false };
  } catch {
    return { es_error: false };
  }
}

export function parsearErrorRespuestaArchivo(
  codigo_estado: number,
  content_type?: string | null,
  cuerpo_texto?: string | null
): EstadoErrorArchivo {
  const info_json = detectarJsonErrorEnTexto(cuerpo_texto);
  const codigo_error = info_json.codigo_error;
  const es_no_encontrado = codigo_estado === 404 || codigo_error === "ERR-9002";

  if (es_no_encontrado) {
    return {
      titulo: "Archivo no disponible",
      mensaje:
        "El archivo no se encuentra disponible en el servidor. Es posible que haya sido reemplazado o que pertenezca a una carga anterior.",
      codigo_error: codigo_error || "ERR-9002",
      codigo_estado: codigo_estado || 404,
      detalle_tecnico: info_json.mensaje,
    };
  }

  if (codigo_estado === 401 || codigo_estado === 403) {
    return {
      titulo: "Acceso restringido",
      mensaje:
        "No cuentas con autorización activa para consultar este documento. Verifica tu sesión e intenta nuevamente.",
      codigo_error: codigo_error || `HTTP-${codigo_estado}`,
      codigo_estado,
      detalle_tecnico: info_json.mensaje,
    };
  }

  if (codigo_estado >= 500) {
    return {
      titulo: "Servicio temporalmente no disponible",
      mensaje:
        "El servidor no pudo entregar el documento en este momento. Intenta nuevamente en unos segundos.",
      codigo_error: codigo_error || `HTTP-${codigo_estado}`,
      codigo_estado,
      detalle_tecnico: info_json.mensaje,
    };
  }

  if (codigo_estado === 0) {
    return {
      titulo: "No se pudo cargar el documento",
      mensaje:
        "Ocurrió un problema de conexión al obtener el archivo. Verifica tu red o vuelve a intentarlo.",
      codigo_error: codigo_error || "ERR-RED",
      codigo_estado: 0,
      detalle_tecnico: info_json.mensaje || cuerpo_texto || undefined,
    };
  }

  return {
    titulo: "No se pudo abrir el archivo",
    mensaje:
      "El documento no pudo ser visualizado porque la respuesta del servidor no es válida.",
    codigo_error: codigo_error || (codigo_estado ? `HTTP-${codigo_estado}` : undefined),
    codigo_estado,
    detalle_tecnico:
      info_json.mensaje ||
      (content_type ? `Tipo recibido: ${content_type}` : undefined),
  };
}
