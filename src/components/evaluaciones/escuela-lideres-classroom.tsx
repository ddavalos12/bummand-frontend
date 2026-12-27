"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Users,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Upload,
  Eye,
  Send,
  AlertTriangle,
  Award,
  Sparkles,
  Search,
  Filter,
  Check,
  ChevronRight,
  GraduationCap,
  MessageSquare,
  HelpCircle,
  FolderOpen,
  PlusCircle,
  Smartphone,
  Pencil,
  Link2,
  ExternalLink,
  Trash2,
  XCircle,
  Loader2,
  UploadCloud,
  RefreshCw,
  FileUp,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  ModalVisorArchivoEstandar,
  useVisorArchivoEstandar,
} from "@/components/comunes/visor-archivo-estandar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { clienteApi, ErrorApi } from "@/lib/cliente-api";
import {
  combinarFechaYHoraLimite,
  dividirFechaYHoraLimite,
  formatearFechaHoraCompletaBolivia,
  formatearFechaHoraDocumentoBolivia,
  subirEvidenciaTareaConFragmentacion,
  subirLecturaCatalogoConFragmentacion,
} from "@/lib/subida-archivos-fragmentada";
import {
  normalizarTextoComparacion,
  usarBecariosDesignadosMentor,
} from "@/lib/filtro-mentor";
import { InsigniaBecariosDesignados } from "@/components/ui/insignia-becarios-designados";
import { useTiempoReal } from "@/hooks/use-tiempo-real";
import { BotonesAccionEvaluacion } from "./botones-accion-evaluacion";

export interface LecturaPdfTarea {
  nombre: string;
  url: string;
  tamano?: string;
  fecha_subida?: string;
}

export interface EnlaceLecturaTarea {
  titulo: string;
  url: string;
}

export interface ArchivoEvidenciaTarea {
  id: string;
  url: string;
  nombre: string;
  tamano?: string | null;
  fecha_subida?: string | null;
}

export interface TareaCetiCanonica {
  id: number;
  entrega_id?: number | null;
  numero: number;
  titulo: string;
  modulo_tematico: string;
  descripcion: string;
  fecha_limite: string;
  ponderacion: number; // 8.33%
  estado: "pendiente" | "entregado" | "revisado" | "observado";
  publicada_apk?: boolean;
  lecturas_pdf?: LecturaPdfTarea[];
  enlaces_lectura?: EnlaceLecturaTarea[];
  archivo_nombre?: string;
  archivo_url?: string;
  archivo_tamano?: string;
  archivos_evidencia?: ArchivoEvidenciaTarea[];
  fecha_entrega?: string;
  comentario_estudiante?: string;
  calificacion_100?: number;
  retroalimentacion_docente?: string;
  docente_revisor?: string;
  fecha_revision?: string;
}

export interface EscuelaLideresClassroomProps {
  becario_id_actual?: number;
  nombre_becario_actual?: string;
  es_supervisor_o_admin?: boolean;
  alActualizarNotaModulo4?: (nota_20: number) => void;
}

interface BecarioSelectorItem {
  id: number;
  nombre_completo: string;
  ci: string;
  carrera: string;
  supervisor_id?: number | null;
  supervisor_nombre?: string | null;
  tutor_correo?: string | null;
}

interface EntregaBecarioTareaItem {
  becario_id: number;
  nombre_completo: string;
  ci: string;
  carrera: string;
  entrega_id: number | null;
  estado: "pendiente" | "entregado" | "revisado" | "observado";
  archivo_url: string | null;
  archivo_nombre: string | null;
  archivo_tamano: string | null;
  archivos_evidencia: ArchivoEvidenciaTarea[];
  comentario_becario: string | null;
  calificacion_100: number | null;
  comentario_revisor: string | null;
  fecha_entrega: string | null;
  fecha_revision: string | null;
}

interface SolicitudEliminacionPdfClassroom {
  tipo: "uno" | "todos";
  tarea_numero: number;
  becario_id: number;
  becario_nombre: string;
  archivo_id?: string;
  archivo_url?: string;
  archivo_nombre?: string;
  cantidad_archivos?: number;
}

function normalizarArchivosEvidenciaRespuesta(item: any): ArchivoEvidenciaTarea[] {
  const crudos = Array.isArray(item?.archivos_evidencia)
    ? item.archivos_evidencia
    : [];
  const lista: ArchivoEvidenciaTarea[] = [];
  const urls_vistas = new Set<string>();
  for (let idx = 0; idx < crudos.length; idx++) {
    const a = crudos[idx];
    const url = typeof a?.url === "string" ? a.url.trim() : "";
    if (!url || urls_vistas.has(url)) continue;
    urls_vistas.add(url);
    lista.push({
      id:
        typeof a.id === "string" && a.id.trim()
          ? a.id.trim()
          : `ev-${idx}-${url.slice(-8)}`,
      url,
      nombre:
        typeof a.nombre === "string" && a.nombre.trim()
          ? a.nombre.trim()
          : "Evidencia.pdf",
      tamano: a.tamano ?? null,
      fecha_subida: a.fecha_subida ? String(a.fecha_subida) : null,
    });
  }
  if (lista.length === 0) {
    const url_unica = item?.archivo_url || item?.archivo_evidencia_url;
    if (typeof url_unica === "string" && url_unica.trim()) {
      lista.push({
        id: `legacy-${item?.entrega_id ?? item?.id ?? 0}`,
        url: url_unica.trim(),
        nombre:
          item?.archivo_nombre ||
          item?.nombre_archivo ||
          "Evidencia.pdf",
        tamano: item?.archivo_tamano || item?.tamano_archivo || null,
        fecha_subida: item?.fecha_entrega
          ? String(item.fecha_entrega)
          : null,
      });
    }
  }
  return lista;
}

interface ArchivoEnColaMasiva {
  id_local: string;
  archivo: File;
  tamano_legible: string;
  becario_id: number | null;
  auto_detectado: boolean;
  nota_100: string;
  estado_subida: "pendiente" | "subiendo" | "completado" | "error";
  mensaje_error?: string;
}

const PALABRAS_IGNORADAS_EMPAREJAMIENTO = new Set([
  "tarea",
  "tareas",
  "ceti",
  "lideres",
  "escuela",
  "modulo",
  "mod",
  "entrega",
  "trabajo",
  "practica",
  "informe",
  "bumand",
  "diaconia",
  "pdf",
  "doc",
  "docx",
  "img",
  "imagen",
  "foto",
  "scan",
  "final",
  "corregido",
  "version",
  "v1",
  "v2",
  "de",
  "del",
  "la",
  "el",
  "los",
  "las",
  "en",
  "para",
  "por",
  "con",
  "semestre",
  "2024",
  "2025",
  "2026",
  "2027",
]);

function formatearTamanoArchivoLegible(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function normalizarSinTildes(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function tokenizarNombreArchivo(nombre_archivo: string): string[] {
  const sin_extension = nombre_archivo.replace(/\.[a-z0-9]{2,5}$/i, "");
  return normalizarSinTildes(sin_extension)
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((t) => {
      if (t.length < 2) return false;
      if (PALABRAS_IGNORADAS_EMPAREJAMIENTO.has(t)) return false;
      if (/^\d{1,2}$/.test(t)) return false;
      return true;
    });
}

function emparejarArchivoConBecario(
  nombre_archivo: string,
  nomina: Array<{ becario_id: number; nombre_completo: string; ci: string }>,
  ids_ya_asignados: Set<number>
): number | null {
  if (!nomina.length) return null;

  const sin_extension = nombre_archivo.replace(/\.[a-z0-9]{2,5}$/i, "");
  const texto_norm = normalizarSinTildes(sin_extension).replace(/[^a-z0-9]+/g, " ").trim();
  const tokens_archivo = tokenizarNombreArchivo(nombre_archivo);
  const digitos_archivo = texto_norm.match(/\d{5,}/g) || [];

  let mejor_puntaje = 0;
  let candidatos_top: number[] = [];

  for (const becario of nomina) {
    let puntaje = 0;

    // 1. Coincidencia exacta por C.I. (solo dígitos principales >= 5)
    const ci_limpio = (becario.ci || "").replace(/[^0-9]/g, "");
    if (ci_limpio.length >= 5 && digitos_archivo.some((d) => d === ci_limpio || d.includes(ci_limpio) || ci_limpio.includes(d))) {
      puntaje = 100;
    }

    // 2. Coincidencia por nombre completo normalizado
    const nombre_norm = normalizarSinTildes(becario.nombre_completo || "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    if (puntaje < 95 && nombre_norm.length >= 5 && texto_norm.includes(nombre_norm)) {
      puntaje = 95;
    }

    // 3. Coincidencia por tokens (nombres y apellidos)
    if (puntaje < 95 && tokens_archivo.length > 0 && nombre_norm) {
      const tokens_becario = nombre_norm
        .split(/\s+/)
        .filter((t) => t.length >= 2 && !PALABRAS_IGNORADAS_EMPAREJAMIENTO.has(t));

      let exactos = 0;
      let parciales = 0;
      const usados = new Set<string>();

      for (const tb of tokens_becario) {
        if (tokens_archivo.includes(tb)) {
          exactos++;
          usados.add(tb);
        } else if (
          tb.length >= 4 &&
          tokens_archivo.some(
            (ta) => ta.length >= 4 && (ta.startsWith(tb) || tb.startsWith(ta))
          )
        ) {
          parciales++;
          usados.add(tb);
        }
      }

      if (exactos > 0 || parciales >= 2) {
        let puntaje_tokens = exactos * 30 + parciales * 12;
        if (exactos >= 2) puntaje_tokens += 15;
        if (usados.size === tokens_becario.length && tokens_becario.length >= 2) {
          puntaje_tokens += 15;
        }
        puntaje = Math.max(puntaje, puntaje_tokens);
      }
    }

    if (puntaje >= 30) {
      if (puntaje > mejor_puntaje) {
        mejor_puntaje = puntaje;
        candidatos_top = [becario.becario_id];
      } else if (puntaje === mejor_puntaje) {
        candidatos_top.push(becario.becario_id);
      }
    }
  }

  if (candidatos_top.length === 1) {
    return candidatos_top[0];
  }

  if (candidatos_top.length > 1 && mejor_puntaje >= 60) {
    const no_asignado = candidatos_top.find((id) => !ids_ya_asignados.has(id));
    if (no_asignado !== undefined) return no_asignado;
  }

  return null;
}

export function EscuelaLideresClassroom({
  becario_id_actual = 1,
  nombre_becario_actual = "",
  es_supervisor_o_admin = true,
  alActualizarNotaModulo4,
}: EscuelaLideresClassroomProps) {
  const { es_mentor, filtrarPorMentor } = usarBecariosDesignadosMentor();
  const visor_archivo = useVisorArchivoEstandar();
  const [becarios_crudos, set_becarios_crudos] =
    useState<BecarioSelectorItem[]>([]);

  useEffect(() => {
    let montado = true;
    clienteApi
      .get<any>("/becarios")
      .then((respuesta) => {
        if (!montado) return;
        const lista = Array.isArray(respuesta)
          ? respuesta
          : respuesta?.becarios || respuesta?.data;
        if (Array.isArray(lista) && lista.length > 0) {
          const mapeados: BecarioSelectorItem[] = lista
            .filter((b: any) => b && b.id !== undefined && b.id !== null)
            .map((b: any) => ({
              id: Number(b.id),
              nombre_completo:
                b.nombre ||
                b.nombre_completo ||
                b.usuario?.nombre ||
                `Becario #${b.id}`,
              ci: b.ci || "",
              carrera: b.carrera || "BUMAND",
              supervisor_id: b.supervisor_id ?? b.supervisor?.id ?? null,
              supervisor_nombre:
                b.supervisor_nombre ||
                b.tutor_nombre ||
                b.supervisor?.nombre ||
                b.supervisor?.usuario?.nombre ||
                null,
              tutor_correo:
                b.tutor_correo ||
                b.supervisor_correo ||
                b.supervisor?.correo ||
                b.supervisor?.usuario?.correo ||
                null,
            }));
          if (mapeados.length > 0) {
            set_becarios_crudos(mapeados);
          }
        }
      })
      .catch(() => {
        if (montado) set_becarios_crudos([]);
      });
    return () => {
      montado = false;
    };
  }, []);

  const becarios_disponibles = useMemo(
    () => filtrarPorMentor(becarios_crudos),
    [filtrarPorMentor, becarios_crudos]
  );

  // Selector de becario (para supervisores y administradores)
  const [becario_seleccionado_id, set_becario_seleccionado_id] = useState<number>(becario_id_actual);
  const [nombre_becario_activo, set_nombre_becario_activo] = useState<string>(nombre_becario_actual);

  useEffect(() => {
    if (
      becarios_disponibles.length > 0 &&
      !becarios_disponibles.some((b) => b.id === becario_seleccionado_id)
    ) {
      const nombre_norm = normalizarTextoComparacion(nombre_becario_activo);
      const coincidencia = nombre_norm
        ? becarios_disponibles.find(
            (b) => normalizarTextoComparacion(b.nombre_completo) === nombre_norm
          )
        : undefined;
      const elegido = coincidencia || becarios_disponibles[0];
      set_becario_seleccionado_id(elegido.id);
      set_nombre_becario_activo(elegido.nombre_completo);
    }
  }, [becarios_disponibles, becario_seleccionado_id, nombre_becario_activo]);

  // Lista de tareas cargada desde base de datos
  const [tareas, set_tareas] = useState<TareaCetiCanonica[]>([]);
  const [filtro_estado, set_filtro_estado] = useState<
    "todas" | "pendientes" | "entregadas" | "revisadas" | "observadas"
  >("todas");
  const [busqueda, set_busqueda] = useState<string>("");

  // Estado del modal de tarea activa (entrega / revisión)
  const [tarea_activa, set_tarea_activa] = useState<TareaCetiCanonica | null>(null);
  const [modal_abierto, set_modal_abierto] = useState<boolean>(false);

  // Estado del modal de creación / edición de tarea global (estilo Classroom para Todos los Becarios)
  const [modal_crear_tarea_abierto, set_modal_crear_tarea_abierto] = useState<boolean>(false);
  const [modo_edicion_tarea, set_modo_edicion_tarea] = useState<boolean>(false);
  const [tarea_form_numero, set_tarea_form_numero] = useState<string>("13");
  const [tarea_form_titulo, set_tarea_form_titulo] = useState<string>("");
  const [tarea_form_modulo, set_tarea_form_modulo] = useState<string>("Módulo I: Fundamentos del Carácter Diaconal");
  const [tarea_form_descripcion, set_tarea_form_descripcion] = useState<string>("");
  const [tarea_form_fecha_limite, set_tarea_form_fecha_limite] = useState<string>("2026-12-20");
  const [tarea_form_hora_limite, set_tarea_form_hora_limite] = useState<string>("23:59");
  const [tarea_form_ponderacion, set_tarea_form_ponderacion] = useState<string>("8.33");
  const [lecturas_pdf, set_lecturas_pdf] = useState<LecturaPdfTarea[]>([]);
  const [subiendo_lectura_pdf, set_subiendo_lectura_pdf] = useState<boolean>(false);
  const [enlaces_lectura, set_enlaces_lectura] = useState<EnlaceLecturaTarea[]>([]);
  const [nuevo_enlace_titulo, set_nuevo_enlace_titulo] = useState<string>("");
  const [nuevo_enlace_url, set_nuevo_enlace_url] = useState<string>("");
  const [enviando_tarea_apk, set_enviando_tarea_apk] = useState<boolean>(false);
  const [publicando_todas_apk, set_publicando_todas_apk] = useState<boolean>(false);

  // Campos para la entrega del estudiante
  const [archivo_entrega_nombre, set_archivo_entrega_nombre] = useState<string>("");
  const [archivo_entrega_url, set_archivo_entrega_url] = useState<string>("");
  const [archivo_entrega_tamano, set_archivo_entrega_tamano] = useState<string>("");
  const [comentario_entrega, set_comentario_entrega] = useState<string>("");
  const [guardando_entrega, set_guardando_entrega] = useState<boolean>(false);

  // Campos para la revisión del supervisor / administrador
  const [nota_calificacion_input, set_nota_calificacion_input] = useState<string>("");
  const [retroalimentacion_input, set_retroalimentacion_input] = useState<string>("");
  const [guardando_revision, set_guardando_revision] = useState<boolean>(false);
  const [subiendo_pdf_individual_admin, set_subiendo_pdf_individual_admin] = useState<boolean>(false);
  const [progreso_modal_subida, set_progreso_modal_subida] = useState<{
    actual: number;
    total: number;
    porcentaje: number;
  } | null>(null);

  // Estado del Modal de Carga Masiva y Control de Entregas (23 becarios)
  const [modal_masivo_abierto, set_modal_masivo_abierto] = useState<boolean>(false);
  const [tarea_masiva_activa, set_tarea_masiva_activa] = useState<TareaCetiCanonica | null>(null);
  const [periodo_id_masivo, set_periodo_id_masivo] = useState<number>(2);
  const [entregas_masivas, set_entregas_masivas] = useState<EntregaBecarioTareaItem[]>([]);
  const [cargando_entregas_masivas, set_cargando_entregas_masivas] = useState<boolean>(false);
  const [busqueda_masiva, set_busqueda_masiva] = useState<string>("");
  const [filtro_estado_masivo, set_filtro_estado_masivo] = useState<
    "todos" | "pendiente" | "entregado" | "revisado" | "observado"
  >("todos");
  const [cola_archivos_masivos, set_cola_archivos_masivos] = useState<ArchivoEnColaMasiva[]>([]);
  const [arrastrando_archivos, set_arrastrando_archivos] = useState<boolean>(false);
  const [subiendo_lote_masivo, set_subiendo_lote_masivo] = useState<boolean>(false);
  const [progreso_lote, set_progreso_lote] = useState<{
    actual: number;
    total: number;
    subidos: number;
    errores: number;
    archivo_actual: string;
  } | null>(null);
  const [resumen_ultimo_lote, set_resumen_ultimo_lote] = useState<{
    subidos: number;
    errores: number;
    calificados: number;
  } | null>(null);
  const [subiendo_becario_fila_id, set_subiendo_becario_fila_id] = useState<number | null>(null);
  const [progreso_fila_subida, set_progreso_fila_subida] = useState<{
    becario_id: number;
    actual: number;
    total: number;
    porcentaje: number;
  } | null>(null);
  const [eliminacion_pdf_pendiente, set_eliminacion_pdf_pendiente] =
    useState<SolicitudEliminacionPdfClassroom | null>(null);
  const [eliminando_pdf_classroom, set_eliminando_pdf_classroom] = useState<boolean>(false);

  // Carga desde el backend (catálogo global + entregas del becario seleccionado)
  const cargarTareas = useCallback(async () => {
    let catalogo_base: TareaCetiCanonica[] = [];

    try {
      const res_catalogo = await clienteApi.get<any>("/evaluaciones/escuela-lideres/catalogo-tareas");
      const lista_catalogo = Array.isArray(res_catalogo)
        ? res_catalogo
        : res_catalogo?.tareas || res_catalogo?.catalogo;
      if (Array.isArray(lista_catalogo)) {
        const combinadas: TareaCetiCanonica[] = lista_catalogo.map((item: any, idx: number) => {
          const num = Number(item.numero ?? item.tarea_numero ?? idx + 1);
          return {
            id: Number(item.id ?? num),
            numero: num,
            titulo: item.titulo || item.titulo_tarea || `Tarea #${num}`,
            modulo_tematico:
              item.modulo_tematico ||
              item.modulo ||
              "Módulo Formativo Escuela de Líderes",
            descripcion:
              item.descripcion ||
              item.instrucciones ||
              "Consigna oficial de formación diaconal CETI.",
            fecha_limite: item.fecha_limite || "2026-12-15",
            ponderacion: Number(item.ponderacion ?? item.ponderacion_maxima ?? 8.33),
            estado: "pendiente",
            publicada_apk: true,
            lecturas_pdf: Array.isArray(item.lecturas_pdf)
              ? item.lecturas_pdf
              : item.lectura_pdf_url
              ? [{ nombre: item.lectura_pdf_nombre || "Lectura PDF", url: item.lectura_pdf_url }]
              : [],
            enlaces_lectura: Array.isArray(item.enlaces_lectura)
              ? item.enlaces_lectura
              : item.enlace_lectura
              ? [{ titulo: "Enlace de Lectura", url: item.enlace_lectura }]
              : [],
          };
        });
        catalogo_base = combinadas;
      }
    } catch {
      catalogo_base = [];
    }

    try {
      const respuesta = await clienteApi.get<any>(
        `/evaluaciones/escuela-lideres/tareas?becario_id=${becario_seleccionado_id}`
      );
      const lista = Array.isArray(respuesta) ? respuesta : respuesta?.tareas;
      if (Array.isArray(lista) && lista.length > 0) {
        const mapa_base = new Map(catalogo_base.map((t) => [t.numero, t]));
        const fusionadas: TareaCetiCanonica[] = lista.map((item: any, idx: number) => {
          const num = Number(item.numero ?? item.tarea_numero ?? idx + 1);
          const base = mapa_base.get(num);
          const ponderacion_max = Number(item.ponderacion ?? item.ponderacion_maxima ?? base?.ponderacion ?? 8.33);
          const archivos_evidencia = normalizarArchivosEvidenciaRespuesta(item);
          const tiene_entrega_real = Boolean(
            item.entrega_id ||
              item.archivo_evidencia_url ||
              item.archivo_url ||
              archivos_evidencia.length > 0
          );

          let calificacion_100: number | undefined = item.calificacion_100;
          if (calificacion_100 === undefined && item.puntaje_obtenido !== undefined && item.puntaje_obtenido !== null) {
            const p = Number(item.puntaje_obtenido);
            if (p > 0) {
              calificacion_100 =
                p <= ponderacion_max + 0.5
                  ? Math.round((p / (ponderacion_max || 8.33)) * 100)
                  : Math.round(p);
            }
          }
          const estado_item: TareaCetiCanonica["estado"] =
            item.estado || "pendiente";
          const es_pendiente_real =
            estado_item === "pendiente" && !tiene_entrega_real;

          if (calificacion_100 === undefined && !es_pendiente_real && !tiene_entrega_real) {
            calificacion_100 = base?.calificacion_100;
          }

          return {
            id: Number(item.id ?? base?.id ?? num),
            entrega_id: item.entrega_id ?? null,
            numero: num,
            titulo: item.titulo || item.titulo_tarea || base?.titulo || `Tarea #${num}`,
            modulo_tematico:
              item.modulo_tematico ||
              item.modulo ||
              base?.modulo_tematico ||
              "Módulo Formativo Escuela de Líderes",
            descripcion:
              item.descripcion ||
              base?.descripcion ||
              "Consigna oficial de formación teológica y liderazgo diaconal.",
            fecha_limite: item.fecha_limite || base?.fecha_limite || "2026-12-15",
            ponderacion: ponderacion_max,
            estado: estado_item,
            publicada_apk: true,
            lecturas_pdf: Array.isArray(item.lecturas_pdf)
              ? item.lecturas_pdf
              : item.lectura_pdf_url
              ? [{ nombre: item.lectura_pdf_nombre || "Lectura PDF", url: item.lectura_pdf_url }]
              : base?.lecturas_pdf || [],
            enlaces_lectura: Array.isArray(item.enlaces_lectura)
              ? item.enlaces_lectura
              : item.enlace_lectura
              ? [{ titulo: "Enlace de Lectura", url: item.enlace_lectura }]
              : base?.enlaces_lectura || [],
            archivo_nombre:
              archivos_evidencia[0]?.nombre ||
              item.archivo_nombre ||
              item.nombre_archivo ||
              (es_pendiente_real ? undefined : base?.archivo_nombre),
            archivo_url:
              archivos_evidencia[0]?.url ||
              item.archivo_url ||
              item.archivo_evidencia_url ||
              (es_pendiente_real ? undefined : base?.archivo_url),
            archivo_tamano:
              archivos_evidencia[0]?.tamano ||
              item.archivo_tamano ||
              item.tamano_archivo ||
              (es_pendiente_real ? undefined : base?.archivo_tamano),
            archivos_evidencia,
            fecha_entrega: item.fecha_entrega
              ? String(item.fecha_entrega)
              : es_pendiente_real
              ? undefined
              : base?.fecha_entrega,
            comentario_estudiante:
              item.comentario_estudiante ||
              item.comentario_becario ||
              (es_pendiente_real ? undefined : base?.comentario_estudiante),
            calificacion_100,
            retroalimentacion_docente:
              item.retroalimentacion_docente ||
              item.comentario_revisor ||
              (es_pendiente_real ? undefined : base?.retroalimentacion_docente),
            docente_revisor:
              item.docente_revisor ||
              (es_pendiente_real ? undefined : base?.docente_revisor || "Pr. Samuel Quispe (CETI)"),
            fecha_revision: item.fecha_revision
              ? String(item.fecha_revision)
              : es_pendiente_real
              ? undefined
              : base?.fecha_revision,
          };
        });

        // Incluir también cualquier tarea adicional creada en el catálogo que no esté aún en `lista`
        const numeros_en_fusionadas = new Set(fusionadas.map((t) => t.numero));
        for (const t_cat of catalogo_base) {
          if (!numeros_en_fusionadas.has(t_cat.numero)) {
            fusionadas.push(t_cat);
          }
        }
        fusionadas.sort((a, b) => a.numero - b.numero);
        set_tareas(fusionadas);
        return;
      }
    } catch {
      // Fallback reactivo
    }

    set_tareas(catalogo_base);
  }, [becario_seleccionado_id]);

  useEffect(() => {
    cargarTareas();
  }, [cargarTareas]);

  useTiempoReal({
    eventos: {
      evaluacion_actualizada: () => {
        cargarTareas();
      },
    },
  });

  // Cálculos estadísticos y de notas canónicas
  const tareas_entregadas = tareas.filter((t) => t.estado === "entregado" || t.estado === "revisado");
  const tareas_revisadas = tareas.filter((t) => t.estado === "revisado" && t.calificacion_100 !== undefined);

  // Promedio sobre 100 de las tareas revisadas
  const promedio_100 =
    tareas_revisadas.length > 0
      ? Number(
          (
            tareas_revisadas.reduce((acc, t) => acc + (t.calificacion_100 || 0), 0) /
            tareas_revisadas.length
          ).toFixed(1)
        )
      : 0;

  // Nota canónica de Módulo 4 (/20 Puntos oficiales)
  const nota_modulo_4_sobre_20 = Number(((promedio_100 / 100) * 20).toFixed(1));

  const abrirModalCrearTarea = () => {
    const max_num = tareas.reduce((max, t) => Math.max(max, t.numero), 0);
    set_modo_edicion_tarea(false);
    set_tarea_form_numero(String(max_num + 1));
    set_tarea_form_titulo("");
    set_tarea_form_modulo("Módulo VI: Proyección Eclesial y Diaconal");
    set_tarea_form_descripcion("");
    set_tarea_form_fecha_limite("2026-12-20");
    set_tarea_form_hora_limite("23:59");
    set_tarea_form_ponderacion("8.33");
    set_lecturas_pdf([]);
    set_enlaces_lectura([]);
    set_nuevo_enlace_titulo("");
    set_nuevo_enlace_url("");
    set_modal_crear_tarea_abierto(true);
  };

  const abrirModalEditarTarea = (tarea: TareaCetiCanonica, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    set_modo_edicion_tarea(true);
    set_tarea_form_numero(String(tarea.numero));
    set_tarea_form_titulo(tarea.titulo);
    set_tarea_form_modulo(tarea.modulo_tematico);
    set_tarea_form_descripcion(tarea.descripcion);
    const fecha_dividida = dividirFechaYHoraLimite(tarea.fecha_limite);
    set_tarea_form_fecha_limite(fecha_dividida.fecha);
    set_tarea_form_hora_limite(fecha_dividida.hora);
    set_tarea_form_ponderacion(String(tarea.ponderacion));
    set_lecturas_pdf(tarea.lecturas_pdf ? [...tarea.lecturas_pdf] : []);
    set_enlaces_lectura(tarea.enlaces_lectura ? [...tarea.enlaces_lectura] : []);
    set_nuevo_enlace_titulo("");
    set_nuevo_enlace_url("");
    set_modal_crear_tarea_abierto(true);
  };

  const extraerMensajeError = (error: unknown, respaldo: string): string => {
    if (error instanceof ErrorApi && error.message) {
      return error.message;
    }
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return respaldo;
  };

  const construirDatosCatalogoTarea = (datos: {
    numero: number;
    titulo: string;
    modulo: string;
    descripcion: string;
    fecha_limite: string;
    ponderacion: number;
    lecturas_pdf: LecturaPdfTarea[];
    enlaces_lectura: EnlaceLecturaTarea[];
  }) => {
    const primera_lectura = datos.lecturas_pdf[0];
    const primer_enlace = datos.enlaces_lectura[0];
    return {
      numero: datos.numero,
      codigo: `TAREA-${String(datos.numero).padStart(2, "0")}`,
      titulo: datos.titulo,
      modulo: datos.modulo,
      descripcion: datos.descripcion,
      fecha_limite: datos.fecha_limite,
      ponderacion: datos.ponderacion,
      publicada_apk: true,
      enviar_apk: true,
      lecturas_pdf: datos.lecturas_pdf,
      enlaces_lectura: datos.enlaces_lectura,
      ...(primera_lectura
        ? {
            lectura_pdf_url: primera_lectura.url,
            lectura_pdf_nombre: primera_lectura.nombre,
          }
        : {}),
      ...(primer_enlace ? { enlace_lectura: primer_enlace.url } : {}),
    };
  };

  const subirListaLecturasArchivos = async (lista_archivos: File[]) => {
    if (lista_archivos.length === 0) return;

    const validos = lista_archivos.filter((a) => a.size <= 25 * 1024 * 1024);
    const omitidos = lista_archivos.length - validos.length;
    if (omitidos > 0) {
      toast.warning(`${omitidos} archivo(s) exceden 25 MB y fueron omitidos.`);
    }
    if (validos.length === 0) return;

    set_subiendo_lectura_pdf(true);
    const nuevas_lecturas: LecturaPdfTarea[] = [];

    try {
      for (const archivo of validos) {
        const tamano_str = formatearTamanoArchivoLegible(archivo.size);
        try {
          const respuesta = await subirLecturaCatalogoConFragmentacion({ archivo });

          if (!respuesta?.url) {
            throw new Error("El servidor no devolvió la URL del archivo.");
          }

          nuevas_lecturas.push({
            nombre: respuesta.nombre || archivo.name,
            url: respuesta.url,
            tamano: respuesta.tamano_legible || tamano_str,
            fecha_subida: respuesta.fecha_subida || new Date().toISOString(),
          });
        } catch (error) {
          toast.error(`Error al subir "${archivo.name}"`, {
            description: extraerMensajeError(error, "No se pudo subir el archivo de lectura al servidor."),
          });
        }
      }

      if (nuevas_lecturas.length > 0) {
        set_lecturas_pdf((prev) => {
          const urls_existentes = new Set(prev.map((p) => p.url));
          const sin_duplicados = nuevas_lecturas.filter((n) => !urls_existentes.has(n.url));
          return [...prev, ...sin_duplicados];
        });
        toast.success(`${nuevas_lecturas.length} archivo(s) adjuntado(s) correctamente`);
      }
    } finally {
      set_subiendo_lectura_pdf(false);
    }
  };

  const manejarSubirLecturasPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivos = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    await subirListaLecturasArchivos(archivos);
  };

  const quitarArchivoLecturaModal = async (idx: number, archivo: LecturaPdfTarea) => {
    set_lecturas_pdf((prev) => prev.filter((_, i) => i !== idx));
    if (archivo.url && /^https?:\/\//i.test(archivo.url)) {
      try {
        await clienteApi.delete(
          `/evaluaciones/escuela-lideres/catalogo-tareas/archivo?url=${encodeURIComponent(archivo.url)}`
        );
      } catch {
        // Si ya no existe en R2 o es URL externa, se quita igual de la lista
      }
    }
    toast.info(`Archivo "${archivo.nombre}" quitado de la tarea.`);
  };

  const parsearEnlacesDesdeEntrada = (
    titulo_crudo: string,
    url_cruda: string,
    cantidad_actual: number
  ): EnlaceLecturaTarea[] => {
    const piezas = url_cruda
      .split(/[\n,;]+|\s+(?=https?:\/\/|www\.)/i)
      .map((s) => s.trim())
      .filter(Boolean);

    if (piezas.length === 0) return [];

    const titulo_base = titulo_crudo.trim();
    return piezas.map((raw, idx) => {
      const url_limpia = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      let titulo_auto = `Enlace #${cantidad_actual + idx + 1}`;
      try {
        const parsed = new URL(url_limpia);
        const host = parsed.hostname.replace(/^www\./i, "");
        titulo_auto = host ? `Material — ${host}` : titulo_auto;
      } catch {
        // mantener título por defecto
      }
      const titulo_final =
        titulo_base
          ? piezas.length > 1
            ? `${titulo_base} (${idx + 1})`
            : titulo_base
          : titulo_auto;
      return { titulo: titulo_final, url: url_limpia };
    });
  };

  const agregarEnlaceLectura = () => {
    const url_raw = nuevo_enlace_url.trim();
    if (!url_raw) {
      toast.error("Ingrese al menos una URL o enlace (puede pegar varios separados por línea o coma).");
      return;
    }
    const nuevos = parsearEnlacesDesdeEntrada(
      nuevo_enlace_titulo,
      url_raw,
      enlaces_lectura.length
    );
    if (nuevos.length === 0) {
      toast.error("Ingrese una URL válida.");
      return;
    }
    set_enlaces_lectura((prev) => {
      const urls_existentes = new Set(prev.map((e) => e.url.toLowerCase()));
      const filtrados = nuevos.filter((n) => !urls_existentes.has(n.url.toLowerCase()));
      return [...prev, ...filtrados];
    });
    set_nuevo_enlace_titulo("");
    set_nuevo_enlace_url("");
    toast.success(
      nuevos.length === 1
        ? "Enlace de lectura añadido"
        : `${nuevos.length} enlaces de lectura añadidos`
    );
  };

  const guardarYEnviarTareaAApk = async () => {
    const numero_num = parseInt(tarea_form_numero, 10) || tareas.length + 1;
    if (!tarea_form_titulo.trim()) {
      toast.error("Ingrese el título de la tarea para Escuela de Líderes.");
      return;
    }
    if (!tarea_form_descripcion.trim()) {
      toast.error("Ingrese las instrucciones o consigna de la tarea.");
      return;
    }

    // Si quedó algún enlace escrito sin pulsar "+ Añadir", incorporarlo automáticamente
    let enlaces_finales = [...enlaces_lectura];
    if (nuevo_enlace_url.trim()) {
      const pendientes = parsearEnlacesDesdeEntrada(
        nuevo_enlace_titulo,
        nuevo_enlace_url.trim(),
        enlaces_finales.length
      );
      const urls_existentes = new Set(enlaces_finales.map((e) => e.url.toLowerCase()));
      for (const p of pendientes) {
        if (!urls_existentes.has(p.url.toLowerCase())) {
          urls_existentes.add(p.url.toLowerCase());
          enlaces_finales.push(p);
        }
      }
      set_enlaces_lectura(enlaces_finales);
      set_nuevo_enlace_titulo("");
      set_nuevo_enlace_url("");
    }

    const ponderacion_num = parseFloat(tarea_form_ponderacion) || 8.33;
    set_enviando_tarea_apk(true);

    const datos_tarea = construirDatosCatalogoTarea({
      numero: numero_num,
      titulo: tarea_form_titulo.trim(),
      modulo: tarea_form_modulo.trim(),
      descripcion: tarea_form_descripcion.trim(),
      fecha_limite: combinarFechaYHoraLimite(
        tarea_form_fecha_limite,
        tarea_form_hora_limite
      ),
      ponderacion: ponderacion_num,
      lecturas_pdf,
      enlaces_lectura: enlaces_finales,
    });

    try {
      if (modo_edicion_tarea) {
        try {
          await clienteApi.put(
            `/evaluaciones/escuela-lideres/catalogo-tareas/${numero_num}`,
            datos_tarea
          );
        } catch (error_put) {
          if (error_put instanceof ErrorApi && error_put.codigo_estado === 404) {
            await clienteApi.post("/evaluaciones/escuela-lideres/catalogo-tareas", datos_tarea);
          } else {
            throw error_put;
          }
        }
      } else {
        await clienteApi.post("/evaluaciones/escuela-lideres/catalogo-tareas", datos_tarea);
      }

      await cargarTareas();
      set_modal_crear_tarea_abierto(false);

      toast.success(`¡Tarea #${numero_num} publicada para todos los becarios y enviada a la APK!`, {
        description: `"${datos_tarea.titulo}" ya está disponible en PostgreSQL y en la aplicación móvil BUMAND.`,
      });
    } catch (error) {
      toast.error(`No se pudo guardar la Tarea #${numero_num} ni enviarla a la APK`, {
        description: extraerMensajeError(error, "Error al sincronizar el catálogo con el servidor."),
      });
    } finally {
      set_enviando_tarea_apk(false);
    }
  };

  const enviarTareaIndividualAApk = async (tarea: TareaCetiCanonica, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const datos_tarea = construirDatosCatalogoTarea({
      numero: tarea.numero,
      titulo: tarea.titulo,
      modulo: tarea.modulo_tematico,
      descripcion: tarea.descripcion,
      fecha_limite: tarea.fecha_limite,
      ponderacion: tarea.ponderacion,
      lecturas_pdf: tarea.lecturas_pdf || [],
      enlaces_lectura: tarea.enlaces_lectura || [],
    });

    try {
      try {
        await clienteApi.post("/evaluaciones/escuela-lideres/catalogo-tareas", datos_tarea);
      } catch (error_post) {
        if (error_post instanceof ErrorApi && error_post.codigo_estado === 409) {
          await clienteApi.put(
            `/evaluaciones/escuela-lideres/catalogo-tareas/${tarea.numero}`,
            datos_tarea
          );
        } else {
          throw error_post;
        }
      }

      await cargarTareas();

      toast.success(`¡Tarea #${tarea.numero} enviada a la APK para todos los becarios!`, {
        description: `"${tarea.titulo}" fue sincronizada en PostgreSQL y publicada en el Classroom móvil.`,
      });
    } catch (error) {
      toast.error(`Error al enviar la Tarea #${tarea.numero} a la APK`, {
        description: extraerMensajeError(error, "No se pudo sincronizar la tarea con el servidor."),
      });
    }
  };

  const publicarTodasLasTareasEnApk = async () => {
    set_publicando_todas_apk(true);
    let exitosas = 0;
    let fallidas = 0;
    let ultimo_error_mensaje = "";

    try {
      for (const tarea of tareas) {
        const datos_tarea = construirDatosCatalogoTarea({
          numero: tarea.numero,
          titulo: tarea.titulo,
          modulo: tarea.modulo_tematico,
          descripcion: tarea.descripcion,
          fecha_limite: tarea.fecha_limite,
          ponderacion: tarea.ponderacion,
          lecturas_pdf: tarea.lecturas_pdf || [],
          enlaces_lectura: tarea.enlaces_lectura || [],
        });

        try {
          await clienteApi.post("/evaluaciones/escuela-lideres/catalogo-tareas", datos_tarea);
          exitosas++;
        } catch (error) {
          fallidas++;
          ultimo_error_mensaje = extraerMensajeError(
            error,
            `Fallo al publicar la Tarea #${tarea.numero}.`
          );
        }
      }

      if (exitosas > 0) {
        await cargarTareas();
      }

      if (fallidas === 0) {
        toast.success(`¡Catálogo de ${exitosas} tareas publicado y enviado a la APK!`, {
          description: "Todos los becarios ya visualizan las tareas actualizadas en su aplicación móvil.",
        });
      } else if (exitosas > 0) {
        toast.error(`Se publicaron ${exitosas} tareas, pero fallaron ${fallidas}`, {
          description: ultimo_error_mensaje,
        });
      } else {
        toast.error("No se pudo publicar el catálogo de tareas en la APK", {
          description: ultimo_error_mensaje || "Verifique la conexión con el servidor.",
        });
      }
    } finally {
      set_publicando_todas_apk(false);
    }
  };

  const abrirModalTarea = (tarea: TareaCetiCanonica) => {
    set_tarea_activa(tarea);
    set_archivo_entrega_nombre(tarea.archivo_nombre || "");
    set_archivo_entrega_url(tarea.archivo_url || "");
    set_archivo_entrega_tamano(tarea.archivo_tamano || "");
    set_comentario_entrega(tarea.comentario_estudiante || "");
    set_nota_calificacion_input(
      tarea.calificacion_100 !== undefined ? String(tarea.calificacion_100) : ""
    );
    set_retroalimentacion_input(tarea.retroalimentacion_docente || "");
    set_modal_abierto(true);
  };

  const manejarSubidaArchivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      toast.error("El archivo no debe exceder 25 MB.");
      return;
    }

    const tamano_str =
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.round(file.size / 1024)} KB`;

    const lector = new FileReader();
    lector.onload = () => {
      set_archivo_entrega_nombre(file.name);
      set_archivo_entrega_url(lector.result as string);
      set_archivo_entrega_tamano(tamano_str);
      toast.success("Documento adjuntado correctamente.");
    };
    lector.readAsDataURL(file);
  };

  const entregarTareaEstudiante = async () => {
    if (!tarea_activa) return;

    if (!archivo_entrega_nombre) {
      toast.error("Debe adjuntar el archivo o evidencia de la tarea.");
      return;
    }

    set_guardando_entrega(true);
    try {
      // Campos exactos que espera EntregarTareaLideresDto en el backend
      const payload = {
        periodo_id: 2,
        tarea_numero: tarea_activa.numero,
        becario_id: becario_seleccionado_id,
        archivo_evidencia_url: archivo_entrega_url,
        nombre_archivo: archivo_entrega_nombre,
        tamano_archivo: archivo_entrega_tamano || undefined,
        comentario_becario: comentario_entrega || undefined,
      };

      const entrega_creada: any = await clienteApi.post(
        "/evaluaciones/escuela-lideres/tareas/entregar",
        payload
      );

      set_tareas((prev) =>
        prev.map((t) =>
          t.numero === tarea_activa.numero
            ? {
                ...t,
                entrega_id: entrega_creada?.id ?? t.entrega_id,
                estado: "entregado",
                archivo_nombre: archivo_entrega_nombre,
                archivo_url: archivo_entrega_url,
                archivo_tamano: archivo_entrega_tamano,
                comentario_estudiante: comentario_entrega,
                fecha_entrega: new Date().toISOString().substring(0, 10),
              }
            : t
        )
      );

      toast.success("¡Tarea entregada exitosamente en Escuela de Líderes!", {
        description: `Tarea #${tarea_activa.numero}: ${tarea_activa.titulo} registrada para revisión docente.`,
      });

      set_modal_abierto(false);
    } catch {
      toast.error("No se pudo registrar la entrega de la tarea en el servidor.");
    } finally {
      set_guardando_entrega(false);
    }
  };

  const calificarYRevisarSupervisor = async () => {
    if (!tarea_activa) return;

    const nota_num = parseFloat(nota_calificacion_input);
    if (isNaN(nota_num) || nota_num < 0 || nota_num > 100) {
      toast.error("Ingrese una calificación válida entre 0 y 100 puntos.");
      return;
    }

    set_guardando_revision(true);
    try {
      const entrega_id_real = tarea_activa.entrega_id || tarea_activa.id;
      const becario_activo_obj = becarios_disponibles.find(
        (b) => b.id === becario_seleccionado_id
      );
      // Campos exactos que espera RevisarEntregaLideresDto en el backend
      const payload = {
        becario_id: becario_seleccionado_id,
        becario_nombre:
          becario_activo_obj?.nombre_completo || nombre_becario_activo,
        ...(becario_activo_obj?.ci ? { becario_ci: becario_activo_obj.ci } : {}),
        tarea_numero: tarea_activa.numero,
        estado: "revisado" as const,
        puntaje_obtenido: nota_num,
        comentario_revisor: retroalimentacion_input,
      };

      let respuesta: any = null;
      try {
        respuesta = await clienteApi.patch(
          `/evaluaciones/escuela-lideres/entregas/${entrega_id_real}/revisar`,
          payload
        );
      } catch (error: any) {
        const codigo = error?.codigo_estado;
        const detalle =
          error?.message || "No se pudo guardar la calificación en el servidor.";
        toast.error(
          codigo && codigo >= 400
            ? `Error (${codigo}) al calificar la tarea`
            : "Error de red al calificar la tarea",
          { description: detalle }
        );
        return;
      }

      const nuevas_tareas = tareas.map((t) =>
        t.numero === tarea_activa.numero
          ? {
              ...t,
              entrega_id: respuesta?.entrega?.id ?? t.entrega_id,
              estado: "revisado" as const,
              calificacion_100: nota_num,
              retroalimentacion_docente: retroalimentacion_input,
              docente_revisor: "Mentor Diaconía",
              fecha_revision: new Date().toISOString().substring(0, 10),
            }
          : t
      );
      set_tareas(nuevas_tareas);

      // Recalcular nueva nota consolidada del Módulo 4
      const revisadas_actualizadas = nuevas_tareas.filter(
        (t) => t.estado === "revisado" && t.calificacion_100 !== undefined
      );
      const nuevo_promedio =
        revisadas_actualizadas.length > 0
          ? Number(
              (
                revisadas_actualizadas.reduce((acc, t) => acc + (t.calificacion_100 || 0), 0) /
                revisadas_actualizadas.length
              ).toFixed(1)
            )
          : 0;
      const nueva_nota_20 = Number(((nuevo_promedio / 100) * 20).toFixed(1));

      toast.success("¡Tarea revisada y calificada exitosamente!", {
        description: `Nota asignada: ${nota_num} / 100 pts. Nuevo puntaje Módulo 4: ${nueva_nota_20} / 20 pts.`,
      });

      if (alActualizarNotaModulo4) {
        alActualizarNotaModulo4(nueva_nota_20);
      }

      set_modal_abierto(false);
    } finally {
      set_guardando_revision(false);
    }
  };

  const rechazarYObservarEntrega = async () => {
    if (!tarea_activa) return;
    if (!retroalimentacion_input.trim()) {
      toast.error("Ingrese el motivo o observación del rechazo para notificar al becario.");
      return;
    }

    set_guardando_revision(true);
    try {
      const entrega_id_real = tarea_activa.entrega_id || tarea_activa.id;
      const becario_activo_obj = becarios_disponibles.find(
        (b) => b.id === becario_seleccionado_id
      );
      const payload = {
        becario_id: becario_seleccionado_id,
        becario_nombre:
          becario_activo_obj?.nombre_completo || nombre_becario_activo,
        ...(becario_activo_obj?.ci ? { becario_ci: becario_activo_obj.ci } : {}),
        tarea_numero: tarea_activa.numero,
        estado: "observado" as const,
        puntaje_obtenido: 0,
        comentario_revisor: retroalimentacion_input.trim(),
      };

      let respuesta: any = null;
      try {
        respuesta = await clienteApi.patch(
          `/evaluaciones/escuela-lideres/entregas/${entrega_id_real}/revisar`,
          payload
        );
      } catch (error: any) {
        const codigo = error?.codigo_estado;
        const detalle =
          error?.message || "No se pudo registrar el rechazo en el servidor.";
        toast.error(
          codigo && codigo >= 400
            ? `Error (${codigo}) al rechazar/observar la tarea`
            : "Error de red al rechazar/observar la tarea",
          { description: detalle }
        );
        return;
      }

      const nuevas_tareas = tareas.map((t) =>
        t.numero === tarea_activa.numero
          ? {
              ...t,
              entrega_id: respuesta?.entrega?.id ?? t.entrega_id,
              estado: "observado" as const,
              calificacion_100: 0,
              retroalimentacion_docente: retroalimentacion_input.trim(),
              docente_revisor: "Mentor Diaconía",
              fecha_revision: new Date().toISOString().substring(0, 10),
            }
          : t
      );
      set_tareas(nuevas_tareas);

      toast.warning("Entrega rechazada/observada. Se envió notificación a la APK del becario.");
      set_modal_abierto(false);
    } finally {
      set_guardando_revision(false);
    }
  };

  // ==============================================================
  // CARGA MASIVA Y CONTROL DE ENTREGAS DE TODOS LOS BECARIOS (WEB)
  // ==============================================================
  const cargarEntregasTareaMasiva = useCallback(
    async (numero_tarea: number) => {
      set_cargando_entregas_masivas(true);
      try {
        const respuesta = await clienteApi.get<any>(
          `/evaluaciones/escuela-lideres/tarea/${numero_tarea}/entregas`
        );
        if (respuesta?.periodo_id) {
          set_periodo_id_masivo(Number(respuesta.periodo_id));
        }
        const lista = Array.isArray(respuesta?.entregas) ? respuesta.entregas : [];
        const normalizadas: EntregaBecarioTareaItem[] = lista.map((item: any) => {
          const archivos_evidencia = normalizarArchivosEvidenciaRespuesta(item);
          return {
            becario_id: Number(item.becario_id),
            nombre_completo: item.nombre_completo || `Becario #${item.becario_id}`,
            ci: item.ci || "",
            carrera: item.carrera || "BUMAND",
            entrega_id: item.entrega_id ?? null,
            estado: (item.estado || "pendiente") as EntregaBecarioTareaItem["estado"],
            archivo_url:
              archivos_evidencia[0]?.url ||
              item.archivo_url ||
              item.archivo_evidencia_url ||
              null,
            archivo_nombre:
              archivos_evidencia[0]?.nombre ||
              item.archivo_nombre ||
              item.nombre_archivo ||
              null,
            archivo_tamano:
              archivos_evidencia[0]?.tamano ||
              item.archivo_tamano ||
              item.tamano_archivo ||
              null,
            archivos_evidencia,
            comentario_becario: item.comentario_becario || null,
            calificacion_100:
              item.calificacion_100 !== null && item.calificacion_100 !== undefined
                ? Number(item.calificacion_100)
                : null,
            comentario_revisor: item.comentario_revisor || null,
            fecha_entrega: item.fecha_entrega
              ? String(item.fecha_entrega)
              : null,
            fecha_revision: item.fecha_revision
              ? String(item.fecha_revision)
              : null,
          };
        });
        set_entregas_masivas(normalizadas);
      } catch (error) {
        toast.error("No se pudo cargar el control de entregas de la tarea", {
          description: extraerMensajeError(
            error,
            "Verifique la conexión con el servidor e intente nuevamente."
          ),
        });
        set_entregas_masivas(
          becarios_disponibles.map((b) => ({
            becario_id: b.id,
            nombre_completo: b.nombre_completo,
            ci: b.ci,
            carrera: b.carrera,
            entrega_id: null,
            estado: "pendiente",
            archivo_url: null,
            archivo_nombre: null,
            archivo_tamano: null,
            archivos_evidencia: [],
            comentario_becario: null,
            calificacion_100: null,
            comentario_revisor: null,
            fecha_entrega: null,
            fecha_revision: null,
          }))
        );
      } finally {
        set_cargando_entregas_masivas(false);
      }
    },
    [becarios_disponibles]
  );

  const abrirModalCargaMasiva = (tarea: TareaCetiCanonica, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    set_tarea_masiva_activa(tarea);
    set_busqueda_masiva("");
    set_filtro_estado_masivo("todos");
    set_cola_archivos_masivos([]);
    set_progreso_lote(null);
    set_resumen_ultimo_lote(null);
    set_arrastrando_archivos(false);
    set_modal_masivo_abierto(true);
    cargarEntregasTareaMasiva(tarea.numero);
  };

  const agregarArchivosAColaMasiva = (archivos_entrada: FileList | File[]) => {
    const lista_archivos = Array.from(archivos_entrada);
    if (lista_archivos.length === 0) return;

    const nomina_base =
      entregas_masivas.length > 0
        ? entregas_masivas.map((e) => ({
            becario_id: e.becario_id,
            nombre_completo: e.nombre_completo,
            ci: e.ci,
          }))
        : becarios_disponibles.map((b) => ({
            becario_id: b.id,
            nombre_completo: b.nombre_completo,
            ci: b.ci,
          }));

    const ids_ya_asignados = new Set<number>(
      cola_archivos_masivos
        .map((c) => c.becario_id)
        .filter((id): id is number => id !== null)
    );

    const nuevos_items: ArchivoEnColaMasiva[] = [];
    let omitidos_tamano = 0;
    let detectados_auto = 0;

    for (const archivo of lista_archivos) {
      if (archivo.size > 25 * 1024 * 1024) {
        omitidos_tamano++;
        continue;
      }
      const becario_match = emparejarArchivoConBecario(
        archivo.name,
        nomina_base,
        ids_ya_asignados
      );
      if (becario_match !== null) {
        ids_ya_asignados.add(becario_match);
        detectados_auto++;
      }
      nuevos_items.push({
        id_local: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        archivo,
        tamano_legible: formatearTamanoArchivoLegible(archivo.size),
        becario_id: becario_match,
        auto_detectado: becario_match !== null,
        nota_100: "",
        estado_subida: "pendiente",
      });
    }

    if (omitidos_tamano > 0) {
      toast.warning(
        `${omitidos_tamano} archivo(s) exceden el límite de 25 MB y fueron omitidos.`
      );
    }

    if (nuevos_items.length > 0) {
      set_cola_archivos_masivos((prev) => [...prev, ...nuevos_items]);
      set_resumen_ultimo_lote(null);
      toast.success(
        `${nuevos_items.length} archivo(s) añadidos a la cola (${detectados_auto} auto-emparejados).`
      );
    }
  };

  const manejarSoltarArchivosMasivos = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    set_arrastrando_archivos(false);
    if (subiendo_lote_masivo) return;
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      agregarArchivosAColaMasiva(e.dataTransfer.files);
    }
  };

  const ejecutarCargaMasivaEnLote = async () => {
    if (!tarea_masiva_activa) return;

    const items_listos = cola_archivos_masivos.filter(
      (item) => item.becario_id !== null && item.estado_subida !== "completado"
    );

    if (items_listos.length === 0) {
      toast.error(
        "Asigne al menos un becario a los archivos en cola antes de iniciar la subida."
      );
      return;
    }

    set_subiendo_lote_masivo(true);
    set_resumen_ultimo_lote(null);
    let subidos = 0;
    let errores = 0;
    let calificados = 0;

    try {
      for (let idx = 0; idx < items_listos.length; idx++) {
        const item = items_listos[idx];
        const becario_id_objetivo = item.becario_id!;
        set_progreso_lote({
          actual: idx + 1,
          total: items_listos.length,
          subidos,
          errores,
          archivo_actual: item.archivo.name,
        });

        set_cola_archivos_masivos((prev) =>
          prev.map((c) =>
            c.id_local === item.id_local
              ? { ...c, estado_subida: "subiendo", mensaje_error: undefined }
              : c
          )
        );

        try {
          const res_subida = await subirEvidenciaTareaConFragmentacion({
            tarea_numero: tarea_masiva_activa.numero,
            archivo: item.archivo,
            becario_id: becario_id_objetivo,
            periodo_id: periodo_id_masivo,
            comentario_becario:
              "Evidencia cargada por coordinación desde Classroom Web.",
          });

          // Si se ingresó una calificación opcional (0-100), calificar inmediatamente
          const nota_texto = item.nota_100.trim();
          if (nota_texto !== "") {
            const nota_num = Number(nota_texto);
            if (!Number.isNaN(nota_num) && nota_num >= 0 && nota_num <= 100) {
              const becario_info = entregas_masivas.find(
                (e) => e.becario_id === becario_id_objetivo
              );
              const entrega_id_creada = res_subida?.entrega?.id;
              const payload_revision = {
                becario_id: becario_id_objetivo,
                becario_nombre: becario_info?.nombre_completo,
                ...(becario_info?.ci ? { becario_ci: becario_info.ci } : {}),
                periodo_id: periodo_id_masivo,
                tarea_numero: tarea_masiva_activa.numero,
                estado: "revisado" as const,
                puntaje_obtenido: nota_num,
                comentario_revisor: "Calificado durante carga masiva desde Classroom Web.",
              };

              if (entrega_id_creada) {
                await clienteApi.patch(
                  `/evaluaciones/escuela-lideres/entregas/${entrega_id_creada}/revisar`,
                  payload_revision
                );
              } else {
                await clienteApi.post(
                  `/evaluaciones/escuela-lideres/tarea/${tarea_masiva_activa.numero}/revisar`,
                  payload_revision
                );
              }
              calificados++;
            }
          }

          subidos++;
          set_cola_archivos_masivos((prev) =>
            prev.map((c) =>
              c.id_local === item.id_local
                ? { ...c, estado_subida: "completado", mensaje_error: undefined }
                : c
            )
          );
        } catch (error) {
          errores++;
          const msg_error = extraerMensajeError(
            error,
            "No se pudo subir la evidencia al servidor."
          );
          set_cola_archivos_masivos((prev) =>
            prev.map((c) =>
              c.id_local === item.id_local
                ? { ...c, estado_subida: "error", mensaje_error: msg_error }
                : c
            )
          );
        }

        set_progreso_lote({
          actual: idx + 1,
          total: items_listos.length,
          subidos,
          errores,
          archivo_actual: item.archivo.name,
        });
      }

      set_resumen_ultimo_lote({ subidos, errores, calificados });
      await Promise.all([
        cargarEntregasTareaMasiva(tarea_masiva_activa.numero),
        cargarTareas(),
      ]);

      if (errores === 0) {
        toast.success(`Carga masiva completada: ${subidos} subidos, 0 errores`, {
          description:
            calificados > 0
              ? `Además se asentaron ${calificados} calificación(es) automáticamente.`
              : "Todas las evidencias PDF fueron guardadas en almacenamiento institucional.",
        });
      } else {
        toast.warning(
          `Carga masiva finalizada: ${subidos} subidos, ${errores} errores`,
          {
            description:
              "Revise las filas marcadas en rojo dentro de la cola para reintentar.",
          }
        );
      }
    } finally {
      set_subiendo_lote_masivo(false);
    }
  };

  const subirPdfIndividualEnFilaMasiva = async (
    fila: EntregaBecarioTareaItem,
    archivos_entrada: FileList | File[]
  ) => {
    if (!tarea_masiva_activa) return;
    const lista = Array.from(archivos_entrada);
    if (lista.length === 0) return;

    const validos = lista.filter((a) => a.size <= 25 * 1024 * 1024);
    const omitidos = lista.length - validos.length;
    if (omitidos > 0) {
      toast.warning(`${omitidos} archivo(s) superan 25 MB y fueron omitidos.`);
    }
    if (validos.length === 0) return;

    set_subiendo_becario_fila_id(fila.becario_id);
    let subidos_ok = 0;
    const errores_archivos: string[] = [];

    try {
      // Subir archivo por archivo (con fragmentación automática si supera 3 MB)
      // para nunca exceder el límite de 4.5 MB por petición de Vercel.
      for (let idx = 0; idx < validos.length; idx++) {
        const archivo = validos[idx];
        set_progreso_fila_subida({
          becario_id: fila.becario_id,
          actual: idx + 1,
          total: validos.length,
          porcentaje: 10,
        });
        try {
          await subirEvidenciaTareaConFragmentacion({
            tarea_numero: tarea_masiva_activa.numero,
            archivo,
            becario_id: fila.becario_id,
            periodo_id: periodo_id_masivo,
            comentario_becario:
              "Evidencia cargada individualmente por coordinación desde Classroom Web.",
            alProgresar: (porcentaje) => {
              set_progreso_fila_subida({
                becario_id: fila.becario_id,
                actual: idx + 1,
                total: validos.length,
                porcentaje,
              });
            },
          });
          subidos_ok++;
        } catch (error_item) {
          errores_archivos.push(
            `"${archivo.name}": ${extraerMensajeError(error_item, "No se pudo subir")}`
          );
        }
      }

      if (subidos_ok > 0) {
        await Promise.all([
          cargarEntregasTareaMasiva(tarea_masiva_activa.numero),
          cargarTareas(),
        ]);
      }

      if (errores_archivos.length === 0) {
        toast.success(
          subidos_ok === 1
            ? `Documento añadido para ${fila.nombre_completo}`
            : `${subidos_ok} documentos añadidos para ${fila.nombre_completo}`,
          {
            description:
              subidos_ok === 1
                ? `Archivo "${validos[0].name}" registrado en Tarea #${tarea_masiva_activa.numero}.`
                : `Todos los archivos quedaron guardados en Cloudflare R2 para Tarea #${tarea_masiva_activa.numero}.`,
          }
        );
      } else if (subidos_ok > 0) {
        toast.warning(
          `${subidos_ok} de ${validos.length} archivo(s) subidos para ${fila.nombre_completo}`,
          {
            description: `Con error: ${errores_archivos.join(" | ")}`,
          }
        );
      } else {
        toast.error(`Error al subir PDF(s) de ${fila.nombre_completo}`, {
          description: errores_archivos.join(" | "),
        });
      }
    } finally {
      set_subiendo_becario_fila_id(null);
      set_progreso_fila_subida(null);
    }
  };

  const ejecutarEliminacionPdfClassroom = async () => {
    if (!eliminacion_pdf_pendiente) return;
    set_eliminando_pdf_classroom(true);
    try {
      const { tipo, tarea_numero, becario_id, becario_nombre, archivo_id, archivo_url, archivo_nombre } =
        eliminacion_pdf_pendiente;

      let respuesta: any = null;
      if (tipo === "uno") {
        const params = new URLSearchParams();
        if (archivo_id) params.set("archivo_id", archivo_id);
        if (archivo_url) params.set("url", archivo_url);
        params.set("periodo_id", String(periodo_id_masivo));
        respuesta = await clienteApi.delete(
          `/evaluaciones/escuela-lideres/tarea/${tarea_numero}/becario/${becario_id}/archivo?${params.toString()}`
        );
      } else {
        respuesta = await clienteApi.delete(
          `/evaluaciones/escuela-lideres/tarea/${tarea_numero}/becario/${becario_id}/archivos?periodo_id=${periodo_id_masivo}`
        );
      }

      const restantes: ArchivoEvidenciaTarea[] = Array.isArray(respuesta?.archivos_restantes)
        ? respuesta.archivos_restantes
        : [];

      if (tarea_activa && tarea_activa.numero === tarea_numero && becario_seleccionado_id === becario_id) {
        const primero = restantes[0];
        set_archivo_entrega_nombre(primero?.nombre || "");
        set_archivo_entrega_url(primero?.url || "");
        set_archivo_entrega_tamano(primero?.tamano || "");
        set_tarea_activa((prev) =>
          prev
            ? {
                ...prev,
                estado: (respuesta?.estado || (restantes.length === 0 ? "pendiente" : prev.estado)) as TareaCetiCanonica["estado"],
                archivo_nombre: primero?.nombre,
                archivo_url: primero?.url,
                archivo_tamano: primero?.tamano || undefined,
                archivos_evidencia: restantes,
              }
            : prev
        );
      }

      toast.success(
        tipo === "uno"
          ? `PDF eliminado de ${becario_nombre}`
          : `Todos los PDFs eliminados de ${becario_nombre}`,
        {
          description:
            respuesta?.mensaje ||
            (tipo === "uno"
              ? `Se borró "${archivo_nombre || "el archivo"}" del servidor y de Cloudflare R2.`
              : `La Tarea #${tarea_numero} quedó libre para volver a subir archivos.`),
        }
      );

      set_eliminacion_pdf_pendiente(null);
      await Promise.all([
        modal_masivo_abierto && tarea_masiva_activa
          ? cargarEntregasTareaMasiva(tarea_masiva_activa.numero)
          : Promise.resolve(),
        cargarTareas(),
      ]);
    } catch (error) {
      toast.error("No se pudo eliminar el PDF", {
        description: extraerMensajeError(error, "Verifique sus permisos e intente nuevamente."),
      });
    } finally {
      set_eliminando_pdf_classroom(false);
    }
  };

  const subirPdfPorBecarioEnModalRevision = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const lista_archivos = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (lista_archivos.length === 0 || !tarea_activa) return;

    const validos = lista_archivos.filter((a) => a.size <= 25 * 1024 * 1024);
    const omitidos = lista_archivos.length - validos.length;
    if (omitidos > 0) {
      toast.warning(`${omitidos} archivo(s) superan 25 MB y fueron omitidos.`);
    }
    if (validos.length === 0) return;

    set_subiendo_pdf_individual_admin(true);
    let subidos_ok = 0;
    const errores_archivos: string[] = [];
    let ultima_respuesta: any = null;

    try {
      for (let idx = 0; idx < validos.length; idx++) {
        const archivo = validos[idx];
        set_progreso_modal_subida({
          actual: idx + 1,
          total: validos.length,
          porcentaje: 10,
        });
        try {
          ultima_respuesta = await subirEvidenciaTareaConFragmentacion({
            tarea_numero: tarea_activa.numero,
            archivo,
            becario_id: becario_seleccionado_id,
            comentario_becario:
              comentario_entrega ||
              "Evidencia cargada por el coordinador/docente desde el modal de revisión.",
            alProgresar: (porcentaje) => {
              set_progreso_modal_subida({
                actual: idx + 1,
                total: validos.length,
                porcentaje,
              });
            },
          });
          subidos_ok++;
        } catch (error_item) {
          errores_archivos.push(
            `"${archivo.name}": ${extraerMensajeError(error_item, "No se pudo subir")}`
          );
        }
      }

      if (ultima_respuesta) {
        const respuesta = ultima_respuesta;
        const archivos_actualizados = normalizarArchivosEvidenciaRespuesta({
          ...respuesta,
          archivos_evidencia:
            respuesta?.archivos_evidencia || respuesta?.entrega?.archivos_evidencia,
        });
        const primero = archivos_actualizados[0];
        const url_nueva =
          primero?.url ||
          respuesta?.archivo_evidencia_url ||
          respuesta?.url ||
          respuesta?.entrega?.archivo_evidencia_url ||
          "";
        const nombre_nuevo =
          primero?.nombre ||
          respuesta?.nombre_archivo ||
          respuesta?.entrega?.nombre_archivo ||
          validos[0].name;
        const tamano_nuevo =
          primero?.tamano ||
          respuesta?.tamano_archivo ||
          respuesta?.entrega?.tamano_archivo ||
          formatearTamanoArchivoLegible(validos[0].size);
        const entrega_id_nueva = respuesta?.entrega?.id ?? tarea_activa.entrega_id;
        const estado_nuevo: TareaCetiCanonica["estado"] =
          respuesta?.entrega?.estado ||
          (tarea_activa.estado === "revisado" ? "revisado" : "entregado");

        set_archivo_entrega_nombre(nombre_nuevo);
        set_archivo_entrega_url(url_nueva);
        set_archivo_entrega_tamano(tamano_nuevo);
        set_tarea_activa((prev) =>
          prev
            ? {
                ...prev,
                entrega_id: entrega_id_nueva,
                estado: estado_nuevo,
                archivo_nombre: nombre_nuevo,
                archivo_url: url_nueva,
                archivo_tamano: tamano_nuevo,
                archivos_evidencia: archivos_actualizados,
              }
            : prev
        );
        set_tareas((prev) =>
          prev.map((t) =>
            t.numero === tarea_activa.numero
              ? {
                  ...t,
                  entrega_id: entrega_id_nueva,
                  estado: estado_nuevo,
                  archivo_nombre: nombre_nuevo,
                  archivo_url: url_nueva,
                  archivo_tamano: tamano_nuevo,
                  archivos_evidencia: archivos_actualizados,
                }
              : t
          )
        );
        await cargarTareas();
      }

      if (errores_archivos.length === 0) {
        toast.success(
          subidos_ok === 1
            ? "Documento añadido y asociado al becario correctamente"
            : `${subidos_ok} documentos añadidos y asociados al becario correctamente`,
          {
            description: `Total de archivos en esta tarea: ${
              ultima_respuesta?.archivos_evidencia?.length ?? subidos_ok
            }.`,
          }
        );
      } else if (subidos_ok > 0) {
        toast.warning(`${subidos_ok} de ${validos.length} archivo(s) subidos`, {
          description: `Con error: ${errores_archivos.join(" | ")}`,
        });
      } else {
        toast.error("No se pudo subir el/los archivo(s) por el becario", {
          description: errores_archivos.join(" | "),
        });
      }
    } finally {
      set_subiendo_pdf_individual_admin(false);
      set_progreso_modal_subida(null);
    }
  };

  const entregas_masivas_filtradas = useMemo(() => {
    const q = normalizarSinTildes(busqueda_masiva.trim());
    return entregas_masivas.filter((fila) => {
      if (filtro_estado_masivo !== "todos" && fila.estado !== filtro_estado_masivo) {
        return false;
      }
      if (!q) return true;
      return (
        normalizarSinTildes(fila.nombre_completo).includes(q) ||
        normalizarSinTildes(fila.ci).includes(q) ||
        normalizarSinTildes(fila.carrera).includes(q) ||
        normalizarSinTildes(fila.archivo_nombre || "").includes(q) ||
        fila.archivos_evidencia.some((a) => normalizarSinTildes(a.nombre).includes(q))
      );
    });
  }, [entregas_masivas, busqueda_masiva, filtro_estado_masivo]);

  const resumen_entregas_masivas = useMemo(() => {
    return {
      total: entregas_masivas.length,
      pendientes: entregas_masivas.filter((e) => e.estado === "pendiente").length,
      entregadas: entregas_masivas.filter((e) => e.estado === "entregado").length,
      revisadas: entregas_masivas.filter((e) => e.estado === "revisado").length,
      observadas: entregas_masivas.filter((e) => e.estado === "observado").length,
      con_evidencia: entregas_masivas.filter(
        (e) => e.archivos_evidencia.length > 0 || Boolean(e.archivo_url)
      ).length,
    };
  }, [entregas_masivas]);

  const cantidad_cola_lista = useMemo(
    () =>
      cola_archivos_masivos.filter(
        (c) => c.becario_id !== null && c.estado_subida !== "completado"
      ).length,
    [cola_archivos_masivos]
  );

  const conteo_becarios_en_cola = useMemo(() => {
    const conteo = new Map<number, number>();
    for (const item of cola_archivos_masivos) {
      if (item.becario_id !== null && item.estado_subida !== "completado") {
        conteo.set(item.becario_id, (conteo.get(item.becario_id) || 0) + 1);
      }
    }
    return conteo;
  }, [cola_archivos_masivos]);

  const tareas_filtradas = tareas.filter((t) => {
    if (filtro_estado === "pendientes" && t.estado !== "pendiente") return false;
    if (filtro_estado === "entregadas" && t.estado !== "entregado") return false;
    if (filtro_estado === "revisadas" && t.estado !== "revisado") return false;
    if (filtro_estado === "observadas" && t.estado !== "observado") return false;
    if (busqueda.trim() === "") return true;

    const q = busqueda.toLowerCase();
    return (
      t.titulo.toLowerCase().includes(q) ||
      t.modulo_tematico.toLowerCase().includes(q) ||
      t.descripcion.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* ============================================================== */}
      {/* BANNER ESTILO GOOGLE CLASSROOM CON COLORES INSTITUCIONALES BUMAND */}
      {/* ============================================================== */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#035683] via-[#00808E] to-[#00ABBD] text-white p-6 shadow-md border border-[#035683]">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 flex items-center justify-center pointer-events-none">
          <BookOpen className="w-64 h-64 text-white" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2">
              <Badge className="bg-[#FFB600] text-[#035683] font-bold text-[10px] uppercase tracking-wider px-2.5 py-0.5">
                Classroom Oficial CETI · Módulo 4
              </Badge>
              <span className="text-xs text-white/80 font-medium">Programa BUMAND · Semestre II · 2026</span>
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
              <Users className="w-7 h-7 text-[#FFB600]" />
              Escuela de Líderes: {tareas.length} Tareas de Formación Teológica
            </h2>
            <p className="text-xs text-white/90 leading-relaxed">
              Plataforma pedagógica canónica estilo Classroom para crear tareas globales para todos los becarios, enviarlas a la APK móvil y calificar las entregas semestrales.
            </p>
          </div>

          {/* Tarjeta KPI Consolidada de la Escuela de Líderes */}
          <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md px-5 py-3.5 rounded-2xl border border-white/20 self-stretch md:self-auto justify-between md:justify-start">
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold tracking-wider text-white/75 block">
                Nota Módulo 4
              </span>
              <span className="font-mono text-3xl font-black text-white">
                {nota_modulo_4_sobre_20}
                <span className="text-xs font-normal text-white/80 ml-1">/ 20 Pts</span>
              </span>
            </div>
            <div className="pl-4 border-l border-white/20 text-left space-y-0.5">
              <div className="text-[11px] font-bold text-[#FFB600]">
                {tareas_revisadas.length} de {tareas.length} Revisadas
              </div>
              <div className="text-[10px] text-white/80 font-mono">
                Promedio: {promedio_100} / 100 pts
              </div>
            </div>
          </div>
        </div>

        {/* Barra de Gestión Docente estilo Classroom (Crear Tarea Global y Enviar a APK) */}
        {es_supervisor_o_admin && (
          <div className="relative z-10 mt-5 pt-4 border-t border-white/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-white/90">
              <Smartphone className="w-4 h-4 text-[#FFB600] shrink-0" />
              <span>
                <strong>Gestión Docente Classroom:</strong> Las tareas creadas o actualizadas se asignan automáticamente a <strong>todos los becarios</strong> y se sincronizan con la APK móvil.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                onClick={abrirModalCrearTarea}
                className="h-9 px-4 bg-[#FFB600] hover:bg-[#e6a400] text-[#035683] font-black text-xs rounded-xl gap-1.5 shadow-sm cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-[#035683]" />
                + Crear Nueva Tarea (Todos los Becarios)
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={publicando_todas_apk}
                onClick={publicarTodasLasTareasEnApk}
                className="h-9 px-4 bg-white/15 hover:bg-white/25 text-white border-white/30 font-bold text-xs rounded-xl gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-[#FFB600]" />
                {publicando_todas_apk ? "Sincronizando con APK..." : "Publicar y Enviar Tareas a APK"}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* BARRA DE HERRAMIENTAS: SELECTOR DE BECARIO Y FILTROS RÁPIDOS   */}
      {/* ============================================================== */}
      <Card className="border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <CardContent className="p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Selector de Becario (Vista Supervisor / Admin) */}
            {es_supervisor_o_admin && (
              <div className="flex flex-wrap items-center gap-2">
                {es_mentor && (
                  <InsigniaBecariosDesignados cantidad={becarios_disponibles.length} />
                )}
                <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
                  <GraduationCap className="w-4 h-4 text-[#00ABBD]" />
                  <div className="flex flex-col">
                    <span className="text-[9px] uppercase font-bold text-muted-foreground">
                      Becario Seleccionado:
                    </span>
                    <Select
                      value={String(becario_seleccionado_id)}
                      onValueChange={(val: string | null) => {
                        if (!val) return;
                        const id = Number(val);
                        set_becario_seleccionado_id(id);
                        const bec = becarios_disponibles.find((b) => b.id === id);
                        if (bec) {
                          set_nombre_becario_activo(bec.nombre_completo);
                          toast.info(`Becario cambiado: ${bec.nombre_completo}`);
                        }
                      }}
                    >
                      <SelectTrigger className="h-7 border-none shadow-none text-xs font-bold text-[#035683] p-0 focus:ring-0">
                        <SelectValue placeholder="Seleccione un becario" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#E5E7EB]">
                        {becarios_disponibles.map((b) => (
                          <SelectItem key={b.id} value={String(b.id)} className="text-xs font-medium">
                            {b.nombre_completo} ({b.carrera})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {/* Pestañas de Filtro Rápido */}
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => set_filtro_estado("todas")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  filtro_estado === "todas"
                    ? "bg-[#035683] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Todas ({tareas.length})
              </button>
              <button
                type="button"
                onClick={() => set_filtro_estado("pendientes")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  filtro_estado === "pendientes"
                    ? "bg-[#035683] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Pendientes ({tareas.filter((t) => t.estado === "pendiente").length})
              </button>
              <button
                type="button"
                onClick={() => set_filtro_estado("entregadas")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  filtro_estado === "entregadas"
                    ? "bg-[#035683] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Por Revisar ({tareas.filter((t) => t.estado === "entregado").length})
              </button>
              <button
                type="button"
                onClick={() => set_filtro_estado("revisadas")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  filtro_estado === "revisadas"
                    ? "bg-[#035683] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Revisadas ({tareas.filter((t) => t.estado === "revisado").length})
              </button>
              <button
                type="button"
                onClick={() => set_filtro_estado("observadas")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  filtro_estado === "observadas"
                    ? "bg-rose-600 text-white shadow-xs"
                    : "text-rose-700 hover:text-rose-900"
                }`}
              >
                Observadas / Rechazadas ({tareas.filter((t) => t.estado === "observado").length})
              </button>
            </div>
          </div>

          {/* Buscador de Tareas */}
          <div className="relative w-full md:w-60">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
            <Input
              type="text"
              value={busqueda}
              onChange={(e) => set_busqueda(e.target.value)}
              placeholder="Buscar tarea o tema..."
              className="h-9 pl-8 text-xs rounded-xl border-slate-200"
            />
          </div>
        </CardContent>
      </Card>

      {/* ============================================================== */}
      {/* TABLERO DE LAS TAREAS CETI EN ESTILO GOOGLE CLASSROOM          */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {tareas_filtradas.map((tarea) => {
          const es_revisada = tarea.estado === "revisado";
          const es_entregada = tarea.estado === "entregado";
          const es_observada = tarea.estado === "observado";

          return (
            <Card
              key={tarea.id}
              className={`rounded-2xl border transition-all duration-200 hover:shadow-md flex flex-col justify-between overflow-hidden cursor-pointer ${
                es_revisada
                  ? "border-emerald-200 bg-white"
                  : es_entregada
                  ? "border-sky-300 bg-sky-50/20"
                  : es_observada
                  ? "border-rose-300 bg-rose-50/20"
                  : "border-slate-200 bg-white"
              }`}
              onClick={() => abrirModalTarea(tarea)}
            >
              <div>
                {/* Cabecera de la Tarjeta */}
                <div className="p-4 pb-2 border-b border-slate-100 flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono font-bold text-[#00ABBD] uppercase">
                        Tarea #{tarea.numero} · {tarea.ponderacion}%
                      </span>
                      {tarea.publicada_apk && (
                        <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-emerald-700 text-[9px] px-1.5 py-0">
                          En APK
                        </Badge>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-[#035683] line-clamp-1 leading-snug">
                      {tarea.titulo}
                    </h3>
                  </div>

                  {es_revisada ? (
                    <Badge className="bg-emerald-600 text-white font-bold text-[10px] gap-1 shrink-0">
                      <CheckCircle2 className="w-3 h-3 text-white" />
                      {tarea.calificacion_100}/100
                    </Badge>
                  ) : es_entregada ? (
                    <Badge className="bg-[#00ABBD] text-[#035683] font-bold text-[10px] gap-1 shrink-0">
                      <Clock className="w-3 h-3" />
                      Entregada
                    </Badge>
                  ) : tarea.estado === "observado" ? (
                    <Badge variant="outline" className="border-rose-400 bg-rose-50 text-rose-700 text-[10px] shrink-0 font-bold">
                      Observada
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-amber-400 bg-amber-50 text-amber-800 text-[10px] shrink-0">
                      Pendiente
                    </Badge>
                  )}
                </div>

                {/* Contenido / Consigna */}
                <div className="p-4 space-y-2 text-xs">
                  <span className="text-[11px] font-semibold text-slate-500 block">
                    {tarea.modulo_tematico}
                  </span>
                  <p className="text-slate-700 text-xs line-clamp-3 leading-relaxed">
                    {tarea.descripcion}
                  </p>
                  {((tarea.lecturas_pdf && tarea.lecturas_pdf.length > 0) ||
                    (tarea.enlaces_lectura && tarea.enlaces_lectura.length > 0)) && (
                    <div
                      className="pt-1.5 flex flex-wrap gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {tarea.lecturas_pdf?.map((pdf, idx_pdf) => (
                        <button
                          key={`pdf-${idx_pdf}`}
                          type="button"
                          onClick={() =>
                            visor_archivo.abrirVisor({
                              url: pdf.url,
                              titulo: `Material de Lectura — ${tarea.titulo}`,
                              nombre_archivo: pdf.nombre,
                              subtitulo: tarea.modulo_tematico,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-[10px] font-semibold max-w-[180px] truncate cursor-pointer"
                          title={`Visualizar lectura: ${pdf.nombre}`}
                        >
                          <FileText className="w-3 h-3 shrink-0" />
                          <span className="truncate">{pdf.nombre}</span>
                        </button>
                      ))}
                      {tarea.enlaces_lectura?.map((enlace, idx_link) => (
                        <a
                          key={`link-${idx_link}`}
                          href={enlace.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[#007BBE] hover:bg-sky-100 text-[10px] font-semibold max-w-[180px] truncate"
                          title={enlace.url}
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{enlace.titulo}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Pie de la Tarjeta */}
              <div
                className="p-3 bg-slate-50 border-t border-slate-100 flex flex-col gap-2 text-[11px] text-muted-foreground"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="flex items-center gap-1 font-mono">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Vencimiento: {formatearFechaHoraDocumentoBolivia(tarea.fecha_limite) || tarea.fecha_limite}
                  </span>

                  {es_supervisor_o_admin ? (
                    <BotonesAccionEvaluacion
                      estado={
                        es_revisada
                          ? "completado"
                          : tarea.estado === "observado"
                          ? "observado"
                          : "pendiente"
                      }
                      alRevisar={() => abrirModalTarea(tarea)}
                      titulo_revisar="Inspeccionar entrega y retroalimentación de la tarea"
                      texto_pendiente={es_entregada ? "Calificar" : "Revisar / Nota"}
                      titulo_pendiente="Calificar y marcar entrega como revisada"
                      alEjecutarPendiente={() => abrirModalTarea(tarea)}
                      texto_completado="Revisado"
                      titulo_completado="Tarea revisada y calificada — clic para ver o ajustar nota"
                      alHacerClicCompletado={() => abrirModalTarea(tarea)}
                      alHacerClicObservado={() => abrirModalTarea(tarea)}
                    />
                  ) : (
                    <BotonesAccionEvaluacion
                      estado={
                        es_revisada || es_entregada
                          ? "completado"
                          : tarea.estado === "observado"
                          ? "observado"
                          : "pendiente"
                      }
                      alRevisar={() => abrirModalTarea(tarea)}
                      titulo_revisar="Ver consigna y detalle de mi entrega"
                      texto_pendiente="Entregar"
                      titulo_pendiente="Subir evidencia y entregar tarea"
                      icono_pendiente="enviar"
                      alEjecutarPendiente={() => abrirModalTarea(tarea)}
                      texto_completado={es_revisada ? "Revisado" : "Entregado"}
                      titulo_completado={
                        es_revisada
                          ? "Tarea calificada — clic para ver retroalimentación"
                          : "Tarea entregada — clic para ver o actualizar archivo"
                      }
                      alHacerClicCompletado={() => abrirModalTarea(tarea)}
                      alHacerClicObservado={() => abrirModalTarea(tarea)}
                    />
                  )}
                </div>

                {es_supervisor_o_admin && (
                  <div className="pt-2 border-t border-slate-200/70 space-y-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={(e) => abrirModalCargaMasiva(tarea, e)}
                      className="w-full h-8 px-3 text-[11px] font-bold bg-[#007BBE] hover:bg-[#035683] text-white rounded-xl gap-1.5 shadow-2xs cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5 text-[#FFB600]" />
                      Entregas / Carga Masiva ({becarios_disponibles.length || 23})
                    </Button>

                    <div className="flex items-center justify-between gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={(e) => abrirModalEditarTarea(tarea, e)}
                        className="h-7 px-2.5 text-[10px] font-bold text-slate-700 border-slate-200 hover:bg-slate-100 rounded-full gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3 text-[#035683]" />
                        Editar Tarea
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        onClick={(e) => enviarTareaIndividualAApk(tarea, e)}
                        className={`h-7 px-2.5 text-[10px] font-bold rounded-full gap-1 cursor-pointer ${
                          tarea.publicada_apk
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-400 hover:bg-emerald-100"
                            : "bg-[#035683] hover:bg-[#024063] text-white"
                        }`}
                      >
                        <Send className={`w-3 h-3 ${tarea.publicada_apk ? "text-emerald-600" : "text-[#FFB600]"}`} />
                        {tarea.publicada_apk ? "Publicado en APK" : "Enviar Tarea a APK"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* ============================================================== */}
      {/* DIÁLOGO MODAL: CREAR / EDITAR TAREA GLOBAL Y ENVIAR A APK       */}
      {/* ============================================================== */}
      <Dialog open={modal_crear_tarea_abierto} onOpenChange={set_modal_crear_tarea_abierto}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl"
        >
          <DialogHeader className="p-5 pb-3 border-b border-[#E5E7EB] bg-[#F8F9FA] shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge className="bg-[#035683] text-white font-mono text-[10px]">
                    Classroom Escuela de Líderes · Todos los Becarios
                  </Badge>
                </div>
                <DialogTitle className="font-display text-lg font-bold text-[#035683]">
                  {modo_edicion_tarea
                    ? `Editar Tarea Global #${tarea_form_numero}`
                    : "Crear Nueva Tarea para Todos los Becarios"}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Al guardar y enviar, la tarea se publica en PostgreSQL para toda la nómina activa y aparece inmediatamente en la APK móvil.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <DialogBody className="p-6 space-y-4 flex-1 overflow-y-auto">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#035683]">Número de Tarea:</Label>
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={tarea_form_numero}
                  onChange={(e) => set_tarea_form_numero(e.target.value)}
                  className="h-9 text-xs font-mono font-bold rounded-xl border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#035683]">Fecha Límite:</Label>
                <Input
                  type="date"
                  value={tarea_form_fecha_limite}
                  onChange={(e) => set_tarea_form_fecha_limite(e.target.value)}
                  className="h-9 text-xs font-mono rounded-xl border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#035683]">Hora Límite:</Label>
                <Input
                  type="time"
                  value={tarea_form_hora_limite}
                  onChange={(e) => set_tarea_form_hora_limite(e.target.value)}
                  className="h-9 text-xs font-mono rounded-xl border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#035683]">Ponderación (%):</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0.5}
                  max={100}
                  value={tarea_form_ponderacion}
                  onChange={(e) => set_tarea_form_ponderacion(e.target.value)}
                  className="h-9 text-xs font-mono font-bold rounded-xl border-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#035683]">Título Oficial de la Tarea:</Label>
              <Input
                type="text"
                value={tarea_form_titulo}
                onChange={(e) => set_tarea_form_titulo(e.target.value)}
                placeholder="Ej. Liderazgo Servidor y Mayordomía Cristiana en la Comunidad"
                className="h-9 text-xs rounded-xl border-slate-200"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#035683]">Módulo Formativo CETI:</Label>
              <Input
                type="text"
                value={tarea_form_modulo}
                onChange={(e) => set_tarea_form_modulo(e.target.value)}
                placeholder="Ej. Módulo I: Fundamentos del Carácter Diaconal"
                className="h-9 text-xs rounded-xl border-slate-200"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#035683]">Instrucciones / Descripción Pedagógica:</Label>
              <Textarea
                value={tarea_form_descripcion}
                onChange={(e) => set_tarea_form_descripcion(e.target.value)}
                placeholder="Describa las instrucciones detalladas, formato de entrega (PDF o Imagen) y criterios de evaluación que verán los becarios en la APK..."
                className="text-xs rounded-xl border-slate-200 min-h-[100px]"
              />
            </div>

            {/* Material de Lectura y Enlaces para la APK */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <Label className="text-xs font-bold text-[#035683] uppercase tracking-wider flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#00ABBD]" />
                  Material de Lectura y Enlaces para la APK
                </Label>
                <Badge variant="outline" className="text-[10px] font-mono border-[#00ABBD] text-[#035683]">
                  {lecturas_pdf.length} Archivo(s) · {enlaces_lectura.length} Enlace(s)
                </Badge>
              </div>

              {/* Subida de múltiples archivos de lectura (PDF, imágenes, Word, PPT, Excel, etc.) */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!subiendo_lectura_pdf && e.dataTransfer?.files?.length) {
                    subirListaLecturasArchivos(Array.from(e.dataTransfer.files));
                  }
                }}
                className="space-y-2 rounded-xl border border-dashed border-[#007BBE]/35 bg-white/70 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-700 block">
                      Archivos Adjuntos (PDF, imágenes, Word, PPT, Excel):
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      Puede seleccionar o arrastrar varios archivos a la vez (máx. 25 MB c/u).
                    </span>
                  </div>
                  <label className={subiendo_lectura_pdf ? "cursor-not-allowed" : "cursor-pointer"}>
                    <input
                      type="file"
                      accept=".pdf,image/*,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
                      multiple
                      disabled={subiendo_lectura_pdf}
                      onChange={manejarSubirLecturasPdf}
                      className="hidden"
                    />
                    <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-white border border-[#007BBE] text-[#007BBE] hover:bg-sky-50 text-xs font-bold shadow-2xs">
                      {subiendo_lectura_pdf ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      {subiendo_lectura_pdf ? "Subiendo archivo(s)..." : "Adjuntar archivo(s)"}
                    </span>
                  </label>
                </div>

                {lecturas_pdf.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {lecturas_pdf.map((pdf, idx) => (
                      <div
                        key={`form-pdf-${idx}-${pdf.url}`}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-slate-200 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                          <span className="font-semibold text-slate-800 truncate">{pdf.nombre}</span>
                          {pdf.tamano && (
                            <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                              ({pdf.tamano})
                            </span>
                          )}
                          {pdf.fecha_subida && (
                            <span
                              className="text-[10px] text-slate-500 font-mono shrink-0"
                              title={formatearFechaHoraCompletaBolivia(pdf.fecha_subida)}
                            >
                              · {formatearFechaHoraDocumentoBolivia(pdf.fecha_subida)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              visor_archivo.abrirVisor({
                                url: pdf.url,
                                titulo: "Vista Previa de Material de Lectura",
                                nombre_archivo: pdf.nombre,
                              })
                            }
                            className="p-1 text-[#007BBE] hover:bg-sky-50 rounded-md cursor-pointer"
                            title="Visualizar archivo"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => quitarArchivoLecturaModal(idx, pdf)}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                            title="Borrar archivo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Enlaces externos (soporta añadir varios enlaces, título opcional y pegado múltiple) */}
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <div>
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    Enlaces / Links Externos de Referencia (múltiples):
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    El título es opcional. Puede añadir varios enlaces uno por uno o pegar varias URLs separadas por coma o espacio.
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <Input
                    type="text"
                    value={nuevo_enlace_titulo}
                    onChange={(e) => set_nuevo_enlace_titulo(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        agregarEnlaceLectura();
                      }
                    }}
                    placeholder="Título (opcional, ej. Video / Lectura Cap. 1)"
                    className="sm:col-span-5 h-8 text-xs bg-white rounded-xl border-slate-200"
                  />
                  <Input
                    type="text"
                    value={nuevo_enlace_url}
                    onChange={(e) => set_nuevo_enlace_url(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        agregarEnlaceLectura();
                      }
                    }}
                    placeholder="https://... (uno o varios enlaces)"
                    className="sm:col-span-5 h-8 text-xs bg-white rounded-xl border-slate-200 font-mono"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={agregarEnlaceLectura}
                    className="sm:col-span-2 h-8 text-xs font-bold border-[#00ABBD] text-[#035683] hover:bg-[#00ABBD]/10 rounded-xl gap-1 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>+ Añadir</span>
                  </Button>
                </div>

                {enlaces_lectura.length > 0 && (
                  <div className="space-y-1.5">
                    {enlaces_lectura.map((link, idx) => (
                      <div
                        key={`form-link-${idx}`}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-slate-200 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <ExternalLink className="w-3.5 h-3.5 text-[#007BBE] shrink-0" />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate">{link.titulo}</p>
                            <p className="text-[10px] text-[#007BBE] font-mono truncate">{link.url}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            set_enlaces_lectura((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded-md shrink-0 cursor-pointer"
                          title="Quitar enlace"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </DialogBody>

          <DialogFooter className="p-4 border-t border-[#E5E7EB] bg-[#F8F9FA] flex justify-between sm:justify-end gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => set_modal_crear_tarea_abierto(false)}
              className="text-xs border-[#E5E7EB] rounded-xl cursor-pointer"
            >
              Cancelar
            </Button>

            <Button
              type="button"
              disabled={enviando_tarea_apk}
              onClick={guardarYEnviarTareaAApk}
              className="h-9 px-5 bg-[#035683] hover:bg-[#024063] text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-[#FFB600]" />
              {enviando_tarea_apk ? "Publicando en APK..." : "Enviar Tarea a APK"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============================================================== */}
      {/* DIÁLOGO MODAL: ENTREGA (BECARIO) Y REVISIÓN (SUPERVISOR / CETI) */}
      {/* ============================================================== */}
      {tarea_activa && (
        <Dialog open={modal_abierto} onOpenChange={set_modal_abierto}>
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-3xl max-h-[92vh] flex flex-col p-0 overflow-hidden rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl"
          >
            {/* Cabecera del Modal */}
            <DialogHeader className="p-5 pb-3 border-b border-[#E5E7EB] bg-[#F8F9FA] shrink-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-[#035683] text-white font-mono text-[10px]">
                      Tarea #{tarea_activa.numero} de 12
                    </Badge>
                    <span className="text-xs text-muted-foreground">{tarea_activa.modulo_tematico}</span>
                  </div>
                  <DialogTitle className="font-display text-lg font-bold text-[#035683]">
                    {tarea_activa.titulo}
                  </DialogTitle>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="border-[#00ABBD] text-[#035683] font-bold text-xs">
                    Ponderación: {tarea_activa.ponderacion}%
                  </Badge>
                </div>
              </div>
            </DialogHeader>

            {/* Cuerpo del Modal */}
            <DialogBody className="p-6 space-y-5 flex-1 overflow-y-auto">
              {/* Consigna Oficial */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="text-xs font-bold text-[#035683] uppercase tracking-wider flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#00ABBD]" />
                  Instrucciones y Consigna Teológica
                </span>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {tarea_activa.descripcion}
                </p>
                <div className="pt-2 text-[11px] font-mono text-muted-foreground flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Vencimiento canónico:{" "}
                  <strong>
                    {formatearFechaHoraDocumentoBolivia(tarea_activa.fecha_limite) ||
                      tarea_activa.fecha_limite}
                  </strong>
                </div>

                {((tarea_activa.lecturas_pdf && tarea_activa.lecturas_pdf.length > 0) ||
                  (tarea_activa.enlaces_lectura && tarea_activa.enlaces_lectura.length > 0)) && (
                  <div className="pt-2 mt-2 border-t border-slate-200 space-y-1.5">
                    <span className="text-[11px] font-bold text-[#035683] block">
                      Material de Lectura y Enlaces Adjuntos:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {tarea_activa.lecturas_pdf?.map((pdf, idx) => (
                        <button
                          key={`modal-pdf-${idx}`}
                          type="button"
                          onClick={() =>
                            visor_archivo.abrirVisor({
                              url: pdf.url,
                              titulo: `Lectura Adjunta — ${tarea_activa.titulo}`,
                              nombre_archivo: pdf.nombre,
                              subtitulo: tarea_activa.modulo_tematico,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{pdf.nombre}</span>
                        </button>
                      ))}
                      {tarea_activa.enlaces_lectura?.map((link, idx) => (
                        <a
                          key={`modal-link-${idx}`}
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-sky-200 text-[#007BBE] hover:bg-sky-50 text-xs font-semibold"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{link.titulo}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sección de Evidencia / Archivos Entregados (Soporte Multi-PDF + Borrado) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-[#035683] uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#00ABBD]" />
                    Evidencia o Archivos de la Asignación
                    {(tarea_activa.archivos_evidencia?.length || (archivo_entrega_nombre ? 1 : 0)) > 0 && (
                      <Badge
                        variant="outline"
                        className="ml-1 text-[10px] font-mono border-[#00ABBD]/40 bg-[#00ABBD]/10 text-[#035683]"
                      >
                        {tarea_activa.archivos_evidencia?.length || 1} PDF(s)
                      </Badge>
                    )}
                  </h4>

                  {es_supervisor_o_admin && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <label
                        className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-bold border transition-colors ${
                          subiendo_pdf_individual_admin
                            ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                            : "bg-[#007BBE]/10 text-[#035683] border-[#007BBE]/30 hover:bg-[#007BBE]/20 cursor-pointer"
                        }`}
                      >
                        <input
                          type="file"
                          multiple
                          accept=".pdf,image/*"
                          disabled={subiendo_pdf_individual_admin}
                          onChange={subirPdfPorBecarioEnModalRevision}
                          className="hidden"
                        />
                        {subiendo_pdf_individual_admin ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#007BBE]" />
                        ) : (
                          <FileUp className="w-3.5 h-3.5 text-[#007BBE]" />
                        )}
                        <span>
                          {subiendo_pdf_individual_admin
                            ? progreso_modal_subida
                              ? `Subiendo ${progreso_modal_subida.actual}/${progreso_modal_subida.total} (${progreso_modal_subida.porcentaje}%)...`
                              : "Subiendo PDF(s)..."
                            : "Añadir PDF(s) por el becario"}
                        </span>
                      </label>

                      {(tarea_activa.archivos_evidencia?.length || (archivo_entrega_url ? 1 : 0)) > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            set_eliminacion_pdf_pendiente({
                              tipo: "todos",
                              tarea_numero: tarea_activa.numero,
                              becario_id: becario_seleccionado_id,
                              becario_nombre: nombre_becario_activo || `Becario #${becario_seleccionado_id}`,
                              cantidad_archivos: tarea_activa.archivos_evidencia?.length || 1,
                            })
                          }
                          className="h-8 px-2.5 text-xs font-bold border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100 rounded-xl gap-1 cursor-pointer"
                          title="Borrar todos los archivos PDF subidos en esta tarea para este becario"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Borrar todos</span>
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {(() => {
                  const lista_evidencias: ArchivoEvidenciaTarea[] =
                    tarea_activa.archivos_evidencia && tarea_activa.archivos_evidencia.length > 0
                      ? tarea_activa.archivos_evidencia
                      : archivo_entrega_nombre
                      ? [
                          {
                            id: `legacy-${tarea_activa.entrega_id ?? tarea_activa.numero}`,
                            url: archivo_entrega_url,
                            nombre: archivo_entrega_nombre,
                            tamano: archivo_entrega_tamano || "PDF",
                          },
                        ]
                      : [];

                  if (lista_evidencias.length > 0) {
                    return (
                      <div className="space-y-2">
                        {lista_evidencias.map((ev, idx_ev) => (
                          <div
                            key={ev.id || `${ev.url}-${idx_ev}`}
                            className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3 shadow-2xs"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <FileText className="w-5 h-5 text-rose-600 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-800 truncate" title={ev.nombre}>
                                  {ev.nombre}
                                </p>
                                <p
                                  className="text-[10px] text-muted-foreground flex flex-wrap items-center gap-1"
                                  title={formatearFechaHoraCompletaBolivia(
                                    ev.fecha_subida || tarea_activa.fecha_entrega
                                  )}
                                >
                                  <span>{ev.tamano || "PDF"}</span>
                                  {(ev.fecha_subida || tarea_activa.fecha_entrega) && (
                                    <span className="inline-flex items-center gap-0.5 font-mono text-[#035683] font-semibold">
                                      · <Clock className="w-2.5 h-2.5 shrink-0" />
                                      {formatearFechaHoraDocumentoBolivia(
                                        ev.fecha_subida || tarea_activa.fecha_entrega
                                      )}
                                    </span>
                                  )}
                                  <span>· Entregado por {nombre_becario_activo}</span>
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={!ev.url}
                                onClick={() =>
                                  visor_archivo.abrirVisor({
                                    url: ev.url,
                                    titulo: `Evidencia de Tarea #${tarea_activa.numero} — ${nombre_becario_activo}`,
                                    nombre_archivo: ev.nombre,
                                    subtitulo: tarea_activa.titulo,
                                  })
                                }
                                className="inline-flex items-center justify-center h-8 px-2.5 text-xs font-bold text-[#035683] hover:bg-[#035683]/10 rounded-xl border border-[#035683]/30 gap-1 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Visualizar</span>
                              </Button>

                              {es_supervisor_o_admin && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    set_eliminacion_pdf_pendiente({
                                      tipo: "uno",
                                      tarea_numero: tarea_activa.numero,
                                      becario_id: becario_seleccionado_id,
                                      becario_nombre: nombre_becario_activo || `Becario #${becario_seleccionado_id}`,
                                      archivo_id: ev.id,
                                      archivo_url: ev.url,
                                      archivo_nombre: ev.nombre,
                                    })
                                  }
                                  className="h-8 px-2 text-rose-600 border-rose-200 hover:bg-rose-50 hover:text-rose-700 rounded-xl cursor-pointer"
                                  title={`Borrar "${ev.nombre}"`}
                                  aria-label={`Borrar ${ev.nombre}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              )}

                              {!es_supervisor_o_admin && idx_ev === 0 && (
                                <label className="cursor-pointer">
                                  <input
                                    type="file"
                                    accept=".pdf,image/*"
                                    onChange={manejarSubidaArchivo}
                                    className="hidden"
                                  />
                                  <span className="inline-flex items-center justify-center h-8 px-3 text-xs text-slate-700 hover:bg-slate-100 rounded-lg border border-slate-200 font-medium">
                                    Cambiar
                                  </span>
                                </label>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  }

                  return es_supervisor_o_admin ? (
                    <label className="border-2 border-dashed border-[#007BBE]/40 hover:border-[#007BBE] rounded-xl p-6 flex flex-col items-center justify-center gap-2 bg-sky-50/30 cursor-pointer transition-colors shadow-2xs">
                      {subiendo_pdf_individual_admin ? (
                        <Loader2 className="w-6 h-6 text-[#007BBE] animate-spin" />
                      ) : (
                        <UploadCloud className="w-6 h-6 text-[#007BBE]" />
                      )}
                      <span className="text-xs font-bold text-[#035683]">
                        {subiendo_pdf_individual_admin
                          ? "Guardando PDF(s) en el servidor..."
                          : `Subir uno o varios PDFs por ${nombre_becario_activo || "el becario"}`}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        Este becario aún no tiene archivos adjuntos. Puede seleccionar uno o varios PDFs/imágenes (máx. 25 MB c/u).
                      </span>
                      <input
                        type="file"
                        multiple
                        accept=".pdf,image/*"
                        disabled={subiendo_pdf_individual_admin}
                        onChange={subirPdfPorBecarioEnModalRevision}
                        className="hidden"
                      />
                    </label>
                  ) : (
                    <label className="border-2 border-dashed border-[#00ABBD]/40 hover:border-[#00ABBD] rounded-xl p-6 flex flex-col items-center justify-center gap-2 bg-white cursor-pointer transition-colors shadow-2xs">
                      <Upload className="w-6 h-6 text-[#00ABBD]" />
                      <span className="text-xs font-bold text-[#035683]">
                        Subir archivo de la tarea (PDF o Imagen)
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        Documento formal con carátula y bibliografía según formato CETI
                      </span>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={manejarSubidaArchivo}
                        className="hidden"
                      />
                    </label>
                  );
                })()}
              </div>

              {/* Comentario del Estudiante */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[#00ABBD]" />
                  Comentario y Reflexión Personal del Becario
                </Label>
                <Textarea
                  value={comentario_entrega}
                  onChange={(e) => set_comentario_entrega(e.target.value)}
                  disabled={es_supervisor_o_admin && tarea_activa.estado === "revisado"}
                  placeholder="Escriba aquí los aspectos más destacados aprendidos en esta tarea..."
                  className="text-xs rounded-xl border-slate-200 min-h-[70px] bg-white"
                />
              </div>

              {/* SECCIÓN EXCLUSIVA DE MENTOR / DOCENTE CETI: CALIFICACIÓN Y RETROALIMENTACIÓN */}
              {es_supervisor_o_admin && (
                <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-50/70 via-sky-50/50 to-white border border-emerald-300 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-[#035683] uppercase tracking-wider flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-emerald-600" />
                      Evaluación Docente y Calificación Oficial (CETI / Mentor)
                    </h4>
                    {tarea_activa.calificacion_100 !== undefined && (
                      <Badge className="bg-emerald-600 text-white font-mono text-xs font-bold px-2.5 py-0.5">
                        Nota Oficial: {tarea_activa.calificacion_100} / 100 Pts
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    <div className="sm:col-span-1 space-y-1">
                      <Label className="text-[11px] font-bold text-slate-700">Calificación (0-100):</Label>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={nota_calificacion_input}
                        onChange={(e) => set_nota_calificacion_input(e.target.value)}
                        className="h-9 text-sm font-mono font-bold text-center bg-white border-slate-300 rounded-xl"
                      />
                    </div>
                    <div className="sm:col-span-3 space-y-1">
                      <Label className="text-[11px] font-bold text-slate-700">Retroalimentación Formativa:</Label>
                      <Input
                        type="text"
                        value={retroalimentacion_input}
                        onChange={(e) => set_retroalimentacion_input(e.target.value)}
                        placeholder="Observaciones de fondo, felicitación o sugerencias teológicas..."
                        className="h-9 text-xs bg-white border-slate-300 rounded-xl"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Si fue rechazada/observada y es becario, banner rojo destacado */}
              {!es_supervisor_o_admin && tarea_activa.estado === "observado" && (
                <div className="p-4 rounded-xl bg-rose-50 border-2 border-rose-300 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-rose-900 flex items-center gap-1.5">
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      Tarea Rechazada / Observada por el Mentor
                    </span>
                    <Badge className="bg-rose-600 text-white font-bold text-[10px]">
                      Requiere Corrección
                    </Badge>
                  </div>
                  <p className="text-rose-800 italic mt-1">
                    &quot;{tarea_activa.retroalimentacion_docente || "Sin observaciones detalladas."}&quot;
                  </p>
                  {tarea_activa.fecha_revision && (
                    <p className="text-[10px] text-rose-700 pt-1 font-medium">
                      Revisado{tarea_activa.docente_revisor ? ` por ${tarea_activa.docente_revisor}` : ""} el {tarea_activa.fecha_revision}
                    </p>
                  )}
                </div>
              )}

              {/* Si ya fue calificada y es becario, visualización de la retroalimentación */}
              {!es_supervisor_o_admin && tarea_activa.estado === "revisado" && tarea_activa.calificacion_100 !== undefined && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-900">Devolución del Docente CETI:</span>
                    <Badge className="bg-emerald-600 text-white font-bold font-mono">
                      {tarea_activa.calificacion_100} / 100 Pts
                    </Badge>
                  </div>
                  <p className="text-emerald-800 italic mt-1">
                    &quot;{tarea_activa.retroalimentacion_docente}&quot;
                  </p>
                  <p className="text-[10px] text-emerald-700 pt-1">
                    Revisado por {tarea_activa.docente_revisor} el {tarea_activa.fecha_revision}
                  </p>
                </div>
              )}
            </DialogBody>

            {/* Pie del Modal */}
            <DialogFooter className="p-4 border-t border-[#E5E7EB] bg-[#F8F9FA] flex justify-between sm:justify-end gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => set_modal_abierto(false)}
                className="h-10 px-4 text-xs border-[#E5E7EB] rounded-full font-bold"
              >
                Cerrar
              </Button>

              {es_supervisor_o_admin ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={guardando_revision}
                    onClick={rechazarYObservarEntrega}
                    className="h-10 px-4 text-xs font-bold rounded-full border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4 text-rose-600" />
                    <span>Rechazar / Observar Tarea</span>
                  </Button>
                  <BotonesAccionEvaluacion
                    tamano="md"
                    mostrar_revisar={false}
                    estado={tarea_activa.estado === "revisado" ? "completado" : "pendiente"}
                    texto_pendiente={
                      guardando_revision ? "Guardando Nota..." : "Calificar y Aprobar"
                    }
                    titulo_pendiente="Asentar calificación y aprobar entrega"
                    alEjecutarPendiente={calificarYRevisarSupervisor}
                    texto_completado={guardando_revision ? "Actualizando..." : "Revisado"}
                    titulo_completado="Tarea ya revisada — clic para guardar cambios en la nota"
                    alHacerClicCompletado={calificarYRevisarSupervisor}
                    cargando={guardando_revision}
                  />
                </div>
              ) : (
                <BotonesAccionEvaluacion
                  tamano="md"
                  mostrar_revisar={false}
                  estado={
                    tarea_activa.estado === "revisado" || tarea_activa.estado === "entregado"
                      ? "completado"
                      : tarea_activa.estado === "observado"
                      ? "observado"
                      : "pendiente"
                  }
                  texto_pendiente={
                    guardando_entrega ? "Enviando Tarea..." : "Entregar Tarea"
                  }
                  titulo_pendiente="Enviar evidencia de tarea a Escuela de Líderes"
                  icono_pendiente="enviar"
                  alEjecutarPendiente={entregarTareaEstudiante}
                  texto_completado={
                    tarea_activa.estado === "revisado" ? "Revisado" : "Entregado"
                  }
                  titulo_completado={
                    tarea_activa.estado === "revisado"
                      ? "Tarea calificada por el docente"
                      : "Entrega registrada — clic para reenviar si actualizaste el archivo"
                  }
                  alHacerClicCompletado={
                    tarea_activa.estado === "entregado" ? entregarTareaEstudiante : undefined
                  }
                  alHacerClicObservado={entregarTareaEstudiante}
                  deshabilitado={!archivo_entrega_nombre}
                  cargando={guardando_entrega}
                />
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {/* ============================================================== */}
      {/* DIÁLOGO MODAL: CARGA MASIVA Y CONTROL DE ENTREGAS (23 BECARIOS) */}
      {/* ============================================================== */}
      {tarea_masiva_activa && (
        <Dialog
          open={modal_masivo_abierto}
          onOpenChange={(abierto) => {
            if (!subiendo_lote_masivo) set_modal_masivo_abierto(abierto);
          }}
        >
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-5xl w-[calc(100%-1.5rem)] max-h-[92vh] flex flex-col p-0 overflow-hidden rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl"
          >
            {/* Cabecera del Modal Masivo */}
            <DialogHeader className="p-5 pb-4 border-b border-[#E5E7EB] bg-[#F8FAFC] shrink-0">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className="bg-[#035683] text-white font-mono text-[10px]">
                      Tarea #{tarea_masiva_activa.numero} · {tarea_masiva_activa.ponderacion}%
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-[#00ABBD]/40 bg-[#00ABBD]/10 text-[#035683] text-[10px] font-bold"
                    >
                      {resumen_entregas_masivas.con_evidencia} / {resumen_entregas_masivas.total} con PDF
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-emerald-300 bg-emerald-50 text-emerald-800 text-[10px] font-bold"
                    >
                      {resumen_entregas_masivas.revisadas} Revisadas
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-amber-300 bg-amber-50 text-amber-800 text-[10px] font-bold"
                    >
                      {resumen_entregas_masivas.pendientes} Pendientes
                    </Badge>
                  </div>
                  <DialogTitle className="font-display text-lg font-bold text-[#035683]">
                    Carga Masiva y Control de Entregas — Tarea #{tarea_masiva_activa.numero}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    {tarea_masiva_activa.titulo} · Suba varios PDFs a la vez con auto-emparejamiento por nombre/C.I. o cargue individualmente por becario.
                  </DialogDescription>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={cargando_entregas_masivas || subiendo_lote_masivo}
                    onClick={() => cargarEntregasTareaMasiva(tarea_masiva_activa.numero)}
                    className="h-8 px-3 text-xs font-bold rounded-xl border-slate-200 text-[#035683] gap-1.5 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${cargando_entregas_masivas ? "animate-spin" : ""}`}
                    />
                    Actualizar
                  </Button>
                </div>
              </div>
            </DialogHeader>

            {/* Cuerpo scrollable */}
            <DialogBody className="p-5 space-y-5 flex-1 overflow-y-auto">
              {/* ZONA 1: CARGA MASIVA MULTI-PDF (DRAG & DROP + COLA EDITABLE) */}
              <div className="rounded-2xl border border-[#007BBE]/25 bg-sky-50/35 p-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-[#035683] uppercase tracking-wider flex items-center gap-1.5">
                      <UploadCloud className="w-4 h-4 text-[#007BBE]" />
                      Zona de Carga Masiva (Multi-PDF con Auto-Emparejamiento)
                    </h4>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Seleccione o arrastre múltiples PDFs/imágenes. El sistema detecta automáticamente al becario por nombre, apellidos o C.I.
                    </p>
                  </div>

                  {cola_archivos_masivos.length > 0 && (
                    <Badge className="bg-[#035683] text-white font-mono text-[10px] self-start sm:self-center">
                      {cola_archivos_masivos.length} archivo(s) en cola
                    </Badge>
                  )}
                </div>

                {/* Área Drag & Drop + Selector múltiple */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!subiendo_lote_masivo) set_arrastrando_archivos(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    set_arrastrando_archivos(false);
                  }}
                  onDrop={manejarSoltarArchivosMasivos}
                  className={`border-2 border-dashed rounded-xl p-5 flex flex-col items-center justify-center text-center gap-2 transition-colors ${
                    arrastrando_archivos
                      ? "border-[#007BBE] bg-[#007BBE]/10"
                      : "border-[#00ABBD]/50 bg-white hover:border-[#007BBE]"
                  }`}
                >
                  <UploadCloud
                    className={`w-7 h-7 ${
                      arrastrando_archivos ? "text-[#035683]" : "text-[#007BBE]"
                    }`}
                  />
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-[#035683]">
                      Arrastre y suelte los archivos PDF aquí o selecciónelos desde su equipo
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      Acepta PDF e imágenes (máx. 25 MB c/u). Ej: &quot;Juan_Perez_Tarea1.pdf&quot; o &quot;1234567_T1.pdf&quot;.
                    </p>
                  </div>
                  <label
                    className={`mt-1 inline-flex items-center gap-1.5 h-8 px-4 rounded-xl text-xs font-bold shadow-2xs transition-colors ${
                      subiendo_lote_masivo
                        ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                        : "bg-[#035683] hover:bg-[#024063] text-white cursor-pointer"
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5 text-[#FFB600]" />
                    <span>Seleccionar múltiples PDFs</span>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,image/*"
                      disabled={subiendo_lote_masivo}
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          agregarArchivosAColaMasiva(e.target.files);
                        }
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Barra de progreso en vivo durante carga masiva */}
                {progreso_lote && subiendo_lote_masivo && (
                  <div className="p-3 rounded-xl bg-white border border-[#007BBE]/30 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-[#035683]">
                      <span className="flex items-center gap-1.5 truncate">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#007BBE] shrink-0" />
                        Subiendo {progreso_lote.actual} de {progreso_lote.total}:{" "}
                        <span className="font-mono text-[11px] text-slate-600 truncate">
                          {progreso_lote.archivo_actual}
                        </span>
                      </span>
                      <span className="font-mono shrink-0 ml-2">
                        {Math.round((progreso_lote.actual / Math.max(1, progreso_lote.total)) * 100)}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#035683] via-[#007BBE] to-[#00ABBD] transition-all duration-300"
                        style={{
                          width: `${Math.round(
                            (progreso_lote.actual / Math.max(1, progreso_lote.total)) * 100
                          )}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
                      <span className="text-emerald-700 font-bold">
                        {progreso_lote.subidos} subidos
                      </span>
                      <span className="text-rose-700 font-bold">
                        {progreso_lote.errores} errores
                      </span>
                    </div>
                  </div>
                )}

                {/* Resumen del último lote ejecutado */}
                {resumen_ultimo_lote && !subiendo_lote_masivo && (
                  <div
                    className={`p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                      resumen_ultimo_lote.errores === 0
                        ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                        : "bg-amber-50 border-amber-300 text-amber-900"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      {resumen_ultimo_lote.errores === 0 ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      )}
                      <span>
                        Resultado del lote: {resumen_ultimo_lote.subidos} subidos,{" "}
                        {resumen_ultimo_lote.errores} errores
                        {resumen_ultimo_lote.calificados > 0
                          ? ` (${resumen_ultimo_lote.calificados} calificados)`
                          : ""}
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        set_cola_archivos_masivos((prev) =>
                          prev.filter((c) => c.estado_subida !== "completado")
                        )
                      }
                      className="h-7 px-2.5 text-[11px] font-bold text-[#035683] hover:bg-white/70 rounded-lg cursor-pointer"
                    >
                      Limpiar completados
                    </Button>
                  </div>
                )}

                {/* Cola editable de archivos seleccionados */}
                {cola_archivos_masivos.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                      {cola_archivos_masivos.map((item) => {
                        const cantidad_para_becario =
                          item.becario_id !== null && item.estado_subida !== "completado"
                            ? conteo_becarios_en_cola.get(item.becario_id) || 0
                            : 0;
                        const es_multi_archivo = cantidad_para_becario > 1;

                        return (
                          <div
                            key={item.id_local}
                            className={`p-2.5 rounded-xl border bg-white grid grid-cols-1 md:grid-cols-12 gap-2 items-center text-xs ${
                              item.estado_subida === "completado"
                                ? "border-emerald-300 bg-emerald-50/40"
                                : item.estado_subida === "error"
                                ? "border-rose-300 bg-rose-50/40"
                                : es_multi_archivo
                                ? "border-sky-300 bg-sky-50/30"
                                : "border-slate-200"
                            }`}
                          >
                            {/* Archivo PDF */}
                            <div className="md:col-span-4 flex items-center gap-2 min-w-0">
                              <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                              <div className="min-w-0">
                                <p
                                  className="font-bold text-slate-800 truncate"
                                  title={item.archivo.name}
                                >
                                  {item.archivo.name}
                                </p>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[10px] font-mono text-muted-foreground">
                                    {item.tamano_legible}
                                  </span>
                                  {item.estado_subida === "completado" && (
                                    <Badge className="bg-emerald-600 text-white text-[9px] px-1.5 py-0">
                                      Subido
                                    </Badge>
                                  )}
                                  {item.estado_subida === "subiendo" && (
                                    <Badge className="bg-[#007BBE] text-white text-[9px] px-1.5 py-0">
                                      Subiendo...
                                    </Badge>
                                  )}
                                  {item.estado_subida === "error" && (
                                    <Badge className="bg-rose-600 text-white text-[9px] px-1.5 py-0">
                                      Error
                                    </Badge>
                                  )}
                                  {item.estado_subida === "pendiente" && item.auto_detectado && (
                                    <Badge
                                      variant="outline"
                                      className="border-emerald-300 bg-emerald-50 text-emerald-700 text-[9px] px-1.5 py-0"
                                    >
                                      Auto-detectado
                                    </Badge>
                                  )}
                                  {es_multi_archivo && (
                                    <Badge
                                      variant="outline"
                                      className="border-sky-400 bg-sky-50 text-[#035683] text-[9px] px-1.5 py-0"
                                    >
                                      Multi-PDF ({cantidad_para_becario})
                                    </Badge>
                                  )}
                                </div>
                                {item.mensaje_error && (
                                  <p className="text-[10px] text-rose-700 mt-0.5 line-clamp-1">
                                    {item.mensaje_error}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Selector de Becario */}
                            <div className="md:col-span-5">
                              <Select
                                disabled={
                                  subiendo_lote_masivo ||
                                  item.estado_subida === "completado"
                                }
                                value={
                                  item.becario_id !== null
                                    ? String(item.becario_id)
                                    : "__sin_asignar__"
                                }
                                onValueChange={(val: string | null) => {
                                  const nuevo_id =
                                    val && val !== "__sin_asignar__" ? Number(val) : null;
                                  set_cola_archivos_masivos((prev) =>
                                    prev.map((c) =>
                                      c.id_local === item.id_local
                                        ? {
                                            ...c,
                                            becario_id: nuevo_id,
                                            auto_detectado: false,
                                            estado_subida:
                                              c.estado_subida === "error"
                                                ? "pendiente"
                                                : c.estado_subida,
                                          }
                                        : c
                                    )
                                  );
                                }}
                              >
                                <SelectTrigger
                                  className={`h-8 text-xs rounded-lg ${
                                    item.becario_id === null
                                      ? "border-amber-400 bg-amber-50/50 text-amber-900 font-semibold"
                                      : "border-slate-200 font-semibold text-[#035683]"
                                  }`}
                                >
                                  <SelectValue placeholder="Elegir becario..." />
                                </SelectTrigger>
                                <SelectContent className="rounded-xl border-[#E5E7EB] max-h-64">
                                  <SelectItem
                                    value="__sin_asignar__"
                                    className="text-xs text-amber-700 font-semibold"
                                  >
                                    — Elegir becario —
                                  </SelectItem>
                                  {entregas_masivas.map((b) => (
                                    <SelectItem
                                      key={b.becario_id}
                                      value={String(b.becario_id)}
                                      className="text-xs"
                                    >
                                      {b.nombre_completo}
                                      {b.ci ? ` · CI ${b.ci}` : ""}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            {/* Nota opcional 0-100 */}
                            <div className="md:col-span-2">
                              <Input
                                type="number"
                                min={0}
                                max={100}
                                disabled={
                                  subiendo_lote_masivo ||
                                  item.estado_subida === "completado"
                                }
                                value={item.nota_100}
                                onChange={(e) => {
                                  const valor = e.target.value;
                                  set_cola_archivos_masivos((prev) =>
                                    prev.map((c) =>
                                      c.id_local === item.id_local
                                        ? { ...c, nota_100: valor }
                                        : c
                                    )
                                  );
                                }}
                                placeholder="Nota (0-100)"
                                className="h-8 text-xs font-mono text-center rounded-lg border-slate-200"
                              />
                            </div>

                            {/* Quitar de la cola */}
                            <div className="md:col-span-1 flex justify-end">
                              <button
                                type="button"
                                disabled={subiendo_lote_masivo}
                                onClick={() =>
                                  set_cola_archivos_masivos((prev) =>
                                    prev.filter((c) => c.id_local !== item.id_local)
                                  )
                                }
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg disabled:opacity-40 cursor-pointer"
                                title="Quitar archivo de la cola"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Botonera de acción del lote */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sky-200/70">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={subiendo_lote_masivo}
                        onClick={() => {
                          set_cola_archivos_masivos([]);
                          set_resumen_ultimo_lote(null);
                        }}
                        className="h-8 px-3 text-xs font-bold text-slate-600 border-slate-300 rounded-xl cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                        Vaciar cola
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        disabled={subiendo_lote_masivo || cantidad_cola_lista === 0}
                        onClick={ejecutarCargaMasivaEnLote}
                        className="h-9 px-5 bg-[#035683] hover:bg-[#024063] text-white font-bold text-xs rounded-xl gap-1.5 shadow-sm cursor-pointer"
                      >
                        {subiendo_lote_masivo ? (
                          <Loader2 className="w-4 h-4 animate-spin text-[#FFB600]" />
                        ) : (
                          <UploadCloud className="w-4 h-4 text-[#FFB600]" />
                        )}
                        {subiendo_lote_masivo
                          ? "Subiendo lote..."
                          : `Subir ${cantidad_cola_lista} PDF${
                              cantidad_cola_lista === 1 ? "" : "s"
                            } en lote`}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* ZONA 2: TABLA DE CONTROL DE LOS 23 BECARIOS */}
              <div className="space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    {(
                      [
                        { id: "todos", etiqueta: `Todos (${resumen_entregas_masivas.total})` },
                        {
                          id: "pendiente",
                          etiqueta: `Pendientes (${resumen_entregas_masivas.pendientes})`,
                        },
                        {
                          id: "entregado",
                          etiqueta: `Entregadas (${resumen_entregas_masivas.entregadas})`,
                        },
                        {
                          id: "revisado",
                          etiqueta: `Revisadas (${resumen_entregas_masivas.revisadas})`,
                        },
                        {
                          id: "observado",
                          etiqueta: `Observadas (${resumen_entregas_masivas.observadas})`,
                        },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => set_filtro_estado_masivo(tab.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          filtro_estado_masivo === tab.id
                            ? "bg-[#035683] text-white shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {tab.etiqueta}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full md:w-64">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <Input
                      type="text"
                      value={busqueda_masiva}
                      onChange={(e) => set_busqueda_masiva(e.target.value)}
                      placeholder="Filtrar becario, C.I. o archivo..."
                      className="h-8 pl-8 text-xs rounded-xl border-slate-200"
                    />
                  </div>
                </div>

                {/* Tabla responsiva de entregas */}
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                  {cargando_entregas_masivas ? (
                    <div className="p-10 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="w-6 h-6 animate-spin text-[#007BBE]" />
                      <span>Cargando nómina de becarios y estado de entregas...</span>
                    </div>
                  ) : entregas_masivas_filtradas.length === 0 ? (
                    <div className="p-8 text-center text-xs text-muted-foreground">
                      No se encontraron becarios con el filtro seleccionado.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider font-bold text-[#035683]">
                            <th className="py-2.5 px-3">Becario</th>
                            <th className="py-2.5 px-3">Estado</th>
                            <th className="py-2.5 px-3">Evidencia PDF</th>
                            <th className="py-2.5 px-3 text-center">Nota (/100)</th>
                            <th className="py-2.5 px-3 text-right">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {entregas_masivas_filtradas.map((fila) => {
                            const archivos_fila = fila.archivos_evidencia;
                            const tiene_pdf = archivos_fila.length > 0;
                            const esta_subiendo_fila =
                              subiendo_becario_fila_id === fila.becario_id;

                            return (
                              <tr
                                key={fila.becario_id}
                                className="hover:bg-slate-50/80 transition-colors"
                              >
                                {/* Becario */}
                                <td className="py-2.5 px-3">
                                  <div className="font-bold text-[#035683]">
                                    {fila.nombre_completo}
                                  </div>
                                  <div className="text-[10px] text-muted-foreground font-mono">
                                    {fila.ci ? `CI: ${fila.ci}` : `ID #${fila.becario_id}`}
                                    {fila.carrera ? ` · ${fila.carrera}` : ""}
                                  </div>
                                </td>

                                {/* Estado */}
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  {fila.estado === "revisado" ? (
                                    <Badge className="bg-emerald-600 text-white text-[10px] font-bold gap-1">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Revisada
                                    </Badge>
                                  ) : fila.estado === "entregado" ? (
                                    <Badge className="bg-[#00ABBD] text-[#035683] text-[10px] font-bold gap-1">
                                      <Clock className="w-3 h-3" />
                                      Entregada
                                    </Badge>
                                  ) : fila.estado === "observado" ? (
                                    <Badge
                                      variant="outline"
                                      className="border-rose-400 bg-rose-50 text-rose-700 text-[10px] font-bold"
                                    >
                                      Observada
                                    </Badge>
                                  ) : (
                                    <Badge
                                      variant="outline"
                                      className="border-amber-400 bg-amber-50 text-amber-800 text-[10px]"
                                    >
                                      Pendiente
                                    </Badge>
                                  )}
                                </td>

                                {/* Evidencias PDF (múltiples archivos con ver y borrar individual) */}
                                <td className="py-2.5 px-3 max-w-[280px]">
                                  {tiene_pdf ? (
                                    <div className="space-y-1.5">
                                      {archivos_fila.map((arch, idx_arch) => (
                                        <div
                                          key={arch.id || `${arch.url}-${idx_arch}`}
                                          className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200/80"
                                        >
                                          <button
                                            type="button"
                                            onClick={() =>
                                              visor_archivo.abrirVisor({
                                                url: arch.url,
                                                titulo: `Tarea #${tarea_masiva_activa.numero} — ${fila.nombre_completo}`,
                                                nombre_archivo:
                                                  arch.nombre ||
                                                  `Tarea_${tarea_masiva_activa.numero}_${fila.nombre_completo}.pdf`,
                                                subtitulo: tarea_masiva_activa.titulo,
                                              })
                                            }
                                            className="flex items-center gap-1.5 min-w-0 text-left hover:text-[#007BBE] cursor-pointer"
                                            title={`Ver "${arch.nombre}"`}
                                          >
                                            <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                            <div className="min-w-0">
                                              <p className="font-semibold text-slate-700 truncate max-w-[165px]">
                                                {arch.nombre || "Evidencia.pdf"}
                                              </p>
                                              <p
                                                className="text-[10px] text-muted-foreground font-mono flex items-center gap-1 flex-wrap"
                                                title={formatearFechaHoraCompletaBolivia(
                                                  arch.fecha_subida || fila.fecha_entrega
                                                )}
                                              >
                                                <span>{arch.tamano || "PDF"}</span>
                                                {(arch.fecha_subida || fila.fecha_entrega) && (
                                                  <span className="inline-flex items-center gap-0.5 text-[#035683] font-semibold">
                                                    · <Clock className="w-2.5 h-2.5 shrink-0" />
                                                    {formatearFechaHoraDocumentoBolivia(
                                                      arch.fecha_subida || fila.fecha_entrega
                                                    )}
                                                  </span>
                                                )}
                                              </p>
                                            </div>
                                          </button>

                                          <div className="flex items-center gap-1 shrink-0">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                visor_archivo.abrirVisor({
                                                  url: arch.url,
                                                  titulo: `Tarea #${tarea_masiva_activa.numero} — ${fila.nombre_completo}`,
                                                  nombre_archivo:
                                                    arch.nombre ||
                                                    `Tarea_${tarea_masiva_activa.numero}_${fila.nombre_completo}.pdf`,
                                                  subtitulo: tarea_masiva_activa.titulo,
                                                })
                                              }
                                              className="p-1 text-[#035683] hover:bg-[#035683]/10 rounded-md cursor-pointer"
                                              title={`Visualizar "${arch.nombre}"`}
                                              aria-label={`Visualizar ${arch.nombre}`}
                                            >
                                              <Eye className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              disabled={eliminando_pdf_classroom || subiendo_lote_masivo}
                                              onClick={() =>
                                                set_eliminacion_pdf_pendiente({
                                                  tipo: "uno",
                                                  tarea_numero: tarea_masiva_activa.numero,
                                                  becario_id: fila.becario_id,
                                                  becario_nombre: fila.nombre_completo,
                                                  archivo_id: arch.id,
                                                  archivo_url: arch.url,
                                                  archivo_nombre: arch.nombre,
                                                })
                                              }
                                              className="p-1 text-rose-600 hover:bg-rose-50 hover:text-rose-700 rounded-md disabled:opacity-40 cursor-pointer"
                                              title={`Borrar "${arch.nombre}"`}
                                              aria-label={`Borrar ${arch.nombre}`}
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-slate-400 italic">
                                      Sin archivos
                                    </span>
                                  )}
                                </td>

                                {/* Nota (/100) */}
                                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                  {fila.calificacion_100 !== null ? (
                                    <Badge className="bg-emerald-50 text-emerald-800 border border-emerald-300 font-mono text-[11px] font-bold">
                                      {fila.calificacion_100}/100
                                    </Badge>
                                  ) : (
                                    <span className="text-slate-400 font-mono">—</span>
                                  )}
                                </td>

                                {/* Acciones */}
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <label
                                      className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                                        esta_subiendo_fila || subiendo_lote_masivo
                                          ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                                          : tiene_pdf
                                          ? "bg-sky-50 hover:bg-sky-100 text-[#035683] border border-[#007BBE]/30 cursor-pointer"
                                          : "bg-[#007BBE] hover:bg-[#035683] text-white cursor-pointer"
                                      }`}
                                      title="Seleccione uno o varios archivos PDF/imagen para este becario"
                                    >
                                      {esta_subiendo_fila ? (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <Upload className="w-3 h-3" />
                                      )}
                                      <span>
                                        {esta_subiendo_fila
                                          ? progreso_fila_subida &&
                                            progreso_fila_subida.becario_id === fila.becario_id
                                            ? `${progreso_fila_subida.actual}/${progreso_fila_subida.total} (${progreso_fila_subida.porcentaje}%)`
                                            : "Subiendo..."
                                          : tiene_pdf
                                          ? "Añadir PDF(s)"
                                          : "Subir PDF(s)"}
                                      </span>
                                      <input
                                        type="file"
                                        multiple
                                        accept=".pdf,image/*"
                                        disabled={esta_subiendo_fila || subiendo_lote_masivo}
                                        onChange={(e) => {
                                          if (e.target.files && e.target.files.length > 0) {
                                            subirPdfIndividualEnFilaMasiva(
                                              fila,
                                              e.target.files
                                            );
                                          }
                                          e.target.value = "";
                                        }}
                                        className="hidden"
                                      />
                                    </label>

                                    {tiene_pdf && (
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={eliminando_pdf_classroom || subiendo_lote_masivo}
                                        onClick={() =>
                                          set_eliminacion_pdf_pendiente({
                                            tipo: "todos",
                                            tarea_numero: tarea_masiva_activa.numero,
                                            becario_id: fila.becario_id,
                                            becario_nombre: fila.nombre_completo,
                                            cantidad_archivos: archivos_fila.length,
                                          })
                                        }
                                        className="h-7 px-2 text-[11px] font-bold text-rose-600 border-rose-200 bg-rose-50/60 hover:bg-rose-100 hover:text-rose-700 rounded-lg gap-1 cursor-pointer"
                                        title={
                                          archivos_fila.length > 1
                                            ? `Borrar los ${archivos_fila.length} PDFs subidos de ${fila.nombre_completo}`
                                            : `Borrar el PDF subido de ${fila.nombre_completo}`
                                        }
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        <span>{archivos_fila.length > 1 ? "Borrar todos" : "Borrar"}</span>
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </DialogBody>

            {/* Pie del Modal Masivo */}
            <DialogFooter className="p-4 border-t border-[#E5E7EB] bg-[#F8FAFC] flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-muted-foreground">
                Los documentos subidos se almacenan en Cloudflare R2 y se sincronizan automáticamente con la APK del becario.
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={subiendo_lote_masivo}
                onClick={() => set_modal_masivo_abierto(false)}
                className="h-9 px-4 text-xs font-bold border-[#E5E7EB] rounded-xl cursor-pointer"
              >
                Cerrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <AlertDialog
        open={Boolean(eliminacion_pdf_pendiente)}
        onOpenChange={(abierto) => {
          if (!abierto && !eliminando_pdf_classroom) {
            set_eliminacion_pdf_pendiente(null);
          }
        }}
      >
        <AlertDialogContent className="sm:max-w-[460px] p-6 bg-white rounded-2xl border-[#E5E7EB]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold text-rose-700 flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-rose-600 shrink-0" />
              {eliminacion_pdf_pendiente?.tipo === "uno"
                ? "¿Borrar este archivo PDF?"
                : "¿Borrar todos los PDFs de esta tarea?"}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-600">
              {eliminacion_pdf_pendiente?.tipo === "uno" ? (
                <>
                  Se eliminará permanentemente{" "}
                  <strong className="text-[#035683]">
                    {eliminacion_pdf_pendiente.archivo_nombre || "el archivo"}
                  </strong>{" "}
                  de <strong>{eliminacion_pdf_pendiente.becario_nombre}</strong> (Tarea #
                  {eliminacion_pdf_pendiente.tarea_numero}) en la base de datos y en Cloudflare R2.
                </>
              ) : (
                <>
                  Se eliminarán los{" "}
                  <strong>{eliminacion_pdf_pendiente?.cantidad_archivos || 1} archivo(s) PDF</strong>{" "}
                  de <strong>{eliminacion_pdf_pendiente?.becario_nombre}</strong> en la Tarea #
                  {eliminacion_pdf_pendiente?.tarea_numero} y volverá a estado pendiente para poder subir nuevamente.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="pt-2">
            <AlertDialogCancel disabled={eliminando_pdf_classroom}>
              Cancelar
            </AlertDialogCancel>
            <Button
              type="button"
              disabled={eliminando_pdf_classroom}
              onClick={ejecutarEliminacionPdfClassroom}
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl gap-1.5 cursor-pointer"
            >
              {eliminando_pdf_classroom ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>
                {eliminando_pdf_classroom
                  ? "Eliminando..."
                  : eliminacion_pdf_pendiente?.tipo === "uno"
                  ? "Sí, borrar PDF"
                  : "Sí, borrar todos"}
              </span>
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ModalVisorArchivoEstandar {...visor_archivo.modal_props} />
    </div>
  );
}
