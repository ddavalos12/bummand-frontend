"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  RenderTask,
} from "pdfjs-dist/types/src/display/api";
import {
  AlertCircle,
  Download,
  File,
  FileSpreadsheet,
  FileText,
  FileWarning,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  debeAdjuntarAutorizacion,
  detectarJsonErrorEnTexto,
  detectarTipoArchivo,
  esArchivoImagen,
  esUrlPublicaExterna,
  etiquetaTipoDocumento,
  extraerNombreArchivoDeUrl,
  formatearTamanoBytes,
  obtenerExtensionArchivo,
  obtenerUrlsCandidatasArchivo,
  parsearErrorRespuestaArchivo,
  resolverUrlArchivo,
  type EstadoErrorArchivo,
  type TipoArchivoVisualizable,
} from "@/lib/archivos";

export interface ArchivoVisualizar {
  url?: string | null;
  titulo: string;
  nombre_archivo?: string | null;
  subtitulo?: string | null;
  tipo_forzado?: TipoArchivoVisualizable;
}

export interface ModalVisorArchivoEstandarProps extends ArchivoVisualizar {
  abierto: boolean;
  alCerrar: () => void;
}

type EstadoCargaVisor = "inactivo" | "cargando" | "listo" | "error";

interface ResultadoArchivoCargado {
  blob_url: string;
  es_object_url: boolean;
  tipo: TipoArchivoVisualizable;
  mime_type: string;
  tamano_bytes: number | null;
  pdf_bytes?: Uint8Array | null;
}

const ZOOM_MINIMO = 50;
const ZOOM_MAXIMO = 250;
const ZOOM_PASO = 25;
const URL_WORKER_PDF = "/pdf.worker.min.mjs";
const MAX_PIXELES_CANVAS_MOVIL = 12_000_000;

interface PropsVisorPdfCanvas {
  bytes_pdf: Uint8Array;
  zoom: number;
  nombre_archivo: string;
  alActualizarTotalPaginas: (total: number) => void;
  alGuardarCopia: () => void;
  alReintentar: () => void;
}

type EstadoVisorPdf = "cargando" | "listo" | "error";

function esErrorCancelacionPdf(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const nombre = "name" in error ? String((error as { name?: unknown }).name) : "";
  return nombre === "RenderingCancelledException" || nombre === "AbortException";
}

function VisorPdfCanvas({
  bytes_pdf,
  zoom,
  nombre_archivo,
  alActualizarTotalPaginas,
  alGuardarCopia,
  alReintentar,
}: PropsVisorPdfCanvas) {
  const [documento_pdf, set_documento_pdf] = useState<PDFDocumentProxy | null>(null);
  const [total_paginas, set_total_paginas] = useState<number>(0);
  const [estado_pdf, set_estado_pdf] = useState<EstadoVisorPdf>("cargando");
  const [primer_render_listo, set_primer_render_listo] = useState<boolean>(false);
  const [renderizando, set_renderizando] = useState<boolean>(false);
  const [mensaje_error_pdf, set_mensaje_error_pdf] = useState<string | null>(null);
  const [ancho_contenedor, set_ancho_contenedor] = useState<number>(0);

  const contenedor_ref = useRef<HTMLDivElement | null>(null);
  const canvases_ref = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const tareas_render_ref = useRef<RenderTask[]>([]);
  const al_actualizar_paginas_ref = useRef(alActualizarTotalPaginas);
  useEffect(() => {
    al_actualizar_paginas_ref.current = alActualizarTotalPaginas;
  }, [alActualizarTotalPaginas]);

  // Medición responsiva del contenedor para auto-ajustar cada página PDF en móvil y desktop
  useEffect(() => {
    const elemento = contenedor_ref.current;
    if (!elemento) return;

    const calcularAnchoUtil = (): number => {
      const estilos = window.getComputedStyle(elemento);
      const padding_x =
        parseFloat(estilos.paddingLeft || "0") +
        parseFloat(estilos.paddingRight || "0");
      return Math.max(240, Math.floor(elemento.clientWidth - padding_x - 8));
    };

    if (elemento.clientWidth > 0) {
      set_ancho_contenedor(calcularAnchoUtil());
    }

    let temporizador: ReturnType<typeof setTimeout> | null = null;
    const observador = new ResizeObserver(() => {
      if (temporizador) clearTimeout(temporizador);
      temporizador = setTimeout(() => {
        if (!contenedor_ref.current || contenedor_ref.current.clientWidth <= 0) {
          return;
        }
        const nuevo_ancho = calcularAnchoUtil();
        set_ancho_contenedor((prev) =>
          Math.abs(prev - nuevo_ancho) >= 6 ? nuevo_ancho : prev
        );
      }, 120);
    });

    observador.observe(elemento);
    return () => {
      if (temporizador) clearTimeout(temporizador);
      observador.disconnect();
    };
  }, []);

  // Carga cliente-only de pdfjs-dist (sin SSR) y apertura del documento PDF desde bytes en memoria
  useEffect(() => {
    let cancelado = false;
    let tarea_carga_activa: PDFDocumentLoadingTask | null = null;
    let documento_activo: PDFDocumentProxy | null = null;

    const cancelarTareasRender = () => {
      for (const tarea of tareas_render_ref.current) {
        try {
          tarea.cancel();
        } catch {
          // La tarea ya había finalizado
        }
      }
      tareas_render_ref.current = [];
    };

    const cargarDocumentoPdf = async () => {
      cancelarTareasRender();
      set_documento_pdf(null);
      set_total_paginas(0);
      set_primer_render_listo(false);
      set_renderizando(false);
      set_mensaje_error_pdf(null);
      set_estado_pdf("cargando");
      al_actualizar_paginas_ref.current(0);

      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        if (cancelado) return;

        pdfjs.GlobalWorkerOptions.workerSrc = URL_WORKER_PDF;

        // Copiamos el buffer porque PDF.js lo transfiere al Web Worker
        const tarea_carga = pdfjs.getDocument({
          data: bytes_pdf.slice(),
          isEvalSupported: false,
          useSystemFonts: true,
        });
        tarea_carga_activa = tarea_carga;

        const doc = await tarea_carga.promise;
        if (cancelado) {
          void doc.destroy().catch(() => {});
          return;
        }

        documento_activo = doc;
        set_documento_pdf(doc);
        set_total_paginas(doc.numPages);
        al_actualizar_paginas_ref.current(doc.numPages);
        set_estado_pdf("listo");
      } catch (error) {
        if (cancelado || esErrorCancelacionPdf(error)) return;
        const nombre_error =
          error && typeof error === "object" && "name" in error
            ? String((error as { name?: unknown }).name)
            : "";
        const mensaje =
          nombre_error === "PasswordException"
            ? "Este documento PDF está protegido con contraseña y no puede previsualizarse directamente. Puedes guardar una copia en tu dispositivo."
            : "No se pudo renderizar la vista previa de este documento PDF. Puedes guardar una copia en tu dispositivo para abrirlo.";
        set_mensaje_error_pdf(mensaje);
        set_estado_pdf("error");
        al_actualizar_paginas_ref.current(0);
      }
    };

    cargarDocumentoPdf();

    return () => {
      cancelado = true;
      cancelarTareasRender();
      if (documento_activo) {
        void documento_activo.destroy().catch(() => {});
      } else if (tarea_carga_activa) {
        void tarea_carga_activa.destroy().catch(() => {});
      }
    };
  }, [bytes_pdf]);

  // Renderizado secuencial de todas las páginas en <canvas> con nitidez Retina/móvil (DPR hasta 2x)
  useEffect(() => {
    if (
      estado_pdf !== "listo" ||
      !documento_pdf ||
      total_paginas <= 0 ||
      ancho_contenedor <= 0
    ) {
      return;
    }

    let cancelado = false;

    const cancelarTareasActuales = () => {
      for (const tarea of tareas_render_ref.current) {
        try {
          tarea.cancel();
        } catch {
          // La tarea ya finalizó
        }
      }
      tareas_render_ref.current = [];
    };

    const renderizarPaginasPdf = async () => {
      cancelarTareasActuales();
      set_renderizando(true);

      try {
        for (let numero_pagina = 1; numero_pagina <= total_paginas; numero_pagina++) {
          if (cancelado) return;
          const canvas = canvases_ref.current.get(numero_pagina);
          if (!canvas) continue;

          const pagina = await documento_pdf.getPage(numero_pagina);
          if (cancelado) return;

          const viewport_base = pagina.getViewport({ scale: 1 });
          const escala_ajuste = ancho_contenedor / Math.max(1, viewport_base.width);
          const escala_css = Math.max(0.25, escala_ajuste * (zoom / 100));
          const viewport_css = pagina.getViewport({ scale: escala_css });

          const dpr_base =
            typeof window !== "undefined"
              ? Math.min(window.devicePixelRatio || 1, 2)
              : 1;
          const pixeles_estimados =
            viewport_css.width * viewport_css.height * dpr_base * dpr_base;
          const dpr_efectivo =
            pixeles_estimados > MAX_PIXELES_CANVAS_MOVIL
              ? Math.max(
                  1,
                  Math.sqrt(
                    MAX_PIXELES_CANVAS_MOVIL /
                      Math.max(1, viewport_css.width * viewport_css.height)
                  )
                )
              : dpr_base;

          const ancho_css = Math.max(1, Math.floor(viewport_css.width));
          const alto_css = Math.max(1, Math.floor(viewport_css.height));

          canvas.width = Math.max(1, Math.floor(viewport_css.width * dpr_efectivo));
          canvas.height = Math.max(1, Math.floor(viewport_css.height * dpr_efectivo));
          canvas.style.width = `${ancho_css}px`;
          canvas.style.height = `${alto_css}px`;

          const tarea_render = pagina.render({
            canvas,
            viewport: viewport_css,
            transform:
              dpr_efectivo !== 1
                ? [dpr_efectivo, 0, 0, dpr_efectivo, 0, 0]
                : undefined,
          });
          tareas_render_ref.current.push(tarea_render);
          await tarea_render.promise;

          if (!cancelado && numero_pagina === 1) {
            set_primer_render_listo(true);
          }
        }

        if (!cancelado) {
          set_primer_render_listo(true);
          set_renderizando(false);
        }
      } catch (error) {
        if (cancelado || esErrorCancelacionPdf(error)) return;
        set_mensaje_error_pdf(
          "No se pudieron renderizar las páginas del documento PDF. Puedes guardar una copia en tu dispositivo."
        );
        set_estado_pdf("error");
        set_renderizando(false);
      }
    };

    renderizarPaginasPdf();

    return () => {
      cancelado = true;
      cancelarTareasActuales();
    };
  }, [estado_pdf, documento_pdf, total_paginas, zoom, ancho_contenedor]);

  return (
    <div className="w-full h-full flex flex-col gap-2">
      <div
        ref={contenedor_ref}
        className="relative w-full h-[64vh] min-h-[380px] sm:min-h-[420px] rounded-2xl border border-[#E5E7EB] bg-[#EEF2F6] overflow-auto overscroll-contain touch-pan-x touch-pan-y shadow-xs p-3 sm:p-5"
      >
        {/* Skeleton profesional mientras PDF.js prepara y renderiza la vista */}
        {(estado_pdf === "cargando" ||
          (estado_pdf === "listo" && !primer_render_listo)) && (
          <div
            className="w-full max-w-2xl mx-auto space-y-4 py-2"
            aria-busy="true"
            aria-label="Renderizando páginas del PDF"
          >
            <div className="w-full rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-7 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
                <div className="space-y-2 w-2/3">
                  <Skeleton className="h-4 w-3/4 rounded-lg bg-slate-200" />
                  <Skeleton className="h-3 w-1/2 rounded-lg bg-slate-100" />
                </div>
                <Skeleton className="h-9 w-9 rounded-xl bg-[#007BBE]/15" />
              </div>
              <Skeleton className="h-48 sm:h-64 w-full rounded-xl bg-slate-100" />
              <div className="space-y-2 pt-1">
                <Skeleton className="h-3 w-full rounded-lg bg-slate-200" />
                <Skeleton className="h-3 w-5/6 rounded-lg bg-slate-100" />
                <Skeleton className="h-3 w-2/3 rounded-lg bg-slate-200" />
              </div>
            </div>
            <p className="text-center text-xs font-poppins font-medium text-[#808080]">
              Renderizando páginas del documento PDF...
            </p>
          </div>
        )}

        {/* Estado de error claro con botón Guardar copia (nunca pantalla negra) */}
        {estado_pdf === "error" && (
          <div className="w-full h-full flex items-center justify-center py-4">
            <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-xs text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFB600]/15 border border-[#FFB600]/40 flex items-center justify-center">
                <FileWarning className="w-7 h-7 text-[#035683]" />
              </div>
              <div className="space-y-1.5">
                <h4 className="text-base font-bold text-[#035683]">
                  No se pudo previsualizar el PDF
                </h4>
                <p className="text-xs text-[#1A1A1A]/80 leading-relaxed">
                  {mensaje_error_pdf ||
                    "El archivo PDF no pudo renderizarse en este dispositivo."}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] px-3 py-2 text-[11px] text-[#808080] flex items-center justify-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-[#00808E] shrink-0" />
                <span className="font-mono truncate max-w-[260px]">
                  {nombre_archivo}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Button
                  type="button"
                  onClick={alGuardarCopia}
                  className="h-9 px-4 rounded-xl bg-[#007BBE] hover:bg-[#035683] text-white font-poppins font-bold text-xs gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Guardar copia</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={alReintentar}
                  className="h-9 px-4 rounded-xl border-[#E5E7EB] text-[#035683] font-poppins font-semibold text-xs gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reintentar</span>
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Secuencia vertical de páginas renderizadas en <canvas> */}
        {estado_pdf === "listo" && total_paginas > 0 && (
          <div
            className={
              primer_render_listo
                ? "w-fit mx-auto flex flex-col items-center gap-4"
                : "opacity-0 pointer-events-none h-0 overflow-hidden"
            }
          >
            {Array.from({ length: total_paginas }, (_, indice) => {
              const numero_pagina = indice + 1;
              return (
                <div
                  key={numero_pagina}
                  className="flex flex-col items-center gap-1.5"
                >
                  <div className="bg-white rounded-lg shadow-md ring-1 ring-slate-200/90 overflow-hidden">
                    <canvas
                      ref={(el) => {
                        if (el) {
                          canvases_ref.current.set(numero_pagina, el);
                        } else {
                          canvases_ref.current.delete(numero_pagina);
                        }
                      }}
                      className="block"
                      aria-label={`Página ${numero_pagina} de ${total_paginas}`}
                    />
                  </div>
                  {total_paginas > 1 && (
                    <span className="text-[10px] font-poppins font-medium text-[#808080] select-none">
                      Página {numero_pagina} de {total_paginas}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Indicador sutil al re-renderizar por cambio de zoom o páginas restantes */}
        {estado_pdf === "listo" && primer_render_listo && renderizando && (
          <div className="sticky bottom-2 flex justify-center pointer-events-none mt-2">
            <span className="px-3 py-1 rounded-full bg-[#035683]/90 text-white text-[10px] font-poppins font-semibold shadow-sm">
              Actualizando vista...
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function ModalVisorArchivoEstandar({
  abierto,
  alCerrar,
  url,
  titulo,
  nombre_archivo,
  subtitulo,
  tipo_forzado,
}: ModalVisorArchivoEstandarProps) {
  const [estado, set_estado] = useState<EstadoCargaVisor>("inactivo");
  const [resultado, set_resultado] = useState<ResultadoArchivoCargado | null>(null);
  const [error_archivo, set_error_archivo] = useState<EstadoErrorArchivo | null>(null);
  const [intento, set_intento] = useState<number>(0);

  const [zoom, set_zoom] = useState<number>(100);
  const [rotacion, set_rotacion] = useState<number>(0);
  const [ajustar_pantalla, set_ajustar_pantalla] = useState<boolean>(true);
  const [total_paginas_pdf, set_total_paginas_pdf] = useState<number>(0);

  const object_url_activo_ref = useRef<string | null>(null);

  const url_original_limpia = useMemo(() => (url || "").trim(), [url]);
  const url_resuelta = useMemo(() => resolverUrlArchivo(url), [url]);
  const urls_candidatas = useMemo(() => obtenerUrlsCandidatasArchivo(url), [url]);
  const nombre_visible = useMemo(() => {
    const limpio = (nombre_archivo || "").trim();
    if (limpio) return limpio;
    return extraerNombreArchivoDeUrl(url_resuelta, "documento");
  }, [nombre_archivo, url_resuelta]);

  const extension = useMemo(
    () => obtenerExtensionArchivo(url_resuelta, nombre_visible),
    [url_resuelta, nombre_visible]
  );

  const revocarObjectUrlActual = useCallback(() => {
    if (object_url_activo_ref.current) {
      URL.revokeObjectURL(object_url_activo_ref.current);
      object_url_activo_ref.current = null;
    }
  }, []);

  useEffect(() => {
    if (!abierto) {
      revocarObjectUrlActual();
      set_estado("inactivo");
      set_resultado(null);
      set_error_archivo(null);
      set_zoom(100);
      set_rotacion(0);
      set_ajustar_pantalla(true);
      set_total_paginas_pdf(0);
      return;
    }

    set_zoom(100);
    set_rotacion(0);
    set_ajustar_pantalla(true);
    set_total_paginas_pdf(0);

    if (!url_resuelta) {
      revocarObjectUrlActual();
      set_resultado(null);
      set_error_archivo({
        titulo: "Sin archivo asociado",
        mensaje:
          "Este registro todavía no cuenta con un archivo adjunto disponible para visualizar.",
        codigo_error: "ERR-9002",
        codigo_estado: 404,
      });
      set_estado("error");
      return;
    }

    const controlador = new AbortController();
    let cancelado = false;

    const cargarArchivo = async () => {
      revocarObjectUrlActual();
      set_estado("cargando");
      set_resultado(null);
      set_error_archivo(null);

      try {
        if (url_resuelta.startsWith("blob:")) {
          const tipo_detectado = detectarTipoArchivo({
            url: url_resuelta,
            nombre_archivo: nombre_visible,
            tipo_forzado,
          });
          let pdf_bytes_local: Uint8Array | null = null;
          let tamano_local: number | null = null;
          if (tipo_detectado === "pdf") {
            const respuesta_local = await fetch(url_resuelta, {
              signal: controlador.signal,
            });
            const buffer_local = await respuesta_local.arrayBuffer();
            pdf_bytes_local = new Uint8Array(buffer_local);
            tamano_local = buffer_local.byteLength;
          }
          if (!cancelado) {
            set_resultado({
              blob_url: url_resuelta,
              es_object_url: false,
              tipo: tipo_detectado,
              mime_type:
                tipo_detectado === "pdf"
                  ? "application/pdf"
                  : tipo_detectado === "imagen"
                  ? "image/*"
                  : "application/octet-stream",
              tamano_bytes: tamano_local,
              pdf_bytes: pdf_bytes_local,
            });
            set_estado("listo");
          }
          return;
        }

        const esRutaProxyUploads = (candidata: string): boolean => {
          const minuscula = candidata.toLowerCase();
          return (
            minuscula.includes("/api/uploads/") ||
            minuscula.includes("/uploads/")
          );
        };

        const ejecutarFetch = async (
          url_objetivo: string,
          permitir_auth: boolean
        ): Promise<Response> => {
          const encabezados = new Headers();
          if (
            permitir_auth &&
            debeAdjuntarAutorizacion(url_objetivo) &&
            typeof window !== "undefined"
          ) {
            const token = localStorage.getItem("bumand_token");
            if (token) {
              encabezados.set("Authorization", `Bearer ${token}`);
            }
          }

          return fetch(url_objetivo, {
            method: "GET",
            headers: encabezados,
            credentials: "omit",
            signal: controlador.signal,
          });
        };

        const lista_candidatas =
          urls_candidatas.length > 0 ? urls_candidatas : [url_resuelta];

        let respuesta: Response | null = null;
        let url_usada = url_resuelta;
        let ultimo_error_red: unknown = null;

        for (let i = 0; i < lista_candidatas.length; i++) {
          const candidata = lista_candidatas[i];
          const hay_respaldo = i < lista_candidatas.length - 1;
          const es_proxy = esRutaProxyUploads(candidata);

          try {
            // Para el proxy público /api/uploads evitamos preflight innecesario omitiendo Authorization en el primer intento
            let res_intento = await ejecutarFetch(candidata, !es_proxy);
            if (!res_intento.ok && (res_intento.status === 401 || res_intento.status === 403) && es_proxy) {
              res_intento = await ejecutarFetch(candidata, true);
            }

            if (!res_intento.ok && res_intento.status >= 500 && hay_respaldo) {
              ultimo_error_red = new Error(`HTTP ${res_intento.status}`);
              continue;
            }

            respuesta = res_intento;
            url_usada = candidata;
            break;
          } catch (error_intento) {
            if (error_intento instanceof Error && error_intento.name === "AbortError") {
              throw error_intento;
            }
            ultimo_error_red = error_intento;
            if (hay_respaldo) {
              continue;
            }
          }
        }

        if (!respuesta) {
          throw ultimo_error_red instanceof Error
            ? ultimo_error_red
            : new Error("No se pudo conectar con el servidor de archivos");
        }

        const content_type_cabecera = respuesta.headers.get("content-type") || "";

        if (!respuesta.ok) {
          let cuerpo_texto = "";
          try {
            cuerpo_texto = await respuesta.text();
          } catch {
            cuerpo_texto = "";
          }
          if (!cancelado) {
            set_error_archivo(
              parsearErrorRespuestaArchivo(
                respuesta.status,
                content_type_cabecera,
                cuerpo_texto
              )
            );
            set_estado("error");
          }
          return;
        }

        const blob_crudo = await respuesta.blob();
        const mime_detectado = (
          blob_crudo.type ||
          content_type_cabecera.split(";")[0] ||
          ""
        )
          .trim()
          .toLowerCase();

        if (mime_detectado.includes("application/json")) {
          const texto_json = await blob_crudo.text();
          const info_json = detectarJsonErrorEnTexto(texto_json);
          if (info_json.es_error) {
            if (!cancelado) {
              set_error_archivo(
                parsearErrorRespuestaArchivo(404, mime_detectado, texto_json)
              );
              set_estado("error");
            }
            return;
          }
        }

        const muestra_inicio = await blob_crudo.slice(0, 256).text();
        const error_embebido = detectarJsonErrorEnTexto(muestra_inicio);
        if (error_embebido.es_error) {
          if (!cancelado) {
            set_error_archivo(
              parsearErrorRespuestaArchivo(404, "application/json", muestra_inicio)
            );
            set_estado("error");
          }
          return;
        }

        const tipo_real = detectarTipoArchivo({
          url: url_usada,
          nombre_archivo: nombre_visible,
          content_type: mime_detectado,
          tipo_forzado,
        });

        if (tipo_real === "pdf" && muestra_inicio.trim().toLowerCase().startsWith("<!doctype html")) {
          if (!cancelado) {
            set_error_archivo(
              parsearErrorRespuestaArchivo(
                404,
                "text/html",
                "El servidor devolvió una página HTML en lugar del documento PDF."
              )
            );
            set_estado("error");
          }
          return;
        }

        const blob_final =
          tipo_real === "pdf" && mime_detectado !== "application/pdf"
            ? new Blob([blob_crudo], { type: "application/pdf" })
            : blob_crudo;

        const pdf_bytes =
          tipo_real === "pdf"
            ? new Uint8Array(await blob_final.arrayBuffer())
            : null;

        const nuevo_object_url = URL.createObjectURL(blob_final);
        if (cancelado) {
          URL.revokeObjectURL(nuevo_object_url);
          return;
        }

        object_url_activo_ref.current = nuevo_object_url;
        set_resultado({
          blob_url: nuevo_object_url,
          es_object_url: true,
          tipo: tipo_real,
          mime_type: blob_final.type || mime_detectado || "application/octet-stream",
          tamano_bytes: blob_final.size,
          pdf_bytes,
        });
        set_estado("listo");
      } catch (err) {
        if (cancelado) return;
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        // Respaldo de imagen directa si un bucket externo restringe fetch CORS pero permite <img>
        const url_imagen_directa = esUrlPublicaExterna(url_original_limpia)
          ? url_original_limpia
          : url_resuelta;
        if (
          esUrlPublicaExterna(url_imagen_directa) &&
          (tipo_forzado === "imagen" ||
            esArchivoImagen(url_imagen_directa, nombre_visible))
        ) {
          set_resultado({
            blob_url: url_imagen_directa,
            es_object_url: false,
            tipo: "imagen",
            mime_type: "image/*",
            tamano_bytes: null,
          });
          set_estado("listo");
          return;
        }

        set_error_archivo(
          parsearErrorRespuestaArchivo(
            0,
            null,
            err instanceof Error ? err.message : undefined
          )
        );
        set_estado("error");
      }
    };

    cargarArchivo();

    return () => {
      cancelado = true;
      controlador.abort();
      revocarObjectUrlActual();
    };
  }, [
    abierto,
    url_original_limpia,
    url_resuelta,
    urls_candidatas,
    nombre_visible,
    tipo_forzado,
    intento,
    revocarObjectUrlActual,
  ]);

  const manejarGuardarCopiaLocal = useCallback(() => {
    if (!resultado || !resultado.blob_url) return;
    const enlace = document.createElement("a");
    enlace.href = resultado.blob_url;
    enlace.download = nombre_visible || "documento";
    enlace.rel = "noopener noreferrer";
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
  }, [resultado, nombre_visible]);

  const manejarReintentar = useCallback(() => {
    set_intento((prev) => prev + 1);
  }, []);

  const tipo_activo: TipoArchivoVisualizable =
    resultado?.tipo ||
    detectarTipoArchivo({
      url: url_resuelta,
      nombre_archivo: nombre_visible,
      tipo_forzado,
    });

  const etiqueta_tipo = etiquetaTipoDocumento(tipo_activo, extension);
  const tamano_legible = formatearTamanoBytes(resultado?.tamano_bytes);
  const puede_guardar_copia = Boolean(
    estado === "listo" &&
      resultado &&
      (resultado.es_object_url || resultado.blob_url.startsWith("blob:"))
  );

  const renderizarIconoTipo = (tamano_clase: string) => {
    if (tipo_activo === "pdf") {
      return <FileText className={`${tamano_clase} text-[#007BBE]`} />;
    }
    if (tipo_activo === "imagen") {
      return <ImageIcon className={`${tamano_clase} text-[#00ABBD]`} />;
    }
    if (extension === "xls" || extension === "xlsx" || extension === "csv") {
      return <FileSpreadsheet className={`${tamano_clase} text-[#00808E]`} />;
    }
    return <File className={`${tamano_clase} text-[#035683]`} />;
  };

  return (
    <Dialog open={abierto} onOpenChange={(valor) => !valor && alCerrar()}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-4xl w-[calc(100%-1.5rem)] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-white rounded-2xl border border-[#E5E7EB] shadow-2xl"
      >
        {/* Cabecera fija del Visualizador Estándar */}
        <DialogHeader
          showCloseButton={false}
          className="shrink-0 p-4 sm:px-6 border-b border-[#E5E7EB] bg-[#F8FAFC]"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#007BBE]/10 border border-[#007BBE]/20 flex items-center justify-center shrink-0">
                {renderizarIconoTipo("w-5 h-5")}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <DialogTitle className="text-sm sm:text-base font-bold text-[#035683] truncate max-w-[340px] sm:max-w-[440px]">
                    {titulo}
                  </DialogTitle>
                  <Badge
                    variant="outline"
                    className="rounded-full font-poppins text-[10px] font-bold border-[#00ABBD]/40 bg-[#00ABBD]/10 text-[#035683] px-2.5 py-0.5 shrink-0"
                  >
                    {etiqueta_tipo}
                  </Badge>
                </div>
                <DialogDescription className="text-[11px] text-[#808080] truncate max-w-[460px] mt-0.5">
                  {subtitulo ? `${subtitulo} · ` : ""}
                  <span className="font-mono">{nombre_visible}</span>
                  {tamano_legible ? ` · ${tamano_legible}` : ""}
                </DialogDescription>
              </div>
            </div>

            {/* Controles superiores */}
            <div className="flex items-center gap-1.5 flex-wrap justify-end shrink-0">
              {estado === "listo" && tipo_activo === "pdf" && (
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {total_paginas_pdf > 0 && (
                    <Badge
                      variant="outline"
                      className="h-8 px-2.5 rounded-xl border-[#E5E7EB] bg-white text-[#035683] font-poppins font-semibold text-[11px] shrink-0"
                    >
                      {total_paginas_pdf === 1
                        ? "1 página"
                        : `${total_paginas_pdf} páginas`}
                    </Badge>
                  )}
                  <div className="flex items-center gap-0.5 bg-white border border-[#E5E7EB] rounded-xl p-1 shadow-2xs">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        set_zoom((z) => Math.max(ZOOM_MINIMO, z - ZOOM_PASO))
                      }
                      disabled={zoom <= ZOOM_MINIMO}
                      className="h-7 w-7 rounded-lg text-[#035683] hover:bg-[#F8FAFC] cursor-pointer"
                      title="Alejar"
                      aria-label="Alejar zoom"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </Button>
                    <button
                      type="button"
                      onClick={() => set_zoom(100)}
                      className="px-2 h-7 text-[11px] font-poppins font-bold text-[#035683] hover:bg-[#F8FAFC] rounded-lg cursor-pointer min-w-[46px]"
                      title="Restablecer zoom al 100%"
                    >
                      {zoom}%
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        set_zoom((z) => Math.min(ZOOM_MAXIMO, z + ZOOM_PASO))
                      }
                      disabled={zoom >= ZOOM_MAXIMO}
                      className="h-7 w-7 rounded-lg text-[#035683] hover:bg-[#F8FAFC] cursor-pointer"
                      title="Acercar"
                      aria-label="Acercar zoom"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </Button>
                    <div className="w-px h-4 bg-[#E5E7EB] mx-0.5" />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => set_zoom(100)}
                      disabled={zoom === 100}
                      className="h-7 px-2 rounded-lg text-[11px] font-poppins font-semibold text-[#035683] hover:bg-[#F8FAFC] gap-1 cursor-pointer"
                      title="Restablecer zoom"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span className="hidden sm:inline">Restablecer</span>
                    </Button>
                  </div>
                </div>
              )}

              {estado === "listo" && tipo_activo === "imagen" && (
                <div className="flex items-center gap-0.5 bg-white border border-[#E5E7EB] rounded-xl p-1 shadow-2xs">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      set_ajustar_pantalla(false);
                      set_zoom((z) => Math.max(ZOOM_MINIMO, z - ZOOM_PASO));
                    }}
                    disabled={zoom <= ZOOM_MINIMO}
                    className="h-7 w-7 rounded-lg text-[#035683] hover:bg-[#F8FAFC] cursor-pointer"
                    title="Alejar"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      set_zoom(100);
                      set_ajustar_pantalla(true);
                    }}
                    className="px-2 h-7 text-[11px] font-poppins font-bold text-[#035683] hover:bg-[#F8FAFC] rounded-lg cursor-pointer"
                    title="Restablecer zoom al 100%"
                  >
                    {zoom}%
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      set_ajustar_pantalla(false);
                      set_zoom((z) => Math.min(ZOOM_MAXIMO, z + ZOOM_PASO));
                    }}
                    disabled={zoom >= ZOOM_MAXIMO}
                    className="h-7 w-7 rounded-lg text-[#035683] hover:bg-[#F8FAFC] cursor-pointer"
                    title="Acercar"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </Button>
                  <div className="w-px h-4 bg-[#E5E7EB] mx-0.5" />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => set_rotacion((r) => (r + 90) % 360)}
                    className="h-7 w-7 rounded-lg text-[#035683] hover:bg-[#F8FAFC] cursor-pointer"
                    title="Rotar 90°"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      set_ajustar_pantalla((prev) => !prev);
                      set_zoom(100);
                    }}
                    className="h-7 w-7 rounded-lg text-[#035683] hover:bg-[#F8FAFC] cursor-pointer"
                    title={
                      ajustar_pantalla ? "Ver en tamaño real" : "Ajustar a pantalla"
                    }
                  >
                    {ajustar_pantalla ? (
                      <Maximize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Minimize2 className="w-3.5 h-3.5" />
                    )}
                  </Button>
                </div>
              )}

              {puede_guardar_copia && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={manejarGuardarCopiaLocal}
                  className="h-8 px-3 rounded-xl border-[#007BBE]/30 text-[#035683] bg-white hover:bg-[#007BBE]/10 font-poppins font-semibold text-xs gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#007BBE]" />
                  <span>Guardar copia</span>
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={alCerrar}
                className="h-8 px-3 rounded-xl border-[#E5E7EB] text-[#1A1A1A] bg-white hover:bg-slate-100 font-poppins font-semibold text-xs cursor-pointer"
              >
                Cerrar
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Cuerpo principal del Visualizador */}
        <DialogBody className="flex-1 overflow-y-auto min-h-[360px] p-3 sm:p-5 bg-[#F8FAFC] flex flex-col items-center justify-center">
          {/* Estado 1: Skeleton elegante de carga */}
          {estado === "cargando" && (
            <div
              className="w-full max-w-3xl space-y-4 py-4"
              aria-busy="true"
              aria-label="Cargando documento"
            >
              <div className="flex items-center justify-between gap-3 px-1">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="h-4 w-4 rounded-full bg-[#007BBE]/20" />
                  <Skeleton className="h-4 w-48 rounded-xl bg-slate-200" />
                </div>
                <Skeleton className="h-4 w-24 rounded-full bg-slate-200" />
              </div>

              <div className="w-full rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
                  <div className="space-y-2 w-2/3">
                    <Skeleton className="h-5 w-3/4 rounded-xl bg-slate-200" />
                    <Skeleton className="h-3.5 w-1/2 rounded-xl bg-slate-100" />
                  </div>
                  <Skeleton className="h-10 w-10 rounded-xl bg-[#00ABBD]/20" />
                </div>

                <Skeleton className="h-56 w-full rounded-xl bg-slate-100" />

                <div className="grid grid-cols-3 gap-3 pt-1">
                  <Skeleton className="h-3.5 rounded-xl bg-slate-200" />
                  <Skeleton className="h-3.5 rounded-xl bg-slate-100" />
                  <Skeleton className="h-3.5 rounded-xl bg-slate-200" />
                </div>
              </div>

              <p className="text-center text-xs font-poppins font-medium text-[#808080]">
                Verificando disponibilidad y preparando vista previa segura...
              </p>
            </div>
          )}

          {/* Estado 2: Error elegante en español (nunca JSON crudo ni pestaña negra) */}
          {estado === "error" && error_archivo && (
            <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-xs text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFB600]/15 border border-[#FFB600]/40 flex items-center justify-center">
                <FileWarning className="w-7 h-7 text-[#035683]" />
              </div>

              <div className="space-y-1.5">
                <h4 className="text-base font-bold text-[#035683]">
                  {error_archivo.titulo}
                </h4>
                <p className="text-xs text-[#1A1A1A]/80 leading-relaxed">
                  {error_archivo.mensaje}
                </p>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] px-3 py-2 text-[11px] text-[#808080] flex flex-wrap items-center justify-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-[#00808E] shrink-0" />
                <span className="font-mono truncate max-w-[260px]">
                  {nombre_visible}
                </span>
                {error_archivo.codigo_error && (
                  <Badge
                    variant="outline"
                    className="rounded-full text-[10px] font-mono border-[#E5E7EB] text-[#808080] bg-white px-2 py-0"
                  >
                    {error_archivo.codigo_error}
                  </Badge>
                )}
              </div>

              <div className="flex items-center justify-center gap-2 pt-1">
                <Button
                  type="button"
                  onClick={manejarReintentar}
                  className="h-9 px-4 rounded-xl bg-[#007BBE] hover:bg-[#035683] text-white font-poppins font-bold text-xs gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reintentar</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={alCerrar}
                  className="h-9 px-4 rounded-xl border-[#E5E7EB] text-[#1A1A1A] font-poppins font-semibold text-xs cursor-pointer"
                >
                  Cerrar
                </Button>
              </div>
            </div>
          )}

          {/* Estado 3A: Renderizado nativo de PDF en <canvas> vía PDF.js (100% móvil y desktop) */}
          {estado === "listo" &&
            resultado &&
            resultado.tipo === "pdf" &&
            resultado.pdf_bytes && (
              <VisorPdfCanvas
                bytes_pdf={resultado.pdf_bytes}
                zoom={zoom}
                nombre_archivo={nombre_visible}
                alActualizarTotalPaginas={set_total_paginas_pdf}
                alGuardarCopia={manejarGuardarCopiaLocal}
                alReintentar={manejarReintentar}
              />
            )}

          {/* Estado 3B: Previsualización de Imagen con Zoom, Rotación y Ajuste */}
          {estado === "listo" && resultado && resultado.tipo === "imagen" && (
            <div className="w-full flex-1 flex items-center justify-center overflow-auto rounded-2xl border border-[#E5E7EB] bg-white p-4 min-h-[380px] max-h-[66vh] shadow-xs">
              <div
                className="transition-transform duration-150 ease-out flex items-center justify-center"
                style={{
                  transform: `scale(${zoom / 100}) rotate(${rotacion}deg)`,
                  transformOrigin: "center center",
                }}
              >
                <img
                  src={resultado.blob_url}
                  alt={nombre_visible}
                  onError={() => {
                    set_error_archivo(
                      parsearErrorRespuestaArchivo(
                        404,
                        "image/*",
                        "La imagen no pudo decodificarse o no está disponible."
                      )
                    );
                    set_estado("error");
                  }}
                  className={
                    ajustar_pantalla
                      ? "max-h-[58vh] max-w-full object-contain rounded-xl shadow-xs"
                      : "max-w-none rounded-xl shadow-xs"
                  }
                />
              </div>
            </div>
          )}

          {/* Estado 3C: Otros formatos (Word, Excel, Texto, etc.) */}
          {estado === "listo" && resultado && resultado.tipo === "otro" && (
            <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-xs text-center space-y-5">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#007BBE]/10 border border-[#007BBE]/20 flex items-center justify-center">
                {renderizarIconoTipo("w-8 h-8")}
              </div>

              <div className="space-y-1.5">
                <Badge
                  variant="outline"
                  className="rounded-full font-poppins text-[10px] font-bold border-[#00ABBD]/40 bg-[#00ABBD]/10 text-[#035683]"
                >
                  {etiqueta_tipo}
                  {extension ? ` (.${extension.toUpperCase()})` : ""}
                </Badge>
                <h4 className="text-sm font-bold text-[#035683] break-all pt-1">
                  {nombre_visible}
                </h4>
                <p className="text-xs text-[#808080]">
                  Este tipo de documento no requiere renderizado directo en el navegador. Puedes guardar una copia segura en tu dispositivo.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-left bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl p-3 text-[11px]">
                <div>
                  <span className="text-[#808080] block">Tamaño</span>
                  <span className="font-poppins font-bold text-[#1A1A1A]">
                    {tamano_legible || "No especificado"}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[#808080] block">Tipo MIME</span>
                  <span
                    className="font-mono font-semibold text-[#1A1A1A] truncate block"
                    title={resultado.mime_type}
                  >
                    {resultado.mime_type}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                onClick={manejarGuardarCopiaLocal}
                className="w-full h-10 rounded-xl bg-[#007BBE] hover:bg-[#035683] text-white font-poppins font-bold text-xs gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Guardar copia en este dispositivo</span>
              </Button>
            </div>
          )}
        </DialogBody>

        {/* Pie fijo del Visualizador Estándar */}
        <DialogFooter className="shrink-0 p-3.5 px-6 border-t border-[#E5E7EB] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] text-[#808080] min-w-0">
            <span className="font-poppins font-semibold text-[#035683] shrink-0">
              Visor Institucional BUMAND
            </span>
            <span className="text-[#E5E7EB]">·</span>
            <span className="truncate font-mono">{nombre_visible}</span>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            {puede_guardar_copia && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={manejarGuardarCopiaLocal}
                className="h-8 px-3 rounded-xl border-[#007BBE]/30 text-[#035683] bg-white hover:bg-[#007BBE]/10 font-poppins font-semibold text-xs gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#007BBE]" />
                <span>Guardar copia</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={alCerrar}
              className="h-8 px-4 rounded-xl border-[#E5E7EB] text-[#1A1A1A] bg-white hover:bg-slate-100 font-poppins font-semibold text-xs cursor-pointer"
            >
              Cerrar
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const VisorArchivoEstandar = ModalVisorArchivoEstandar;

export function useVisorArchivoEstandar() {
  const [archivo_activo, set_archivo_activo] = useState<ArchivoVisualizar | null>(null);

  const abrirVisor = useCallback((archivo: ArchivoVisualizar) => {
    set_archivo_activo(archivo);
  }, []);

  const cerrarVisor = useCallback(() => {
    set_archivo_activo(null);
  }, []);

  return {
    archivo_activo,
    abrirVisor,
    cerrarVisor,
    modal_props: {
      abierto: Boolean(archivo_activo),
      alCerrar: cerrarVisor,
      url: archivo_activo?.url,
      titulo: archivo_activo?.titulo || "Visualización de Documento",
      nombre_archivo: archivo_activo?.nombre_archivo,
      subtitulo: archivo_activo?.subtitulo,
      tipo_forzado: archivo_activo?.tipo_forzado,
    } satisfies ModalVisorArchivoEstandarProps,
  };
}
