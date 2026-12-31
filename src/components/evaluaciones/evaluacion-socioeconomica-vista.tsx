"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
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
  HeartHandshake,
  Users,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Settings,
  PlusCircle,
  Trash2,
  Edit3,
  Save,
  Home,
  Activity,
  Shield,
  GraduationCap,
  Sparkles,
  Search,
  Eye,
  CheckCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { usarAutenticacion } from "@/contextos/autenticacion-contexto";
import {
  esAdministradorAutenticado,
  esMentorAutenticado,
  usarBecariosDesignadosMentor,
} from "@/lib/filtro-mentor";
import { InsigniaBecariosDesignados } from "@/components/ui/insignia-becarios-designados";
import { BotonesAccionEvaluacion } from "./botones-accion-evaluacion";
import { useConfirmacionDialogo } from "@/hooks/useConfirmacionDialogo";
import { clienteApi } from "@/lib/cliente-api";
import { useTiempoReal } from "@/hooks/useTiempoReal";
import {
  PreguntaBienestar,
  OpcionBienestar,
  PREGUNTAS_BIENESTAR_INICIALES,
} from "./evaluaciones-datos-semestre";
import { CuestionarioBienestarModal } from "./cuestionario-bienestar-modal";
import {
  obtenerLetraInciso,
  normalizarIncisoAlfabetico,
  reindexarOpcionesInciso,
} from "@/lib/incisos-bienestar";

export type CategoriaBienestar =
  | "todas"
  | "Hogar e Ingresos"
  | "Salud y Servicios Básicos"
  | "Convivencia y Seguridad"
  | "Estudios y Proyecto de Vida";

export interface PreguntaBienestarExtendida extends PreguntaBienestar {
  categoria?: Exclude<CategoriaBienestar, "todas">;
}

export interface RegistroSocioeconomicoBecario {
  id: number;
  becario_id?: number;
  nombre_completo: string;
  ci: string;
  universidad: string;
  carrera: string;
  respuestas_completadas: number;
  total_preguntas: number;
  puntaje_20: number;
  semaforo: "verde" | "amarillo" | "rojo";
  estado?: "pendiente" | "en_revision" | "aprobado" | "completado" | string;
  convalidado?: boolean;
  observaciones?: string;
  respuestas: Record<number, string>;
  supervisor_id?: number | null;
  supervisor_nombre?: string | null;
}

function obtenerCategoriaPorNumero(numero: number): Exclude<CategoriaBienestar, "todas"> {
  if ((numero >= 1 && numero <= 5) || numero === 16) {
    return "Hogar e Ingresos";
  }
  if (numero >= 6 && numero <= 14) {
    return "Salud y Servicios Básicos";
  }
  if (numero === 15 || (numero >= 17 && numero <= 20)) {
    return "Convivencia y Seguridad";
  }
  return "Estudios y Proyecto de Vida";
}

function normalizarCategoriaBienestar(
  categoria_raw: unknown,
  numero: number
): Exclude<CategoriaBienestar, "todas"> {
  const txt = String(categoria_raw || "").toLowerCase();
  if (txt.includes("hogar") || txt.includes("ingreso") || txt.includes("econom") || txt.includes("identidad")) {
    return "Hogar e Ingresos";
  }
  if (txt.includes("salud") || txt.includes("servicio") || txt.includes("vivienda") || txt.includes("transporte") || txt.includes("nutric")) {
    return "Salud y Servicios Básicos";
  }
  if (txt.includes("convivencia") || txt.includes("seguridad") || txt.includes("entorno") || txt.includes("desarrollo")) {
    return "Convivencia y Seguridad";
  }
  if (txt.includes("estudio") || txt.includes("proyecto") || txt.includes("universit") || txt.includes("futuro")) {
    return "Estudios y Proyecto de Vida";
  }
  return obtenerCategoriaPorNumero(numero);
}

function determinarColorSemaforo(puntaje_20: number): "verde" | "amarillo" | "rojo" {
  if (puntaje_20 >= 12) return "verde";
  if (puntaje_20 >= 8) return "amarillo";
  return "rojo";
}

function normalizarSemaforo(valor: unknown, puntaje_20: number): "verde" | "amarillo" | "rojo" {
  const txt = String(valor || "").toLowerCase();
  if (txt === "rojo" || txt.includes("prioridad") || txt.includes("alta")) return "rojo";
  if (txt === "amarillo" || txt.includes("vulnerable") || txt.includes("media")) return "amarillo";
  if (txt === "verde" || txt.includes("estable")) return "verde";
  return determinarColorSemaforo(puntaje_20);
}

function normalizarMapaRespuestas(raw: unknown): Record<number, string> {
  if (!raw || typeof raw !== "object") return {};
  const resultado: Record<number, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const num = parseInt(String(k).replace(/\D+/g, ""), 10);
    if (isNaN(num) || num < 1) continue;
    const valor_raw =
      typeof v === "string"
        ? v
        : typeof v === "object" && v !== null && "respuesta" in v
        ? (v as { respuesta?: unknown }).respuesta
        : "";
    const inciso = normalizarIncisoAlfabetico(valor_raw);
    if (inciso) {
      resultado[num] = inciso;
    }
  }
  return resultado;
}

function mapearCatalogoDesdeServidor(
  lista_raw: unknown[]
): PreguntaBienestarExtendida[] {
  return lista_raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => {
      const numero = Number(item.numero_orden ?? item.numero ?? idx + 1) || idx + 1;
      const opciones_crudas = Array.isArray(item.opciones) ? item.opciones : [];
      const opciones: OpcionBienestar[] = opciones_crudas.map((op: any, op_idx: number) => {
        const puntaje_num = Number(op?.puntaje ?? 0);
        const puntaje = Number.isFinite(puntaje_num) ? puntaje_num : 0;
        const sem_raw = String(op?.color_semaforo ?? op?.semaforo ?? "").toLowerCase();
        const color_semaforo: "verde" | "amarillo" | "rojo" =
          sem_raw === "verde" || sem_raw === "amarillo" || sem_raw === "rojo"
            ? sem_raw
            : puntaje >= 0.75
            ? "verde"
            : puntaje >= 0.4
            ? "amarillo"
            : "rojo";
        return {
          inciso:
            normalizarIncisoAlfabetico(op?.inciso ?? op?.letra) ||
            obtenerLetraInciso(op_idx),
          texto: String(op?.texto ?? op?.descripcion ?? ""),
          puntaje,
          color_semaforo,
        };
      });
      return {
        id: Number(item.id) || idx + 1,
        numero,
        titulo: String(item.titulo || `Indicador ${numero}`),
        enunciado: String(item.enunciado || item.pregunta || ""),
        categoria: normalizarCategoriaBienestar(item.categoria, numero),
        opciones,
      };
    })
    .sort((a, b) => a.numero - b.numero);
}

const NOMINA_INICIAL_SOCIOECONOMICA: RegistroSocioeconomicoBecario[] = [];

export function EvaluacionSocioeconomicaVista() {
  const { usuario } = usarAutenticacion();
  const { es_mentor, filtrarPorMentor } = usarBecariosDesignadosMentor();
  const rol = usuario?.rol || "becario";
  const es_admin_o_supervisor =
    esAdministradorAutenticado(usuario) || esMentorAutenticado(usuario);
  const es_becario = rol === "becario";

  const {
    confirmarEliminacionRegistro,
    confirmarAccionInstitucional,
    DialogoConfirmacionInstitucional,
  } = useConfirmacionDialogo();

  // Estado del catálogo de 26 preguntas (sujeto a modificación de la institución)
  const [preguntas, set_preguntas] = useState<PreguntaBienestarExtendida[]>(() =>
    PREGUNTAS_BIENESTAR_INICIALES.map((p) => ({
      ...p,
      categoria: obtenerCategoriaPorNumero(p.numero),
    }))
  );

  // Nómina de becarios con sus respuestas y semáforos
  const [nomina_becarios, set_nomina_becarios] = useState<RegistroSocioeconomicoBecario[]>(
    NOMINA_INICIAL_SOCIOECONOMICA
  );
  const [cargando_nomina, set_cargando_nomina] = useState<boolean>(false);

  // Pestaña activa (inicia en la Nómina de Becarios para auditar)
  const [pestaña_activa, set_pestaña_activa] = useState<string>("nomina");

  // Becario seleccionado actualmente en la Pestaña 1
  const [becario_seleccionado_id, set_becario_seleccionado_id] = useState<number>(100);

  // Filtro de categoría/bloque
  const [categoria_activa, set_categoria_activa] = useState<CategoriaBienestar>("todas");

  // Buscador en nómina
  const [busqueda_nomina, set_busqueda_nomina] = useState<string>("");

  // Respuestas activas en el cuestionario en pantalla
  const [respuestas_activas, set_respuestas_activas] = useState<Record<number, string>>({});

  const [guardando_evaluacion, set_guardando_evaluacion] = useState<boolean>(false);
  const [becario_enviado, set_becario_enviado] = useState<boolean>(false);

  // Modal de inspección rápida opcional
  const [modal_bienestar_abierto, set_modal_bienestar_abierto] = useState<boolean>(false);

  // Modal de Revisión y Calificación Socioeconómica (Acción "Revisar")
  const [modal_revision_abierto, set_modal_revision_abierto] = useState<boolean>(false);
  const [becario_en_revision, set_becario_en_revision] = useState<RegistroSocioeconomicoBecario | null>(null);
  const [puntaje_revision_input, set_puntaje_revision_input] = useState<string>("0.0");
  const [semaforo_revision_input, set_semaforo_revision_input] = useState<"verde" | "amarillo" | "rojo">("verde");
  const [observaciones_revision_input, set_observaciones_revision_input] = useState<string>("");
  const [respuestas_revision, set_respuestas_revision] = useState<Record<number, string>>({});
  const [guardando_revision_modal, set_guardando_revision_modal] = useState<boolean>(false);
  const [aprobando_becario_id, set_aprobando_becario_id] = useState<number | null>(null);
  const [eliminando_becario_id, set_eliminando_becario_id] = useState<number | null>(null);

  // Estados para edición institucional de preguntas (Pestaña 3)
  const [pregunta_editando_id, set_pregunta_editando_id] = useState<number | null>(null);
  const [form_titulo, set_form_titulo] = useState<string>("");
  const [form_enunciado, set_form_enunciado] = useState<string>("");
  const [form_categoria, set_form_categoria] = useState<Exclude<CategoriaBienestar, "todas">>("Hogar e Ingresos");
  const [form_opciones, set_form_opciones] = useState<OpcionBienestar[]>([]);
  const [guardando_catalogo, set_guardando_catalogo] = useState<boolean>(false);
  const [cambios_catalogo_pendientes, set_cambios_catalogo_pendientes] = useState<boolean>(false);

  const cargarNominaSocioeconomica = useCallback(async () => {
    set_cargando_nomina(true);
    try {
      const respuesta = await clienteApi.get<unknown>("/evaluaciones/socioeconomica/nomina");
      const lista_cruda = Array.isArray(respuesta)
        ? respuesta
        : respuesta && typeof respuesta === "object" && "registros" in respuesta && Array.isArray((respuesta as { registros: unknown[] }).registros)
        ? (respuesta as { registros: unknown[] }).registros
        : [];

      if (lista_cruda.length > 0) {
        const mapeada: RegistroSocioeconomicoBecario[] = lista_cruda.map((raw: any, index: number) => {
          const id_resuelto = Number(raw.becario_id || raw.id || index + 1);
          const puntaje_20 =
            raw.puntaje_sobre_20 !== undefined && raw.puntaje_sobre_20 !== null
              ? Number(raw.puntaje_sobre_20)
              : raw.puntaje_20 !== undefined && raw.puntaje_20 !== null
              ? Number(raw.puntaje_20)
              : raw.puntaje !== undefined && raw.puntaje !== null
              ? Number(raw.puntaje) <= 20
                ? Number(raw.puntaje)
                : Number(((Number(raw.puntaje) / 100) * 20).toFixed(1))
              : 0;

          const contestadas_raw =
            raw.respuestas_contestadas !== undefined
              ? Number(raw.respuestas_contestadas)
              : raw.respuestas_completadas !== undefined
              ? Number(raw.respuestas_completadas)
              : puntaje_20 > 0
              ? 26
              : 0;
          const respuestas_norm =
            contestadas_raw > 0
              ? normalizarMapaRespuestas(
                  raw.respuestas_detalle || raw.respuestas || raw.datos_formulario?.respuestas
                )
              : {};
          const contestadas = contestadas_raw;

          const convalidado =
            raw.convalidado !== undefined
              ? Boolean(raw.convalidado)
              : raw.estado === "aprobado" || raw.estado === "convalidado";

          const estado_resuelto = convalidado
            ? "aprobado"
            : raw.estado === "pendiente"
            ? "pendiente"
            : "en_revision";

          return {
            id: id_resuelto,
            becario_id: id_resuelto,
            nombre_completo: raw.nombre_completo || raw.nombre || `Becario #${id_resuelto}`,
            ci: raw.ci || "S/N",
            universidad: raw.universidad || "UMSA",
            carrera: raw.carrera || "Carrera Universitaria",
            respuestas_completadas: contestadas,
            total_preguntas: Number(raw.total_preguntas || 26),
            puntaje_20: Number(puntaje_20.toFixed(1)),
            semaforo: normalizarSemaforo(raw.semaforo, puntaje_20),
            estado: estado_resuelto,
            convalidado,
            observaciones:
              raw.observaciones ||
              (convalidado
                ? "Evaluación socioeconómica convalidada por Trabajo Social."
                : "Enviada desde aplicación móvil BUMAND. Pendiente de revisión."),
            respuestas: respuestas_norm,
            supervisor_id: raw.supervisor_id ?? raw.becario?.supervisor_id ?? raw.becario?.supervisor?.id ?? null,
            supervisor_nombre: raw.supervisor_nombre ?? raw.becario?.supervisor?.nombre ?? null,
          };
        });
        set_nomina_becarios(mapeada);
      } else {
        set_nomina_becarios([]);
      }
    } catch (_e) {
      // Mantiene la nómina inicial de respaldo si el servidor aún no responde
    } finally {
      set_cargando_nomina(false);
    }
  }, []);

  const cargarCatalogoPreguntas = useCallback(async () => {
    try {
      const respuesta = await clienteApi.get<unknown>("/evaluaciones/cuestionario-bienestar");
      if (Array.isArray(respuesta) && respuesta.length > 0) {
        const mapeadas = mapearCatalogoDesdeServidor(respuesta);
        if (mapeadas.length > 0) {
          set_preguntas(mapeadas);
          try {
            localStorage.setItem(
              "bumand_cuestionario_bienestar_preguntas",
              JSON.stringify(mapeadas)
            );
          } catch {
            // Ignorar cuota de almacenamiento
          }
          return;
        }
      }
    } catch {
      // Respaldo a caché local si el servidor no responde
    }

    try {
      const guardado = localStorage.getItem("bumand_cuestionario_bienestar_preguntas");
      if (guardado) {
        const parseado = JSON.parse(guardado);
        if (Array.isArray(parseado) && parseado.length > 0) {
          set_preguntas(mapearCatalogoDesdeServidor(parseado));
        }
      }
    } catch {
      // Mantener las 26 preguntas oficiales por defecto
    }
  }, []);

  useEffect(() => {
    cargarNominaSocioeconomica();
    cargarCatalogoPreguntas();
  }, [cargarNominaSocioeconomica, cargarCatalogoPreguntas]);

  useTiempoReal({
    eventos: {
      evaluacion_actualizada: () => {
        cargarNominaSocioeconomica();
        cargarCatalogoPreguntas();
      },
    },
  });

  const nomina_para_rol = useMemo(
    () => filtrarPorMentor(nomina_becarios),
    [nomina_becarios, filtrarPorMentor]
  );

  useEffect(() => {
    if (
      nomina_para_rol.length > 0 &&
      !nomina_para_rol.some((b) => b.id === becario_seleccionado_id)
    ) {
      set_becario_seleccionado_id(nomina_para_rol[0].id);
      set_respuestas_activas({ ...nomina_para_rol[0].respuestas });
    }
  }, [nomina_para_rol, becario_seleccionado_id]);

  // Sincronizar respuestas cuando cambia el becario seleccionado
  const becario_actual = useMemo(() => {
    return (
      nomina_para_rol.find((b) => b.id === becario_seleccionado_id) ||
      nomina_para_rol[0] ||
      nomina_becarios[0]
    );
  }, [nomina_para_rol, nomina_becarios, becario_seleccionado_id]);

  const seleccionarBecario = (nuevo_id: number) => {
    set_becario_seleccionado_id(nuevo_id);
    const encontrado = nomina_para_rol.find((b) => b.id === nuevo_id);
    if (encontrado) {
      set_respuestas_activas({ ...encontrado.respuestas });
    }
  };

  const abrirModalRevisionBecario = (becario: RegistroSocioeconomicoBecario) => {
    set_becario_seleccionado_id(becario.id);
    set_respuestas_activas({ ...becario.respuestas });
    set_becario_en_revision(becario);
    set_puntaje_revision_input(becario.puntaje_20.toFixed(1));
    set_semaforo_revision_input(becario.semaforo);
    set_observaciones_revision_input(
      becario.observaciones ||
        "Evaluación socioeconómica de 26 preguntas revisada conforme a criterios de Bienestar Universitario."
    );
    set_respuestas_revision({ ...becario.respuestas });
    set_modal_revision_abierto(true);
  };

  const guardarRevisionModal = async (aprobar_directo = false) => {
    if (!becario_en_revision) return;
    const puntaje_num = Math.min(Math.max(parseFloat(puntaje_revision_input) || 0, 0), 20);
    const id_destino = becario_en_revision.becario_id || becario_en_revision.id;
    const puntaje_modificado =
      Number(puntaje_num.toFixed(1)) !== Number(becario_en_revision.puntaje_20.toFixed(1));
    const convalidado_final = aprobar_directo
      ? true
      : puntaje_modificado
      ? false
      : Boolean(becario_en_revision.convalidado);

    set_guardando_revision_modal(true);
    try {
      const payload = {
        becario_id: id_destino,
        puntaje_sobre_20: puntaje_num,
        semaforo: semaforo_revision_input,
        observaciones: observaciones_revision_input,
        respuestas: respuestas_revision,
        convalidado: convalidado_final,
      };

      if (aprobar_directo) {
        await clienteApi.patch(`/evaluaciones/socioeconomica/${id_destino}/aprobar`, payload);
      } else {
        await clienteApi.patch(`/evaluaciones/socioeconomica/${id_destino}/revisar`, payload);
      }

      const nuevo_estado = convalidado_final ? "aprobado" : "en_revision";
      set_nomina_becarios((prev) =>
        prev.map((item) =>
          item.id === becario_en_revision.id
            ? {
                ...item,
                puntaje_20: Number(puntaje_num.toFixed(1)),
                semaforo: semaforo_revision_input,
                observaciones: observaciones_revision_input,
                respuestas: { ...respuestas_revision },
                respuestas_completadas: Object.keys(respuestas_revision).length || 26,
                estado: nuevo_estado,
                convalidado: convalidado_final,
              }
            : item
        )
      );
      set_respuestas_activas({ ...respuestas_revision });

      toast.success(
        aprobar_directo
          ? "Evaluación Socioeconómica Aprobada y Convalidada"
          : "Revisión de Evaluación Socioeconómica Guardada",
        {
          description: `${becario_en_revision.nombre_completo} · Puntaje: ${puntaje_num.toFixed(1)} / 20 pts.`,
        }
      );
      set_modal_revision_abierto(false);
    } catch (error) {
      const msg =
        (error as { mensaje?: string; message?: string })?.mensaje ||
        (error as { mensaje?: string; message?: string })?.message ||
        "No se pudo guardar la revisión socioeconómica.";
      toast.error("Error al guardar revisión", { description: msg });
    } finally {
      set_guardando_revision_modal(false);
    }
  };

  const aprobarDirectamenteBecario = (becario: RegistroSocioeconomicoBecario) => {
    const id_destino = becario.becario_id || becario.id;
    confirmarAccionInstitucional({
      titulo: "¿Confirmar aprobación socioeconómica?",
      descripcion: `Está por aprobar y convalidar la Evaluación Socioeconómica de ${becario.nombre_completo} (${becario.puntaje_20.toFixed(1)} / 20 pts, ${becario.respuestas_completadas}/${becario.total_preguntas} respuestas).${
        becario.respuestas_completadas === 0
          ? " Atención: el becario aún figura con 0 respuestas registradas."
          : ""
      }`,
      texto_confirmar: "Sí, aprobar y convalidar",
      texto_cancelar: "Cancelar",
      tipo: becario.respuestas_completadas === 0 ? "advertencia" : "primario",
      onConfirmar: async () => {
        set_aprobando_becario_id(becario.id);
        try {
          await clienteApi.patch(`/evaluaciones/socioeconomica/${id_destino}/aprobar`, {
            becario_id: id_destino,
            puntaje_sobre_20: becario.puntaje_20,
            semaforo: becario.semaforo,
            observaciones:
              becario.observaciones || "Evaluación socioeconómica aprobada y convalidada por Administración.",
            convalidado: true,
          });

          set_nomina_becarios((prev) =>
            prev.map((item) =>
              item.id === becario.id
                ? {
                    ...item,
                    estado: "aprobado",
                    convalidado: true,
                    observaciones:
                      item.observaciones || "Evaluación socioeconómica aprobada y convalidada por Administración.",
                  }
                : item
            )
          );

          toast.success("Evaluación Socioeconómica Aprobada", {
            description: `Se convalidó la calificación de ${becario.nombre_completo} (${becario.puntaje_20.toFixed(1)} / 20 pts).`,
          });
        } catch {
          toast.error("No se pudo aprobar la evaluación socioeconómica en el servidor.");
        } finally {
          set_aprobando_becario_id(null);
        }
      },
    });
  };

  const eliminarEvaluacionBecario = (
    becario: RegistroSocioeconomicoBecario,
    cerrar_modal_al_final = false
  ) => {
    const id_destino = becario.becario_id || becario.id;
    confirmarEliminacionRegistro({
      titulo: "¿Eliminar evaluación socioeconómica?",
      descripcion: `Se eliminará la evaluación registrada de ${becario.nombre_completo} (${becario.puntaje_20.toFixed(1)} / 20 pts) y quedará nuevamente en estado Pendiente para que el becario pueda volver a realizar el cuestionario desde la app móvil o la web.`,
      nombre_item: `Evaluación Socioeconómica · ${becario.nombre_completo}`,
      onConfirmar: async () => {
        set_eliminando_becario_id(becario.id);
        try {
          await clienteApi.delete(`/evaluaciones/socioeconomica/${id_destino}`);

          set_nomina_becarios((prev) =>
            prev.map((item) =>
              item.id === becario.id
                ? {
                    ...item,
                    respuestas_completadas: 0,
                    puntaje_20: 0,
                    semaforo: "amarillo",
                    estado: "pendiente",
                    convalidado: false,
                    observaciones: "Evaluación socioeconómica pendiente de registro.",
                    respuestas: {},
                  }
                : item
            )
          );

          if (becario_seleccionado_id === becario.id) {
            set_respuestas_activas({});
          }

          if (cerrar_modal_al_final) {
            set_modal_revision_abierto(false);
            set_becario_en_revision(null);
          }

          await cargarNominaSocioeconomica();
        } catch (error) {
          const msg =
            (error as { mensaje?: string; message?: string })?.mensaje ||
            (error as { mensaje?: string; message?: string })?.message ||
            "No se pudo eliminar la evaluación socioeconómica.";
          toast.error("Error al eliminar evaluación", { description: msg });
          throw error;
        } finally {
          set_eliminando_becario_id(null);
        }
      },
      mensaje_exito: `Evaluación de ${becario.nombre_completo} eliminada. El becario ya puede volver a realizarla.`,
    });
  };

  const seleccionarInciso = (numero_pregunta: number, inciso: string) => {
    set_respuestas_activas((prev) => ({
      ...prev,
      [numero_pregunta]: inciso,
    }));
  };

  // Cálculo en tiempo real del progreso y puntaje sobre 20 pts
  const total_preguntas = preguntas.length;
  const total_respondidas = preguntas.filter((p) => Boolean(respuestas_activas[p.numero])).length;
  const porcentaje_progreso = total_preguntas > 0 ? Math.round((total_respondidas / total_preguntas) * 100) : 100;

  const puntaje_calculado_20 = useMemo(() => {
    let suma_puntos = 0;
    let max_puntos = 0;

    preguntas.forEach((p) => {
      const inciso_elegido = respuestas_activas[p.numero];
      const opcion_elegida = p.opciones.find((o) => o.inciso === inciso_elegido);
      const max_opcion = Math.max(...p.opciones.map((o) => o.puntaje), 1.0);
      max_puntos += max_opcion;
      if (opcion_elegida) {
        suma_puntos += opcion_elegida.puntaje;
      }
    });

    if (max_puntos === 0 || Object.keys(respuestas_activas).length === 0) return 0;
    const calculado = (suma_puntos / max_puntos) * 20;
    return Math.min(Math.max(Number(calculado.toFixed(1)), 0), 20);
  }, [preguntas, respuestas_activas]);

  const semaforo_tiempo_real = determinarColorSemaforo(puntaje_calculado_20);

  // Preguntas filtradas por categoría
  const preguntas_filtradas = useMemo(() => {
    if (categoria_activa === "todas") return preguntas;
    return preguntas.filter(
      (p) => (p.categoria || obtenerCategoriaPorNumero(p.numero)) === categoria_activa
    );
  }, [preguntas, categoria_activa]);

  // Guardar evaluación socioeconómica (Admin/Supervisor)
  const manejarGuardarEvaluacionSocioeconomica = async () => {
    if (!becario_actual) {
      toast.error("No hay un becario seleccionado para guardar la evaluación.");
      return;
    }
    set_guardando_evaluacion(true);
    try {
      const id_destino = becario_actual.becario_id || becario_actual.id;
      await clienteApi
        .patch(`/evaluaciones/socioeconomica/${id_destino}/revisar`, {
          becario_id: id_destino,
          puntaje_sobre_20: puntaje_calculado_20,
          semaforo: semaforo_tiempo_real,
          respuestas: respuestas_activas,
        })
        .catch(async () => {
          await clienteApi
            .post("/evaluaciones/receptor/socioeconomica", {
              becario_id: id_destino,
              respuestas: respuestas_activas,
              puntaje_obtenido: puntaje_calculado_20,
              semaforo: semaforo_tiempo_real,
            })
            .catch(() => {});
        });

      set_nomina_becarios((prev) =>
        prev.map((item) =>
          item.id === becario_actual.id
            ? {
                ...item,
                respuestas: { ...respuestas_activas },
                respuestas_completadas: total_respondidas,
                total_preguntas,
                puntaje_20: puntaje_calculado_20,
                semaforo: semaforo_tiempo_real,
              }
            : item
        )
      );

      toast.success("Evaluación Socioeconómica guardada exitosamente", {
        description: `${becario_actual.nombre_completo} · Nota: ${puntaje_calculado_20.toFixed(1)} / 20 pts`,
      });
    } catch (_error) {
      toast.error("No se pudo guardar la evaluación socioeconómica.");
    } finally {
      set_guardando_evaluacion(false);
    }
  };

  // Enviar autollenado del becario (sin mostrar puntajes numéricos ni porcentajes)
  const manejarEnviarAutollenadoBecario = () => {
    confirmarAccionInstitucional({
      titulo: "¿Enviar Evaluación Socioeconómica Semestral?",
      descripcion: `Ha respondido ${total_respondidas} de ${total_preguntas} preguntas del Cuestionario de Bienestar Personal, Social y Universitario. Sus respuestas serán remitidas al área de Trabajo Social de Diaconía FRIF-IFD.`,
      texto_confirmar: "Sí, enviar mi cuestionario",
      texto_cancelar: "Revisar respuestas",
      tipo: "primario",
      onConfirmar: async () => {
        const becario_id_envio = usuario?.becario_id || usuario?.id;
        if (!becario_id_envio) {
          toast.error("Sesión de becario no identificada.");
          return;
        }
        try {
          await clienteApi.post("/evaluaciones/receptor/socioeconomica", {
            becario_id: becario_id_envio,
            respuestas: respuestas_activas,
          });
          set_becario_enviado(true);
          toast.success("Cuestionario de Bienestar Universitario enviado correctamente", {
            description:
              "Sus respuestas han sido registradas en su expediente semestral de Trabajo Social.",
          });
        } catch {
          toast.error("No se pudo enviar el cuestionario al servidor. Intenta nuevamente.");
        }
      },
    });
  };

  // Funciones del Editor Institucional (Pestaña 3)
  const iniciarEdicionPregunta = (pregunta: PreguntaBienestarExtendida) => {
    set_pregunta_editando_id(pregunta.id);
    set_form_titulo(pregunta.titulo);
    set_form_enunciado(pregunta.enunciado);
    set_form_categoria(pregunta.categoria || obtenerCategoriaPorNumero(pregunta.numero));
    set_form_opciones(reindexarOpcionesInciso(pregunta.opciones.map((o) => ({ ...o }))));
  };

  const actualizarOpcionEnEdicion = (
    indice: number,
    campo: keyof OpcionBienestar,
    valor: string | number
  ) => {
    set_form_opciones((prev) =>
      prev.map((op, i) => (i === indice ? { ...op, [campo]: valor } : op))
    );
  };

  const anadirOpcionEnEdicion = () => {
    set_form_opciones((prev) => {
      const siguiente_inciso = obtenerLetraInciso(prev.length);
      return [
        ...prev,
        {
          inciso: siguiente_inciso,
          texto: "",
          puntaje: 0.5,
          color_semaforo: "amarillo",
        },
      ];
    });
  };

  const eliminarOpcionEnEdicion = (indice: number) => {
    set_form_opciones((prev) => {
      if (prev.length <= 1) {
        toast.warning("Cada pregunta debe conservar al menos una opción.");
        return prev;
      }
      const restantes = prev.filter((_, i) => i !== indice);
      return reindexarOpcionesInciso(restantes);
    });
  };

  const aplicarEdicionPregunta = () => {
    if (!pregunta_editando_id) return;
    if (form_opciones.length === 0) {
      toast.error("Agregue al menos una opción antes de aplicar los cambios.");
      return;
    }
    const opciones_limpias: OpcionBienestar[] = reindexarOpcionesInciso(
      form_opciones.map((op) => {
        const puntaje_num = Number.isFinite(Number(op.puntaje))
          ? Math.max(Number(op.puntaje), 0)
          : 0;
        const color_semaforo: "verde" | "amarillo" | "rojo" =
          puntaje_num >= 0.75
            ? "verde"
            : puntaje_num >= 0.4
            ? "amarillo"
            : "rojo";
        return {
          ...op,
          texto: op.texto.trim() || `Opción ${op.inciso}`,
          puntaje: puntaje_num,
          color_semaforo,
        };
      })
    );

    set_preguntas((prev) =>
      prev.map((p) =>
        p.id === pregunta_editando_id
          ? {
              ...p,
              titulo: form_titulo.trim() || p.titulo,
              enunciado: form_enunciado.trim() || p.enunciado,
              categoria: form_categoria,
              opciones: opciones_limpias,
            }
          : p
      )
    );
    set_pregunta_editando_id(null);
    set_cambios_catalogo_pendientes(true);
    toast.success("Pregunta modificada en el catálogo activo", {
      description: `Se configuraron ${opciones_limpias.length} opciones (${opciones_limpias[0].inciso} – ${opciones_limpias[opciones_limpias.length - 1].inciso}). Presione 'Guardar Catálogo Institucional' para publicar los cambios.`,
    });
  };

  const manejarAnadirPregunta = () => {
    const nuevo_numero = preguntas.length + 1;
    const nueva_pregunta: PreguntaBienestarExtendida = {
      id: Date.now(),
      numero: nuevo_numero,
      titulo: `Indicador Socioeconómico ${nuevo_numero}`,
      enunciado: "¿Ingrese el enunciado oficial de la nueva pregunta del cuestionario de bienestar?",
      categoria: "Estudios y Proyecto de Vida",
      opciones: [
        { inciso: "A", texto: "Condición favorable y estable.", puntaje: 1.0, color_semaforo: "verde" },
        { inciso: "B", texto: "Condición regular o intermedia.", puntaje: 0.5, color_semaforo: "amarillo" },
        { inciso: "C", texto: "Condición de vulnerabilidad prioritaria.", puntaje: 0.0, color_semaforo: "rojo" },
        { inciso: "D", texto: "Caso especial sujeto a seguimiento.", puntaje: 0.5, color_semaforo: "amarillo" },
      ],
    };
    set_preguntas((prev) => [...prev, nueva_pregunta]);
    set_cambios_catalogo_pendientes(true);
    iniciarEdicionPregunta(nueva_pregunta);
    toast.success(`Pregunta #${nuevo_numero} añadida al instrumento institucional`, {
      description: "Puede añadir todas las opciones que necesite (A..Z, AA, AB...) desde el editor.",
    });
  };

  const manejarGuardarCatalogoInstitucional = async () => {
    set_guardando_catalogo(true);
    try {
      const payload_preguntas = preguntas.map((p, idx) => ({
        id: Number.isInteger(p.id) && p.id > 0 && p.id <= 2147483647 ? p.id : undefined,
        numero_orden: idx + 1,
        titulo: p.titulo.trim() || `Indicador ${idx + 1}`,
        enunciado: p.enunciado.trim(),
        categoria: p.categoria || obtenerCategoriaPorNumero(idx + 1),
        activa: true,
        opciones: reindexarOpcionesInciso(p.opciones).map((o) => ({
          inciso: o.inciso,
          texto: o.texto.trim(),
          puntaje: Number.isFinite(Number(o.puntaje)) ? Math.max(Number(o.puntaje), 0) : 0,
          semaforo:
            o.color_semaforo ||
            (Number(o.puntaje) >= 0.75
              ? "verde"
              : Number(o.puntaje) >= 0.4
              ? "amarillo"
              : "rojo"),
        })),
      }));

      const guardadas_servidor = await clienteApi.put<unknown>(
        "/evaluaciones/cuestionario-bienestar",
        { preguntas: payload_preguntas }
      );

      const catalogo_final =
        Array.isArray(guardadas_servidor) && guardadas_servidor.length > 0
          ? mapearCatalogoDesdeServidor(guardadas_servidor)
          : preguntas.map((p, idx) => ({ ...p, numero: idx + 1 }));

      set_preguntas(catalogo_final);
      set_cambios_catalogo_pendientes(false);
      localStorage.setItem(
        "bumand_cuestionario_bienestar_preguntas",
        JSON.stringify(catalogo_final)
      );

      await cargarNominaSocioeconomica();

      toast.success("Catálogo del Cuestionario de Bienestar actualizado institucionalmente", {
        description: `Se guardaron ${catalogo_final.length} preguntas activas y quedaron disponibles en la web y en la APK.`,
      });
    } catch (error) {
      const msg =
        (error as { mensaje?: string; message?: string })?.mensaje ||
        (error as { mensaje?: string; message?: string })?.message ||
        "Error al guardar la configuración del cuestionario en el servidor.";
      toast.error("No se pudo guardar el catálogo", { description: msg });
    } finally {
      set_guardando_catalogo(false);
    }
  };

  const nomina_filtrada = useMemo(() => {
    const termino = busqueda_nomina.trim().toLowerCase();
    if (!termino) return nomina_para_rol;
    return nomina_para_rol.filter(
      (b) =>
        (b.nombre_completo || "").toLowerCase().includes(termino) ||
        (b.ci || "").toLowerCase().includes(termino) ||
        (b.universidad || "").toLowerCase().includes(termino) ||
        (b.carrera || "").toLowerCase().includes(termino)
    );
  }, [nomina_para_rol, busqueda_nomina]);

  const categorias_filtro: { id: CategoriaBienestar; etiqueta: string; icono: React.ElementType }[] = [
    { id: "todas", etiqueta: `Todas (${preguntas.length})`, icono: FileText },
    { id: "Hogar e Ingresos", etiqueta: "Hogar e Ingresos", icono: Home },
    { id: "Salud y Servicios Básicos", etiqueta: "Salud y Servicios Básicos", icono: Activity },
    { id: "Convivencia y Seguridad", etiqueta: "Convivencia y Seguridad", icono: Shield },
    { id: "Estudios y Proyecto de Vida", etiqueta: "Estudios y Proyecto de Vida", icono: GraduationCap },
  ];

  return (
    <div className="space-y-6">
      {/* 1. CABECERA INSTITUCIONAL DEL MÓDULO 05 */}
      <Card className="border-[#E5E7EB] bg-gradient-to-r from-[#035683] via-[#09477e] to-[#035683] text-white rounded-2xl shadow-md overflow-hidden relative">
        <div className="absolute top-0 right-0 w-72 h-72 bg-radial from-[#00ABBD]/20 via-transparent to-transparent pointer-events-none" />
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#00ABBD]/20 border border-[#00ABBD]/40 flex items-center justify-center shrink-0 text-[#FFB600]">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-[#FFB600] text-[#035683] font-bold text-[11px] uppercase px-2.5 py-0.5">
                    MÓDULO 05 · TRABAJO SOCIAL Y BIENESTAR UNIVERSITARIO
                  </Badge>
                  <span className="text-xs text-[#00ABBD] font-mono font-semibold">
                    Instrumento Oficial · {preguntas.length} Preguntas (Sujeto a modificación de la institución)
                  </span>
                </div>
                <h1 className="text-lg sm:text-xl font-bold font-display text-white leading-snug">
                  Evaluación Socioeconómica — Cuestionario de Bienestar Personal, Social y Universitario ({preguntas.length} Preguntas)
                </h1>
                {es_admin_o_supervisor ? (
                  <p className="text-xs text-white/85 leading-relaxed max-w-4xl">
                    Ponderación oficial de <strong>20 puntos (20%)</strong> dentro de la Matriz de Evaluación Semestral para el seguimiento integral de Trabajo Social y Bienestar Universitario.
                  </p>
                ) : (
                  <p className="text-xs text-white/85 leading-relaxed max-w-4xl">
                    Instrumento semestral de acompañamiento de Trabajo Social de la Fundación Diaconía FRIF-IFD. Seleccione con sinceridad una opción en cada una de las {preguntas.length} preguntas según su situación actual de hogar, salud, convivencia y estudios.
                  </p>
                )}
              </div>
            </div>

            {es_admin_o_supervisor && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {es_mentor && (
                  <InsigniaBecariosDesignados
                    cantidad={nomina_para_rol.length}
                    className="bg-white/15 text-white border-white/30"
                  />
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => set_modal_bienestar_abierto(true)}
                  className="h-9 px-3.5 bg-white/10 hover:bg-white/20 text-white border-white/25 rounded-xl text-xs font-bold flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5 text-[#FFB600]" />
                  Vista Modal Rápida
                </Button>
                <Button
                  size="sm"
                  onClick={() => set_pestaña_activa("configuracion")}
                  className="h-9 px-3.5 bg-[#00ABBD] hover:bg-[#00ABBD]/90 text-[#035683] font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-xs"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Editar {preguntas.length} Preguntas
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 2. VISTA PARA ADMINISTRADOR O SUPERVISOR */}
      {es_admin_o_supervisor && (
        <>
          {/* 4 Tarjetas KPI Superiores */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* KPI 1: Becarios Evaluados */}
            <Card className="border-[#E5E7EB] bg-white rounded-xl shadow-xs">
              <CardContent className="p-5 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-[11px] font-mono text-muted-foreground uppercase font-bold">
                    Becarios Evaluados
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-display font-bold text-[#035683]">
                    {(() => {
                      const evaluados = nomina_para_rol.filter(
                        (b) => b.respuestas_completadas > 0 || b.convalidado
                      ).length;
                      return es_mentor
                        ? `${evaluados} / ${nomina_para_rol.length} designados`
                        : `${evaluados} / ${nomina_para_rol.length}`;
                    })()}
                  </h3>
                  <p className="text-xs text-emerald-700 font-semibold">
                    {nomina_para_rol.filter((b) => b.respuestas_completadas > 0 || b.convalidado).length > 0
                      ? "Registros recibidos desde servidor"
                      : "Sin respuestas registradas aún"}
                  </p>
                </div>
                <div className="p-3 bg-[#035683]/10 rounded-xl">
                  <Users className="w-7 h-7 text-[#035683]" />
                </div>
              </CardContent>
            </Card>

            

            {/* KPI 3: Promedio Socioeconómico */}
            <Card className="border-[#E5E7EB] bg-white rounded-xl shadow-xs">
              <CardContent className="p-5 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-[11px] font-mono text-muted-foreground uppercase font-bold">
                    Promedio Socioeconómico
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-display font-bold text-[#035683]">
                    {(() => {
                      const evaluados = nomina_para_rol.filter(
                        (b) => b.respuestas_completadas > 0 || b.convalidado
                      );
                      const prom =
                        evaluados.length > 0
                          ? evaluados.reduce((acc, b) => acc + b.puntaje_20, 0) / evaluados.length
                          : 0;
                      return prom.toFixed(1);
                    })()} <span className="text-sm font-normal text-muted-foreground">/ 20 pts</span>
                  </h3>
                  <p className="text-xs text-[#00ABBD] font-semibold">
                    Base 20 puntos (Ponderación 20%)
                  </p>
                </div>
                <div className="p-3 bg-[#00ABBD]/10 rounded-xl">
                  <HeartHandshake className="w-7 h-7 text-[#00ABBD]" />
                </div>
              </CardContent>
            </Card>

            {/* KPI 4: Instrumento Institucional */}
            <Card className="border-[#E5E7EB] bg-white rounded-xl shadow-xs">
              <CardContent className="p-5 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-[11px] font-mono text-muted-foreground uppercase font-bold">
                    Instrumento Institucional
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-display font-bold text-[#035683]">
                    {preguntas.length} <span className="text-sm font-normal text-muted-foreground">Preguntas Activas</span>
                  </h3>
                  <p className="text-xs text-amber-700 font-semibold">
                    Sujeto a modificación
                  </p>
                </div>
                <div className="p-3 bg-amber-500/10 rounded-xl">
                  <FileText className="w-7 h-7 text-amber-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 3 Pestañas dentro de la página */}
          <Tabs value={pestaña_activa} onValueChange={set_pestaña_activa} className="space-y-6">
            <div className="bg-white p-2 rounded-2xl border border-[#E5E7EB] shadow-2xs overflow-x-auto">
              <TabsList className="bg-slate-100 p-1 rounded-xl w-full sm:w-auto inline-flex">
                <TabsTrigger value="nomina" className="text-xs font-bold rounded-lg px-4 py-2">
                  <Users className="w-3.5 h-3.5 mr-1.5 text-[#035683]" />
                  Nómina Oficial de Becarios ({nomina_para_rol.length} Becarios)
                </TabsTrigger>
                <TabsTrigger value="cuestionario" className="text-xs font-bold rounded-lg px-4 py-2">
                  <Eye className="w-3.5 h-3.5 mr-1.5 text-[#00ABBD]" />
                  Respuestas del Becario ({preguntas.length} Preguntas)
                </TabsTrigger>
                <TabsTrigger value="configuracion" className="text-xs font-bold rounded-lg px-4 py-2">
                  <Settings className="w-3.5 h-3.5 mr-1.5 text-amber-600" />
                  Configurar / Editar Cuestionario (Institución)
                </TabsTrigger>
              </TabsList>
            </div>

            {/* PESTAÑA 1: RESPUESTAS DEL BECARIO (26 PREGUNTAS - SOLO LECTURA INSTITUCIONAL) */}
            <TabsContent value="cuestionario" className="space-y-6">
              {/* Banner Informativo de Respuestas */}
              <div className="p-4 bg-sky-50 border border-sky-200 rounded-2xl flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#035683] text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Eye className="w-4 h-4 text-[#00ABBD]" />
                </div>
                <div className="space-y-0.5">
                  <h4 className="text-xs font-bold text-[#035683] uppercase tracking-wider">
                    Visualización Exclusiva de Respuestas del Becario (Solo Lectura)
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    El Cuestionario de Bienestar Universitario (26 preguntas) es respondido directamente por el estudiante becario a través de la <strong>aplicación móvil BUMAND</strong>. En este portal institucional únicamente se visualizan y auditan las respuestas registradas y la calificación ponderada correspondiente.
                  </p>
                </div>
              </div>

              {/* Barra de Control del Becario Evaluado, Progreso y Semáforo */}
              <Card className="border-[#E5E7EB] bg-white rounded-2xl shadow-xs">
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Selector de Becario */}
                    <div className="space-y-1.5 flex-1 max-w-xl">
                      <Label className="text-xs font-mono uppercase font-bold text-[#035683]">
                        {es_mentor
                          ? `Seleccionar Becario para Auditar Respuestas (${nomina_para_rol.length} Becarios Designados)`
                          : `Seleccionar Becario para Auditar Respuestas (${nomina_para_rol.length} Becarios Activos)`}
                      </Label>
                      <Select
                        value={String(becario_seleccionado_id)}
                        onValueChange={(val) => val && seleccionarBecario(Number(val))}
                      >
                        <SelectTrigger className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] bg-[#F8F9FA] text-xs font-bold text-[#035683]">
                          <SelectValue placeholder="Seleccionar becario" />
                        </SelectTrigger>
                        <SelectContent className="bg-white border-[#E5E7EB] rounded-xl max-h-72 z-[120]">
                          {nomina_para_rol.map((b) => (
                            <SelectItem key={b.id} value={String(b.id)} className="text-xs">
                              {b.nombre_completo} — C.I. {b.ci} ({b.universidad} · {b.carrera})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Indicadores en Vivo de Puntaje y Semáforo */}
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="px-4 py-2 rounded-xl bg-slate-50 border border-[#E5E7EB]">
                        <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                          Respondidas
                        </span>
                        <span className="text-sm font-mono font-bold text-[#035683]">
                          {total_respondidas} de {total_preguntas}
                        </span>
                      </div>

                      <Badge className="bg-[#035683] text-white font-mono text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs">
                        Puntaje Oficial: {puntaje_calculado_20.toFixed(1)} / 20 pts
                      </Badge>

                      <Badge className="bg-emerald-600 text-white font-mono text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs flex items-center gap-1.5">
                        <CheckCircle className="w-3.5 h-3.5 text-white" />
                        Respondido en App Móvil
                      </Badge>
                    </div>
                  </div>

                  {/* Barra de Progreso y Filtros por Bloque */}
                  <div className="pt-2 border-t border-[#E5E7EB]/60 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#035683]">
                        Progreso de llenado del instrumento ({total_respondidas}/{total_preguntas} preguntas)
                      </span>
                      <span className="font-mono font-bold text-[#00ABBD]">{porcentaje_progreso}%</span>
                    </div>
                    <Progress value={porcentaje_progreso} className="h-2" />

                    {/* Botones de Filtro Rápido por Bloques/Categorías */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {categorias_filtro.map((cat) => {
                        const IconoCat = cat.icono;
                        const activo = categoria_activa === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => set_categoria_activa(cat.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                              activo
                                ? "bg-[#035683] text-white border-[#035683] shadow-2xs"
                                : "bg-white text-slate-700 border-[#E5E7EB] hover:bg-slate-50"
                            }`}
                          >
                            <IconoCat className={`w-3.5 h-3.5 ${activo ? "text-[#FFB600]" : "text-[#00ABBD]"}`} />
                            <span>{cat.etiqueta}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Grilla de las 26 Preguntas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {preguntas_filtradas.map((p) => {
                  const seleccion = respuestas_activas[p.numero];
                  const cat_nombre = p.categoria || obtenerCategoriaPorNumero(p.numero);
                  return (
                    <Card
                      key={p.id}
                      className="border-[#E5E7EB] bg-white rounded-2xl shadow-2xs hover:border-[#00ABBD]/60 transition-colors"
                    >
                      <CardContent className="p-5 space-y-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-bold text-[#00ABBD]">
                                Pregunta #{p.numero} · {p.titulo}
                              </span>
                              <Badge
                                variant="outline"
                                className="text-[10px] font-mono border-[#E5E7EB] text-slate-600"
                              >
                                {cat_nombre}
                              </Badge>
                            </div>
                            <h4 className="text-sm font-bold text-[#035683] leading-snug">
                              {p.enunciado}
                            </h4>
                          </div>
                          {seleccion && (
                            <Badge className="bg-[#035683]/10 text-[#035683] border border-[#035683]/20 font-mono text-xs font-bold shrink-0">
                              Inciso {seleccion}
                            </Badge>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2">
                          {p.opciones.map((op) => {
                            const esta_seleccionada = seleccion === op.inciso;
                            return (
                              <div
                                key={op.inciso}
                                className={`p-3 rounded-xl border text-xs text-left transition-all flex items-start justify-between gap-2 ${
                                  esta_seleccionada
                                    ? "bg-[#035683] text-white border-[#035683] shadow-xs font-medium"
                                    : "bg-slate-50/50 text-slate-400 border-slate-200/80 opacity-60"
                                }`}
                              >
                                <div className="flex items-start gap-2.5">
                                  <span
                                    className={`min-w-6 px-1.5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                                      esta_seleccionada
                                        ? "bg-[#FFB600] text-[#035683]"
                                        : "bg-white text-slate-400 border border-slate-200"
                                    }`}
                                  >
                                    {op.inciso}
                                  </span>
                                  <span className="leading-snug pt-0.5">{op.texto}</span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {esta_seleccionada && (
                                    <span className="text-[10px] bg-white/20 text-white font-bold px-2 py-0.5 rounded-md font-mono">
                                      ✓ Respuesta Becario
                                    </span>
                                  )}
                                  <span
                                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                                      esta_seleccionada
                                        ? "bg-white/15 text-[#00ABBD] font-bold"
                                        : "text-slate-400"
                                    }`}
                                  >
                                    {op.puntaje.toFixed(2)} pts
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {/* Pie de Auditoría Institucional */}
              <div className="p-4 rounded-2xl bg-white border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3 text-xs">
                  <Sparkles className="w-4 h-4 text-[#00ABBD] shrink-0" />
                  <span>
                    Becario auditado:{" "}
                    <strong className="text-[#035683]">
                      {becario_actual?.nombre_completo || "Sin becario asignado"}
                    </strong>{" "}
                    · Calificación oficial:{" "}
                    <strong className="font-mono text-[#035683]">{puntaje_calculado_20.toFixed(1)} / 20 pts</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-bold text-xs px-3 py-1.5 gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                    Sincronizado desde App Móvil
                  </Badge>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => set_pestaña_activa("nomina")}
                    className="h-9 px-4 border-[#035683] text-[#035683] font-bold rounded-xl text-xs hover:bg-[#035683]/5"
                  >
                    Volver a la Nómina
                  </Button>
                </div>
              </div>
            </TabsContent>

            {/* PESTAÑA 2: NÓMINA Y SEMÁFORO POR BECARIO */}
            <TabsContent value="nomina" className="space-y-4">
              <Card className="border-[#E5E7EB] bg-white rounded-2xl shadow-xs overflow-hidden">
                <CardHeader className="p-5 border-b border-[#E5E7EB] bg-[#F8F9FA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="font-display text-base font-bold text-[#035683]">
                      Nómina Oficial Socioeconómica por Becario (Semestre II)
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Resultados consolidados sobre 20 puntos del Cuestionario de Bienestar Universitario ({preguntas.length} Preguntas).
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={cargando_nomina}
                      onClick={() => cargarNominaSocioeconomica()}
                      className="h-9 px-3 border-[#035683]/30 text-[#035683] hover:bg-slate-50 rounded-xl text-xs font-bold flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-[#00ABBD] ${cargando_nomina ? "animate-spin" : ""}`} />
                      Sincronizar APK
                    </Button>
                    <div className="relative flex-1 sm:w-72">
                      <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                      <Input
                        value={busqueda_nomina}
                        onChange={(e) => set_busqueda_nomina(e.target.value)}
                        placeholder="Buscar por nombre, C.I. o carrera..."
                        className="h-9 pl-9 text-xs border-[#E5E7EB] bg-white rounded-xl"
                      />
                    </div>
                  </div>
                </CardHeader>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-100 border-b border-[#E5E7EB] text-[#035683] font-bold">
                      <tr>
                        <th className="py-3 px-4 text-left">#</th>
                        <th className="py-3 px-4 text-left">Becario Universitario</th>
                        <th className="py-3 px-4 text-left">C.I.</th>
                        <th className="py-3 px-4 text-left">Universidad / Carrera</th>
                        <th className="py-3 px-4 text-center">Respuestas</th>
                        <th className="py-3 px-4 text-center">Puntaje (/ 20 pts)</th>
                        <th className="py-3 px-4 text-center">Semáforo</th>
                        <th className="py-3 px-4 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]/60">
                      {nomina_filtrada.map((becario, idx) => {
                        const esta_aprobado =
                          Boolean(becario.convalidado) ||
                          becario.estado === "aprobado" ||
                          becario.estado === "convalidado";
                        const esta_pendiente = becario.estado === "pendiente" || becario.respuestas_completadas === 0;

                        return (
                          <tr key={becario.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4 font-mono text-muted-foreground">{idx + 1}</td>
                            <td className="py-3 px-4 font-bold text-[#035683]">
                              {becario.nombre_completo}
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-600">{becario.ci}</td>
                            <td className="py-3 px-4">
                              <span className="font-medium text-slate-800 block">{becario.universidad}</span>
                              <span className="text-[11px] text-muted-foreground">{becario.carrera}</span>
                            </td>
                            <td className="py-3 px-4 text-center font-mono font-bold text-[#035683]">
                              {becario.respuestas_completadas}/{becario.total_preguntas}
                            </td>
                            <td className="py-3 px-4 text-center font-mono font-bold text-sm text-[#035683]">
                              {becario.puntaje_20.toFixed(1)} / 20
                            </td>

                            {/* 7ma Columna: Semáforo Socioeconómico + Estado de Revisión */}
                            <td className="py-3 px-4 text-center">
                              <div className="flex flex-col items-center justify-center gap-1">
                                {becario.semaforo === "rojo" ? (
                                  <Badge className="bg-rose-100 text-rose-800 border border-rose-300 font-bold text-[10px] rounded-full px-2.5 py-0.5 inline-flex items-center gap-1">
                                    <span className="w-2 h-2 rounded-full bg-rose-600 inline-block" />
                                    Alta Vulnerabilidad / Prioridad
                                  </Badge>
                                ) : becario.semaforo === "amarillo" ? (
                                  <Badge className="bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[10px] rounded-full px-2.5 py-0.5 inline-flex items-center gap-1">
                                    <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                                    Vulnerabilidad Media
                                  </Badge>
                                ) : (
                                  <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[10px] rounded-full px-2.5 py-0.5 inline-flex items-center gap-1">
                                    <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
                                    Estable
                                  </Badge>
                                )}

                                {esta_aprobado ? (
                                  <span className="text-[10px] font-bold text-emerald-700 inline-flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                    Aprobado / Convalidado
                                  </span>
                                ) : esta_pendiente ? (
                                  <span className="text-[10px] font-semibold text-slate-500">
                                    Pendiente
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-bold text-amber-700">
                                    En Revisión
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* 8va Columna: Acciones ("Revisar", "Aprobar" y "Eliminar") */}
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                <BotonesAccionEvaluacion
                                  estado={esta_aprobado ? "completado" : "pendiente"}
                                  alRevisar={() => abrirModalRevisionBecario(becario)}
                                  titulo_revisar={`Revisar las ${becario.total_preguntas} respuestas del becario, ajustar puntaje y agregar observaciones`}
                                  texto_pendiente="Aprobar"
                                  titulo_pendiente="Aprobar y convalidar evaluación socioeconómica"
                                  alEjecutarPendiente={() => aprobarDirectamenteBecario(becario)}
                                  texto_completado="Aprobado"
                                  titulo_completado="Evaluación aprobada — clic para revisar o re-evaluar"
                                  alHacerClicCompletado={() => abrirModalRevisionBecario(becario)}
                                  cargando={aprobando_becario_id === becario.id}
                                />
                                {(!esta_pendiente || esta_aprobado || becario.respuestas_completadas > 0 || becario.puntaje_20 > 0) && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={eliminando_becario_id === becario.id}
                                    onClick={() => eliminarEvaluacionBecario(becario, false)}
                                    title="Eliminar evaluación socioeconómica para que el becario pueda volver a realizarla"
                                    className="h-8 px-2.5 border-rose-300 text-rose-700 hover:bg-rose-50 bg-white rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                  >
                                    {eliminando_becario_id === becario.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
                                    ) : (
                                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                    )}
                                    <span>Eliminar</span>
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
              </Card>
            </TabsContent>

            {/* PESTAÑA 3: CONFIGURAR / EDITAR CUESTIONARIO (INSTITUCIÓN) */}
            <TabsContent value="configuracion" className="space-y-6">
              <Card className="border-[#E5E7EB] bg-white rounded-2xl shadow-xs">
                <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4 text-amber-600" />
                      <h3 className="font-display text-base font-bold text-[#035683]">
                        Editor Institucional del Cuestionario de Bienestar Universitario
                      </h3>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Conforme al documento oficial (&ldquo;Sujeto a modificación de la institución&rdquo;), Trabajo Social y Administración pueden editar enunciados, categorías e incisos ilimitados (A, B, C... Z, AA, AB...) o añadir nuevas preguntas.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={manejarAnadirPregunta}
                      className="h-9 px-3.5 border-[#035683] text-[#035683] hover:bg-[#035683]/5 rounded-xl text-xs font-bold flex items-center gap-1.5"
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-[#00ABBD]" />
                      Añadir Pregunta
                    </Button>
                    <Button
                      size="sm"
                      disabled={guardando_catalogo}
                      onClick={manejarGuardarCatalogoInstitucional}
                      className={`h-9 px-4 font-bold rounded-xl text-xs flex items-center gap-1.5 ${
                        cambios_catalogo_pendientes
                          ? "bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
                          : "bg-[#035683] hover:bg-[#035683]/90 text-white"
                      }`}
                    >
                      {guardando_catalogo ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FFB600]" />
                      ) : (
                        <Save className="w-3.5 h-3.5 text-[#FFB600]" />
                      )}
                      {cambios_catalogo_pendientes
                        ? "Guardar Cambios del Catálogo"
                        : "Guardar Catálogo Institucional"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Panel de Edición Activa de una Pregunta */}
              {pregunta_editando_id !== null && (
                <Card className="border-2 border-[#00ABBD] bg-white rounded-2xl shadow-md">
                  <CardHeader className="p-5 pb-3 border-b border-[#E5E7EB] bg-[#00ABBD]/5">
                    <CardTitle className="text-sm font-bold text-[#035683] flex items-center gap-2 uppercase tracking-wider">
                      <Edit3 className="w-4 h-4 text-[#00ABBD]" />
                      Editando Pregunta del Instrumento Socioeconómico
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-5 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold">Título del Indicador</Label>
                        <Input
                          value={form_titulo}
                          onChange={(e) => set_form_titulo(e.target.value)}
                          className="h-9 text-xs border-[#E5E7EB]"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold">Bloque / Categoría</Label>
                        <Select
                          value={form_categoria}
                          onValueChange={(val) =>
                            val && set_form_categoria(val as Exclude<CategoriaBienestar, "todas">)
                          }
                        >
                          <SelectTrigger className="w-full h-9 px-3 rounded-xl border border-[#E5E7EB] bg-white text-xs font-medium text-[#035683]">
                            <SelectValue placeholder="Seleccionar categoría" />
                          </SelectTrigger>
                          <SelectContent className="bg-white border-[#E5E7EB] rounded-xl z-[120]">
                            <SelectItem value="Hogar e Ingresos" className="text-xs">Hogar e Ingresos</SelectItem>
                            <SelectItem value="Salud y Servicios Básicos" className="text-xs">Salud y Servicios Básicos</SelectItem>
                            <SelectItem value="Convivencia y Seguridad" className="text-xs">Convivencia y Seguridad</SelectItem>
                            <SelectItem value="Estudios y Proyecto de Vida" className="text-xs">Estudios y Proyecto de Vida</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1 md:col-span-3">
                        <Label className="text-xs font-semibold">Enunciado Oficial de la Pregunta</Label>
                        <Textarea
                          rows={2}
                          value={form_enunciado}
                          onChange={(e) => set_form_enunciado(e.target.value)}
                          className="text-xs border-[#E5E7EB]"
                        />
                      </div>
                    </div>

                    {/* Edición de Incisos ilimitados (A..Z, AA, AB...) */}
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <Label className="text-xs font-bold text-[#035683]">
                            Configuración de Incisos y Puntajes Internos
                          </Label>
                          <p className="text-[11px] text-muted-foreground">
                            {form_opciones.length} {form_opciones.length === 1 ? "opción" : "opciones"} configuradas
                            {form_opciones.length > 0
                              ? ` (${form_opciones[0].inciso} – ${form_opciones[form_opciones.length - 1].inciso})`
                              : ""}
                            {" · "}Secuencia ilimitada: A–Z, AA, AB...
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={anadirOpcionEnEdicion}
                          className="h-8 px-3 border-[#00ABBD] text-[#035683] hover:bg-[#00ABBD]/10 rounded-xl text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto"
                        >
                          <PlusCircle className="w-3.5 h-3.5 text-[#00ABBD]" />
                          Añadir Opción (Inciso {obtenerLetraInciso(form_opciones.length)})
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {form_opciones.map((op, idx) => (
                          <div
                            key={`${op.inciso}-${idx}`}
                            className="p-3 rounded-xl border border-[#E5E7EB] bg-slate-50 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Badge className="bg-[#035683] text-white font-mono text-xs px-2.5">
                                Inciso {op.inciso}
                              </Badge>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] text-muted-foreground">Puntaje:</span>
                                <Input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  max="10"
                                  value={op.puntaje}
                                  onChange={(e) =>
                                    actualizarOpcionEnEdicion(
                                      idx,
                                      "puntaje",
                                      parseFloat(e.target.value) || 0
                                    )
                                  }
                                  className="w-20 h-7 text-xs font-mono text-center border-[#E5E7EB] bg-white"
                                />
                                {form_opciones.length > 1 && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => eliminarOpcionEnEdicion(idx)}
                                    title={`Eliminar inciso ${op.inciso}`}
                                    className="h-7 w-7 p-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700 rounded-lg"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </Button>
                                )}
                              </div>
                            </div>
                            <Input
                              value={op.texto}
                              placeholder={`Texto de la opción ${op.inciso}...`}
                              onChange={(e) => actualizarOpcionEnEdicion(idx, "texto", e.target.value)}
                              className="h-8 text-xs border-[#E5E7EB] bg-white"
                            />
                          </div>
                        ))}
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={anadirOpcionEnEdicion}
                        className="w-full h-9 border-dashed border-[#00ABBD] text-[#035683] hover:bg-[#00ABBD]/5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <PlusCircle className="w-3.5 h-3.5 text-[#00ABBD]" />
                        Añadir otra opción (Inciso {obtenerLetraInciso(form_opciones.length)})
                      </Button>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => set_pregunta_editando_id(null)}
                        className="h-9 text-xs rounded-xl border-[#E5E7EB]"
                      >
                        Cancelar
                      </Button>
                      <Button
                        size="sm"
                        onClick={aplicarEdicionPregunta}
                        className="h-9 px-4 bg-[#00ABBD] hover:bg-[#00ABBD]/90 text-[#035683] font-bold rounded-xl text-xs"
                      >
                        Aplicar Cambios en la Pregunta
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Lista Completa de Preguntas para Administración */}
              <div className="space-y-3">
                {preguntas.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-2xl border border-[#E5E7EB] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#00ABBD]">
                          Pregunta #{p.numero} · {p.titulo}
                        </span>
                        <Badge variant="outline" className="text-[10px] font-mono border-[#E5E7EB]">
                          {p.categoria || obtenerCategoriaPorNumero(p.numero)}
                        </Badge>
                      </div>
                      <p className="text-sm font-bold text-[#035683]">{p.enunciado}</p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {p.opciones.map((o) => (
                          <span
                            key={o.inciso}
                            className="text-[11px] bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-lg border border-[#E5E7EB]/60"
                          >
                            <strong>{o.inciso}:</strong> {o.texto}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => iniciarEdicionPregunta(p)}
                        className="h-8 px-3 border-[#00ABBD] text-[#035683] rounded-lg text-xs font-bold"
                      >
                        <Edit3 className="w-3.5 h-3.5 mr-1" />
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          confirmarEliminacionRegistro({
                            titulo: "¿Eliminar pregunta del cuestionario?",
                            descripcion: `¿Está seguro de eliminar la pregunta #${p.numero} (${p.titulo}) del Cuestionario de Bienestar Universitario?`,
                            nombre_item: `Pregunta #${p.numero} · ${p.titulo}`,
                            onConfirmar: () => {
                              set_preguntas((prev) =>
                                prev
                                  .filter((item) => item.id !== p.id)
                                  .map((item, idx) => ({ ...item, numero: idx + 1 }))
                              );
                              set_cambios_catalogo_pendientes(true);
                            },
                            mensaje_exito: `Pregunta #${p.numero} eliminada del instrumento`,
                          });
                        }}
                        className="h-8 px-2.5 text-[#E2694B] hover:bg-rose-50 rounded-lg text-xs"
                        title="Eliminar pregunta"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </>
      )}

      {/* 3. VISTA EXCLUSIVA DE AUTOLLENADO PARA EL BECARIO (SIN PUNTAJES NUMÉRICOS NI PORCENTAJES) */}
      {es_becario && (
        <div className="space-y-6">
          {/* Barra de Progreso y Filtros por Bloque para el Becario */}
          <Card className="border-[#E5E7EB] bg-white rounded-2xl shadow-xs">
            <CardContent className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#035683] flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#00ABBD]" />
                    Autollenado del Cuestionario de Bienestar Universitario
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Becario: <strong>{usuario?.nombre}</strong> · Semestre II · Seleccione una opción por pregunta.
                  </p>
                </div>

                <Badge className="bg-[#035683] text-white font-mono text-xs px-3.5 py-1.5 rounded-xl self-start sm:self-center">
                  Respondidas: {total_respondidas} de {total_preguntas}
                </Badge>
              </div>

              <Progress value={porcentaje_progreso} className="h-2.5" />

              {/* Filtros por Bloque */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {categorias_filtro.map((cat) => {
                  const IconoCat = cat.icono;
                  const activo = categoria_activa === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => set_categoria_activa(cat.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                        activo
                          ? "bg-[#035683] text-white border-[#035683] shadow-2xs"
                          : "bg-white text-slate-700 border-[#E5E7EB] hover:bg-slate-50"
                      }`}
                    >
                      <IconoCat className={`w-3.5 h-3.5 ${activo ? "text-[#FFB600]" : "text-[#00ABBD]"}`} />
                      <span>{cat.etiqueta}</span>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Las 26 Preguntas para el Becario (Sin mostrar puntajes ni semáforos) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {preguntas_filtradas.map((p) => {
              const seleccion = respuestas_activas[p.numero];
              const cat_nombre = p.categoria || obtenerCategoriaPorNumero(p.numero);
              return (
                <Card
                  key={p.id}
                  className="border-[#E5E7EB] bg-white rounded-2xl shadow-2xs hover:border-[#00ABBD]/60 transition-colors"
                >
                  <CardContent className="p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-[#00ABBD]">
                            Pregunta #{p.numero} · {p.titulo}
                          </span>
                          <Badge
                            variant="outline"
                            className="text-[10px] font-mono border-[#E5E7EB] text-slate-600"
                          >
                            {cat_nombre}
                          </Badge>
                        </div>
                        <h4 className="text-sm font-bold text-[#035683] leading-snug">
                          {p.enunciado}
                        </h4>
                      </div>
                      {seleccion && (
                        <Badge className="bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-xs font-bold shrink-0">
                          Opción {seleccion}
                        </Badge>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      {p.opciones.map((op) => {
                        const esta_seleccionada = seleccion === op.inciso;
                        return (
                          <button
                            key={op.inciso}
                            type="button"
                            onClick={() => seleccionarInciso(p.numero, op.inciso)}
                            className={`p-3 rounded-xl border text-xs text-left transition-all flex items-start gap-2.5 cursor-pointer ${
                              esta_seleccionada
                                ? "bg-[#035683] text-white border-[#035683] shadow-xs font-medium"
                                : "bg-slate-50/70 text-slate-700 border-[#E5E7EB] hover:bg-slate-100/80"
                            }`}
                          >
                            <span
                              className={`min-w-6 px-1.5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                                esta_seleccionada
                                  ? "bg-[#FFB600] text-[#035683]"
                                  : "bg-white text-slate-600 border border-[#E5E7EB]"
                              }`}
                            >
                              {op.inciso}
                            </span>
                            <span className="leading-snug pt-0.5">{op.texto}</span>
                          </button>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Botón de Envío del Becario */}
          <Card className="border-[#E5E7EB] bg-white rounded-2xl shadow-xs">
            <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#035683]">
                  Declaración de Bienestar Personal, Social y Universitario
                </p>
                <p className="text-xs text-muted-foreground">
                  Verifique que las {total_preguntas} preguntas estén respondidas antes de remitir su formulario a Trabajo Social.
                </p>
              </div>
              <BotonesAccionEvaluacion
                tamano="md"
                estado={becario_enviado ? "completado" : "pendiente"}
                texto_revisar="Revisar Respuestas"
                titulo_revisar="Revisar el cuestionario socioeconómico completo"
                alRevisar={() => set_modal_bienestar_abierto(true)}
                texto_pendiente={`Enviar Evaluación (${total_preguntas}P)`}
                titulo_pendiente={`Remitir las ${total_preguntas} respuestas a Trabajo Social`}
                icono_pendiente="enviar"
                alEjecutarPendiente={manejarEnviarAutollenadoBecario}
                texto_completado="Enviado a Revisión"
                titulo_completado="Cuestionario enviado — clic para reenviar o actualizar"
                alHacerClicCompletado={manejarEnviarAutollenadoBecario}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal Rápido Opcional */}
      {becario_actual && (
        <CuestionarioBienestarModal
          abierto={modal_bienestar_abierto}
          alCambiarAbierto={set_modal_bienestar_abierto}
          becario_id={becario_actual.id}
          nombre_becario={becario_actual.nombre_completo || "Estudiante Becario"}
        />
      )}

      {/* Modal de Revisión, Ajuste de Puntaje (/20 pts) y Convalidación de Evaluación Socioeconómica */}
      {becario_en_revision && (
        <Dialog open={modal_revision_abierto} onOpenChange={set_modal_revision_abierto}>
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-4xl flex flex-col max-h-[90vh] p-0 overflow-hidden rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl"
          >
            <DialogHeader className="shrink-0 p-6 pb-4 border-b border-[#E5E7EB] bg-[#F8FAFC]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
                    <HeartHandshake className="w-5 h-5 text-[#00ABBD]" />
                    Revisión Socioeconómica: {becario_en_revision.nombre_completo}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                    C.I.: {becario_en_revision.ci} · {becario_en_revision.universidad} ({becario_en_revision.carrera}) — {becario_en_revision.respuestas_completadas}/{becario_en_revision.total_preguntas} respuestas registradas.
                  </DialogDescription>
                </div>
                <Badge className="bg-[#035683] text-white font-mono text-xs font-bold px-3 py-1 rounded-full self-start sm:self-center">
                  Puntaje: {parseFloat(puntaje_revision_input || "0").toFixed(1)} / 20 pts
                </Badge>
              </div>
            </DialogHeader>

            <DialogBody className="flex-1 overflow-y-auto min-h-0 p-6 space-y-5">
              {/* Panel de Calificación y Semáforo */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-[#E5E7EB] space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-[#035683]">
                      Puntaje Oficial (/ 20 pts)
                    </Label>
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="20"
                      value={puntaje_revision_input}
                      onChange={(e) => {
                        const val = e.target.value;
                        set_puntaje_revision_input(val);
                        const num = parseFloat(val);
                        if (!isNaN(num)) {
                          set_semaforo_revision_input(determinarColorSemaforo(num));
                        }
                      }}
                      className="h-9 text-sm font-mono font-bold text-[#035683] bg-white border-[#E5E7EB] rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-bold text-[#035683]">
                      Semáforo Socioeconómico Oficial
                    </Label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(
                        [
                          {
                            id: "rojo" as const,
                            etiqueta: "Alta Vulnerabilidad / Prioridad",
                            clase_activa: "bg-rose-600 text-white border-rose-600",
                          },
                          {
                            id: "amarillo" as const,
                            etiqueta: "Vulnerabilidad Media",
                            clase_activa: "bg-amber-500 text-white border-amber-500",
                          },
                          {
                            id: "verde" as const,
                            etiqueta: "Estable",
                            clase_activa: "bg-emerald-600 text-white border-emerald-600",
                          },
                        ]
                      ).map((op) => (
                        <button
                          key={op.id}
                          type="button"
                          onClick={() => set_semaforo_revision_input(op.id)}
                          className={`h-9 px-2.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                            semaforo_revision_input === op.id
                              ? op.clase_activa
                              : "bg-white text-slate-700 border-[#E5E7EB] hover:bg-slate-100"
                          }`}
                        >
                          {op.etiqueta}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-[#035683]">
                    Observaciones y Dictamen de Trabajo Social
                  </Label>
                  <Textarea
                    rows={2}
                    value={observaciones_revision_input}
                    onChange={(e) => set_observaciones_revision_input(e.target.value)}
                    placeholder="Ingrese observaciones del diagnóstico socioeconómico o seguimiento familiar..."
                    className="text-xs bg-white border-[#E5E7EB] rounded-xl"
                  />
                </div>
              </div>

              {/* Listado de las 26 Respuestas del Becario */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#035683] uppercase tracking-wider">
                    Respuestas Registradas por el Becario ({preguntas.length} Preguntas)
                  </h4>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      set_modal_revision_abierto(false);
                      set_pestaña_activa("cuestionario");
                    }}
                    className="h-7 px-2.5 text-[11px] font-bold border-[#00ABBD] text-[#035683] rounded-xl"
                  >
                    Abrir Vista Extendida
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {preguntas.map((p) => {
                    const inciso_elegido = respuestas_revision[p.numero];
                    const opcion_actual = inciso_elegido
                      ? p.opciones.find((o) => o.inciso === inciso_elegido)
                      : undefined;
                    return (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl border border-[#E5E7EB] bg-white space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-[#035683] leading-snug">
                            #{p.numero}. {p.titulo}
                          </span>
                          <Badge
                            variant="outline"
                            className={`font-mono text-[10px] shrink-0 ${
                              inciso_elegido
                                ? "border-[#035683]/30 text-[#035683]"
                                : "border-slate-300 text-slate-400"
                            }`}
                          >
                            {inciso_elegido ? `Inciso ${inciso_elegido}` : "Sin respuesta"}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-snug">{p.enunciado}</p>
                        {opcion_actual ? (
                          <p className="text-[11px] font-semibold text-emerald-800 bg-emerald-50/70 px-2.5 py-1 rounded-lg border border-emerald-200">
                            ✓ {opcion_actual.inciso}: {opcion_actual.texto} ({opcion_actual.puntaje.toFixed(2)} pts)
                          </p>
                        ) : (
                          <p className="text-[11px] italic text-slate-400 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                            Sin respuesta registrada aún por el becario.
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {p.opciones.map((op) => (
                            <button
                              key={op.inciso}
                              type="button"
                              onClick={() => {
                                const nuevas = { ...respuestas_revision, [p.numero]: op.inciso };
                                set_respuestas_revision(nuevas);
                                let suma = 0;
                                let max = 0;
                                preguntas.forEach((preg) => {
                                  const inc = nuevas[preg.numero];
                                  const op_sel = preg.opciones.find((o) => o.inciso === inc);
                                  max += Math.max(...preg.opciones.map((o) => o.puntaje), 1.0);
                                  if (op_sel) suma += op_sel.puntaje;
                                });
                                if (max > 0) {
                                  const calc = Number(((suma / max) * 20).toFixed(1));
                                  set_puntaje_revision_input(calc.toFixed(1));
                                  set_semaforo_revision_input(determinarColorSemaforo(calc));
                                }
                              }}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold border transition-all cursor-pointer ${
                                inciso_elegido === op.inciso
                                  ? "bg-[#035683] text-white border-[#035683]"
                                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                              }`}
                            >
                              {op.inciso}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </DialogBody>

            <DialogFooter className="shrink-0 p-4 px-6 border-t border-[#E5E7EB] bg-[#F8FAFC]/90 mt-auto flex flex-wrap sm:justify-between items-center gap-2">
              <div>
                {(becario_en_revision.respuestas_completadas > 0 ||
                  becario_en_revision.puntaje_20 > 0 ||
                  becario_en_revision.convalidado ||
                  becario_en_revision.estado !== "pendiente") && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={eliminando_becario_id === becario_en_revision.id}
                    onClick={() => eliminarEvaluacionBecario(becario_en_revision, true)}
                    className="h-9 px-3.5 border-rose-300 text-rose-700 hover:bg-rose-50 font-bold rounded-xl text-xs gap-1.5"
                  >
                    {eliminando_becario_id === becario_en_revision.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    )}
                    Eliminar y Permitir Reintento
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => set_modal_revision_abierto(false)}
                  className="h-9 px-4 text-xs font-bold rounded-xl border-[#E5E7EB]"
                >
                  Cerrar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={guardando_revision_modal}
                  onClick={() => guardarRevisionModal(false)}
                  className="h-9 px-4 border-[#035683] text-[#035683] hover:bg-[#035683]/5 font-bold rounded-xl text-xs gap-1.5"
                >
                  <Save className="w-3.5 h-3.5 text-[#00ABBD]" />
                  Guardar Revisión
                </Button>
                <BotonesAccionEvaluacion
                  tamano="md"
                  mostrar_revisar={false}
                  estado={
                    (becario_en_revision.convalidado || becario_en_revision.estado === "aprobado") &&
                    Number((parseFloat(puntaje_revision_input) || 0).toFixed(1)) ===
                      Number(becario_en_revision.puntaje_20.toFixed(1))
                      ? "completado"
                      : "pendiente"
                  }
                  texto_pendiente="Aprobar y Convalidar Evaluación"
                  alEjecutarPendiente={() => guardarRevisionModal(true)}
                  texto_completado="Aprobado"
                  titulo_completado="Evaluación convalidada — clic para actualizar aprobación"
                  alHacerClicCompletado={() => guardarRevisionModal(true)}
                  cargando={guardando_revision_modal}
                />
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Diálogo Institucional de Confirmación */}
      {DialogoConfirmacionInstitucional}
    </div>
  );
}
