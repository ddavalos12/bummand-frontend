"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Award,
  CheckCircle,
  FileText,
  Upload,
  Printer,
  Loader2,
  ShieldCheck,
  AlertCircle,
  UserCheck,
  Calendar,
  Sparkles,
  CheckCircle2,
  BookOpen,
  HeartHandshake,
  CalendarPlus,
  QrCode,
  GraduationCap,
  Users,
  Settings,
  AlertTriangle,
  PenTool,
  RotateCcw,
  Check,
  Table2,
  Building2,
  Eye,
  SlidersHorizontal,
  Layers,
  Scale,
  FileSpreadsheet,
  Download,
  Trash2,
  Search,
  Plus,
  Pencil,
  Phone,
  Mail,
  MapPin,
  ExternalLink,
  FileUp,
  FileCheck,
  Info,
  Clock,
  Lock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogTrigger,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { usarAutenticacion } from "@/contextos/autenticacion-contexto";
import { useConfirmacionDialogo } from "@/hooks/useConfirmacionDialogo";
import {
  esAdministradorAutenticado,
  esMentorAutenticado,
  usarBecariosDesignadosMentor,
} from "@/lib/filtro-mentor";
import { InsigniaBecariosDesignados } from "@/components/ui/insignia-becarios-designados";
import { clienteApi } from "@/lib/cliente-api";
import {
  ModalVisorArchivoEstandar,
  useVisorArchivoEstandar,
} from "@/components/comunes/visor-archivo-estandar";
import { toast } from "sonner";
import { CriteriosEvaluacionTabla } from "./criterios-evaluacion-tabla";
import { SabanaConsolidadoSemestral } from "./sabana-consolidado-semestral";
import { FormularioF03 } from "./formulario-f03";
import { EvaluacionSocioeconomicaVista } from "./evaluacion-socioeconomica-vista";
import { FormularioCargaNotasEstudiante } from "./formulario-carga-notas-estudiante";
import { BandejaPreEvaluacionSupervisor } from "./bandeja-pre-evaluacion-supervisor";
import { BandejaConvalidacionAdministracion } from "./bandeja-convalidacion-administracion";
import { FormularioMentorModal, EvaluacionInicialMentor } from "./formulario-mentor-modal";
import { EscuelaLideresClassroom } from "./escuela-lideres-classroom";
import { BotonesAccionEvaluacion } from "./botones-accion-evaluacion";
import {
  PREGUNTAS_MENTOR_ESCALA,
  PREGUNTAS_ABIERTAS_MENTOR,
  PREGUNTAS_BIENESTAR_INICIALES,
  RANGOS_APROBACION_OFICIALES,
  CRITERIOS_EVALUACION_OFICIALES,
  BecarioEvaluacionSemestral,
} from "./evaluaciones-datos-semestre";

export interface PeriodoSemestral {
  id: "s2";
  titulo: string;
  subtitulo: string;
  rango: string;
  habilitado: boolean;
}

export interface ModuloPonderado {
  id: number;
  clave: "liderazgo" | "academica" | "mentor" | "practicas" | "socioeconomica";
  nombre: string;
  evaluador_rol: string;
  ponderacion_porcentaje: number;
  descripcion: string;
}

const MODULOS_OFICIALES: ModuloPonderado[] = [
  {
    id: 1,
    clave: "liderazgo",
    nombre: "1. Iglesia (Formulario Pastoral F-03)",
    evaluador_rol: "Pastor de la Congregación Local",
    ponderacion_porcentaje: 20,
    descripcion: "Evaluación ministerial de comunión, liderazgo, discipulado y testimonio.",
  },
  {
    id: 2,
    clave: "academica",
    nombre: "2. Académica (Récord & Historial, Meta ≥ 75 Pts)",
    evaluador_rol: "Kárdex Universitario y Tutor",
    ponderacion_porcentaje: 20,
    descripcion: "Certificado oficial de calificaciones. Cumplimiento contractual institucional.",
  },
  {
    id: 3,
    clave: "mentor",
    nombre: "3. Mentor vía QR (21 Preguntas)",
    evaluador_rol: "Mentor Diaconía en Terreno",
    ponderacion_porcentaje: 20,
    descripcion: "18 reactivos en escala 1-10 más 3 preguntas abiertas de desempeño laboral.",
  },
  {
    id: 4,
    clave: "practicas",
    nombre: "4. Escuela de Líderes (Viernes y 12 Tareas CETI)",
    evaluador_rol: "Coordinación CETI / Asistencia",
    ponderacion_porcentaje: 20,
    descripcion: "12 tareas teológicas y registro de asistencia presencial a los encuentros.",
  },
  {
    id: 5,
    clave: "socioeconomica",
    nombre: "5. Socioeconómica (Bienestar Universitario 26P)",
    evaluador_rol: "Trabajo Social",
    ponderacion_porcentaje: 20,
    descripcion: "Diagnóstico socioeconómico y de bienestar estudiantil de 26 preguntas.",
  },
];

export interface DocumentoAcademicoSemestral {
  id: number;
  becario_id: number;
  becario_nombre: string;
  carrera: string;
  universidad: string;
  periodo: string;
  promedio_semestral: number;
  record_archivo_nombre: string;
  record_archivo_url?: string;
  record_archivo_tamano?: string;
  historial_archivo_nombre: string;
  historial_archivo_url?: string;
  historial_archivo_tamano?: string;
  estado: "convalidado" | "en_revision" | "observado";
  fecha_recepcion: string;
}

const DOCUMENTOS_ACADEMICOS_INICIALES: DocumentoAcademicoSemestral[] = [];

export interface BecarioAsignadoMentor {
  id: number;
  nombre: string;
  carrera: string;
  universidad: string;
  unidad_agencia: string;
  estado: "pendiente" | "evaluado" | "aprobado";
  nota_final_20?: number;
  fecha_evaluacion?: string;
  fecha_aprobacion?: string;
  aprobado_por?: string;
  token_qr?: string;
  evaluacion_datos?: EvaluacionInicialMentor;
}

const BECARIOS_ASIGNADOS_MENTOR_INICIALES: BecarioAsignadoMentor[] = [];

interface EvaluacionesVistaProps {
  pestaña_inicial?: string;
}

export function EvaluacionesVista({ pestaña_inicial = "consolidado" }: EvaluacionesVistaProps) {
  const { usuario } = usarAutenticacion();
  const { es_mentor, becarios_designados, filtrarPorMentor } =
    usarBecariosDesignadosMentor();
  const es_admin = esAdministradorAutenticado(usuario);
  const es_supervisor = esMentorAutenticado(usuario) || (!es_admin && usuario?.rol !== "becario" && Boolean(usuario));

  const [pestaña_activa, set_pestaña_activa] = useState<string>(() => {
    if (es_supervisor && !es_admin && (!pestaña_inicial || pestaña_inicial === "consolidado")) {
      return "mentor";
    }
    return pestaña_inicial || "consolidado";
  });
  const [sub_pestana_academica, set_sub_pestana_academica] = useState<
    "estudiante" | "supervisor" | "administracion"
  >(es_admin ? "administracion" : "estudiante");

  useEffect(() => {
    if (pestaña_inicial && pestaña_inicial !== "consolidado") {
      set_pestaña_activa(pestaña_inicial);
    } else if (es_supervisor && !es_admin) {
      set_pestaña_activa("mentor");
    }
  }, [pestaña_inicial, es_supervisor, es_admin]);

  // Periodos Semestrales
  const [periodos, set_periodos] = useState<PeriodoSemestral[]>([
    {
      id: "s2",
      titulo: "Semestre II · 2026",
      subtitulo: "Periodo actual — julio a diciembre",
      rango: "Julio – Diciembre 2026",
      habilitado: true,
    },
  ]);
  const [periodo_activo, set_periodo_activo] = useState<"s2">("s2");

  // Ponderaciones oficiales (Base 20% adaptable)
  const [modulos, set_modulos] = useState<ModuloPonderado[]>(MODULOS_OFICIALES);
  const [panel_ponderacion_abierto, set_panel_ponderacion_abierto] = useState<boolean>(false);
  const [ponderacion_temporal, set_ponderacion_temporal] = useState<Record<string, number>>({
    liderazgo: 20,
    academica: 20,
    mentor: 20,
    practicas: 20,
    socioeconomica: 20,
  });

  // Convalidación de Acta en Sistema
  const [acta_convalidada, set_acta_convalidada] = useState<boolean>(false);

  // Estados para Diálogos Modales de Vista Previa (Preview)
  const [modal_preview_f03_abierto, set_modal_preview_f03_abierto] = useState<boolean>(false);
  const [modal_preview_academica_abierto, set_modal_preview_academica_abierto] = useState<boolean>(false);
  const [modal_preview_mentor_abierto, set_modal_preview_mentor_abierto] = useState<boolean>(false);
  const [modal_preview_lideres_abierto, set_modal_preview_lideres_abierto] = useState<boolean>(false);
  const [modal_preview_socioeconomica_abierto, set_modal_preview_socioeconomica_abierto] = useState<boolean>(false);
  const [modal_qr_mentor_abierto, set_modal_qr_mentor_abierto] = useState<boolean>(false);

  // TAREA-02: Estados para Evaluación de Supervisor (Módulo 3) desde su propio perfil web
  const [modal_modo_lectura, set_modal_modo_lectura] = useState<boolean>(false);
  const [becarios_asignados_modulo3, set_becarios_asignados_modulo3] = useState<BecarioAsignadoMentor[]>([]);
  const [modal_formulario_mentor_abierto, set_modal_formulario_mentor_abierto] = useState<boolean>(false);
  const [becario_mentor_seleccionado, set_becario_mentor_seleccionado] = useState<BecarioAsignadoMentor | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem("bumand_modulo3_becarios_asignados");
      } catch {}
    }
  }, []);

  const manejarAprobarEvaluacion = (becario_id: number) => {
    set_becarios_asignados_modulo3((prev) =>
      prev.map((b) => {
        if (b.id === becario_id) {
          const hoy = new Date().toISOString().substring(0, 10);
          return {
            ...b,
            estado: "aprobado",
            fecha_aprobacion: hoy,
            aprobado_por: "Administración Central BUMAND",
          };
        }
        return b;
      })
    );

    const bec = becarios_asignados_modulo3.find((b) => b.id === becario_id);
    toast.success("Evaluación de Módulo 3 Aprobada", {
      description: `La calificación de ${bec?.nombre || "el becario"} (${bec?.nota_final_20 || 20}/20 pts) ha sido convalidada oficialmente por Administración.`,
    });
  };

  useEffect(() => {
    async function cargarBecariosAsignadosModulo3() {
      try {
        const respuesta = await clienteApi.get<any[]>(
          "/api/evaluaciones/modulo-3/becarios-asignados"
        );
        if (Array.isArray(respuesta)) {
          const normalizados: BecarioAsignadoMentor[] = respuesta.map((item) => ({
            id: Number(item.becario_id ?? item.id),
            nombre: item.nombre || `Becario #${item.becario_id ?? item.id}`,
            carrera: item.carrera || "Universitaria",
            universidad: item.universidad || "Sin especificar",
            unidad_agencia:
              item.unidad_agencia ||
              item.datos_formulario?.unidad_agencia ||
              "Oficina Central Diaconía IFD - El Alto",
            estado:
              item.estado === "aprobado" || item.estado === "evaluado" || item.evaluado
                ? item.estado === "aprobado"
                  ? "aprobado"
                  : "evaluado"
                : "pendiente",
            nota_final_20:
              item.nota_final_20 !== undefined
                ? item.nota_final_20
                : item.puntaje !== null && item.puntaje !== undefined
                ? Number(item.puntaje)
                : undefined,
            fecha_evaluacion: item.fecha_evaluacion
              ? String(item.fecha_evaluacion).substring(0, 10)
              : undefined,
            token_qr: item.token_qr || item.token || undefined,
            evaluacion_datos: item.evaluacion_datos || item.datos_formulario || undefined,
          }));
          set_becarios_asignados_modulo3(normalizados);
        }
      } catch (_e) {
        set_becarios_asignados_modulo3([]);
      }
    }
    cargarBecariosAsignadosModulo3();
  }, []);

  // Estados de Carga y Recepción Activa de Documentos Académicos
  const [documentos_academicos, set_documentos_academicos] = useState<DocumentoAcademicoSemestral[]>(DOCUMENTOS_ACADEMICOS_INICIALES);
  const [modal_carga_academica_abierto, set_modal_carga_academica_abierto] = useState<boolean>(false);
  const becarios_semestre_disponibles = useMemo(
    () =>
      becarios_asignados_modulo3.map((b) => ({
        id: b.id,
        nombre_completo: b.nombre,
        ci: "",
        universidad: b.universidad,
        carrera: b.carrera,
      })),
    [becarios_asignados_modulo3]
  );

  const becarios_asignados_modulo3_filtrados = useMemo(
    () => filtrarPorMentor(becarios_asignados_modulo3),
    [becarios_asignados_modulo3, filtrarPorMentor]
  );

  const [becario_carga_id, set_becario_carga_id] = useState<number>(1);

  useEffect(() => {
    if (
      becarios_semestre_disponibles.length > 0 &&
      !becarios_semestre_disponibles.some((b) => b.id === becario_carga_id)
    ) {
      set_becario_carga_id(becarios_semestre_disponibles[0].id);
    }
  }, [becarios_semestre_disponibles, becario_carga_id]);
  const [promedio_carga, set_promedio_carga] = useState<string>("");
  const [archivo_record_nombre, set_archivo_record_nombre] = useState<string>("");
  const [archivo_record_url, set_archivo_record_url] = useState<string>("");
  const [archivo_record_tamano, set_archivo_record_tamano] = useState<string>("");
  const [archivo_historial_nombre, set_archivo_historial_nombre] = useState<string>("");
  const [archivo_historial_url, set_archivo_historial_url] = useState<string>("");
  const [archivo_historial_tamano, set_archivo_historial_tamano] = useState<string>("");
  const [subiendo_documentos, set_subiendo_documentos] = useState<boolean>(false);

  // Modal Visor Estándar de Archivos (PDF, Imágenes y Otros sin nuevas pestañas)
  const visor_archivo = useVisorArchivoEstandar();
  const [conteo_documentos_academicos_api, set_conteo_documentos_academicos_api] =
    useState<number>(0);

  const manejarSubirRecord = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast.error("Archivo demasiado pesado", { description: "El documento no debe exceder 15 MB." });
      return;
    }
    const tamano = file.size > 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : `${(file.size / 1024).toFixed(0)} KB`;
    set_archivo_record_nombre(file.name);
    set_archivo_record_tamano(tamano);

    const reader = new FileReader();
    reader.onload = () => {
      set_archivo_record_url(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const manejarSubirHistorial = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast.error("Archivo demasiado pesado", { description: "El documento no debe exceder 15 MB." });
      return;
    }
    const tamano = file.size > 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : `${(file.size / 1024).toFixed(0)} KB`;
    set_archivo_historial_nombre(file.name);
    set_archivo_historial_tamano(tamano);

    const reader = new FileReader();
    reader.onload = () => {
      set_archivo_historial_url(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const manejarEnviarConvalidacionAcademica = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!archivo_record_nombre && !archivo_record_url) {
      toast.error("Récord Académico obligatorio", {
        description: "Debe adjuntar el Récord Académico del semestre en PDF o imagen.",
      });
      return;
    }

    if (!archivo_historial_nombre && !archivo_historial_url) {
      toast.error("Historial Académico obligatorio", {
        description: "Debe adjuntar el Historial Académico / Kárdex legalizado en PDF o imagen.",
      });
      return;
    }

    const promedio_num = parseFloat(promedio_carga);
    if (isNaN(promedio_num) || promedio_num < 0 || promedio_num > 100) {
      toast.error("Promedio inválido", { description: "Ingrese un promedio numérico válido entre 0 y 100 pts." });
      return;
    }

    set_subiendo_documentos(true);

    const becario_sel =
      becarios_semestre_disponibles.find((b) => b.id === becario_carga_id) ||
      becarios_semestre_disponibles[0];
    if (!becario_sel) {
      set_subiendo_documentos(false);
      toast.error("Seleccione un becario válido de la nómina.");
      return;
    }

    try {
      await clienteApi.post("/api/evaluaciones/receptor/academica", {
        becario_id: becario_sel.id,
        periodo_id: 2,
        promedio_academico: promedio_num,
        archivo_record_academico: archivo_record_nombre,
        archivo_historial_academico: archivo_historial_nombre,
      });
    } catch {
      set_subiendo_documentos(false);
      toast.error("No se pudo registrar la documentación académica en el servidor.");
      return;
    }

    const nuevo_doc: DocumentoAcademicoSemestral = {
      id: Date.now(),
      becario_id: becario_sel.id,
      becario_nombre: becario_sel.nombre_completo,
      carrera: becario_sel.carrera,
      universidad: becario_sel.universidad,
      periodo: "Semestre II - 2026",
      promedio_semestral: promedio_num,
      record_archivo_nombre: archivo_record_nombre,
      record_archivo_url: archivo_record_url,
      record_archivo_tamano: archivo_record_tamano,
      historial_archivo_nombre: archivo_historial_nombre,
      historial_archivo_url: archivo_historial_url,
      historial_archivo_tamano: archivo_historial_tamano,
      estado: promedio_num >= 75 ? "convalidado" : "observado",
      fecha_recepcion: new Date().toISOString().split("T")[0],
    };

    set_documentos_academicos((prev) => [nuevo_doc, ...prev.filter((d) => d.becario_id !== becario_sel.id)]);
    set_subiendo_documentos(false);
    set_modal_carga_academica_abierto(false);

    // Resetear formulario
    set_archivo_record_nombre("");
    set_archivo_record_url("");
    set_archivo_record_tamano("");
    set_archivo_historial_nombre("");
    set_archivo_historial_url("");
    set_archivo_historial_tamano("");

    toast.success("Documentación académica recibida exitosamente", {
      description: `Récord e Historial de ${becario_sel.nombre_completo} vinculados con promedio de ${promedio_num} pts.`,
    });
  };

  // Modal para inspeccionar expediente de un becario de la sábana
  const [becario_inspeccionado, set_becario_inspeccionado] = useState<BecarioEvaluacionSemestral | null>(null);

  // Modal apertura de nuevo semestre
  const [modal_nuevo_semestre_abierto, set_modal_nuevo_semestre_abierto] = useState(false);
  const [nuevo_titulo, set_nuevo_titulo] = useState("Semestre I · 2027");
  const [nuevo_subtitulo, set_nuevo_subtitulo] = useState("Apertura institucional 2027");
  const [nuevo_rango, set_nuevo_rango] = useState("Enero – Junio 2027");

  // ==============================================================
  // ESTADOS OFICIALES PARA MÓDULO 1 (IGLESIA F-03) Y DIRECTORIO
  // ==============================================================
  interface BecarioF03Item {
    becario_id: number;
    periodo_id?: number | null;
    nombre: string;
    ci: string;
    evaluacion_id?: number | null;
    puntaje?: number | null;
    estado: string;
    convalidado?: boolean;
    iglesia_nombre?: string | null;
    iglesia_direccion?: string | null;
    pastor_nombre?: string | null;
    pastor_correo?: string | null;
    pastor_celular?: string | null;
    campos_formulario?: Record<string, unknown> | null;
    archivo_pdf?: string | null;
    documento_firmado?: {
      url: string;
      nombre: string;
      mime_type?: string;
      tamano?: string;
      fecha_subida?: string | null;
    } | null;
    fecha_evaluacion?: string | null;
  }

  interface IglesiaItem {
    id: number;
    nombre: string;
    direccion?: string;
    pastor_nombre?: string;
    pastor_telefono?: string;
    pastor_correo?: string;
    latitud?: number;
    longitud?: number;
    radio_tolerancia_m?: number;
  }

  const [nomina_f03, set_nomina_f03] = useState<BecarioF03Item[]>([]);
  const [cargando_nomina_f03, set_cargando_nomina_f03] = useState<boolean>(true);
  const [busqueda_f03, set_busqueda_f03] = useState<string>("");
  const [aprobando_f03_id, set_aprobando_f03_id] = useState<number | null>(null);
  const [revirtiendo_f03_id, set_revirtiendo_f03_id] = useState<number | null>(null);
  const {
    confirmarAccionInstitucional,
    DialogoConfirmacionInstitucional,
  } = useConfirmacionDialogo();
  const [confirmacion_f03_tabla, set_confirmacion_f03_tabla] = useState<{
    modo: "documento_firmado" | "reiniciar_f03";
    item: BecarioF03Item;
  } | null>(null);
  const [eliminando_f03_tabla, set_eliminando_f03_tabla] = useState<boolean>(false);

  const [iglesias, set_iglesias] = useState<IglesiaItem[]>([]);
  const [cargando_iglesias, set_cargando_iglesias] = useState<boolean>(true);

  // Modal para evaluar F-03 por becario
  const [becario_f03_seleccionado, set_becario_f03_seleccionado] = useState<BecarioF03Item | null>(null);
  const [modal_evaluar_f03_abierto, set_modal_evaluar_f03_abierto] = useState<boolean>(false);

  // Modal Agregar / Editar Iglesia
  const [modal_iglesia_abierto, set_modal_iglesia_abierto] = useState<boolean>(false);
  const [iglesia_editando, set_iglesia_editando] = useState<IglesiaItem | null>(null);
  const [form_iglesia_nombre, set_form_iglesia_nombre] = useState<string>("");
  const [form_iglesia_direccion, set_form_iglesia_direccion] = useState<string>("");
  const [form_iglesia_pastor, set_form_iglesia_pastor] = useState<string>("");
  const [form_iglesia_telefono, set_form_iglesia_telefono] = useState<string>("");
  const [form_iglesia_correo, set_form_iglesia_correo] = useState<string>("");
  const [form_iglesia_radio, set_form_iglesia_radio] = useState<number>(60);
  const [guardando_iglesia, set_guardando_iglesia] = useState<boolean>(false);

  const [becarios_consolidado, set_becarios_consolidado] = useState<any[]>([]);
  const [total_becarios_programa, set_total_becarios_programa] = useState<number>(0);

  const cargarConsolidado = async () => {
    try {
      const res = await clienteApi.get<any>("/evaluaciones/consolidado-semestral");
      const lista = Array.isArray(res) ? res : res?.registros;
      if (typeof res?.total_becarios === "number") {
        set_total_becarios_programa(res.total_becarios);
      }
      if (Array.isArray(lista)) {
        set_becarios_consolidado(lista);
      }
    } catch {
      set_becarios_consolidado([]);
    }
  };

  const cargarNominaF03 = async () => {
    try {
      set_cargando_nomina_f03(true);
      const res = await clienteApi.get<BecarioF03Item[]>("/evaluaciones/f03/nomina");
      if (res && Array.isArray(res)) {
        const enriquecida = res.map((b) => {
          const campos_ev = (b.campos_formulario || {}) as Record<string, unknown>;
          const es_convalidado =
            b.convalidado !== undefined
              ? Boolean(b.convalidado)
              : campos_ev.convalidado !== undefined
              ? Boolean(campos_ev.convalidado)
              : b.estado === "completado" || b.estado === "completada" || b.estado === "aprobada" || b.estado === "aprobado";
          const es_observado =
            b.estado === "observado" || b.estado === "observada";
          const estado_normalizado = es_convalidado
            ? "completada"
            : es_observado
            ? "observado"
            : b.evaluacion_id
            ? "en_revision"
            : "pendiente";
          return {
            ...b,
            estado: estado_normalizado,
            convalidado: es_convalidado,
            campos_formulario: b.campos_formulario || {},
          };
        });
        set_nomina_f03(enriquecida);
      } else {
        set_nomina_f03([]);
      }
    } catch (_e) {
      set_nomina_f03([]);
    } finally {
      set_cargando_nomina_f03(false);
    }
  };

  const cargarIglesias = async () => {
    try {
      set_cargando_iglesias(true);
      const res = await clienteApi.get<IglesiaItem[]>("/iglesias");
      if (res && Array.isArray(res)) {
        set_iglesias(res);
      } else {
        set_iglesias([]);
      }
    } catch (_e) {
      set_iglesias([]);
    } finally {
      set_cargando_iglesias(false);
    }
  };

  const ejecutarAprobacionDirectaF03 = async (item: BecarioF03Item) => {
    set_aprobando_f03_id(item.becario_id);
    const puntaje_final = item.puntaje && item.puntaje > 0 ? Number(item.puntaje) : 0;
    const campos = item.campos_formulario || {};

    try {
      await clienteApi.post(`/evaluaciones/f03/becario/${item.becario_id}`, {
        becario_id: item.becario_id,
        becario_ci: item.ci,
        becario_nombre: item.nombre,
        pastor_nombre: item.pastor_nombre || "",
        pastor_celular: item.pastor_celular || "",
        iglesia_nombre: item.iglesia_nombre || "",
        puntaje: puntaje_final,
        campos_formulario: { ...campos, convalidado: true },
        estado: "completada",
        convalidado: true,
      });

      set_nomina_f03((prev) =>
        prev.map((b) =>
          b.becario_id === item.becario_id
            ? {
                ...b,
                estado: "completada",
                convalidado: true,
                puntaje: puntaje_final,
                campos_formulario: { ...campos, convalidado: true },
                fecha_evaluacion: b.fecha_evaluacion || new Date().toISOString().substring(0, 10),
              }
            : b
        )
      );

      toast.success("Evaluación F-03 Aprobada", {
        description: `Se convalidó la evaluación ministerial de ${item.nombre} (${puntaje_final.toFixed(1)} / 20 pts).`,
      });
    } catch {
      toast.error("No se pudo convalidar la evaluación F-03 en el servidor.");
    } finally {
      set_aprobando_f03_id(null);
    }
  };

  const aprobarDirectamenteF03 = (item: BecarioF03Item) => {
    const puntaje_final = item.puntaje && item.puntaje > 0 ? Number(item.puntaje) : 0;
    const aviso_puntaje_cero =
      puntaje_final <= 0
        ? " Atención: la nota actual registrada es 0.0 / 20 pts. Si desea asignar una nota (15 o 20 pts), cancele y utilice primero el botón 'Revisar'."
        : "";
    confirmarAccionInstitucional({
      titulo: "¿Confirmar aprobación del Formulario F-03?",
      descripcion: `Está por aprobar y convalidar el Formulario F-03 de ${item.nombre} (C.I. ${item.ci}) con ${puntaje_final.toFixed(1)} / 20 pts.${aviso_puntaje_cero}`,
      texto_confirmar: "Sí, aprobar y convalidar",
      texto_cancelar: "Cancelar",
      tipo: puntaje_final <= 0 ? "advertencia" : "primario",
      onConfirmar: async () => {
        await ejecutarAprobacionDirectaF03(item);
      },
    });
  };

  const revertirAprobacionF03 = (item: BecarioF03Item) => {
    const query_periodo = item.periodo_id ? `?periodo_id=${item.periodo_id}` : "";
    confirmarAccionInstitucional({
      titulo: "¿Revertir aprobación del Formulario F-03?",
      descripcion: `Se revertirá la aprobación/convalidación de ${item.nombre} (C.I. ${item.ci}) devolviendo el Formulario F-03 a estado 'En Revisión (Por Convalidar)'. Se conservarán intactas las 13 respuestas y el PDF firmado.`,
      texto_confirmar: "Sí, revertir aprobación",
      texto_cancelar: "Cancelar",
      tipo: "advertencia",
      onConfirmar: async () => {
        set_revirtiendo_f03_id(item.becario_id);
        try {
          await clienteApi.patch(
            `/evaluaciones/f03/becario/${item.becario_id}/revertir-aprobacion${query_periodo}`,
            {}
          );
          set_nomina_f03((prev) =>
            prev.map((b) =>
              b.becario_id === item.becario_id
                ? {
                    ...b,
                    estado: "en_revision_administracion",
                    convalidado: false,
                    puntaje: null,
                    campos_formulario: { ...(b.campos_formulario || {}), convalidado: false },
                  }
                : b
            )
          );
          await cargarNominaF03();
          void cargarConsolidado();
          toast.success("Aprobación F-03 revertida", {
            description: `${item.nombre} volvió a estado En Revisión (se conservaron respuestas y PDF firmado).`,
          });
        } catch (error) {
          const detalle =
            (error as { mensaje?: string; message?: string })?.mensaje ||
            (error as { mensaje?: string; message?: string })?.message ||
            "No se pudo revertir la aprobación del Formulario F-03.";
          toast.error("Error al revertir aprobación", { description: detalle });
          throw error;
        } finally {
          set_revirtiendo_f03_id(null);
        }
      },
    });
  };

  const confirmarEliminacionF03Tabla = async () => {
    if (!confirmacion_f03_tabla || !es_admin) return;
    set_eliminando_f03_tabla(true);
    const { modo, item } = confirmacion_f03_tabla;
    const query_periodo = item.periodo_id ? `?periodo_id=${item.periodo_id}` : "";

    try {
      if (modo === "documento_firmado") {
        await clienteApi.delete(
          `/evaluaciones/f03/becario/${item.becario_id}/documento-firmado${query_periodo}`
        );
        toast.success("Documento firmado F-03 borrado", {
          description: `Se conservan las respuestas 1–13. ${item.nombre} ya puede volver a subir el archivo firmado y sellado.`,
        });
      } else {
        await clienteApi.delete(`/evaluaciones/f03/becario/${item.becario_id}${query_periodo}`);
        toast.success("Evaluación F-03 reiniciada desde cero", {
          description: `Se eliminó el envío F-03 y el PDF firmado de ${item.nombre}. El becario ya puede volver a llenarla y subirla.`,
        });
      }

      set_confirmacion_f03_tabla(null);
      await cargarNominaF03();
      void cargarConsolidado();
    } catch (error) {
      const detalle =
        (error as { mensaje?: string; message?: string })?.mensaje ||
        (error as { mensaje?: string; message?: string })?.message ||
        "No se pudo completar la operación en el servidor.";
      toast.error("Error al modificar Evaluación F-03", {
        description: detalle,
      });
    } finally {
      set_eliminando_f03_tabla(false);
    }
  };

  const cargarConteoDocumentosAcademicos = async () => {
    try {
      const resumen = await clienteApi.get<any>("/evaluaciones/academica/resumen");
      if (typeof resumen?.documentos_recibidos === "number") {
        set_conteo_documentos_academicos_api(resumen.documentos_recibidos);
        if (typeof resumen?.total_becarios === "number" && resumen.total_becarios > 0) {
          set_total_becarios_programa((prev) => (prev > 0 ? prev : resumen.total_becarios));
        }
        return;
      }
    } catch {
      // Fallback a pendientes-administracion si /resumen no está disponible
    }

    try {
      const res = await clienteApi.get<any>("/evaluaciones/academica/pendientes-administracion");
      const lista = Array.isArray(res) ? res : res?.registros;
      if (typeof res?.documentos_recibidos === "number") {
        set_conteo_documentos_academicos_api(res.documentos_recibidos);
        return;
      }
      if (Array.isArray(lista)) {
        const becarios_con_docs = new Set<number>();
        for (const ev of lista) {
          const datos_form = ev?.datos_formulario || {};
          const docs_form = datos_form.documentos || {};
          const tiene_archivo = Boolean(
            ev?.archivo_record_academico ||
              ev?.archivo_historial_academico ||
              ev?.record_academico ||
              ev?.historial_academico ||
              datos_form.archivo_record_academico ||
              datos_form.archivo_historial_academico ||
              docs_form.kardex?.url ||
              docs_form.programacion_nueva?.url
          );
          if (tiene_archivo) {
            becarios_con_docs.add(Number(ev?.becario_id ?? ev?.becario?.id ?? ev?.id ?? 0));
          }
        }
        set_conteo_documentos_academicos_api(becarios_con_docs.size);
      }
    } catch {
      // Mantiene el conteo actual si falla la consulta
    }
  };

  useEffect(() => {
    cargarNominaF03();
    cargarIglesias();
    cargarConsolidado();
    cargarConteoDocumentosAcademicos();
  }, []);

  const abrirModalNuevaIglesia = () => {
    set_iglesia_editando(null);
    set_form_iglesia_nombre("");
    set_form_iglesia_direccion("");
    set_form_iglesia_pastor("");
    set_form_iglesia_telefono("");
    set_form_iglesia_correo("");
    set_form_iglesia_radio(60);
    set_modal_iglesia_abierto(true);
  };

  const abrirModalEditarIglesia = (ig: IglesiaItem) => {
    set_iglesia_editando(ig);
    set_form_iglesia_nombre(ig.nombre);
    set_form_iglesia_direccion(ig.direccion || "");
    set_form_iglesia_pastor(ig.pastor_nombre || "");
    set_form_iglesia_telefono(ig.pastor_telefono || "");
    set_form_iglesia_correo(ig.pastor_correo || "");
    set_form_iglesia_radio(ig.radio_tolerancia_m || 60);
    set_modal_iglesia_abierto(true);
  };

  const guardarIglesia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form_iglesia_nombre.trim()) {
      toast.error("El nombre de la congregación es obligatorio.");
      return;
    }

    set_guardando_iglesia(true);
    try {
      const payload = {
        nombre: form_iglesia_nombre.trim(),
        direccion: form_iglesia_direccion.trim() || undefined,
        pastor_nombre: form_iglesia_pastor.trim() || undefined,
        pastor_telefono: form_iglesia_telefono.trim() || undefined,
        pastor_correo: form_iglesia_correo.trim() || undefined,
        radio_tolerancia_m: Number(form_iglesia_radio) || 60,
      };

      if (iglesia_editando) {
        await clienteApi.put(`/iglesias/${iglesia_editando.id}`, payload);
        toast.success("Congregación actualizada exitosamente.");
        set_iglesias((prev) =>
          prev.map((i) => (i.id === iglesia_editando.id ? { ...i, ...payload } : i))
        );
      } else {
        const nueva = await clienteApi.post<IglesiaItem>("/iglesias", payload);
        toast.success("Nueva congregación registrada en el catálogo oficial.");
        if (nueva && nueva.id) {
          set_iglesias((prev) => [...prev, nueva]);
        } else {
          set_iglesias((prev) => [
            ...prev,
            { id: Date.now(), ...payload },
          ]);
        }
      }
      set_modal_iglesia_abierto(false);
    } catch (_error) {
      toast.error("Error al guardar la congregación en el servidor.");
    } finally {
      set_guardando_iglesia(false);
    }
  };

  const eliminarIglesia = async (id: number, nombre: string) => {
    if (!window.confirm(`¿Está seguro de remover la congregación "${nombre}" del catálogo oficial?`)) {
      return;
    }
    try {
      await clienteApi.delete(`/iglesias/${id}`);
      set_iglesias((prev) => prev.filter((i) => i.id !== id));
      toast.success(`Congregación "${nombre}" eliminada del catálogo.`);
    } catch (_error) {
      toast.error("No se pudo eliminar la iglesia. Verifique si tiene becarios asignados.");
    }
  };

  const becarios_consolidado_filtrados = useMemo(
    () => filtrarPorMentor(becarios_consolidado),
    [becarios_consolidado, filtrarPorMentor]
  );
  const nomina_f03_filtrada = useMemo(
    () => filtrarPorMentor(nomina_f03),
    [nomina_f03, filtrarPorMentor]
  );
  const documentos_academicos_filtrados = useMemo(
    () => filtrarPorMentor(documentos_academicos),
    [documentos_academicos, filtrarPorMentor]
  );

  // Métricas Administrativas Oficiales del Semestre II (o Becarios Designados para Mentor)
  const total_becarios = es_mentor
    ? becarios_designados.length || total_becarios_programa
    : total_becarios_programa;
  const becarios_optimos = becarios_consolidado_filtrados.filter((b) => Number(b.total || 0) >= 70).length;
  const becarios_condicionados = becarios_consolidado_filtrados.filter((b) => Number(b.total || 0) >= 51 && Number(b.total || 0) < 70).length;
  const becarios_reprobados = becarios_consolidado_filtrados.filter((b) => Number(b.total || 0) > 0 && Number(b.total || 0) < 51).length;

  const suma_ponderaciones = Object.values(ponderacion_temporal).reduce((a, b) => a + b, 0);
  const ponderaciones_validas = suma_ponderaciones === 100;
  const periodo_actual_info = periodos.find((p) => p.id === periodo_activo) || periodos[0];

  const alternarEstadoPeriodo = (id_periodo: "s2", e: React.MouseEvent) => {
    e.stopPropagation();
    set_periodos((prev) =>
      prev.map((p) => {
        if (p.id === id_periodo) {
          const nuevo_estado = !p.habilitado;
          toast.success(
            nuevo_estado ? `Período ${p.titulo} habilitado` : `Período ${p.titulo} cerrado`,
            { description: nuevo_estado ? "Recepción de expedientes activada." : "El ciclo pasa a modo histórico de solo lectura." }
          );
          return { ...p, habilitado: nuevo_estado };
        }
        return p;
      })
    );
  };

  const manejarCrearNuevoSemestre = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevo_titulo.trim()) return;
    toast.success(`Nuevo período "${nuevo_titulo}" habilitado exitosamente`, {
      description: `Rango: ${nuevo_rango} con ponderación base oficial al 20%.`,
    });
    set_modal_nuevo_semestre_abierto(false);
  };

  const manejarGuardarPonderaciones = async () => {
    if (!ponderaciones_validas) {
      toast.error(`La suma debe ser exactamente 100%. Actual: ${suma_ponderaciones}%.`);
      return;
    }
    try {
      await clienteApi.put("/evaluaciones/periodos/2", {
        peso_f03: ponderacion_temporal.liderazgo ?? 20,
        peso_academica: ponderacion_temporal.academica ?? 20,
        peso_mentor: ponderacion_temporal.practicas ?? 20,
        peso_practicas: ponderacion_temporal.mentor ?? 20,
        peso_socioeconomica: ponderacion_temporal.socioeconomica ?? 20,
      });

      set_modulos((prev) =>
        prev.map((m) => ({
          ...m,
          ponderacion_porcentaje: ponderacion_temporal[m.clave] ?? m.ponderacion_porcentaje,
        }))
      );
      toast.success("Ponderaciones oficiales actualizadas y persistidas exitosamente (Suma = 100 pts).");
      set_panel_ponderacion_abierto(false);
    } catch {
      toast.error("No se pudieron guardar las ponderaciones en el servidor.");
    }
  };

  return (
    <div className="space-y-6">
      {/* ============================================================== */}
      {/* BARRA DE PESTAÑAS (TABS) SUPERIOR LIMPIA (SIN REDUNDANCIA)    */}
      {/* ============================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 bg-slate-100 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => set_pestaña_activa("consolidado")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              pestaña_activa === "consolidado"
                ? "bg-[#035683] text-white shadow-xs"
                : "text-slate-700 hover:text-[#035683] hover:bg-white/80"
            }`}
          >
            <Table2 className="w-3.5 h-3.5 text-[#FFB600]" />
            <span>Sábana Consolidada</span>
            <span className={`text-[10px] font-mono px-1.5 py-0 rounded-full font-bold ${
              pestaña_activa === "consolidado" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
            }`}>
              {total_becarios}
            </span>
          </button>

          <button
            type="button"
            onClick={() => set_pestaña_activa("iglesia_f03")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              pestaña_activa === "iglesia_f03"
                ? "bg-[#035683] text-white shadow-xs"
                : "text-slate-700 hover:text-[#035683] hover:bg-white/80"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-[#00ABBD]" />
            <span>1. Iglesia (F-03)</span>
          </button>

          <button
            type="button"
            onClick={() => set_pestaña_activa("academica")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              pestaña_activa === "academica"
                ? "bg-[#035683] text-white shadow-xs"
                : "text-slate-700 hover:text-[#035683] hover:bg-white/80"
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 text-[#00ABBD]" />
            <span>2. Académica (≥75)</span>
          </button>

          <button
            type="button"
            onClick={() => set_pestaña_activa("mentor")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              pestaña_activa === "mentor"
                ? "bg-[#035683] text-white shadow-xs"
                : "text-slate-700 hover:text-[#035683] hover:bg-white/80"
            }`}
          >
            <QrCode className="w-3.5 h-3.5 text-[#00ABBD]" />
            <span>3. Mentor (QR)</span>
            {es_supervisor && !es_admin && (
              <Badge className="bg-[#FFB600] text-[#035683] text-[9px] font-bold px-1.5 py-0 shadow-none border-none">
                Asignado
              </Badge>
            )}
          </button>

          <button
            type="button"
            onClick={() => set_pestaña_activa("lideres")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              pestaña_activa === "lideres"
                ? "bg-[#035683] text-white shadow-xs"
                : "text-slate-700 hover:text-[#035683] hover:bg-white/80"
            }`}
          >
            <Users className="w-3.5 h-3.5 text-[#00ABBD]" />
            <span>4. Escuela de Líderes</span>
          </button>

          <button
            type="button"
            onClick={() => set_pestaña_activa("socioeconomica")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              pestaña_activa === "socioeconomica"
                ? "bg-[#035683] text-white shadow-xs"
                : "text-slate-700 hover:text-[#035683] hover:bg-white/80"
            }`}
          >
            <HeartHandshake className="w-3.5 h-3.5 text-[#00ABBD]" />
            <span>5. Socioeconómica (26P)</span>
          </button>

          <button
            type="button"
            onClick={() => set_pestaña_activa("periodos")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              pestaña_activa === "periodos"
                ? "bg-[#035683] text-white shadow-xs"
                : "text-slate-700 hover:text-[#035683] hover:bg-white/80"
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-[#00ABBD]" />
            <span>Ponderaciones y Criterios</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-2 shrink-0">
          {es_mentor && (
            <InsigniaBecariosDesignados cantidad={becarios_designados.length} />
          )}
          <Badge variant="outline" className="font-mono text-xs border-slate-300 text-[#035683] bg-white px-2.5 py-1 font-bold">
            {periodo_actual_info.titulo}
          </Badge>
          {es_admin && (
            <Button
              size="sm"
              onClick={() => set_modal_nuevo_semestre_abierto(true)}
              className="h-8 px-3 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl text-xs gap-1.5 shadow-xs"
            >
              <CalendarPlus className="w-3.5 h-3.5 text-[#FFB600]" />
              Nuevo Semestre
            </Button>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: SÁBANA CONSOLIDADA OFICIAL (METRICAS REALES)           */}
      {/* ============================================================== */}
      {pestaña_activa === "consolidado" && (
        <div className="space-y-6">
          {/* Métricas Administrativas Oficiales del Semestre II */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* KPI 1: Total Becarios Titulares */}
            <Card className="border-[#E5E7EB] bg-gradient-to-br from-[#035683] to-[#035683] text-white rounded-2xl shadow-xs">
              <CardContent className="p-5 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-[11px] font-mono text-[#00ABBD] uppercase font-bold tracking-wider">
                    Becarios en Programa
                  </p>
                  <h3 className="text-3xl font-display font-bold text-[#FFB600]">
                    {total_becarios} <span className="text-sm font-normal text-white/70">titulares</span>
                  </h3>
                  <p className="text-xs text-white/90 font-medium pt-0.5">
                    100% Expedientes Semestre II
                  </p>
                </div>
                <div className="p-3 bg-white/10 rounded-2xl">
                  <Users className="w-8 h-8 text-[#FFB600]" />
                </div>
              </CardContent>
            </Card>

            {/* KPI 2: Aprobación Óptima */}
            <Card className="border-[#E5E7EB] bg-white rounded-2xl shadow-xs">
              <CardContent className="p-5 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-[11px] font-mono text-muted-foreground uppercase font-bold tracking-wider">
                    Aprobación Óptima (≥ 70 Pts)
                  </p>
                  <h3 className="text-3xl font-display font-bold text-emerald-700">
                    {becarios_optimos} <span className="text-sm font-normal text-muted-foreground">estudiantes</span>
                  </h3>
                  <div>
                    <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-bold text-[11px]">
                      <CheckCircle className="w-3 h-3 mr-1" /> {total_becarios > 0 ? ((becarios_optimos / total_becarios) * 100).toFixed(1) : "0.0"}% Renovación
                    </Badge>
                  </div>
                </div>
                <div className="p-3 bg-emerald-50 rounded-2xl">
                  <ShieldCheck className="w-8 h-8 text-emerald-600" />
                </div>
              </CardContent>
            </Card>

            {/* KPI 3: Acompañamiento / Condicionados */}
            <Card className="border-[#E5E7EB] bg-white rounded-2xl shadow-xs">
              <CardContent className="p-5 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-[11px] font-mono text-muted-foreground uppercase font-bold tracking-wider">
                    En Acompañamiento (51 - 69 Pts)
                  </p>
                  <h3 className="text-3xl font-display font-bold text-amber-600">
                    {becarios_condicionados} <span className="text-sm font-normal text-muted-foreground">becarios</span>
                  </h3>
                  <div>
                    <Badge variant="outline" className="border-amber-300 text-amber-700 bg-amber-50 font-bold text-[11px]">
                      <AlertCircle className="w-3 h-3 mr-1" /> {becarios_reprobados} en reprobación
                    </Badge>
                  </div>
                </div>
                <div className="p-3 bg-amber-50 rounded-2xl">
                  <AlertTriangle className="w-8 h-8 text-amber-600" />
                </div>
              </CardContent>
            </Card>

            {/* KPI 4: Convalidación y Gobernanza */}
            <Card className="border-[#E5E7EB] bg-white rounded-2xl shadow-xs">
              <CardContent className="p-5 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-[11px] font-mono text-muted-foreground uppercase font-bold tracking-wider">
                    Gobernanza Institucional
                  </p>
                  <h3 className="text-3xl font-display font-bold text-[#035683]">
                    5 / 5 <span className="text-sm font-normal text-muted-foreground">módulos</span>
                  </h3>
                  <div className="pt-0.5">
                    {acta_convalidada ? (
                      <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-bold text-xs py-0.5">
                        <CheckCircle2 className="w-3 h-3 mr-1" /> Convalidado en Sistema
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-amber-300 text-amber-700 bg-amber-50 font-bold text-[10px]">
                        Pendiente de Convalidación
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="p-3 bg-[#00ABBD]/10 rounded-2xl">
                  <Scale className="w-8 h-8 text-[#00ABBD]" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sábana Maestra de Calificaciones Semestrales Oficiales */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold font-display text-[#035683] flex items-center gap-2">
                  <Table2 className="w-4 h-4 text-[#00ABBD]" />
                  Sábana Maestra de Calificaciones Semestrales Oficiales (14 Columnas)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Registros asentados por supervisores y pastores evaluadores · {total_becarios} Becarios titulares del Semestre II.
                </p>
              </div>

              {(es_admin || es_supervisor) && (
                <BotonesAccionEvaluacion
                  tamano="md"
                  mostrar_revisar={false}
                  estado={acta_convalidada ? "completado" : "pendiente"}
                  texto_pendiente="Convalidar Acta"
                  titulo_pendiente="Acreditar formalmente el consolidado semestral en sistema"
                  alEjecutarPendiente={() => {
                    set_acta_convalidada(true);
                    toast.success("Acta semestral convalidada en sistema", {
                      description: "El consolidado semestral ha sido acreditado formalmente con trazabilidad de sistema.",
                    });
                  }}
                  texto_completado="Convalidado"
                  titulo_completado="Acta semestral convalidada en sistema"
                />
              )}
            </div>

            <SabanaConsolidadoSemestral />
          </div>
        </div>
      )}

            {/* ============================================================== */}
      {/* TAB 2: GOBERNANZA OPERATIVA F-03 Y DIRECTORIO DE 17 IGLESIAS    */}
      {/* ============================================================== */}
      {pestaña_activa === "iglesia_f03" && (
        <div className="space-y-6">
          {/* Header del Módulo 1 */}
          <Card className="border-[#035683]/20 shadow-sm bg-gradient-to-r from-blue-50/40 via-white to-slate-50 rounded-2xl overflow-hidden ring-1 ring-[#035683]/10">
            <CardHeader className="pb-3 border-b border-[#E5E7EB]/80 bg-[#035683]/5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-[#00ABBD] text-[#035683] font-bold text-[10px]">
                      Módulo 01 · 20% Oficial
                    </Badge>
                    <span className="text-xs text-muted-foreground font-mono">Evaluador: Pastor de la Iglesia Local</span>
                  </div>
                  <CardTitle className="text-lg font-bold text-[#035683] flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-[#00ABBD]" />
                    Evaluación Ministerial F-03 y Directorio Institucional de Iglesias
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    Certificación de vida comunitaria y testimonio de los {es_mentor ? becarios_designados.length : total_becarios} becarios universitarios mediante las 13 preguntas canónicas y gestión de las {iglesias.length} congregaciones registradas.
                  </CardDescription>
                </div>

                {es_admin && (
                  <Button
                    onClick={abrirModalNuevaIglesia}
                    className="h-10 px-4 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl text-xs gap-2 shadow-xs shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-[#FFB600]" />
                    <span>Agregar Congregación</span>
                  </Button>
                )}
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-5">
              {/* Tarjetas métricas rápidas */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-white rounded-xl border border-slate-200">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Total Becarios</span>
                  <span className="text-xl font-bold font-mono text-[#035683]">{nomina_f03_filtrada.length}</span>
                  <span className="text-[10px] text-muted-foreground block mt-0.5">{es_mentor ? "Becarios designados" : "Nómina oficial"}</span>
                </div>
                <div className="p-3 bg-white rounded-xl border border-emerald-200 bg-emerald-50/30">
                  <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">F-03 Convalidados</span>
                  <span className="text-xl font-bold font-mono text-emerald-700">
                    {nomina_f03_filtrada.filter((b) => Boolean(b.convalidado) || b.estado === "completada" || b.estado === "completado" || b.estado === "aprobada" || b.estado === "aprobado").length}
                  </span>
                  <span className="text-[10px] text-emerald-600 block mt-0.5">Certificados en sistema</span>
                </div>
                <div className="p-3 bg-white rounded-xl border border-amber-200 bg-amber-50/30">
                  <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">F-03 En Revisión</span>
                  <span className="text-xl font-bold font-mono text-amber-700">
                    {nomina_f03_filtrada.filter((b) => !(Boolean(b.convalidado) || b.estado === "completada" || b.estado === "completado" || b.estado === "aprobada" || b.estado === "aprobado") && b.evaluacion_id !== null && b.evaluacion_id !== undefined).length}
                  </span>
                  <span className="text-[10px] text-amber-600 block mt-0.5">Por convalidar pastoral</span>
                </div>
                <div className="p-3 bg-white rounded-xl border border-cyan-200 bg-cyan-50/30">
                  <span className="text-[11px] font-bold text-cyan-800 uppercase tracking-wider block">Congregaciones</span>
                  <span className="text-xl font-bold font-mono text-[#00ABBD]">{iglesias.length}</span>
                  <span className="text-[10px] text-cyan-600 block mt-0.5">Catálogo georreferenciado</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* TABLA 1: NÓMINA OPERATIVA F-03 POR BECARIO */}
          <Card className="border-[#E5E7EB] bg-white rounded-2xl shadow-xs overflow-hidden">
            <CardHeader className="p-4 border-b border-[#E5E7EB] bg-slate-50/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-sm font-bold text-[#035683] flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#00ABBD]" />
                    Tabla Operativa de Evaluación Ministerial F-03 por Becario
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground mt-0.5">
                    Haga clic en "Evaluar / Ver F-03" para calificar las 13 preguntas, asignar nota sobre 20 y convalidar pastoralmente.
                  </CardDescription>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-3" />
                  <Input
                    placeholder="Buscar por estudiante o CI..."
                    value={busqueda_f03}
                    onChange={(e) => set_busqueda_f03(e.target.value)}
                    className="h-9 pl-8 text-xs bg-white rounded-xl border-slate-200"
                  />
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="w-full overflow-x-auto">
              <Table className="min-w-[820px]">
                <TableHeader className="bg-slate-50">
                  <TableRow className="border-b border-slate-200 text-xs">
                    <TableHead className="font-bold text-[#035683] w-12 text-center">#</TableHead>
                    <TableHead className="font-bold text-[#035683]">Estudiante Becario</TableHead>
                    <TableHead className="font-bold text-[#035683]">Congregación Asignada</TableHead>
                    <TableHead className="font-bold text-[#035683]">Pastor Evaluador</TableHead>
                    <TableHead className="font-bold text-[#035683] text-center">Estado</TableHead>
                    <TableHead className="font-bold text-[#035683] text-center">Nota (/ 20 pts)</TableHead>
                    <TableHead className="font-bold text-[#035683] text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {nomina_f03_filtrada
                    .filter((b) =>
                      busqueda_f03.trim() === ""
                        ? true
                        : b.nombre.toLowerCase().includes(busqueda_f03.toLowerCase()) ||
                          b.ci.toLowerCase().includes(busqueda_f03.toLowerCase())
                    )
                    .map((item, index) => {
                      const esta_convalidado =
                        Boolean(item.convalidado) ||
                        item.estado === "completada" ||
                        item.estado === "completado" ||
                        item.estado === "aprobada" ||
                        item.estado === "aprobado";
                      const esta_observado =
                        !esta_convalidado &&
                        (item.estado === "observado" || item.estado === "observada");
                      const esEnRevision =
                        !esta_convalidado &&
                        !esta_observado &&
                        item.evaluacion_id !== null &&
                        item.evaluacion_id !== undefined;
                      const tiene_documento_firmado = Boolean(
                        item.documento_firmado?.url || item.archivo_pdf
                      );
                      const tiene_envio_f03 =
                        esta_convalidado ||
                        esta_observado ||
                        esEnRevision ||
                        tiene_documento_firmado;
                      return (
                        <TableRow key={item.becario_id} className="text-xs hover:bg-slate-50/80 border-b border-slate-100">
                          <TableCell className="text-center font-mono font-bold text-slate-500">{index + 1}</TableCell>
                          <TableCell className="font-semibold text-slate-900">
                            <div>
                              <span>{item.nombre}</span>
                              <span className="block text-[11px] font-mono text-slate-500 font-normal">CI: {item.ci}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-slate-700 max-w-xs truncate">
                            {item.iglesia_nombre || "Sin congregación asignada"}
                          </TableCell>
                          <TableCell className="text-slate-700">
                            <div>
                              <span>{item.pastor_nombre || "Sin pastor registrado"}</span>
                              {item.pastor_celular && (
                                <span className="block text-[11px] font-mono text-slate-500 font-normal">
                                  Cel: {item.pastor_celular}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex flex-col items-center gap-1">
                              {esta_convalidado ? (
                                <Badge
                                  variant="outline"
                                  className="bg-emerald-50 border-emerald-300 text-emerald-800 text-[10px] font-bold rounded-full"
                                >
                                  Convalidado / Evaluado
                                </Badge>
                              ) : esta_observado ? (
                                <Badge
                                  variant="outline"
                                  className="bg-rose-50 border-rose-300 text-rose-800 text-[10px] font-bold rounded-full"
                                >
                                  Observado (Devuelto)
                                </Badge>
                              ) : esEnRevision ? (
                                <Badge
                                  variant="outline"
                                  className="bg-amber-50 border-amber-300 text-amber-800 text-[10px] font-bold rounded-full"
                                >
                                  En Revisión (Por Convalidar)
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="bg-slate-100 border-slate-300 text-slate-600 text-[10px] font-bold rounded-full"
                                >
                                  Pendiente de Envío
                                </Badge>
                              )}
                              {(item.documento_firmado?.url || item.archivo_pdf) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    visor_archivo.abrirVisor({
                                      url: item.documento_firmado?.url || item.archivo_pdf,
                                      titulo: `Formulario F-03 Firmado — ${item.nombre}`,
                                      nombre_archivo:
                                        item.documento_firmado?.nombre ||
                                        `Formulario_F03_${item.ci || item.becario_id}.pdf`,
                                      subtitulo: item.iglesia_nombre || undefined,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#007BBE]/10 text-[#035683] border border-[#007BBE]/30 hover:bg-[#007BBE]/20 cursor-pointer"
                                >
                                  <Eye className="w-3 h-3 text-[#007BBE]" />
                                  Visualizar F-03
                                </button>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center font-mono font-bold text-sm text-[#035683]">
                            {item.puntaje !== null && item.puntaje !== undefined ? `${Number(item.puntaje).toFixed(1)} pts` : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <BotonesAccionEvaluacion
                                estado={
                                  esta_convalidado
                                    ? "completado"
                                    : esta_observado
                                    ? "observado"
                                    : "pendiente"
                                }
                                alRevisar={() => {
                                  set_becario_f03_seleccionado(item);
                                  set_modal_evaluar_f03_abierto(true);
                                }}
                                titulo_revisar="Revisar respuestas del formulario pastoral F-03 y ajustar puntaje"
                                texto_pendiente="Aprobar"
                                titulo_pendiente="Aprobar y convalidar evaluación F-03"
                                alEjecutarPendiente={() => aprobarDirectamenteF03(item)}
                                texto_completado="Aprobado"
                                titulo_completado="Evaluación convalidada — clic para revisar o re-evaluar"
                                alHacerClicCompletado={() => {
                                  set_becario_f03_seleccionado(item);
                                  set_modal_evaluar_f03_abierto(true);
                                }}
                                texto_observado="Observado"
                                titulo_observado="F-03 observado — clic para revisar o aprobar"
                                alHacerClicObservado={() => {
                                  set_becario_f03_seleccionado(item);
                                  set_modal_evaluar_f03_abierto(true);
                                }}
                                cargando={aprobando_f03_id === item.becario_id}
                              />

                              {esta_convalidado && (es_admin || es_mentor) && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={revirtiendo_f03_id === item.becario_id}
                                  onClick={() => revertirAprobacionF03(item)}
                                  title="Revertir aprobación/convalidación para volver a revisar (conserva respuestas y PDF firmado)"
                                  className="h-8 px-2.5 border-amber-300 text-amber-800 bg-amber-50/70 hover:bg-amber-100 rounded-full text-[11px] font-bold gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  {revirtiendo_f03_id === item.becario_id ? (
                                    <Loader2 className="w-3 h-3 animate-spin text-amber-700 shrink-0" />
                                  ) : (
                                    <RotateCcw className="w-3 h-3 text-amber-700 shrink-0" />
                                  )}
                                  <span>Revertir</span>
                                </Button>
                              )}

                              {es_admin && tiene_documento_firmado && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    set_confirmacion_f03_tabla({
                                      modo: "documento_firmado",
                                      item,
                                    })
                                  }
                                  title="Borrar únicamente el PDF/foto firmado del F-03 para que el becario vuelva a subirlo (conserva las respuestas 1–13)"
                                  className="h-8 px-2.5 border-rose-300 text-rose-700 bg-white hover:bg-rose-50 rounded-full text-[11px] font-bold gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <Trash2 className="w-3 h-3 text-rose-600 shrink-0" />
                                  <span>Borrar PDF</span>
                                </Button>
                              )}

                              {es_admin && tiene_envio_f03 && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    set_confirmacion_f03_tabla({
                                      modo: "reiniciar_f03",
                                      item,
                                    })
                                  }
                                  title="Eliminar el documento firmado y reiniciar por completo el envío F-03 del becario desde cero"
                                  className="h-8 px-2.5 border-rose-300 text-rose-700 bg-rose-50/70 hover:bg-rose-100 rounded-full text-[11px] font-bold gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <Trash2 className="w-3 h-3 text-rose-600 shrink-0" />
                                  <span>Reiniciar F-03</span>
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
              </div>
            </CardContent>
          </Card>

          {/* TABLA 2: DIRECTORIO INSTITUCIONAL DE 17 IGLESIAS OFICIALES */}
          <Card className="border-[#E5E7EB] bg-white rounded-2xl shadow-xs overflow-hidden">
            <CardHeader className="p-4 border-b border-[#E5E7EB] bg-slate-50/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold text-[#035683] flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#00ABBD]" />
                    Directorio Institucional de Congregaciones Registradas ({iglesias.length} Iglesias)
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground mt-0.5">
                    Catálogo oficial geocodificado de sedes eclesiásticas registradas en el convenio con Diaconía FRIF-IFD.
                  </CardDescription>
                </div>

                {es_admin && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={abrirModalNuevaIglesia}
                    className="h-8 px-3 text-xs font-bold rounded-xl border-[#035683] text-[#035683] hover:bg-[#035683]/10 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#00ABBD] mr-1" />
                    Nueva Congregación
                  </Button>
                )}
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="w-full overflow-x-auto">
              <Table className="min-w-[820px]">
                <TableHeader className="bg-slate-50">
                  <TableRow className="border-b border-slate-200 text-xs">
                    <TableHead className="font-bold text-[#035683] w-12 text-center">#</TableHead>
                    <TableHead className="font-bold text-[#035683]">Congregación Cristiana</TableHead>
                    <TableHead className="font-bold text-[#035683]">Dirección / Zona</TableHead>
                    <TableHead className="font-bold text-[#035683]">Pastor Principal</TableHead>
                    <TableHead className="font-bold text-[#035683]">Contacto Pastoral</TableHead>
                    <TableHead className="font-bold text-[#035683] text-center">Georreferencia</TableHead>
                    {es_admin && <TableHead className="font-bold text-[#035683] text-center">Gestión</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {iglesias.map((ig, idx) => (
                    <TableRow key={ig.id} className="text-xs hover:bg-slate-50/80 border-b border-slate-100">
                      <TableCell className="text-center font-mono font-bold text-slate-500">{idx + 1}</TableCell>
                      <TableCell className="font-semibold text-slate-900 max-w-xs">{ig.nombre}</TableCell>
                      <TableCell className="text-slate-600 text-[11px]">{ig.direccion || "Zona El Alto / La Paz"}</TableCell>
                      <TableCell className="text-slate-800 font-medium">{ig.pastor_nombre || "-"}</TableCell>
                      <TableCell className="text-slate-600 text-[11px] font-mono">
                        <div>
                          {ig.pastor_telefono && <span>📞 {ig.pastor_telefono}</span>}
                          {ig.pastor_correo && <span className="block text-slate-400">✉️ {ig.pastor_correo}</span>}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className="text-[10px] font-mono border-cyan-200 text-[#00ABBD]">
                          Radio: {ig.radio_tolerancia_m || 60}m
                        </Badge>
                      </TableCell>
                      {es_admin && (
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => abrirModalEditarIglesia(ig)}
                              className="h-7 w-7 p-0 text-slate-600 hover:text-[#035683] hover:bg-slate-100 cursor-pointer"
                              title="Editar datos de congregación"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => eliminarIglesia(ig.id, ig.nombre)}
                              className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Eliminar congregación"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
            </CardContent>
          </Card>

          {/* MODAL DIALOG EVALUAR FORMULARIO F-03 */}
          <Dialog open={modal_evaluar_f03_abierto} onOpenChange={set_modal_evaluar_f03_abierto}>
            <DialogContent className="sm:max-w-4xl max-h-[92vh] overflow-y-auto p-3 sm:p-4 bg-white rounded-2xl">
              <DialogHeader showCloseButton={false} className="pb-2 border-b border-slate-200">
                <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#FFB600]" />
                  Evaluación Ministerial F-03: {becario_f03_seleccionado?.nombre}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Complete la rúbrica de 13 preguntas, asigne la nota de Módulo 1 (máx. 20 pts) y certifique la evaluación pastoral.
                </DialogDescription>
              </DialogHeader>

              {becario_f03_seleccionado && (
                <div className="pt-2">
                  <FormularioF03
                    key={becario_f03_seleccionado.becario_id}
                    becario_id={becario_f03_seleccionado.becario_id}
                    evaluacion_id={becario_f03_seleccionado.evaluacion_id ?? null}
                    periodo_id={becario_f03_seleccionado.periodo_id ?? undefined}
                    becario_ci={becario_f03_seleccionado.ci}
                    nombre_becario_inicial={becario_f03_seleccionado.nombre}
                    iglesia_actual={becario_f03_seleccionado.iglesia_nombre || undefined}
                    pastor_actual={becario_f03_seleccionado.pastor_nombre || undefined}
                    celular_actual={becario_f03_seleccionado.pastor_celular || undefined}
                    puntaje_inicial={becario_f03_seleccionado.puntaje ?? undefined}
                    datos_f03={
                      becario_f03_seleccionado.campos_formulario
                        ? {
                            ...becario_f03_seleccionado.campos_formulario,
                            ...(becario_f03_seleccionado.pastor_correo &&
                            !becario_f03_seleccionado.campos_formulario.pastor_correo
                              ? { pastor_correo: becario_f03_seleccionado.pastor_correo }
                              : {}),
                            ...(becario_f03_seleccionado.iglesia_direccion &&
                            !becario_f03_seleccionado.campos_formulario.iglesia_direccion
                              ? { iglesia_direccion: becario_f03_seleccionado.iglesia_direccion }
                              : {}),
                          }
                        : undefined
                    }
                    archivo_pdf_inicial={becario_f03_seleccionado.archivo_pdf || null}
                    documento_firmado_inicial={becario_f03_seleccionado.documento_firmado || null}
                    solo_lectura={true}
                    modo_revision_admin={es_admin || es_supervisor}
                    estado_actual={becario_f03_seleccionado.estado}
                    convalidado_actual={becario_f03_seleccionado.convalidado}
                    catalogo_iglesias={iglesias}
                    alSubirDocumentoFirmado={(doc) => {
                      set_becario_f03_seleccionado((prev) =>
                        prev ? { ...prev, archivo_pdf: doc.url, documento_firmado: doc } : prev
                      );
                      set_nomina_f03((prev) =>
                        prev.map((b) =>
                          b.becario_id === becario_f03_seleccionado.becario_id
                            ? { ...b, archivo_pdf: doc.url, documento_firmado: doc }
                            : b
                        )
                      );
                    }}
                    alEliminarDocumentoFirmado={(id_becario) => {
                      set_becario_f03_seleccionado((prev) =>
                        prev && prev.becario_id === id_becario
                          ? { ...prev, archivo_pdf: null, documento_firmado: null }
                          : prev
                      );
                      set_nomina_f03((prev) =>
                        prev.map((b) =>
                          b.becario_id === id_becario
                            ? { ...b, archivo_pdf: null, documento_firmado: null }
                            : b
                        )
                      );
                      void cargarNominaF03();
                    }}
                    alReiniciarF03={() => {
                      set_modal_evaluar_f03_abierto(false);
                      set_becario_f03_seleccionado(null);
                      void cargarNominaF03();
                      void cargarConsolidado();
                    }}
                    alGuardar={(res) => {
                      const es_convalidado_nuevo =
                        res.convalidado !== undefined
                          ? Boolean(res.convalidado)
                          : res.estado === "completado" ||
                            res.estado === "completada" ||
                            res.estado === "aprobada" ||
                            res.estado === "aprobado";
                      const es_observado_nuevo =
                        res.estado === "observado" || res.estado === "observada";
                      set_nomina_f03((prev) =>
                        prev.map((b) =>
                          b.becario_id === res.becario_id
                            ? {
                                ...b,
                                puntaje: res.puntaje,
                                estado: es_convalidado_nuevo
                                  ? "completada"
                                  : es_observado_nuevo
                                  ? "observado"
                                  : "en_revision",
                                convalidado: es_convalidado_nuevo,
                                pastor_nombre: res.pastor_nombre ?? b.pastor_nombre,
                                iglesia_nombre: res.iglesia_nombre ?? b.iglesia_nombre,
                                pastor_celular: res.pastor_celular ?? b.pastor_celular,
                                campos_formulario: res.campos_formulario ?? b.campos_formulario,
                                archivo_pdf:
                                  res.archivo_pdf !== undefined ? res.archivo_pdf : b.archivo_pdf,
                                documento_firmado:
                                  res.documento_firmado !== undefined
                                    ? res.documento_firmado
                                    : b.documento_firmado,
                              }
                            : b
                        )
                      );
                      set_modal_evaluar_f03_abierto(false);
                      void cargarNominaF03();
                    }}
                    alCerrar={() => set_modal_evaluar_f03_abierto(false)}
                    alCancelar={() => set_modal_evaluar_f03_abierto(false)}
                  />
                </div>
              )}
            </DialogContent>
          </Dialog>

          {/* MODAL AGREGAR / EDITAR CONGREGACIÓN */}
          <Dialog open={modal_iglesia_abierto} onOpenChange={set_modal_iglesia_abierto}>
            <DialogContent className="sm:max-w-md bg-white rounded-2xl p-5">
              <DialogHeader className="pb-3 border-b border-slate-100">
                <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[#00ABBD]" />
                  {iglesia_editando ? "Editar Congregación Cristiana" : "Registrar Nueva Congregación"}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Ingrese los datos institucionales de la iglesia y contacto del pastor principal.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={guardarIglesia} className="space-y-3 pt-2">
                <div>
                  <Label className="text-xs font-semibold text-slate-700">Nombre de la Iglesia *</Label>
                  <Input
                    required
                    value={form_iglesia_nombre}
                    onChange={(e) => set_form_iglesia_nombre(e.target.value)}
                    placeholder="Ej. Iglesia Bautista Central El Alto"
                    className="h-9 text-xs rounded-xl mt-1"
                  />
                </div>

                <div>
                  <Label className="text-xs font-semibold text-slate-700">Dirección / Zona</Label>
                  <Input
                    value={form_iglesia_direccion}
                    onChange={(e) => set_form_iglesia_direccion(e.target.value)}
                    placeholder="Ej. Av. 6 de Marzo #420, Villa Adela"
                    className="h-9 text-xs rounded-xl mt-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">Pastor Principal</Label>
                    <Input
                      value={form_iglesia_pastor}
                      onChange={(e) => set_form_iglesia_pastor(e.target.value)}
                      placeholder="Pr. Juan Mamani"
                      className="h-9 text-xs rounded-xl mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">Celular / Teléfono</Label>
                    <Input
                      value={form_iglesia_telefono}
                      onChange={(e) => set_form_iglesia_telefono(e.target.value)}
                      placeholder="71234567"
                      className="h-9 text-xs rounded-xl mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">Correo Electrónico</Label>
                    <Input
                      type="email"
                      value={form_iglesia_correo}
                      onChange={(e) => set_form_iglesia_correo(e.target.value)}
                      placeholder="pastor@diaconia.bo"
                      className="h-9 text-xs rounded-xl mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">Radio Geodésico (m)</Label>
                    <Input
                      type="number"
                      value={form_iglesia_radio}
                      onChange={(e) => set_form_iglesia_radio(Number(e.target.value))}
                      placeholder="60"
                      className="h-9 text-xs rounded-xl mt-1"
                    />
                  </div>
                </div>

                <DialogFooter className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => set_modal_iglesia_abierto(false)}
                    className="h-9 px-4 text-xs font-bold rounded-xl"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    disabled={guardando_iglesia}
                    className="h-9 px-5 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold text-xs rounded-xl shadow-xs"
                  >
                    {guardando_iglesia ? "Guardando..." : "Guardar Congregación"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: ESTRUCTURA ACADÉMICA (KÁRDEX Y UMBRAL CONTRACTUAL)      */}
      {/* ============================================================== */}
      {pestaña_activa === "academica" && (
        <div className="space-y-6">
          <Card className="border-[#E5E7EB] bg-white rounded-2xl shadow-xs">
            <CardHeader className="border-b border-[#E5E7EB]/60 bg-slate-50/50 pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-[#00ABBD] text-[#035683] font-bold text-[10px]">
                      Módulo 02 · 20% Oficial
                    </Badge>
                    <span className="text-xs text-muted-foreground">Evaluador: Acreditación de Kárdex Universitario</span>
                  </div>
                  <CardTitle className="text-lg font-bold text-[#035683] flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-[#00ABBD]" />
                    Gobernanza del Récord Académico y Normativa Contractual
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    Definición de umbrales de promedio universitario, recepción de Kárdex oficial en PDF o imagen y registro contractual.
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    onClick={() => set_sub_pestana_academica("estudiante")}
                    className="h-10 px-4 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl text-xs gap-2 shadow-xs"
                  >
                    <Upload className="w-4 h-4 text-[#FFB600]" />
                    Ir a Carga de Notas y Kárdex
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-6 space-y-6">
              {/* Reglas Normativas Oficiales */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#035683]">Umbral Contractual</span>
                    <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 text-[10px] font-bold">
                      Obligatorio
                    </Badge>
                  </div>
                  <h4 className="text-2xl font-bold font-display text-[#035683]">≥ 75 Pts</h4>
                  <p className="text-xs text-muted-foreground">
                    Promedio mínimo exigido por contrato institucional de beca. Si es inferior a 75 pts, el expediente entra en estado de observación tutorial.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#035683]">Documentos Recibidos</span>
                    <Badge variant="outline" className="border-emerald-300 text-emerald-700 bg-emerald-50 text-[10px] font-bold">
                      Semestre II - 2026
                    </Badge>
                  </div>
                  <h4 className="text-2xl font-bold font-display text-emerald-700">
                    {Math.max(
                      conteo_documentos_academicos_api,
                      documentos_academicos_filtrados.length
                    )}{" "}
                    / {total_becarios}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Expedientes con Récord e Historial Académico convalidado en la plataforma oficial.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#035683]">Penalización Reprobación</span>
                    <Badge className="bg-rose-100 text-rose-800 border-rose-300 text-[10px] font-bold">
                      Crítico
                    </Badge>
                  </div>
                  <h4 className="text-2xl font-bold font-display text-rose-700">0 Pts</h4>
                  <p className="text-xs text-muted-foreground">
                    1 materia reprobada con promedio mayor a 51 pts equivale a 10 pts. Más de una materia reprobada equivale a 0 pts en el módulo.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Sub-Navegación de Fases del Flujo de Evaluación Académica */}
          <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-100/80 rounded-2xl border border-slate-200">
            <Button
              type="button"
              variant={sub_pestana_academica === "estudiante" ? "default" : "ghost"}
              size="sm"
              onClick={() => set_sub_pestana_academica("estudiante")}
              className={`h-9 px-4 rounded-xl font-bold text-xs gap-2 ${
                sub_pestana_academica === "estudiante"
                  ? "bg-[#035683] text-white shadow-xs"
                  : "text-slate-600 hover:text-[#035683] hover:bg-white"
              }`}
            >
              <GraduationCap className="w-4 h-4 text-[#FFB600]" />
              1. Carga de Notas y Kárdex (Estudiante)
            </Button>

            <Button
              type="button"
              variant={sub_pestana_academica === "supervisor" ? "default" : "ghost"}
              size="sm"
              onClick={() => set_sub_pestana_academica("supervisor")}
              className={`h-9 px-4 rounded-xl font-bold text-xs gap-2 ${
                sub_pestana_academica === "supervisor"
                  ? "bg-[#035683] text-white shadow-xs"
                  : "text-slate-600 hover:text-[#035683] hover:bg-white"
              }`}
            >
              <UserCheck className="w-4 h-4 text-[#00ABBD]" />
              2. Revisión / Edición Tutorial (Opcional)
            </Button>

            <Button
              type="button"
              variant={sub_pestana_academica === "administracion" ? "default" : "ghost"}
              size="sm"
              onClick={() => set_sub_pestana_academica("administracion")}
              className={`h-9 px-4 rounded-xl font-bold text-xs gap-2 ${
                sub_pestana_academica === "administracion"
                  ? "bg-[#035683] text-white shadow-xs"
                  : "text-slate-600 hover:text-[#035683] hover:bg-white"
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              3. Convalidación Central Directa (Administración)
            </Button>
          </div>

          {/* Banner Informativo de Deslinde de Responsabilidad para el Supervisor */}
          {es_supervisor && !es_admin && (
            <div className="p-4 bg-sky-50 border border-sky-200 rounded-2xl flex items-start gap-3">
              <Info className="w-5 h-5 text-[#007BBE] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#035683]">
                  Aviso Operativo para Mentores — Convalidación Académica Centralizada
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Los expedientes académicos y Kárdex radicados por los becarios son convalidados directamente por Administración central. La revisión tutorial (Pestaña 2) es de carácter complementario si el becario requiere apoyo. Su responsabilidad primordial asignada como evaluador está concentrada en el <strong>Módulo 3: Mentoría en Terreno (Rúbrica QR)</strong>.
                </p>
              </div>
            </div>
          )}

          {/* FASE 1: Formulario Estudiante */}
          {sub_pestana_academica === "estudiante" && (
            <div className="space-y-4">
              {(es_admin || es_supervisor) && (
                <Card className="border-slate-200 rounded-2xl bg-white p-4 shadow-2xs">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <Label className="text-xs font-bold text-[#035683]">Simular / Cargar como Becario:</Label>
                      <p className="text-[11px] text-muted-foreground">
                        Como supervisor o administrador, puede seleccionar a un becario específico para radicar o revisar sus notas y documentos.
                      </p>
                    </div>
                    <Select
                      value={String(becario_carga_id)}
                      onValueChange={(v) => v && set_becario_carga_id(Number(v))}
                    >
                      <SelectTrigger className="w-72 h-9 text-xs border-slate-200 rounded-xl bg-white font-medium">
                        <SelectValue placeholder="Seleccione un becario" />
                      </SelectTrigger>
                      <SelectContent className="max-h-56 bg-white border-slate-200 z-[100]">
                        {becarios_semestre_disponibles.map((b) => (
                          <SelectItem key={b.id} value={String(b.id)} etiqueta={`${b.nombre_completo} (${b.carrera})`}>
                            {b.nombre_completo} — {b.carrera} ({b.universidad})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </Card>
              )}

              <FormularioCargaNotasEstudiante
                becario_id={becario_carga_id}
                becario_nombre={
                  becarios_semestre_disponibles.find((b) => b.id === becario_carga_id)?.nombre_completo ||
                  "Estudiante Becario"
                }
                carrera={
                  becarios_semestre_disponibles.find((b) => b.id === becario_carga_id)?.carrera ||
                  "Carrera Universitaria"
                }
                universidad={
                  becarios_semestre_disponibles.find((b) => b.id === becario_carga_id)?.universidad ||
                  "Universidad"
                }
                periodo_id={2}
                periodo_nombre="Semestre II - 2026"
                alAbrirVisor={(titulo, nombre_archivo, url) => {
                  visor_archivo.abrirVisor({
                    titulo,
                    nombre_archivo,
                    url,
                  });
                }}
                alGuardarExitoso={(datos) => {
                  toast.success("Récord y documentos registrados satisfactoriamente.");
                  cargarConteoDocumentosAcademicos();
                }}
              />
            </div>
          )}

          {/* FASE 2: Pre-Evaluación y Edición por el Supervisor */}
          {sub_pestana_academica === "supervisor" && (
            <BandejaPreEvaluacionSupervisor
              alAbrirVisor={(titulo, nombre_archivo, url) => {
                visor_archivo.abrirVisor({
                  titulo,
                  nombre_archivo,
                  url,
                });
              }}
              alAprobarPreEvaluacion={(datos) => {
                toast.success("Pre-evaluación enviada a la bandeja de Administración.");
              }}
            />
          )}

          {/* FASE 3: Convalidación Central por Administración */}
          {sub_pestana_academica === "administracion" && (
            <BandejaConvalidacionAdministracion
              alAbrirVisor={(titulo, nombre_archivo, url) => {
                visor_archivo.abrirVisor({
                  titulo,
                  nombre_archivo,
                  url,
                });
              }}
              alCargarConteoDocumentos={(conteo) => {
                set_conteo_documentos_academicos_api(conteo);
              }}
              alCambiarDocumentos={(becario_id_afectado) => {
                if (becario_id_afectado) {
                  set_documentos_academicos((prev) =>
                    prev.filter((d) => d.becario_id !== becario_id_afectado)
                  );
                }
                void cargarConteoDocumentosAcademicos();
                void cargarConsolidado();
              }}
              alConvalidarOficial={(evaluacion_id) => {
                toast.success("Calificaciones asentadas en Matriz 360 y Sábana Semestral.");
                cargarConteoDocumentosAcademicos();
              }}
            />
          )}
          {/* Diálogo Modal de Carga Rápida de Kárdex */}
          <Dialog open={modal_carga_academica_abierto} onOpenChange={set_modal_carga_academica_abierto}>
            <DialogContent className="sm:max-w-xl p-0 overflow-hidden bg-white rounded-2xl shadow-2xl">
              <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] bg-white">
                <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
                  <Upload className="w-5 h-5 text-[#00ABBD]" />
                  Subir Documentos Académicos de Becario
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Radique el Récord Académico e Historial oficial en PDF o imagen para convalidación contractual.
                </DialogDescription>
              </DialogHeader>

              <DialogBody className="space-y-4">
                <div>
                  <Label className="text-xs font-bold text-[#035683] block mb-1">Becario Solicitante</Label>
                  <Select
                    value={String(becario_carga_id)}
                    onValueChange={(v) => v && set_becario_carga_id(Number(v))}
                  >
                    <SelectTrigger className="h-10 text-xs border-[#E5E7EB] rounded-xl font-medium">
                      <SelectValue placeholder="Seleccione el becario" />
                    </SelectTrigger>
                    <SelectContent className="max-h-56 bg-white border-[#E5E7EB] z-[100]">
                      {becarios_semestre_disponibles.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)} etiqueta={`${b.nombre_completo} (${b.carrera})`}>
                          {b.nombre_completo} ({b.carrera})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs font-bold text-[#035683] block mb-1">Promedio General Semestral</Label>
                  <Input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={promedio_carga}
                    onChange={(e) => set_promedio_carga(e.target.value)}
                    placeholder="Ej. 82.5"
                    className="h-10 text-xs border-[#E5E7EB] rounded-xl font-bold"
                  />
                </div>

                {/* Subir Récord */}
                <div>
                  <Label className="text-xs font-bold text-[#035683] block mb-1">
                    1. Récord Académico Semestral (PDF / Imagen) *
                  </Label>
                  <div className="relative border-2 border-dashed border-[#E5E7EB] hover:border-[#00ABBD] rounded-xl p-3 bg-slate-50 text-center">
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={manejarSubirRecord}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                    />
                    {archivo_record_nombre ? (
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-800">
                        <span className="truncate max-w-[240px]">{archivo_record_nombre}</span>
                        <div className="flex items-center gap-1.5 relative z-20 shrink-0">
                          <Badge variant="outline" className="text-[10px] border-emerald-300">Listo</Badge>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              set_archivo_record_nombre("");
                              set_archivo_record_url("");
                              set_archivo_record_tamano("");
                              toast.info("Récord Académico retirado.");
                            }}
                            className="p-1 rounded-md text-rose-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            title="Borrar Récord Académico adjunto"
                            aria-label="Borrar Récord Académico adjunto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="py-2 text-muted-foreground text-xs">
                        <Upload className="w-5 h-5 text-[#00ABBD] mx-auto mb-1" />
                        <span>Clic para adjuntar Récord Académico</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Subir Historial */}
                <div>
                  <Label className="text-xs font-bold text-[#035683] block mb-1">
                    2. Historial Académico / Kárdex (PDF / Imagen) *
                  </Label>
                  <div className="relative border-2 border-dashed border-[#E5E7EB] hover:border-[#00ABBD] rounded-xl p-3 bg-slate-50 text-center">
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={manejarSubirHistorial}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                    />
                    {archivo_historial_nombre ? (
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-800">
                        <span className="truncate max-w-[240px]">{archivo_historial_nombre}</span>
                        <div className="flex items-center gap-1.5 relative z-20 shrink-0">
                          <Badge variant="outline" className="text-[10px] border-emerald-300">Listo</Badge>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              set_archivo_historial_nombre("");
                              set_archivo_historial_url("");
                              set_archivo_historial_tamano("");
                              toast.info("Historial Académico retirado.");
                            }}
                            className="p-1 rounded-md text-rose-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            title="Borrar Historial Académico adjunto"
                            aria-label="Borrar Historial Académico adjunto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="py-2 text-muted-foreground text-xs">
                        <Upload className="w-5 h-5 text-[#00ABBD] mx-auto mb-1" />
                        <span>Clic para adjuntar Historial Académico</span>
                      </div>
                    )}
                  </div>
                </div>
              </DialogBody>

              <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-slate-50 flex sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => set_modal_carga_academica_abierto(false)}
                  className="h-9 rounded-xl border-[#E5E7EB] text-xs"
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={() => manejarEnviarConvalidacionAcademica()}
                  disabled={subiendo_documentos}
                  className="h-9 px-4 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl text-xs"
                >
                  {subiendo_documentos ? "Subiendo..." : "Subir y Convalidar"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 4: ESTRUCTURA MENTOR / SUPERVISOR VÍA QR (21 REACTIVOS)   */}
      {/* ============================================================== */}
      {pestaña_activa === "mentor" && (
        <div className="space-y-6">
          {/* TAREA-02: TABLA "MIS BECARIOS ASIGNADOS — EVALUACIÓN DE SUPERVISOR (MÓDULO 3)" */}
          <Card className="border-[#00ABBD]/40 bg-white rounded-2xl shadow-xs overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-[#035683]/5 via-[#00ABBD]/5 to-white border-b border-slate-100 pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-[#035683] text-white font-bold text-[10px]">
                    {es_admin ? "Bandeja de Aprobación de Administración" : "Perfil Web del Mentor"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">Módulo 03 · 20% Oficial BUMAND</span>
                </div>
                <CardTitle className="text-base font-bold text-[#035683] flex items-center gap-2 mt-1">
                  <UserCheck className="w-5 h-5 text-[#00ABBD]" />
                  Mis Becarios Asignados — Evaluación de Mentor (Módulo 3)
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  {es_admin
                    ? "Revise y apruebe las calificaciones emitidas por los supervisores diaconales. El supervisor edita la rúbrica y la administración efectúa la aprobación final."
                    : "Llene o edite las calificaciones de desempeño diaconal de sus becarios asignados con validación obligatoria de identidad vía código OTP."}
                </CardDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {es_mentor && (
                  <InsigniaBecariosDesignados cantidad={becarios_asignados_modulo3_filtrados.length} />
                )}
                <Badge variant="outline" className="border-emerald-600 bg-emerald-50 text-emerald-800 font-mono text-xs font-bold px-3 py-1 gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  {becarios_asignados_modulo3_filtrados.filter((b) => b.estado === "aprobado").length} / {becarios_asignados_modulo3_filtrados.length} Aprobados
                </Badge>
                <Badge variant="outline" className="border-[#035683] text-[#035683] font-mono text-xs font-bold px-3 py-1">
                  {becarios_asignados_modulo3_filtrados.filter((b) => b.estado === "evaluado").length} Por Aprobar
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="w-full overflow-x-auto">
              <Table className="min-w-[820px]">
                <TableHeader className="bg-slate-50/70">
                  <TableRow>
                    <TableHead className="w-12 text-center text-xs font-bold text-slate-600">#</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600">Becario y Universidad</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600">Unidad o Agencia Asignada</TableHead>
                    <TableHead className="text-center text-xs font-bold text-slate-600">Estado Módulo 3</TableHead>
                    <TableHead className="text-center text-xs font-bold text-slate-600">Nota (/20 Pts)</TableHead>
                    <TableHead className="text-right text-xs font-bold text-[#035683] pr-5">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {becarios_asignados_modulo3_filtrados.map((bec, idx) => {
                    return (
                      <TableRow key={bec.id} className="hover:bg-slate-50/60">
                        <TableCell className="text-center font-mono text-xs text-slate-500 font-semibold">
                          {idx + 1}
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="text-xs font-bold text-[#035683]">{bec.nombre}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {bec.carrera} · <span className="font-semibold">{bec.universidad}</span>
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-[#00ABBD]" />
                            {bec.unidad_agencia}
                          </span>
                        </TableCell>
                        <TableCell className="text-center">
                          {bec.estado === "aprobado" ? (
                            <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white font-bold text-[10px] gap-1 shadow-2xs">
                              <ShieldCheck className="w-3 h-3 text-white" /> Aprobado por Adm.
                            </Badge>
                          ) : bec.estado === "evaluado" ? (
                            <Badge className="bg-sky-100 text-[#035683] border-sky-300 font-bold text-[10px] gap-1">
                              <CheckCircle2 className="w-3 h-3 text-[#00ABBD]" /> Evaluado (Por Aprobar)
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-amber-400 bg-amber-50 text-amber-800 font-bold text-[10px] gap-1">
                              <Clock className="w-3 h-3 text-amber-600" /> Pendiente Llenado
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {bec.nota_final_20 !== undefined ? (
                            <span className={`text-xs font-mono font-black px-2 py-0.5 rounded-lg border ${
                              bec.estado === "aprobado"
                                ? "text-emerald-800 bg-emerald-50 border-emerald-300"
                                : "text-[#035683] bg-sky-50 border-sky-200"
                            }`}>
                              {bec.nota_final_20.toFixed(1)} / 20 pts
                            </span>
                          ) : (
                            <span className="text-[11px] font-mono text-slate-400 italic">-- / 20</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right pr-5">
                          {es_admin ? (
                            /* VISTA DEL ADMINISTRADOR: REVISA Y APRUEBA SEGÚN ESTADO */
                            <BotonesAccionEvaluacion
                              estado={
                                bec.estado === "aprobado"
                                  ? "completado"
                                  : bec.estado === "evaluado"
                                  ? "pendiente"
                                  : "esperando"
                              }
                              mostrar_revisar={bec.estado !== "pendiente"}
                              texto_revisar="Revisar"
                              titulo_revisar="Revisar rúbrica del mentor (Módulo 3)"
                              alRevisar={() => {
                                set_modal_modo_lectura(true);
                                set_becario_mentor_seleccionado(bec);
                                set_modal_formulario_mentor_abierto(true);
                              }}
                              texto_pendiente="Aprobar"
                              titulo_pendiente="Aprobar y convalidar evaluación del mentor"
                              alEjecutarPendiente={() => manejarAprobarEvaluacion(bec.id)}
                              texto_completado="Aprobado"
                              titulo_completado="Evaluación aprobada — clic para ver rúbrica"
                              alHacerClicCompletado={() => {
                                set_modal_modo_lectura(true);
                                set_becario_mentor_seleccionado(bec);
                                set_modal_formulario_mentor_abierto(true);
                              }}
                              texto_esperando="Pendiente del Tutor"
                            />
                          ) : (
                            /* VISTA DEL SUPERVISOR: REVISA Y EVALÚA SEGÚN ESTADO */
                            <BotonesAccionEvaluacion
                              estado={bec.estado === "pendiente" ? "pendiente" : "completado"}
                              texto_revisar="Revisar"
                              titulo_revisar={
                                bec.estado === "aprobado"
                                  ? "Ver rúbrica aprobada (solo lectura)"
                                  : "Revisar o editar evaluación del mentor"
                              }
                              alRevisar={() => {
                                set_modal_modo_lectura(bec.estado === "aprobado");
                                set_becario_mentor_seleccionado(bec);
                                set_modal_formulario_mentor_abierto(true);
                              }}
                              texto_pendiente="Evaluar"
                              titulo_pendiente="Llenar evaluación de mentoría (Módulo 3)"
                              icono_pendiente="usuario"
                              alEjecutarPendiente={() => {
                                set_modal_modo_lectura(false);
                                set_becario_mentor_seleccionado(bec);
                                set_modal_formulario_mentor_abierto(true);
                              }}
                              texto_completado={bec.estado === "aprobado" ? "Aprobado" : "Evaluado"}
                              titulo_completado={
                                bec.estado === "aprobado"
                                  ? "Evaluación aprobada y cerrada — clic para revisar"
                                  : "Evaluación registrada — clic para editar"
                              }
                              alHacerClicCompletado={() => {
                                set_modal_modo_lectura(bec.estado === "aprobado");
                                set_becario_mentor_seleccionado(bec);
                                set_modal_formulario_mentor_abierto(true);
                              }}
                            />
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              </div>
            </CardContent>
          </Card>

          {/* Modal Oficial de Evaluación del Supervisor / Mentor */}
          {becario_mentor_seleccionado && (
            <FormularioMentorModal
              abierto={modal_formulario_mentor_abierto}
              alCambiarAbierto={set_modal_formulario_mentor_abierto}
              becario_id={becario_mentor_seleccionado.id}
              nombre_becario={becario_mentor_seleccionado.nombre}
              unidad_agencia_inicial={becario_mentor_seleccionado.unidad_agencia}
              evaluacion_inicial={becario_mentor_seleccionado.evaluacion_datos}
              token_qr={becario_mentor_seleccionado.token_qr}
              modalidad_llenado="perfil_supervisor"
              solo_lectura={modal_modo_lectura}
              estado_actual={becario_mentor_seleccionado.estado}
              alAprobar={() => manejarAprobarEvaluacion(becario_mentor_seleccionado.id)}
              alGuardarExito={(nota) => {
                set_becarios_asignados_modulo3((prev) =>
                  prev.map((b) =>
                    b.id === becario_mentor_seleccionado.id
                      ? {
                          ...b,
                          estado: "evaluado",
                          nota_final_20: nota,
                          fecha_evaluacion: new Date().toISOString().substring(0, 10),
                          evaluacion_datos: {
                            ...b.evaluacion_datos,
                            nota_final_20: nota,
                            fecha: new Date().toISOString().substring(0, 10),
                            identidad_verificada: true,
                          },
                        }
                      : b
                  )
                );
              }}
            />
          )}

          <Card className="border-[#E5E7EB] bg-white rounded-2xl shadow-xs">
            <CardHeader className="border-b border-[#E5E7EB]/60 bg-slate-50/50 pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-[#00ABBD] text-[#035683] font-bold text-[10px]">
                      Módulo 03 · 20% Oficial
                    </Badge>
                    <span className="text-xs text-muted-foreground">Evaluador: Mentor Diaconía en Terreno</span>
                  </div>
                  <CardTitle className="text-lg font-bold text-[#035683] flex items-center gap-2">
                    <QrCode className="w-5 h-5 text-[#00ABBD]" />
                    Gobernanza del Instrumento de Mentoría / Práctica Preprofesional (PP²)
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    Banco oficial de 21 reactivos (18 escala 1 a 10 + 3 preguntas abiertas valoradas sobre 10 pts) y código QR institucional.
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    onClick={() => set_modal_qr_mentor_abierto(true)}
                    variant="outline"
                    className="h-10 px-3 border-[#035683] text-[#035683] font-bold rounded-xl text-xs gap-1.5 hover:bg-[#035683]/5"
                  >
                    <QrCode className="w-4 h-4 text-[#00ABBD]" />
                    Ver Código QR
                  </Button>

                  <Button
                    onClick={() => set_modal_preview_mentor_abierto(true)}
                    className="h-10 px-4 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl text-xs gap-2 shadow-xs"
                  >
                    <Eye className="w-4 h-4 text-[#FFB600]" />
                    Vista Previa Rúbrica
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-6 space-y-6">
              {/* Parámetros de Ponderación de Mentoría */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#035683]">Sección I: 18 Reactivos de Desempeño</span>
                    <Badge variant="outline" className="border-slate-300 font-mono text-[10px]">Escala 1 a 10</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Evalúa cumplimiento, calidad, iniciativa, trabajo en equipo, respeto y valores de Diaconía IFD. Promedio directo escalado a <strong>10 Puntos</strong>.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#035683]">Sección II: 3 Preguntas Abiertas (19, 20, 21)</span>
                    <Badge variant="outline" className="border-slate-300 font-mono text-[10px]">Rúbrica Cualitativa</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Aporte del becario (3.33 pts), fortalezas (3.33 pts) y áreas de mejora (3.34 pts), sumando <strong>10 Puntos</strong>. Total del módulo: <strong>20 Puntos</strong>.
                  </p>
                </div>
              </div>

              {/* Lista de los 18 Reactivos Oficiales */}
              <div className="space-y-3">
                <Label className="text-xs font-mono uppercase font-bold text-slate-600">
                  Banco de Reactivos del Mentor (18 Escala 1 a 10)
                </Label>
                <div className="space-y-2">
                  {PREGUNTAS_MENTOR_ESCALA.map((p) => (
                    <div key={p.numero} className="p-3 bg-white rounded-xl border border-slate-200 text-xs flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[#035683]/10 text-[#035683] font-mono font-bold flex items-center justify-center text-[10px]">
                          {p.numero}
                        </span>
                        <span className="text-slate-800 font-medium">{p.enunciado}</span>
                      </div>
                      <Badge variant="outline" className="border-slate-300 font-mono text-[10px] shrink-0">
                        Escala 1 a 10
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Diálogo Modal de Código QR */}
          <Dialog open={modal_qr_mentor_abierto} onOpenChange={set_modal_qr_mentor_abierto}>
            <DialogContent className="sm:max-w-sm p-6 bg-white rounded-2xl text-center space-y-4">
              <DialogHeader>
                <DialogTitle className="text-[#035683] font-bold text-base flex items-center justify-center gap-2">
                  <QrCode className="w-5 h-5 text-[#00ABBD]" />
                  Código QR de Acceso Institucional
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Escanee este código con la cámara de su móvil para acceder al formulario web de evaluación de mentoría.
                </DialogDescription>
              </DialogHeader>
              <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 inline-block mx-auto">
                <div className="w-48 h-48 bg-white border-2 border-[#035683] rounded-xl flex items-center justify-center shadow-inner">
                  <QrCode className="w-36 h-36 text-[#035683]" />
                </div>
                <p className="text-[11px] font-mono text-slate-500 mt-3 font-semibold">
                  bumand.diaconia.bo/evaluacion/mentor
                </p>
              </div>
            </DialogContent>
          </Dialog>

          {/* Diálogo Modal de Vista Previa de Rúbrica */}
          <Dialog open={modal_preview_mentor_abierto} onOpenChange={set_modal_preview_mentor_abierto}>
            <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-y-auto p-6 bg-white rounded-2xl">
              <DialogHeader className="pb-2 border-b border-slate-200">
                <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#00ABBD]" />
                  Vista Previa: Instrumento de Mentoría en Terreno
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Simulación de la rúbrica móvil de 18 notas escalares y 3 campos abiertos que responde el tutor.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-3">
                <div className="p-4 bg-[#035683]/5 border border-[#00ABBD]/30 rounded-xl text-xs space-y-1">
                  <p className="font-bold text-[#035683]">Instrucciones para el Mentor:</p>
                  <p className="text-muted-foreground">Califique de 1 (deficiente) a 10 (excelente) cada reactivo de desempeño profesional y complete las preguntas cualitativas.</p>
                </div>
                <div className="space-y-2">
                  {PREGUNTAS_MENTOR_ESCALA.slice(0, 5).map((p) => (
                    <div key={p.numero} className="p-3 bg-white rounded-xl border border-slate-200 text-xs flex items-center justify-between">
                      <span className="font-medium text-slate-800">{p.numero}. {p.enunciado}</span>
                      <span className="font-mono font-bold text-[#035683] bg-slate-100 px-2 py-1 rounded-lg">10 / 10</span>
                    </div>
                  ))}
                  <p className="text-[11px] text-center text-muted-foreground italic">+ 13 preguntas adicionales en la versión completa</p>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 5: ESTRUCTURA ESCUELA DE LÍDERES / CETI (12 TAREAS)        */}
      {/* ============================================================== */}
      {pestaña_activa === "lideres" && (
        <EscuelaLideresClassroom es_supervisor_o_admin={es_supervisor || es_admin} />
      )}

      {/* ============================================================== */}
      {/* TAB 6: ESTRUCTURA SOCIOECONÓMICA (BIENESTAR 26P)               */}
      {/* ============================================================== */}
      {pestaña_activa === "socioeconomica" && (
        <div className="space-y-6">
          <EvaluacionSocioeconomicaVista />
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 7: PONDERACIONES, RANGOS Y PERIODOS SEMESTRALES            */}
      {/* ============================================================== */}
      {pestaña_activa === "periodos" && (
        <div className="space-y-6">
          {/* Calibración de Ponderaciones Oficiales */}
          <Card className="border-[#00ABBD] bg-white rounded-2xl shadow-xs overflow-hidden">
            <CardHeader className="bg-[#00ABBD]/10 pb-3 border-b border-[#00ABBD]/30">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-[#00ABBD]" />
                    Ponderación Oficial de los 5 Módulos Canónicos (Suma = 100%)
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    Ajuste la distribución porcentual de cada eje evaluativo. Por defecto: 20% equitativo.
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-xs font-mono font-bold px-3 py-1 rounded-full border ${
                    ponderaciones_validas ? "bg-emerald-50 text-emerald-800 border-emerald-300" : "bg-rose-50 text-rose-800 border-rose-300"
                  }`}>
                    Total: {suma_ponderaciones}% {ponderaciones_validas ? "✓" : "≠ 100%"}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      set_ponderacion_temporal({
                        liderazgo: 20,
                        academica: 20,
                        mentor: 20,
                        practicas: 20,
                        socioeconomica: 20,
                      });
                      toast.info("Valores restablecidos a base 20% equitativa.");
                    }}
                    className="h-8 px-3 text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 font-bold rounded-lg text-xs"
                  >
                    Restablecer 20%
                  </Button>
                  <Button
                    size="sm"
                    onClick={manejarGuardarPonderaciones}
                    disabled={!ponderaciones_validas}
                    className="h-8 px-4 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-lg text-xs shadow-xs"
                  >
                    Guardar
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {modulos.map((m) => (
                  <div key={m.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-bold text-slate-800 truncate" title={m.nombre}>
                        {m.nombre.split(" ")[1] || m.nombre}
                      </Label>
                      <span className="font-mono font-bold text-xs text-[#035683]">
                        {ponderacion_temporal[m.clave]}%
                      </span>
                    </div>
                    <Slider
                      min={0}
                      max={50}
                      step={5}
                      value={[ponderacion_temporal[m.clave] ?? 20]}
                      onValueChange={(val) => {
                        const v = Array.isArray(val) ? val[0] : (val as unknown as number);
                        set_ponderacion_temporal((prev) => ({ ...prev, [m.clave]: v }));
                      }}
                      className="cursor-pointer"
                    />
                    <p className="text-[10px] text-muted-foreground truncate">{m.evaluador_rol}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Rangos Oficiales de Aprobación */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold font-display text-[#035683] flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#00ABBD]" />
              Escala y Rangos de Aprobación Oficial Institucional (Diaconía FRIF-IFD)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {RANGOS_APROBACION_OFICIALES.map((r, i) => (
                <div key={i} className="p-4 bg-white rounded-xl border border-[#E5E7EB] space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#035683]">{r.calificacion}</span>
                    <Badge variant="outline" className="font-mono font-bold text-xs border-slate-300">
                      {r.rango} pts
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{r.descripcion}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Criterios de Evaluación Oficiales */}
          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-bold font-display text-[#035683] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#00ABBD]" />
              Matriz Normativa de Criterios Canónicos Semestrales
            </h3>
            <CriteriosEvaluacionTabla
              es_admin={es_admin}
              alActualizarEstructura={(nuevos_criterios) => {
                const encontrarPeso = (prefijo: string, defecto: number) => {
                  const crit = nuevos_criterios.find((c) => c.modulo.startsWith(prefijo));
                  return crit ? crit.puntaje_maximo : defecto;
                };
                const nueva_pond = {
                  academica: encontrarPeso("1.", 20),
                  liderazgo: encontrarPeso("2.", 20),
                  practicas: encontrarPeso("3.", 20),
                  mentor: encontrarPeso("4.", 20),
                  socioeconomica: encontrarPeso("5.", 20),
                };
                set_ponderacion_temporal(nueva_pond);
                set_modulos((prev) =>
                  prev.map((m) => ({
                    ...m,
                    ponderacion_porcentaje: nueva_pond[m.clave] ?? m.ponderacion_porcentaje,
                  }))
                );
              }}
            />
          </div>

          {/* Gestión de Periodos Semestrales */}
          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-bold font-display text-[#035683] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#00ABBD]" />
              Ciclos Semestrales Activos
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {periodos.map((p) => {
                const es_activo = p.id === periodo_activo;
                return (
                  <div
                    key={p.id}
                    onClick={() => set_periodo_activo(p.id)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      es_activo
                        ? "bg-[#035683]/5 border-[#00ABBD] shadow-xs"
                        : "bg-white border-[#E5E7EB] hover:border-slate-300"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-[#035683]">{p.titulo}</span>
                        {p.habilitado ? (
                          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 text-[10px] font-bold">
                            Activo
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-slate-500 border-slate-300 text-[10px]">
                            Cerrado
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">{p.subtitulo}</p>
                      <p className="text-[10px] font-mono text-slate-500">{p.rango}</p>
                    </div>

                    {es_admin && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => alternarEstadoPeriodo(p.id, e)}
                        className="text-xs h-7 border-slate-300 shrink-0"
                      >
                        {p.habilitado ? "Cerrar Ciclo" : "Reabrir Ciclo"}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal para Crear Nuevo Semestre */}
      {/* Modal para Crear Nuevo Semestre */}
      <Dialog open={modal_nuevo_semestre_abierto} onOpenChange={set_modal_nuevo_semestre_abierto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#035683] font-bold text-base flex items-center gap-2">
              <CalendarPlus className="w-5 h-5 text-[#00ABBD]" />
              Apertura de Nuevo Semestre Institucional
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Habilita un nuevo periodo evaluativo con base estándar del 20% y registro de expedientes.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={manejarCrearNuevoSemestre} className="flex flex-col flex-1 min-h-0">
            <DialogBody className="space-y-3">
              <div>
                <Label className="text-xs">Título del Semestre</Label>
                <Input
                  value={nuevo_titulo}
                  onChange={(e) => set_nuevo_titulo(e.target.value)}
                  placeholder="Ej. Semestre I – 2027"
                  className="h-8 text-xs mt-1"
                  required
                />
              </div>
              <div>
                <Label className="text-xs">Descripción / Subtítulo</Label>
                <Input
                  value={nuevo_subtitulo}
                  onChange={(e) => set_nuevo_subtitulo(e.target.value)}
                  placeholder="Ej. Ciclo lectivo regular"
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">Rango de Meses</Label>
                <Input
                  value={nuevo_rango}
                  onChange={(e) => set_nuevo_rango(e.target.value)}
                  placeholder="Ej. Enero – Junio 2027"
                  className="h-8 text-xs mt-1"
                  required
                />
              </div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => set_modal_nuevo_semestre_abierto(false)}>
                Cancelar
              </Button>
              <Button type="submit" size="sm" className="bg-[#035683] hover:bg-[#035683]/90 font-bold">
                Habilitar Semestre
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Diálogo de Confirmación para Borrar PDF Firmado o Reiniciar F-03 desde Tabla (Solo Admin) */}
      <AlertDialog
        open={confirmacion_f03_tabla !== null}
        onOpenChange={(abierto) => {
          if (!abierto && !eliminando_f03_tabla) {
            set_confirmacion_f03_tabla(null);
          }
        }}
      >
        <AlertDialogContent className="z-[70]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-rose-700">
              <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                {confirmacion_f03_tabla?.modo === "documento_firmado"
                  ? "¿Borrar PDF firmado del F-03?"
                  : "¿Reiniciar Evaluación F-03 desde cero?"}
              </span>
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmacion_f03_tabla?.modo === "documento_firmado" ? (
                <>
                  Se eliminará únicamente el PDF o foto firmado del F-03 de{" "}
                  <strong>{confirmacion_f03_tabla.item.nombre}</strong> en la base de datos y en la
                  nube. Las respuestas 1–13 se conservarán intactas y el becario quedará habilitado
                  para volver a subir el documento firmado y sellado.
                </>
              ) : confirmacion_f03_tabla ? (
                <>
                  Se eliminará el documento firmado y se reiniciará por completo la evaluación de
                  iglesia F-03 (respuestas 1–13 y puntaje) de{" "}
                  <strong>{confirmacion_f03_tabla.item.nombre}</strong> en este periodo para que
                  pueda llenarla y subirla desde cero.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={eliminando_f03_tabla}>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              disabled={eliminando_f03_tabla}
              onClick={confirmarEliminacionF03Tabla}
              className="h-10 px-4 rounded-xl font-semibold text-xs bg-rose-600 hover:bg-rose-700 text-white shadow-sm gap-1.5 cursor-pointer"
            >
              {eliminando_f03_tabla ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>
                {eliminando_f03_tabla
                  ? "Procesando..."
                  : confirmacion_f03_tabla?.modo === "documento_firmado"
                  ? "Sí, borrar PDF"
                  : "Sí, reiniciar F-03"}
              </span>
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Visor Estándar Unificado de Archivos */}
      <ModalVisorArchivoEstandar {...visor_archivo.modal_props} />

      {/* Diálogo Institucional de Confirmación (Aprobaciones y Reversiones) */}
      {DialogoConfirmacionInstitucional}
    </div>
  );
}
