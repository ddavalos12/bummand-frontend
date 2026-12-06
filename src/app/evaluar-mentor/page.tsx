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
  QrCode,
} from "lucide-react";

type DatosFormularioQr = EvaluacionInicialMentor & {
  mentor?: string;
  agencia?: string;
};

interface DatosQrValidado {
  becario_id: number;
  periodo_id?: number;
  periodo_nombre?: string;
  nombre: string;
  carrera: string;
  universidad: string;
  unidad: string;
  supervisor_id?: number | null;
  supervisor_nombre?: string;
  mentor_nombre?: string;
  evaluado: boolean;
  estado: string;
  evaluacion_id: number | null;
  acceso_publico_qr?: boolean;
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
  const token_qr = (search_params.get("token") || "").trim();
  const becario_id = Number(becario_id_str);
  const tiene_qr_params = Boolean(becario_id && !Number.isNaN(becario_id) && token_qr.length > 0);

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
    if (cargando_auth) {
      return;
    }

    // Sin token QR válido en URL y sin sesión autorizada de mentor/admin:
    // no consultar API; se mostrará la pantalla de acceso requerido.
    if (!tiene_qr_params && (!estaAutenticado || !es_mentor_o_admin)) {
      set_cargando_qr(false);
      set_datos_qr(null);
      set_error_qr(null);
      return;
    }

    let cancelado = false;

    async function cargarValidacionQr() {
      if (!becario_id || Number.isNaN(becario_id)) {
        set_error_qr("Código QR incompleto: falta el identificador del becario.");
        return;
      }

      if (!token_qr) {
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
          token: token_qr,
        });
        const res = await clienteApi.get<DatosQrValidado>(
          `/api/evaluaciones/modulo-3/validar-qr?${qs.toString()}`,
          {
            omitir_manejo_401: true,
          }
        );
        if (!cancelado) {
          set_datos_qr(res);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          set_error_qr(
            extraerMensajeError(
              err,
              "El código QR no es válido, ha expirado o no corresponde a una evaluación activa."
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
  }, [cargando_auth, tiene_qr_params, estaAutenticado, es_mentor_o_admin, becario_id, token_qr, intento_validacion]);

  const df = datos_qr?.datos_formulario;
  const nombre_mentor_resuelto =
    df?.nombre_mentor ||
    df?.mentor_nombre ||
    df?.mentor ||
    datos_qr?.supervisor_nombre ||
    datos_qr?.mentor_nombre ||
    usuario?.nombre ||
    "";

  const evaluacion_inicial: EvaluacionInicialMentor | undefined = useMemo(() => {
    if (!df) return undefined;
    return {
      nombre_mentor: nombre_mentor_resuelto,
      mentor_nombre: nombre_mentor_resuelto,
      unidad_agencia: df.unidad_agencia || df.agencia || datos_qr?.unidad,
      semestre_gestion: df.semestre_gestion || datos_qr?.periodo_nombre || "Semestre II · 2026",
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
      nota_final_20: df.nota_final_20,
      identidad_verificada: true,
    };
  }, [df, datos_qr?.unidad, datos_qr?.periodo_nombre, nombre_mentor_resuelto]);

  const validarAccesoQr = () => {
    set_intento_validacion((n) => n + 1);
  };

  const query_str = search_params.toString();
  const destino_actual = `/evaluar-mentor${query_str ? `?${query_str}` : ""}`;

  const irALoginConRetorno = () => {
    enrutador.push(`/inicio-sesion?redirect=${encodeURIComponent(destino_actual)}`);
  };

  // Estado 1: Cargando validación inicial del QR
  if (
    cargando_auth ||
    cargando_qr ||
    (tiene_qr_params && !datos_qr && !error_qr) ||
    (estaAutenticado && es_mentor_o_admin && !datos_qr && !error_qr)
  ) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-[#E5E7EB] shadow-xl rounded-2xl bg-white">
          <CardContent className="py-10 px-6 flex flex-col items-center gap-4 text-center">
            <img
              src="/logos/LOGO-BUMAND_2023.svg"
              alt="Logo BUMAND"
              className="h-11 w-auto object-contain"
            />
            <Loader2 className="w-8 h-8 animate-spin text-[#007BBE]" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#035683]">
                Validando código QR de evaluación...
              </p>
              <p className="text-xs text-[#808080]">
                Abriendo el formulario del Mentor (Módulo 03)
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Estado 2: Sin parámetros QR válidos y sin sesión autenticada de Mentor/Admin
  if (!tiene_qr_params && (!estaAutenticado || !usuario)) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-[#E5E7EB] shadow-xl rounded-2xl bg-white">
          <CardHeader className="text-center space-y-3 pb-4">
            <img
              src="/logos/LOGO-BUMAND_2023.svg"
              alt="Logo BUMAND"
              className="h-12 w-auto object-contain mx-auto"
            />
            <div className="w-12 h-12 rounded-2xl bg-[#007BBE]/10 text-[#007BBE] mx-auto flex items-center justify-center">
              <QrCode className="w-6 h-6" />
            </div>
            <CardTitle className="text-lg font-bold text-[#035683]">
              Evaluación del Mentor · Acceso Requerido
            </CardTitle>
            <CardDescription className="text-xs text-slate-600 leading-relaxed">
              Para abrir directamente el formulario sin iniciar sesión, escanee el código QR oficial generado por el becario. También puede iniciar sesión con su cuenta de Mentor o Administración.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            <Button
              onClick={irALoginConRetorno}
              className="w-full h-11 bg-[#007BBE] hover:bg-[#035683] text-white font-bold rounded-xl gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-[#FFB600]" />
              Iniciar sesión como Mentor
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Estado 3: Sin parámetros QR válidos y autenticado con rol distinto a mentor/admin
  if (!tiene_qr_params && estaAutenticado && usuario && !es_mentor_o_admin) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-rose-200 shadow-xl rounded-2xl bg-white">
          <CardHeader className="text-center space-y-3">
            <img
              src="/logos/LOGO-BUMAND_2023.svg"
              alt="Logo BUMAND"
              className="h-11 w-auto object-contain mx-auto"
            />
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <CardTitle className="text-lg font-bold text-rose-800">
              Acceso Restringido
            </CardTitle>
            <CardDescription className="text-xs text-slate-600">
              Has iniciado sesión como <strong>{usuario.nombre}</strong> ({usuario.rol}). Escanee un código QR válido de evaluación o cambie a una cuenta de Mentor/Administración.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button
              onClick={() => cerrarSesion(destino_actual)}
              className="w-full h-10 bg-[#007BBE] hover:bg-[#035683] text-white font-bold rounded-xl gap-2 cursor-pointer"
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

  // Estado 4: Error al validar el QR (expirado, alterado o becario inexistente)
  if (error_qr) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-[#FFB600]/60 shadow-xl rounded-2xl bg-white">
          <CardHeader className="text-center space-y-3">
            <img
              src="/logos/LOGO-BUMAND_2023.svg"
              alt="Logo BUMAND"
              className="h-11 w-auto object-contain mx-auto"
            />
            <div className="w-12 h-12 rounded-2xl bg-[#FFB600]/15 text-[#035683] mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6 text-[#035683]" />
            </div>
            <CardTitle className="text-lg font-bold text-[#035683]">
              No se pudo abrir la evaluación
            </CardTitle>
            <CardDescription className="text-xs text-slate-600 leading-relaxed">
              {error_qr}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row gap-2">
            <Button
              onClick={validarAccesoQr}
              className="flex-1 bg-[#007BBE] hover:bg-[#035683] text-white font-bold rounded-xl cursor-pointer"
            >
              Reintentar
            </Button>
            {estaAutenticado ? (
              <Button
                variant="outline"
                onClick={() => enrutador.push("/inicio")}
                className="flex-1 rounded-xl border-[#E5E7EB] text-[#035683] cursor-pointer"
              >
                Ir al Panel
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={irALoginConRetorno}
                className="flex-1 rounded-xl border-[#E5E7EB] text-[#035683] cursor-pointer gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                Iniciar sesión
              </Button>
            )}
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

  const nota_mostrar =
    nota_registrada !== null
      ? nota_registrada
      : df?.nota_final_20 !== undefined
      ? Number(df.nota_final_20)
      : null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-4 px-3 sm:py-6 sm:px-6">
      <div className="w-full max-w-4xl mx-auto space-y-4">
        {/* Cabecera Institucional BUMAND (Paleta Oficial Manual de Marca) */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-[#035683] to-[#007BBE] rounded-2xl shadow-md border border-[#00ABBD]/30 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <img
              src="/logos/LOGO-BUMAND-2_2023.svg"
              alt="Logo BUMAND"
              className="h-9 sm:h-11 w-auto object-contain shrink-0"
            />
            <div className="h-8 w-px bg-white/25 hidden sm:block" />
            <div>
              <p className="text-[11px] font-semibold text-[#FFB600] tracking-wide">
                Programa BUMAND · Módulo 03
              </p>
              <h1 className="text-base sm:text-lg font-bold text-white leading-tight">
                Evaluación del Desempeño por el Mentor
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Badge
              className={
                ya_evaluado
                  ? "bg-emerald-500 text-white border-none text-[11px] font-bold rounded-full px-3 py-1"
                  : "bg-[#FFB600] text-[#1A1A1A] border-none text-[11px] font-bold rounded-full px-3 py-1"
              }
            >
              {esta_aprobado ? "Aprobada" : ya_evaluado ? "Evaluación completada" : "Pendiente"}
            </Badge>
            {estaAutenticado && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => enrutador.push("/inicio")}
                className="h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white border-white/25 text-xs font-semibold cursor-pointer"
              >
                Ir al Panel
              </Button>
            )}
          </div>
        </div>

        {/* Confirmación clara cuando la evaluación ya fue completada */}
        {ya_evaluado && (
          <div className="p-4 sm:p-5 bg-emerald-50 border border-emerald-300 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <h2 className="text-sm sm:text-base font-bold text-emerald-900">
                  Evaluación completada
                </h2>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  {evaluacion_guardada
                    ? `Gracias por completar la evaluación de ${datos_qr?.nombre || "el becario"}. La calificación ha sido registrada oficialmente en BUMAND y ya puede cerrar esta ventana.`
                    : `La evaluación del mentor para ${datos_qr?.nombre || "este becario"} en el periodo vigente ya fue registrada. A continuación puede consultar el resumen en modo lectura.`}
                </p>
              </div>
            </div>
            {nota_mostrar !== null && !Number.isNaN(nota_mostrar) && (
              <Badge className="bg-[#035683] text-white font-mono text-xs font-bold px-3.5 py-1.5 rounded-full shrink-0 self-start sm:self-auto">
                Nota: {nota_mostrar} / 20 pts
              </Badge>
            )}
          </div>
        )}

        {/* Tarjeta con datos del becario evaluado */}
        <div className="p-4 sm:p-5 bg-white border border-[#E5E7EB] rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#007BBE]/10 text-[#007BBE] text-[11px] font-bold">
                <UserCheck className="w-3.5 h-3.5" />
                Becario a Evaluar
              </span>
              {datos_qr?.periodo_nombre && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#00ABBD]/10 text-[#00808E] text-[11px] font-semibold">
                  {datos_qr.periodo_nombre}
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#035683]">
              {datos_qr?.nombre || "Becario"}
            </h2>
            <p className="text-xs text-slate-600">
              {[datos_qr?.carrera, datos_qr?.universidad, datos_qr?.unidad]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {nombre_mentor_resuelto && (
              <p className="text-xs text-[#00808E] font-medium">
                Mentor asignado: <span className="font-bold text-[#035683]">{nombre_mentor_resuelto}</span>
              </p>
            )}
          </div>
        </div>

        {/* Formulario completo de preguntas y respuestas del Mentor */}
        {datos_qr && (
          <FormularioMentorContenido
            modo_pagina={true}
            abierto={true}
            becario_id={datos_qr.becario_id}
            periodo_id={datos_qr.periodo_id ?? 2}
            nombre_becario={datos_qr.nombre}
            nombre_mentor_inicial={nombre_mentor_resuelto}
            unidad_agencia_inicial={datos_qr.unidad}
            evaluacion_inicial={evaluacion_inicial}
            token_qr={token_qr}
            qr_validado={true}
            modalidad_llenado="perfil_supervisor"
            solo_lectura={ya_evaluado}
            estado_actual={estado_actual}
            alIrAlPanel={estaAutenticado ? () => enrutador.push("/inicio") : undefined}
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
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
          <Loader2 className="w-8 h-8 animate-spin text-[#007BBE]" />
        </div>
      }
    >
      <EvaluarMentorVista />
    </Suspense>
  );
}
