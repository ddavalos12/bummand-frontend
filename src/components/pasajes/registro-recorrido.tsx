"use client";

import React, { useState } from "react";
import {
  MapPin,
  ArrowRightLeft,
  Navigation,
  ShieldAlert,
  Repeat,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SeleccionadorFecha } from "@/components/ui/seleccionador-fecha";
import { usarAutenticacion } from "@/contextos/autenticacion-contexto";
import { BotonJuicy } from "@/components/animaciones";
import { clienteApi } from "@/lib/cliente-api";
import { useConsulta } from "@/hooks/useConsulta";
import { useTiempoReal } from "@/hooks/useTiempoReal";
import { useFormularioValidado } from "@/hooks/useFormularioValidado";
import { useConfirmacionDialogo } from "@/hooks/useConfirmacionDialogo";
import { toast } from "sonner";

export interface RegistroRecorridoProps {
  onCerrar?: () => void;
}

interface CoordenadaGps {
  lat: number;
  lng: number;
}

export function RegistroRecorrido({ onCerrar }: RegistroRecorridoProps = {}) {
  const { usuario } = usarAutenticacion();
  const [tipo_actividad, set_tipo_actividad] = useState<
    "Prácticas" | "Acciones de Servicio"
  >("Prácticas");
  const [solo_ida_manual, set_solo_ida_manual] = useState(false);
  const [vuelta_personalizada, set_vuelta_personalizada] = useState(false);

  const {
    confirmarCierreSinCompletar,
    DialogoConfirmacionInstitucional,
  } = useConfirmacionDialogo();

  const formulario = useFormularioValidado(
    {
      origen: "",
      destino: "",
      monto: "3.50",
      fecha: new Date(),
    },
    {
      origen: {
        obligatorio: "El punto de salida es requerido.",
        min_caracteres: { longitud: 3, mensaje: "La salida debe tener al menos 3 caracteres." },
      },
      destino: {
        obligatorio: "El punto de llegada es requerido.",
        min_caracteres: { longitud: 3, mensaje: "La llegada debe tener al menos 3 caracteres." },
        validador: (val, valores) => {
          if (
            String(val).trim().toLowerCase() ===
              String(valores.origen).trim().toLowerCase() &&
            String(val).trim().length > 0
          ) {
            return "La llegada no puede ser idéntica a la salida.";
          }
          return null;
        },
      },
      monto: {
        obligatorio: "La tarifa es requerida.",
        formato: "numero",
        min_valor: { valor: 0.5, mensaje: "La tarifa mínima es Bs 0.50." },
      },
      fecha: {
        obligatorio: "La fecha es requerida.",
        formato: "fecha",
      },
    }
  );

  const [medio_transporte, set_medio_transporte] = useState<string>("Minibús Interciudad");
  const [calles_declaradas, set_calles_declaradas] = useState<string>("");
  const [coord_origen, set_coord_origen] = useState<CoordenadaGps | null>(null);
  const [coord_destino, set_coord_destino] = useState<CoordenadaGps | null>(null);

  const [vuelta_origen, set_vuelta_origen] = useState<string>("");
  const [vuelta_destino, set_vuelta_destino] = useState<string>("");
  const [vuelta_calles, set_vuelta_calles] = useState<string>("");
  const [vuelta_monto, set_vuelta_monto] = useState<string>("3.50");
  const [vuelta_medio, set_vuelta_medio] = useState<string>("Minibús Interciudad");

  const [cargando, set_cargando] = useState(false);
  const [capturando_gps_campo, set_capturando_gps_campo] = useState<"origen" | "destino" | null>(null);

  const actividad_clave =
    tipo_actividad === "Prácticas" ? "practicas" : "acciones_servicio";
  const usuario_ext = usuario as (typeof usuario & {
    modalidad_pasajes?: string;
    configuracion_pasajes_actividades?: Record<string, string>;
  }) | null;
  const modalidad_usuario = usuario_ext?.modalidad_pasajes || "ida_y_vuelta";
  const config_actividades = usuario_ext?.configuracion_pasajes_actividades || {};
  const es_solo_ida_restringido =
    (config_actividades[actividad_clave] || modalidad_usuario) === "solo_ida";
  const es_solo_ida_efectivo = es_solo_ida_restringido || solo_ida_manual;

  const tiene_datos_ingresados =
    formulario.valores.origen.trim() !== "" ||
    formulario.valores.destino.trim() !== "" ||
    calles_declaradas.trim() !== "" ||
    formulario.tiene_cambios;

  const reiniciarFormularioCompleto = () => {
    formulario.reiniciarFormulario();
    set_calles_declaradas("");
    set_medio_transporte("Minibús Interciudad");
    set_coord_origen(null);
    set_coord_destino(null);
    set_solo_ida_manual(false);
    set_vuelta_personalizada(false);
    set_vuelta_origen("");
    set_vuelta_destino("");
    set_vuelta_calles("");
    set_vuelta_monto("3.50");
    set_vuelta_medio("Minibús Interciudad");
    set_tipo_actividad("Prácticas");
  };

  const manejarCancelarOdescartar = () => {
    confirmarCierreSinCompletar(
      tiene_datos_ingresados,
      () => {
        reiniciarFormularioCompleto();
        if (onCerrar) {
          onCerrar();
        }
      },
      "Declaración de Recorrido"
    );
  };

  const fecha_consulta_str =
    formulario.valores.fecha instanceof Date
      ? formulario.valores.fecha.toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0];

  useConsulta<Array<{ id: number; costo_bs: number; medio_transporte: string }>>(
    `tarifas_oficiales_${fecha_consulta_str}`,
    () => clienteApi.get(`/api/pasajes/tarifas?fecha=${fecha_consulta_str}`)
  );

  useTiempoReal({
    eventos: {
      pasajes_actualizados: () => {},
    },
  });

  const monto_ida_num = parseFloat(String(formulario.valores.monto) || "0") || 0;
  const monto_vuelta_num = es_solo_ida_efectivo
    ? 0
    : vuelta_personalizada
    ? parseFloat(String(vuelta_monto) || "0") || 0
    : monto_ida_num;
  const total = monto_ida_num + monto_vuelta_num;
  const devolucion = total * 0.8;

  const inferirMedioTransporte = (tarifa: number, orig: string, dest: string): string => {
    const comb = `${orig} ${dest}`.toLowerCase();
    if (
      tarifa === 3.0 ||
      comb.includes("teleférico") ||
      comb.includes("teleferico") ||
      comb.includes("amarilla") ||
      comb.includes("roja") ||
      comb.includes("morada")
    ) {
      return "Mi Teleférico";
    }
    if (tarifa === 3.5 || comb.includes("ceja") || comb.includes("el alto")) {
      return "Minibús Interciudad";
    }
    if (tarifa === 2.6) {
      return "Minibús Urbano";
    }
    if (tarifa === 2.0) {
      return "Micro / Colectivo";
    }
    if (tarifa === 4.0) {
      return "Trufi Troncal";
    }
    return "Transporte Público La Paz – El Alto";
  };

  const intercambiarParadas = () => {
    const temp_origen = String(formulario.valores.origen);
    const temp_destino = String(formulario.valores.destino);
    const temp_coord = coord_origen;
    set_coord_origen(coord_destino);
    set_coord_destino(temp_coord);
    formulario.establecerValores({
      origen: temp_destino,
      destino: temp_origen,
    });
  };

  const resolverUbicacionGpsReal = async (lat: number, lng: number): Promise<string> => {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
        { signal: controller.signal, headers: { "Accept-Language": "es" } }
      );
      clearTimeout(timeout);
      if (resp.ok) {
        const data = await resp.json();
        const addr = data.address || {};
        const calle =
          addr.road ||
          addr.pedestrian ||
          addr.footway ||
          addr.path ||
          addr.residential ||
          addr.amenity ||
          addr.building;
        let barrio = String(addr.neighbourhood || addr.quarter || addr.suburb || "").trim();
        const suburb_raw = String(addr.suburb || "").trim();
        const limpiarCiudad = (v?: string) =>
          String(v || "")
            .replace(/^Municipio\s+Nuestra\s+Se[ñn]ora\s+de\s+/i, "")
            .replace(/^Municipio\s+de\s+/i, "")
            .trim();
        const distrito = limpiarCiudad(addr.city_district || addr.city || addr.town);
        const ciudad = limpiarCiudad(addr.city || addr.town);

        const calle_lower = String(calle || "").toLowerCase();
        const en_bella_vista =
          (lat >= -16.5355 && lat <= -16.5195 && lng >= -68.1070 && lng <= -68.0915) ||
          calle_lower.includes("pastor tejada") ||
          calle_lower.includes("bella vista");
        if (en_bella_vista && (!barrio || /irpavi|obrajes/i.test(barrio))) {
          barrio = "Bella Vista";
        }

        if (calle && String(calle).trim().length > 0) {
          if (barrio) return `${calle}, ${barrio}`;
          if (distrito) return `${calle}, ${distrito}`;
          return `${calle}`;
        }
        const zona = barrio || distrito;
        if (zona) {
          const contexto =
            suburb_raw && suburb_raw.toLowerCase() !== zona.toLowerCase() && !en_bella_vista
              ? suburb_raw
              : ciudad;
          return contexto && contexto.toLowerCase() !== zona.toLowerCase()
            ? `Zona ${zona}, ${contexto}`
            : `Zona ${zona}`;
        }
      }
    } catch {
      // Fallback por coordenadas
    }
    return `Ubicación GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  };

  const capturarGpsParaCampo = (campo: "origen" | "destino") => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      toast.error("El navegador no admite geolocalización GPS.");
      return;
    }

    set_capturando_gps_campo(campo);
    toast.info("Obteniendo coordenadas GPS en tiempo real...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const ubicacion = await resolverUbicacionGpsReal(lat, lng);

        if (campo === "origen") {
          set_coord_origen({ lat, lng });
        } else {
          set_coord_destino({ lat, lng });
        }

        const valor_actual = String(formulario.valores[campo] || "").trim();
        if (!valor_actual || valor_actual.startsWith("Ubicación GPS (")) {
          formulario.cambiarValor(campo, ubicacion);
        }

        toast.success("✓ Ubicación GPS marcada", {
          description: valor_actual && !valor_actual.startsWith("Ubicación GPS (") ? valor_actual : ubicacion,
        });
        set_capturando_gps_campo(null);
      },
      () => {
        toast.error("No se pudo obtener el GPS. Verifica los permisos de ubicación.");
        set_capturando_gps_campo(null);
      },
      { timeout: 6000, enableHighAccuracy: true }
    );
  };

  const invertirTramoIntermedio = (texto: string): string => {
    const limpio = texto.trim();
    if (!limpio) return "";
    const segmentos = limpio
      .split(/\s*(?:→|->|–|—|-)\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    return segmentos.length > 1 ? [...segmentos].reverse().join(" → ") : limpio;
  };

  const manejarGuardadoUnificado = async () => {
    if (!formulario.validarFormulario()) {
      return;
    }

    const origen_val = String(formulario.valores.origen).trim();
    const destino_val = String(formulario.valores.destino).trim();

    if (origen_val.toLowerCase() === destino_val.toLowerCase()) {
      toast.error("La salida y la llegada no pueden ser la misma ubicación.");
      return;
    }

    if (!es_solo_ida_efectivo && vuelta_personalizada) {
      if (!vuelta_origen.trim() || !vuelta_destino.trim()) {
        toast.error("Completa salida y llegada de la vuelta personalizada.");
        return;
      }
      if (vuelta_origen.trim().toLowerCase() === vuelta_destino.trim().toLowerCase()) {
        toast.error("La salida y llegada de vuelta no pueden ser iguales.");
        return;
      }
      if (monto_vuelta_num <= 0) {
        toast.error("Ingresa una tarifa válida para la vuelta.");
        return;
      }
    }

    set_cargando(true);
    const becario_id = usuario?.becario_id || usuario?.id || 1;
    const fecha_val =
      formulario.valores.fecha instanceof Date ? formulario.valores.fecha : new Date();
    const fecha_iso = fecha_val.toISOString();
    const medio_ida =
      medio_transporte || inferirMedioTransporte(monto_ida_num, origen_val, destino_val);
    const calles_ida = calles_declaradas.trim() || undefined;
    const tipo_actividad_api =
      tipo_actividad === "Acciones de Servicio" ? "acciones_servicio" : "practicas";

    try {
      await clienteApi.post("/api/pasajes/recorridos", {
        becario_id,
        tramo: "ida",
        origen: origen_val,
        destino: destino_val,
        tarifa: monto_ida_num,
        fecha: fecha_iso,
        tipo_actividad: tipo_actividad_api,
        medio_transporte: medio_ida,
        ...(calles_ida ? { calles_declaradas: calles_ida } : {}),
        ...(coord_origen ? { lat_origen: coord_origen.lat, lng_origen: coord_origen.lng } : {}),
        ...(coord_destino ? { lat_destino: coord_destino.lat, lng_destino: coord_destino.lng } : {}),
        apoyo_realizado: `${tipo_actividad} - Desplazamiento institucional`,
      });

      if (!es_solo_ida_efectivo && monto_vuelta_num > 0) {
        const orig_v = vuelta_personalizada ? vuelta_origen.trim() : destino_val;
        const dest_v = vuelta_personalizada ? vuelta_destino.trim() : origen_val;
        const calles_v = vuelta_personalizada
          ? vuelta_calles.trim() || undefined
          : calles_ida
          ? invertirTramoIntermedio(calles_ida)
          : undefined;
        const medio_v = vuelta_personalizada
          ? vuelta_medio || inferirMedioTransporte(monto_vuelta_num, orig_v, dest_v)
          : medio_ida;

        await clienteApi.post("/api/pasajes/recorridos", {
          becario_id,
          tramo: "vuelta",
          origen: orig_v,
          destino: dest_v,
          tarifa: monto_vuelta_num,
          fecha: fecha_iso,
          tipo_actividad: tipo_actividad_api,
          medio_transporte: medio_v,
          ...(calles_v ? { calles_declaradas: calles_v } : {}),
          ...(coord_destino ? { lat_origen: coord_destino.lat, lng_origen: coord_destino.lng } : {}),
          ...(coord_origen ? { lat_destino: coord_origen.lat, lng_destino: coord_origen.lng } : {}),
          apoyo_realizado: `${tipo_actividad} - Retorno institucional`,
        });
      }

      toast.success("Recorrido registrado exitosamente", {
        description: `Devolución acreditada del 80%: Bs ${devolucion.toFixed(2)} sobre Bs ${total.toFixed(2)}.`,
      });
      reiniciarFormularioCompleto();
      if (onCerrar) {
        onCerrar();
      }
    } catch (error: unknown) {
      const err_obj = error && typeof error === "object" ? (error as { mensaje?: string; message?: string }) : null;
      toast.error(
        err_obj?.mensaje || err_obj?.message || "No se pudo registrar el recorrido en el servidor."
      );
    } finally {
      set_cargando(false);
    }
  };

  return (
    <Card className="border-[#E5E7EB] shadow-sm bg-white rounded-2xl overflow-hidden max-h-[90vh] flex flex-col">
      <CardContent className="p-6 pt-5 space-y-4 overflow-y-auto flex-1">
        <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]/60 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-[#00ABBD]" />
            <span className="font-mono text-xs font-bold tracking-wider text-[#035683]">
              DECLARACIÓN DE RECORRIDO ({es_solo_ida_efectivo ? "SOLO IDA" : "IDA Y VUELTA"})
            </span>
          </div>
          <div className="flex items-center gap-2">
            {(tiene_datos_ingresados || onCerrar) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={manejarCancelarOdescartar}
                className="h-7 px-2 text-[11px] text-muted-foreground hover:text-[#E2694B] rounded-lg"
                title="Descartar o cerrar formulario"
              >
                Descartar
              </Button>
            )}
          </div>
        </div>

        {es_solo_ida_restringido ? (
          <div className="p-3 bg-amber-50 border border-amber-200/80 rounded-xl text-xs text-amber-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Modalidad asignada por Administración:</strong> Para esta actividad solo está habilitado el registro de <strong>Solo Ida</strong>.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => set_solo_ida_manual(false)}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                !solo_ida_manual
                  ? "bg-[#007BBE] text-white shadow-xs"
                  : "text-slate-600 hover:text-[#035683]"
              }`}
            >
              Ida y vuelta
            </button>
            <button
              type="button"
              onClick={() => {
                set_solo_ida_manual(true);
                set_vuelta_personalizada(false);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                solo_ida_manual
                  ? "bg-[#007BBE] text-white shadow-xs"
                  : "text-slate-600 hover:text-[#035683]"
              }`}
            >
              Solo ida
            </button>
          </div>
        )}

        <div>
          <Label className="font-mono text-[10px] font-bold tracking-wider text-[#007BBE] uppercase mb-1.5 block">
            Tipo de Actividad
          </Label>
          <Select
            value={tipo_actividad}
            onValueChange={(val) => {
              if (val) set_tipo_actividad(val as "Prácticas" | "Acciones de Servicio");
            }}
          >
            <SelectTrigger className="w-full bg-white border-[#E5E7EB] h-10 text-xs rounded-xl focus:ring-[#00ABBD]">
              <SelectValue placeholder="Seleccionar tipo de actividad" />
            </SelectTrigger>
            <SelectContent className="bg-white border-[#E5E7EB]">
              <SelectItem value="Prácticas" etiqueta="Prácticas">
                <span className="font-semibold text-[#035683]">Prácticas</span> — Desplazamiento a sede asignada
              </SelectItem>
              <SelectItem value="Acciones de Servicio" etiqueta="Acciones de Servicio">
                <span className="font-semibold text-emerald-700">Acciones de Servicio</span> — Voluntariado y apoyo comunitario
              </SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-slate-600 mt-1.5">
            Solo se reembolsan pasajes de Prácticas o Acciones de Servicio (no Escuela de Líderes).
          </p>
        </div>

        <div>
          <Label className="font-mono text-[10px] font-bold tracking-wider text-[#007BBE] uppercase mb-1.5 block">
            Fecha del Desplazamiento
          </Label>
          <div className={formulario.obtenerClaseInput("fecha", "rounded-xl")}>
            <SeleccionadorFecha
              fecha={formulario.valores.fecha as Date}
              alCambiar={(f) => {
                formulario.cambiarValor("fecha", f);
                formulario.tocarCampo("fecha");
              }}
              etiqueta_boton="Seleccionar fecha del viaje"
            />
          </div>
          {formulario.renderizarMensajeError("fecha")}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#035683]">
              Ruta (Salida libre · Llegada con GPS)
            </span>
            <button
              type="button"
              onClick={intercambiarParadas}
              className="text-[11px] text-[#007BBE] hover:underline flex items-center gap-1 font-medium cursor-pointer"
            >
              <ArrowRightLeft className="w-3 h-3" />
              Invertir
            </button>
          </div>

          <div className="relative">
            <div
              className={`flex items-center gap-3 p-3 bg-white border-1.5 rounded-xl transition-colors ${
                formulario.esCampoInvalido("origen")
                  ? "border-[#E2694B] bg-[#E2694B]/5 ring-2 ring-[#E2694B]/20"
                  : "border-[#E5E7EB] hover:border-slate-400"
              }`}
            >
              <MapPin className="w-4 h-4 text-[#00ABBD] shrink-0" />
              <div className="flex-1">
                <span className="text-[10px] font-mono text-muted-foreground uppercase block leading-none mb-1">
                  1 · Salida / Origen (libre, puedes escribir desde oficina)
                </span>
                <Input
                  placeholder="Ej: Av. Juan Pablo II, Villa Adela"
                  value={String(formulario.valores.origen)}
                  onChange={(e) => formulario.cambiarValor("origen", e.target.value)}
                  onBlur={() => formulario.tocarCampo("origen")}
                  className="border-none shadow-none h-auto p-0 focus-visible:ring-0 text-xs font-semibold bg-transparent"
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => capturarGpsParaCampo("origen")}
                disabled={capturando_gps_campo !== null}
                title="Capturar GPS opcional de salida"
                className="h-7 px-2 text-[11px] font-bold border-[#CBD5E1] bg-[#F1F5F9] text-[#035683] hover:bg-[#00ABBD]/10 rounded-lg flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Navigation
                  className={`w-3 h-3 text-[#00ABBD] ${
                    capturando_gps_campo === "origen" ? "animate-spin text-[#FFB600]" : ""
                  }`}
                />
                <span>{coord_origen ? "GPS ✓" : "GPS"}</span>
              </Button>
            </div>
            {formulario.renderizarMensajeError("origen")}
          </div>

          <div>
            <Label className="font-mono text-[10px] font-bold tracking-wider text-[#007BBE] uppercase mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Navigation className="w-3 h-3 text-[#00ABBD]" />
                2 · Tramo intermedio / Transbordo
              </span>
              <span className="text-muted-foreground font-normal lowercase text-[10px]">
                (opcional — sin GPS)
              </span>
            </Label>
            <Input
              placeholder="Ej: Ceja, Av. 6 de Marzo"
              value={calles_declaradas}
              onChange={(e) => set_calles_declaradas(e.target.value)}
              className="bg-white border-[#E5E7EB] h-9 text-xs rounded-xl focus:ring-[#00ABBD]"
            />
          </div>

          <div className="relative">
            <div
              className={`flex items-center gap-3 p-3 bg-white border-1.5 rounded-xl transition-colors ${
                formulario.esCampoInvalido("destino")
                  ? "border-[#E2694B] bg-[#E2694B]/5 ring-2 ring-[#E2694B]/20"
                  : coord_destino
                  ? "border-emerald-400 bg-emerald-50/30"
                  : "border-[#E5E7EB] hover:border-slate-400"
              }`}
            >
              <MapPin className="w-4 h-4 text-[#007BBE] shrink-0" />
              <div className="flex-1">
                <span className="text-[10px] font-mono text-muted-foreground uppercase block leading-none mb-1">
                  3 · Llegada / Oficina (Destino con GPS)
                </span>
                <Input
                  placeholder="Ej: Oficina Central Diaconía"
                  value={String(formulario.valores.destino)}
                  onChange={(e) => formulario.cambiarValor("destino", e.target.value)}
                  onBlur={() => formulario.tocarCampo("destino")}
                  className="border-none shadow-none h-auto p-0 focus-visible:ring-0 text-xs font-semibold bg-transparent"
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant={coord_destino ? "outline" : "default"}
                onClick={() => capturarGpsParaCampo("destino")}
                disabled={capturando_gps_campo !== null}
                title="Marcar GPS de llegada en la oficina"
                className={`h-7 px-2.5 text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer shrink-0 ${
                  coord_destino
                    ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                    : "bg-[#007BBE] hover:bg-[#035683] text-white"
                }`}
              >
                <Navigation
                  className={`w-3 h-3 ${
                    capturando_gps_campo === "destino" ? "animate-spin" : ""
                  }`}
                />
                <span>
                  {capturando_gps_campo === "destino"
                    ? "Detectando..."
                    : coord_destino
                    ? "✓ GPS llegada"
                    : "Marcar GPS"}
                </span>
              </Button>
            </div>
            {formulario.renderizarMensajeError("destino")}
          </div>
        </div>

        <div className="bg-[#E3F9FA] rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-bold tracking-wider text-[#007BBE] uppercase">
              Tarifa Oficial del Tramo
            </p>
            {medio_transporte && (
              <span className="text-[10.5px] font-mono font-semibold text-[#035683] bg-white/80 px-2 py-0.5 rounded border border-[#C9E5E4]">
                {medio_transporte}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={String(formulario.valores.monto)}
              onValueChange={(val: string | null) => {
                if (val) {
                  formulario.cambiarValor("monto", val);
                  if (val === "3.00") set_medio_transporte("Mi Teleférico");
                  else if (val === "3.50") set_medio_transporte("Minibús Interciudad");
                  else if (val === "2.60") set_medio_transporte("Minibús Urbano");
                  else if (val === "2.00") set_medio_transporte("Micro / Colectivo");
                  else if (val === "4.00") set_medio_transporte("Trufi Troncal");
                }
              }}
            >
              <SelectTrigger className="flex-1 bg-white border-[#C9E5E4] h-9 text-xs">
                <SelectValue placeholder="Seleccionar tarifa institucional" />
              </SelectTrigger>
              <SelectContent className="bg-white border-[#E5E7EB]">
                <SelectItem value="3.50" etiqueta="Minibús Interciudad (Bs 3.50)">
                  Minibús Interciudad / El Alto (Bs 3.50)
                </SelectItem>
                <SelectItem value="2.60" etiqueta="Minibús Directo LP (Bs 2.60)">
                  Minibús Tramo Directo La Paz (Bs 2.60)
                </SelectItem>
                <SelectItem value="2.00" etiqueta="Micro / Colectivo (Bs 2.00)">
                  Micro / Colectivo Urbano (Bs 2.00)
                </SelectItem>
                <SelectItem value="3.00" etiqueta="Mi Teleférico (Bs 3.00)">
                  Mi Teleférico (Bs 3.00)
                </SelectItem>
                <SelectItem value="4.00" etiqueta="Trufi Troncal (Bs 4.00)">
                  Trufi Troncal (Bs 4.00)
                </SelectItem>
              </SelectContent>
            </Select>

            <span className="font-mono text-[#8A9BA4]">-</span>

            <div className="flex items-center gap-1 shrink-0">
              <span className="text-xs font-semibold text-gray-500">Bs</span>
              <Input
                type="number"
                step="0.10"
                value={String(formulario.valores.monto)}
                onChange={(e) => formulario.cambiarValor("monto", e.target.value)}
                onBlur={() => formulario.tocarCampo("monto")}
                className={formulario.obtenerClaseInput(
                  "monto",
                  "w-20 bg-white border-[#C9E5E4] h-9 text-xs font-mono font-bold"
                )}
              />
            </div>
          </div>
          {formulario.renderizarMensajeError("monto")}
        </div>

        {!es_solo_ida_efectivo && (
          <div className="p-3 bg-slate-50 border border-[#E5E7EB] rounded-xl space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#035683]">
                <Repeat className="w-3.5 h-3.5 text-[#00ABBD]" />
                <span>
                  {vuelta_personalizada
                    ? "Vuelta personalizada"
                    : "Vuelta automática en reversa (misma tarifa)"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const activar = !vuelta_personalizada;
                  set_vuelta_personalizada(activar);
                  if (activar) {
                    if (!vuelta_origen) set_vuelta_origen(String(formulario.valores.destino));
                    if (!vuelta_destino) set_vuelta_destino(String(formulario.valores.origen));
                    if (!vuelta_calles && calles_declaradas) {
                      set_vuelta_calles(invertirTramoIntermedio(calles_declaradas));
                    }
                    set_vuelta_monto(String(formulario.valores.monto));
                    set_vuelta_medio(medio_transporte);
                  }
                }}
                className="text-[11px] font-bold text-[#007BBE] hover:underline cursor-pointer"
              >
                {vuelta_personalizada ? "Usar misma ruta" : "Otra ruta"}
              </button>
            </div>

            {vuelta_personalizada && (
              <div className="space-y-2 pt-2 border-t border-[#E5E7EB]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input
                    placeholder="Salida de vuelta"
                    value={vuelta_origen}
                    onChange={(e) => set_vuelta_origen(e.target.value)}
                    className="h-8 text-xs bg-white rounded-xl"
                  />
                  <Input
                    placeholder="Llegada de vuelta"
                    value={vuelta_destino}
                    onChange={(e) => set_vuelta_destino(e.target.value)}
                    className="h-8 text-xs bg-white rounded-xl"
                  />
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder="Tramo intermedio vuelta (opcional)"
                    value={vuelta_calles}
                    onChange={(e) => set_vuelta_calles(e.target.value)}
                    className="h-8 text-xs bg-white rounded-xl flex-1"
                  />
                  <Input
                    type="number"
                    step="0.10"
                    placeholder="Bs"
                    value={vuelta_monto}
                    onChange={(e) => set_vuelta_monto(e.target.value)}
                    className="h-8 w-20 text-xs font-mono bg-white rounded-xl"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="p-4 border border-[#E5E7EB] rounded-xl bg-white space-y-2">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>
              Monto del viaje {es_solo_ida_efectivo ? "(Solo Ida)" : "(Ida + Vuelta)"}
            </span>
            <span className="font-bold text-[#122029]">Bs {total.toFixed(2)}</span>
          </div>
          <div className="h-px bg-[#E5E7EB]/60 w-full" />
          <div className="flex justify-between text-xs font-bold text-[#035683]">
            <span>Reembolso Oficial BUMAND (80%)</span>
            <span className="text-[#FFB600] text-sm">Bs {devolucion.toFixed(2)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={manejarCancelarOdescartar}
            className="h-11 px-4 text-xs font-semibold border-[#E5E7EB] text-[#5B6D77] rounded-xl hover:bg-slate-50"
          >
            Cancelar
          </Button>
          <BotonJuicy
            type="button"
            variante="exito"
            tamaño="md"
            onClick={manejarGuardadoUnificado}
            disabled={cargando}
            className="flex-1 h-11"
          >
            <span>
              {cargando
                ? "Registrando en Sistema..."
                : es_solo_ida_efectivo
                ? "Registrar Recorrido (Solo Ida - 80%)"
                : "Registrar Recorrido (Ida y Vuelta - 80%)"}
            </span>
          </BotonJuicy>
        </div>
      </CardContent>

      {DialogoConfirmacionInstitucional}
    </Card>
  );
}
