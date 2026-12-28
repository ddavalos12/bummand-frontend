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
import { SeleccionadorFecha } from "@/components/ui/seleccionador-fecha";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  QrCode,
  CheckCircle,
  FileText,
  UserCheck,
  Award,
  ShieldCheck,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import { useConfirmacionDialogo } from "@/hooks/useConfirmacionDialogo";
import { clienteApi } from "@/lib/cliente-api";
import { usarAutenticacion } from "@/contextos/autenticacion-contexto";
import { BotonesAccionEvaluacion } from "./botones-accion-evaluacion";
import {
  PREGUNTAS_MENTOR_ESCALA,
  PREGUNTAS_ABIERTAS_MENTOR,
} from "./evaluaciones-datos-semestre";

export interface EvaluacionInicialMentor {
  mentor_nombre?: string;
  nombre_mentor?: string;
  unidad_agencia?: string;
  semestre_gestion?: string;
  fecha?: string;
  calificaciones_1_18?: Record<number, number> | number[];
  respuestas_abiertas?: Record<number, string>;
  puntajes_abiertos?: Record<number, number>;
  pregunta_19_apoyo?: string;
  puntaje_19?: number;
  pregunta_20_destacado?: string;
  puntaje_20?: number;
  pregunta_21_sugerencias?: string;
  puntaje_21?: number;
  nota_final_20?: number;
  codigo_verificacion?: string;
  identidad_verificada?: boolean;
}

interface FormularioMentorBaseProps {
  becario_id?: number;
  periodo_id?: number;
  nombre_becario?: string;
  nombre_mentor_inicial?: string;
  unidad_agencia_inicial?: string;
  evaluacion_inicial?: EvaluacionInicialMentor;
  token_qr?: string;
  qr_validado?: boolean;
  modalidad_llenado?: "perfil_supervisor" | "celular_estudiante";
  solo_lectura?: boolean;
  estado_actual?: "pendiente" | "evaluado" | "aprobado";
  alGuardarExito?: (puntaje_20: number) => void;
  alAprobar?: () => void;
  alCambiarAbierto?: (abierto: boolean) => void;
  abierto?: boolean;
  modo_pagina?: boolean;
  alIrAlPanel?: () => void;
}

interface FormularioMentorModalProps extends Omit<FormularioMentorBaseProps, "modo_pagina"> {
  abierto: boolean;
  alCambiarAbierto: (abierto: boolean) => void;
}

const RESPUESTAS_ABIERTAS_DEFAULT: Record<number, string> = {
  19: "",
  20: "",
  21: "",
};

function normalizarCalificaciones18(
  crudo?: Record<number | string, number> | number[]
): Record<number, number> {
  if (!crudo) return {};
  if (Array.isArray(crudo)) {
    const mapa: Record<number, number> = {};
    crudo.forEach((val, idx) => {
      const num = Number(val);
      if (!Number.isNaN(num) && num >= 1 && num <= 10 && idx < 18) {
        mapa[idx + 1] = num;
      }
    });
    return mapa;
  }
  const mapa: Record<number, number> = {};
  for (const [clave, valor] of Object.entries(crudo)) {
    const clave_limpia = String(clave).replace(/^pregunta_/, "");
    const idx = Number(clave_limpia);
    const num = Number(valor);
    if (!Number.isNaN(idx) && idx >= 1 && idx <= 18 && !Number.isNaN(num) && num >= 1 && num <= 10) {
      mapa[idx] = num;
    }
  }
  return mapa;
}

export function FormularioMentorContenido({
  becario_id = 1,
  periodo_id = 2,
  nombre_becario = "Becario",
  nombre_mentor_inicial,
  unidad_agencia_inicial = "Oficina Central Diaconía IFD - El Alto",
  evaluacion_inicial,
  token_qr,
  qr_validado = false,
  modalidad_llenado = "perfil_supervisor",
  solo_lectura = false,
  estado_actual = "pendiente",
  alGuardarExito,
  alAprobar,
  alCambiarAbierto,
  abierto = true,
  modo_pagina = false,
  alIrAlPanel,
}: FormularioMentorBaseProps) {
  const { usuario } = usarAutenticacion();
  const rol_normalizado = (usuario?.rol || "").toLowerCase().trim();
  const sesion_mentor_autorizada =
    rol_normalizado === "supervisor" ||
    rol_normalizado === "mentor" ||
    rol_normalizado === "administrador";
  const acceso_autorizado = sesion_mentor_autorizada || Boolean(qr_validado);

  const [mentor_nombre, set_mentor_nombre] = useState<string>(
    nombre_mentor_inicial || usuario?.nombre || ""
  );
  const [unidad_agencia, set_unidad_agencia] = useState<string>(unidad_agencia_inicial);
  const [semestre_gestion, set_semestre_gestion] = useState<string>("Semestre II · 2026");
  const [fecha_evaluacion, set_fecha_evaluacion] = useState<string>(
    new Date().toISOString().substring(0, 10)
  );

  // Bloque 1: Calificaciones de las 18 preguntas en escala 1-10 (sin selección predeterminada)
  const [calificaciones_18, set_calificaciones_18] = useState<Record<number, number>>({});

  // Bloque 2: Preguntas Abiertas 19 al 21 (solo retroalimentación cualitativa, sin puntaje manual)
  const [respuestas_abiertas, set_respuestas_abiertas] = useState<Record<number, string>>(
    RESPUESTAS_ABIERTAS_DEFAULT
  );

  const [mostrar_faltantes, set_mostrar_faltantes] = useState<boolean>(false);

  const [codigo_verificacion, set_codigo_verificacion] = useState<string>("");
  const [identidad_verificada, set_identidad_verificada] = useState<boolean>(false);

  const [guardando, set_guardando] = useState<boolean>(false);
  const [qr_visible, set_qr_visible] = useState<boolean>(false);
  const [hay_modificaciones, set_hay_modificaciones] = useState<boolean>(false);

  const {
    confirmarCierreSinCompletar,
    DialogoConfirmacionInstitucional,
  } = useConfirmacionDialogo();

  // Carga reactiva de datos si se abre para edición o en página directa
  useEffect(() => {
    if (abierto) {
      if (evaluacion_inicial) {
        set_mentor_nombre(
          evaluacion_inicial.nombre_mentor ||
            evaluacion_inicial.mentor_nombre ||
            nombre_mentor_inicial ||
            usuario?.nombre ||
            ""
        );
        if (evaluacion_inicial.unidad_agencia) set_unidad_agencia(evaluacion_inicial.unidad_agencia);
        if (evaluacion_inicial.semestre_gestion) set_semestre_gestion(evaluacion_inicial.semestre_gestion);
        if (evaluacion_inicial.fecha) set_fecha_evaluacion(evaluacion_inicial.fecha);
        if (evaluacion_inicial.calificaciones_1_18) {
          set_calificaciones_18(normalizarCalificaciones18(evaluacion_inicial.calificaciones_1_18));
        } else {
          set_calificaciones_18({});
        }
        set_respuestas_abiertas({
          19: evaluacion_inicial.respuestas_abiertas?.[19] ?? evaluacion_inicial.pregunta_19_apoyo ?? "",
          20: evaluacion_inicial.respuestas_abiertas?.[20] ?? evaluacion_inicial.pregunta_20_destacado ?? "",
          21: evaluacion_inicial.respuestas_abiertas?.[21] ?? evaluacion_inicial.pregunta_21_sugerencias ?? "",
        });
        if (evaluacion_inicial.codigo_verificacion) {
          set_codigo_verificacion(evaluacion_inicial.codigo_verificacion);
          set_identidad_verificada(true);
        } else {
          set_identidad_verificada(
            Boolean(evaluacion_inicial.identidad_verificada) || acceso_autorizado
          );
          set_codigo_verificacion("");
        }
      } else {
        set_mentor_nombre(nombre_mentor_inicial || usuario?.nombre || "");
        set_unidad_agencia(unidad_agencia_inicial);
        set_calificaciones_18({});
        set_respuestas_abiertas(RESPUESTAS_ABIERTAS_DEFAULT);
        set_identidad_verificada(acceso_autorizado);
        set_codigo_verificacion("");
      }
      set_mostrar_faltantes(false);
      set_hay_modificaciones(false);
    }
  }, [abierto, evaluacion_inicial, unidad_agencia_inicial, nombre_mentor_inicial, acceso_autorizado, usuario]);

  const asignarNotaPregunta = (numero: number, valor: number) => {
    set_hay_modificaciones(true);
    set_calificaciones_18((prev) => ({
      ...prev,
      [numero]: valor,
    }));
  };

  const preguntas_faltantes = PREGUNTAS_MENTOR_ESCALA.map((p) => p.numero).filter(
    (num) => calificaciones_18[num] === undefined || calificaciones_18[num] === null
  );
  const respondidas_18 = PREGUNTAS_MENTOR_ESCALA.length - preguntas_faltantes.length;
  const suma_18 = PREGUNTAS_MENTOR_ESCALA.reduce(
    (acc, p) => acc + (calificaciones_18[p.numero] ?? 0),
    0
  );
  const promedio_18_sobre_10 =
    respondidas_18 > 0 ? Number((suma_18 / respondidas_18).toFixed(2)) : 0;

  const nota_calculada_sobre_20 =
    respondidas_18 > 0 ? Number(Math.min(promedio_18_sobre_10 * 2, 20).toFixed(1)) : 0;
  const nota_final_sobre_20 =
    solo_lectura &&
    evaluacion_inicial?.nota_final_20 !== undefined &&
    evaluacion_inicial?.nota_final_20 !== null
      ? Number(evaluacion_inicial.nota_final_20)
      : nota_calculada_sobre_20;

  const intentarCerrarModal = () => {
    if (solo_lectura || !alCambiarAbierto) {
      alCambiarAbierto?.(false);
      return;
    }
    confirmarCierreSinCompletar(
      hay_modificaciones,
      () => {
        alCambiarAbierto(false);
      },
      "Evaluación del Mentor"
    );
  };

  const manejarGuardarEvaluacionMentor = async () => {
    if (!identidad_verificada && !qr_validado) {
      toast.error("Validación de Identidad Obligatoria", {
        description: "Debe acceder mediante un código QR válido o con su cuenta de Mentor/Supervisor antes de asentar la evaluación.",
      });
      return;
    }

    if (preguntas_faltantes.length > 0) {
      set_mostrar_faltantes(true);
      const primera = preguntas_faltantes[0];
      const resumen = preguntas_faltantes
        .slice(0, 5)
        .map((n) => `#${n}`)
        .join(", ");
      toast.error(
        `Faltan ${preguntas_faltantes.length} pregunta(s) por calificar`,
        {
          description: `Por favor seleccione una puntuación del 1 al 10 en todas las preguntas (${resumen}${preguntas_faltantes.length > 5 ? "..." : ""}).`,
        }
      );
      if (typeof document !== "undefined") {
        const el = document.getElementById(`pregunta-mentor-${primera}`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    set_guardando(true);
    try {
      await clienteApi.post(
        "/api/evaluaciones/receptor/mentor-qr",
        {
          becario_id,
          periodo_id,
          nombre_mentor:
            mentor_nombre.trim() || nombre_mentor_inicial || usuario?.nombre || "Mentor Diaconía",
          unidad_agencia,
          semestre_gestion,
          fecha: fecha_evaluacion,
          calificaciones_1_18: calificaciones_18,
          pregunta_19_apoyo: respuestas_abiertas[19] || "",
          pregunta_20_destacado: respuestas_abiertas[20] || "",
          pregunta_21_sugerencias: respuestas_abiertas[21] || "",
          modalidad_llenado:
            qr_validado && !sesion_mentor_autorizada ? "qr_publico" : "perfil_supervisor",
          ...(codigo_verificacion.trim() ? { codigo_verificacion: codigo_verificacion.trim() } : {}),
          ...(token_qr ? { token: token_qr } : {}),
        },
        {
          omitir_manejo_401: Boolean(qr_validado || token_qr),
        }
      );

      toast.success("Evaluación de Mentor asentada exitosamente", {
        description: `Nota Oficial: ${nota_final_sobre_20} / 20 Puntos asignada a ${nombre_becario}.`,
      });

      set_hay_modificaciones(false);
      if (alGuardarExito) {
        alGuardarExito(nota_final_sobre_20);
      }
      if (!modo_pagina && alCambiarAbierto) {
        alCambiarAbierto(false);
      }
    } catch (error: unknown) {
      const err_obj =
        error && typeof error === "object"
          ? (error as { mensaje?: string; message?: string })
          : null;
      toast.error(err_obj?.mensaje || err_obj?.message || "Error al asentar la evaluación del mentor.");
    } finally {
      set_guardando(false);
    }
  };

  const titulo_cabecera = solo_lectura
    ? estado_actual === "aprobado"
      ? "Evaluación de Mentor Aprobada (Módulo 3)"
      : modo_pagina
      ? "Evaluación de Mentor Registrada (Módulo 3)"
      : "Revisar y Convalidar Evaluación de Mentor (Módulo 3)"
    : evaluacion_inicial
    ? "Editar Evaluación de Desempeño Diaconal (Módulo 3)"
    : "Evaluación de Desempeño Diaconal (Módulo 3)";

  const descripcion_cabecera = solo_lectura
    ? modo_pagina
      ? "La evaluación del becario ya fue registrada en el periodo vigente."
      : "Solo el supervisor edita la rúbrica diaconal y solo el administrador aprueba la calificación institucional definitiva."
    : "Programa BUMAND · 18 Preguntas Escala 1-10 + 3 Preguntas Abiertas · Calificación Definitiva /20 Pts";

  const contenido_cabecera = (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#035683]/10 text-[#035683] flex items-center justify-center shrink-0">
          <UserCheck className="w-5 h-5 text-[#00ABBD]" />
        </div>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#00ABBD] font-bold block">
              Módulo 03 · Evaluación del Becario por el Mentor
            </span>
            <Badge
              variant="outline"
              className="border-[#035683]/30 text-[#035683] text-[9px] font-semibold"
            >
              {solo_lectura
                ? estado_actual === "aprobado"
                  ? "Aprobado por Administración"
                  : modo_pagina
                  ? "Evaluación Registrada"
                  : "Revisión de Administración"
                : modalidad_llenado === "perfil_supervisor"
                ? "Perfil Web Mentor"
                : "Móvil Estudiante"}
            </Badge>
          </div>
          {modo_pagina ? (
            <>
              <h2 className="font-display text-lg font-bold text-[#035683]">
                {titulo_cabecera}
              </h2>
              <p className="text-xs text-muted-foreground">{descripcion_cabecera}</p>
            </>
          ) : (
            <>
              <DialogTitle className="font-display text-lg font-bold text-[#035683]">
                {titulo_cabecera}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {descripcion_cabecera}
              </DialogDescription>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {!solo_lectura && !modo_pagina && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => set_qr_visible(!qr_visible)}
            className="h-8 px-2.5 border-[#00ABBD] text-[#035683] rounded-lg text-xs font-bold flex items-center gap-1.5"
          >
            <QrCode className="w-3.5 h-3.5" />
            {qr_visible ? "Ocultar QR" : "Ver Código QR"}
          </Button>
        )}
        <Badge className="bg-[#035683] text-white font-mono text-xs font-bold px-3 py-1">
          {respondidas_18 === 18 || solo_lectura
            ? `NOTA FINAL: ${nota_final_sobre_20} / 20 PUNTOS`
            : `AVANCE: ${respondidas_18} / 18 PREGUNTAS`}
        </Badge>
      </div>
    </div>
  );

  const contenido_cuerpo = (
    <>
          {/* Banner de Auditoría y Aprobación Institucional */}
          {solo_lectura && (
            estado_actual === "aprobado" ? (
              <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-emerald-900">Evaluación Aprobada por Administración</p>
                    <p className="text-[11px] text-emerald-700">Esta evaluación fue revisada y convalidada oficialmente. Se encuentra bloqueada para salvaguardar la integridad de las notas.</p>
                  </div>
                </div>
                <Badge className="bg-emerald-600 text-white font-mono text-[10px] font-bold shrink-0">
                  CERRADA
                </Badge>
              </div>
            ) : modo_pagina && !alAprobar ? (
              <div className="p-3.5 bg-sky-50 border border-[#00ABBD]/40 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle className="w-5 h-5 text-[#035683] shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-[#035683]">Evaluación del Mentor Registrada</p>
                    <p className="text-[11px] text-slate-600">
                      Esta evaluación ya fue enviada en el periodo vigente. Puedes revisar las respuestas y la calificación otorgada.
                    </p>
                  </div>
                </div>
                <Badge className="bg-[#035683] text-white font-mono text-[10px] font-bold shrink-0">
                  ENVIADA
                </Badge>
              </div>
            ) : (
              <div className="p-3.5 bg-sky-50 border border-[#00ABBD]/40 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-[#035683] shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-[#035683]">Bandeja de Aprobación de Administración</p>
                    <p className="text-[11px] text-slate-600">
                      Solo el supervisor edita las notas y apreciaciones; el administrador valida y aprueba. Verifique la rúbrica antes de convalidar.
                    </p>
                  </div>
                </div>
                {alAprobar && (
                  <Button
                    type="button"
                    onClick={() => {
                      alAprobar();
                      alCambiarAbierto?.(false);
                    }}
                    className="h-8 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs shrink-0 flex items-center gap-1.5"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    Aprobar Evaluación Ahora
                  </Button>
                )}
              </div>
            )
          )}

          {/* Panel Desplegable de Código QR */}
          {qr_visible && (
            <div className="p-4 bg-slate-50 border border-dashed border-[#00ABBD] rounded-2xl flex flex-col sm:flex-row items-center gap-4 text-xs">
              <div className="w-24 h-24 bg-white border border-[#E5E7EB] rounded-xl flex items-center justify-center shadow-xs shrink-0 p-2">
                <svg viewBox="0 0 100 100" className="w-full h-full text-[#035683]" fill="currentColor">
                  <path d="M10 10h30v30h-30zM15 15v20h20v-20zM20 20h10v10h-10zM60 10h30v30h-30zM65 15v20h20v-20zM70 20h10v10h-10zM10 60h30v30h-30zM15 65v20h20v-20zM20 70h10v10h-10zM50 15h5v5h-5zM50 25h5v5h-5zM50 35h5v5h-5zM45 50h10v10h-10zM60 50h10v5h-10zM75 50h15v5h-15zM60 60h5v15h-5zM70 65h15v5h-15zM80 75h10v15h-10zM50 70h5v15h-5zM60 85h15v5h-15z" />
                </svg>
              </div>
              <div className="space-y-1 text-center sm:text-left flex-1">
                <Badge className="bg-[#00ABBD] text-[#035683] font-bold text-[10px]">
                  Enlace QR para Smartphone del Mentor
                </Badge>
                <p className="font-semibold text-slate-800">
                  Escanee este código QR para abrir el formulario directamente en el teléfono del supervisor diaconal.
                </p>
                <p className="font-mono text-[11px] text-muted-foreground break-all">
                  {typeof window !== "undefined"
                    ? `${window.location.origin}/evaluar-mentor?becario_id=${becario_id}${token_qr ? `&token=${encodeURIComponent(token_qr)}` : ""}`
                    : `https://bummand-frontend.vercel.app/evaluar-mentor?becario_id=${becario_id}${token_qr ? `&token=${encodeURIComponent(token_qr)}` : ""}`}
                </p>
              </div>
            </div>
          )}

          {/* 1. SECCIÓN DE VALIDACIÓN DE SESIÓN EXCLUSIVA PARA MENTOR */}
          {solo_lectura ? (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#035683] uppercase tracking-wider">
                    Autoría Verificada del Mentor
                  </h4>
                  <p className="text-[11px] text-slate-600">
                    Evaluación registrada exclusivamente desde la sesión autenticada del supervisor evaluador.
                  </p>
                </div>
              </div>
              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-bold text-[10px]">
                Firma Conforme
              </Badge>
            </div>
          ) : identidad_verificada ? (
            <div className="p-3.5 bg-emerald-50/70 border border-emerald-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#035683] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-[#FFB600]" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#035683] uppercase tracking-wider">
                    {qr_validado && !sesion_mentor_autorizada
                      ? "Acceso Verificado por Código QR Oficial"
                      : "Sesión Exclusiva de Mentor Autorizada"}
                  </h4>
                  <p className="text-[11px] text-emerald-800">
                    {qr_validado && !sesion_mentor_autorizada ? (
                      <>
                        Evaluación directa habilitada para{" "}
                        <strong>{mentor_nombre || nombre_mentor_inicial || "el Mentor asignado"}</strong>{" "}
                        sin requerir inicio de sesión.
                      </>
                    ) : (
                      <>
                        Autenticado como <strong>{usuario?.nombre || mentor_nombre || "Mentor"}</strong> (
                        {usuario?.rol || "supervisor"}). Los becarios no tienen acceso a este formulario.
                      </>
                    )}
                  </p>
                </div>
              </div>
              <Badge className="bg-emerald-600 text-white font-bold text-xs px-3 py-1 rounded-full gap-1.5 self-start sm:self-auto">
                <CheckCircle className="w-3.5 h-3.5 text-white" />
                {qr_validado && !sesion_mentor_autorizada ? "QR Verificado" : "Mentor Verificado"}
              </Badge>
            </div>
          ) : (
            <div className="p-4 bg-gradient-to-r from-[#035683]/5 via-[#00ABBD]/5 to-transparent border border-[#00ABBD]/30 rounded-2xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#035683] text-white flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4 text-[#FFB600]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#035683] uppercase tracking-wider flex items-center gap-1.5">
                      Validación Obligatoria de Identidad (Mentor)
                    </h4>
                    <p className="text-[11px] text-muted-foreground">
                      Inicie sesión con su cuenta de Mentor/Supervisor para autorizar esta evaluación.
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="border-amber-400 bg-amber-50 text-amber-800 text-xs px-2.5 py-0.5 gap-1.5 self-start sm:self-auto">
                  <Lock className="w-3 h-3 text-amber-600" />
                  Requiere Sesión Mentor
                </Badge>
              </div>
            </div>
          )}

          {/* 2. CABECERA INSTITUCIONAL */}
          <div className="p-4 bg-slate-50 border border-[#E5E7EB] rounded-xl space-y-3">
            <h4 className="text-xs font-bold text-[#035683] uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#00ABBD]" />
              Datos Generales de la Evaluación
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-muted-foreground">Nombre del Becario:</Label>
                <Input value={nombre_becario} disabled className="h-8 text-xs bg-white font-medium disabled:bg-slate-100 disabled:text-slate-700" />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-muted-foreground">Mentor Evaluador(a):</Label>
                <Input
                  value={mentor_nombre}
                  disabled={solo_lectura}
                  onChange={(e) => {
                    set_mentor_nombre(e.target.value);
                    set_hay_modificaciones(true);
                  }}
                  className="h-8 text-xs bg-white disabled:bg-slate-100 disabled:text-slate-700 font-medium"
                  placeholder="Nombre y apellido"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-muted-foreground">Unidad o Agencia:</Label>
                <Input
                  value={unidad_agencia}
                  disabled={solo_lectura}
                  onChange={(e) => {
                    set_unidad_agencia(e.target.value);
                    set_hay_modificaciones(true);
                  }}
                  className="h-8 text-xs bg-white disabled:bg-slate-100 disabled:text-slate-700 font-medium"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-muted-foreground">Semestre / Fecha:</Label>
                <div className="grid grid-cols-2 gap-1">
                  <Input
                    value={semestre_gestion}
                    disabled={solo_lectura}
                    onChange={(e) => {
                      set_semestre_gestion(e.target.value);
                      set_hay_modificaciones(true);
                    }}
                    className="h-8 text-[11px] bg-white font-mono disabled:bg-slate-100 disabled:text-slate-700"
                  />
                  <SeleccionadorFecha
                    valorString={fecha_evaluacion}
                    alCambiarString={(val) => {
                      if (!solo_lectura) {
                        set_fecha_evaluacion(val);
                        set_hay_modificaciones(true);
                      }
                    }}
                    className={`h-8 text-[11px] bg-white border-[#E5E7EB] ${solo_lectura ? "pointer-events-none opacity-80" : ""}`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 3. BLOQUE 1: PREGUNTAS 1 AL 18 (ESCALA 1 AL 10 SIN PRESELECCIÓN) */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-[#E5E7EB] gap-1">
              <div>
                <h4 className="text-sm font-bold text-[#035683] flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#00ABBD]" />
                  Bloque 1: Preguntas 1 al 18 (Escala del 1 al 10)
                </h4>
                <p className="text-xs text-muted-foreground">
                  Seleccione una puntuación del 1 al 10 en cada criterio (1 = valoración más baja, 10 = excelente). Todas las preguntas son obligatorias.
                </p>
              </div>
              <Badge variant="outline" className="font-mono text-xs font-bold text-[#035683] border-[#035683]/30 self-start sm:self-auto">
                {respondidas_18 === 0
                  ? "0 / 18 respondidas"
                  : `${respondidas_18} / 18 · Promedio: ${promedio_18_sobre_10} / 10`}
              </Badge>
            </div>

            <div className="space-y-3">
              {PREGUNTAS_MENTOR_ESCALA.map((pm) => {
                const calif = calificaciones_18[pm.numero];
                const sin_responder = calif === undefined || calif === null;
                const marcar_error = mostrar_faltantes && sin_responder && !solo_lectura;

                return (
                  <div
                    key={pm.numero}
                    id={`pregunta-mentor-${pm.numero}`}
                    className={`p-3.5 bg-white border rounded-xl space-y-2.5 transition-colors ${
                      marcar_error
                        ? "border-rose-400 bg-rose-50/30"
                        : "border-[#E5E7EB] hover:border-[#00ABBD]/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs sm:text-[13px] font-semibold text-slate-800 leading-snug">
                        <span className="font-mono font-bold text-[#035683] mr-1.5">
                          {pm.numero}.
                        </span>
                        {pm.enunciado}
                        {!solo_lectura && (
                          <span className="text-rose-600 ml-1" aria-hidden="true">
                            *
                          </span>
                        )}
                      </p>

                      {!sin_responder ? (
                        <Badge className="bg-[#035683]/10 text-[#035683] border border-[#035683]/25 font-mono text-[10px] font-bold shrink-0">
                          {calif} / 10
                        </Badge>
                      ) : marcar_error ? (
                        <Badge
                          variant="outline"
                          className="border-rose-300 bg-rose-50 text-rose-700 text-[10px] font-bold shrink-0"
                        >
                          Pendiente
                        </Badge>
                      ) : null}
                    </div>

                    {/* Escala horizontal contigua estilo encuesta (1 al 10, sin selección inicial) */}
                    <div className="space-y-1">
                      <div
                        role="radiogroup"
                        aria-label={`Pregunta ${pm.numero}: ${pm.enunciado}`}
                        className="grid grid-cols-10 border border-slate-400 rounded-md overflow-hidden divide-x divide-slate-400 bg-white"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                          const seleccionado = calif === num;
                          return (
                            <button
                              key={num}
                              type="button"
                              role="radio"
                              aria-checked={seleccionado}
                              disabled={solo_lectura}
                              onClick={() => !solo_lectura && asignarNotaPregunta(pm.numero, num)}
                              className={`h-9 sm:h-10 text-xs sm:text-sm font-medium transition-colors flex items-center justify-center ${
                                seleccionado
                                  ? "bg-[#035683] text-white font-bold"
                                  : solo_lectura
                                  ? "bg-white text-slate-300 cursor-not-allowed"
                                  : "bg-white text-slate-700 hover:bg-[#035683]/10 active:bg-[#035683]/20 cursor-pointer"
                              }`}
                            >
                              {num}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
                        <span>Más bajo</span>
                        <span>Excelente</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. BLOQUE 2: PREGUNTAS ABIERTAS 19 AL 21 (CUALITATIVAS, SIN PUNTAJE MANUAL) */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-[#E5E7EB] gap-1">
              <div>
                <h4 className="text-sm font-bold text-[#035683] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#00ABBD]" />
                  Bloque 2: Preguntas Abiertas 19 al 21
                </h4>
                <p className="text-xs text-muted-foreground">
                  Escriba su apreciación cualitativa y sugerencias sobre el desempeño del becario.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {PREGUNTAS_ABIERTAS_MENTOR.map((pa) => {
                const respuesta = respuestas_abiertas[pa.numero] || "";
                return (
                  <div
                    key={pa.numero}
                    className="p-4 bg-slate-50 border border-[#E5E7EB] rounded-xl space-y-2"
                  >
                    <div className="space-y-0.5">
                      <span className="font-mono text-[11px] font-bold text-[#00ABBD]">
                        Pregunta #{pa.numero}
                      </span>
                      <p className="text-xs font-semibold text-[#035683] leading-snug">
                        {pa.enunciado}
                      </p>
                    </div>

                    <Textarea
                      rows={2}
                      value={respuesta}
                      disabled={solo_lectura}
                      onChange={(e) => {
                        const val = e.target.value;
                        set_hay_modificaciones(true);
                        set_respuestas_abiertas((prev) => ({
                          ...prev,
                          [pa.numero]: val,
                        }));
                      }}
                      placeholder="Escriba aquí la apreciación del supervisor / mentor..."
                      className="text-xs bg-white border-[#E5E7EB] disabled:bg-slate-100 disabled:text-slate-800 disabled:opacity-90"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5. RESUMEN DE CÁLCULO DE LA NOTA FINAL */}
          <div className="p-4 bg-emerald-50/70 border border-emerald-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1 text-emerald-900">
              <span className="font-bold block">Desglose Oficial del Cálculo (Reglamento BUMAND):</span>
              {respondidas_18 > 0 ? (
                <p className="font-mono">
                  Preguntas 1 al 18 ({respondidas_18}/18): {suma_18} ÷ {respondidas_18} ={" "}
                  <strong>{promedio_18_sobre_10} / 10 pts</strong> (× 2 ={" "}
                  <strong>{nota_final_sobre_20} / 20 pts</strong>)
                </p>
              ) : (
                <p className="text-slate-600">
                  Seleccione una puntuación del 1 al 10 en las 18 preguntas para calcular la calificación.
                </p>
              )}
              <p className="text-[11px] text-emerald-800/90">
                Preguntas 19 al 21: retroalimentación cualitativa del mentor.
              </p>
            </div>

            <div className="text-right">
              <span className="text-[11px] text-emerald-800 uppercase tracking-wider block font-bold">
                Calificación Definitiva Mentor
              </span>
              <span className="font-mono text-2xl font-bold text-[#035683]">
                {respondidas_18 > 0 || solo_lectura ? nota_final_sobre_20 : "—"}{" "}
                <span className="text-xs font-normal text-slate-600">/ 20 Pts</span>
              </span>
            </div>
          </div>
    </>
  );

  const contenido_pie = solo_lectura ? (
    <>
      <span className="text-[11px] text-muted-foreground italic">
        {estado_actual === "aprobado"
          ? "Evaluación convalidada y consolidada en el kárdex institucional."
          : modo_pagina
          ? "Evaluación asentada en el periodo vigente."
          : "Solo el supervisor edita la rúbrica; como administrador valide y apruebe."}
      </span>
      <div className="flex items-center gap-2">
        {modo_pagina && alIrAlPanel ? (
          <Button
            type="button"
            variant="outline"
            onClick={alIrAlPanel}
            className="text-xs border-[#E5E7EB] rounded-xl cursor-pointer"
          >
            Ir al Panel
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={intentarCerrarModal}
            className="text-xs border-[#E5E7EB] rounded-xl cursor-pointer"
          >
            Cerrar
          </Button>
        )}
        {estado_actual === "aprobado" ? (
          <BotonesAccionEvaluacion
            tamano="md"
            mostrar_revisar={false}
            estado="completado"
            texto_completado="Aprobado"
            titulo_completado="Evaluación aprobada y consolidada en el kárdex"
          />
        ) : (
          estado_actual === "evaluado" &&
          alAprobar && (
            <BotonesAccionEvaluacion
              tamano="md"
              mostrar_revisar={false}
              estado="pendiente"
              texto_pendiente="Aprobar Evaluación"
              titulo_pendiente="Aprobar y convalidar evaluación de mentoría (Módulo 3)"
              alEjecutarPendiente={() => {
                alAprobar();
                alCambiarAbierto?.(false);
              }}
            />
          )
        )}
      </div>
    </>
  ) : (
    <>
      {modo_pagina && alIrAlPanel ? (
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            confirmarCierreSinCompletar(
              hay_modificaciones,
              alIrAlPanel,
              "Evaluación del Mentor"
            )
          }
          className="text-xs border-[#E5E7EB] rounded-full cursor-pointer"
        >
          Ir al Panel
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          onClick={intentarCerrarModal}
          className="text-xs border-[#E5E7EB] rounded-full cursor-pointer"
        >
          Cancelar
        </Button>
      )}
      <BotonesAccionEvaluacion
        tamano="md"
        mostrar_revisar={false}
        estado={estado_actual === "evaluado" && !hay_modificaciones ? "completado" : "pendiente"}
        texto_pendiente={guardando ? "Guardando..." : "Asentar Calificación"}
        titulo_pendiente="Registrar calificación del mentor sobre 20 puntos"
        icono_pendiente="check"
        alEjecutarPendiente={manejarGuardarEvaluacionMentor}
        texto_completado={guardando ? "Actualizando..." : "Evaluado (Actualizar)"}
        titulo_completado="Evaluación asentada — clic para guardar modificaciones"
        alHacerClicCompletado={manejarGuardarEvaluacionMentor}
        cargando={guardando}
      />
    </>
  );

  if (modo_pagina) {
    return (
      <div className="w-full max-w-4xl mx-auto flex flex-col rounded-2xl bg-white border border-[#E5E7EB] shadow-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E5E7EB] bg-[#F8F9FA]">
          {contenido_cabecera}
        </div>
        <div className="p-4 sm:p-6 space-y-6">
          {contenido_cuerpo}
        </div>
        <div className="p-4 px-5 border-t border-[#E5E7EB] bg-[#F8F9FA] flex flex-col sm:flex-row items-center justify-between gap-2 sticky bottom-0 z-10">
          {contenido_pie}
        </div>
        {DialogoConfirmacionInstitucional}
      </div>
    );
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(ab) => {
        if (!ab) intentarCerrarModal();
        else alCambiarAbierto?.(true);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-4xl max-h-[92vh] flex flex-col p-0 overflow-hidden rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl"
      >
        <DialogHeader className="p-5 pb-3 border-b border-[#E5E7EB] bg-[#F8F9FA] shrink-0">
          {contenido_cabecera}
        </DialogHeader>

        <DialogBody className="p-6 space-y-6 flex-1 overflow-y-auto">
          {contenido_cuerpo}
        </DialogBody>

        <DialogFooter className="p-4 border-t border-[#E5E7EB] bg-[#F8F9FA] flex flex-col sm:flex-row items-center justify-between gap-2 shrink-0">
          {contenido_pie}
        </DialogFooter>

        {DialogoConfirmacionInstitucional}
      </DialogContent>
    </Dialog>
  );
}

export function FormularioMentorModal(props: FormularioMentorModalProps) {
  return <FormularioMentorContenido {...props} modo_pagina={false} />;
}
