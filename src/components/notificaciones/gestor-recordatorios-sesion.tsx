"use client";

import { useEffect, useRef, useCallback } from "react";
import { toast } from "sonner";
import {
  usarAutenticacion,
  type HorarioApoyoSesion,
  type Usuario,
} from "@/contextos/autenticacion-contexto";
import { clienteApi } from "@/lib/cliente-api";
import {
  calcularRecordatoriosSesionWeb,
  extraerEstadoRegistrosWeb,
  type EventoResumenRecordatorio,
  type RecordatorioSesionWeb,
} from "@/lib/recordatorios-sesion";

const INTERVALO_RESINCRONIZACION_MS = 15 * 60 * 1000;
const VENTANA_TEMPORIZADOR_MS = 24 * 60 * 60 * 1000;
const PREFIJO_CLAVE_ENTREGADOS = "bumand_recordatorios_entregados_";

export function GestorRecordatoriosSesion() {
  const { usuario, estaAutenticado, actualizarUsuarioSesion } = usarAutenticacion();
  const temporizadores_ref = useRef<number[]>([]);
  const secuencia_sincronizacion_ref = useRef<number>(0);

  const limpiarTemporizadores = useCallback(() => {
    for (const id_temporizador of temporizadores_ref.current) {
      window.clearTimeout(id_temporizador);
    }
    temporizadores_ref.current = [];
  }, []);

  const yaFueEntregado = useCallback((usuario_id: number, id_clave: string): boolean => {
    try {
      const crudo = sessionStorage.getItem(`${PREFIJO_CLAVE_ENTREGADOS}${usuario_id}`);
      if (!crudo) return false;
      const lista = JSON.parse(crudo);
      return Array.isArray(lista) && lista.includes(id_clave);
    } catch {
      return false;
    }
  }, []);

  const marcarEntregado = useCallback((usuario_id: number, id_clave: string) => {
    try {
      const clave = `${PREFIJO_CLAVE_ENTREGADOS}${usuario_id}`;
      const crudo = sessionStorage.getItem(clave);
      const actuales: string[] = crudo ? JSON.parse(crudo) : [];
      if (!actuales.includes(id_clave)) {
        const nuevos = [...actuales.slice(-120), id_clave];
        sessionStorage.setItem(clave, JSON.stringify(nuevos));
      }
    } catch {
      // Ignorar cuota de sessionStorage
    }
  }, []);

  const emitirAlerta = useCallback(
    (usuario_id: number, recordatorio: RecordatorioSesionWeb) => {
      if (yaFueEntregado(usuario_id, recordatorio.id_clave)) return;
      marcarEntregado(usuario_id, recordatorio.id_clave);

      if (recordatorio.tipo === "asistencia") {
        toast.info(recordatorio.titulo, {
          description: recordatorio.mensaje,
          duration: 12000,
        });
      } else {
        toast.warning(recordatorio.titulo, {
          description: recordatorio.mensaje,
          duration: 12000,
        });
      }

      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(recordatorio.titulo, {
            body: recordatorio.mensaje,
            tag: recordatorio.id_clave,
          });
        } catch {
          // Algunos navegadores bloquean el constructor directo en ciertos contextos
        }
      }
    },
    [marcarEntregado, yaFueEntregado]
  );

  const sincronizarRecordatorios = useCallback(async () => {
    const secuencia_actual = ++secuencia_sincronizacion_ref.current;
    limpiarTemporizadores();

    if (!estaAutenticado || !usuario || usuario.rol.toLowerCase().trim() !== "becario") {
      return;
    }

    let usuario_efectivo: Usuario = usuario;
    let historial_asistencias: Array<Record<string, unknown>> = [];
    let solicitudes_pasajes: Array<{ recorridos?: Array<{ fecha?: string }> }> = [];
    let eventos_proximos: EventoResumenRecordatorio[] = [];

    try {
      const [perfil_res, asist_res, pasajes_res, eventos_res] = await Promise.allSettled([
        clienteApi.get<Record<string, unknown>>("/perfil"),
        clienteApi.get<Array<Record<string, unknown>>>("/asistencia/mis-asistencias"),
        clienteApi.get<Array<{ recorridos?: Array<{ fecha?: string }> }>>(
          "/pasajes/mis-solicitudes"
        ),
        clienteApi.get<EventoResumenRecordatorio[]>("/eventos"),
      ]);

      if (secuencia_sincronizacion_ref.current !== secuencia_actual) {
        return;
      }

      if (perfil_res.status === "fulfilled" && perfil_res.value) {
        const perfil = perfil_res.value;
        const horario_semanal =
          perfil.horario_semanal && typeof perfil.horario_semanal === "object"
            ? (perfil.horario_semanal as Record<string, string>)
            : usuario.horario_semanal ?? null;
        const horarios_apoyo = Array.isArray(perfil.horarios_apoyo)
          ? (perfil.horarios_apoyo as HorarioApoyoSesion[])
          : usuario.horarios_apoyo ?? [];
        const modalidad_pasajes =
          typeof perfil.modalidad_pasajes === "string"
            ? perfil.modalidad_pasajes
            : usuario.modalidad_pasajes ?? "ida_y_vuelta";

        usuario_efectivo = {
          ...usuario,
          horario_semanal,
          horarios_apoyo,
          modalidad_pasajes,
        };

        const cambio_horario =
          JSON.stringify(horario_semanal) !== JSON.stringify(usuario.horario_semanal ?? null) ||
          JSON.stringify(horarios_apoyo) !== JSON.stringify(usuario.horarios_apoyo ?? []);
        if (cambio_horario) {
          actualizarUsuarioSesion({
            horario_semanal,
            horarios_apoyo,
            modalidad_pasajes,
          });
        }
      }

      if (asist_res.status === "fulfilled" && Array.isArray(asist_res.value)) {
        historial_asistencias = asist_res.value;
      }
      if (pasajes_res.status === "fulfilled" && Array.isArray(pasajes_res.value)) {
        solicitudes_pasajes = pasajes_res.value;
      }
      if (eventos_res.status === "fulfilled" && Array.isArray(eventos_res.value)) {
        eventos_proximos = eventos_res.value;
      }
    } catch {
      // Continuar con los datos persistidos en la sesión del becario
    }

    if (secuencia_sincronizacion_ref.current !== secuencia_actual) {
      return;
    }

    const estado_registros = extraerEstadoRegistrosWeb({
      historial_asistencias,
      solicitudes_pasajes,
      eventos: eventos_proximos,
    });

    const ahora = new Date();
    const recordatorios = calcularRecordatoriosSesionWeb({
      usuario: usuario_efectivo,
      ahora_referencia: ahora,
      eventos_proximos,
      estado_registros,
    });

    const ahora_ms = ahora.getTime();
    for (const recordatorio of recordatorios) {
      const espera_ms = recordatorio.momento_disparo_ms - ahora_ms;
      if (espera_ms <= 0 || espera_ms > VENTANA_TEMPORIZADOR_MS) continue;
      if (yaFueEntregado(usuario_efectivo.id, recordatorio.id_clave)) continue;

      const id_temporizador = window.setTimeout(() => {
        if (secuencia_sincronizacion_ref.current !== secuencia_actual) return;
        emitirAlerta(usuario_efectivo.id, recordatorio);
      }, espera_ms);
      temporizadores_ref.current.push(id_temporizador);
    }
  }, [
    actualizarUsuarioSesion,
    emitirAlerta,
    estaAutenticado,
    limpiarTemporizadores,
    usuario,
    yaFueEntregado,
  ]);

  useEffect(() => {
    if (!estaAutenticado || !usuario || usuario.rol.toLowerCase().trim() !== "becario") {
      secuencia_sincronizacion_ref.current += 1;
      limpiarTemporizadores();
      return;
    }

    void sincronizarRecordatorios();

    const intervalo = window.setInterval(() => {
      void sincronizarRecordatorios();
    }, INTERVALO_RESINCRONIZACION_MS);

    const alCambiarVisibilidad = () => {
      if (document.visibilityState === "visible") {
        void sincronizarRecordatorios();
      }
    };
    const alActualizarRegistros = () => {
      void sincronizarRecordatorios();
    };
    const alCerrarSesion = () => {
      secuencia_sincronizacion_ref.current += 1;
      limpiarTemporizadores();
    };

    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    window.addEventListener("bumand:actualizar_recordatorios", alActualizarRegistros);
    window.addEventListener("bumand:sesion_cerrada", alCerrarSesion);

    return () => {
      secuencia_sincronizacion_ref.current += 1;
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      window.removeEventListener("bumand:actualizar_recordatorios", alActualizarRegistros);
      window.removeEventListener("bumand:sesion_cerrada", alCerrarSesion);
      limpiarTemporizadores();
    };
  }, [estaAutenticado, limpiarTemporizadores, sincronizarRecordatorios, usuario]);

  return null;
}
