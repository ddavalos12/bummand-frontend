"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  GraduationCap,
  Calendar,
  ShieldCheck,
  Search,
  UserCheck,
  BookOpen,
  Edit3,
  Loader2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { toast } from "sonner";
import { clienteApi } from "@/lib/cliente-api";
import { extraerNombreArchivoDeUrl } from "@/lib/archivos";
import { useTiempoReal } from "@/hooks/use-tiempo-real";
import { usarAutenticacion } from "@/contextos/autenticacion-contexto";
import { esAdministradorAutenticado } from "@/lib/filtro-mentor";

export interface DocumentoAcademicoRef {
  id?: number;
  documento_id?: number;
  tipo_documento?: string;
  tipo?: string;
  url_archivo?: string;
  url?: string;
  nombre_archivo?: string;
  nombre?: string;
}

export interface ItemConvalidacionAdmin {
  evaluacion_id: number;
  becario_id: number;
  periodo_id?: number;
  nombre: string;
  ci: string;
  carrera: string;
  universidad: string;
  supervisor_nombre: string;
  es_envio_directo: boolean;
  promedio_final: number;
  promedio_original: number;
  materias_reprobadas: number;
  hubo_edicion_supervisor: boolean;
  hubo_edicion_administracion: boolean;
  periodo_nombre?: string;
  record_academico_id?: number | null;
  historial_academico_id?: number | null;
  kardex_id?: number | null;
  documentos?: DocumentoAcademicoRef[];
  record_academico_nombre?: string;
  record_academico_url?: string;
  historial_academico_nombre?: string;
  historial_academico_url?: string;
  kardex_nombre: string;
  kardex_url: string;
  programacion_nombre: string;
  programacion_url: string;
  carnet_renovado_nombre?: string;
  carnet_renovado_url?: string;
  estado: "en_revision_supervisor" | "pre_evaluado" | "completado" | "observado";
  fecha_pre_evaluacion?: string;
  observaciones_supervisor?: string;
}

export interface BandejaConvalidacionAdministracionProps {
  alAbrirVisor: (titulo: string, nombre_archivo: string, url: string) => void;
  alConvalidarOficial?: (evaluacion_id: number) => void;
  alCargarConteoDocumentos?: (conteo: number) => void;
  alCambiarDocumentos?: (becario_id?: number) => void;
}

type SolicitudEliminacionAcademica =
  | {
      modo: "documento";
      tipo_documento: "record" | "historial";
      etiqueta_documento: string;
      item: ItemConvalidacionAdmin;
    }
  | {
      modo: "envio";
      item: ItemConvalidacionAdmin;
    };

function normalizarIdPositivo(valor: unknown): number | null {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

function extraerDocumentoIdDesdeLista(
  documentos: unknown,
  tipo: "record" | "historial"
): number | null {
  if (!Array.isArray(documentos)) return null;
  const tipos_objetivo =
    tipo === "record"
      ? ["kardex", "record_academico", "record"]
      : ["programacion_nueva", "historial_academico", "historial"];

  for (const doc of documentos) {
    if (!doc || typeof doc !== "object") continue;
    const tipo_doc = String(
      (doc as DocumentoAcademicoRef).tipo_documento ||
        (doc as DocumentoAcademicoRef).tipo ||
        ""
    )
      .toLowerCase()
      .trim();
    if (tipos_objetivo.includes(tipo_doc)) {
      const id_doc = normalizarIdPositivo(
        (doc as DocumentoAcademicoRef).id ?? (doc as DocumentoAcademicoRef).documento_id
      );
      if (id_doc) return id_doc;
    }
  }
  return null;
}

function extraerDocumentoIdAcademico(
  origen: any,
  tipo: "record" | "historial"
): number | null {
  if (!origen || typeof origen !== "object") return null;
  const datos_form = (origen.datos_formulario || {}) as Record<string, any>;
  const docs_form = datos_form.documentos;
  const docs_raiz = origen.documentos;

  const candidatos =
    tipo === "record"
      ? [
          origen.record_academico_documento_id,
          origen.record_academico_id,
          origen.kardex_id,
          origen.documento_record_id,
          origen.documento_kardex_id,
          datos_form.record_academico_documento_id,
          datos_form.record_academico_id,
          datos_form.kardex_id,
          typeof datos_form.record_academico === "object"
            ? datos_form.record_academico?.id ?? datos_form.record_academico?.documento_id
            : null,
          typeof datos_form.kardex === "object"
            ? datos_form.kardex?.id ?? datos_form.kardex?.documento_id
            : null,
          !Array.isArray(docs_form)
            ? docs_form?.kardex?.id ??
              docs_form?.kardex?.documento_id ??
              docs_form?.record_academico?.id ??
              docs_form?.record_academico?.documento_id
            : null,
          !Array.isArray(docs_raiz)
            ? docs_raiz?.kardex?.id ??
              docs_raiz?.kardex?.documento_id ??
              docs_raiz?.record_academico?.id ??
              docs_raiz?.record_academico?.documento_id
            : null,
        ]
      : [
          origen.historial_academico_documento_id,
          origen.historial_academico_id,
          origen.programacion_id,
          origen.programacion_nueva_id,
          origen.documento_historial_id,
          datos_form.historial_academico_documento_id,
          datos_form.historial_academico_id,
          datos_form.programacion_id,
          datos_form.programacion_nueva_id,
          typeof datos_form.historial_academico === "object"
            ? datos_form.historial_academico?.id ?? datos_form.historial_academico?.documento_id
            : null,
          typeof datos_form.programacion_nueva === "object"
            ? datos_form.programacion_nueva?.id ?? datos_form.programacion_nueva?.documento_id
            : null,
          !Array.isArray(docs_form)
            ? docs_form?.programacion_nueva?.id ??
              docs_form?.programacion_nueva?.documento_id ??
              docs_form?.historial_academico?.id ??
              docs_form?.historial_academico?.documento_id
            : null,
          !Array.isArray(docs_raiz)
            ? docs_raiz?.programacion_nueva?.id ??
              docs_raiz?.programacion_nueva?.documento_id ??
              docs_raiz?.historial_academico?.id ??
              docs_raiz?.historial_academico?.documento_id
            : null,
        ];

  for (const candidato of candidatos) {
    const id_valido = normalizarIdPositivo(candidato);
    if (id_valido) return id_valido;
  }

  return (
    extraerDocumentoIdDesdeLista(docs_raiz, tipo) ??
    extraerDocumentoIdDesdeLista(docs_form, tipo)
  );
}

function calcularPuntajeAcademicoOficial(
  promedio: number,
  materias_reprobadas: number
): { puntaje: number; detalle: string; nivel: "optimo" | "alerta" | "critico" } {
  const prom = Number.isFinite(promedio) ? promedio : 0;
  const rep = Math.max(0, Math.floor(Number.isFinite(materias_reprobadas) ? materias_reprobadas : 0));

  if (rep >= 2) {
    return {
      puntaje: 0,
      detalle: "2 o más materias reprobadas: penalización contractual (0 pts).",
      nivel: "critico",
    };
  }
  if (rep === 1) {
    if (prom > 51) {
      return {
        puntaje: 10,
        detalle: "1 materia reprobada con promedio > 51 pts: tope contractual de 10 pts.",
        nivel: "alerta",
      };
    }
    return {
      puntaje: 0,
      detalle: "1 materia reprobada con promedio ≤ 51 pts: 0 pts en el módulo.",
      nivel: "critico",
    };
  }
  if (prom <= 0) {
    return {
      puntaje: 0,
      detalle: "Ingrese el promedio oficial verificado en el Récord Académico (0 – 100).",
      nivel: "alerta",
    };
  }
  if (prom >= 75) {
    return {
      puntaje: 20,
      detalle: "Cumple meta contractual (≥ 75 pts) y 0 reprobadas: puntaje máximo.",
      nivel: "optimo",
    };
  }
  if (prom >= 70) {
    return {
      puntaje: 20,
      detalle: "0 reprobadas y promedio ≥ 70 pts (20 pts). Alerta: bajo umbral contractual de 75 pts.",
      nivel: "alerta",
    };
  }
  return {
    puntaje: 15,
    detalle: "0 reprobadas y promedio < 70 pts: 15 pts con seguimiento tutorial.",
    nivel: "alerta",
  };
}

export function BandejaConvalidacionAdministracion({
  alAbrirVisor,
  alConvalidarOficial,
  alCargarConteoDocumentos,
  alCambiarDocumentos,
}: BandejaConvalidacionAdministracionProps) {
  const { usuario } = usarAutenticacion();
  const es_admin = esAdministradorAutenticado(usuario);

  const [registros, set_registros] = useState<ItemConvalidacionAdmin[]>([]);
  const [filtro_estado, set_filtro_estado] = useState<
    "todos" | "pendientes" | "pre_evaluado" | "en_revision" | "completado" | "observado"
  >("pendientes");
  const [busqueda, set_busqueda] = useState<string>("");
  const [convalidando_id, set_convalidando_id] = useState<number | null>(null);

  const [modal_revision_abierto, set_modal_revision_abierto] = useState<boolean>(false);
  const [item_en_revision, set_item_en_revision] = useState<ItemConvalidacionAdmin | null>(null);
  const [promedio_edicion, set_promedio_edicion] = useState<string>("");
  const [reprobadas_edicion, set_reprobadas_edicion] = useState<number>(0);
  const [observaciones_edicion, set_observaciones_edicion] = useState<string>("");
  const [error_modal_revision, set_error_modal_revision] = useState<string | null>(null);
  const [enfocar_observacion, set_enfocar_observacion] = useState<boolean>(false);
  const [procesando_modal, set_procesando_modal] = useState<"convalidar" | "observar" | null>(null);

  const [solicitud_eliminacion, set_solicitud_eliminacion] =
    useState<SolicitudEliminacionAcademica | null>(null);
  const [eliminando_academica, set_eliminando_academica] = useState<boolean>(false);

  const cargarPendientesAdministracion = useCallback(async () => {
    try {
      const res = await clienteApi.get<any>("/evaluaciones/academica/pendientes-administracion");
      const lista = Array.isArray(res) ? res : res?.registros;
      if (Array.isArray(lista)) {
        const mapeados: ItemConvalidacionAdmin[] = lista.map((ev: any, idx: number) => {
          const datos_form = ev.datos_formulario || {};
          const bec = ev.becario || {};
          const per = ev.periodo || {};
          const prom_final = Number(ev.promedio_academico ?? datos_form.promedio_academico ?? 0);
          const prom_orig = Number(datos_form.promedio_original ?? prom_final);
          const materias_rep = Number(
            ev.materias_reprobadas ?? datos_form.materias_reprobadas ?? 0
          );

          const estado_mapeado: ItemConvalidacionAdmin["estado"] =
            ev.estado === "completado" || ev.estado === "aprobada" || ev.estado === "aprobado"
              ? "completado"
              : ev.estado === "observada" || ev.estado === "observado"
              ? "observado"
              : ev.estado === "pre_evaluado"
              ? "pre_evaluado"
              : "en_revision_supervisor";

          const paso_por_tutor =
            estado_mapeado === "pre_evaluado" ||
            Boolean(datos_form.hubo_edicion_supervisor) ||
            Boolean(datos_form.pre_evaluacion_supervisor);

          const supervisor_real =
            ev.supervisor_nombre ||
            bec.supervisor?.nombre ||
            bec.supervisor?.usuario?.nombre ||
            datos_form.supervisor_nombre ||
            "Sin mentor asignado";

          const docs_form = (datos_form.documentos || {}) as Record<string, any>;
          const record_url =
            ev.archivo_record_academico ||
            ev.record_academico ||
            datos_form.archivo_record_academico ||
            datos_form.record_academico_url ||
            (typeof datos_form.record_academico === "string"
              ? datos_form.record_academico
              : datos_form.record_academico?.url) ||
            docs_form.kardex?.url ||
            docs_form.record_academico?.url ||
            "";
          const historial_url =
            ev.archivo_historial_academico ||
            ev.historial_academico ||
            datos_form.archivo_historial_academico ||
            datos_form.historial_academico_url ||
            (typeof datos_form.historial_academico === "string"
              ? datos_form.historial_academico
              : datos_form.historial_academico?.url) ||
            docs_form.programacion_nueva?.url ||
            docs_form.historial_academico?.url ||
            "";

          const record_nombre =
            datos_form.record_academico_nombre ||
            (typeof datos_form.record_academico === "object"
              ? datos_form.record_academico?.nombre
              : "") ||
            docs_form.kardex?.nombre ||
            docs_form.record_academico?.nombre ||
            (record_url
              ? extraerNombreArchivoDeUrl(record_url, "Record_Academico.pdf")
              : "");
          const historial_nombre =
            datos_form.historial_academico_nombre ||
            (typeof datos_form.historial_academico === "object"
              ? datos_form.historial_academico?.nombre
              : "") ||
            docs_form.programacion_nueva?.nombre ||
            docs_form.historial_academico?.nombre ||
            (historial_url
              ? extraerNombreArchivoDeUrl(historial_url, "Historial_Academico.pdf")
              : "");

          const record_id = extraerDocumentoIdAcademico(ev, "record");
          const historial_id = extraerDocumentoIdAcademico(ev, "historial");
          const periodo_id_resuelto = normalizarIdPositivo(ev.periodo_id ?? per.id) ?? undefined;
          const documentos_lista: DocumentoAcademicoRef[] | undefined = Array.isArray(ev.documentos)
            ? ev.documentos
            : Array.isArray(datos_form.documentos)
            ? datos_form.documentos
            : undefined;

          return {
            evaluacion_id: Number(ev.id ?? idx + 1),
            becario_id: Number(ev.becario_id ?? bec.id ?? 0),
            periodo_id: periodo_id_resuelto,
            nombre:
              bec.nombre_completo ||
              datos_form.nombre_becario ||
              `Becario #${ev.becario_id || idx + 1}`,
            ci: bec.ci || datos_form.ci || "",
            carrera: bec.carrera || datos_form.carrera || "",
            universidad: bec.universidad || datos_form.universidad || "",
            supervisor_nombre: supervisor_real,
            es_envio_directo: !paso_por_tutor,
            promedio_final: Number.isFinite(prom_final) ? prom_final : 0,
            promedio_original: Number.isFinite(prom_orig) ? prom_orig : 0,
            materias_reprobadas: Number.isFinite(materias_rep) ? Math.max(0, materias_rep) : 0,
            hubo_edicion_supervisor: Boolean(datos_form.hubo_edicion_supervisor),
            hubo_edicion_administracion: Boolean(datos_form.hubo_edicion_administracion),
            periodo_nombre: per.nombre || "",
            record_academico_id: record_id,
            historial_academico_id: historial_id,
            kardex_id: record_id,
            documentos: documentos_lista,
            record_academico_nombre: record_nombre,
            record_academico_url: record_url,
            historial_academico_nombre: historial_nombre,
            historial_academico_url: historial_url,
            kardex_nombre: record_nombre,
            kardex_url: record_url,
            programacion_nombre: datos_form.programacion_nombre || "",
            programacion_url: datos_form.archivo_programacion || "",
            carnet_renovado_nombre: datos_form.carnet_renovado_nombre,
            carnet_renovado_url: datos_form.archivo_carnet_renovado,
            estado: estado_mapeado,
            fecha_pre_evaluacion: ev.fecha_actualizacion
              ? String(ev.fecha_actualizacion).substring(0, 10)
              : "",
            observaciones_supervisor:
              ev.observaciones || datos_form.observaciones_supervisor || "",
          };
        });

        set_registros(mapeados);
        if (alCargarConteoDocumentos) {
          const becarios_con_doc = new Set(
            mapeados
              .filter((m) => Boolean(m.record_academico_url || m.historial_academico_url))
              .map((m) => m.becario_id || m.evaluacion_id)
          );
          const conteo_api =
            typeof res?.documentos_recibidos === "number"
              ? res.documentos_recibidos
              : becarios_con_doc.size;
          alCargarConteoDocumentos(conteo_api);
        }
      } else {
        set_registros([]);
        alCargarConteoDocumentos?.(0);
      }
    } catch {
      set_registros([]);
      alCargarConteoDocumentos?.(0);
    }
  }, [alCargarConteoDocumentos]);

  useEffect(() => {
    cargarPendientesAdministracion();
  }, [cargarPendientesAdministracion]);

  useTiempoReal({
    eventos: {
      evaluacion_actualizada: () => {
        cargarPendientesAdministracion();
      },
    },
  });

  const abrirModalRevision = (
    item: ItemConvalidacionAdmin,
    modo_observar = false
  ) => {
    set_item_en_revision(item);
    set_promedio_edicion(item.promedio_final > 0 ? String(item.promedio_final) : "");
    set_reprobadas_edicion(item.materias_reprobadas || 0);
    set_observaciones_edicion(item.observaciones_supervisor || "");
    set_error_modal_revision(null);
    set_enfocar_observacion(modo_observar);
    set_modal_revision_abierto(true);
  };

  const convalidarDirecto = async (item: ItemConvalidacionAdmin) => {
    if (item.promedio_final <= 0) {
      abrirModalRevision(item, false);
      return;
    }

    set_convalidando_id(item.evaluacion_id);
    try {
      await clienteApi.put(`/evaluaciones/academica/${item.evaluacion_id}/convalidar`, {
        evaluacion_id: item.evaluacion_id,
        accion: "convalidar",
        promedio_academico: item.promedio_final,
        materias_reprobadas: item.materias_reprobadas,
        observaciones_administracion:
          "Convalidación directa formalizada por Administración Central BUMAND.",
      });

      set_registros((prev) =>
        prev.map((r) =>
          r.evaluacion_id === item.evaluacion_id ? { ...r, estado: "completado" } : r
        )
      );

      toast.success("¡Calificaciones convalidadas directamente por Administración!", {
        description: `El récord de ${item.nombre} con promedio de ${item.promedio_final.toFixed(1)} pts quedó formalizado.`,
      });

      alConvalidarOficial?.(item.evaluacion_id);
    } catch {
      toast.error("No se pudo convalidar el expediente en el servidor.");
    } finally {
      set_convalidando_id(null);
    }
  };

  const ejecutarAccionModal = async (accion: "convalidar" | "observar") => {
    if (!item_en_revision) return;

    const promedio_num =
      promedio_edicion.trim() === "" ? 0 : Number.parseFloat(promedio_edicion);

    if (accion === "convalidar") {
      if (!Number.isFinite(promedio_num) || promedio_num <= 0 || promedio_num > 100) {
        set_error_modal_revision(
          "Debe ingresar un Promedio Oficial válido entre 0.1 y 100 pts antes de convalidar."
        );
        return;
      }
    }

    if (accion === "observar" && !observaciones_edicion.trim()) {
      set_error_modal_revision(
        "Debe escribir el motivo de la observación para devolver el expediente al becario y desbloquear el reenvío."
      );
      return;
    }

    set_error_modal_revision(null);
    set_procesando_modal(accion);

    try {
      const cuerpo: Record<string, unknown> = {
        evaluacion_id: item_en_revision.evaluacion_id,
        accion,
        materias_reprobadas: reprobadas_edicion,
        observaciones_administracion:
          observaciones_edicion.trim() ||
          (accion === "convalidar"
            ? "Convalidación oficial revisada y formalizada por Administración Central BUMAND."
            : undefined),
      };

      if (Number.isFinite(promedio_num) && promedio_num >= 0 && promedio_num <= 100) {
        cuerpo.promedio_academico = promedio_num;
      }

      await clienteApi.put(
        `/evaluaciones/academica/${item_en_revision.evaluacion_id}/convalidar`,
        cuerpo
      );

      const nuevo_estado: ItemConvalidacionAdmin["estado"] =
        accion === "convalidar" ? "completado" : "observado";

      set_registros((prev) =>
        prev.map((r) =>
          r.evaluacion_id === item_en_revision.evaluacion_id
            ? {
                ...r,
                estado: nuevo_estado,
                promedio_final:
                  Number.isFinite(promedio_num) && promedio_num >= 0
                    ? promedio_num
                    : r.promedio_final,
                materias_reprobadas: reprobadas_edicion,
                hubo_edicion_administracion:
                  accion === "convalidar" && promedio_num !== r.promedio_final
                    ? true
                    : r.hubo_edicion_administracion,
                observaciones_supervisor:
                  observaciones_edicion.trim() || r.observaciones_supervisor,
              }
            : r
        )
      );

      set_modal_revision_abierto(false);

      if (accion === "convalidar") {
        const calculo = calcularPuntajeAcademicoOficial(promedio_num, reprobadas_edicion);
        toast.success("Expediente académico convalidado oficialmente", {
          description: `${item_en_revision.nombre}: promedio ${promedio_num.toFixed(1)} pts (${calculo.puntaje.toFixed(1)} / 20 pts en Módulo 2).`,
        });
        alConvalidarOficial?.(item_en_revision.evaluacion_id);
      } else {
        toast.warning("Expediente observado y devuelto al becario", {
          description: `Se desbloqueó el reenvío de documentos y promedio para ${item_en_revision.nombre}.`,
        });
      }

      cargarPendientesAdministracion();
    } catch {
      set_error_modal_revision(
        accion === "convalidar"
          ? "No se pudo convalidar el expediente en el servidor."
          : "No se pudo registrar la observación en el servidor."
      );
    } finally {
      set_procesando_modal(null);
    }
  };

  const resolverDocumentoIdParaEliminar = async (
    item: ItemConvalidacionAdmin,
    tipo_documento: "record" | "historial"
  ): Promise<number | null> => {
    const id_directo =
      tipo_documento === "record"
        ? normalizarIdPositivo(item.record_academico_id ?? item.kardex_id)
        : normalizarIdPositivo(item.historial_academico_id);
    if (id_directo) return id_directo;

    const id_desde_lista = extraerDocumentoIdDesdeLista(item.documentos, tipo_documento);
    if (id_desde_lista) return id_desde_lista;

    try {
      const periodo_consulta = item.periodo_id || 2;
      const detalle = await clienteApi.get<any>(
        `/evaluaciones/academica/becario/${item.becario_id}/periodo/${periodo_consulta}`
      );
      return (
        extraerDocumentoIdDesdeLista(detalle?.documentos, tipo_documento) ??
        extraerDocumentoIdAcademico(detalle?.evaluacion, tipo_documento) ??
        extraerDocumentoIdAcademico(detalle, tipo_documento)
      );
    } catch {
      return null;
    }
  };

  const ejecutarConfirmacionEliminacion = async () => {
    if (!solicitud_eliminacion || !es_admin) return;
    set_eliminando_academica(true);

    try {
      if (solicitud_eliminacion.modo === "documento") {
        const { item, tipo_documento, etiqueta_documento } = solicitud_eliminacion;
        const documento_id = await resolverDocumentoIdParaEliminar(item, tipo_documento);

        if (!documento_id) {
          toast.error(`No se encontró el identificador del ${etiqueta_documento}`, {
            description:
              'El archivo puede pertenecer a un registro anterior sin ID individual. Usa "Eliminar envío" para reiniciar el expediente académico completo.',
          });
          set_solicitud_eliminacion(null);
          return;
        }

        await clienteApi.delete(`/evaluaciones/academica/documento/${documento_id}`);

        if (item_en_revision?.evaluacion_id === item.evaluacion_id) {
          set_item_en_revision((prev) =>
            prev
              ? tipo_documento === "record"
                ? {
                    ...prev,
                    record_academico_id: null,
                    kardex_id: null,
                    record_academico_url: "",
                    record_academico_nombre: "",
                    kardex_url: "",
                    kardex_nombre: "",
                  }
                : {
                    ...prev,
                    historial_academico_id: null,
                    historial_academico_url: "",
                    historial_academico_nombre: "",
                  }
              : prev
          );
        }

        toast.success(`${etiqueta_documento} borrado exitosamente`, {
          description: `${item.nombre} quedó habilitado para volver a subir su ${etiqueta_documento}.`,
        });

        set_solicitud_eliminacion(null);
        await cargarPendientesAdministracion();
        alCambiarDocumentos?.(item.becario_id);
      } else {
        const { item } = solicitud_eliminacion;
        const ruta_reinicio = item.periodo_id
          ? `/evaluaciones/academica/becario/${item.becario_id}?periodo_id=${item.periodo_id}`
          : `/evaluaciones/academica/becario/${item.becario_id}`;

        await clienteApi.delete(ruta_reinicio);

        if (item_en_revision?.becario_id === item.becario_id) {
          set_modal_revision_abierto(false);
          set_item_en_revision(null);
        }

        toast.success("Envío académico eliminado y reiniciado", {
          description: `Se eliminaron los documentos de ${item.nombre} y se reinició su Módulo 02 para que vuelva a subir todo.`,
        });

        set_solicitud_eliminacion(null);
        await cargarPendientesAdministracion();
        alCambiarDocumentos?.(item.becario_id);
      }
    } catch (error) {
      const detalle =
        (error as { mensaje?: string; message?: string })?.mensaje ||
        (error as { mensaje?: string; message?: string })?.message ||
        "No se pudo completar la eliminación en el servidor.";
      toast.error("Error al eliminar en Módulo 02", {
        description: detalle,
      });
    } finally {
      set_eliminando_academica(false);
    }
  };

  const registros_filtrados = registros.filter((r) => {
    if (
      filtro_estado === "pendientes" &&
      r.estado !== "pre_evaluado" &&
      r.estado !== "en_revision_supervisor"
    ) {
      return false;
    }
    if (filtro_estado === "pre_evaluado" && r.estado !== "pre_evaluado") return false;
    if (filtro_estado === "en_revision" && r.estado !== "en_revision_supervisor") return false;
    if (filtro_estado === "completado" && r.estado !== "completado") return false;
    if (filtro_estado === "observado" && r.estado !== "observado") return false;
    if (busqueda.trim() === "") return true;

    const consulta = busqueda.toLowerCase();
    return (
      r.nombre.toLowerCase().includes(consulta) ||
      r.carrera.toLowerCase().includes(consulta) ||
      r.ci.toLowerCase().includes(consulta) ||
      r.supervisor_nombre.toLowerCase().includes(consulta)
    );
  });

  const conteo_pendientes = registros.filter(
    (r) => r.estado === "pre_evaluado" || r.estado === "en_revision_supervisor"
  ).length;
  const conteo_pre_evaluados = registros.filter((r) => r.estado === "pre_evaluado").length;
  const conteo_en_revision = registros.filter((r) => r.estado === "en_revision_supervisor").length;
  const conteo_completados = registros.filter((r) => r.estado === "completado").length;
  const conteo_observados = registros.filter((r) => r.estado === "observado").length;

  const promedio_preview = Number.parseFloat(promedio_edicion);
  const vista_previa_puntaje = calcularPuntajeAcademicoOficial(
    Number.isFinite(promedio_preview) ? promedio_preview : 0,
    reprobadas_edicion
  );

  return (
    <Card className="border-slate-200 rounded-2xl shadow-xs overflow-hidden bg-white">
      <CardHeader className="bg-slate-50/70 border-b border-slate-100 pb-3 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div>
          <CardTitle className="text-sm font-bold text-[#035683] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#00ABBD]" />
            Bandeja Central de Convalidación Oficial (Administración)
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground mt-0.5">
            Inspección y convalidación directa de Récords e Historiales Académicos sin requerir filtro intermedio del supervisor.
          </CardDescription>
        </div>

        <div className="w-full md:w-64 relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
          <Input
            type="text"
            value={busqueda}
            onChange={(e) => set_busqueda(e.target.value)}
            placeholder="Buscar becario, CI, tutor..."
            className="h-9 pl-8 text-xs rounded-xl border-slate-200 bg-white"
          />
        </div>
      </CardHeader>

      <div className="bg-white border-b border-slate-100 px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs">
        <Button
          type="button"
          variant={filtro_estado === "pendientes" ? "default" : "outline"}
          size="sm"
          onClick={() => set_filtro_estado("pendientes")}
          className={`h-8 rounded-full font-bold text-xs gap-1.5 cursor-pointer ${
            filtro_estado === "pendientes"
              ? "bg-[#035683] text-white"
              : "border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-[#FFB600]" />
          Pendientes Convalidación
          <Badge className="ml-0.5 bg-[#FFB600] text-[#035683] font-bold text-[10px] px-1.5 py-0 h-4 rounded-full">
            {conteo_pendientes}
          </Badge>
        </Button>

        <Button
          type="button"
          variant={filtro_estado === "en_revision" ? "default" : "outline"}
          size="sm"
          onClick={() => set_filtro_estado("en_revision")}
          className={`h-8 rounded-full font-bold text-xs gap-1.5 cursor-pointer ${
            filtro_estado === "en_revision"
              ? "bg-[#035683] text-white"
              : "border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Envíos Directos Estudiantes
          <Badge className="ml-0.5 bg-sky-100 text-sky-800 font-bold text-[10px] px-1.5 py-0 h-4 rounded-full">
            {conteo_en_revision}
          </Badge>
        </Button>

        <Button
          type="button"
          variant={filtro_estado === "pre_evaluado" ? "default" : "outline"}
          size="sm"
          onClick={() => set_filtro_estado("pre_evaluado")}
          className={`h-8 rounded-full font-bold text-xs gap-1.5 cursor-pointer ${
            filtro_estado === "pre_evaluado"
              ? "bg-[#035683] text-white"
              : "border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Pre-evaluadas por Tutor
          <Badge className="ml-0.5 bg-slate-200 text-slate-700 font-bold text-[10px] px-1.5 py-0 h-4 rounded-full">
            {conteo_pre_evaluados}
          </Badge>
        </Button>

        <Button
          type="button"
          variant={filtro_estado === "completado" ? "default" : "outline"}
          size="sm"
          onClick={() => set_filtro_estado("completado")}
          className={`h-8 rounded-full font-bold text-xs gap-1.5 cursor-pointer ${
            filtro_estado === "completado"
              ? "bg-[#035683] text-white"
              : "border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Convalidadas Oficialmente
          <Badge className="ml-0.5 bg-emerald-100 text-emerald-800 font-bold text-[10px] px-1.5 py-0 h-4 rounded-full">
            {conteo_completados}
          </Badge>
        </Button>

        {conteo_observados > 0 && (
          <Button
            type="button"
            variant={filtro_estado === "observado" ? "default" : "outline"}
            size="sm"
            onClick={() => set_filtro_estado("observado")}
            className={`h-8 rounded-full font-bold text-xs gap-1.5 cursor-pointer ${
              filtro_estado === "observado"
                ? "bg-[#035683] text-white"
                : "border-rose-200 text-rose-700 hover:bg-rose-50"
            }`}
          >
            Observadas
            <Badge className="ml-0.5 bg-rose-100 text-rose-800 font-bold text-[10px] px-1.5 py-0 h-4 rounded-full">
              {conteo_observados}
            </Badge>
          </Button>
        )}

        <Button
          type="button"
          variant={filtro_estado === "todos" ? "default" : "outline"}
          size="sm"
          onClick={() => set_filtro_estado("todos")}
          className={`h-8 rounded-full font-bold text-xs cursor-pointer ${
            filtro_estado === "todos"
              ? "bg-[#035683] text-white"
              : "border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Todos ({registros.length})
        </Button>
      </div>

      <CardContent className="p-0">
        <div className="w-full overflow-x-auto">
          <Table className="min-w-[960px]">
            <TableHeader className="bg-slate-50/70">
              <TableRow>
                <TableHead className="w-12 text-center text-xs font-bold text-slate-600">#</TableHead>
                <TableHead className="text-xs font-bold text-slate-600">Becario y Universidad</TableHead>
                <TableHead className="text-xs font-bold text-slate-600">Supervisor / Tutor</TableHead>
                <TableHead className="text-center text-xs font-bold text-slate-600">Promedio</TableHead>
                <TableHead className="text-center text-xs font-bold text-slate-600">
                  Récord e Historial Semestral
                </TableHead>
                <TableHead className="text-center text-xs font-bold text-slate-600">Estado</TableHead>
                <TableHead className="text-right text-xs font-bold text-[#035683] pr-5">
                  Acción Oficial
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {registros_filtrados.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-xs text-muted-foreground">
                    No hay registros para el filtro seleccionado.
                  </TableCell>
                </TableRow>
              ) : (
                registros_filtrados.map((item, idx) => {
                  const nombre_record = item.record_academico_nombre || item.kardex_nombre;
                  const url_record = item.record_academico_url || item.kardex_url;
                  const nombre_historial = item.historial_academico_nombre;
                  const url_historial = item.historial_academico_url;
                  const tiene_boleta = Boolean(item.programacion_url || item.programacion_nombre);
                  const tiene_ci = Boolean(item.carnet_renovado_url || item.carnet_renovado_nombre);
                  const promedio_faltante = item.promedio_final <= 0;

                  return (
                    <TableRow key={item.evaluacion_id} className="hover:bg-slate-50/60">
                      <TableCell className="text-center font-mono text-xs text-slate-500 font-semibold">
                        {idx + 1}
                      </TableCell>

                      <TableCell>
                        <div className="min-w-[180px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold text-[#035683]">{item.nombre}</p>
                            {item.periodo_nombre && (
                              <Badge
                                variant="outline"
                                className="text-[9px] font-mono text-slate-500 py-0 rounded-full"
                              >
                                {item.periodo_nombre}
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            {item.carrera} · <span className="font-semibold">{item.universidad}</span>
                          </p>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-col items-start gap-0.5 max-w-[210px]">
                          <span className="text-xs font-semibold text-slate-800">
                            {item.supervisor_nombre}
                          </span>
                          {item.es_envio_directo && (
                            <Badge
                              variant="outline"
                              className="bg-sky-50 text-sky-700 border-sky-200 text-[9px] font-semibold px-2 py-0 h-4 rounded-full"
                            >
                              Envío directo
                            </Badge>
                          )}
                          {item.observaciones_supervisor && (
                            <p
                              className="text-[10px] text-muted-foreground truncate max-w-[200px] italic"
                              title={item.observaciones_supervisor}
                            >
                              &quot;{item.observaciones_supervisor}&quot;
                            </p>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-center">
                        <div className="flex flex-col items-center gap-0.5">
                          <span
                            className={`text-xs font-mono font-black ${
                              promedio_faltante
                                ? "text-amber-600"
                                : item.promedio_final >= 75
                                ? "text-[#035683]"
                                : "text-rose-700"
                            }`}
                          >
                            {item.promedio_final.toFixed(1)} pts
                          </span>
                          {promedio_faltante ? (
                            <Badge className="bg-amber-100 text-amber-800 border-amber-300 font-bold text-[9px] rounded-full">
                              Pendiente nota
                            </Badge>
                          ) : item.hubo_edicion_administracion ? (
                            <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 font-bold text-[9px] rounded-full">
                              Verificado por Adm.
                            </Badge>
                          ) : item.hubo_edicion_supervisor ? (
                            <Badge className="bg-amber-100 text-amber-800 border-amber-300 font-bold text-[9px] rounded-full">
                              Ajustado por supervisor (orig: {item.promedio_original})
                            </Badge>
                          ) : (
                            <span className="text-[9px] text-slate-400">Sin cambios</span>
                          )}
                          {item.materias_reprobadas > 0 && (
                            <Badge className="bg-rose-50 text-rose-700 border-rose-200 font-bold text-[9px] rounded-full">
                              {item.materias_reprobadas}{" "}
                              {item.materias_reprobadas === 1 ? "reprobada" : "reprobadas"}
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap max-w-[300px] mx-auto">
                          {url_record ? (
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  alAbrirVisor(
                                    `Récord Académico - ${item.nombre}`,
                                    nombre_record || "Record_Academico.pdf",
                                    url_record
                                  )
                                }
                                className="inline-flex items-center gap-1.5 h-7 px-2.5 text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                                title="Visualizar Récord Académico Semestral"
                              >
                                <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                <span>Récord Académico</span>
                              </button>
                              {es_admin && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    set_solicitud_eliminacion({
                                      modo: "documento",
                                      tipo_documento: "record",
                                      etiqueta_documento: "Récord Académico",
                                      item,
                                    })
                                  }
                                  title="Borrar Récord Académico para que el becario vuelva a subirlo"
                                  aria-label={`Borrar Récord Académico de ${item.nombre}`}
                                  className="inline-flex items-center justify-center h-7 w-7 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-[10px] text-slate-400 border-dashed rounded-full"
                            >
                              Récord pendiente
                            </Badge>
                          )}

                          {url_historial ? (
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  alAbrirVisor(
                                    `Historial Académico - ${item.nombre}`,
                                    nombre_historial || "Historial_Academico.pdf",
                                    url_historial
                                  )
                                }
                                className="inline-flex items-center gap-1.5 h-7 px-2.5 text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                                title="Visualizar Historial Académico Consolidado"
                              >
                                <BookOpen className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>Historial Académico</span>
                              </button>
                              {es_admin && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    set_solicitud_eliminacion({
                                      modo: "documento",
                                      tipo_documento: "historial",
                                      etiqueta_documento: "Historial Académico",
                                      item,
                                    })
                                  }
                                  title="Borrar Historial Académico para que el becario vuelva a subirlo"
                                  aria-label={`Borrar Historial Académico de ${item.nombre}`}
                                  className="inline-flex items-center justify-center h-7 w-7 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-[10px] text-slate-400 border-dashed rounded-full"
                            >
                              Historial pendiente
                            </Badge>
                          )}

                          {tiene_boleta && (
                            <button
                              type="button"
                              onClick={() =>
                                alAbrirVisor(
                                  `Boleta de Programación - ${item.nombre}`,
                                  item.programacion_nombre || "Boleta_Programacion.pdf",
                                  item.programacion_url
                                )
                              }
                              className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                              title="Visualizar Boleta de Programación"
                            >
                              <Calendar className="w-3 h-3 text-indigo-600 shrink-0" />
                              <span>Boleta</span>
                            </button>
                          )}

                          {tiene_ci && (
                            <button
                              type="button"
                              onClick={() =>
                                alAbrirVisor(
                                  `Carnet Renovado - ${item.nombre}`,
                                  item.carnet_renovado_nombre || "Carnet_Identidad.pdf",
                                  item.carnet_renovado_url || ""
                                )
                              }
                              className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                              title="Visualizar Carnet de Identidad Renovado"
                            >
                              <ShieldCheck className="w-3 h-3 text-amber-600 shrink-0" />
                              <span>C.I.</span>
                            </button>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-center">
                        {item.estado === "completado" ? (
                          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-bold text-[10px] gap-1 rounded-full whitespace-nowrap">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Convalidado
                          </Badge>
                        ) : item.estado === "observado" ? (
                          <Badge className="bg-rose-100 text-rose-800 border-rose-300 font-bold text-[10px] gap-1 rounded-full whitespace-nowrap">
                            <AlertTriangle className="w-3 h-3 text-rose-600" /> Observado
                          </Badge>
                        ) : item.estado === "pre_evaluado" ? (
                          <Badge className="bg-blue-100 text-blue-800 border-blue-300 font-bold text-[10px] gap-1 rounded-full whitespace-nowrap">
                            <UserCheck className="w-3 h-3 text-blue-600" /> Pre-evaluado
                          </Badge>
                        ) : (
                          <Badge className="bg-sky-50 text-sky-800 border-sky-300 font-bold text-[10px] gap-1 rounded-full whitespace-nowrap">
                            <GraduationCap className="w-3 h-3 text-sky-600" /> Envío Estudiante
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="text-right pr-5">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {item.estado === "completado" ? (
                            <>
                              <button
                                type="button"
                                onClick={() => abrirModalRevision(item, false)}
                                title="Expediente convalidado — clic para revisar o editar nota"
                                className="h-8 px-3 border border-emerald-400 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded-full inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>Convalidado</span>
                              </button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => abrirModalRevision(item, false)}
                                className="h-8 px-3 border-[#00ABBD] text-[#035683] hover:bg-[#00ABBD]/10 bg-white rounded-full text-[11px] font-bold gap-1 cursor-pointer whitespace-nowrap"
                                title="Editar promedio oficial o registrar observación"
                              >
                                <Edit3 className="w-3 h-3 text-[#00ABBD]" />
                                <span>Editar Nota</span>
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                disabled={convalidando_id === item.evaluacion_id}
                                onClick={() =>
                                  promedio_faltante || item.estado === "observado"
                                    ? abrirModalRevision(item, false)
                                    : convalidarDirecto(item)
                                }
                                title={
                                  promedio_faltante
                                    ? "Abrir revisión para ingresar el promedio oficial antes de convalidar"
                                    : "Convalidar directamente sin requerir filtro intermedio del supervisor"
                                }
                                className="h-8 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full font-bold text-xs inline-flex items-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
                              >
                                {convalidando_id === item.evaluacion_id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-white shrink-0" />
                                ) : (
                                  <ShieldCheck className="w-3.5 h-3.5 text-white shrink-0" />
                                )}
                                <span>
                                  {promedio_faltante || item.estado === "observado"
                                    ? "Revisar y Convalidar"
                                    : "Convalidar Directo"}
                                </span>
                              </Button>

                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => abrirModalRevision(item, false)}
                                title="Editar promedio, materias reprobadas o inspeccionar expediente"
                                className="h-8 px-3 border-[#00ABBD] text-[#035683] hover:bg-[#00ABBD]/10 bg-white rounded-full text-[11px] font-bold gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <Edit3 className="w-3 h-3 text-[#00ABBD]" />
                                <span>Editar Nota</span>
                              </Button>

                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => abrirModalRevision(item, true)}
                                title="Observar y devolver expediente al becario"
                                className="h-8 px-3 border-rose-300 text-rose-700 hover:bg-rose-50 bg-white rounded-full text-[11px] font-bold gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <AlertTriangle className="w-3 h-3 text-rose-600" />
                                <span>Observar</span>
                              </Button>
                            </>
                          )}

                          {es_admin && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                set_solicitud_eliminacion({
                                  modo: "envio",
                                  item,
                                })
                              }
                              title="Eliminar documentos y reiniciar evaluación académica para que el becario vuelva a subir todo"
                              className="h-8 px-3 border-rose-300 text-rose-700 bg-rose-50/70 hover:bg-rose-100 rounded-full text-[11px] font-bold gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Trash2 className="w-3 h-3 text-rose-600 shrink-0" />
                              <span>Eliminar envío</span>
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      {/* Modal de Revisión, Edición de Nota y Convalidación Académica */}
      <Dialog open={modal_revision_abierto} onOpenChange={set_modal_revision_abierto}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader showCloseButton={false}>
            <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#00ABBD]" />
              Revisión y Convalidación Académica Oficial
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Coteje los documentos oficiales del becario, verifique o ajuste el Promedio Semestral y registre la resolución administrativa.
            </DialogDescription>
          </DialogHeader>

          {item_en_revision && (
            <DialogBody className="space-y-4">
              {/* Ficha resumida del becario */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[#035683]">{item_en_revision.nombre}</p>
                  <p className="text-xs text-slate-600">
                    {item_en_revision.carrera} ·{" "}
                    <span className="font-semibold">{item_en_revision.universidad}</span>
                    {item_en_revision.ci ? ` · CI: ${item_en_revision.ci}` : ""}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Mentor / Tutor:{" "}
                    <span className="font-semibold text-slate-700">
                      {item_en_revision.supervisor_nombre}
                    </span>
                  </p>
                </div>
                {item_en_revision.periodo_nombre && (
                  <Badge
                    variant="outline"
                    className="border-[#00ABBD] text-[#035683] font-mono text-[11px] font-bold rounded-full shrink-0 self-start sm:self-center"
                  >
                    {item_en_revision.periodo_nombre}
                  </Badge>
                )}
              </div>

              {/* Accesos directos al Visualizador Estándar */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-[#035683]">
                  Documentos Probatorios Adjuntos (Visualizador Estándar)
                </Label>
                <div className="flex flex-wrap items-center gap-2">
                  {item_en_revision.record_academico_url || item_en_revision.kardex_url ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          alAbrirVisor(
                            `Récord Académico - ${item_en_revision.nombre}`,
                            item_en_revision.record_academico_nombre ||
                              item_en_revision.kardex_nombre ||
                              "Record_Academico.pdf",
                            item_en_revision.record_academico_url || item_en_revision.kardex_url
                          )
                        }
                        className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 rounded-full transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-rose-600" />
                        <span>Récord Académico</span>
                      </button>
                      {es_admin && (
                        <button
                          type="button"
                          onClick={() =>
                            set_solicitud_eliminacion({
                              modo: "documento",
                              tipo_documento: "record",
                              etiqueta_documento: "Récord Académico",
                              item: item_en_revision,
                            })
                          }
                          title="Borrar Récord Académico para que el becario vuelva a subirlo"
                          aria-label={`Borrar Récord Académico de ${item_en_revision.nombre}`}
                          className="inline-flex items-center justify-center h-8 w-8 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <Badge variant="outline" className="text-xs text-slate-400 border-dashed rounded-full">
                      Sin Récord Académico adjunto
                    </Badge>
                  )}

                  {item_en_revision.historial_academico_url ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          alAbrirVisor(
                            `Historial Académico - ${item_en_revision.nombre}`,
                            item_en_revision.historial_academico_nombre || "Historial_Academico.pdf",
                            item_en_revision.historial_academico_url!
                          )
                        }
                        className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-full transition-colors cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Historial Académico</span>
                      </button>
                      {es_admin && (
                        <button
                          type="button"
                          onClick={() =>
                            set_solicitud_eliminacion({
                              modo: "documento",
                              tipo_documento: "historial",
                              etiqueta_documento: "Historial Académico",
                              item: item_en_revision,
                            })
                          }
                          title="Borrar Historial Académico para que el becario vuelva a subirlo"
                          aria-label={`Borrar Historial Académico de ${item_en_revision.nombre}`}
                          className="inline-flex items-center justify-center h-8 w-8 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <Badge variant="outline" className="text-xs text-slate-400 border-dashed rounded-full">
                      Sin Historial Académico adjunto
                    </Badge>
                  )}

                  {(item_en_revision.programacion_url || item_en_revision.programacion_nombre) && (
                    <button
                      type="button"
                      onClick={() =>
                        alAbrirVisor(
                          `Boleta de Programación - ${item_en_revision.nombre}`,
                          item_en_revision.programacion_nombre || "Boleta_Programacion.pdf",
                          item_en_revision.programacion_url
                        )
                      }
                      className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 rounded-full transition-colors cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Boleta</span>
                    </button>
                  )}

                  {(item_en_revision.carnet_renovado_url || item_en_revision.carnet_renovado_nombre) && (
                    <button
                      type="button"
                      onClick={() =>
                        alAbrirVisor(
                          `Carnet Renovado - ${item_en_revision.nombre}`,
                          item_en_revision.carnet_renovado_nombre || "Carnet_Identidad.pdf",
                          item_en_revision.carnet_renovado_url || ""
                        )
                      }
                      className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 rounded-full transition-colors cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                      <span>C.I.</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Calificación Oficial y Materias Reprobadas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="input-promedio-oficial" className="text-xs font-bold text-[#035683]">
                    Promedio Oficial Semestral (0 – 100) *
                  </Label>
                  <Input
                    id="input-promedio-oficial"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={promedio_edicion}
                    onChange={(e) => set_promedio_edicion(e.target.value)}
                    placeholder="Ej. 84.5"
                    className="h-10 text-sm font-mono font-bold text-[#035683] border-[#00ABBD] rounded-xl"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Meta contractual mínima: <strong>≥ 75.0 pts</strong>.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-[#035683]">
                    Materias Reprobadas en el Semestre
                  </Label>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {[
                      { valor: 0, etiqueta: "0 (Ninguna)" },
                      { valor: 1, etiqueta: "1 materia" },
                      { valor: 2, etiqueta: "2+ materias" },
                    ].map((opcion) => {
                      const activo =
                        opcion.valor === 2
                          ? reprobadas_edicion >= 2
                          : reprobadas_edicion === opcion.valor;
                      return (
                        <button
                          key={opcion.valor}
                          type="button"
                          onClick={() => set_reprobadas_edicion(opcion.valor)}
                          className={`h-9 px-3 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                            activo
                              ? opcion.valor === 0
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : opcion.valor === 1
                                ? "bg-amber-500 text-white border-amber-500"
                                : "bg-rose-600 text-white border-rose-600"
                              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          {opcion.etiqueta}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    1 reprobada (&gt;51) = 10 pts · 2+ reprobadas = 0 pts.
                  </p>
                </div>
              </div>

              {/* Vista previa en vivo del puntaje sobre 20 pts */}
              <div
                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  vista_previa_puntaje.nivel === "optimo"
                    ? "bg-emerald-50/70 border-emerald-200"
                    : vista_previa_puntaje.nivel === "alerta"
                    ? "bg-amber-50/70 border-amber-200"
                    : "bg-rose-50/70 border-rose-200"
                }`}
              >
                <div className="space-y-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#035683]">
                    Vista Previa Puntaje Módulo 02 (Normativa Contractual)
                  </span>
                  <p className="text-xs text-slate-700">{vista_previa_puntaje.detalle}</p>
                </div>
                <span
                  className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-mono font-black border ${
                    vista_previa_puntaje.nivel === "optimo"
                      ? "bg-emerald-600 text-white border-emerald-700"
                      : vista_previa_puntaje.nivel === "alerta"
                      ? "bg-amber-100 text-amber-900 border-amber-300"
                      : "bg-rose-100 text-rose-800 border-rose-300"
                  }`}
                >
                  {vista_previa_puntaje.puntaje.toFixed(1)} / 20 pts
                </span>
              </div>

              {/* Observaciones / Motivo de Devolución */}
              <div className="space-y-1.5">
                <Label htmlFor="textarea-observaciones-admin" className="text-xs font-bold text-[#035683]">
                  Observaciones Administrativas{" "}
                  {enfocar_observacion ? (
                    <span className="text-rose-600">(Obligatorio para devolver al becario)</span>
                  ) : (
                    <span className="text-slate-400 font-normal">
                      (Obligatorio solo si observa / devuelve el expediente)
                    </span>
                  )}
                </Label>
                <Textarea
                  id="textarea-observaciones-admin"
                  autoFocus={enfocar_observacion}
                  rows={3}
                  value={observaciones_edicion}
                  onChange={(e) => set_observaciones_edicion(e.target.value)}
                  placeholder="Ej. Promedio cotejado con Récord sellado. O indique motivo de devolución (documento borroso, falta sello, promedio incorrecto)..."
                  className="text-xs rounded-xl border-slate-200"
                />
              </div>

              {error_modal_revision && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{error_modal_revision}</span>
                </div>
              )}
            </DialogBody>
          )}

          <DialogFooter className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={procesando_modal !== null || eliminando_academica}
                onClick={() => set_modal_revision_abierto(false)}
                className="h-9 px-4 rounded-xl text-xs font-bold border-slate-300 text-slate-700"
              >
                Cancelar
              </Button>

              {es_admin && item_en_revision && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={procesando_modal !== null || eliminando_academica}
                  onClick={() =>
                    set_solicitud_eliminacion({
                      modo: "envio",
                      item: item_en_revision,
                    })
                  }
                  title="Eliminar documentos y reiniciar evaluación académica para que el becario vuelva a subir todo"
                  className="h-9 px-3.5 rounded-xl text-xs font-bold border-rose-300 text-rose-700 bg-rose-50/70 hover:bg-rose-100 gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>Eliminar envío</span>
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <Button
                type="button"
                variant="outline"
                disabled={procesando_modal !== null || eliminando_academica}
                onClick={() => ejecutarAccionModal("observar")}
                className="h-9 px-4 rounded-xl text-xs font-bold border-rose-300 text-rose-700 bg-rose-50/70 hover:bg-rose-100 gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {procesando_modal === "observar" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
                )}
                <span>Observar / Devolver al Becario</span>
              </Button>

              <Button
                type="button"
                disabled={procesando_modal !== null || eliminando_academica}
                onClick={() => ejecutarAccionModal("convalidar")}
                className="h-9 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
              >
                {procesando_modal === "convalidar" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-white" />
                )}
                <span>Convalidar Oficialmente</span>
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo de Confirmación para Borrar Documento o Reiniciar Envío Académico (Solo Admin) */}
      <AlertDialog
        open={solicitud_eliminacion !== null}
        onOpenChange={(abierto) => {
          if (!abierto && !eliminando_academica) {
            set_solicitud_eliminacion(null);
          }
        }}
      >
        <AlertDialogContent className="z-[70]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-rose-700">
              <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                {solicitud_eliminacion?.modo === "documento"
                  ? `¿Borrar ${solicitud_eliminacion.etiqueta_documento}?`
                  : "¿Eliminar envío académico completo?"}
              </span>
            </AlertDialogTitle>
            <AlertDialogDescription>
              {solicitud_eliminacion?.modo === "documento" ? (
                <>
                  Se eliminará permanentemente el{" "}
                  <strong>{solicitud_eliminacion.etiqueta_documento}</strong> de{" "}
                  <strong>{solicitud_eliminacion.item.nombre}</strong> tanto de la base de datos
                  como del almacenamiento en la nube. El becario quedará habilitado de inmediato
                  para volver a subir este documento.
                </>
              ) : solicitud_eliminacion ? (
                <>
                  Se eliminarán todos los documentos académicos (Récord e Historial) y se reiniciará
                  por completo el envío del Módulo 02 de{" "}
                  <strong>{solicitud_eliminacion.item.nombre}</strong> en este periodo. El becario
                  quedará desbloqueado para volver a cargar sus calificaciones y archivos desde cero.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={eliminando_academica}>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              disabled={eliminando_academica}
              onClick={ejecutarConfirmacionEliminacion}
              className="h-10 px-4 rounded-xl font-semibold text-xs bg-rose-600 hover:bg-rose-700 text-white shadow-sm gap-1.5 cursor-pointer"
            >
              {eliminando_academica ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>
                {eliminando_academica
                  ? "Eliminando..."
                  : solicitud_eliminacion?.modo === "documento"
                  ? "Sí, borrar documento"
                  : "Sí, eliminar y reiniciar"}
              </span>
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
