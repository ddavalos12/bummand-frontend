"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  GraduationCap,
  Plus,
  Trash2,
  FileText,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Send,
  Eye,
  Calendar,
  Sparkles,
  BookOpen,
  IdCard,
  Building2,
  Check,
  FileCheck,
  ShieldCheck,
  RefreshCw,
  FolderUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { clienteApi } from "@/lib/cliente-api";
import { usarAutenticacion } from "@/contextos/autenticacion-contexto";
import { esAdministradorAutenticado } from "@/lib/filtro-mentor";
import { BotonesAccionEvaluacion } from "./botones-accion-evaluacion";

export interface MateriaInput {
  id: string;
  nombre: string;
  sigla: string;
  nota: string;
}

export type EstadoDocumentoAcademico =
  | "pendiente"
  | "enviado_administracion"
  | "aprobado_administracion";

export interface FormularioCargaNotasEstudianteProps {
  becario_id: number;
  becario_nombre: string;
  carrera: string;
  universidad: string;
  periodo_nombre: string;
  periodo_id: number;
  alGuardarExitoso?: (datos: {
    promedio: number;
    materias: MateriaInput[];
    kardex_nombre: string;
    programacion_nombre: string;
  }) => void;
  alAbrirVisor?: (titulo: string, nombre_archivo: string, url: string) => void;
}

export function FormularioCargaNotasEstudiante({
  becario_id,
  becario_nombre,
  carrera,
  universidad,
  periodo_nombre: periodo_nombre_inicial,
  periodo_id: periodo_id_inicial,
  alGuardarExitoso,
  alAbrirVisor,
}: FormularioCargaNotasEstudianteProps) {
  const { usuario } = usarAutenticacion();
  const es_admin = esAdministradorAutenticado(usuario);

  // Selector de semestre dinámico
  const [semestre_seleccionado, set_semestre_seleccionado] = useState<string>("s2_2026");
  const [semestre_etiqueta, set_semestre_etiqueta] = useState<string>(
    periodo_nombre_inicial || "Semestre II · 2026"
  );

  const [materias, set_materias] = useState<MateriaInput[]>([]);
  const [renovar_carnet, set_renovar_carnet] = useState<boolean>(false);
  const [observaciones, set_observaciones] = useState<string>("");
  const [enviando, set_enviando] = useState<boolean>(false);
  const [expediente_enviado, set_expediente_enviado] = useState<boolean>(false);

  // TAREA-13: Documentos Semestrales (Récord Académico e Historial Académico con revisión directa por Administración)
  const [record_academico_id, set_record_academico_id] = useState<number | null>(null);
  const [record_academico_nombre, set_record_academico_nombre] = useState<string>("");
  const [record_academico_url, set_record_academico_url] = useState<string>("");
  const [record_academico_tamano, set_record_academico_tamano] = useState<string>("");
  const [record_academico_estado, set_record_academico_estado] = useState<EstadoDocumentoAcademico>(
    "pendiente"
  );
  const [subiendo_record, set_subiendo_record] = useState<boolean>(false);

  const [historial_academico_id, set_historial_academico_id] = useState<number | null>(null);
  const [historial_academico_nombre, set_historial_academico_nombre] = useState<string>("");
  const [historial_academico_url, set_historial_academico_url] = useState<string>("");
  const [historial_academico_tamano, set_historial_academico_tamano] = useState<string>("");
  const [historial_academico_estado, set_historial_academico_estado] = useState<EstadoDocumentoAcademico>(
    "pendiente"
  );
  const [subiendo_historial, set_subiendo_historial] = useState<boolean>(false);

  const [doc_por_eliminar, set_doc_por_eliminar] = useState<{
    tipo: "record_academico" | "historial_academico";
    documento_id: number | null;
    nombre: string;
  } | null>(null);
  const [eliminando_doc, set_eliminando_doc] = useState<boolean>(false);

  const cargarDocumentosExistentes = useCallback(async () => {
    if (!becario_id) return;
    try {
      const resp = await clienteApi.get<any>(
        `/api/evaluaciones/academica/becario/${becario_id}/periodo/${periodo_id_inicial || 2}`
      );
      const docs = Array.isArray(resp?.documentos) ? resp.documentos : [];
      const doc_record = docs.find((d: any) => d?.tipo_documento === "kardex");
      const doc_historial = docs.find((d: any) => d?.tipo_documento === "programacion_nueva");

      if (doc_record) {
        set_record_academico_id(Number(doc_record.id) || null);
        set_record_academico_nombre(doc_record.nombre_archivo || "Récord Académico.pdf");
        set_record_academico_url(doc_record.url_archivo || "");
        set_record_academico_tamano(doc_record.tamano_archivo || "PDF");
        set_record_academico_estado(
          doc_record.estado === "verificado"
            ? "aprobado_administracion"
            : "enviado_administracion"
        );
      } else {
        set_record_academico_id(null);
        set_record_academico_nombre("");
        set_record_academico_url("");
        set_record_academico_tamano("");
        set_record_academico_estado("pendiente");
      }

      if (doc_historial) {
        set_historial_academico_id(Number(doc_historial.id) || null);
        set_historial_academico_nombre(doc_historial.nombre_archivo || "Historial Académico.pdf");
        set_historial_academico_url(doc_historial.url_archivo || "");
        set_historial_academico_tamano(doc_historial.tamano_archivo || "PDF");
        set_historial_academico_estado(
          doc_historial.estado === "verificado"
            ? "aprobado_administracion"
            : "enviado_administracion"
        );
      } else {
        set_historial_academico_id(null);
        set_historial_academico_nombre("");
        set_historial_academico_url("");
        set_historial_academico_tamano("");
        set_historial_academico_estado("pendiente");
      }
    } catch {
      // Silencioso si aún no hay documentos registrados
    }
  }, [becario_id, periodo_id_inicial]);

  useEffect(() => {
    cargarDocumentosExistentes();
  }, [cargarDocumentosExistentes]);

  const confirmarEliminarDocumentoAcademico = async () => {
    if (!doc_por_eliminar) return;
    set_eliminando_doc(true);
    try {
      let id_para_borrar = doc_por_eliminar.documento_id;
      if (!id_para_borrar && es_admin && becario_id) {
        try {
          const resp = await clienteApi.get<any>(
            `/api/evaluaciones/academica/becario/${becario_id}/periodo/${periodo_id_inicial || 2}`
          );
          const docs = Array.isArray(resp?.documentos) ? resp.documentos : [];
          const tipo_esperado =
            doc_por_eliminar.tipo === "record_academico" ? "kardex" : "programacion_nueva";
          const encontrado = docs.find((d: any) => d?.tipo_documento === tipo_esperado);
          if (encontrado?.id) id_para_borrar = Number(encontrado.id);
        } catch {
          // continuar
        }
      }

      if (id_para_borrar && es_admin) {
        await clienteApi.delete(`/api/evaluaciones/academica/documento/${id_para_borrar}`);
      }

      if (doc_por_eliminar.tipo === "record_academico") {
        set_record_academico_id(null);
        set_record_academico_nombre("");
        set_record_academico_url("");
        set_record_academico_tamano("");
        set_record_academico_estado("pendiente");
      } else {
        set_historial_academico_id(null);
        set_historial_academico_nombre("");
        set_historial_academico_url("");
        set_historial_academico_tamano("");
        set_historial_academico_estado("pendiente");
      }

      toast.success("Documento PDF eliminado correctamente", {
        description: `${becario_nombre} ya puede volver a subir este archivo.`,
      });
      set_doc_por_eliminar(null);
    } catch (error) {
      toast.error("No se pudo eliminar el documento PDF", {
        description: error instanceof Error ? error.message : "Intente nuevamente.",
      });
    } finally {
      set_eliminando_doc(false);
    }
  };

  // Documentos complementarios
  const [kardex_nombre, set_kardex_nombre] = useState<string>("");
  const [kardex_url, set_kardex_url] = useState<string>("");
  const [kardex_tamano, set_kardex_tamano] = useState<string>("");

  const [programacion_nombre, set_programacion_nombre] = useState<string>("");
  const [programacion_url, set_programacion_url] = useState<string>("");
  const [programacion_tamano, set_programacion_tamano] = useState<string>("");

  const [carnet_nombre, set_carnet_nombre] = useState<string>("");
  const [carnet_url, set_carnet_url] = useState<string>("");
  const [carnet_tamano, set_carnet_tamano] = useState<string>("");

  // Cálculos dinámicos
  const materias_validas = materias.filter((m) => m.nombre.trim() !== "" && m.nota !== "");
  const suma_notas = materias_validas.reduce((acc, m) => acc + (parseFloat(m.nota) || 0), 0);
  const promedio =
    materias_validas.length > 0
      ? Number((suma_notas / materias_validas.length).toFixed(2))
      : 0;
  const meta_cumplida = promedio >= 75;

  const cambiarSemestre = (val: string | null) => {
    if (!val) return;
    set_semestre_seleccionado(val);
    if (val === "s2_2026") set_semestre_etiqueta("Semestre II · 2026 (En Curso)");
    else if (val === "s2_2025") set_semestre_etiqueta("Semestre II · 2025");
    else if (val === "s1_2025") set_semestre_etiqueta("Semestre I · 2025");
    set_expediente_enviado(false);
    toast.info(`Semestre cambiado a: ${val}`, {
      description: "Visualizando y cargando documentación para este ciclo académico.",
    });
  };

  const agregarMateria = () => {
    const nueva_id = String(Date.now());
    set_materias([...materias, { id: nueva_id, nombre: "", sigla: "", nota: "" }]);
  };

  const actualizarMateria = (id: string, campo: keyof MateriaInput, valor: string) => {
    set_materias(
      materias.map((m) => (m.id === id ? { ...m, [campo]: valor } : m))
    );
  };

  const eliminarMateria = (id: string) => {
    if (materias.length <= 1) {
      toast.warning("Debe registrar al menos una asignatura cursada.");
      return;
    }
    set_materias(materias.filter((m) => m.id !== id));
  };

  // Función dedicada para subir Récord Académico o Historial Académico
  const subirDocumentoSemestralDirecto = async (
    e: React.ChangeEvent<HTMLInputElement>,
    tipo: "record_academico" | "historial_academico"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      toast.error("El documento no debe exceder 20 MB.");
      return;
    }

    const tamano_str =
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.round(file.size / 1024)} KB`;

    if (tipo === "record_academico") {
      set_subiendo_record(true);
    } else {
      set_subiendo_historial(true);
    }

    try {
      const form_data = new FormData();
      form_data.append("archivo", file);
      form_data.append("tipo_documento", tipo);
      form_data.append("becario_id", String(becario_id));
      form_data.append("periodo_id", semestre_seleccionado);
      form_data.append("periodo_nombre", semestre_etiqueta);

      const lector = new FileReader();
      lector.onload = async () => {
        const url_base64 = lector.result as string;

        const resp_subida = await clienteApi.post<any>(
          "/api/evaluaciones/academica/subir-documento",
          form_data
        );
        const doc_id_nuevo = Number(resp_subida?.documento?.id || resp_subida?.id) || null;
        const url_remota = resp_subida?.url || resp_subida?.documento?.url_archivo || url_base64;

        if (tipo === "record_academico") {
          set_record_academico_id(doc_id_nuevo);
          set_record_academico_nombre(file.name);
          set_record_academico_url(url_remota);
          set_record_academico_tamano(tamano_str);
          set_record_academico_estado("enviado_administracion");
          toast.success("Récord Académico subido con éxito", {
            description: "Enviado directamente a Administración para convalidación oficial.",
          });
        } else {
          set_historial_academico_id(doc_id_nuevo);
          set_historial_academico_nombre(file.name);
          set_historial_academico_url(url_remota);
          set_historial_academico_tamano(tamano_str);
          set_historial_academico_estado("enviado_administracion");
          toast.success("Historial Académico subido con éxito", {
            description: "Enviado directamente a Administración para convalidación oficial.",
          });
        }
      };
      lector.readAsDataURL(file);
    } catch (_error) {
      toast.error(`Error al procesar la subida del ${tipo === "record_academico" ? "Récord" : "Historial"}.`);
    } finally {
      if (tipo === "record_academico") set_subiendo_record(false);
      else set_subiendo_historial(false);
    }
  };

  const manejarArchivo = (
    e: React.ChangeEvent<HTMLInputElement>,
    tipo: "kardex" | "programacion" | "carnet"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      toast.error("El documento no debe exceder 15 MB.");
      return;
    }

    const tamano_str =
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.round(file.size / 1024)} KB`;

    const lector = new FileReader();
    lector.onload = () => {
      const url = lector.result as string;
      if (tipo === "kardex") {
        set_kardex_nombre(file.name);
        set_kardex_url(url);
        set_kardex_tamano(tamano_str);
        toast.success("Kárdex académico cargado correctamente.");
      } else if (tipo === "programacion") {
        set_programacion_nombre(file.name);
        set_programacion_url(url);
        set_programacion_tamano(tamano_str);
        toast.success("Programación de materias cargada correctamente.");
      } else {
        set_carnet_nombre(file.name);
        set_carnet_url(url);
        set_carnet_tamano(tamano_str);
        toast.success("Carnet de identidad renovado cargado.");
      }
    };
    lector.readAsDataURL(file);
  };

  const enviarAPreEvaluacion = async () => {
    if (materias_validas.length === 0) {
      toast.error("Por favor ingrese al menos una materia con su nota.");
      return;
    }

    if (!record_academico_nombre && !kardex_nombre) {
      toast.error("Debe adjuntar al menos el Récord Académico o Kárdex oficial.");
      return;
    }

    set_enviando(true);
    try {
      const payload = {
        becario_id,
        periodo_id: semestre_seleccionado,
        periodo_nombre: semestre_etiqueta,
        materias: materias_validas.map((m) => ({
          nombre: m.nombre,
          sigla: m.sigla || undefined,
          nota: parseFloat(m.nota) || 0,
        })),
        record_academico_nombre,
        record_academico_url,
        historial_academico_nombre,
        historial_academico_url,
        archivo_kardex_url: kardex_url || record_academico_url,
        nombre_archivo_kardex: kardex_nombre || record_academico_nombre,
        tamano_archivo_kardex: kardex_tamano || record_academico_tamano,
        archivo_programacion_url: programacion_url,
        nombre_archivo_programacion: programacion_nombre,
        tamano_archivo_programacion: programacion_tamano,
        archivo_carnet_url: renovar_carnet ? carnet_url : undefined,
        nombre_archivo_carnet: renovar_carnet ? carnet_nombre : undefined,
        tamano_archivo_carnet: renovar_carnet ? carnet_tamano : undefined,
        observaciones: observaciones.trim() || undefined,
      };

      await clienteApi.post("/api/evaluaciones/academica/estudiante", payload);

      set_expediente_enviado(true);
      toast.success("¡Notas y documentación académica enviadas a Administración!", {
        description: `Promedio registrado: ${promedio} pts. Expediente disponible para convalidación directa.`,
      });

      if (alGuardarExitoso) {
        alGuardarExitoso({
          promedio,
          materias: materias_validas,
          kardex_nombre: kardex_nombre || record_academico_nombre,
          programacion_nombre,
        });
      }
    } catch {
      toast.error("No se pudo enviar el expediente académico al servidor.");
    } finally {
      set_enviando(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner de Identificación y Selector de Semestre Oficial */}
      <Card className="border-[#035683]/20 bg-gradient-to-r from-[#035683]/5 via-[#00ABBD]/5 to-white rounded-2xl shadow-xs overflow-hidden">
        <CardContent className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#035683] text-white flex items-center justify-center shadow-sm">
              <GraduationCap className="w-6 h-6 text-[#FFB600]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-[#035683]">{becario_nombre}</span>
                <Badge variant="outline" className="border-[#00ABBD] text-[#035683] font-semibold text-[11px]">
                  {semestre_etiqueta}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                <Building2 className="w-3.5 h-3.5 text-[#00ABBD]" />
                {carrera} · <span className="font-semibold">{universidad}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 self-stretch md:self-auto">
            {/* Selector de Semestre (TAREA-13) */}
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
              <Calendar className="w-4 h-4 text-[#00ABBD]" />
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-bold text-muted-foreground">Ciclo / Semestre:</span>
                <Select value={semestre_seleccionado} onValueChange={cambiarSemestre}>
                  <SelectTrigger className="h-7 border-none shadow-none text-xs font-bold text-[#035683] p-0 focus:ring-0">
                    <SelectValue placeholder="Seleccione el semestre" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#E5E7EB]">
                    <SelectItem value="s2_2026" className="text-xs font-medium">Semestre II · 2026 (Gestión en Curso)</SelectItem>
                    <SelectItem value="s2_2025" className="text-xs font-medium">Semestre II · 2025</SelectItem>
                    <SelectItem value="s1_2025" className="text-xs font-medium">Semestre I · 2025</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Tarjeta KPI de Promedio en Vivo */}
            <div className="flex items-center gap-3 bg-white px-4 py-2.5 rounded-xl border border-slate-200 shadow-2xs justify-between sm:justify-start">
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground block">
                  Promedio Semestral
                </span>
                <span className="font-mono text-2xl font-black text-[#035683]">
                  {promedio.toFixed(2)}
                </span>
              </div>
              <div className="pl-3 border-l border-slate-200 flex flex-col items-center">
                <span className="text-[10px] text-muted-foreground mb-0.5">Meta BUMAND</span>
                {meta_cumplida ? (
                  <Badge className="bg-emerald-600 text-white font-bold text-[10px] gap-1 px-2 py-0.5">
                    <CheckCircle2 className="w-3 h-3 text-white" /> &ge; 75 Cumplida
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-400 bg-amber-50 text-amber-800 font-bold text-[10px] gap-1 px-2 py-0.5">
                    <AlertTriangle className="w-3 h-3 text-amber-600" /> &lt; 75 Alerta
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* TAREA-13: SUBIDA DE RÉCORD ACADÉMICO E HISTORIAL ACADÉMICO CON REVISIÓN DIRECTA POR ADMINISTRACIÓN */}
      <Card className="border-[#00ABBD]/40 bg-white rounded-2xl shadow-xs overflow-hidden">
        <CardHeader className="bg-gradient-to-r from-sky-50/60 to-white border-b border-slate-100 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-bold text-[#035683] flex items-center gap-2">
                <FolderUp className="w-4 h-4 text-[#00ABBD]" />
                Documentación Académica Oficial por Semestre ({semestre_etiqueta})
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Suba el Récord Académico y el Historial Académico correspondientes al ciclo seleccionado. Serán convalidados de manera directa por Administración Central.
              </CardDescription>
            </div>
            <Badge className="bg-[#035683] text-white font-bold text-[10px] self-start sm:self-auto px-2.5 py-1">
              Revisión Directa: Administración
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* 1. Botón / Tarjeta: Subir Récord Académico */}
            <div className="border border-[#00ABBD]/30 rounded-2xl p-4 bg-sky-50/20 space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-[#035683] flex items-center gap-1.5">
                  <FileCheck className="w-4 h-4 text-[#00ABBD]" />
                  1. Récord Académico del Semestre (PDF/Imagen) *
                </Label>
                {record_academico_estado === "aprobado_administracion" ? (
                  <Badge className="bg-emerald-600 text-white font-bold text-[10px] gap-1">
                    <CheckCircle2 className="w-3 h-3 text-white" /> Aprobado por Administración
                  </Badge>
                ) : record_academico_estado === "enviado_administracion" ? (
                  <Badge className="bg-[#00ABBD] text-[#035683] font-bold text-[10px] gap-1">
                    <Send className="w-3 h-3" /> Enviado a Administración
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-400 bg-amber-50 text-amber-800 text-[10px]">
                    Pendiente de Subida
                  </Badge>
                )}
              </div>

              {record_academico_nombre ? (
                <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2.5 truncate">
                    <FileText className="w-5 h-5 text-rose-600 shrink-0" />
                    <div className="truncate">
                      <p className="text-xs font-bold text-slate-800 truncate">{record_academico_nombre}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {record_academico_tamano} · Convalidación directa institucional
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {alAbrirVisor && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          alAbrirVisor("Récord Académico Semestral", record_academico_nombre, record_academico_url)
                        }
                        className="h-7 px-2 text-xs text-[#035683] hover:bg-[#035683]/10 rounded-lg gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Ver
                      </Button>
                    )}
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={(e) => subirDocumentoSemestralDirecto(e, "record_academico")}
                        className="hidden"
                      />
                      <span className="inline-flex items-center justify-center h-7 px-2.5 text-xs text-slate-700 hover:bg-slate-100 rounded-lg border border-slate-200 font-medium">
                        {subiendo_record ? "Subiendo..." : "Cambiar"}
                      </span>
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        set_doc_por_eliminar({
                          tipo: "record_academico",
                          documento_id: record_academico_id,
                          nombre: record_academico_nombre,
                        })
                      }
                      className="h-7 px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                      title="Borrar Récord Académico subido"
                      aria-label="Borrar Récord Académico"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ) : (
                <label className="border-2 border-dashed border-[#00ABBD]/50 hover:border-[#00ABBD] rounded-xl p-4 flex flex-col items-center justify-center gap-2 bg-white cursor-pointer transition-colors shadow-2xs">
                  <Upload className="w-5 h-5 text-[#00ABBD]" />
                  <span className="text-xs font-bold text-[#035683]">
                    {subiendo_record ? "Cargando Récord..." : "Subir Récord Académico (PDF/Imagen)"}
                  </span>
                  <span className="text-[10px] text-muted-foreground">Calificaciones selladas por rectorado o kárdex</span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    disabled={subiendo_record}
                    onChange={(e) => subirDocumentoSemestralDirecto(e, "record_academico")}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* 2. Botón / Tarjeta: Subir Historial Académico */}
            <div className="border border-[#035683]/30 rounded-2xl p-4 bg-slate-50/40 space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-[#035683] flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#FFB600]" />
                  2. Historial Académico Consolidado (PDF/Imagen) *
                </Label>
                {historial_academico_estado === "aprobado_administracion" ? (
                  <Badge className="bg-emerald-600 text-white font-bold text-[10px] gap-1">
                    <CheckCircle2 className="w-3 h-3 text-white" /> Aprobado por Administración
                  </Badge>
                ) : historial_academico_estado === "enviado_administracion" ? (
                  <Badge className="bg-[#00ABBD] text-[#035683] font-bold text-[10px] gap-1">
                    <Send className="w-3 h-3" /> Enviado a Administración
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-400 bg-amber-50 text-amber-800 text-[10px]">
                    Pendiente de Subida
                  </Badge>
                )}
              </div>

              {historial_academico_nombre ? (
                <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2.5 truncate">
                    <FileText className="w-5 h-5 text-indigo-600 shrink-0" />
                    <div className="truncate">
                      <p className="text-xs font-bold text-slate-800 truncate">{historial_academico_nombre}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {historial_academico_tamano} · Trayectoria histórica acumulada
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {alAbrirVisor && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          alAbrirVisor("Historial Académico Consolidado", historial_academico_nombre, historial_academico_url)
                        }
                        className="h-7 px-2 text-xs text-[#035683] hover:bg-[#035683]/10 rounded-lg gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Ver
                      </Button>
                    )}
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={(e) => subirDocumentoSemestralDirecto(e, "historial_academico")}
                        className="hidden"
                      />
                      <span className="inline-flex items-center justify-center h-7 px-2.5 text-xs text-slate-700 hover:bg-slate-100 rounded-lg border border-slate-200 font-medium">
                        {subiendo_historial ? "Subiendo..." : "Cambiar"}
                      </span>
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        set_doc_por_eliminar({
                          tipo: "historial_academico",
                          documento_id: historial_academico_id,
                          nombre: historial_academico_nombre,
                        })
                      }
                      className="h-7 px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                      title="Borrar Historial Académico subido"
                      aria-label="Borrar Historial Académico"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ) : (
                <label className="border-2 border-dashed border-[#035683]/40 hover:border-[#035683] rounded-xl p-4 flex flex-col items-center justify-center gap-2 bg-white cursor-pointer transition-colors shadow-2xs">
                  <Upload className="w-5 h-5 text-[#035683]" />
                  <span className="text-xs font-bold text-[#035683]">
                    {subiendo_historial ? "Cargando Historial..." : "Subir Historial Académico (PDF/Imagen)"}
                  </span>
                  <span className="text-[10px] text-muted-foreground">Kárdex global histórico de toda la carrera universitaria</span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    disabled={subiendo_historial}
                    onChange={(e) => subirDocumentoSemestralDirecto(e, "historial_academico")}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sección 1: Registro Detallado de Asignaturas */}
      <Card className="border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <CardHeader className="bg-slate-50/70 border-b border-slate-100 pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-sm font-bold text-[#035683] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#00ABBD]" />
              Desglose de Asignaturas Cursadas ({semestre_etiqueta})
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Transcriba cada materia y su calificación exacta según el Récord Académico adjunto.
            </CardDescription>
          </div>
          <Button
            type="button"
            onClick={agregarMateria}
            variant="outline"
            size="sm"
            className="h-8 rounded-xl border-[#035683] text-[#035683] hover:bg-[#035683]/10 font-bold text-xs gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#00ABBD]" />
            Agregar Asignatura
          </Button>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-slate-50/50">
              <TableRow>
                <TableHead className="w-12 text-center text-xs font-bold text-slate-600">#</TableHead>
                <TableHead className="text-xs font-bold text-slate-600">Nombre de la Asignatura</TableHead>
                <TableHead className="w-28 text-xs font-bold text-slate-600">Sigla / Código</TableHead>
                <TableHead className="w-24 text-center text-xs font-bold text-slate-600">Nota (0-100)</TableHead>
                <TableHead className="w-24 text-center text-xs font-bold text-slate-600">Estado</TableHead>
                <TableHead className="w-12 text-center text-xs font-bold text-slate-600"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {materias.map((m, idx) => {
                const nota_num = parseFloat(m.nota);
                const es_valida = !isNaN(nota_num);
                const aprobado = es_valida && nota_num >= 51;

                return (
                  <TableRow key={m.id} className="hover:bg-slate-50/50">
                    <TableCell className="text-center font-mono text-xs text-slate-500 font-semibold">
                      {idx + 1}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="text"
                        value={m.nombre}
                        onChange={(e) => actualizarMateria(m.id, "nombre", e.target.value)}
                        placeholder="Ej. Cálculo I, Bioquímica, etc."
                        className="h-9 text-xs rounded-lg border-slate-200 font-medium"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="text"
                        value={m.sigla}
                        onChange={(e) => actualizarMateria(m.id, "sigla", e.target.value.toUpperCase())}
                        placeholder="MAT-101"
                        className="h-9 text-xs rounded-lg border-slate-200 font-mono uppercase"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={m.nota}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "" || (Number(val) >= 0 && Number(val) <= 100)) {
                            actualizarMateria(m.id, "nota", val);
                          }
                        }}
                        placeholder="0 - 100"
                        className="h-9 text-xs rounded-lg border-slate-200 text-center font-bold font-mono"
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      {es_valida ? (
                        aprobado ? (
                          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-bold text-[10px]">
                            Aprobado
                          </Badge>
                        ) : (
                          <Badge className="bg-rose-100 text-rose-800 border-rose-300 font-bold text-[10px]">
                            Reprobado
                          </Badge>
                        )
                      ) : (
                        <span className="text-[11px] text-muted-foreground italic">Pendiente</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => eliminarMateria(m.id)}
                        className="h-8 w-8 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {/* Barra de Totales y Promedio */}
          <div className="bg-slate-50 border-t border-slate-200 p-3 px-6 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-4 text-slate-600">
              <span>
                Asignaturas declaradas: <strong className="text-[#035683]">{materias_validas.length}</strong>
              </span>
              <span>
                Aprobadas:{" "}
                <strong className="text-emerald-700">
                  {materias_validas.filter((m) => parseFloat(m.nota) >= 51).length}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700">Promedio Ponderado Semestral:</span>
              <span className="text-base font-black text-[#035683] font-mono bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                {promedio.toFixed(2)} pts
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sección 3: Documentación Complementaria (Programación y Cédula) */}
      <Card className="border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <CardHeader className="bg-white border-b border-slate-100 pb-3">
          <CardTitle className="text-sm font-bold text-[#035683] flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#00ABBD]" />
            Programación del Nuevo Ciclo y Documentos Adicionales
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Adjunte la Boleta de Inscripción / Programación de asignaturas para el semestre entrante y renueve su C.I. si corresponde.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Boleta de Programación */}
            <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-[#035683] flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#00ABBD]" />
                  Programación Nueva / Boleta Inscripción *
                </Label>
                {programacion_tamano && (
                  <Badge variant="outline" className="text-[10px] font-mono text-emerald-700 border-emerald-300">
                    {programacion_tamano}
                  </Badge>
                )}
              </div>

              {programacion_nombre ? (
                <div className="bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 truncate">
                    <FileText className="w-5 h-5 text-indigo-600 shrink-0" />
                    <div className="truncate">
                      <p className="text-xs font-bold text-slate-800 truncate">{programacion_nombre}</p>
                      <p className="text-[10px] text-muted-foreground">Documento cargado correctamente</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {alAbrirVisor && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          alAbrirVisor("Programación Nueva de Materias", programacion_nombre, programacion_url)
                        }
                        className="h-7 px-2 text-xs text-[#035683] hover:bg-[#035683]/10 rounded-lg gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Ver
                      </Button>
                    )}
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={(e) => manejarArchivo(e, "programacion")}
                        className="hidden"
                      />
                      <span className="inline-flex items-center justify-center h-7 px-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg border border-slate-200 font-medium">
                        Cambiar
                      </span>
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        set_programacion_nombre("");
                        set_programacion_url("");
                        set_programacion_tamano("");
                        toast.info("Archivo de Programación retirado.");
                      }}
                      className="h-7 px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                      title="Quitar archivo de Programación"
                      aria-label="Quitar archivo de Programación"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ) : (
                <label className="border-2 border-dashed border-slate-300 hover:border-[#00ABBD] rounded-xl p-4 flex flex-col items-center justify-center gap-2 bg-white cursor-pointer transition-colors">
                  <Upload className="w-5 h-5 text-[#00ABBD]" />
                  <span className="text-xs font-bold text-[#035683]">Seleccionar Programación (PDF o Imagen)</span>
                  <span className="text-[10px] text-muted-foreground">Boleta de materias inscritas para el nuevo semestre</span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={(e) => manejarArchivo(e, "programacion")}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Renovación Opcional de Carnet */}
            <div className="border border-slate-200 rounded-2xl p-4 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <IdCard className="w-4 h-4 text-[#FFB600]" />
                  <div>
                    <span className="text-xs font-bold text-[#035683]">
                      Renovación de Cédula de Identidad (Opcional)
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                      Active esta opción si su cédula venció recientemente.
                    </p>
                  </div>
                </div>
                <Switch
                  checked={renovar_carnet}
                  onCheckedChange={set_renovar_carnet}
                />
              </div>

              {renovar_carnet && (
                <div className="pt-2 border-t border-slate-100">
                  {carnet_nombre ? (
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 truncate">
                        <FileText className="w-5 h-5 text-[#035683] shrink-0" />
                        <div className="truncate">
                          <p className="text-xs font-bold text-slate-800 truncate">{carnet_nombre}</p>
                          <p className="text-[10px] text-muted-foreground">Carnet renovado cargado · {carnet_tamano}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <label className="cursor-pointer">
                          <input
                            type="file"
                            accept=".pdf,image/*"
                            onChange={(e) => manejarArchivo(e, "carnet")}
                            className="hidden"
                          />
                          <span className="inline-flex items-center justify-center h-7 px-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg border border-slate-200 font-medium">
                            Cambiar
                          </span>
                        </label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            set_carnet_nombre("");
                            set_carnet_url("");
                            set_carnet_tamano("");
                            toast.info("Archivo de Cédula retirado.");
                          }}
                          className="h-7 px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title="Quitar Cédula adjunta"
                          aria-label="Quitar Cédula adjunta"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <label className="border-2 border-dashed border-amber-300 hover:border-[#FFB600] rounded-xl p-4 flex flex-col items-center justify-center gap-1.5 bg-amber-50/40 cursor-pointer transition-colors">
                      <Upload className="w-5 h-5 text-[#FFB600]" />
                      <span className="text-xs font-bold text-[#035683]">Subir Cédula Renovada (PDF o Imagen)</span>
                      <span className="text-[10px] text-muted-foreground">Anverso y reverso legibles</span>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={(e) => manejarArchivo(e, "carnet")}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Observaciones Adicionales */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">
              Observaciones o Comentarios para Administración Central (Opcional)
            </Label>
            <Textarea
              value={observaciones}
              onChange={(e) => set_observaciones(e.target.value)}
              placeholder="Indique aclaraciones sobre convalidaciones de materias, mesa de examen o materias extracurriculares..."
              className="text-xs rounded-xl border-slate-200 min-h-[65px]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Botón Principal de Envío Directo a Administración */}
      <div className="flex flex-col sm:flex-row items-center justify-between p-4 bg-white border border-slate-200 rounded-2xl shadow-xs gap-3">
        <div>
          <p className="text-xs font-bold text-[#035683]">
            ¿Listo para formalizar la entrega académica ante Administración Central?
          </p>
          <p className="text-[11px] text-muted-foreground">
            Su Récord e Historial quedarán asentados para revisión directa e inmediata por el equipo administrativo nacional.
          </p>
        </div>
        <BotonesAccionEvaluacion
          tamano="md"
          estado={
            record_academico_estado === "aprobado_administracion" || expediente_enviado
              ? "completado"
              : "pendiente"
          }
          mostrar_revisar={Boolean(alAbrirVisor && (record_academico_nombre || kardex_nombre))}
          texto_revisar="Revisar Récord"
          titulo_revisar="Previsualizar el documento académico adjunto"
          alRevisar={() => {
            if (alAbrirVisor) {
              alAbrirVisor(
                `Récord Académico - ${becario_nombre}`,
                record_academico_nombre || kardex_nombre,
                record_academico_url || kardex_url
              );
            }
          }}
          texto_pendiente={enviando ? "Enviando..." : "Enviar a Administración"}
          titulo_pendiente="Enviar notas y documentación a revisión directa de Administración"
          icono_pendiente="enviar"
          alEjecutarPendiente={enviarAPreEvaluacion}
          texto_completado={
            record_academico_estado === "aprobado_administracion" ? "Aprobado" : "Enviado"
          }
          titulo_completado="Documentación enviada — clic para actualizar envío con nuevos cambios"
          alHacerClicCompletado={enviarAPreEvaluacion}
          cargando={enviando}
          deshabilitado={materias_validas.length === 0}
        />
      </div>

      <AlertDialog
        open={Boolean(doc_por_eliminar)}
        onOpenChange={(abierto) => {
          if (!abierto && !eliminando_doc) set_doc_por_eliminar(null);
        }}
      >
        <AlertDialogContent className="sm:max-w-[440px] p-6 bg-white rounded-2xl border-[#E5E7EB]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold text-rose-700 flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
              ¿Borrar {doc_por_eliminar?.tipo === "record_academico" ? "Récord Académico" : "Historial Académico"}?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-600">
              Se eliminará permanentemente{" "}
              <strong className="text-[#035683]">{doc_por_eliminar?.nombre}</strong> de{" "}
              <strong>{becario_nombre}</strong> en la base de datos y en Cloudflare R2 para poder volver a subirlo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="pt-2">
            <AlertDialogCancel disabled={eliminando_doc}>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              disabled={eliminando_doc}
              onClick={confirmarEliminarDocumentoAcademico}
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{eliminando_doc ? "Eliminando..." : "Sí, borrar PDF"}</span>
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
