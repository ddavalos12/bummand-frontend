"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  FileText,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
  GraduationCap,
  Calendar,
  Plus,
  Trash2,
  Edit3,
  ShieldCheck,
  Search,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { clienteApi } from "@/lib/cliente-api";
import { extraerNombreArchivoDeUrl } from "@/lib/archivos";
import { usarBecariosDesignadosMentor } from "@/lib/filtro-mentor";
import { InsigniaBecariosDesignados } from "@/components/ui/insignia-becarios-designados";
import { BotonesAccionEvaluacion } from "./botones-accion-evaluacion";

export interface MateriaPreEvaluacion {
  id: string;
  nombre: string;
  sigla: string;
  nota: number;
  editado?: boolean;
  nota_original?: number;
}

export interface BecarioPendientePreEvaluacion {
  evaluacion_id: number;
  becario_id: number;
  nombre: string;
  ci: string;
  carrera: string;
  universidad: string;
  periodo: string;
  promedio_estudiante: number;
  materias: MateriaPreEvaluacion[];
  kardex_nombre: string;
  kardex_url: string;
  kardex_tamano?: string;
  historial_academico_nombre?: string;
  historial_academico_url?: string;
  programacion_nombre: string;
  programacion_url: string;
  programacion_tamano?: string;
  carnet_renovado_nombre?: string;
  carnet_renovado_url?: string;
  carnet_renovado_tamano?: string;
  estado: "en_revision_supervisor" | "pre_evaluado" | "observado" | "completado";
  fecha_envio: string;
  observaciones_estudiante?: string;
  supervisor_id?: number | null;
  supervisor_nombre?: string;
}

export interface BandejaPreEvaluacionSupervisorProps {
  alAbrirVisor: (titulo: string, nombre_archivo: string, url: string) => void;
  alAprobarPreEvaluacion?: (datos: {
    evaluacion_id: number;
    promedio: number;
    materias: MateriaPreEvaluacion[];
  }) => void;
}

export function BandejaPreEvaluacionSupervisor({
  alAbrirVisor,
  alAprobarPreEvaluacion,
}: BandejaPreEvaluacionSupervisorProps) {
  const { es_mentor, filtrarPorMentor } = usarBecariosDesignadosMentor();
  const [registros, set_registros] = useState<BecarioPendientePreEvaluacion[]>([]);
  const [registro_seleccionado_id, set_registro_seleccionado_id] = useState<number | null>(
    null
  );
  const [busqueda, set_busqueda] = useState<string>("");
  const [observaciones_supervisor, set_observaciones_supervisor] = useState<string>("");
  const [guardando, set_guardando] = useState<boolean>(false);

  useEffect(() => {
    let montado = true;
    clienteApi
      .get<any[]>("/evaluaciones/academica/pendientes-supervisor")
      .then((res) => {
        if (!montado) return;
        if (!Array.isArray(res)) {
          set_registros([]);
          return;
        }
        const mapeados: BecarioPendientePreEvaluacion[] = res.map((ev: any, idx: number) => {
          const datos_form = ev.datos_formulario || {};
          const docs_form = (datos_form.documentos || {}) as Record<string, any>;
          const kardex_url =
            ev.archivo_record_academico ||
            ev.record_academico ||
            ev.kardex_url ||
            datos_form.archivo_record_academico ||
            docs_form.kardex?.url ||
            "";
          const historial_url =
            ev.archivo_historial_academico ||
            ev.historial_academico ||
            ev.programacion_url ||
            datos_form.archivo_historial_academico ||
            docs_form.programacion_nueva?.url ||
            "";

          const boleta_url =
            datos_form.archivo_programacion || ev.archivo_programacion || "";
          const supervisor_real =
            ev.supervisor_nombre ||
            ev.becario?.supervisor?.nombre ||
            ev.becario?.supervisor?.usuario?.nombre ||
            datos_form.supervisor_nombre ||
            "Sin mentor asignado";

          return {
            evaluacion_id: Number(ev.id || ev.evaluacion_id || idx + 1),
            becario_id: Number(ev.becario_id || ev.becario?.id || 0),
            nombre:
              ev.becario?.nombre_completo ||
              ev.becario?.usuario?.nombre ||
              ev.becario?.nombre ||
              ev.nombre ||
              `Becario ${idx + 1}`,
            ci: String(ev.becario?.ci || ev.ci || ""),
            carrera: ev.becario?.carrera || ev.carrera || "",
            universidad: ev.becario?.universidad || ev.universidad || "",
            periodo: ev.periodo?.nombre || ev.periodo || "",
            promedio_estudiante: Number(ev.promedio_academico ?? ev.puntaje ?? ev.promedio_estudiante ?? 0),
            materias: Array.isArray(ev.materias) && ev.materias.length > 0 ? ev.materias : [],
            kardex_nombre:
              ev.kardex_nombre ||
              datos_form.record_academico_nombre ||
              docs_form.kardex?.nombre ||
              (kardex_url ? extraerNombreArchivoDeUrl(kardex_url, "Record_Academico.pdf") : ""),
            kardex_url,
            historial_academico_nombre:
              datos_form.historial_academico_nombre ||
              docs_form.programacion_nueva?.nombre ||
              (historial_url ? extraerNombreArchivoDeUrl(historial_url, "Historial_Academico.pdf") : ""),
            historial_academico_url: historial_url,
            programacion_nombre:
              ev.programacion_nombre ||
              datos_form.programacion_nombre ||
              (boleta_url ? extraerNombreArchivoDeUrl(boleta_url, "Boleta_Programacion.pdf") : ""),
            programacion_url: boleta_url,
            carnet_renovado_nombre: datos_form.carnet_renovado_nombre,
            carnet_renovado_url: datos_form.archivo_carnet_renovado,
            estado: (ev.estado || "en_revision_supervisor") as BecarioPendientePreEvaluacion["estado"],
            fecha_envio: ev.creado_en ? String(ev.creado_en).split("T")[0] : "",
            observaciones_estudiante: ev.observaciones || undefined,
            supervisor_id: ev.becario?.supervisor_id ?? ev.becario?.supervisor?.id ?? null,
            supervisor_nombre: supervisor_real,
          };
        });
        set_registros(mapeados);
      })
      .catch(() => {
        if (montado) set_registros([]);
      });
    return () => {
      montado = false;
    };
  }, []);

  const registros_para_rol = useMemo(
    () => filtrarPorMentor(registros),
    [registros, filtrarPorMentor]
  );

  useEffect(() => {
    if (
      registros_para_rol.length > 0 &&
      !registros_para_rol.some((r) => r.evaluacion_id === registro_seleccionado_id)
    ) {
      set_registro_seleccionado_id(registros_para_rol[0].evaluacion_id);
    }
  }, [registros_para_rol, registro_seleccionado_id]);

  const registro_activo = registros_para_rol.find(
    (r) => r.evaluacion_id === registro_seleccionado_id
  );

  // Manejo de edición de materias por el supervisor
  const actualizarNotaMateria = (materia_id: string, nuevo_valor: number) => {
    if (!registro_activo) return;
    const materias_actualizadas = registro_activo.materias.map((m) => {
      if (m.id === materia_id) {
        return {
          ...m,
          nota: nuevo_valor,
          editado: nuevo_valor !== m.nota_original,
        };
      }
      return m;
    });

    const suma = materias_actualizadas.reduce((acc, m) => acc + m.nota, 0);
    const nuevo_promedio =
      materias_actualizadas.length > 0
        ? Number((suma / materias_actualizadas.length).toFixed(2))
        : 0;

    set_registros(
      registros.map((r) =>
        r.evaluacion_id === registro_activo.evaluacion_id
          ? {
              ...r,
              materias: materias_actualizadas,
              promedio_estudiante: nuevo_promedio,
            }
          : r
      )
    );
  };

  const agregarMateriaOmitida = () => {
    if (!registro_activo) return;
    const nueva_materia: MateriaPreEvaluacion = {
      id: `om_${Date.now()}`,
      nombre: "Asignatura Omitida en Transcripción",
      sigla: "AD-001",
      nota: 75,
      editado: true,
      nota_original: 0,
    };
    const materias_nuevas = [...registro_activo.materias, nueva_materia];
    const suma = materias_nuevas.reduce((acc, m) => acc + m.nota, 0);
    const nuevo_promedio = Number((suma / materias_nuevas.length).toFixed(2));

    set_registros(
      registros.map((r) =>
        r.evaluacion_id === registro_activo.evaluacion_id
          ? { ...r, materias: materias_nuevas, promedio_estudiante: nuevo_promedio }
          : r
      )
    );
    toast.info("Asignatura añadida a la pre-evaluación.");
  };

  const eliminarMateria = (materia_id: string) => {
    if (!registro_activo) return;
    if (registro_activo.materias.length <= 1) {
      toast.warning("Debe haber al menos una materia.");
      return;
    }
    const materias_filtradas = registro_activo.materias.filter((m) => m.id !== materia_id);
    const suma = materias_filtradas.reduce((acc, m) => acc + m.nota, 0);
    const nuevo_promedio = Number((suma / materias_filtradas.length).toFixed(2));

    set_registros(
      registros.map((r) =>
        r.evaluacion_id === registro_activo.evaluacion_id
          ? { ...r, materias: materias_filtradas, promedio_estudiante: nuevo_promedio }
          : r
      )
    );
  };

  const aprobarPreEvaluacion = async () => {
    if (!registro_activo) return;

    set_guardando(true);
    try {
      const payload = {
        evaluacion_id: registro_activo.evaluacion_id,
        accion: "aprobar",
        materias: registro_activo.materias.map((m) => ({
          nombre: m.nombre,
          sigla: m.sigla,
          nota: m.nota,
          editado_por_supervisor: m.editado ?? false,
          nota_original_estudiante: m.nota_original,
        })),
        observaciones_supervisor: observaciones_supervisor.trim() || undefined,
      };

      await clienteApi.put(
        `/evaluaciones/academica/${registro_activo.evaluacion_id}/pre-evaluacion`,
        payload
      );

      set_registros(
        registros.map((r) =>
          r.evaluacion_id === registro_activo.evaluacion_id
            ? { ...r, estado: "pre_evaluado" }
            : r
        )
      );

      toast.success("¡Pre-evaluación aprobada con éxito!", {
        description: `Las calificaciones de ${registro_activo.nombre} fueron remitidas a Administración para su convalidación oficial.`,
      });

      if (alAprobarPreEvaluacion) {
        alAprobarPreEvaluacion({
          evaluacion_id: registro_activo.evaluacion_id,
          promedio: registro_activo.promedio_estudiante,
          materias: registro_activo.materias,
        });
      }
    } catch {
      toast.error("No se pudo registrar la pre-evaluación en el servidor.");
    } finally {
      set_guardando(false);
    }
  };

  const observarEvaluacion = async () => {
    if (!registro_activo) return;
    if (!observaciones_supervisor.trim()) {
      toast.error("Debe ingresar el motivo de observación para el estudiante.");
      return;
    }

    set_guardando(true);
    try {
      await clienteApi.put(
        `/evaluaciones/academica/${registro_activo.evaluacion_id}/pre-evaluacion`,
        {
          evaluacion_id: registro_activo.evaluacion_id,
          accion: "observar",
          materias: registro_activo.materias,
          observaciones_supervisor: observaciones_supervisor.trim(),
        }
      );

      set_registros(
        registros.map((r) =>
          r.evaluacion_id === registro_activo.evaluacion_id
            ? { ...r, estado: "observado" }
            : r
        )
      );

      toast.warning("Evaluación observada y devuelta", {
        description: `Se notificó al estudiante para que corrija sus notas o documentos.`,
      });
    } catch {
      toast.error("No se pudo registrar la observación en el servidor.");
    } finally {
      set_guardando(false);
    }
  };

  const registros_filtrados = registros_para_rol.filter((r) =>
    r.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    r.carrera.toLowerCase().includes(busqueda.toLowerCase()) ||
    r.ci.toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Selector de Becarios Asignados */}
      <Card className="border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <CardHeader className="bg-slate-50/70 border-b border-slate-100 pb-3 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-sm font-bold text-[#035683] flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#00ABBD]" />
                Bandeja de Pre-Evaluación Académica del Mentor
              </CardTitle>
              {es_mentor && (
                <InsigniaBecariosDesignados cantidad={registros_para_rol.length} />
              )}
            </div>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Coteje las notas ingresadas por sus becarios contra el Kárdex digital. Tiene permisos para editar cualquier calificación antes de remitir a Administración.
            </CardDescription>
          </div>
          <div className="w-full md:w-64 relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
            <Input
              type="text"
              value={busqueda}
              onChange={(e) => set_busqueda(e.target.value)}
              placeholder="Buscar por becario o CI..."
              className="h-9 pl-8 text-xs rounded-xl border-slate-200"
            />
          </div>
        </CardHeader>

        <CardContent className="p-3">
          {registros_filtrados.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground">
              No hay pre-evaluaciones pendientes para tus becarios designados.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {registros_filtrados.map((b) => {
              const seleccionado = b.evaluacion_id === registro_seleccionado_id;
              return (
                <button
                  key={b.evaluacion_id}
                  type="button"
                  onClick={() => set_registro_seleccionado_id(b.evaluacion_id)}
                  className={`text-left p-3 rounded-xl border transition-all ${
                    seleccionado
                      ? "border-[#00ABBD] bg-[#00ABBD]/10 shadow-2xs"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[#035683] truncate block">
                      {b.nombre}
                    </span>
                    {b.estado === "pre_evaluado" ? (
                      <Badge className="bg-blue-100 text-blue-800 border-blue-300 font-bold text-[9px] shrink-0">
                        Pre-evaluado
                      </Badge>
                    ) : b.estado === "observado" ? (
                      <Badge className="bg-rose-100 text-rose-800 border-rose-300 font-bold text-[9px] shrink-0">
                        Observado
                      </Badge>
                    ) : (
                      <Badge className="bg-amber-100 text-amber-800 border-amber-300 font-bold text-[9px] shrink-0">
                        Pendiente
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {b.carrera} · {b.universidad}
                  </p>
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-[10px]">
                    <span className="font-mono text-slate-500">CI: {b.ci}</span>
                    <span className="font-bold font-mono text-[#035683]">
                      Promedio: {b.promedio_estudiante.toFixed(1)} pts
                    </span>
                  </div>
                </button>
              );
            })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detalle y Cotejo del Becario Activo */}
      {registro_activo && (
        <div className="space-y-6">
          {/* Ficha del Becario y Acceso a Documentos Digitales */}
          <Card className="border-[#00ABBD]/30 rounded-2xl shadow-xs overflow-hidden">
            <CardContent className="p-5">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-[#035683]">
                      {registro_activo.nombre}
                    </span>
                    <Badge variant="outline" className="border-[#00ABBD] text-[#035683] font-semibold text-[11px]">
                      {registro_activo.periodo}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5 flex-wrap">
                    <GraduationCap className="w-3.5 h-3.5 text-[#00ABBD] shrink-0" />
                    <span>
                      {registro_activo.carrera} · {registro_activo.universidad} · CI: {registro_activo.ci}
                    </span>
                  </p>
                  {registro_activo.supervisor_nombre && (
                    <p className="text-[11px] text-slate-600 mt-1">
                      Mentor / Tutor:{" "}
                      <span className="font-semibold text-[#035683]">
                        {registro_activo.supervisor_nombre}
                      </span>
                    </p>
                  )}
                  {registro_activo.observaciones_estudiante && (
                    <p className="text-xs bg-slate-50 p-2 rounded-lg border border-slate-200 text-slate-600 mt-2 italic">
                      &quot;{registro_activo.observaciones_estudiante}&quot;
                    </p>
                  )}
                </div>

                {/* Acciones de Visualización de Documentos Digitales */}
                <div className="flex flex-wrap items-center gap-2">
                  {registro_activo.kardex_url ? (
                    <button
                      type="button"
                      onClick={() =>
                        alAbrirVisor(
                          `Récord Académico - ${registro_activo.nombre}`,
                          registro_activo.kardex_nombre || "Record_Academico.pdf",
                          registro_activo.kardex_url
                        )
                      }
                      className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>Récord Académico</span>
                    </button>
                  ) : (
                    <Badge variant="outline" className="text-[10px] text-slate-400 border-dashed rounded-full">
                      Récord pendiente
                    </Badge>
                  )}

                  {registro_activo.historial_academico_url ? (
                    <button
                      type="button"
                      onClick={() =>
                        alAbrirVisor(
                          `Historial Académico - ${registro_activo.nombre}`,
                          registro_activo.historial_academico_nombre || "Historial_Academico.pdf",
                          registro_activo.historial_academico_url!
                        )
                      }
                      className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Historial Académico</span>
                    </button>
                  ) : (
                    <Badge variant="outline" className="text-[10px] text-slate-400 border-dashed rounded-full">
                      Historial pendiente
                    </Badge>
                  )}

                  {(registro_activo.programacion_url || registro_activo.programacion_nombre) && (
                    <button
                      type="button"
                      onClick={() =>
                        alAbrirVisor(
                          `Boleta de Programación - ${registro_activo.nombre}`,
                          registro_activo.programacion_nombre || "Boleta_Programacion.pdf",
                          registro_activo.programacion_url
                        )
                      }
                      className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>Boleta</span>
                    </button>
                  )}

                  {(registro_activo.carnet_renovado_url || registro_activo.carnet_renovado_nombre) && (
                    <button
                      type="button"
                      onClick={() =>
                        alAbrirVisor(
                          `Carnet Renovado - ${registro_activo.nombre}`,
                          registro_activo.carnet_renovado_nombre || "Carnet_Identidad.pdf",
                          registro_activo.carnet_renovado_url || ""
                        )
                      }
                      className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>C.I.</span>
                    </button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Tabla de Calificaciones con Edición In-Situ */}
          <Card className="border-slate-200 rounded-2xl shadow-xs overflow-hidden">
            <CardHeader className="bg-white border-b border-slate-100 pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-[#035683] flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-[#00ABBD]" />
                  Cotejo y Edición de Calificaciones (Mentor)
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground mt-0.5">
                  Modifique la nota si detecta un error de transcripción respecto al Kárdex. El sistema registrará el cambio de auditoría.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={agregarMateriaOmitida}
                className="h-8 px-3 rounded-xl border-[#00ABBD] text-[#035683] font-bold text-xs hover:bg-[#00ABBD]/10 gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-[#00ABBD]" />
                Agregar Materia Omitida
              </Button>
            </CardHeader>

            <CardContent className="p-0">
              <div className="w-full overflow-x-auto">
              <Table className="min-w-[760px]">
                <TableHeader className="bg-slate-50/70">
                  <TableRow>
                    <TableHead className="w-12 text-center text-xs font-bold text-slate-600">#</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600">Asignatura</TableHead>
                    <TableHead className="w-32 text-xs font-bold text-slate-600">Sigla</TableHead>
                    <TableHead className="w-32 text-center text-xs font-bold text-slate-600">Nota Declarada</TableHead>
                    <TableHead className="w-36 text-center text-xs font-bold text-[#035683]">
                      Nota Validada (Editar)
                    </TableHead>
                    <TableHead className="w-32 text-center text-xs font-bold text-slate-600">Auditoría</TableHead>
                    <TableHead className="w-16 text-center text-xs font-bold text-slate-600">Acción</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registro_activo.materias.map((m, idx) => (
                    <TableRow key={m.id} className="hover:bg-slate-50/50">
                      <TableCell className="text-center font-mono text-xs text-slate-500 font-semibold">
                        {idx + 1}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-bold text-slate-800">{m.nombre}</span>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-xs text-slate-600 uppercase">{m.sigla}</span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="font-mono text-xs text-slate-600">
                          {m.nota_original !== undefined ? m.nota_original : m.nota} pts
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <Input
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          value={m.nota}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val) && val >= 0 && val <= 100) {
                              actualizarNotaMateria(m.id, val);
                            }
                          }}
                          className="h-8 w-24 mx-auto text-center font-bold font-mono text-xs border-[#00ABBD] bg-white rounded-lg focus:ring-1 focus:ring-[#00ABBD]"
                        />
                      </TableCell>
                      <TableCell className="text-center">
                        {m.editado ? (
                          <Badge className="bg-amber-100 text-amber-800 border-amber-300 font-bold text-[9px]">
                            Editado ({m.nota_original} → {m.nota})
                          </Badge>
                        ) : (
                          <span className="text-[10px] text-emerald-700 font-medium flex items-center justify-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Coincide
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => eliminarMateria(m.id)}
                          className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>

              {/* Barra de Promedio Validado */}
              <div className="bg-slate-50 border-t border-slate-200 p-3 px-6 flex items-center justify-between text-xs">
                <div className="text-slate-600">
                  <span>Total asignaturas evaluadas: </span>
                  <strong className="text-[#035683]">{registro_activo.materias.length}</strong>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-slate-700">Promedio Semestral Validado:</span>
                  <span className="text-base font-black text-[#035683] font-mono bg-white px-3 py-1 rounded-lg border border-slate-200">
                    {registro_activo.promedio_estudiante.toFixed(2)} pts
                  </span>
                  {registro_activo.promedio_estudiante >= 75 ? (
                    <Badge className="bg-emerald-600 text-white font-bold text-xs gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Meta Contractual OK
                    </Badge>
                  ) : (
                    <Badge className="bg-amber-500 text-white font-bold text-xs gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Alerta de Rendimiento
                    </Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Observaciones del Supervisor y Botones de Resolución */}
          <Card className="border-slate-200 rounded-2xl shadow-xs overflow-hidden">
            <CardContent className="p-5 space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#035683]">
                  Observaciones de Pre-evaluación del Mentor (Constancia Oficial)
                </Label>
                <Textarea
                  value={observaciones_supervisor}
                  onChange={(e) => set_observaciones_supervisor(e.target.value)}
                  placeholder="Ej. Se cotejó contra Kárdex oficial con sello rectorado #8921. Las calificaciones fueron verificadas y se remite a administración."
                  className="text-xs rounded-xl border-slate-200 min-h-[65px]"
                />
              </div>

              <div className="pt-3 border-t border-slate-100">
                <BotonesAccionEvaluacion
                  tamano="md"
                  alineacion="entre"
                  estado={
                    registro_activo.estado === "pre_evaluado"
                      ? "completado"
                      : registro_activo.estado === "observado"
                      ? "observado"
                      : "pendiente"
                  }
                  texto_revisar="Revisar Kárdex"
                  titulo_revisar="Abrir documento digital del Kárdex para verificación"
                  alRevisar={() =>
                    alAbrirVisor(
                      `Kárdex Oficial - ${registro_activo.nombre}`,
                      registro_activo.kardex_nombre,
                      registro_activo.kardex_url
                    )
                  }
                  mostrar_observar_secundario
                  texto_observar="Observar y Devolver"
                  alObservar={observarEvaluacion}
                  texto_pendiente={guardando ? "Procesando..." : "Aprobar Pre-evaluación"}
                  titulo_pendiente="Aprobar pre-evaluación y remitir a Administración"
                  alEjecutarPendiente={aprobarPreEvaluacion}
                  texto_completado="Pre-evaluado (Remitido)"
                  titulo_completado="Pre-evaluación aprobada — clic para re-validar y actualizar"
                  alHacerClicCompletado={aprobarPreEvaluacion}
                  texto_observado="Observado (Devuelto)"
                  titulo_observado="Devuelto al estudiante — clic para aprobar tras corrección"
                  alHacerClicObservado={aprobarPreEvaluacion}
                  cargando={guardando}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
