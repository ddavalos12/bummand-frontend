"use client";

import React, { Suspense, useEffect, useState, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { usarAutenticacion } from "@/contextos/autenticacion-contexto";
import { clienteApi } from "@/lib/cliente-api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FormularioMentorContenido,
  EvaluacionInicialMentor,
} from "@/components/evaluaciones/formulario-mentor-modal";
import {
  ShieldAlert,
  UserCheck,
  Loader2,
  LogIn,
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";

type DatosFormularioQr = EvaluacionInicialMentor & {
  mentor?: string;
  agencia?: string;
};

interface DatosQrValidado {
  becario_id: number;
  periodo_id?: number;
  nombre: string;
  carrera: string;
  universidad: string;
  unidad: string;
  supervisor_nombre: string;
  evaluado: boolean;
  estado: string;
  evaluacion_id: number | null;
  datos_formulario: DatosFormularioQr | null;
}

function extraerMensajeError(err: unknown, respaldo: string): string {
  if (err && typeof err === "object") {
    const obj = err as { mensaje?: unknown; message?: unknown };
    if (typeof obj.mensaje === "string" && obj.mensaje.trim()) return obj.mensaje;
    if (typeof obj.message === "string" && obj.message.trim()) return obj.message;
  }
  return respaldo;
}

function EvaluarMentorVista() {
  const search_params = useSearchParams();
  const enrutador = useRouter();
  const { usuario, estaAutenticado, cargando: cargando_auth, cerrarSesion } = usarAutenticacion();

  const becario_id_str = search_params.get("becario_id") || search_params.get("becario");
  const token_qr = search_params.get("token") || "";
  const becario_id = Number(becario_id_str);

  const [cargando_qr, set_cargando_qr] = useState(false);
  const [error_qr, set_error_qr] = useState<string | null>(null);
  const [datos_qr, set_datos_qr] = useState<DatosQrValidado | null>(null);
  const [evaluacion_guardada, set_evaluacion_guardada] = useState(false);
  const [nota_registrada, set_nota_registrada] = useState<number | null>(null);
  const [intento_validacion, set_intento_validacion] = useState(0);

  const rol_normalizado = (usuario?.rol || "").toLowerCase().trim();
  const es_mentor_o_admin =
    rol_normalizado === "supervisor" ||
    rol_normalizado === "mentor" ||
    rol_normalizado === "administrador";

  useEffect(() => {
    if (cargando_auth || !estaAutenticado || !es_mentor_o_admin) {
      return;
    }

    let cancelado = false;

    async function cargarValidacionQr() {
      if (!becario_id || isNaN(becario_id)) {
        set_error_qr("Código QR incompleto: falta el identificador del becario.");
        return;
      }

      const token_limpio = token_qr.trim();
      if (!token_limpio) {
        set_error_qr(
          "Código QR inválido o sin firma de seguridad: falta el token de verificación. Solicite un nuevo código QR al becario o a Administración."
        );
        return;
      }

      set_cargando_qr(true);
      set_error_qr(null);
      try {
        const qs = new URLSearchParams({
          becario_id: String(becario_id),
          token: token_limpio,
        });
        const res = await clienteApi.get<DatosQrValidado>(
          `/api/evaluaciones/modulo-3/validar-qr?${qs.toString()}`
        );
        if (!cancelado) {
          set_datos_qr(res);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          set_error_qr(
            extraerMensajeError(
              err,
              "No tienes autorización para evaluar a este becario o el código QR es inválido."
            )
          );
        }
      } finally {
        if (!cancelado) {
          set_cargando_qr(false);
        }
      }
    }

    void cargarValidacionQr();
    return () => {
      cancelado = true;
    };
  }, [cargando_auth, estaAutenticado, es_mentor_o_admin, becario_id, token_qr, intento_validacion]);

  const df = datos_qr?.datos_formulario;
  const evaluacion_inicial: EvaluacionInicialMentor | undefined = useMemo(() => {
    if (!df) return undefined;
    return {
      nombre_mentor: df.nombre_mentor || df.mentor_nombre || df.mentor || usuario?.nombre,
      mentor_nombre: df.nombre_mentor || df.mentor_nombre || df.mentor || usuario?.nombre,
      unidad_agencia: df.unidad_agencia || df.agencia || datos_qr?.unidad,
      semestre_gestion: df.semestre_gestion || "Semestre II · 2026",
      fecha: df.fecha,
      calificaciones_1_18: df.calificaciones_1_18,
      respuestas_abiertas: df.respuestas_abiertas,
      puntajes_abiertos: df.puntajes_abiertos,
      pregunta_19_apoyo: df.pregunta_19_apoyo,
      puntaje_19: df.puntaje_19,
      pregunta_20_destacado: df.pregunta_20_destacado,
      puntaje_20: df.puntaje_20,
      pregunta_21_sugerencias: df.pregunta_21_sugerencias,
      puntaje_21: df.puntaje_21,
      identidad_verificada: true,
    };
  }, [df, datos_qr?.unidad, usuario?.nombre]);

  const validarAccesoQr = () => {
    set_intento_validacion((n) => n + 1);
  };

  const query_str = search_params.toString();
  const destino_actual = `/evaluar-mentor${query_str ? `?${query_str}` : ""}`;

  const irALoginConRetorno = () => {
    enrutador.push(`/inicio-sesion?redirect=${encodeURIComponent(destino_actual)}`);
  };

  if (cargando_auth || cargando_qr || (estaAutenticado && es_mentor_o_admin && !datos_qr && !error_qr)) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-[#E5E7EB] shadow-lg rounded-2xl">
          <CardContent className="py-12 flex flex-col items-center gap-3 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#035683]" />
            <p className="text-sm font-semibold text-[#035683]">
              Cargando formulario de Evaluación del Mentor...
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!estaAutenticado || !usuario) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-[#E5E7EB] shadow-xl rounded-2xl">
          <CardHeader className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#035683]/10 text-[#035683] mx-auto flex items-center justify-center">
              <UserCheck className="w-6 h-6" />
            </div>
            <CardTitle className="text-lg font-bold text-[#035683]">
              Evaluación del Mentor · Acceso Exclusivo
            </CardTitle>
            <CardDescription className="text-xs">
              Para proteger la confidencialidad de las preguntas y calificaciones, inicie sesión con su cuenta de Mentor/Tutor para abrir directamente el formulario.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              onClick={irALoginConRetorno}
              className="w-full h-11 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Iniciar sesión como Mentor
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!es_mentor_o_admin) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-rose-200 shadow-xl rounded-2xl">
          <CardHeader className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <CardTitle className="text-lg font-bold text-rose-800">
              Acceso Restringido
            </CardTitle>
            <CardDescription className="text-xs text-slate-600">
              Has iniciado sesión como <strong>{usuario.nombre}</strong> ({usuario.rol}). Solo el Mentor/Tutor asignado o Administración puede abrir el formulario de preguntas del Mentor.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button
              onClick={() => cerrarSesion(destino_actual)}
              className="w-full h-10 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Cambiar a cuenta de Mentor
            </Button>
            <Button
              variant="outline"
              onClick={() => enrutador.push("/inicio")}
              className="w-full h-10 rounded-xl gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Volver al inicio
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error_qr) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-amber-200 shadow-xl rounded-2xl">
          <CardHeader className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <CardTitle className="text-lg font-bold text-[#035683]">
              No se pudo abrir la evaluación
            </CardTitle>
            <CardDescription className="text-xs text-slate-600">
              {error_qr}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => enrutador.push("/inicio")}
              className="flex-1 rounded-xl cursor-pointer"
            >
              Ir al Panel
            </Button>
            <Button
              onClick={validarAccesoQr}
              className="flex-1 bg-[#035683] text-white rounded-xl cursor-pointer"
            >
              Reintentar
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const estado_normalizado = (datos_qr?.estado || "pendiente").toLowerCase().trim();
  const esta_aprobado = estado_normalizado === "aprobado";
  const ya_evaluado = Boolean(evaluacion_guardada || datos_qr?.evaluado);
  const estado_actual: "pendiente" | "evaluado" | "aprobado" = esta_aprobado
    ? "aprobado"
    : ya_evaluado
    ? "evaluado"
    : "pendiente";

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-4 px-3 sm:py-6 sm:px-6">
      <div className="w-full max-w-4xl mx-auto space-y-4">
        <div className="p-4 sm:p-5 bg-white border border-[#E5E7EB] rounded-2xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge className="bg-[#035683] text-white text-[10px]">
                Módulo 03 · Evaluación del Mentor
              </Badge>
              <Badge
                variant="outline"
                className={
                  ya_evaluado
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 text-[10px]"
                    : "border-amber-300 bg-amber-50 text-amber-700 text-[10px]"
                }
              >
                {esta_aprobado ? "Aprobado" : ya_evaluado ? "Evaluado" : "Pendiente"}
              </Badge>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-[#035683]">
              {datos_qr?.nombre || "Becario"}
            </h1>
            <p className="text-xs text-slate-600">
              {datos_qr?.carrera} · {datos_qr?.universidad} · {datos_qr?.unidad}
            </p>
          </div>

          {evaluacion_guardada && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs text-emerald-800 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Evaluación registrada correctamente
                {nota_registrada !== null ? ` (${nota_registrada} / 20 pts)` : ""}.
              </span>
            </div>
          )}
        </div>

        {datos_qr && (
          <FormularioMentorContenido
            modo_pagina={true}
            abierto={true}
            becario_id={datos_qr.becario_id}
            periodo_id={datos_qr.periodo_id ?? 2}
            nombre_becario={datos_qr.nombre}
            unidad_agencia_inicial={datos_qr.unidad}
            evaluacion_inicial={evaluacion_inicial}
            token_qr={token_qr.trim()}
            modalidad_llenado="perfil_supervisor"
            solo_lectura={ya_evaluado}
            estado_actual={estado_actual}
            alIrAlPanel={() => enrutador.push("/inicio")}
            alGuardarExito={(nota) => {
              set_evaluacion_guardada(true);
              set_nota_registrada(nota);
              set_datos_qr((prev) =>
                prev
                  ? {
                      ...prev,
                      evaluado: true,
                      estado: "completado",
                    }
                  : prev
              );
            }}
          />
        )}
      </div>
    </div>
  );
}

export default function PaginaEvaluarMentor() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#035683]" />
        </div>
      }
    >
      <EvaluarMentorVista />
    </Suspense>
  );
}
