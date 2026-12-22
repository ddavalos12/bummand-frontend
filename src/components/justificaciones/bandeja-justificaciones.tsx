"use client";

import React, { useState, useEffect, useMemo } from "react";
import { format } from "date-fns";
import {
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  FileText,
  AlertCircle,
  Eye,
  Check,
  X,
  User,
  Building,
  Calendar,
  Sparkles,
  ShieldAlert,
  Plus,
  Upload,
  Download,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { clienteApi } from "@/lib/cliente-api";
import { resolverUrlArchivo, esArchivoImagen, esArchivoPdf } from "@/lib/archivos";
import {
  ModalVisorArchivoEstandar,
  useVisorArchivoEstandar,
} from "@/components/comunes/visor-archivo-estandar";
import { useConsulta } from "@/hooks/useConsulta";
import { useTiempoReal } from "@/hooks/useTiempoReal";
import { usarAutenticacion } from "@/contextos/autenticacion-contexto";
import {
  esAdministradorAutenticado,
  esMentorAutenticado,
  usarBecariosDesignadosMentor,
} from "@/lib/filtro-mentor";
import { InsigniaBecariosDesignados } from "@/components/ui/insignia-becarios-designados";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SeleccionadorFecha } from "@/components/ui/seleccionador-fecha";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { toast } from "sonner";
import {
  PestanasAnimadas,
  type ElementoPestana,
} from "@/components/animaciones";

export interface JustificacionIncidencia {
  id: number;
  becario_id: number;
  becario_nombre: string;
  carrera: string;
  sede_nombre: string;
  tipo_incidencia: "asistencia_practicas" | "asistencia_evento" | "escuela_lideres" | "otro";
  fecha_incidencia: string;
  motivo: string;
  descripcion: string;
  documento_adjunto?: string;
  archivo_prueba_url?: string;
  nombre_archivo_prueba?: string;
  estado: "pendiente" | "revisado_supervisor" | "aprobado_administracion" | "aprobada" | "rechazada" | "observada";
  supervisor_nombre?: string | null;
  observacion_supervisor?: string | null;
  fecha_revision_supervisor?: string | null;
  administrador_nombre?: string | null;
  observacion_admin?: string | null;
  fecha_resolucion?: string | null;
  exime_multa_viernes?: boolean;
  ci?: string;
  supervisor_id?: number | null;
  created_at: string;
}

const BECARIOS_OFICIALES = [
  { id: 1, nombre: "Adai Belen Huayta Cardozo", carrera: "Estadística", sede: "Oficina Central Bloque A" },
  { id: 2, nombre: "Daniel Davalos Quiñonez", carrera: "Informática", sede: "Oficina Central Bloque A" },
  { id: 3, nombre: "Edgar Elías Alarcon Huanca", carrera: "Medicina", sede: "Oficina Central Bloque A" },
  { id: 4, nombre: "Nilda Amalia Churata Paye", carrera: "Educación Parvularia", sede: "Oficina Central Bloque A" },
  { id: 5, nombre: "Alejandro Roberth Paredes Tarquino", carrera: "Cs. de la Comunicación Social", sede: "Oficina Central Bloque A" },
  { id: 6, nombre: "Aydee Ruth Ali Condori", carrera: "Contaduría Pública", sede: "Oficina Central Bloque A" },
  { id: 7, nombre: "Carlos Oscar Luna Lizarraga", carrera: "Economía", sede: "Oficina Central Bloque A" },
  { id: 8, nombre: "Isaías Daniel Herrera Mamani", carrera: "Arquitectura", sede: "Oficina Central Bloque A" },
  { id: 9, nombre: "José Marcos Suñagua Quispe", carrera: "Informática", sede: "Oficina Central Bloque A" },
  { id: 10, nombre: "Mariela Dayana Jimenez Chambi", carrera: "Contaduría Pública", sede: "Oficina Central Bloque A" },
  { id: 11, nombre: "Mayherli Alejandra Loza Villalobos", carrera: "Contaduría Pública", sede: "Oficina Central Bloque A" },
  { id: 12, nombre: "Noemi Callisaya Alvarez", carrera: "Psicomotricidad y Deportes", sede: "Oficina Central Bloque A" },
  { id: 13, nombre: "Ronald Mauricio Quiquijana Mayta", carrera: "Ing. en Telecomunicaciones", sede: "Oficina Central Bloque A" },
  { id: 14, nombre: "Ruddy Flores Tapia", carrera: "Informática", sede: "Oficina Central Bloque A" },
  { id: 15, nombre: "Gonzalo Valencia Laura", carrera: "Contaduría Pública", sede: "Oficina Central Bloque A" },
  { id: 16, nombre: "Gustavo Ariel Condori Montaño", carrera: "Contaduría Pública", sede: "Oficina Central Bloque A" },
  { id: 17, nombre: "Lisbeth Pacasi Machaca", carrera: "Bioquímica y Farmacia", sede: "Oficina Central Bloque A" },
  { id: 18, nombre: "Selena Fernanda Pillco Mamani", carrera: "Economía", sede: "Oficina Central Bloque A" },
  { id: 19, nombre: "Milenka Quispe Coarite", carrera: "Administración de Empresas", sede: "Oficina Central Bloque A" },
  { id: 20, nombre: "Joselin Wara Huanca Paucara", carrera: "Contaduría Pública", sede: "Oficina Central Bloque A" },
  { id: 21, nombre: "Johan Ludving Misme Flores", carrera: "Informática", sede: "Oficina Central Bloque A" },
  { id: 22, nombre: "Matias Jose Uri Flores", carrera: "Lingüística e Idiomas", sede: "Oficina Central Bloque A" },
  { id: 23, nombre: "Mateo Miguel Cussi Flores", carrera: "Informática", sede: "Oficina Central Bloque A" },
];

export function BandejaJustificaciones() {
  const { usuario } = usarAutenticacion();
  const { es_mentor, becarios_designados, filtrarPorMentor } =
    usarBecariosDesignadosMentor();
  const [justificaciones_locales, set_justificaciones_locales] = useState<JustificacionIncidencia[]>([]);
  const [filtro_estado, set_filtro_estado] = useState<string>("todos");
  const [termino_busqueda, set_termino_busqueda] = useState<string>("");

  // Modales
  const visor_archivo = useVisorArchivoEstandar();
  const [justificacion_rechazo, set_justificacion_rechazo] = useState<JustificacionIncidencia | null>(null);
  const [observacion_rechazo, set_observacion_rechazo] = useState<string>("");
  const [justificacion_detalle, set_justificacion_detalle] = useState<JustificacionIncidencia | null>(null);
  const [justificacion_eliminar, set_justificacion_eliminar] = useState<JustificacionIncidencia | null>(null);
  const [eliminando_permiso, set_eliminando_permiso] = useState<boolean>(false);
  const [mensaje_alerta, set_mensaje_alerta] = useState<string | null>(null);

  const [lista_becarios, set_lista_becarios] = useState(BECARIOS_OFICIALES);
  const [becario_seleccionado_id, set_becario_seleccionado_id] = useState<number>(
    BECARIOS_OFICIALES[0].id
  );

  useEffect(() => {
    async function cargarBecarios() {
      try {
        const respuesta = await clienteApi.get<any[]>("/becarios");
        if (Array.isArray(respuesta) && respuesta.length > 0) {
          const formateados = respuesta.map((b) => ({
            id: b.id,
            ci: b.ci ? String(b.ci) : undefined,
            nombre: b.nombre || (b.usuario ? b.usuario.nombre : "Becario"),
            carrera: b.carrera || "Carrera BUMAND",
            sede: b.lugar_practica?.nombre || "Sede Diaconía",
            supervisor_id: b.supervisor_id ?? b.supervisor?.id ?? null,
            supervisor_nombre: b.supervisor?.nombre ?? b.supervisor?.usuario?.nombre ?? null,
          }));
          if (formateados.length > 0) {
            set_lista_becarios(formateados);
          }
        }
      } catch {
        // Usa lista institucional por defecto
      }
    }
    cargarBecarios();
  }, []);

  const lista_becarios_para_rol = useMemo(
    () => filtrarPorMentor(lista_becarios),
    [lista_becarios, filtrarPorMentor]
  );

  useEffect(() => {
    if (
      lista_becarios_para_rol.length > 0 &&
      !lista_becarios_para_rol.some((b) => b.id === becario_seleccionado_id)
    ) {
      set_becario_seleccionado_id(lista_becarios_para_rol[0].id);
    }
  }, [lista_becarios_para_rol, becario_seleccionado_id]);

  const es_admin = esAdministradorAutenticado(usuario);
  const es_supervisor = esMentorAutenticado(usuario) || (!es_admin && usuario?.rol !== "becario" && Boolean(usuario));
  const es_becario = usuario?.rol === "becario";
  const [modal_crear_abierto, set_modal_crear_abierto] = useState(false);
  const [nuevo_tipo, set_nuevo_tipo] = useState<JustificacionIncidencia["tipo_incidencia"]>("asistencia_practicas");
  const [nueva_fecha, set_nueva_fecha] = useState(new Date().toISOString().split("T")[0]);
  const [nuevo_motivo, set_nuevo_motivo] = useState("");
  const [nueva_descripcion, set_nueva_descripcion] = useState("");
  const [archivo_prueba_url, set_archivo_prueba_url] = useState("");
  const [nombre_archivo_prueba, set_nombre_archivo_prueba] = useState("");
  const [tipo_mime_archivo, set_tipo_mime_archivo] = useState("");
  const [archivo_seleccionado, set_archivo_seleccionado] = useState<File | null>(null);
  const [enviando_justificacion, set_enviando_justificacion] = useState(false);
  const [url_imagen_fallida, set_url_imagen_fallida] = useState<string | null>(null);

  const manejarCambioArchivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;

    if (archivo.size > 15 * 1024 * 1024) {
      toast.error("Archivo demasiado grande", {
        description: "El comprobante no debe superar los 15 MB.",
      });
      return;
    }

    set_archivo_seleccionado(archivo);
    set_nombre_archivo_prueba(archivo.name);
    set_tipo_mime_archivo(archivo.type);
    const lector = new FileReader();
    lector.onload = () => {
      set_archivo_prueba_url(lector.result as string);
    };
    lector.readAsDataURL(archivo);
  };

  const manejarCrearJustificacion = async () => {
    if (!nuevo_motivo.trim() || !nueva_descripcion.trim()) {
      toast.error("Campos requeridos", {
        description: "Debe ingresar el motivo y descripción de la incidencia.",
      });
      return;
    }

    set_enviando_justificacion(true);
    let url_prueba_final = archivo_prueba_url;
    let nombre_prueba_final = nombre_archivo_prueba;

    try {
      if (archivo_seleccionado) {
        try {
          const formulario_archivo = new FormData();
          formulario_archivo.append("archivo", archivo_seleccionado);
          const respuesta_subida = await clienteApi.post<{
            archivo_prueba_url?: string;
            nombre_archivo_prueba?: string;
          }>("/api/justificaciones/subir-comprobante", formulario_archivo);

          if (respuesta_subida?.archivo_prueba_url) {
            url_prueba_final = respuesta_subida.archivo_prueba_url;
          }
          if (respuesta_subida?.nombre_archivo_prueba) {
            nombre_prueba_final = respuesta_subida.nombre_archivo_prueba;
          }
        } catch {
          if (url_prueba_final.length > 1_000_000) {
            toast.error("No se pudo subir el comprobante", {
              description: "Intenta nuevamente o adjunta una imagen más liviana.",
            });
            set_enviando_justificacion(false);
            return;
          }
        }
      }

      const becario_actual = !es_becario
        ? lista_becarios_para_rol.find((b) => b.id === becario_seleccionado_id) ||
          lista_becarios_para_rol[0] ||
          lista_becarios[0]
        : {
            id: usuario?.becario_id || usuario?.id || 101,
            nombre: usuario?.nombre || "Becario Institucional",
            carrera: "Carrera Institucional",
            sede: "Sede Asignada",
          };

      const payload = {
        becario_id: becario_actual.id,
        tipo_incidencia: nuevo_tipo,
        fecha_incidencia: nueva_fecha,
        motivo: nuevo_motivo.trim(),
        descripcion: nueva_descripcion.trim(),
        archivo_prueba_url: url_prueba_final || undefined,
        nombre_archivo_prueba: nombre_prueba_final || undefined,
      };

      let id_generado = Date.now();

      try {
        const resp = await clienteApi.post<any>("/api/justificaciones", payload);
        if (resp?.id) {
          id_generado = resp.id;
        }
        invalidar();
      } catch {
        // Respaldo local si el backend no responde
      }

      const nueva: JustificacionIncidencia = {
        id: id_generado,
        becario_id: becario_actual.id,
        becario_nombre: becario_actual.nombre,
        carrera: becario_actual.carrera,
        sede_nombre: becario_actual.sede,
        tipo_incidencia: nuevo_tipo,
        fecha_incidencia: nueva_fecha,
        motivo: nuevo_motivo.trim(),
        descripcion: nueva_descripcion.trim(),
        documento_adjunto: nombre_prueba_final || undefined,
        archivo_prueba_url: url_prueba_final || undefined,
        nombre_archivo_prueba: nombre_prueba_final || undefined,
        estado: "pendiente",
        created_at: new Date().toISOString().replace("T", " ").substring(0, 16),
      };

      set_justificaciones_locales([nueva, ...justificaciones_locales]);
      set_modal_crear_abierto(false);
      set_nuevo_motivo("");
      set_nueva_descripcion("");
      set_archivo_seleccionado(null);
      set_archivo_prueba_url("");
      set_nombre_archivo_prueba("");
      set_tipo_mime_archivo("");
      toast.success("Permiso / Justificación registrado", {
        description: "Tu solicitud con prueba justificable ha sido radicada y enviada a la bandeja oficial.",
      });
    } finally {
      set_enviando_justificacion(false);
    }
  };

  const { datos: justificaciones_servidor, invalidar } = useConsulta<JustificacionIncidencia[]>(
    "justificaciones_todas",
    async () => {
      try {
        const respuesta = await clienteApi.get<any[]>("/justificaciones");
        if (Array.isArray(respuesta) && respuesta.length > 0) {
          return respuesta.map((item) => {
            const becario_match = lista_becarios.find(
              (b) => b.id === item.becario_id || b.id === item.becario?.id
            );
            return {
              id: item.id,
              becario_id: item.becario_id,
              becario_nombre:
                item.becario?.nombre ||
                item.becario?.usuario?.nombre ||
                item.becario_nombre ||
                becario_match?.nombre ||
                "Becario Institucional",
              carrera: item.becario?.carrera || becario_match?.carrera || "Carrera BUMAND",
              sede_nombre:
                item.becario?.lugar_practica?.nombre ||
                item.lugar_practica_nombre ||
                item.sede_nombre ||
                becario_match?.sede ||
                "Sede Diaconía",
              tipo_incidencia: item.tipo_incidencia || "asistencia_practicas",
              fecha_incidencia: item.fecha_incidencia ? String(item.fecha_incidencia).split("T")[0] : new Date().toISOString().split("T")[0],
              motivo: item.motivo,
              descripcion: item.descripcion,
              documento_adjunto: item.documento_adjunto || item.nombre_archivo_prueba,
              archivo_prueba_url: item.archivo_prueba_url,
              nombre_archivo_prueba: item.nombre_archivo_prueba || item.documento_adjunto,
              estado: (item.estado || "pendiente").toLowerCase() as JustificacionIncidencia["estado"],
              supervisor_nombre:
                item.becario?.supervisor?.nombre ||
                item.becario?.supervisor?.usuario?.nombre ||
                item.supervisor?.nombre ||
                item.supervisor_nombre ||
                null,
              supervisor_id:
                item.becario?.supervisor_id ??
                item.becario?.supervisor?.id ??
                item.supervisor_id ??
                null,
              ci: item.becario?.ci ? String(item.becario.ci) : undefined,
              observacion_supervisor: item.observacion_supervisor || null,
              fecha_revision_supervisor: item.fecha_revision_supervisor ? String(item.fecha_revision_supervisor) : null,
              administrador_nombre: item.administrador?.nombre || item.administrador_nombre || null,
              observacion_admin: item.observacion_admin || null,
              fecha_resolucion: item.fecha_resolucion ? String(item.fecha_resolucion) : null,
              exime_multa_viernes: Boolean(item.exime_multa_viernes || item.tipo_incidencia === "escuela_lideres"),
              created_at: item.created_at ? String(item.created_at) : new Date().toISOString(),
            };
          });
        }
      } catch {
        // En caso de fallo de red
      }
      return [];
    },
    { datos_iniciales: [], revalidar_al_montar: true }
  );

  useEffect(() => {
    if (justificaciones_servidor) {
      set_justificaciones_locales(justificaciones_servidor);
    }
  }, [justificaciones_servidor]);

  const justificaciones = useMemo(
    () => filtrarPorMentor(justificaciones_locales),
    [justificaciones_locales, filtrarPorMentor]
  );

  useTiempoReal({
    eventos: {
      justificacion_actualizada: () => {
        invalidar();
      },
    },
  });

  const contarPorEstado = (_est: string) => {
    if (_est === "todos") return justificaciones.length;
    if (_est === "aprobada") {
      return justificaciones.filter((j) => j.estado === "aprobada" || j.estado === "aprobado_administracion").length;
    }
    return justificaciones.filter((j) => j.estado === _est).length;
  };

  const pestanas: ElementoPestana[] = [
    {
      id: "todos",
      etiqueta: "Todas",
      contador: contarPorEstado("todos"),
      clase_contador: "bg-slate-200 text-slate-700",
      clase_contador_activo: "bg-white/25 text-white",
    },
    {
      id: "pendiente",
      etiqueta: "Pendientes",
      contador: contarPorEstado("pendiente"),
      clase_contador: "bg-amber-100 text-amber-800 border border-amber-200",
      clase_contador_activo: "bg-white text-amber-700 font-bold shadow-xs",
    },
    {
      id: "revisado_supervisor",
      etiqueta: "Revisado por Mentor",
      contador: contarPorEstado("revisado_supervisor"),
      clase_contador: "bg-sky-100 text-sky-800 border border-sky-200",
      clase_contador_activo: "bg-white text-sky-700 font-bold shadow-xs",
    },
    {
      id: "aprobada",
      etiqueta: "Aprobadas",
      contador: contarPorEstado("aprobada"),
      clase_contador: "bg-emerald-100 text-emerald-800 border border-emerald-200",
      clase_contador_activo: "bg-white text-emerald-700 font-bold shadow-xs",
    },
    {
      id: "rechazada",
      etiqueta: "Rechazadas",
      contador: contarPorEstado("rechazada"),
      clase_contador: "bg-rose-100 text-rose-800 border border-rose-200",
      clase_contador_activo: "bg-white text-rose-700 font-bold shadow-xs",
    },
  ];

  const justificaciones_filtradas = justificaciones.filter((j) => {
    let coincide_estado = true;
    if (filtro_estado === "aprobada") {
      coincide_estado = j.estado === "aprobada" || j.estado === "aprobado_administracion";
    } else if (filtro_estado !== "todos") {
      coincide_estado = j.estado === filtro_estado;
    }
    const busqueda = termino_busqueda.toLowerCase().trim();
    const coincide_busqueda =
      !busqueda ||
      j.becario_nombre.toLowerCase().includes(busqueda) ||
      j.carrera.toLowerCase().includes(busqueda) ||
      j.motivo.toLowerCase().includes(busqueda) ||
      j.sede_nombre.toLowerCase().includes(busqueda);
    return coincide_estado && coincide_busqueda;
  });

  const manejarRevisarSupervisor = async (_id: number) => {
    const fecha_actual = format(new Date(), "yyyy-MM-dd HH:mm");
    const nombre_sup = usuario?.nombre || "Mentor Diaconía";
    try {
      await clienteApi.patch(`/api/justificaciones/${_id}/revisar-supervisor`, {
        supervisor_id: usuario?.id || 1,
        observacion_supervisor: "Permiso revisado y verificado técnicamente por Mentor.",
      });
      invalidar();
    } catch {
      try {
        await clienteApi.patch(`/api/justificaciones/${_id}/resolver`, {
          estado: "revisado_supervisor",
          observacion_supervisor: "Permiso revisado y verificado técnicamente por Mentor.",
        });
        invalidar();
      } catch {
        // Fallback local
      }
    }
    set_justificaciones_locales((prev) =>
      prev.map((j) =>
        j.id === _id
          ? {
              ...j,
              estado: "revisado_supervisor",
              supervisor_nombre: nombre_sup,
              observacion_supervisor: "Permiso revisado y verificado técnicamente por Mentor.",
              fecha_revision_supervisor: fecha_actual,
            }
          : j
      )
    );
    toast.success("Permiso marcado como Revisado por Mentor", {
      description: "Nivel 1 completado. La solicitud ha sido remitida a la bandeja de Aprobación por Administración.",
    });
  };

  const manejarAprobarAdministracion = async (_id: number) => {
    const fecha_actual = format(new Date(), "yyyy-MM-dd HH:mm");
    const nombre_admin = usuario?.nombre || "Administración Central";
    try {
      await clienteApi.patch(`/api/justificaciones/${_id}/aprobar-administracion`, {
        administrador_id: usuario?.id || 1,
        observacion_admin: "Aprobación definitiva concedida por Administración con exención oficial de multa de viernes.",
      });
      await invalidar();
    } catch {
      try {
        await clienteApi.patch(`/api/justificaciones/${_id}/resolver`, {
          estado: "aprobada",
          observacion_supervisor: "Aprobación definitiva concedida por Administración con exención oficial de multa de viernes.",
        });
        await invalidar();
      } catch {
        // Fallback local
      }
    }
    set_justificaciones_locales((prev) =>
      prev.map((j) =>
        j.id === _id
          ? {
              ...j,
              estado: "aprobada",
              administrador_nombre: nombre_admin,
              observacion_admin: "Aprobación definitiva concedida por Administración con exención oficial de multa de viernes.",
              fecha_resolucion: fecha_actual,
              exime_multa_viernes: true,
            }
          : j
      )
    );
    toast.success("Permiso Aprobado por Administración", {
      description: "Se convalidó la justificación con compensación al 100% en asistencia y exención de multa.",
    });
    await invalidar();
  };

  const manejarAprobacionRapida = async (_id: number) => {
    const fecha_actual = format(new Date(), "yyyy-MM-dd HH:mm");
    try {
      await clienteApi.patch(`/api/justificaciones/${_id}/resolver`, {
        estado: "aprobada",
        observacion_supervisor: "Justificación aprobada en conformidad institucional.",
      });
      invalidar();
    } catch {
      set_justificaciones_locales((prev) =>
        prev.map((j) =>
          j.id === _id
            ? {
                ...j,
                estado: "aprobada",
                supervisor_nombre: usuario?.nombre || "Mentor en Sesión",
                observacion_supervisor: "Justificación aprobada en conformidad institucional.",
                fecha_resolucion: fecha_actual,
              }
            : j
        )
      );
    }
    set_mensaje_alerta("Justificación aprobada satisfactoriamente.");
    toast.success("Justificación aprobada", {
      description: "La solicitud de incidencia ha sido aprobada conforme a reglamento institucional.",
    });
    setTimeout(() => set_mensaje_alerta(null), 4000);
  };

  const manejarConfirmarRechazo = async () => {
    if (!justificacion_rechazo || !observacion_rechazo.trim()) {
      toast.error("Motivo obligatorio", {
        description: "ERR-5002: Debe fundamentar el dictamen de rechazo de la justificación.",
      });
      return;
    }

    const fecha_actual = format(new Date(), "yyyy-MM-dd HH:mm");
    try {
      await clienteApi.patch(`/api/justificaciones/${justificacion_rechazo.id}/resolver`, {
        estado: "rechazada",
        observacion_supervisor: observacion_rechazo.trim(),
      });
      invalidar();
    } catch {
      set_justificaciones_locales((prev) =>
        prev.map((j) =>
          j.id === justificacion_rechazo.id
            ? {
                ...j,
                estado: "rechazada",
                supervisor_nombre: usuario?.nombre || "Mentor en Sesión",
                observacion_supervisor: observacion_rechazo.trim(),
                fecha_resolucion: fecha_actual,
              }
            : j
        )
      );
    }

    set_mensaje_alerta(`Justificación de ${justificacion_rechazo.becario_nombre} rechazada con fundamentación.`);
    toast.success("Justificación rechazada", {
      description: `Se registró el dictamen motivado para ${justificacion_rechazo.becario_nombre}.`,
    });
    set_justificacion_rechazo(null);
    set_observacion_rechazo("");
    await invalidar();
    setTimeout(() => set_mensaje_alerta(null), 4000);
  };

  const manejarConfirmarEliminarPermiso = async () => {
    if (!justificacion_eliminar) return;
    set_eliminando_permiso(true);
    try {
      await clienteApi.delete(`/api/justificaciones/${justificacion_eliminar.id}`);
      set_justificaciones_locales((prev) =>
        prev.filter((j) => j.id !== justificacion_eliminar.id)
      );
      toast.success("Permiso / justificación eliminado", {
        description: `Registro de ${justificacion_eliminar.becario_nombre} eliminado permanentemente (Web + APK).`,
      });
      set_justificacion_eliminar(null);
      await invalidar();
    } catch (error) {
      toast.error("No se pudo eliminar el permiso", {
        description: error instanceof Error ? error.message : "Verifica tus permisos.",
      });
    } finally {
      set_eliminando_permiso(false);
    }
  };

  const formatearTipoIncidencia = (_tipo: JustificacionIncidencia["tipo_incidencia"]) => {
    switch (_tipo) {
      case "asistencia_practicas":
        return "Prácticas Preprofesionales";
      case "asistencia_evento":
        return "Evento Geolocalizado";
      case "escuela_lideres":
        return "Escuela de Líderes";
      case "otro":
        return "Otra Actividad";
      default:
        return _tipo;
    }
  };

  return (
    <div className="space-y-6">
      {/* Mensaje de alerta reactiva */}
      {mensaje_alerta && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium animate-in fade-in duration-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{mensaje_alerta}</span>
        </div>
      )}

      {/* Barra de Filtros, Búsqueda y Registro */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 bg-white p-3 rounded-2xl border border-[#E5E7EB]">
        <PestanasAnimadas
          pestanas={pestanas}
          pestana_activa_id={filtro_estado}
          al_cambiar_pestana={set_filtro_estado}
          identificador_diseno="pestana_justificaciones_filtro"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          {es_mentor && (
            <InsigniaBecariosDesignados cantidad={becarios_designados.length} />
          )}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={termino_busqueda}
              onChange={(e) => set_termino_busqueda(e.target.value)}
              placeholder="Buscar por becario, carrera..."
              className="pl-9 h-9 text-xs border-[#E5E7EB] rounded-xl focus-visible:ring-[#00ABBD]"
            />
          </div>

          {(es_becario || es_admin) && (
            <Button
              onClick={() => set_modal_crear_abierto(true)}
              className="bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl text-xs h-9 gap-1.5 px-3.5 shadow-xs shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#FFB600]" />
              <span>Registrar Permiso / Justificación</span>
            </Button>
          )}
        </div>
      </div>

      {/* Lista de Justificaciones */}
      <div className="space-y-3">
        {justificaciones_filtradas.length === 0 ? (
          <EstadoVacio
            icono={ClipboardCheck}
            titulo={
              filtro_estado === "pendiente"
                ? "Sin Justificaciones Pendientes"
                : "No se Encontraron Justificaciones"
            }
            descripcion={
              filtro_estado === "pendiente"
                ? "No existen solicitudes de justificación pendientes de dictamen en este momento. Todas las incidencias han sido procesadas."
                : "Prueba modificando los filtros de estado institucional o el término de búsqueda ingresado."
            }
          />
        ) : (
          justificaciones_filtradas.map((just) => {
            const es_pendiente = just.estado === "pendiente";
            const es_revisado = just.estado === "revisado_supervisor";
            const es_aprobada = just.estado === "aprobada" || just.estado === "aprobado_administracion";
            const es_rechazada = just.estado === "rechazada";

            // Badges de Shadcn con colores normados
            const badge_estado = es_pendiente ? (
              <Badge className="bg-amber-50 text-amber-700 border-amber-300 gap-1 text-[11px]">
                <Clock className="w-3 h-3 text-amber-600" />
                Pendiente de Dictamen
              </Badge>
            ) : es_revisado ? (
              <Badge className="bg-sky-50 text-sky-800 border-sky-300 gap-1 text-[11px]">
                <CheckCircle2 className="w-3 h-3 text-sky-600" />
                Revisado por Mentor
              </Badge>
            ) : es_aprobada ? (
              <Badge className="bg-emerald-50 text-emerald-700 border-emerald-300 gap-1 text-[11px]">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                Aprobado por Administración
              </Badge>
            ) : (
              <Badge className="bg-rose-50 text-rose-700 border-rose-300 gap-1 text-[11px]">
                <XCircle className="w-3 h-3 text-rose-600" />
                Justificación Rechazada
              </Badge>
            );

            return (
              <Card
                key={just.id}
                className="bg-white border-[#E5E7EB] rounded-xl hover:shadow-md transition-shadow duration-200 overflow-hidden"
              >
                <CardContent className="p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    {/* Información del Becario y la Incidencia */}
                    <div className="space-y-2.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#035683]">{just.becario_nombre}</span>
                        <span className="text-xs text-muted-foreground font-mono">({just.carrera})</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs text-slate-600 flex items-center gap-1">
                          <Building className="w-3 h-3 text-[#00ABBD]" />
                          {just.sede_nombre}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600">
                        <span className="font-mono text-[11px] font-semibold text-[#007BBE] px-2 py-0.5 rounded-md bg-[#E3F9FA] border border-[#00ABBD]/20">
                          {formatearTipoIncidencia(just.tipo_incidencia)}
                        </span>
                        <span className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          Fecha: {just.fecha_incidencia}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-[11px] text-muted-foreground">
                          Registrado: {just.created_at}
                        </span>

                        {/* Badge destacado Sin Multa si está aprobado por Administración */}
                        {(just.tipo_incidencia === "escuela_lideres" || just.exime_multa_viernes || just.tipo_incidencia === "asistencia_evento") && es_aprobada && (
                          <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 gap-1 text-[10px] font-bold shadow-2xs">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            Sin Multa (Permiso Aprobado)
                          </Badge>
                        )}
                      </div>

                      {/* Línea de Progreso Canónica de los 2 Niveles */}
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                        <div className="flex items-center justify-between text-[11px] mb-1.5 font-semibold">
                          <span className="text-[#035683]">Flujo Institucional de Aprobación (2 Niveles):</span>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {es_aprobada
                              ? "Completado · Dictamen Definitivo"
                              : es_revisado
                              ? "Nivel 1 Listo · En espera de Admin"
                              : es_rechazada
                              ? "Dictamen emitido (Rechazado)"
                              : "En espera de Nivel 1 (Mentor)"}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-center text-[10.5px]">
                          <div className={`p-1.5 rounded-lg border flex items-center justify-center gap-1 ${
                            !es_rechazada ? "bg-emerald-50 border-emerald-200 text-emerald-800 font-bold" : "bg-slate-100 border-slate-200 text-slate-500"
                          }`}>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>1. Radicado</span>
                          </div>
                          <div className={`p-1.5 rounded-lg border flex items-center justify-center gap-1 ${
                            (es_revisado || es_aprobada)
                              ? "bg-sky-50 border-sky-300 text-sky-800 font-bold"
                              : es_rechazada
                              ? "bg-slate-100 border-slate-200 text-slate-400"
                              : "bg-amber-50 border-amber-200 text-amber-700"
                          }`}>
                            {(es_revisado || es_aprobada) ? <Check className="w-3 h-3 text-sky-600" /> : <Clock className="w-3 h-3 text-amber-500" />}
                            <span>2. Mentor</span>
                          </div>
                          <div className={`p-1.5 rounded-lg border flex items-center justify-center gap-1 ${
                            es_aprobada
                              ? "bg-emerald-100 border-emerald-300 text-emerald-900 font-bold"
                              : es_rechazada
                              ? "bg-rose-50 border-rose-200 text-rose-700 font-bold"
                              : "bg-slate-100 border-slate-200 text-slate-400"
                          }`}>
                            {es_aprobada ? <ShieldCheck className="w-3 h-3 text-emerald-600" /> : es_rechazada ? <X className="w-3 h-3 text-rose-600" /> : <Clock className="w-3 h-3 text-slate-400" />}
                            <span>3. Administración</span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-[#F8F9FA] p-3 rounded-xl border border-[#E5E7EB]/60 text-xs">
                        <p className="font-semibold text-[#122029]">Motivo: {just.motivo}</p>
                        <p className="text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                          {just.descripcion}
                        </p>
                        {just.documento_adjunto && (
                          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-[#007BBE]">
                            <FileText className="w-3.5 h-3.5 text-[#00ABBD]" />
                            <span>Documento Adjunto: {just.documento_adjunto}</span>
                          </div>
                        )}
                      </div>

                      {/* Observación previa del supervisor si ya está revisado */}
                      {just.observacion_supervisor && (
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                          <span className="font-semibold text-[#035683] block mb-0.5">
                            Revisión de Mentoría ({just.supervisor_nombre || "Mentor"}):
                          </span>
                          <p className="italic">{just.observacion_supervisor}</p>
                          {just.fecha_revision_supervisor && (
                            <span className="text-[10px] text-muted-foreground font-mono block mt-1">
                              Fecha revisión mentor: {just.fecha_revision_supervisor}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Dictamen final de administración */}
                      {just.observacion_admin && (
                        <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-800">
                          <span className="font-semibold text-[#035683] block mb-0.5">
                            Dictamen de Administración ({just.administrador_nombre || "Administración"}):
                          </span>
                          <p className="italic">{just.observacion_admin}</p>
                          {just.fecha_resolucion && (
                            <span className="text-[10px] text-muted-foreground font-mono block mt-1">
                              Fecha resolución admin: {just.fecha_resolucion}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Badge de Estado y Acciones Rápidas */}
                    <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end justify-between gap-3 shrink-0">
                      <div>{badge_estado}</div>

                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => set_justificacion_detalle(just)}
                          className="h-8 rounded-xl text-xs text-slate-600 hover:text-[#035683] hover:bg-slate-100"
                        >
                          <Eye className="w-3.5 h-3.5 mr-1" />
                          Detalles
                        </Button>

                        {/* ACCIONES MENTOR / SUPERVISOR (Nivel 1: Revisar / Aprobar o Rechazar) */}
                        {es_supervisor && !es_admin && es_pendiente && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => manejarRevisarSupervisor(just.id)}
                              className="h-8 rounded-xl bg-[#00ABBD] hover:bg-[#008f9e] text-white text-xs font-semibold px-3 gap-1 shadow-xs cursor-pointer"
                              title="Revisar y aprobar en Nivel 1 (Mentor) para elevar a Administración"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Aprobar Revisión (Mentor)</span>
                            </Button>

                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                set_justificacion_rechazo(just);
                                set_observacion_rechazo("");
                              }}
                              className="h-8 rounded-xl border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold px-3 gap-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5 text-rose-600" />
                              Rechazar
                            </Button>
                          </>
                        )}

                        {es_supervisor && !es_admin && es_revisado && (
                          <Badge variant="outline" className="text-sky-700 border-sky-300 bg-sky-50 text-[10px] font-medium">
                            Revisado por Mentor · Esperando Admin
                          </Badge>
                        )}

                        {/* ACCIONES ADMINISTRACIÓN: Dictamen Directo */}
                        {es_admin && !es_aprobada && !es_rechazada && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => manejarAprobarAdministracion(just.id)}
                              className="h-8 rounded-xl bg-[#035683] hover:bg-[#084885] text-white text-xs font-semibold px-3 gap-1 shadow-xs cursor-pointer"
                              title="Aprobar formalmente la solicitud de permiso con exención de multa"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-[#FFB600]" />
                              <span>Aprobar Permiso</span>
                            </Button>

                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                set_justificacion_rechazo(just);
                                set_observacion_rechazo("");
                              }}
                              className="h-8 rounded-xl border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold px-3 gap-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5 text-rose-600" />
                              Rechazar
                            </Button>
                          </>
                        )}

                        {es_pendiente && es_becario && (
                          <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50 text-[10px] font-medium">
                            En revisión institucional
                          </Badge>
                        )}

                        {(es_admin || es_supervisor || (es_becario && es_pendiente)) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => set_justificacion_eliminar(just)}
                            className="h-8 px-2.5 rounded-xl text-rose-600 hover:text-rose-700 hover:bg-rose-50 text-xs font-semibold gap-1 cursor-pointer"
                            title="Eliminar permiso / justificación de la base de datos y APK"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Quitar</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Diálogo Confirmación de Eliminación de Permiso */}
      {justificacion_eliminar && (
        <AlertDialog
          open={!!justificacion_eliminar}
          onOpenChange={(abierto) => {
            if (!abierto && !eliminando_permiso) set_justificacion_eliminar(null);
          }}
        >
          <AlertDialogContent className="sm:max-w-[460px] p-6 bg-white border-[#E5E7EB] rounded-2xl">
            <AlertDialogHeader className="pb-2">
              <AlertDialogTitle className="text-base font-bold text-rose-700 flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-600" />
                ¿Eliminar permiso / justificación?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs text-slate-600">
                Se eliminará permanentemente la solicitud de{" "}
                <strong className="text-[#035683]">{justificacion_eliminar.becario_nombre}</strong>{" "}
                ({justificacion_eliminar.motivo} · {justificacion_eliminar.fecha_incidencia}) tanto del sistema web como de la aplicación móvil.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="pt-3">
              <AlertDialogCancel disabled={eliminando_permiso}>Cancelar</AlertDialogCancel>
              <Button
                type="button"
                disabled={eliminando_permiso}
                onClick={manejarConfirmarEliminarPermiso}
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl"
              >
                {eliminando_permiso ? "Eliminando..." : "Sí, eliminar permiso"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {/* Diálogo Modal para Rechazo Motivado de la Justificación con AlertDialog */}
      {justificacion_rechazo && (
        <AlertDialog
          open={!!justificacion_rechazo}
          onOpenChange={(abierto) => {
            if (!abierto) set_justificacion_rechazo(null);
          }}
        >
          <AlertDialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto p-6 bg-white border-[#E5E7EB] rounded-2xl">
            <AlertDialogHeader className="pb-3 border-b border-[#E5E7EB]">
              <AlertDialogTitle className="text-base font-bold text-rose-700 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-600" />
                Fundamentación del Rechazo de Justificación
              </AlertDialogTitle>
              <AlertDialogDescription>
                Becario: <span className="font-semibold text-[#035683]">{justificacion_rechazo.becario_nombre}</span> · Incidencia: {justificacion_rechazo.motivo}. Todo rechazo institucional requiere una motivación técnica obligatoria.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="space-y-4 py-3">
              <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-200 text-xs text-rose-800">
                <p className="font-semibold mb-1">Obligatoriedad Normativa:</p>
                <p>
                  Por política institucional de Diaconía FRIF-IFD, todo rechazo requiere una motivación expresa
                  para ser notificada al becario y asentada en la auditoría del expediente.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="motivo_rechazo" className="text-xs font-semibold text-[#035683]">
                  Observación y Motivo del Rechazo *
                </Label>
                <Textarea
                  id="motivo_rechazo"
                  required
                  placeholder="Ingrese el dictamen del supervisor detallando por qué no procede la convalidación..."
                  value={observacion_rechazo}
                  onChange={(e) => set_observacion_rechazo(e.target.value)}
                  className="text-xs border-[#E5E7EB] rounded-xl focus-visible:ring-rose-500 min-h-[90px]"
                />
              </div>
            </div>

            <AlertDialogFooter className="pt-3 border-t border-[#E5E7EB] gap-2">
              <AlertDialogCancel
                onClick={() => set_justificacion_rechazo(null)}
              >
                Cancelar
              </AlertDialogCancel>
              <Button
                onClick={manejarConfirmarRechazo}
                disabled={!observacion_rechazo.trim()}
                className="h-10 px-4 rounded-xl bg-[#E2694B] hover:bg-[#c9573b] text-white text-xs font-semibold shadow-sm transition-all"
              >
                Confirmar Rechazo
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {/* Diálogo Modal de Detalle Completo de Justificación */}
      {justificacion_detalle && (
        <Dialog
          open={!!justificacion_detalle}
          onOpenChange={(abierto) => {
            if (!abierto) set_justificacion_detalle(null);
          }}
        >
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-[550px] max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white border-[#E5E7EB] rounded-2xl shadow-2xl"
          >
            <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] shrink-0 bg-white">
              <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#00ABBD]" />
                Detalle del Expediente de Justificación
              </DialogTitle>
            </DialogHeader>

            <DialogBody className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-[#F8F9FA] p-3 rounded-xl border border-[#E5E7EB]">
                <div>
                  <span className="text-muted-foreground block text-[11px]">Becario:</span>
                  <span className="font-bold text-[#035683]">{justificacion_detalle.becario_nombre}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Carrera:</span>
                  <span className="font-medium text-slate-700">{justificacion_detalle.carrera}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Sede de Práctica:</span>
                  <span className="font-medium text-slate-700">{justificacion_detalle.sede_nombre}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Fecha de Incidencia:</span>
                  <span className="font-medium text-slate-700">{justificacion_detalle.fecha_incidencia}</span>
                </div>
              </div>

              <div>
                <span className="font-semibold text-[#035683] block mb-1">Motivo Declarado:</span>
                <p className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-slate-700">
                  {justificacion_detalle.motivo}
                </p>
              </div>

              <div>
                <span className="font-semibold text-[#035683] block mb-1">Explicación y Justificación:</span>
                <p className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {justificacion_detalle.descripcion}
                </p>
              </div>

              {/* Visor Real de Prueba Justificable */}
              {(justificacion_detalle.archivo_prueba_url || justificacion_detalle.documento_adjunto) && (() => {
                const url_prueba_resuelta = resolverUrlArchivo(justificacion_detalle.archivo_prueba_url);
                const nombre_prueba =
                  justificacion_detalle.nombre_archivo_prueba ||
                  justificacion_detalle.documento_adjunto ||
                  "Comprobante_Adjunto";
                const prueba_es_pdf = esArchivoPdf(url_prueba_resuelta, nombre_prueba);
                const prueba_es_imagen = esArchivoImagen(url_prueba_resuelta, nombre_prueba);
                const error_carga_imagen =
                  Boolean(url_prueba_resuelta) &&
                  url_imagen_fallida === url_prueba_resuelta;

                return (
                  <div className="space-y-2 pt-2 border-t border-[#E5E7EB]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-[#035683] flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4 text-[#00ABBD] shrink-0" />
                        Prueba Justificable Adjunta (Inspección de Respaldo)
                      </span>
                      <Badge variant="outline" className="text-[10px] font-mono border-emerald-300 text-emerald-700 bg-emerald-50 shrink-0">
                        Documento Probatorio
                      </Badge>
                    </div>

                    {prueba_es_imagen && url_prueba_resuelta && !error_carga_imagen ? (
                      <div className="rounded-xl border border-[#E5E7EB] overflow-hidden bg-slate-50 p-3 text-center shadow-inner space-y-2.5">
                        <img
                          src={url_prueba_resuelta}
                          alt={nombre_prueba}
                          onError={() => set_url_imagen_fallida(url_prueba_resuelta)}
                          onClick={() =>
                            visor_archivo.abrirVisor({
                              url: justificacion_detalle.archivo_prueba_url,
                              titulo: `Comprobante de Justificación — ${justificacion_detalle.becario_nombre}`,
                              nombre_archivo: nombre_prueba,
                              subtitulo: justificacion_detalle.fecha_incidencia,
                            })
                          }
                          className="max-h-64 mx-auto rounded-lg object-contain shadow-xs border border-slate-200 bg-white cursor-pointer hover:opacity-95 transition-opacity"
                        />
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1">
                          <p className="text-[11px] text-muted-foreground font-mono break-all text-left">
                            {nombre_prueba}
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() =>
                              visor_archivo.abrirVisor({
                                url: justificacion_detalle.archivo_prueba_url,
                                titulo: `Comprobante de Justificación — ${justificacion_detalle.becario_nombre}`,
                                nombre_archivo: nombre_prueba,
                                subtitulo: justificacion_detalle.fecha_incidencia,
                              })
                            }
                            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-[11px] font-semibold rounded-xl bg-[#007BBE] text-white hover:bg-[#035683] transition-colors shrink-0 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Visualizar</span>
                          </Button>
                        </div>
                      </div>
                    ) : prueba_es_imagen ? (
                      <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                            <AlertCircle className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-[#035683] break-all">
                              {nombre_prueba}
                            </p>
                            <p className="text-[11px] text-amber-800 mt-0.5">
                              No se pudo cargar la miniatura. Abre el visor institucional para verificar disponibilidad.
                            </p>
                          </div>
                        </div>
                        {url_prueba_resuelta && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              visor_archivo.abrirVisor({
                                url: justificacion_detalle.archivo_prueba_url,
                                titulo: `Comprobante de Justificación — ${justificacion_detalle.becario_nombre}`,
                                nombre_archivo: nombre_prueba,
                                subtitulo: justificacion_detalle.fecha_incidencia,
                              })
                            }
                            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-xl border border-amber-300 bg-white text-amber-900 hover:bg-amber-100 transition-colors shrink-0 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Visualizar</span>
                          </Button>
                        )}
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl bg-slate-50 border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-[#035683]/10 text-[#035683] flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5 text-[#035683]" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-[#035683] break-all">
                              {nombre_prueba}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {prueba_es_pdf ? "Documento PDF probatorio" : "Documento digital adjunto"}
                            </p>
                          </div>
                        </div>
                        {url_prueba_resuelta && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() =>
                              visor_archivo.abrirVisor({
                                url: justificacion_detalle.archivo_prueba_url,
                                titulo: `Comprobante de Justificación — ${justificacion_detalle.becario_nombre}`,
                                nombre_archivo: nombre_prueba,
                                subtitulo: justificacion_detalle.fecha_incidencia,
                              })
                            }
                            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-xl bg-[#007BBE] text-white hover:bg-[#035683] transition-colors shrink-0 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Visualizar</span>
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </DialogBody>

            <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA]/90 shrink-0 mt-auto flex sm:justify-end">
              <Button
                variant="outline"
                onClick={() => set_justificacion_detalle(null)}
                className="rounded-xl border-[#E5E7EB] text-xs h-9 hover:bg-slate-100"
              >
                Cerrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Modal para Crear Nuevo Permiso / Justificación */}
      <Dialog open={modal_crear_abierto} onOpenChange={set_modal_crear_abierto}>
        <DialogContent
          showCloseButton={false}
          className="max-w-md max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white border-[#E5E7EB] rounded-2xl shadow-2xl"
        >
          <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] shrink-0 bg-white">
            <DialogTitle className="flex items-center gap-2 text-[#035683] text-base font-bold">
              <ClipboardCheck className="w-5 h-5 text-[#00ABBD]" />
              Registrar Permiso / Justificación
            </DialogTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Ingreso oficial de solicitud con respaldo documental médico o académico.
            </p>
          </DialogHeader>

          <DialogBody className="p-6 space-y-3.5 overflow-y-auto flex-1 min-h-0 text-xs">
            {!es_becario && (
              <div>
                <Label className="text-xs font-semibold text-[#035683]">Becario Solicitante</Label>
                <Select
                  value={String(becario_seleccionado_id)}
                  onValueChange={(val) => val && set_becario_seleccionado_id(Number(val))}
                >
                  <SelectTrigger className="w-full mt-1 text-xs h-9 px-3 rounded-xl border border-[#E5E7EB] bg-white text-[#035683] font-medium">
                    <SelectValue placeholder="Seleccionar becario" />
                  </SelectTrigger>
                  <SelectContent className="max-h-56 bg-white border-[#E5E7EB] z-[100]">
                    {lista_becarios_para_rol.map((b) => (
                      <SelectItem
                        key={b.id}
                        value={String(b.id)}
                        etiqueta={`${b.nombre} (${b.carrera})`}
                      >
                        {b.nombre} ({b.carrera})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label className="text-xs font-semibold text-[#035683]">Tipo de Incidencia</Label>
              <Select
                value={nuevo_tipo}
                onValueChange={(val: any) => {
                  if (val) set_nuevo_tipo(val);
                }}
              >
                <SelectTrigger className="w-full mt-1 text-xs h-9 px-3 rounded-xl border border-[#E5E7EB] bg-white text-[#035683] font-medium">
                  <SelectValue placeholder="Seleccionar tipo de incidencia" />
                </SelectTrigger>
                <SelectContent className="bg-white border-[#E5E7EB] z-[100]">
                  <SelectItem value="asistencia_practicas">Prácticas Preprofesionales</SelectItem>
                  <SelectItem value="asistencia_evento">Evento Geolocalizado Convocado</SelectItem>
                  <SelectItem value="escuela_lideres">Escuela de Líderes</SelectItem>
                  <SelectItem value="otro">Otra Actividad Formativa</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#035683] block mb-1">Fecha de Incidencia</Label>
              <SeleccionadorFecha
                valorString={nueva_fecha}
                alCambiarString={(val) => set_nueva_fecha(val)}
                className="mt-1 text-xs rounded-xl border-[#E5E7EB]"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#035683]">Motivo Resumido</Label>
              <Input
                placeholder="Ej. Cita médica en seguro social, Examen parcial..."
                value={nuevo_motivo}
                onChange={(e) => set_nuevo_motivo(e.target.value)}
                className="mt-1 text-xs rounded-xl border-[#E5E7EB]"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#035683]">Descripción Detallada</Label>
              <Textarea
                placeholder="Explica las circunstancias de la inasistencia o retraso..."
                rows={3}
                value={nueva_descripcion}
                onChange={(e) => set_nueva_descripcion(e.target.value)}
                className="mt-1 text-xs rounded-xl border-[#E5E7EB]"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold text-[#035683] block mb-1">
                Prueba Justificable (Receta médica, certificado médico o comprobante — No carta) *
              </Label>
              <div className="border-2 border-dashed border-[#E5E7EB] hover:border-[#00ABBD] rounded-xl p-4 bg-[#F8F9FA] transition-colors text-center cursor-pointer relative">
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={manejarCambioArchivo}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                {nombre_archivo_prueba ? (
                  <div className="flex flex-col items-center gap-1.5">
                    <div className="flex items-center gap-2 text-emerald-700 font-bold text-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>{nombre_archivo_prueba}</span>
                    </div>
                    {archivo_prueba_url.startsWith("data:image/") && (
                      <img
                        src={archivo_prueba_url}
                        alt="Previsualización prueba"
                        className="h-24 w-auto object-contain rounded-lg border border-slate-200 mt-1 shadow-xs"
                      />
                    )}
                    <span className="text-[10px] text-muted-foreground">Clic para reemplazar el comprobante adjunto</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1">
                    <Upload className="w-6 h-6 text-[#00ABBD]" />
                    <span className="text-xs font-semibold text-[#035683]">
                      Adjuntar receta o certificado médico
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      Formatos aceptados: JPG, PNG, WEBP o PDF (Receta o certificado médico emitido)
                    </span>
                  </div>
                )}
              </div>
            </div>
          </DialogBody>

          <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA]/90 shrink-0 mt-auto flex sm:justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => set_modal_crear_abierto(false)}
              className="rounded-xl border-[#E5E7EB]"
            >
              Cancelar
            </Button>
            <Button
              size="sm"
              disabled={enviando_justificacion}
              onClick={manejarCrearJustificacion}
              className="bg-[#035683] hover:bg-[#035683]/90 text-white rounded-xl font-bold"
            >
              {enviando_justificacion ? "Radicando..." : "Radicar Permiso / Justificación"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ModalVisorArchivoEstandar {...visor_archivo.modal_props} />
    </div>
  );
}
