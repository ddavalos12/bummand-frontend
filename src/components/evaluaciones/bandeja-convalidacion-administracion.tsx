"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  FileText,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Building2,
  GraduationCap,
  Calendar,
  FileCheck,
  ShieldCheck,
  Search,
  Filter,
  Layers,
  Sparkles,
  Download,
  UserCheck,
  BookOpen,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { useTiempoReal } from "@/hooks/use-tiempo-real";
import { BotonesAccionEvaluacion } from "./botones-accion-evaluacion";

export interface ItemConvalidacionAdmin {
  evaluacion_id: number;
  becario_id: number;
  nombre: string;
  ci: string;
  carrera: string;
  universidad: string;
  supervisor_nombre: string;
  promedio_final: number;
  promedio_original: number;
  hubo_edicion_supervisor: boolean;
  periodo_nombre?: string;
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
}

export function BandejaConvalidacionAdministracion({
  alAbrirVisor,
  alConvalidarOficial,
  alCargarConteoDocumentos,
}: BandejaConvalidacionAdministracionProps) {
  const [registros, set_registros] = useState<ItemConvalidacionAdmin[]>([]);
  const [filtro_estado, set_filtro_estado] = useState<
    "todos" | "pendientes" | "pre_evaluado" | "en_revision" | "completado"
  >("pendientes");
  const [busqueda, set_busqueda] = useState<string>("");
  const [convalidando_id, set_convalidando_id] = useState<number | null>(null);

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

          const estado_mapeado: ItemConvalidacionAdmin["estado"] =
            ev.estado === "completado" || ev.estado === "aprobada"
              ? "completado"
              : ev.estado === "observada" || ev.estado === "observado"
              ? "observado"
              : ev.estado === "pre_evaluado"
              ? "pre_evaluado"
              : "en_revision_supervisor";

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

          return {
            evaluacion_id: Number(ev.id ?? idx + 1),
            becario_id: Number(ev.becario_id ?? bec.id ?? 0),
            nombre: bec.nombre_completo || datos_form.nombre_becario || `Becario #${ev.becario_id || idx + 1}`,
            ci: bec.ci || datos_form.ci || "",
            carrera: bec.carrera || datos_form.carrera || "",
            universidad: bec.universidad || datos_form.universidad || "",
            supervisor_nombre:
              datos_form.supervisor_nombre || "Envío directo",
            promedio_final: prom_final,
            promedio_original: prom_orig,
            hubo_edicion_supervisor: Boolean(datos_form.hubo_edicion_supervisor),
            periodo_nombre: per.nombre || "",
            record_academico_nombre: record_nombre,
            record_academico_url: record_url,
            historial_academico_nombre: historial_nombre,
            historial_academico_url: historial_url,
            kardex_nombre: record_nombre,
            kardex_url: record_url,
            programacion_nombre:
              datos_form.programacion_nombre || "",
            programacion_url: datos_form.archivo_programacion || "",
            carnet_renovado_nombre: datos_form.carnet_renovado_nombre,
            carnet_renovado_url: datos_form.archivo_carnet_renovado,
            estado: estado_mapeado,
            fecha_pre_evaluacion: ev.fecha_actualizacion
              ? String(ev.fecha_actualizacion).substring(0, 10)
              : "",
            observaciones_supervisor:
              ev.observaciones ||
              datos_form.observaciones_supervisor ||
              "",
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

  const convalidarOficialmente = async (item: ItemConvalidacionAdmin) => {
    set_convalidando_id(item.evaluacion_id);
    try {
      await clienteApi.put(`/evaluaciones/academica/${item.evaluacion_id}/convalidar`, {
        evaluacion_id: item.evaluacion_id,
        accion: "convalidar",
        observaciones_administracion: "Convalidación directa formalizada por Administración Central BUMAND.",
      });

      set_registros(
        registros.map((r) =>
          r.evaluacion_id === item.evaluacion_id ? { ...r, estado: "completado" } : r
        )
      );

      toast.success("¡Calificaciones convalidadas directamente por Administración!", {
        description: `El récord de ${item.nombre} con promedio de ${item.promedio_final} pts quedó formalizado sin requerir filtro intermedio del supervisor.`,
      });

      if (alConvalidarOficial) {
        alConvalidarOficial(item.evaluacion_id);
      }
    } catch {
      toast.error("No se pudo convalidar el expediente en el servidor.");
    } finally {
      set_convalidando_id(null);
    }
  };

  const registros_filtrados = registros.filter((r) => {
    if (filtro_estado === "pendientes" && r.estado !== "pre_evaluado" && r.estado !== "en_revision_supervisor") return false;
    if (filtro_estado === "pre_evaluado" && r.estado !== "pre_evaluado") return false;
    if (filtro_estado === "en_revision" && r.estado !== "en_revision_supervisor") return false;
    if (filtro_estado === "completado" && r.estado !== "completado") return false;
    if (busqueda.trim() === "") return true;

    const query = busqueda.toLowerCase();
    return (
      r.nombre.toLowerCase().includes(query) ||
      r.carrera.toLowerCase().includes(query) ||
      r.ci.toLowerCase().includes(query) ||
      r.supervisor_nombre.toLowerCase().includes(query)
    );
  });

  const conteo_pendientes = registros.filter(
    (r) => r.estado === "pre_evaluado" || r.estado === "en_revision_supervisor"
  ).length;
  const conteo_pre_evaluados = registros.filter((r) => r.estado === "pre_evaluado").length;
  const conteo_en_revision = registros.filter((r) => r.estado === "en_revision_supervisor").length;
  const conteo_completados = registros.filter((r) => r.estado === "completado").length;

  return (
    <Card className="border-slate-200 rounded-2xl shadow-xs overflow-hidden">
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
            className="h-9 pl-8 text-xs rounded-xl border-slate-200"
          />
        </div>
      </CardHeader>

      {/* Pestañas de Filtro Rápido */}
      <div className="bg-white border-b border-slate-100 px-4 py-2 flex flex-wrap items-center gap-2 text-xs">
        <Button
          type="button"
          variant={filtro_estado === "pendientes" ? "default" : "outline"}
          size="sm"
          onClick={() => set_filtro_estado("pendientes")}
          className={`h-8 rounded-xl font-bold text-xs gap-1.5 ${
            filtro_estado === "pendientes"
              ? "bg-[#035683] text-white"
              : "border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-[#FFB600]" />
          Pendientes Convalidación
          <Badge className="ml-1 bg-amber-500 text-white font-bold text-[10px] px-1.5 py-0 h-4">
            {conteo_pendientes}
          </Badge>
        </Button>

        <Button
          type="button"
          variant={filtro_estado === "en_revision" ? "default" : "outline"}
          size="sm"
          onClick={() => set_filtro_estado("en_revision")}
          className={`h-8 rounded-xl font-bold text-xs gap-1.5 ${
            filtro_estado === "en_revision"
              ? "bg-[#035683] text-white"
              : "border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Envíos Directos Estudiantes
          <Badge className="ml-1 bg-sky-100 text-sky-800 font-bold text-[10px] px-1.5 py-0 h-4">
            {conteo_en_revision}
          </Badge>
        </Button>

        <Button
          type="button"
          variant={filtro_estado === "pre_evaluado" ? "default" : "outline"}
          size="sm"
          onClick={() => set_filtro_estado("pre_evaluado")}
          className={`h-8 rounded-xl font-bold text-xs gap-1.5 ${
            filtro_estado === "pre_evaluado"
              ? "bg-[#035683] text-white"
              : "border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Pre-evaluadas por Tutor
          <Badge className="ml-1 bg-slate-200 text-slate-700 font-bold text-[10px] px-1.5 py-0 h-4">
            {conteo_pre_evaluados}
          </Badge>
        </Button>

        <Button
          type="button"
          variant={filtro_estado === "completado" ? "default" : "outline"}
          size="sm"
          onClick={() => set_filtro_estado("completado")}
          className={`h-8 rounded-xl font-bold text-xs gap-1.5 ${
            filtro_estado === "completado"
              ? "bg-[#035683] text-white"
              : "border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Convalidadas Oficialmente
          <Badge className="ml-1 bg-emerald-100 text-emerald-800 font-bold text-[10px] px-1.5 py-0 h-4">
            {conteo_completados}
          </Badge>
        </Button>

        <Button
          type="button"
          variant={filtro_estado === "todos" ? "default" : "outline"}
          size="sm"
          onClick={() => set_filtro_estado("todos")}
          className={`h-8 rounded-xl font-bold text-xs ${
            filtro_estado === "todos"
              ? "bg-[#035683] text-white"
              : "border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Todos ({registros.length})
        </Button>
      </div>

      <CardContent className="p-0">
        <Table>
          <TableHeader className="bg-slate-50/70">
            <TableRow>
              <TableHead className="w-12 text-center text-xs font-bold text-slate-600">#</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Becario y Universidad</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Mentor / Tutor</TableHead>
              <TableHead className="text-center text-xs font-bold text-slate-600">Promedio</TableHead>
              <TableHead className="text-center text-xs font-bold text-slate-600">Récord e Historial Semestral</TableHead>
              <TableHead className="text-center text-xs font-bold text-slate-600">Estado</TableHead>
              <TableHead className="text-right text-xs font-bold text-[#035683] pr-5">Acciones</TableHead>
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

                return (
                  <TableRow key={item.evaluacion_id} className="hover:bg-slate-50/60">
                    <TableCell className="text-center font-mono text-xs text-slate-500 font-semibold">
                      {idx + 1}
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-[#035683]">{item.nombre}</p>
                          {item.periodo_nombre && (
                            <Badge variant="outline" className="text-[9px] font-mono text-slate-500 py-0">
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
                      <span className="text-xs font-medium text-slate-700">{item.supervisor_nombre}</span>
                      {item.observaciones_supervisor && (
                        <p className="text-[10px] text-muted-foreground truncate max-w-[200px] italic">
                          &quot;{item.observaciones_supervisor}&quot;
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex flex-col items-center">
                        <span className="text-xs font-mono font-black text-[#035683]">
                          {item.promedio_final.toFixed(1)} pts
                        </span>
                        {item.hubo_edicion_supervisor ? (
                          <Badge className="bg-amber-100 text-amber-800 border-amber-300 font-bold text-[8px] mt-0.5">
                            Ajustado por supervisor (orig: {item.promedio_original})
                          </Badge>
                        ) : (
                          <span className="text-[9px] text-slate-400">Sin cambios</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                        {/* Botón 1: Récord Académico */}
                        {url_record ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              alAbrirVisor(
                                `Récord Académico - ${item.nombre}`,
                                nombre_record || "Record_Academico.pdf",
                                url_record
                              )
                            }
                            className="h-7 px-2.5 text-[10px] font-bold text-[#035683] bg-[#007BBE]/10 hover:bg-[#007BBE]/20 rounded-xl gap-1 border border-[#007BBE]/30 cursor-pointer"
                            title="Visualizar Récord Académico Semestral"
                          >
                            <FileCheck className="w-3 h-3 text-[#007BBE]" /> Ver Récord
                          </Button>
                        ) : (
                          <Badge variant="outline" className="text-[9px] text-slate-400 border-dashed rounded-full">
                            Récord pendiente
                          </Badge>
                        )}

                        {/* Botón 2: Historial Académico */}
                        {url_historial ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              alAbrirVisor(
                                `Historial Académico - ${item.nombre}`,
                                nombre_historial || "Historial_Academico.pdf",
                                url_historial
                              )
                            }
                            className="h-7 px-2.5 text-[10px] font-bold text-[#035683] bg-[#00ABBD]/10 hover:bg-[#00ABBD]/20 rounded-xl gap-1 border border-[#00ABBD]/40 cursor-pointer"
                            title="Visualizar Historial Académico Consolidado"
                          >
                            <BookOpen className="w-3 h-3 text-[#00ABBD]" /> Ver Historial
                          </Button>
                        ) : (
                          <Badge variant="outline" className="text-[9px] text-slate-400 border-dashed rounded-full">
                            Historial pendiente
                          </Badge>
                        )}

                        {/* Botón 3: Programación */}
                        {item.programacion_nombre && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              alAbrirVisor(`Programación - ${item.nombre}`, item.programacion_nombre, item.programacion_url)
                            }
                            className="h-7 px-2 text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg gap-1 border border-indigo-200"
                            title="Boleta de Programación"
                          >
                            <Calendar className="w-3 h-3 text-indigo-600" /> Boleta
                          </Button>
                        )}

                        {item.carnet_renovado_nombre && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              alAbrirVisor(`Carnet Renovado - ${item.nombre}`, item.carnet_renovado_nombre!, item.carnet_renovado_url!)
                            }
                            className="h-7 px-2 text-[10px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg gap-1 border border-amber-200"
                          >
                            <ShieldCheck className="w-3 h-3 text-[#FFB600]" /> C.I.
                          </Button>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      {item.estado === "completado" ? (
                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-bold text-[10px] gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Convalidado
                        </Badge>
                      ) : item.estado === "pre_evaluado" ? (
                        <Badge className="bg-blue-100 text-blue-800 border-blue-300 font-bold text-[10px] gap-1">
                          <UserCheck className="w-3 h-3 text-blue-600" /> Pre-evaluado
                        </Badge>
                      ) : (
                        <Badge className="bg-sky-50 text-sky-800 border-sky-300 font-bold text-[10px] gap-1">
                          <GraduationCap className="w-3 h-3 text-sky-600" /> Envío Estudiante
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right pr-5">
                      <BotonesAccionEvaluacion
                        estado={
                          item.estado === "completado"
                            ? "completado"
                            : item.estado === "observado"
                            ? "observado"
                            : "pendiente"
                        }
                        alRevisar={() =>
                          alAbrirVisor(
                            url_record
                              ? `Récord Académico - ${item.nombre}`
                              : `Historial Académico - ${item.nombre}`,
                            url_record
                              ? nombre_record || "Record_Academico.pdf"
                              : nombre_historial || "Historial_Academico.pdf",
                            url_record || url_historial || ""
                          )
                        }
                        titulo_revisar="Visualizar documento académico oficial del becario"
                        texto_pendiente="Aprobar"
                        titulo_pendiente="Convalidar directamente sin requerir filtro intermedio del supervisor"
                        alEjecutarPendiente={() => convalidarOficialmente(item)}
                        texto_completado="Aprobado"
                        titulo_completado="Evaluación convalidada oficialmente — clic para visualizar documento"
                        alHacerClicCompletado={() =>
                          alAbrirVisor(
                            url_record
                              ? `Récord Académico - ${item.nombre}`
                              : `Historial Académico - ${item.nombre}`,
                            url_record
                              ? nombre_record || "Record_Academico.pdf"
                              : nombre_historial || "Historial_Academico.pdf",
                            url_record || url_historial || ""
                          )
                        }
                        texto_observado="Observado"
                        alHacerClicObservado={() =>
                          alAbrirVisor(
                            `Documento Académico Observado - ${item.nombre}`,
                            nombre_record || nombre_historial || "Documento_Academico.pdf",
                            url_record || url_historial || ""
                          )
                        }
                        cargando={convalidando_id === item.evaluacion_id}
                      />
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
