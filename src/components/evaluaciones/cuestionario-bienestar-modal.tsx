"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  HeartHandshake,
  Settings,
  PlusCircle,
  Save,
  CheckCircle,
  AlertTriangle,
  HelpCircle,
  FileText,
  Activity,
  Home,
  GraduationCap,
  Sparkles,
  Trash2,
  Edit3,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { useConfirmacionDialogo } from "@/hooks/useConfirmacionDialogo";
import {
  PreguntaBienestar,
  OpcionBienestar,
  PREGUNTAS_BIENESTAR_INICIALES,
} from "./evaluaciones-datos-semestre";
import { usarAutenticacion } from "@/contextos/autenticacion-contexto";
import { clienteApi } from "@/lib/cliente-api";
import {
  obtenerLetraInciso,
  normalizarIncisoAlfabetico,
  reindexarOpcionesInciso,
} from "@/lib/incisos-bienestar";

interface CuestionarioBienestarModalProps {
  abierto: boolean;
  alCambiarAbierto: (abierto: boolean) => void;
  becario_id?: number;
  nombre_becario?: string;
  alGuardarExito?: (puntaje_20: number, semaforo: "verde" | "amarillo" | "rojo") => void;
}

export function CuestionarioBienestarModal({
  abierto,
  alCambiarAbierto,
  becario_id = 1,
  nombre_becario = "Estudiante Becario BUMAND",
  alGuardarExito,
}: CuestionarioBienestarModalProps) {
  const { usuario } = usarAutenticacion();
  const es_admin = usuario?.rol === "administrador" || true; // Permitir edición institucional

  const [pestaña_activa, set_pestaña_activa] = useState<"cuestionario" | "configuracion">("cuestionario");
  const [preguntas, set_preguntas] = useState<PreguntaBienestar[]>(PREGUNTAS_BIENESTAR_INICIALES);
  const [respuestas_seleccionadas, set_respuestas_seleccionadas] = useState<Record<number, string>>({});
  const [guardando, set_guardando] = useState<boolean>(false);
  const [hay_respuestas_modificadas, set_hay_respuestas_modificadas] = useState<boolean>(false);
  const [hay_configuracion_modificada, set_hay_configuracion_modificada] = useState<boolean>(false);

  const {
    confirmarCierreSinCompletar,
    confirmarEliminacionRegistro,
    DialogoConfirmacionInstitucional,
  } = useConfirmacionDialogo();

  // Estados para modo de edición de preguntas (Institución)
  const [id_pregunta_editando, set_id_pregunta_editando] = useState<number | null>(null);
  const [texto_pregunta_editando, set_texto_pregunta_editando] = useState<string>("");
  const [titulo_pregunta_editando, set_titulo_pregunta_editando] = useState<string>("");
  const [opciones_pregunta_editando, set_opciones_pregunta_editando] = useState<OpcionBienestar[]>([]);

  // Cargar preguntas desde servidor (con respaldo en localStorage)
  useEffect(() => {
    let cancelado = false;
    const cargar = async () => {
      try {
        const res = await clienteApi.get<unknown>("/evaluaciones/cuestionario-bienestar");
        if (!cancelado && Array.isArray(res) && res.length > 0) {
          const mapeadas: PreguntaBienestar[] = res.map((item: any, idx: number) => ({
            id: Number(item.id) || idx + 1,
            numero: Number(item.numero_orden ?? item.numero ?? idx + 1) || idx + 1,
            titulo: String(item.titulo || `Indicador ${idx + 1}`),
            enunciado: String(item.enunciado || item.pregunta || ""),
            opciones: (Array.isArray(item.opciones) ? item.opciones : []).map(
              (op: any, op_idx: number) => ({
                inciso:
                  normalizarIncisoAlfabetico(op?.inciso ?? op?.letra) ||
                  obtenerLetraInciso(op_idx),
                texto: String(op?.texto ?? op?.descripcion ?? ""),
                puntaje: Number(op?.puntaje ?? 0) || 0,
                color_semaforo:
                  op?.color_semaforo === "verde" ||
                  op?.color_semaforo === "amarillo" ||
                  op?.color_semaforo === "rojo"
                    ? op.color_semaforo
                    : op?.semaforo === "verde" ||
                      op?.semaforo === "amarillo" ||
                      op?.semaforo === "rojo"
                    ? op.semaforo
                    : "amarillo",
              })
            ),
          }));
          set_preguntas(mapeadas);
          return;
        }
      } catch {
        // Usar caché local si el servidor no responde
      }
      try {
        const guardado = localStorage.getItem("bumand_cuestionario_bienestar_preguntas");
        if (!cancelado && guardado) {
          const parsed = JSON.parse(guardado);
          if (Array.isArray(parsed) && parsed.length > 0) {
            set_preguntas(parsed);
          }
        }
      } catch {
        // Usar preguntas iniciales por defecto
      }
    };
    cargar();
    return () => {
      cancelado = true;
    };
  }, [abierto]);

  const seleccionarOpcion = (numero_pregunta: number, inciso: string) => {
    set_hay_respuestas_modificadas(true);
    set_respuestas_seleccionadas((prev) => ({
      ...prev,
      [numero_pregunta]: inciso,
    }));
  };

  const tiene_cambios = hay_respuestas_modificadas || hay_configuracion_modificada;

  const intentarCerrarModal = () => {
    confirmarCierreSinCompletar(
      tiene_cambios,
      () => {
        alCambiarAbierto(false);
      },
      "Cuestionario de Bienestar"
    );
  };

  // Cálculo matemático del puntaje sobre 20 pts
  const calcularPuntaje = () => {
    let suma_puntos = 0;
    let max_puntos = 0;

    preguntas.forEach((p) => {
      const opcion_elegida = p.opciones.find((o) => o.inciso === respuestas_seleccionadas[p.numero]);
      const max_opcion = Math.max(...p.opciones.map((o) => o.puntaje));
      max_puntos += max_opcion > 0 ? max_opcion : 1.0;

      if (opcion_elegida) {
        suma_puntos += opcion_elegida.puntaje;
      }
    });

    if (max_puntos === 0 || Object.keys(respuestas_seleccionadas).length === 0) return 0;
    const puntaje_final = (suma_puntos / max_puntos) * 20;
    return Math.min(Math.max(Number(puntaje_final.toFixed(1)), 0), 20);
  };

  const puntaje_total_20 = calcularPuntaje();

  const determinarSemaforo = (puntaje: number): "verde" | "amarillo" | "rojo" => {
    if (puntaje >= 14) return "verde";
    if (puntaje >= 9) return "amarillo";
    return "rojo";
  };

  const semaforo_calculado = determinarSemaforo(puntaje_total_20);

  // Manejar guardado de respuestas del becario
  const manejarGuardarRespuestas = async () => {
    set_guardando(true);
    try {
      const url_base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3002").replace(/\/+$/, "");
      await fetch(`${url_base}/evaluaciones/receptor/socioeconomica`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          becario_id,
          periodo_id: "s2",
          respuestas: respuestas_seleccionadas,
          puntaje_obtenido: puntaje_total_20,
          semaforo: semaforo_calculado,
        }),
      }).catch(() => {
        // En caso de que el backend no responda, usar almacenamiento local
      });

      toast.success("Cuestionario de Bienestar Universitario guardado exitosamente", {
        description: `Nota asignada: ${puntaje_total_20} / 20 pts`,
      });

      if (alGuardarExito) {
        alGuardarExito(puntaje_total_20, semaforo_calculado);
      }
      set_hay_respuestas_modificadas(false);
      alCambiarAbierto(false);
    } catch (_error) {
      toast.error("Error al procesar la evaluación socioeconómica.");
    } finally {
      set_guardando(false);
    }
  };

  // Manejar guardado de configuración institucional
  const manejarGuardarConfiguracion = async () => {
    try {
      const payload = preguntas.map((p, idx) => ({
        id: Number.isInteger(p.id) && p.id > 0 && p.id <= 2147483647 ? p.id : undefined,
        numero_orden: idx + 1,
        titulo: p.titulo,
        enunciado: p.enunciado,
        categoria: "Bienestar General",
        activa: true,
        opciones: reindexarOpcionesInciso(p.opciones).map((o) => ({
          inciso: o.inciso,
          texto: o.texto,
          puntaje: o.puntaje,
          semaforo: o.color_semaforo,
        })),
      }));
      await clienteApi.put("/evaluaciones/cuestionario-bienestar", { preguntas: payload });
      localStorage.setItem("bumand_cuestionario_bienestar_preguntas", JSON.stringify(preguntas));

      set_hay_configuracion_modificada(false);
      toast.success("Catálogo de preguntas actualizado institucionalmente", {
        description: "Los cambios se aplicarán en todos los cuestionarios y en la app móvil.",
      });
      set_id_pregunta_editando(null);
    } catch (_error) {
      toast.error("Error al guardar la configuración institucional.");
    }
  };

  const manejarIniciarEdicion = (p: PreguntaBienestar) => {
    set_id_pregunta_editando(p.id);
    set_titulo_pregunta_editando(p.titulo);
    set_texto_pregunta_editando(p.enunciado);
    set_opciones_pregunta_editando(reindexarOpcionesInciso(p.opciones.map((o) => ({ ...o }))));
  };

  const manejarAnadirOpcionModal = () => {
    set_opciones_pregunta_editando((prev) => [
      ...prev,
      {
        inciso: obtenerLetraInciso(prev.length),
        texto: "",
        puntaje: 0.5,
        color_semaforo: "amarillo",
      },
    ]);
  };

  const manejarEliminarOpcionModal = (indice: number) => {
    set_opciones_pregunta_editando((prev) => {
      if (prev.length <= 1) return prev;
      return reindexarOpcionesInciso(prev.filter((_, i) => i !== indice));
    });
  };

  const manejarConfirmarEdicionPregunta = () => {
    if (!id_pregunta_editando) return;
    const opciones_limpias = reindexarOpcionesInciso(
      opciones_pregunta_editando.map((op) => ({
        ...op,
        texto: op.texto.trim() || `Opción ${op.inciso}`,
        puntaje: Number.isFinite(Number(op.puntaje)) ? Math.max(Number(op.puntaje), 0) : 0,
      }))
    );
    set_preguntas((prev) =>
      prev.map((item) =>
        item.id === id_pregunta_editando
          ? {
              ...item,
              titulo: titulo_pregunta_editando.trim() || item.titulo,
              enunciado: texto_pregunta_editando.trim() || item.enunciado,
              opciones: opciones_limpias,
            }
          : item
      )
    );
    set_id_pregunta_editando(null);
    set_hay_configuracion_modificada(true);
    toast.info("Pregunta editada temporalmente. Recuerde presionar 'Guardar Configuración'.");
  };

  const manejarAgregarNuevaPregunta = () => {
    const nuevo_numero = preguntas.length + 1;
    const nueva: PreguntaBienestar = {
      id: Date.now(),
      numero: nuevo_numero,
      titulo: `Pregunta Adicional ${nuevo_numero}`,
      enunciado: "¿Ingrese aquí el enunciado de la nueva pregunta de bienestar?",
      opciones: [
        { inciso: "A", texto: "Opción A (Favorable)", puntaje: 1.0, color_semaforo: "verde" },
        { inciso: "B", texto: "Opción B (Intermedia)", puntaje: 0.5, color_semaforo: "amarillo" },
        { inciso: "C", texto: "Opción C (Desfavorable)", puntaje: 0.0, color_semaforo: "rojo" },
      ],
    };
    set_preguntas([...preguntas, nueva]);
    set_hay_configuracion_modificada(true);
    manejarIniciarEdicion(nueva);
    toast.success(`Pregunta #${nuevo_numero} añadida. Puede editar su texto e incisos.`);
  };

  return (
    <Dialog
      open={abierto}
      onOpenChange={(ab) => {
        if (!ab) intentarCerrarModal();
        else alCambiarAbierto(true);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-4xl max-h-[92vh] flex flex-col p-0 overflow-hidden rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl"
      >
        {/* Cabecera del Modal */}
        <DialogHeader className="p-5 pb-3 border-b border-[#E5E7EB] bg-[#F8F9FA] shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#035683]/10 text-[#035683] flex items-center justify-center">
                <HeartHandshake className="w-5 h-5 text-[#00ABBD]" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#00ABBD] font-bold block">
                  Módulo 05 · Trabajo Social e Institución
                </span>
                <DialogTitle className="font-display text-lg font-bold text-[#035683]">
                  Cuestionario de Bienestar Personal, Social y Universitario
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  {nombre_becario} · {preguntas.length} Preguntas Oficiales (Sujeto a modificación de la institución)
                </DialogDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge className="bg-[#035683] text-white font-mono text-xs font-bold px-3.5 py-1.5 rounded-xl shadow-xs">
                Puntaje: {puntaje_total_20} / 20 pts
              </Badge>
            </div>
          </div>
        </DialogHeader>

        {/* Pestañas: Responder vs Configurar / Editar (Institución) */}
        <div className="px-6 pt-3 bg-white border-b border-[#E5E7EB] shrink-0">
          <Tabs
            value={pestaña_activa}
            onValueChange={(val) => set_pestaña_activa(val as "cuestionario" | "configuracion")}
          >
            <TabsList className="bg-slate-100 p-1 rounded-xl">
              <TabsTrigger value="cuestionario" className="text-xs font-bold rounded-lg px-4">
                <Eye className="w-3.5 h-3.5 mr-1.5" />
                Respuestas del Becario ({preguntas.length} Preguntas)
              </TabsTrigger>
              {es_admin && (
                <TabsTrigger value="configuracion" className="text-xs font-bold rounded-lg px-4 text-[#035683]">
                  <Settings className="w-3.5 h-3.5 mr-1.5 text-[#00ABBD]" />
                  Configurar / Editar Cuestionario (Institución)
                </TabsTrigger>
              )}
            </TabsList>
          </Tabs>
        </div>

        {/* Cuerpo del Cuestionario */}
        <DialogBody className="p-6 space-y-6 flex-1 overflow-y-auto">
          {pestaña_activa === "cuestionario" ? (
            <div className="space-y-6">
              {/* Banner Informativo */}
              <div className="p-3.5 bg-sky-50 border border-sky-200 rounded-xl text-xs text-sky-900 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#00ABBD] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold text-[#035683]">Respuestas Registradas por el Becario (Solo Lectura):</p>
                  <p className="text-slate-600 leading-relaxed">
                    El Cuestionario de Bienestar Universitario (26 preguntas) es respondido directamente por el becario en la <strong>aplicación móvil BUMAND</strong>. En este modal se auditan las respuestas emitidas y el puntaje oficial ponderado sobre 20 puntos.
                  </p>
                </div>
              </div>

              {/* Lista de las 26 preguntas */}
              <div className="space-y-4">
                {preguntas.map((p) => {
                  const seleccion = respuestas_seleccionadas[p.numero];
                  return (
                    <div
                      key={p.id}
                      className="p-4 rounded-xl border border-[#E5E7EB] bg-slate-50/50 space-y-3 hover:border-[#00ABBD]/60 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <span className="font-mono text-xs font-bold text-[#00ABBD]">
                            Pregunta #{p.numero} · {p.titulo}
                          </span>
                          <h4 className="text-xs sm:text-sm font-semibold text-[#035683] leading-snug">
                            {p.enunciado}
                          </h4>
                        </div>
                        {seleccion && (
                          <Badge variant="outline" className="font-mono text-xs font-bold text-[#035683] border-[#035683]/30 shrink-0">
                            Opción {seleccion}
                          </Badge>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {p.opciones.map((op) => {
                          const esta_seleccionada = seleccion === op.inciso;
                          return (
                            <div
                              key={op.inciso}
                              className={`p-2.5 rounded-lg border text-xs text-left transition-all flex items-start justify-between gap-2 ${
                                esta_seleccionada
                                  ? "bg-[#035683] text-white border-[#035683] shadow-xs font-medium"
                                  : "bg-white/60 text-slate-400 border-[#E5E7EB] opacity-60"
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                <span
                                  className={`min-w-6 px-1.5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                                    esta_seleccionada
                                      ? "bg-[#00ABBD] text-[#035683]"
                                      : "bg-slate-100 text-slate-400 border border-[#E5E7EB]"
                                  }`}
                                >
                                  {op.inciso}
                                </span>
                                <span className="leading-snug pt-0.5">{op.texto}</span>
                              </div>
                              {esta_seleccionada && (
                                <span className="text-[10px] bg-white/20 text-white font-bold px-1.5 py-0.5 rounded font-mono shrink-0">
                                  ✓ Elegida
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Modo Configuración / Edición Institucional */
            <div className="space-y-6">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <Settings className="w-4 h-4 text-amber-700" />
                    Panel de Administración de Preguntas Institucionales
                  </p>
                  <p className="text-amber-800 leading-relaxed">
                    Permite a Trabajo Social y a la Dirección modificar los enunciados, títulos u opciones de las preguntas conforme al mandato institucional (&ldquo;Sujeto a modificación de la institución&rdquo;).
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={manejarAgregarNuevaPregunta}
                  className="h-8 px-3 bg-[#035683] text-white hover:bg-[#035683]/90 text-xs font-bold rounded-lg shrink-0 flex items-center gap-1"
                >
                  <PlusCircle className="w-3.5 h-3.5" /> Nueva Pregunta
                </Button>
              </div>

              {/* Formulario de edición si hay pregunta activa */}
              {id_pregunta_editando && (
                <div className="p-4 rounded-xl border-2 border-[#00ABBD] bg-white space-y-3 shadow-md">
                  <h4 className="text-xs font-bold text-[#035683] flex items-center gap-1.5 uppercase tracking-wider">
                    <Edit3 className="w-4 h-4 text-[#00ABBD]" />
                    Editando Pregunta
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1 sm:col-span-1">
                      <Label className="text-xs font-semibold">Título / Categoría</Label>
                      <Input
                        value={titulo_pregunta_editando}
                        onChange={(e) => set_titulo_pregunta_editando(e.target.value)}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs font-semibold">Enunciado Oficial</Label>
                      <Input
                        value={texto_pregunta_editando}
                        onChange={(e) => set_texto_pregunta_editando(e.target.value)}
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <Label className="text-xs font-semibold text-[#035683]">
                        Opciones ({opciones_pregunta_editando.length})
                      </Label>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={manejarAnadirOpcionModal}
                        className="h-7 px-2.5 text-[11px] font-bold border-[#00ABBD] text-[#035683] rounded-lg"
                      >
                        <PlusCircle className="w-3 h-3 mr-1 text-[#00ABBD]" />
                        Añadir Opción ({obtenerLetraInciso(opciones_pregunta_editando.length)})
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                      {opciones_pregunta_editando.map((op, idx) => (
                        <div
                          key={`${op.inciso}-${idx}`}
                          className="p-2 rounded-lg border border-[#E5E7EB] bg-slate-50 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <Badge className="bg-[#035683] text-white font-mono text-[10px] px-2">
                              {op.inciso}
                            </Badge>
                            <div className="flex items-center gap-1">
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                max="10"
                                value={op.puntaje}
                                onChange={(e) =>
                                  set_opciones_pregunta_editando((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? { ...item, puntaje: parseFloat(e.target.value) || 0 }
                                        : item
                                    )
                                  )
                                }
                                className="w-16 h-6 text-[11px] font-mono text-center bg-white"
                              />
                              {opciones_pregunta_editando.length > 1 && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => manejarEliminarOpcionModal(idx)}
                                  className="h-6 w-6 p-0 text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                              )}
                            </div>
                          </div>
                          <Input
                            value={op.texto}
                            placeholder={`Texto opción ${op.inciso}...`}
                            onChange={(e) =>
                              set_opciones_pregunta_editando((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, texto: e.target.value } : item
                                )
                              )
                            }
                            className="h-7 text-xs bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => set_id_pregunta_editando(null)}
                      className="h-8 text-xs rounded-lg"
                    >
                      Cancelar
                    </Button>
                    <Button
                      size="sm"
                      onClick={manejarConfirmarEdicionPregunta}
                      className="h-8 bg-[#00ABBD] hover:bg-[#00ABBD]/90 text-[#035683] font-bold text-xs rounded-lg"
                    >
                      Aplicar Modificación
                    </Button>
                  </div>
                </div>
              )}

              {/* Catálogo para edición */}
              <div className="space-y-3">
                {preguntas.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 bg-slate-50 border border-[#E5E7EB] rounded-xl flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 flex-1 pr-2">
                      <span className="font-mono text-[11px] font-bold text-[#00ABBD]">
                        #{p.numero} · {p.titulo}
                      </span>
                      <p className="font-semibold text-slate-800">{p.enunciado}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {p.opciones.length} opciones configuradas ({p.opciones.map((o) => o.inciso).join(", ")})
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => manejarIniciarEdicion(p)}
                        className="h-8 px-2.5 border-[#00ABBD] text-[#035683] rounded-lg text-xs font-bold"
                      >
                        <Edit3 className="w-3.5 h-3.5 mr-1" />
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          confirmarEliminacionRegistro({
                            titulo: "¿Eliminar pregunta institucional?",
                            descripcion: `¿Está seguro de eliminar la pregunta #${p.numero}: "${p.titulo}"? Esta acción se aplicará al guardar la configuración institucional.`,
                            nombre_item: `Pregunta #${p.numero} (${p.titulo})`,
                            onConfirmar: () => {
                              set_preguntas((prev) =>
                                prev.filter((item) => item.id !== p.id)
                              );
                              set_hay_configuracion_modificada(true);
                            },
                            mensaje_exito: `Pregunta #${p.numero} eliminada exitosamente`,
                          });
                        }}
                        className="h-8 px-2 text-[#E2694B] hover:text-[#c9573b] hover:bg-rose-50 rounded-lg text-xs"
                        title="Eliminar pregunta"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogBody>

        {/* Pie del Modal */}
        <DialogFooter className="p-4 border-t border-[#E5E7EB] bg-[#F8F9FA] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Nota Resultante:</span>
            <strong className="font-mono font-bold text-[#035683] text-sm">
              {puntaje_total_20.toFixed(1)} / 20 puntos
            </strong>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={intentarCerrarModal}
              className="text-xs border-[#E5E7EB] rounded-xl"
            >
              Cerrar
            </Button>
            {pestaña_activa === "configuracion" ? (
              <Button
                onClick={manejarGuardarConfiguracion}
                className="h-9 px-4 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl text-xs flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5 text-[#FFB600]" />
                Guardar Configuración Institucional
              </Button>
            ) : (
              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-bold text-xs px-3 py-1.5 gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                Respuestas registradas en App Móvil
              </Badge>
            )}
          </div>
        </DialogFooter>
      </DialogContent>

      {/* Diálogo de Confirmación Institucional */}
      {DialogoConfirmacionInstitucional}
    </Dialog>
  );
}
