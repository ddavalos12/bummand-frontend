export function resolverUrlArchivo(url?: string | null): string {
  const url_limpia = (url || "").trim();
  if (!url_limpia) return "";

  if (
    url_limpia.startsWith("data:") ||
    url_limpia.startsWith("blob:") ||
    url_limpia.startsWith("http://") ||
    url_limpia.startsWith("https://")
  ) {
    return url_limpia;
  }

  if (url_limpia.startsWith("/")) {
    const url_base = (
      typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL
        ? process.env.NEXT_PUBLIC_API_URL
        : ""
    )
      .trim()
      .replace(/\/+$/, "");

    if (!url_base) return url_limpia;

    if (typeof window !== "undefined") {
      const host_actual = window.location.hostname;
      const es_host_local = host_actual === "localhost" || host_actual === "127.0.0.1";
      const base_es_local =
        url_base.includes("://localhost") || url_base.includes("://127.0.0.1");

      if (!es_host_local && base_es_local) {
        return url_limpia;
      }
    }

    return `${url_base}${url_limpia}`;
  }

  return url_limpia;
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
  const patron_imagen = /\.(png|jpe?g|webp|gif|svg|bmp|avif)$/i;

  return (
    url_limpia.startsWith("data:image/") ||
    patron_imagen.test(ruta_sin_query) ||
    patron_imagen.test(nombre_limpio)
  );
}
