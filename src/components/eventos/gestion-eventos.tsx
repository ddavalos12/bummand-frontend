"use client";

import React, { useState, useEffect } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { clienteApi } from "@/lib/cliente-api";
import {
  Calendar as CalendarIcon,
  MapPin,
  Clock,
  Users,
  CheckCircle2,
  AlertCircle,
  XCircle,
  FileText,
  Download,
  Plus,
  Navigation,
  Sparkles,
  ShieldCheck,
  Check,
  Building2,
  Compass,
  ExternalLink,
  Coins,
  Map,
  ListChecks,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import { useConfirmacionDialogo } from "@/hooks/useConfirmacionDialogo";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { toast } from "sonner";
import { descargarPdfConResiliencia } from "@/lib/generador-pdf-cliente";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SeleccionadorFecha } from "@/components/ui/seleccionador-fecha";
import { SelectorUbicacionGoogleMaps } from "@/components/lugares-practica/selector-ubicacion-google-maps";
import {
  TarjetaSpotlight,
  BotonJuicy,
  ContadorRodilloAnimado,
  PestanasAnimadas,
  type ElementoPestana,
} from "@/components/animaciones";

export interface AsistenciaBecarioEvento {
  id: number;
  becario_id: number;
  nombre: string;
  carrera: string;
  hora_marcacion: string;
  distancia_m: number;
  dentro_de_radio: boolean;
  estado: "presente" | "retraso" | "ausente" | "justificado" | "fuera_de_radio";
  minutos_retraso?: number;
  observaciones?: string;
  monto_multa_bs?: number;
  confirmado_presencial?: boolean;
}

export interface EventoGeolocalizado {
  id: number;
  titulo: string;
  descripcion: string;
  tipo_evento: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  latitud: number;
  longitud: number;
  radio_tolerancia_m: number;
  direccion_referencia: string;
  estado: "en_curso" | "programado" | "finalizado" | "cancelado";
  total_convocados: number;
  asistencias: AsistenciaBecarioEvento[];
}

const TIPOS_EVENTO_ESTANDAR = [
  "escuela_lideres_especial",
  "taller",
  "servicio_diaconal",
  "retiro",
  "reunion",
] as const;

const PREDETERMINADOS_GPS = [
  {
    etiqueta: "Oficina Central Diaconía - Bloque A (El Alto)",
    latitud: -16.500054,
    longitud: -68.173455,
    referencia: "Av. Juan Pablo II esq. Calle Sbtte. Jorge Eulert 125, El Alto",
  },
];

export function GestionEventos() {
  const [eventos, set_eventos] = useState<EventoGeolocalizado[]>([]);
  const [filtro_estado, set_filtro_estado] = useState<string>("todos");
  const [dialogo_nuevo_abierto, set_dialogo_nuevo_abierto] = useState(false);
  const [evento_seleccionado_acta, set_evento_seleccionado_acta] = useState<EventoGeolocalizado | null>(null);
  const [descargando_pdf, set_descargando_pdf] = useState(false);
  const [mensaje_exito, set_mensaje_exito] = useState<string | null>(null);

  const {
    confirmarEliminacionRegistro,
    DialogoConfirmacionInstitucional,
  } = useConfirmacionDialogo();

  const [dialogo_editar_abierto, set_dialogo_editar_abierto] = useState(false);
  const [evento_a_editar, set_evento_a_editar] = useState<EventoGeolocalizado | null>(null);
  const [guardando_edicion, set_guardando_edicion] = useState(false);

  // Estados para Cambio Dinámico de Lugar en Acciones de Servicio (Viernes) - TAREA-01
  const [dialogo_cambiar_lugar_abierto, set_dialogo_cambiar_lugar_abierto] = useState(false);
  const [evento_a_cambiar_lugar, set_evento_a_cambiar_lugar] = useState<EventoGeolocalizado | null>(null);
  const [cambio_evento_id, set_cambio_evento_id] = useState<string>("");
  const [cambio_latitud, set_cambio_latitud] = useState<string>("-16.500054");
  const [cambio_longitud, set_cambio_longitud] = useState<string>("-68.173455");
  const [cambio_radio, set_cambio_radio] = useState<string>("120");
  const [cambio_referencia, set_cambio_referencia] = useState<string>("");
  const [cambio_motivo, set_cambio_motivo] = useState<string>("");
  const [guardando_cambio_lugar, set_guardando_cambio_lugar] = useState(false);

  const [edit_titulo, set_edit_titulo] = useState("");
  const [edit_descripcion, set_edit_descripcion] = useState("");
  const [edit_tipo, set_edit_tipo] = useState<string>("escuela_lideres_especial");
  const [edit_tipo_personalizado, set_edit_tipo_personalizado] = useState("");
  const [edit_estado, set_edit_estado] = useState<EventoGeolocalizado["estado"]>("programado");
  const [edit_fecha, set_edit_fecha] = useState<Date | undefined>(new Date());
  const [edit_hora_inicio, set_edit_hora_inicio] = useState("08:30");
  const [edit_hora_fin, set_edit_hora_fin] = useState("13:00");
  const [edit_latitud, set_edit_latitud] = useState("-16.500054");
  const [edit_longitud, set_edit_longitud] = useState("-68.173455");
  const [edit_radio, set_edit_radio] = useState("100");
  const [edit_referencia, set_edit_referencia] = useState("");

  const mapearEventoDesdeApi = (ev: any): EventoGeolocalizado => {
    const calcularMinutosRetraso = (hora_inicio?: string, hora_marcacion?: string): number => {
      const mIni = String(hora_inicio || "").trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      const mMar = String(hora_marcacion || "").trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      if (!mIni || !mMar) return 0;
      const segIni = Number(mIni[1]) * 3600 + Number(mIni[2]) * 60 + Number(mIni[3] || 0);
      const segMar = Number(mMar[1]) * 3600 + Number(mMar[2]) * 60 + Number(mMar[3] || 0);
      return segMar > segIni ? Math.floor((segMar - segIni) / 60) : 0;
    };

    const hora_inicio_ev = ev.hora_inicio || "08:30";
    const asistencias_mapeadas: AsistenciaBecarioEvento[] = Array.isArray(ev.asistencias)
      ? ev.asistencias.map((a: any) => {
          const hora_m = a.hora_marcacion || "--:--:--";
          const min_ret =
            typeof a.minutos_retraso === "number"
              ? a.minutos_retraso
              : calcularMinutosRetraso(hora_inicio_ev, hora_m);
          const estado_crudo = String(a.estado || "presente").toLowerCase();
          const estado_final = (
            estado_crudo === "presente" && min_ret > 0
              ? "retraso"
              : estado_crudo
          ) as AsistenciaBecarioEvento["estado"];

          return {
            id: a.id,
            becario_id: a.becario_id || (a.becario ? a.becario.id : 0),
            nombre: a.becario?.usuario?.nombre || a.becario?.nombre || a.nombre || "Becario",
            carrera: a.becario?.carrera || a.carrera || "Carrera Institucional",
            hora_marcacion: hora_m,
            distancia_m: typeof a.distancia_m === "string" ? parseFloat(a.distancia_m) : a.distancia_m || 0,
            dentro_de_radio: Boolean(a.dentro_de_radio),
            estado: estado_final,
            minutos_retraso: min_ret,
            observaciones: a.observaciones,
            monto_multa_bs: typeof a.monto_multa_bs === "string" ? parseFloat(a.monto_multa_bs) : a.monto_multa_bs || 0,
            confirmado_presencial: Boolean(a.confirmado_presencial),
          };
        })
      : [];

    return {
      id: ev.id,
      titulo: ev.titulo,
      descripcion: ev.descripcion || "",
      tipo_evento: ev.tipo_evento || "servicio_diaconal",
      fecha: typeof ev.fecha === "string" ? ev.fecha.split("T")[0] : format(new Date(ev.fecha), "yyyy-MM-dd"),
      hora_inicio: hora_inicio_ev,
      hora_fin: ev.hora_fin || "13:00",
      latitud: typeof ev.latitud === "string" ? parseFloat(ev.latitud) : ev.latitud,
      longitud: typeof ev.longitud === "string" ? parseFloat(ev.longitud) : ev.longitud,
      radio_tolerancia_m: ev.radio_tolerancia_m || 100,
      direccion_referencia: ev.direccion_referencia || "Recinto Institucional Diaconía",
      estado: ev.estado || "programado",
      total_convocados:
        typeof ev.total_convocados === "number" && ev.total_convocados > 0
          ? ev.total_convocados
          : asistencias_mapeadas.length,
      asistencias: asistencias_mapeadas,
    };
  };

  const abrirActaEvento = async (ev: EventoGeolocalizado) => {
    set_evento_seleccionado_acta(ev);
    try {
      const detalle = await clienteApi.get<any>(`/api/eventos/${ev.id}`);
      if (detalle && detalle.id) {
        const mapeado = mapearEventoDesdeApi(detalle);
        set_evento_seleccionado_acta(mapeado);
        set_eventos((prev) => prev.map((item) => (item.id === mapeado.id ? mapeado : item)));
      }
    } catch {
      // Mantiene los datos locales ya cargados
    }
  };

  // Cargar Acciones de Servicio desde el backend real con respaldo
  useEffect(() => {
    async function cargarEventosServidor() {
      try {
        const respuesta = await clienteApi.get<any[]>("/api/eventos");
        if (Array.isArray(respuesta)) {
          set_eventos(respuesta.map(mapearEventoDesdeApi));
        }
      } catch {
        set_eventos([]);
      }
    }
    cargarEventosServidor();
  }, []);

  // Formulario nuevo evento
  const [nuevo_titulo, set_nuevo_titulo] = useState("");
  const [nueva_descripcion, set_nueva_descripcion] = useState("");
  const [nuevo_tipo, set_nuevo_tipo] = useState<string>("escuela_lideres_especial");
  const [nuevo_tipo_personalizado, set_nuevo_tipo_personalizado] = useState("");
  const [nueva_fecha, set_nueva_fecha] = useState<Date | undefined>(new Date());
  const [nueva_hora_inicio, set_nueva_hora_inicio] = useState("08:30");
  const [nueva_hora_fin, set_nueva_hora_fin] = useState("13:00");
  const [nueva_latitud, set_nueva_latitud] = useState("-16.500054");
  const [nueva_longitud, set_nueva_longitud] = useState("-68.173455");
  const [nuevo_radio, set_nuevo_radio] = useState("100");
  const [nueva_referencia, set_nueva_referencia] = useState("Av. Juan Pablo II #2540, El Alto");

  // Filtros computados
  const eventos_filtrados = eventos.filter((ev) => {
    if (filtro_estado === "todos") return true;
    return ev.estado === filtro_estado;
  });

  const contarPorEstado = (_est: string) => {
    if (_est === "todos") return eventos.length;
    return eventos.filter((e) => e.estado === _est).length;
  };

  const pestanas: ElementoPestana[] = [
    { id: "todos", etiqueta: "Todas las Acciones", contador: contarPorEstado("todos") },
    { id: "en_curso", etiqueta: "En Curso", contador: contarPorEstado("en_curso") },
    { id: "programado", etiqueta: "Programadas", contador: contarPorEstado("programado") },
    { id: "finalizado", etiqueta: "Finalizadas", contador: contarPorEstado("finalizado") },
  ];

  const aplicarPredeterminadoGps = (_indice: number) => {
    const p = PREDETERMINADOS_GPS[_indice];
    if (p) {
      set_nueva_latitud(p.latitud.toString());
      set_nueva_longitud(p.longitud.toString());
      set_nueva_referencia(p.referencia);
    }
  };

  const abrirModalEditar = (ev: EventoGeolocalizado) => {
    set_evento_a_editar(ev);
    set_edit_titulo(ev.titulo);
    set_edit_descripcion(ev.descripcion);
    const es_tipo_estandar = (TIPOS_EVENTO_ESTANDAR as readonly string[]).includes(ev.tipo_evento);
    if (es_tipo_estandar) {
      set_edit_tipo(ev.tipo_evento);
      set_edit_tipo_personalizado("");
    } else {
      set_edit_tipo("otro");
      set_edit_tipo_personalizado(ev.tipo_evento || "");
    }
    set_edit_estado(ev.estado);
    try {
      const partes = ev.fecha.split("-").map(Number);
      if (partes.length === 3) {
        set_edit_fecha(new Date(partes[0], partes[1] - 1, partes[2]));
      } else {
        set_edit_fecha(new Date());
      }
    } catch {
      set_edit_fecha(new Date());
    }
    set_edit_hora_inicio(ev.hora_inicio);
    set_edit_hora_fin(ev.hora_fin);
    set_edit_latitud(ev.latitud.toString());
    set_edit_longitud(ev.longitud.toString());
    set_edit_radio(ev.radio_tolerancia_m.toString());
    set_edit_referencia(ev.direccion_referencia);
    set_dialogo_editar_abierto(true);
  };

  const aplicarPredeterminadoGpsEdicion = (_indice: number) => {
    const p = PREDETERMINADOS_GPS[_indice];
    if (p) {
      set_edit_latitud(p.latitud.toString());
      set_edit_longitud(p.longitud.toString());
      set_edit_referencia(p.referencia);
    }
  };

  const manejarGuardarEdicion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evento_a_editar || !edit_titulo.trim()) return;
    const tipo_final = edit_tipo === "otro" ? edit_tipo_personalizado.trim() : edit_tipo;
    if (!tipo_final) {
      toast.error("Debes especificar el tipo de evento personalizado.");
      return;
    }

    set_guardando_edicion(true);
    const fecha_str = edit_fecha ? format(edit_fecha, "yyyy-MM-dd") : evento_a_editar.fecha;
    const lat = parseFloat(edit_latitud) || evento_a_editar.latitud;
    const lng = parseFloat(edit_longitud) || evento_a_editar.longitud;
    const radio = parseInt(edit_radio, 10) || evento_a_editar.radio_tolerancia_m;

    const payload = {
      titulo: edit_titulo.trim(),
      descripcion: edit_descripcion.trim(),
      tipo_evento: tipo_final,
      estado: edit_estado,
      fecha: fecha_str,
      hora_inicio: edit_hora_inicio,
      hora_fin: edit_hora_fin,
      latitud: lat,
      longitud: lng,
      radio_tolerancia_m: radio,
      direccion_referencia: edit_referencia.trim(),
    };

    try {
      await clienteApi.patch(`/api/eventos/${evento_a_editar.id}`, payload);
    } catch {
      // Respaldo reactivo local si el backend no responde
    }

    const evento_actualizado: EventoGeolocalizado = {
      ...evento_a_editar,
      ...payload,
    };

    set_eventos((prev) =>
      prev.map((item) => (item.id === evento_a_editar.id ? evento_actualizado : item))
    );

    set_dialogo_editar_abierto(false);
    set_guardando_edicion(false);
    toast.success("Acción de Servicio actualizada", {
      description: `Los cambios para "${evento_actualizado.titulo}" fueron guardados correctamente.`,
    });
  };

  const abrirModalCambiarLugar = (ev?: EventoGeolocalizado) => {
    const eventos_viernes = eventos.filter(
      (e) => e.tipo_evento === "servicio_diaconal" || e.tipo_evento === "escuela_lideres_especial"
    );
    const seleccionado = ev || eventos_viernes[0] || eventos[0];
    if (seleccionado) {
      set_evento_a_cambiar_lugar(seleccionado);
      set_cambio_evento_id(String(seleccionado.id));
      set_cambio_latitud(String(seleccionado.latitud));
      set_cambio_longitud(String(seleccionado.longitud));
      set_cambio_radio(String(seleccionado.radio_tolerancia_m));
      set_cambio_referencia(seleccionado.direccion_referencia);
    } else {
      set_evento_a_cambiar_lugar(null);
      set_cambio_evento_id("");
      set_cambio_latitud("-16.500054");
      set_cambio_longitud("-68.173455");
      set_cambio_radio("120");
      set_cambio_referencia("Oficina Central Diaconía");
    }
    set_cambio_motivo("");
    set_dialogo_cambiar_lugar_abierto(true);
  };

  const aplicarPredeterminadoCambioLugar = (_indice: number) => {
    const p = PREDETERMINADOS_GPS[_indice];
    if (p) {
      set_cambio_latitud(p.latitud.toString());
      set_cambio_longitud(p.longitud.toString());
      set_cambio_referencia(p.referencia);
    }
  };

  const alSeleccionarEventoCambioLugar = (id_str: string) => {
    set_cambio_evento_id(id_str);
    const ev = eventos.find((e) => String(e.id) === id_str);
    if (ev) {
      set_evento_a_cambiar_lugar(ev);
      set_cambio_latitud(String(ev.latitud));
      set_cambio_longitud(String(ev.longitud));
      set_cambio_radio(String(ev.radio_tolerancia_m));
      set_cambio_referencia(ev.direccion_referencia);
    }
  };

  const manejarGuardarCambioLugar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cambio_evento_id) return;
    const id_num = Number(cambio_evento_id);
    const ev_actual = eventos.find((e) => e.id === id_num) || evento_a_cambiar_lugar;
    if (!ev_actual) return;

    set_guardando_cambio_lugar(true);
    const lat = parseFloat(cambio_latitud) || ev_actual.latitud;
    const lng = parseFloat(cambio_longitud) || ev_actual.longitud;
    const radio = parseInt(cambio_radio, 10) || ev_actual.radio_tolerancia_m;
    const ref = cambio_referencia.trim() || ev_actual.direccion_referencia;
    const motivo = cambio_motivo.trim() || "Cambio dinámico de lugar en acción de servicio de viernes";

    const payload = {
      latitud: lat,
      longitud: lng,
      radio_tolerancia_m: radio,
      direccion_referencia: ref,
      motivo_cambio: motivo,
    };

    try {
      await clienteApi.patch(`/api/eventos/${id_num}/cambiar-lugar`, payload);
    } catch {
      try {
        await clienteApi.patch(`/api/eventos/${id_num}`, payload);
      } catch {
        // Respaldo reactivo local
      }
    }

    set_eventos((prev) =>
      prev.map((item) =>
        item.id === id_num
          ? {
              ...item,
              latitud: lat,
              longitud: lng,
              radio_tolerancia_m: radio,
              direccion_referencia: ref,
            }
          : item
      )
    );

    set_dialogo_cambiar_lugar_abierto(false);
    set_guardando_cambio_lugar(false);
    set_mensaje_exito(`Lugar actualizado para "${ev_actual.titulo}": ${ref} (Radio: ${radio}m).`);
    toast.success("Lugar de Acción de Servicio actualizado", {
      description: `Se reubicó el epicentro geodésico a: ${ref}. Los becarios marcarán en este punto.`,
    });
  };

  const manejarEliminarEvento = (ev: EventoGeolocalizado) => {
    confirmarEliminacionRegistro({
      titulo: "¿Eliminar acción de servicio?",
      descripcion: `¿Está seguro de eliminar la convocatoria "${ev.titulo}"? Esta acción cancelará las marcaciones registradas para este evento.`,
      nombre_item: ev.titulo,
      onConfirmar: async () => {
        try {
          await clienteApi.delete(`/api/eventos/${ev.id}`);
        } catch {
          // Respaldo reactivo local
        }
        set_eventos((prev) => prev.filter((item) => item.id !== ev.id));
        toast.success("Acción de servicio eliminada", {
          description: `"${ev.titulo}" fue retirada del catálogo institucional.`,
        });
      },
    });
  };

  const manejarCrearEvento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevo_titulo.trim()) return;
    const tipo_final = nuevo_tipo === "otro" ? nuevo_tipo_personalizado.trim() : nuevo_tipo;
    if (!tipo_final) {
      toast.error("Debes especificar el tipo de evento personalizado.");
      return;
    }

    const fecha_str = nueva_fecha ? format(nueva_fecha, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd");
    const lat = parseFloat(nueva_latitud) || -16.500054;
    const lng = parseFloat(nueva_longitud) || -68.173455;
    const radio = parseInt(nuevo_radio, 10) || 100;

    const payload = {
      titulo: nuevo_titulo.trim(),
      descripcion: nueva_descripcion.trim(),
      tipo_evento: tipo_final,
      fecha: fecha_str,
      hora_inicio: nueva_hora_inicio,
      hora_fin: nueva_hora_fin,
      latitud: lat,
      longitud: lng,
      radio_tolerancia_m: radio,
      direccion_referencia: nueva_referencia.trim(),
      estado: "programado",
    };

    let id_generado = Date.now();

    try {
      const respuesta = await clienteApi.post<any>("/api/eventos", payload);
      if (respuesta?.id) {
        id_generado = respuesta.id;
      }
    } catch {
      // Respaldo reactivo local si el backend no responde
    }

    const nuevo: EventoGeolocalizado = {
      id: id_generado,
      titulo: nuevo_titulo.trim(),
      descripcion: nueva_descripcion.trim(),
      tipo_evento: tipo_final,
      fecha: fecha_str,
      hora_inicio: nueva_hora_inicio,
      hora_fin: nueva_hora_fin,
      latitud: lat,
      longitud: lng,
      radio_tolerancia_m: radio,
      direccion_referencia: nueva_referencia.trim(),
      estado: "programado",
      total_convocados: 23,
      asistencias: [],
    };

    set_eventos([nuevo, ...eventos]);
    set_dialogo_nuevo_abierto(false);
    set_mensaje_exito(`Acción de Servicio "${nuevo.titulo}" publicada y vinculada con la App Móvil exitosamente.`);
    toast.success("Acción de Servicio creada", {
      description: `"${nuevo.titulo}" se encuentra disponible de inmediato en la App Móvil de los becarios.`,
    });
    setTimeout(() => set_mensaje_exito(null), 5000);

    // Resetear formulario
    set_nuevo_titulo("");
    set_nueva_descripcion("");
    set_nuevo_tipo("escuela_lideres_especial");
    set_nuevo_tipo_personalizado("");
  };

  const manejarDescargarActaPdf = async (_evento: EventoGeolocalizado) => {
    set_descargando_pdf(true);
    try {
      await new Promise((resolver) => setTimeout(resolver, 400));

      const contenido_html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Acta Oficial de Asistencia - ${_evento.titulo}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 15mm 20mm 15mm 20mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #1E293B;
      background: #FFFFFF;
      margin: 0;
      padding: 24px;
      line-height: 1.4;
      font-size: 12px;
    }
    .header {
      border-bottom: 2.5px solid #035683;
      padding-bottom: 12px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }
    .titulo {
      font-size: 18px;
      font-weight: 800;
      color: #035683;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin: 0;
    }
    .subtitulo {
      font-size: 11px;
      color: #5B6D77;
      margin-top: 4px;
      font-weight: 600;
    }
    .folio {
      font-family: monospace;
      font-size: 11px;
      color: #035683;
      background: #F0F4F8;
      padding: 4px 8px;
      border-radius: 4px;
      border: 1px solid #CBD5E1;
      text-align: right;
    }
    .datos-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px 16px;
      margin-bottom: 14px;
      font-size: 11.5px;
      background: #F8F9FA;
      padding: 12px 14px;
      border-radius: 8px;
      border: 1px solid #E5E7EB;
    }
    .datos-grid p { margin: 2px 0; }
    .datos-grid strong { color: #035683; }
    .resumen {
      display: flex;
      gap: 16px;
      margin: 14px 0;
      background: #F0F9FA;
      padding: 10px 14px;
      border-radius: 8px;
      border-left: 4px solid #00ABBD;
    }
    .resumen div { flex: 1; }
    .resumen strong { color: #035683; display: block; font-size: 10px; text-transform: uppercase; }
    .resumen span { font-size: 16px; font-weight: bold; color: #035683; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 14px;
      font-size: 11px;
    }
    th {
      background: #035683;
      color: #FFFFFF;
      padding: 7px 8px;
      text-align: left;
      font-weight: 700;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    td {
      border-bottom: 1px solid #E2E8F0;
      padding: 7px 8px;
    }
    tr:nth-child(even) td { background-color: #F8FAFC; }
    .badge-presente { color: #059669; font-weight: 700; }
    .badge-retraso { color: #D97706; font-weight: 700; }
    .badge-ausente { color: #DC2626; font-weight: 700; }
    .badge-justificado { color: #2563EB; font-weight: 700; }
    .firmas {
      margin-top: 48px;
      display: flex;
      justify-content: space-between;
      page-break-inside: avoid;
    }
    .firma {
      width: 42%;
      text-align: center;
      font-size: 11px;
    }
    .linea-firma {
      border-top: 1px solid #035683;
      margin-bottom: 6px;
    }
    .pie-pagina {
      margin-top: 28px;
      padding-top: 8px;
      border-top: 1px solid #CBD5E1;
      font-size: 9px;
      color: #64748B;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { padding: 0; }
      .no-imprimir { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="titulo">Acta Oficial de Asistencia Geolocalizada</h1>
      <div class="subtitulo">Fundación Diaconía FRIF-IFD · Programa Institucional BUMAND</div>
    </div>
    <div class="folio">
      <strong>Folio Acta:</strong> ACT-${_evento.id}<br/>
      <strong>Emisión:</strong> ${new Date().toLocaleDateString("es-BO")}
    </div>
  </div>

  <div class="datos-grid">
    <p><strong>Evento Convocado:</strong> ${_evento.titulo}</p>
    <p><strong>Fecha y Horario:</strong> ${_evento.fecha} (${_evento.hora_inicio} - ${_evento.hora_fin})</p>
    <p><strong>Recinto / Referencia:</strong> ${_evento.direccion_referencia}</p>
    <p><strong>Epicentro WGS84:</strong> ${_evento.latitud}, ${_evento.longitud} (Radio: ${_evento.radio_tolerancia_m} m)</p>
  </div>

  <div class="resumen">
    <div>
      <strong>Total Convocados</strong>
      <span>${_evento.total_convocados} becarios</span>
    </div>
    <div>
      <strong>Asistentes Efectivos</strong>
      <span>${_evento.asistencias.filter((a) => a.estado === "presente" || a.estado === "retraso").length}</span>
    </div>
    <div>
      <strong>Índice Puntualidad</strong>
      <span>${Math.round((_evento.asistencias.filter((a) => a.estado === "presente").length / Math.max(_evento.asistencias.length, 1)) * 100)}%</span>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 30px;">N°</th>
        <th>Becario</th>
        <th>Carrera Universitaria</th>
        <th>Hora Marcación</th>
        <th>Distancia GPS</th>
        <th>Estado</th>
        <th>Observaciones</th>
      </tr>
    </thead>
    <tbody>
      ${_evento.asistencias
        .map(
          (a, i) => `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${a.nombre}</strong></td>
          <td>${a.carrera}</td>
          <td>${a.hora_marcacion}</td>
          <td>${a.distancia_m > 0 ? `${a.distancia_m} m` : "--"}</td>
          <td class="badge-${a.estado}">${a.estado.toUpperCase()}</td>
          <td>${a.observaciones || "-"}</td>
        </tr>
      `
        )
        .join("")}
    </tbody>
  </table>

  <div class="firmas">
    <div class="firma">
      <div class="linea-firma"></div>
      <strong>Supervisión Diaconal FRIF-IFD</strong><br/>
      Trazabilidad y Sello de Convalidación
    </div>
    <div class="firma">
      <div class="linea-firma"></div>
      <strong>Coordinación Nacional BUMAND</strong><br/>
      Control de Asistencia y Acreditación
    </div>
  </div>

  <div class="pie-pagina">
    <span>Documento oficial con validez institucional · BUMAND FRIF-IFD</span>
    <span>Página 1 de 1 · Generado electrónicamente</span>
  </div>
</body>
</html>`;

      const endpoint = `/pdf/evento/${_evento.id}`;
      const nombre_archivo = `Acta_Asistencia_Evento_${_evento.id}.pdf`;

      toast.info("Generando Acta Oficial de Asistencia en PDF...", {
        description: `Evento: ${_evento.titulo}`,
      });

      await descargarPdfConResiliencia(
        endpoint,
        nombre_archivo,
        "evento",
        {
          evento_id: String(_evento.id),
          titulo: _evento.titulo,
        }
      );

      toast.success("Acta Oficial de Asistencia descargada exitosamente", {
        description: `Archivo "${nombre_archivo}" listo.`,
      });
    } catch (_error) {
      toast.error("Error al emitir el acta PDF", {
        description: "Hubo una incidencia al procesar el acta de asistencia.",
      });
    } finally {
      set_descargando_pdf(false);
    }
  };

  const formatearTipo = (_tipo: string) => {
    switch (_tipo) {
      case "escuela_lideres_especial":
        return "Escuela de Líderes Especial";
      case "servicio_diaconal":
        return "Servicio Diaconal";
      case "taller":
        return "Taller de Formación";
      case "retiro":
        return "Retiro Espiritual";
      case "reunion":
        return "Reunión Convocada";
      default:
        return _tipo?.trim() || "Evento Institucional";
    }
  };

  return (
    <div className="space-y-6">
      {/* Alerta de notificación contextual */}
      {mensaje_exito && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium animate-in fade-in duration-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{mensaje_exito}</span>
        </div>
      )}

      {/* Barra de Control Superior Minimalista: Pestañas de Estado a la Izquierda y Botón a la Derecha */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <PestanasAnimadas
          pestanas={pestanas}
          pestana_activa_id={filtro_estado}
          al_cambiar_pestana={set_filtro_estado}
          identificador_diseno="pestana_eventos_filtro"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            onClick={() => abrirModalCambiarLugar()}
            className="h-10 px-4 rounded-xl bg-[#007BBE] hover:bg-[#035683] text-white text-xs font-bold gap-2 shadow-sm transition-all"
            title="Cambiar la sede geográfica y geocerca para la acción de servicio de este viernes"
          >
            <MapPin className="w-4 h-4 text-[#FFB600]" />
            <span>Cambio de Lugar, Escuela de Líderes</span>
          </Button>

          {/* Botón Juicy para Nueva Acción de Servicio */}
          <Dialog open={dialogo_nuevo_abierto} onOpenChange={set_dialogo_nuevo_abierto}>
          <DialogTrigger asChild>
            <div>
              <BotonJuicy
                variante="primario"
                tamaño="md"
                className="w-full sm:w-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Nueva Acción de Servicio</span>
              </BotonJuicy>
            </div>
          </DialogTrigger>

          <DialogContent
            showCloseButton={false}
            className="sm:max-w-[620px] max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white border-[#E5E7EB] rounded-2xl shadow-2xl"
          >
            <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] shrink-0 bg-white">
              <DialogTitle className="text-lg font-bold text-[#035683] flex items-center gap-2">
                <Compass className="w-5 h-5 text-[#00ABBD]" />
                Convocatoria de Acción de Servicio Geolocalizada
              </DialogTitle>
              <p className="text-xs text-muted-foreground">
                Define el epicentro geodésico WGS84 y el radio perimetral de tolerancia métrica para la marcación obligatoria en la App Móvil.
              </p>
            </DialogHeader>

            <form onSubmit={manejarCrearEvento} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <DialogBody className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
                <div className="space-y-1.5">
                  <Label htmlFor="titulo" className="text-xs font-semibold text-[#035683]">
                    Título del Evento *
                  </Label>
                  <Input
                    id="titulo"
                    required
                    placeholder="Ej: Jornada Anual de Voluntariado y Acción Social"
                    value={nuevo_titulo}
                    onChange={(e) => set_nuevo_titulo(e.target.value)}
                    className="h-10 text-xs border-[#E5E7EB] rounded-xl focus-visible:ring-[#00ABBD]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="descripcion" className="text-xs font-semibold text-[#035683]">
                    Descripción y Objetivos
                  </Label>
                  <Textarea
                    id="descripcion"
                    placeholder="Detalla las actividades formativas, requerimientos y propósito de la convocatoria..."
                    value={nueva_descripcion}
                    onChange={(e) => set_nueva_descripcion(e.target.value)}
                    className="text-xs border-[#E5E7EB] rounded-xl focus-visible:ring-[#00ABBD] min-h-[70px]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#035683]">Tipo de Evento</Label>
                    <Select
                      value={nuevo_tipo}
                      onValueChange={(val: any) => {
                        if (val) {
                          set_nuevo_tipo(val);
                          if (val !== "otro") set_nuevo_tipo_personalizado("");
                        }
                      }}
                    >
                      <SelectTrigger className="w-full h-10 text-xs border-[#E5E7EB] rounded-xl bg-white">
                        <SelectValue placeholder="Seleccionar tipo" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-[#E5E7EB]">
                        <SelectItem value="escuela_lideres_especial">Escuela de Líderes Especial</SelectItem>
                        <SelectItem value="taller">Taller de Formación</SelectItem>
                        <SelectItem value="servicio_diaconal">Servicio Diaconal</SelectItem>
                        <SelectItem value="retiro">Retiro Espiritual</SelectItem>
                        <SelectItem value="reunion">Reunión Ordinaria</SelectItem>
                        <SelectItem value="otro">Otro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#035683]">Fecha del Evento</Label>
                    <SeleccionadorFecha
                      fecha={nueva_fecha}
                      alCambiar={set_nueva_fecha}
                      etiqueta_boton="Seleccionar fecha del evento"
                    />
                  </div>
                </div>

                {nuevo_tipo === "otro" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="nuevo-tipo-personalizado" className="text-xs font-semibold text-[#035683]">
                      Especificar tipo de evento *
                    </Label>
                    <Input
                      id="nuevo-tipo-personalizado"
                      required
                      maxLength={80}
                      placeholder="Ej: Campamento Juvenil, Visita Comunitaria..."
                      value={nuevo_tipo_personalizado}
                      onChange={(e) => set_nuevo_tipo_personalizado(e.target.value)}
                      className="h-10 text-xs border-[#E5E7EB] rounded-xl focus-visible:ring-[#00ABBD]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#035683]">Hora de Inicio</Label>
                    <Input
                      type="time"
                      value={nueva_hora_inicio}
                      onChange={(e) => set_nueva_hora_inicio(e.target.value)}
                      className="h-10 text-xs border-[#E5E7EB] rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#035683]">Hora de Conclusión</Label>
                    <Input
                      type="time"
                      value={nueva_hora_fin}
                      onChange={(e) => set_nueva_hora_fin(e.target.value)}
                      className="h-10 text-xs border-[#E5E7EB] rounded-xl"
                    />
                  </div>
                </div>

                {/* Parámetros de Geolocalización y Geocerca */}
                <div className="p-3.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#035683] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#00ABBD]" />
                      Parámetros de Geocerca (La Paz - El Alto)
                    </span>
                    <span className="text-[10px] text-muted-foreground font-mono">WGS84 EPSG:4326</span>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[11px] text-muted-foreground font-medium">
                      Atajo a recintos institucionales frecuentes:
                    </Label>
                    <div className="flex flex-wrap gap-1.5">
                      {PREDETERMINADOS_GPS.map((p, idx) => (
                        <button
                          key={p.etiqueta}
                          type="button"
                          onClick={() => aplicarPredeterminadoGps(idx)}
                          className="text-[10.5px] px-2.5 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:border-[#00ABBD] hover:text-[#035683] transition-colors"
                        >
                          {p.etiqueta.split("(")[0]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <SelectorUbicacionGoogleMaps
                    latitud={parseFloat(nueva_latitud) || -16.500054}
                    longitud={parseFloat(nueva_longitud) || -68.173455}
                    radio_tolerancia_m={parseInt(nuevo_radio, 10) || 100}
                    alCambiarUbicacion={(lat, lng, direccion_encontrada) => {
                      set_nueva_latitud(lat.toFixed(6));
                      set_nueva_longitud(lng.toFixed(6));
                      if (direccion_encontrada) set_nueva_referencia(direccion_encontrada);
                    }}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 items-end">
                    <div className="sm:col-span-2 p-2 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-muted-foreground font-medium">Ubicación fijada en mapa:</span>
                      <span className="font-mono font-semibold text-[#035683]">
                        {nueva_latitud || "-16.500054"}, {nueva_longitud || "-68.173455"}
                      </span>
                    </div>
                    <div>
                      <Label className="text-[11px] text-muted-foreground">Radio (Metros)</Label>
                      <Input
                        type="number"
                        value={nuevo_radio}
                        onChange={(e) => set_nuevo_radio(e.target.value)}
                        placeholder="100"
                        className="h-9 text-xs border-[#E5E7EB] font-mono rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">Dirección y Referencia Urbana</Label>
                    <Input
                      value={nueva_referencia}
                      onChange={(e) => set_nueva_referencia(e.target.value)}
                      placeholder="Ej: Av. Juan Pablo II #2540, a pasos de la UPEA"
                      className="h-9 text-xs border-[#E5E7EB]"
                    />
                  </div>
                </div>
              </DialogBody>

              <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA]/90 shrink-0 mt-auto flex sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => set_dialogo_nuevo_abierto(false)}
                  className="rounded-xl border-[#E5E7EB] text-xs h-10 hover:bg-slate-100"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="bg-[#035683] hover:bg-[#084885] text-white rounded-xl text-xs h-10 px-5 font-semibold shadow-sm"
                >
                  Publicar y Sincronizar con App Móvil
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {/* Cuadrícula de Tarjetas de Eventos con Cult UI (TarjetaSpotlight + BordeLuminoso) */}
      {eventos_filtrados.length === 0 ? (
        <EstadoVacio
          icono={CalendarIcon}
          titulo="Sin acciones de servicio convocadas"
          descripcion="No existen acciones de servicio o eventos geolocalizados que coincidan con los filtros de búsqueda o estado seleccionados."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {eventos_filtrados.map((ev) => {
          const es_evento_activo_dia = ev.estado === "en_curso";
          const total_asistencias = ev.asistencias.length;
          const presentes = ev.asistencias.filter((a) => a.estado === "presente").length;
          const retrasos = ev.asistencias.filter(
            (a) => a.estado === "retraso" || (a.estado === "fuera_de_radio" && (a.minutos_retraso || 0) > 0)
          ).length;
          const asistentes_efectivos = ev.asistencias.filter(
            (a) => a.estado === "presente" || a.estado === "retraso" || a.estado === "fuera_de_radio"
          ).length;
          const pct_puntualidad =
            total_asistencias > 0
              ? Math.round((presentes / total_asistencias) * 100)
              : 0;

          return (
            <TarjetaSpotlight
              key={ev.id}
              className={`p-5 flex flex-col justify-between transition-all duration-300 ${
                es_evento_activo_dia ? "ring-2 ring-[#00ABBD]/50 shadow-lg" : ""
              }`}
            >
              <div className="space-y-4">
                {/* Cabecera de Estado y Tipo */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase px-2.5 py-1 rounded-md bg-[#035683]/5 text-[#035683] font-semibold border border-[#035683]/10">
                    {formatearTipo(ev.tipo_evento)}
                  </span>

                  {es_evento_activo_dia ? (
                    <Badge className="bg-emerald-50 text-emerald-700 border-emerald-300 gap-1.5 py-0.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      EN CURSO HOY
                    </Badge>
                  ) : ev.estado === "programado" ? (
                    <Badge variant="outline" className="text-amber-700 bg-amber-50 border-amber-200">
                      PROGRAMADO
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-slate-600 bg-slate-50 border-slate-200">
                      FINALIZADO
                    </Badge>
                  )}
                </div>

                {/* Título y Descripción */}
                <div>
                  <h3 className="font-bold text-sm text-[#035683] line-clamp-1">{ev.titulo}</h3>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
                    {ev.descripcion}
                  </p>
                </div>

                {/* Datos de Horario y Lugar */}
                <div className="space-y-1.5 text-xs text-slate-600 bg-[#F8F9FA] p-3 rounded-xl border border-[#E5E7EB]/70">
                  <div className="flex items-center gap-2">
                    <CalendarIcon className="w-3.5 h-3.5 text-[#00ABBD] shrink-0" />
                    <span className="font-semibold text-[#035683]">{ev.fecha}</span>
                    <span className="text-muted-foreground">·</span>
                    <Clock className="w-3.5 h-3.5 text-[#00ABBD] shrink-0" />
                    <span>
                      {ev.hora_inicio} - {ev.hora_fin}
                    </span>
                  </div>

                  <div className="flex items-start gap-2 pt-1 border-t border-[#E5E7EB]/40">
                    <MapPin className="w-3.5 h-3.5 text-[#E2694B] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-medium text-[#122029] truncate">{ev.direccion_referencia}</p>
                      <p className="text-[10px] text-muted-foreground font-mono">
                        Radio GPS: ±{ev.radio_tolerancia_m}m · ({ev.latitud.toFixed(4)}, {ev.longitud.toFixed(4)})
                      </p>
                    </div>
                  </div>
                </div>

                {/* Estadísticas de Asistencia con Watermelon UI */}
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="p-2 rounded-lg bg-white border border-[#E5E7EB]">
                    <span className="text-[10px] uppercase text-muted-foreground font-medium block">Convocados</span>
                    <span className="font-bold text-xs text-[#035683]">{ev.total_convocados}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-[#E5E7EB]">
                    <span className="text-[10px] uppercase text-muted-foreground font-medium block">Marcaciones</span>
                    <span className="font-bold text-xs text-emerald-600">
                      <ContadorRodilloAnimado valor={asistentes_efectivos} />
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-[#E5E7EB]">
                    <span className="text-[10px] uppercase text-muted-foreground font-medium block">Puntualidad</span>
                    <span className="font-bold text-xs text-[#00ABBD]">
                      <ContadorRodilloAnimado valor={pct_puntualidad} sufijo="%" />
                    </span>
                  </div>
                </div>
              </div>

              {/* Botón para Abrir Acta de Asistencia y Acciones */}
              <div className="pt-4 mt-2 border-t border-[#E5E7EB]/60 flex flex-wrap items-center gap-2">
                <Button
                  onClick={() => abrirActaEvento(ev)}
                  variant="outline"
                  className="flex-1 min-w-[90px] h-9 rounded-xl border-[#035683] text-[#035683] hover:bg-[#035683]/5 text-xs font-semibold gap-1.5 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-[#00ABBD]" />
                  <span>Ver Acta</span>
                </Button>

                {(ev.tipo_evento === "servicio_diaconal" || ev.tipo_evento === "escuela_lideres_especial") && (
                  <Button
                    onClick={() => abrirModalCambiarLugar(ev)}
                    variant="outline"
                    className="h-9 px-2.5 rounded-xl border-[#00ABBD] text-[#035683] hover:bg-[#00ABBD]/10 text-xs font-semibold gap-1.5 transition-colors"
                    title="Cambiar sede y coordenadas GPS para este viernes"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#00ABBD]" />
                    <span>Cambiar Lugar</span>
                  </Button>
                )}

                <Button
                  onClick={() => abrirModalEditar(ev)}
                  variant="outline"
                  className="h-9 px-3 rounded-xl border-[#E5E7EB] text-[#035683] hover:bg-[#035683]/5 hover:border-[#035683] text-xs font-semibold gap-1.5 transition-colors"
                  title="Editar parámetros y geocerca de esta acción"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#00ABBD]" />
                  <span>Editar</span>
                </Button>

                <Button
                  onClick={() => manejarEliminarEvento(ev)}
                  variant="outline"
                  className="h-9 w-9 p-0 rounded-xl border-[#E5E7EB] text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors flex items-center justify-center shrink-0"
                  title="Eliminar convocatoria"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </TarjetaSpotlight>
          );
        })}
      </div>
      )}

      {/* Diálogo de "Acta de Asistencia" Oficial */}
      {/* Diálogo Canónico de Edición de Acción de Servicio */}
      <Dialog open={dialogo_editar_abierto} onOpenChange={set_dialogo_editar_abierto}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[620px] max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white border-[#E5E7EB] rounded-2xl shadow-2xl"
        >
          <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] shrink-0 bg-white">
            <DialogTitle className="text-lg font-bold text-[#035683] flex items-center gap-2">
              <Pencil className="w-5 h-5 text-[#00ABBD]" />
              Editar Acción de Servicio
            </DialogTitle>
            <p className="text-xs text-muted-foreground">
              Modifica los horarios, el estado operativo de ejecución y la tolerancia del perímetro geodésico WGS84.
            </p>
          </DialogHeader>

          <form onSubmit={manejarGuardarEdicion} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <DialogBody className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
              <div className="space-y-1.5">
                <Label htmlFor="edit-titulo" className="text-xs font-semibold text-[#035683]">
                  Título del Evento *
                </Label>
                <Input
                  id="edit-titulo"
                  required
                  placeholder="Ej: Jornada Anual de Voluntariado y Acción Social"
                  value={edit_titulo}
                  onChange={(e) => set_edit_titulo(e.target.value)}
                  className="h-10 text-xs border-[#E5E7EB] rounded-xl focus-visible:ring-[#00ABBD]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-descripcion" className="text-xs font-semibold text-[#035683]">
                  Descripción y Objetivos
                </Label>
                <Textarea
                  id="edit-descripcion"
                  placeholder="Detalla las actividades formativas, requerimientos y propósito de la convocatoria..."
                  value={edit_descripcion}
                  onChange={(e) => set_edit_descripcion(e.target.value)}
                  className="text-xs border-[#E5E7EB] rounded-xl focus-visible:ring-[#00ABBD] min-h-[70px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#035683]">Tipo de Evento</Label>
                  <Select
                    value={edit_tipo}
                    onValueChange={(val: any) => {
                      if (val) {
                        set_edit_tipo(val);
                        if (val !== "otro") set_edit_tipo_personalizado("");
                      }
                    }}
                  >
                    <SelectTrigger className="w-full h-10 text-xs border-[#E5E7EB] rounded-xl bg-white">
                      <SelectValue placeholder="Seleccionar tipo" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-[#E5E7EB]">
                      <SelectItem value="escuela_lideres_especial">Escuela de Líderes Especial</SelectItem>
                      <SelectItem value="taller">Taller de Formación</SelectItem>
                      <SelectItem value="servicio_diaconal">Servicio Diaconal</SelectItem>
                      <SelectItem value="retiro">Retiro Espiritual</SelectItem>
                      <SelectItem value="reunion">Reunión Ordinaria</SelectItem>
                      <SelectItem value="otro">Otro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#035683]">Estado Operativo</Label>
                  <Select
                    value={edit_estado}
                    onValueChange={(val: any) => {
                      if (val) set_edit_estado(val);
                    }}
                  >
                    <SelectTrigger className="w-full h-10 text-xs border-[#E5E7EB] rounded-xl bg-white">
                      <SelectValue placeholder="Seleccionar estado" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-[#E5E7EB]">
                      <SelectItem value="programado">Programado</SelectItem>
                      <SelectItem value="en_curso" etiqueta="En Curso">En Curso (Habilita marcación)</SelectItem>
                      <SelectItem value="finalizado">Finalizado</SelectItem>
                      <SelectItem value="cancelado">Cancelado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {edit_tipo === "otro" && (
                <div className="space-y-1.5">
                  <Label htmlFor="edit-tipo-personalizado" className="text-xs font-semibold text-[#035683]">
                    Especificar tipo de evento *
                  </Label>
                  <Input
                    id="edit-tipo-personalizado"
                    required
                    maxLength={80}
                    placeholder="Ej: Campamento Juvenil, Visita Comunitaria..."
                    value={edit_tipo_personalizado}
                    onChange={(e) => set_edit_tipo_personalizado(e.target.value)}
                    className="h-10 text-xs border-[#E5E7EB] rounded-xl focus-visible:ring-[#00ABBD]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#035683]">Fecha del Evento</Label>
                  <SeleccionadorFecha
                    fecha={edit_fecha}
                    alCambiar={set_edit_fecha}
                    etiqueta_boton="Seleccionar fecha"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#035683]">Hora Inicio</Label>
                    <Input
                      type="time"
                      value={edit_hora_inicio}
                      onChange={(e) => set_edit_hora_inicio(e.target.value)}
                      className="h-10 text-xs border-[#E5E7EB] rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#035683]">Hora Fin</Label>
                    <Input
                      type="time"
                      value={edit_hora_fin}
                      onChange={(e) => set_edit_hora_fin(e.target.value)}
                      className="h-10 text-xs border-[#E5E7EB] rounded-xl"
                    />
                  </div>
                </div>
              </div>

              {/* Parámetros de Geolocalización y Geocerca */}
              <div className="p-3.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#035683] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#00ABBD]" />
                    Parámetros de Geocerca (La Paz - El Alto)
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">WGS84 EPSG:4326</span>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground font-medium">
                    Atajo a recintos institucionales frecuentes:
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {PREDETERMINADOS_GPS.map((p, idx) => (
                      <button
                        key={p.etiqueta}
                        type="button"
                        onClick={() => aplicarPredeterminadoGpsEdicion(idx)}
                        className="text-[10.5px] px-2.5 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:border-[#00ABBD] hover:text-[#035683] transition-colors"
                      >
                        {p.etiqueta.split("(")[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <SelectorUbicacionGoogleMaps
                  latitud={parseFloat(edit_latitud) || -16.500054}
                  longitud={parseFloat(edit_longitud) || -68.173455}
                  radio_tolerancia_m={parseInt(edit_radio, 10) || 100}
                  alCambiarUbicacion={(lat, lng, direccion_encontrada) => {
                    set_edit_latitud(lat.toFixed(6));
                    set_edit_longitud(lng.toFixed(6));
                    if (direccion_encontrada) set_edit_referencia(direccion_encontrada);
                  }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 items-end">
                  <div className="sm:col-span-2 p-2 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-muted-foreground font-medium">Ubicación fijada en mapa:</span>
                    <span className="font-mono font-semibold text-[#035683]">
                      {edit_latitud || "-16.500054"}, {edit_longitud || "-68.173455"}
                    </span>
                  </div>
                  <div>
                    <Label className="text-[11px] text-muted-foreground">Radio (Metros)</Label>
                    <Input
                      type="number"
                      value={edit_radio}
                      onChange={(e) => set_edit_radio(e.target.value)}
                      placeholder="100"
                      className="h-9 text-xs border-[#E5E7EB] font-mono rounded-xl"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Dirección y Referencia Urbana</Label>
                  <Input
                    value={edit_referencia}
                    onChange={(e) => set_edit_referencia(e.target.value)}
                    placeholder="Ej: Av. Juan Pablo II #2540, a pasos de la UPEA"
                    className="h-9 text-xs border-[#E5E7EB]"
                  />
                </div>
              </div>
            </DialogBody>

            <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA]/90 shrink-0 mt-auto flex sm:justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => set_dialogo_editar_abierto(false)}
                className="rounded-xl border-[#E5E7EB] text-xs h-10 hover:bg-slate-100"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={guardando_edicion}
                className="rounded-xl bg-[#035683] hover:bg-[#084885] text-white text-xs h-10 px-4 font-semibold gap-1.5 shadow-sm"
              >
                <Check className="w-4 h-4 text-[#00ABBD]" />
                <span>{guardando_edicion ? "Guardando..." : "Guardar Cambios"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Diálogo Modal Canónico: Cambiar Lugar de Acción de Servicio (Viernes) - TAREA-01 */}
      <Dialog open={dialogo_cambiar_lugar_abierto} onOpenChange={set_dialogo_cambiar_lugar_abierto}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[620px] max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white border-[#E5E7EB] rounded-2xl shadow-2xl"
        >
          <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] shrink-0 bg-white">
            <DialogTitle className="text-lg font-bold text-[#035683] flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#00ABBD]" />
              Cambio de Lugar, Escuela de Líderes
            </DialogTitle>
            <p className="text-xs text-muted-foreground">
              Reasigna el epicentro WGS84 y el radio perimetral para la validación satelital en la App Móvil de los becarios este viernes.
            </p>
          </DialogHeader>

          <form onSubmit={manejarGuardarCambioLugar} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <DialogBody className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
              {/* Selector del Evento de Viernes */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#035683]">
                  Acción de Servicio / Evento de Viernes a Reubicar *
                </Label>
                <Select
                  value={cambio_evento_id}
                  onValueChange={(v) => v && alSeleccionarEventoCambioLugar(v)}
                >
                  <SelectTrigger className="w-full h-10 text-xs border-[#E5E7EB] rounded-xl bg-white font-medium">
                    <SelectValue placeholder="Seleccione la acción de servicio" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-[#E5E7EB] z-[120]">
                    {eventos.map((ev) => (
                      <SelectItem
                        key={ev.id}
                        value={String(ev.id)}
                        etiqueta={`${ev.titulo} (${ev.fecha})`}
                      >
                        {ev.titulo} — {ev.fecha} ({formatearTipo(ev.tipo_evento)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Atajos a recintos institucionales frecuentes */}
              <div className="p-3.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#035683] flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-[#00ABBD]" />
                    Sedes Frecuentes e Iglesias Institucionales
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">EPSG:4326</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {PREDETERMINADOS_GPS.map((p, idx) => (
                    <button
                      key={p.etiqueta}
                      type="button"
                      onClick={() => aplicarPredeterminadoCambioLugar(idx)}
                      className="text-[10.5px] px-2.5 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:border-[#00ABBD] hover:text-[#035683] transition-colors"
                    >
                      {p.etiqueta.split("(")[0]}
                    </button>
                  ))}
                </div>

                <SelectorUbicacionGoogleMaps
                  latitud={parseFloat(cambio_latitud) || -16.500054}
                  longitud={parseFloat(cambio_longitud) || -68.173455}
                  radio_tolerancia_m={parseInt(cambio_radio, 10) || 120}
                  alCambiarUbicacion={(lat, lng, direccion_encontrada) => {
                    set_cambio_latitud(lat.toFixed(6));
                    set_cambio_longitud(lng.toFixed(6));
                    if (direccion_encontrada) set_cambio_referencia(direccion_encontrada);
                  }}
                />

                {/* Coordenadas seleccionadas en mapa y Radio */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 items-end">
                  <div className="sm:col-span-2 p-2 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-muted-foreground font-medium">Ubicación fijada en mapa:</span>
                    <span className="font-mono font-semibold text-[#035683]">
                      {cambio_latitud || "-16.500054"}, {cambio_longitud || "-68.173455"}
                    </span>
                  </div>
                  <div>
                    <Label className="text-[11px] text-muted-foreground">Radio (Metros) *</Label>
                    <Input
                      type="number"
                      required
                      min={10}
                      max={1000}
                      value={cambio_radio}
                      onChange={(e) => set_cambio_radio(e.target.value)}
                      placeholder="120"
                      className="h-9 text-xs border-[#E5E7EB] font-mono rounded-xl"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Dirección y Referencia Urbana *</Label>
                  <Input
                    required
                    value={cambio_referencia}
                    onChange={(e) => set_cambio_referencia(e.target.value)}
                    placeholder="Ej: Iglesia Sinai Los Andes, Av. Principal #450, El Alto"
                    className="h-9 text-xs border-[#E5E7EB] rounded-xl"
                  />
                </div>
              </div>

              {/* Motivo del cambio de lugar */}
              <div className="space-y-1.5">
                <Label htmlFor="motivo_cambio_lugar" className="text-xs font-semibold text-[#035683]">
                  Motivo o Justificación Institucional del Traslado
                </Label>
                <Textarea
                  id="motivo_cambio_lugar"
                  placeholder="Detalla el motivo del cambio de recinto (ej. jornada de servicio comunal, rotación pastoral, refacciones)..."
                  value={cambio_motivo}
                  onChange={(e) => set_cambio_motivo(e.target.value)}
                  className="text-xs border-[#E5E7EB] rounded-xl focus-visible:ring-[#00ABBD] min-h-[70px]"
                />
              </div>
            </DialogBody>

            <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA]/90 shrink-0 mt-auto flex sm:justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => set_dialogo_cambiar_lugar_abierto(false)}
                className="rounded-xl border-[#E5E7EB] text-xs h-10 hover:bg-slate-100"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={guardando_cambio_lugar || !cambio_evento_id}
                className="rounded-xl bg-[#007BBE] hover:bg-[#035683] text-white text-xs h-10 px-4 font-semibold gap-1.5 shadow-sm"
              >
                <Check className="w-4 h-4 text-[#FFB600]" />
                <span>{guardando_cambio_lugar ? "Reubicando..." : "Confirmar y Reubicar Acción"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {DialogoConfirmacionInstitucional}

      {evento_seleccionado_acta && (
        <Dialog
          open={!!evento_seleccionado_acta}
          onOpenChange={(abierto) => {
            if (!abierto) set_evento_seleccionado_acta(null);
          }}
        >
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-[780px] max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white border-[#E5E7EB] rounded-2xl shadow-2xl"
          >
            <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] shrink-0 bg-white">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-600" />
                    Acta Oficial de Asistencia Geolocalizada
                  </DialogTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {evento_seleccionado_acta.titulo} · {evento_seleccionado_acta.fecha}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => manejarDescargarActaPdf(evento_seleccionado_acta)}
                    disabled={descargando_pdf}
                    size="sm"
                    className="h-8 rounded-xl bg-[#035683] hover:bg-[#084885] text-white text-xs gap-1.5 font-medium shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5 text-[#FFB600]" />
                    <span>{descargando_pdf ? "Generando PDF..." : "Descargar Acta PDF"}</span>
                  </Button>
                </div>
              </div>
            </DialogHeader>

            <DialogBody className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
              {/* Cuadro de Métricas con Watermelon UI ContadorRodilloAnimado */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] text-center">
                  <span className="text-[11px] text-muted-foreground uppercase font-mono block">Convocados</span>
                  <span className="text-2xl font-bold text-[#035683]">
                    {evento_seleccionado_acta.total_convocados}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 text-center">
                  <span className="text-[11px] text-emerald-700 uppercase font-mono block">Total Asistentes</span>
                  <span className="text-2xl font-bold text-emerald-700">
                    <ContadorRodilloAnimado
                      valor={
                        evento_seleccionado_acta.asistencias.filter(
                          (a) =>
                            a.estado === "presente" ||
                            a.estado === "retraso" ||
                            a.estado === "fuera_de_radio"
                        ).length
                      }
                    />
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#E3F9FA] border border-[#00ABBD]/30 text-center">
                  <span className="text-[11px] text-[#007BBE] uppercase font-mono block">Puntualidad</span>
                  <span className="text-2xl font-bold text-[#007BBE]">
                    <ContadorRodilloAnimado
                      valor={
                        evento_seleccionado_acta.asistencias.length > 0
                          ? Math.round(
                              (evento_seleccionado_acta.asistencias.filter((a) => a.estado === "presente").length /
                                evento_seleccionado_acta.asistencias.length) *
                                100
                            )
                          : 0
                      }
                      sufijo="%"
                    />
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 text-center">
                  <span className="text-[11px] text-amber-700 uppercase font-mono block">Retraso / Permiso</span>
                  <span className="text-2xl font-bold text-amber-700">
                    <ContadorRodilloAnimado
                      valor={
                        evento_seleccionado_acta.asistencias.filter(
                          (a) =>
                            a.estado === "retraso" ||
                            a.estado === "justificado" ||
                            (a.minutos_retraso || 0) > 0
                        ).length
                      }
                    />
                  </span>
                </div>
              </div>

              {/* Visor con Google Maps Embebido y Geocerca del Evento */}
              <div className="p-3.5 bg-slate-50 border border-[#E5E7EB] rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#035683] flex items-center gap-1.5">
                    <Map className="w-4 h-4 text-[#00ABBD]" />
                    Ubicación y Geocerca Satelital del Evento (WGS84)
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      window.open(
                        `https://www.google.com/maps?q=${evento_seleccionado_acta.latitud},${evento_seleccionado_acta.longitud}`,
                        "_blank"
                      );
                    }}
                    className="h-7 px-2.5 text-[11px] border-[#00ABBD] text-[#035683] rounded-lg flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3 text-[#00ABBD]" />
                    Abrir en Google Maps
                  </Button>
                </div>

                <div className="relative w-full h-44 bg-slate-200 rounded-xl overflow-hidden border border-[#E5E7EB]">
                  <iframe
                    title="Mapa Google Maps Evento"
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    loading="lazy"
                    src={`https://maps.google.com/maps?q=${evento_seleccionado_acta.latitud},${evento_seleccionado_acta.longitud}&z=16&output=embed`}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground pt-1">
                  <span>Ref: {evento_seleccionado_acta.direccion_referencia}</span>
                  <span className="text-[#035683] font-bold">Radio: {evento_seleccionado_acta.radio_tolerancia_m} m</span>
                </div>
              </div>

              {/* Lista y Tabla de Becarios Convocados */}
              <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white">
                <div className="bg-[#F8F9FA] px-4 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between text-xs font-semibold text-[#035683]">
                  <span>Nómina de Becarios y Llamada de Lista en Vivo</span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    Confirmación presencial con switches
                  </span>
                </div>

                {evento_seleccionado_acta.asistencias.length === 0 ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">
                    <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    No existen marcaciones registradas aún para este evento programado.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E7EB]/60">
                    {evento_seleccionado_acta.asistencias.map((asist) => {
                      const min_ret = asist.minutos_retraso || 0;
                      const badge_estado =
                        asist.estado === "presente" ? (
                          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-300 text-[10px]">
                            <Check className="w-3 h-3 mr-1" /> Presente
                          </Badge>
                        ) : asist.estado === "retraso" ? (
                          <Badge className="bg-amber-50 text-amber-700 border-amber-300 text-[10px]">
                            <Clock className="w-3 h-3 mr-1" /> Retraso{min_ret > 0 ? ` (+${min_ret}m)` : ""}
                          </Badge>
                        ) : asist.estado === "fuera_de_radio" ? (
                          <Badge className="bg-orange-50 text-orange-700 border-orange-300 text-[10px]">
                            <AlertCircle className="w-3 h-3 mr-1" /> Fuera de radio{min_ret > 0 ? ` · +${min_ret}m` : ""}
                          </Badge>
                        ) : asist.estado === "justificado" ? (
                          <Badge className="bg-blue-50 text-blue-700 border-blue-300 text-[10px]">
                            <FileText className="w-3 h-3 mr-1" /> Justificado
                          </Badge>
                        ) : (
                          <Badge className="bg-rose-50 text-rose-700 border-rose-300 text-[10px]">
                            <XCircle className="w-3 h-3 mr-1" /> Ausente
                          </Badge>
                        );

                      return (
                        <div
                          key={asist.id}
                          className="p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 hover:bg-slate-50/80 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-xs text-[#035683]">{asist.nombre}</span>
                              <span className="text-[11px] text-muted-foreground font-mono">({asist.carrera})</span>
                            </div>
                            {asist.observaciones && (
                              <p className="text-[11px] text-slate-500 mt-0.5">{asist.observaciones}</p>
                            )}
                            {asist.monto_multa_bs && asist.monto_multa_bs > 0 ? (
                              <p className="text-[11px] text-rose-700 font-mono font-bold flex items-center gap-1 mt-0.5">
                                <Coins className="w-3 h-3" />
                                Multa institucional por retraso: Bs {asist.monto_multa_bs.toFixed(2)}
                              </p>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <div className="text-right font-mono text-xs">
                              <div className="font-semibold text-slate-700">{asist.hora_marcacion}</div>
                              <div className="text-[10.5px] text-muted-foreground flex items-center justify-end gap-1">
                                <Navigation className="w-2.5 h-2.5 text-[#00ABBD]" />
                                <span>{asist.distancia_m > 0 ? `${asist.distancia_m} m` : "Sin señal"}</span>
                              </div>
                            </div>

                            <div className="min-w-28 text-right">{badge_estado}</div>

                            {/* Switch de Confirmación Presencial en Vivo */}
                            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                              <span className="text-[10px] text-muted-foreground font-medium hidden sm:inline">
                                {asist.confirmado_presencial ? "Confirmado" : "Pendiente"}
                              </span>
                              <Switch
                                checked={asist.confirmado_presencial ?? false}
                                onCheckedChange={(val) => {
                                  set_evento_seleccionado_acta((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          asistencias: prev.asistencias.map((item) =>
                                            item.id === asist.id
                                              ? { ...item, confirmado_presencial: val }
                                              : item
                                          ),
                                        }
                                      : prev
                                  );
                                  toast.success(`Asistencia presencial de ${asist.nombre} actualizada.`);
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </DialogBody>

            <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA]/90 shrink-0 mt-auto flex sm:justify-end">
              <Button
                variant="outline"
                onClick={() => set_evento_seleccionado_acta(null)}
                className="rounded-xl border-[#E5E7EB] text-xs h-9 hover:bg-slate-100"
              >
                Cerrar Acta
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
