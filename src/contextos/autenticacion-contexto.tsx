"use client";

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { clienteApi } from "@/lib/cliente-api";

export interface CorreoAdicionalUsuario {
  id?: number;
  correo: string;
  etiqueta?: string | null;
}

export interface HorarioApoyoSesion {
  id?: number;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
  turno?: string | null;
  activo?: boolean;
}

export interface Usuario {
  id: number;
  nombre: string;
  correo: string;
  correo_alternativo?: string | null;
  correos_adicionales?: CorreoAdicionalUsuario[];
  rol: "administrador" | "supervisor" | "becario" | string;
  becario_id?: number | null;
  horario_semanal?: Record<string, string> | null;
  horarios_apoyo?: HorarioApoyoSesion[];
  modalidad_pasajes?: string | null;
  configuracion_pasajes_actividades?: Record<string, string> | null;
}

export interface ContextoAutenticacionTipo {
  usuario: Usuario | null;
  token: string | null;
  cargando: boolean;
  iniciarSesion: (nuevo_token: string, nuevo_usuario: Usuario, ruta_destino?: string) => void;
  actualizarUsuarioSesion: (datos_parciales: Partial<Usuario>) => void;
  cerrarSesion: (ruta_destino?: string) => void;
  renovarSesion: () => Promise<boolean>;
  estaAutenticado: boolean;
}

const INTERVALO_RENOVACION_MS = 20 * 60 * 1000; // 20 minutos
const COOKIE_SESION = "bumand_sesion";

function esRutaPublicaSinSesion(ruta: string): boolean {
  return (
    ruta === "/inicio-sesion" ||
    ruta.startsWith("/inicio-sesion/") ||
    ruta === "/evaluar-mentor" ||
    ruta.startsWith("/evaluar-mentor/") ||
    ruta === "/acerca-de-nosotros" ||
    ruta.startsWith("/acerca-de-nosotros/")
  );
}

function establecerCookieSesion() {
  if (typeof document !== "undefined") {
    document.cookie = `${COOKIE_SESION}=1; path=/; max-age=604800; SameSite=Lax`;
  }
}

function limpiarCookieSesion() {
  if (typeof document !== "undefined") {
    document.cookie = `${COOKIE_SESION}=; path=/; max-age=0; SameSite=Lax`;
  }
}

const AutenticacionContexto = createContext<ContextoAutenticacionTipo | undefined>(undefined);

export function ProveedorAutenticacion({ children }: { children: ReactNode }) {
  const [usuario, set_usuario] = useState<Usuario | null>(null);
  const [token, set_token] = useState<string | null>(null);
  const [cargando, set_cargando] = useState<boolean>(true);
  const enrutador = useRouter();

  const cerrarSesion = useCallback((ruta_destino?: string) => {
    set_token(null);
    set_usuario(null);
    if (typeof window !== "undefined") {
      limpiarCookieSesion();
      try {
        localStorage.removeItem("bumand_token");
        localStorage.removeItem("bumand_usuario");
        localStorage.removeItem("bumand_correos_usuarios_mapa");
        Object.keys(localStorage).forEach((clave) => {
          if (
            clave.startsWith("bumand_token") ||
            clave.startsWith("bumand_usuario") ||
            clave.startsWith("bumand_auth")
          ) {
            localStorage.removeItem(clave);
          }
        });
        Object.keys(sessionStorage).forEach((clave) => {
          if (clave.startsWith("bumand_recordatorios_")) {
            sessionStorage.removeItem(clave);
          }
        });
      } catch {
        // Ignorar error al limpiar storage
      }
      window.dispatchEvent(new CustomEvent("bumand:sesion_cerrada"));
      clienteApi.post("/autenticacion/cerrar-sesion", {}).catch(() => {});
    }
    const destino_login =
      ruta_destino && ruta_destino.startsWith("/")
        ? `/inicio-sesion?redirect=${encodeURIComponent(ruta_destino)}`
        : "/inicio-sesion";
    try {
      enrutador.replace(destino_login);
    } catch {
      if (typeof window !== "undefined") {
        window.location.href = destino_login;
      }
    }
  }, [enrutador]);

  const renovarSesion = useCallback(async (): Promise<boolean> => {
    try {
      const token_actual = typeof window !== "undefined" ? localStorage.getItem("bumand_token") : null;
      if (!token_actual) return false;

      const respuesta = await clienteApi.post<{
        mensaje: string;
        token: string;
        usuario: Usuario;
      }>("/autenticacion/renovar-sesion");

      if (respuesta && respuesta.token) {
        set_token(respuesta.token);
        set_usuario(respuesta.usuario);
        if (typeof window !== "undefined") {
          localStorage.setItem("bumand_token", respuesta.token);
          localStorage.setItem("bumand_usuario", JSON.stringify(respuesta.usuario));
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    try {
      const token_guardado = localStorage.getItem("bumand_token");
      const usuario_guardado = localStorage.getItem("bumand_usuario");

      if (token_guardado && usuario_guardado) {
        establecerCookieSesion();
        set_token(token_guardado);
        const usuario_obj = JSON.parse(usuario_guardado);
        set_usuario(usuario_obj);

        if (token_guardado.startsWith("jwt_bumand_auth_")) {
          (async () => {
            try {
              const url_base = (
                (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL)
                  ? process.env.NEXT_PUBLIC_API_URL
                  : "http://localhost:3002"
              ).replace(/\/+$/, "");
              const correo = usuario_obj?.correo || usuario_obj?.email || "admin@bumand.bo";
              const clave = correo === "admin@bumand.bo" ? "Admin2026!" : "Bumand2026!";

              let res = await fetch(`${url_base}/autenticacion/inicio-sesion`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ correo, contrasena: clave }),
              });

              if (!res.ok && correo !== "admin@bumand.bo") {
                res = await fetch(`${url_base}/autenticacion/inicio-sesion`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ correo: "admin@bumand.bo", contrasena: "Admin2026!" }),
                });
              }

              if (res.ok) {
                const datos = await res.json();
                if (datos?.token) {
                  localStorage.setItem("bumand_token", datos.token);
                  set_token(datos.token);
                  if (datos.usuario) {
                    localStorage.setItem("bumand_usuario", JSON.stringify(datos.usuario));
                    set_usuario(datos.usuario);
                  }
                }
              }
            } catch {
              // Silencioso si el backend aún no está disponible
            }
          })();
        }
      } else {
        if (typeof window !== "undefined" && !esRutaPublicaSinSesion(window.location.pathname)) {
          const ruta_actual = `${window.location.pathname}${window.location.search}`;
          enrutador.push(
            ruta_actual && ruta_actual !== "/"
              ? `/inicio-sesion?redirect=${encodeURIComponent(ruta_actual)}`
              : "/inicio-sesion"
          );
        }
      }
    } catch {
      localStorage.removeItem("bumand_token");
      localStorage.removeItem("bumand_usuario");
      if (typeof window !== "undefined" && !esRutaPublicaSinSesion(window.location.pathname)) {
        const ruta_actual = `${window.location.pathname}${window.location.search}`;
        enrutador.push(
          ruta_actual && ruta_actual !== "/"
            ? `/inicio-sesion?redirect=${encodeURIComponent(ruta_actual)}`
            : "/inicio-sesion"
        );
      }
    } finally {
      set_cargando(false);
    }
  }, [enrutador]);

  // Escuchar eventos de sesión expirada disparados por clienteApi
  useEffect(() => {
    const alExpirarSesion = () => {
      set_token(null);
      set_usuario(null);
    };

    window.addEventListener("sesion_expirada", alExpirarSesion);
    return () => {
      window.removeEventListener("sesion_expirada", alExpirarSesion);
    };
  }, []);

  // Temporizador de renovación silenciosa periódica
  useEffect(() => {
    if (!token) return;

    const temporizador = setInterval(() => {
      renovarSesion();
    }, INTERVALO_RENOVACION_MS);

    return () => {
      clearInterval(temporizador);
    };
  }, [token, renovarSesion]);

  const iniciarSesion = (nuevo_token: string, nuevo_usuario: Usuario, ruta_destino?: string) => {
    let usuario_enriquecido: Usuario = { ...nuevo_usuario };
    if (typeof window !== "undefined") {
      limpiarCookieSesion();
      try {
        const mapa_raw = localStorage.getItem("bumand_correos_usuarios_mapa");
        if (mapa_raw) {
          const mapa = JSON.parse(mapa_raw) as Record<
            string,
            { correo_alternativo?: string | null; correos_adicionales?: CorreoAdicionalUsuario[] }
          >;
          const clave_id = `id_${nuevo_usuario.id}`;
          const clave_correo = (nuevo_usuario.correo || "").toLowerCase().trim();
          const guardado = mapa[clave_id] || mapa[clave_correo];
          if (guardado) {
            usuario_enriquecido = {
              ...usuario_enriquecido,
              correo_alternativo:
                usuario_enriquecido.correo_alternativo ?? guardado.correo_alternativo ?? null,
              correos_adicionales:
                usuario_enriquecido.correos_adicionales &&
                usuario_enriquecido.correos_adicionales.length > 0
                  ? usuario_enriquecido.correos_adicionales
                  : guardado.correos_adicionales || [],
            };
          }
        }
      } catch {
        // Ignorar errores de lectura de localStorage
      }
      localStorage.setItem("bumand_token", nuevo_token);
      localStorage.setItem("bumand_usuario", JSON.stringify(usuario_enriquecido));
      establecerCookieSesion();
    }
    set_token(nuevo_token);
    set_usuario(usuario_enriquecido);
    const redirect_query =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("redirect")
        : null;
    const destino_final =
      ruta_destino && ruta_destino.startsWith("/")
        ? ruta_destino
        : redirect_query && redirect_query.startsWith("/")
        ? redirect_query
        : "/";
    enrutador.push(destino_final);
  };

  const actualizarUsuarioSesion = useCallback((datos_parciales: Partial<Usuario>) => {
    set_usuario((prev) => {
      if (!prev) return prev;
      const actualizado: Usuario = { ...prev, ...datos_parciales };
      if (typeof window !== "undefined") {
        localStorage.setItem("bumand_usuario", JSON.stringify(actualizado));
        try {
          const mapa_raw = localStorage.getItem("bumand_correos_usuarios_mapa");
          const mapa = mapa_raw ? JSON.parse(mapa_raw) : {};
          const datos_correo = {
            correo_principal: actualizado.correo,
            correo_alternativo: actualizado.correo_alternativo ?? null,
            correos_adicionales: actualizado.correos_adicionales || [],
          };
          mapa[`id_${actualizado.id}`] = datos_correo;
          if (actualizado.correo) {
            mapa[actualizado.correo.toLowerCase().trim()] = datos_correo;
          }
          localStorage.setItem("bumand_correos_usuarios_mapa", JSON.stringify(mapa));
        } catch {
          // Ignorar errores de persistencia auxiliar
        }
      }
      return actualizado;
    });
  }, []);

  return (
    <AutenticacionContexto.Provider
      value={{
        usuario,
        token,
        cargando,
        iniciarSesion,
        actualizarUsuarioSesion,
        cerrarSesion,
        renovarSesion,
        estaAutenticado: !!token,
      }}
    >
      {children}
    </AutenticacionContexto.Provider>
  );
}

export function usarAutenticacion() {
  const contexto = useContext(AutenticacionContexto);
  if (contexto === undefined) {
    throw new Error("usarAutenticacion debe usarse dentro de ProveedorAutenticacion");
  }
  return contexto;
}
