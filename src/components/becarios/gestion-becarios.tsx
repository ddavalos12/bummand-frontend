"use client";

import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SeleccionadorFecha } from "@/components/ui/seleccionador-fecha";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import {
  generarOpcionesCarreras,
  generarOpcionesIglesias,
} from "./constantes-academicas-eclesiales";
import { ModalVisorDocumentoBecario } from "./modal-visor-documento-becario";
import { BotonSolicitudVerificacion } from "./boton-solicitud-verificacion";
import { Switch } from "@/components/ui/switch";
import {
  Search,
  Plus,
  UserCheck,
  Building2,
  GraduationCap,
  Mail,
  ShieldAlert,
  UserCog,
  CheckCircle2,
  Clock,
  Send,
  Lock,
  Edit2,
  Church,
  Phone,
  MapPin,
  Eye,
  Calendar,
  Sparkles,
  Award,
  Trash2,
  FileCheck,
  Users,
  UserPlus,
  Printer,
  Download,
  Loader2,
  Smartphone,
  Bus,
  Upload,
  FileText,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { clienteApi } from "@/lib/cliente-api";
import { useConsulta } from "@/hooks/useConsulta";
import { useConfirmacionDialogo } from "@/hooks/useConfirmacionDialogo";
import { usarAutenticacion } from "@/contextos/autenticacion-contexto";
import {
  esAdministradorAutenticado,
  esMentorAutenticado,
} from "@/lib/filtro-mentor";
import { InsigniaBecariosDesignados } from "@/components/ui/insignia-becarios-designados";
import { toast } from "sonner";
import { descargarPdfConResiliencia } from "@/lib/generador-pdf-cliente";
import {
  coincideTextoMesPeriodo,
  formatearHorasDecimalAHhmmss,
  generarMesesGestion,
  obtenerEtiquetaRangoGestion,
  obtenerMesActualLaPaz,
} from "@/lib/fechas-institucionales";
import {
  obtenerExtractoMensualAsistencia,
  generarExtractoMensualDeterminista,
  type RespuestaExtractoMensual,
} from "@/servicios/asistencia.servicio";

export interface HorasMesHistorico {
  mes: string;
  horas_realizadas: number;
  meta_horas: number;
  porcentaje: number;
  estado: "cumplido" | "en_progreso" | "en_riesgo";
}

export interface SedePracticaOpcion {
  id: number;
  nombre: string;
  radio_tolerancia_m?: number;
  direccion?: string | null;
}

export interface IglesiaCatalogoOpcion {
  id: number;
  nombre: string;
}

export interface BecarioVista {
  id: number;
  nombre: string;
  ci: string;
  expedicion: string;
  complemento?: string;
  estado_civil: string;
  sexo: "M" | "F";
  carrera: string;
  universidad: string;
  ceti: number;
  celular: string;
  correo: string;
  fecha_nacimiento: string;
  edad: number;
  direccion: string;
  ciudad: string;
  iglesia: string;
  iglesia_id?: number | null;
  lugar_practica: string;
  lugar_practica_id?: number | null;
  supervisor_id?: number | null;
  tutor_nombre: string;
  tutor_correo: string;
  estado: "activo" | "pendiente_validacion";
  horas_mes_actual: number;
  horas_meta_mes: number;
  historial_horas_mes: HorasMesHistorico[];
  tiene_usuario?: boolean;
  usuario_id?: number | null;
  url_carnet?: string;
  nombre_archivo_carnet?: string;
  url_kardex?: string;
  nombre_archivo_kardex?: string;
  fecha_subida_documentos?: string;
  modalidad_pasajes?: "solo_ida" | "ida_y_vuelta";
  configuracion_pasajes_actividades?: {
    practicas?: "solo_ida" | "ida_y_vuelta";
    escuela_lideres?: "solo_ida" | "ida_y_vuelta";
    acciones_servicio?: "solo_ida" | "ida_y_vuelta";
  };
}

// Terminaciones y extensiones departamentales oficiales de Cédula de Identidad en Bolivia (SEGIP)
export const TERMINACIONES_CI_BOLIVIA = [
  { codigo: "LP", departamento: "La Paz" },
  { codigo: "SC", departamento: "Santa Cruz" },
  { codigo: "CB", departamento: "Cochabamba" },
  { codigo: "OR", departamento: "Oruro" },
  { codigo: "PT", departamento: "Potosí" },
  { codigo: "TJ", departamento: "Tarija" },
  { codigo: "CH", departamento: "Chuquisaca" },
  { codigo: "BN", departamento: "Beni" },
  { codigo: "PA", departamento: "Pando" },
  { codigo: "QR", departamento: "Extranjero / Naturalizado" },
] as const;

export interface SupervisorInstitucional {
  id: number;
  nombre: string;
  correo: string;
  sedes?: string[];
}

export const SEDE_INSTITUCIONAL_POR_DEFECTO = "Oficina Central Diaconía IFD - El Alto";

export const SUPERVISORES_CATALOGO_BASE: SupervisorInstitucional[] = [
  { id: 45, nombre: "Adams Callejas", correo: "adams.callejas@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 36, nombre: "Alberto Iber Leon Coronado", correo: "alberto.leon@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 55, nombre: "Alejandra Lizeth Romay Valdez", correo: "alejandra.romay@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 47, nombre: "Anai Linda Paye Fabian", correo: "anai.paye@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 2, nombre: "Angel Javier Ali Paz", correo: "angel.ali@bumand.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 42, nombre: "Brian Marcelo Siles Loras", correo: "brian.siles@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 44, nombre: "Carlos Alanoca Pari", correo: "carlos.alanoca@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 39, nombre: "Cheryl Lissett Zegarra Corminales", correo: "cheryl.zegarra@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 28, nombre: "Claudia Consuelo Cabrera Delgado", correo: "claudia.cabrera@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 38, nombre: "Eilen Astorga", correo: "eilen.astorga@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 30, nombre: "Elsa Quinteros Aquino", correo: "elsa.quinteros@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 50, nombre: "Fernando Castillo Vedia", correo: "fernando.castillo@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 34, nombre: "Franz Raul Salazar Vasquez", correo: "franz.salazar@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 31, nombre: "Hugo Seifert", correo: "hugo.seifert@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 49, nombre: "Jaime Rodrigo Poma Cruz", correo: "jaime.poma@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 52, nombre: "Jenny Ramos Ticona", correo: "jenny.ramos@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 40, nombre: "Juan Perez", correo: "juan.perez@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 51, nombre: "María Angélica Crespo Patzi", correo: "maria.crespo@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 48, nombre: "Maritza Aguilar Rodrigo", correo: "maritza.aguilar@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 32, nombre: "Max Arthur Reynoso Espinoza", correo: "max.reynoso@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 33, nombre: "Mildrette Rojas Soliz", correo: "mildrette.rojas@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 54, nombre: "Pamela Sanchez Cachi", correo: "pamela.sanchez@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 53, nombre: "Raisa Noelia Arce Humerez", correo: "raisa.arce@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 37, nombre: "Ramiro Riera", correo: "ramiro.riera@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 35, nombre: "Reynaldo Alavi Paz", correo: "reynaldo.alavi@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 41, nombre: "Ricardo Martin Menacho Salas", correo: "ricardo.menacho@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 43, nombre: "Samuel Martín Durán Baspineiro", correo: "samuel.duran@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
  { id: 46, nombre: "Walter Laime Poma", correo: "walter.laime@diaconia.bo", sedes: ["Oficina Central Diaconía IFD - El Alto"] },
];

export const SUPERVISORES_INSTITUCIONALES = SUPERVISORES_CATALOGO_BASE;

export function resolverSupervisor(
  criterio: string | number | undefined | null,
  catalogo: SupervisorInstitucional[] = SUPERVISORES_CATALOGO_BASE
): SupervisorInstitucional {
  if (!criterio) return catalogo[0] || SUPERVISORES_CATALOGO_BASE[0];

  const id_num = Number(criterio);
  if (!Number.isNaN(id_num) && id_num > 0) {
    const por_id = catalogo.find((s) => s.id === id_num);
    if (por_id) return por_id;
  }

  const str = String(criterio).toLowerCase().trim();

  const por_correo = catalogo.find((s) => s.correo.toLowerCase().trim() === str);
  if (por_correo) return por_correo;

  const prefijo_criterio = str.includes("@") ? str.split("@")[0] : str;
  const por_prefijo = catalogo.find(
    (s) => s.correo.toLowerCase().split("@")[0] === prefijo_criterio
  );
  if (por_prefijo) return por_prefijo;

  const por_nombre_exacto = catalogo.find((s) => s.nombre.toLowerCase().trim() === str);
  if (por_nombre_exacto) return por_nombre_exacto;

  if (str.includes("claudia") && str.includes("cabrera")) {
    const s = catalogo.find((item) => item.id === 28);
    if (s) return s;
  }
  if (str.includes("angel") && str.includes("ali")) {
    const s = catalogo.find((item) => item.id === 2);
    if (s) return s;
  }

  const por_nombre_parcial = catalogo.find(
    (s) => s.nombre.toLowerCase().includes(str) || str.includes(s.nombre.toLowerCase())
  );
  if (por_nombre_parcial) return por_nombre_parcial;

  return catalogo[0] || SUPERVISORES_CATALOGO_BASE[0];
}

/**
 * Función de determinación de pertenencia de becario a un supervisor institucional.
 * Comprueba id numérico de supervisor, coincidencia de correo principal o correos alternativos/adicionales, o nombre de tutor.
 */
export function esBecarioDeSupervisor(becario: BecarioVista, usuarioActual: any): boolean {
  if (!usuarioActual) return false;
  if (becario.supervisor_id && Number(becario.supervisor_id) === Number(usuarioActual.id)) {
    return true;
  }
  if (becario.tutor_correo) {
    const c_tut = String(becario.tutor_correo).toLowerCase().trim();
    const p_tut = c_tut.split("@")[0];
    const correos_supervisor: string[] = [
      usuarioActual.correo,
      usuarioActual.correo_alternativo,
      ...(Array.isArray(usuarioActual.correos_adicionales)
        ? usuarioActual.correos_adicionales.map((item: any) =>
            typeof item === "string" ? item : item?.correo
          )
        : []),
    ]
      .filter(Boolean)
      .map((c) => String(c).toLowerCase().trim());

    for (const c_usr of correos_supervisor) {
      if (c_usr === c_tut) return true;
      const p_usr = c_usr.split("@")[0];
      if (p_usr && p_tut && p_usr === p_tut) return true;
    }
  }
  if (usuarioActual.nombre && becario.tutor_nombre) {
    const n_usr = String(usuarioActual.nombre).toLowerCase().trim();
    const n_tut = String(becario.tutor_nombre).toLowerCase().trim();
    if (n_usr === n_tut || n_tut.includes(n_usr) || n_usr.includes(n_tut)) {
      return true;
    }
  }
  return false;
}

const BECARIOS_INICIALES: BecarioVista[] = [];

function normalizarTextoComparacion(valor: string | null | undefined): string {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function resolverSedePractica(
  criterio_id: number | null | undefined,
  criterio_nombre: string | null | undefined,
  catalogo: SedePracticaOpcion[]
): SedePracticaOpcion | null {
  if (!Array.isArray(catalogo) || catalogo.length === 0) return null;

  const id_num = Number(criterio_id);
  if (Number.isFinite(id_num) && id_num > 0) {
    const por_id = catalogo.find((s) => s.id === id_num);
    if (por_id) return por_id;
  }

  const nombre_norm = normalizarTextoComparacion(criterio_nombre);
  if (nombre_norm) {
    const por_nombre_exacto = catalogo.find(
      (s) => normalizarTextoComparacion(s.nombre) === nombre_norm
    );
    if (por_nombre_exacto) return por_nombre_exacto;

    const por_nombre_parcial = catalogo.find((s) => {
      const s_norm = normalizarTextoComparacion(s.nombre);
      return s_norm.includes(nombre_norm) || nombre_norm.includes(s_norm);
    });
    if (por_nombre_parcial) return por_nombre_parcial;
  }

  return null;
}

function esAgenciaNueva(sede: SedePracticaOpcion | null | undefined): boolean {
  if (!sede) return false;
  if (sede.id >= 4) return true;
  const nombre_norm = normalizarTextoComparacion(sede.nombre);
  return (
    !nombre_norm.includes("oficina central") &&
    !nombre_norm.includes("agencias rotativas") &&
    !nombre_norm.includes("agencia rotativa")
  );
}

function resolverIglesiaIdPorNombre(
  nombre_iglesia: string | null | undefined,
  iglesia_id_previo: number | null | undefined,
  nombre_iglesia_previo: string | null | undefined,
  catalogo_iglesias: IglesiaCatalogoOpcion[]
): number | undefined {
  const nombre_norm = normalizarTextoComparacion(nombre_iglesia);
  if (nombre_norm && catalogo_iglesias.length > 0) {
    const exacta = catalogo_iglesias.find(
      (ig) => normalizarTextoComparacion(ig.nombre) === nombre_norm
    );
    if (exacta) return exacta.id;
  }
  if (
    iglesia_id_previo &&
    Number(iglesia_id_previo) > 0 &&
    nombre_norm === normalizarTextoComparacion(nombre_iglesia_previo)
  ) {
    return Number(iglesia_id_previo);
  }
  return undefined;
}

function extraerMensajeErrorApi(error: unknown, respaldo: string): string {
  if (!error) return respaldo;
  if (typeof error === "string" && error.trim()) return error.trim();
  const err = error as any;
  if (typeof err?.datos?.mensaje === "string" && err.datos.mensaje.trim()) {
    return err.datos.mensaje.trim();
  }
  if (Array.isArray(err?.datos?.message) && err.datos.message.length > 0) {
    return err.datos.message.join(", ");
  }
  if (typeof err?.datos?.message === "string" && err.datos.message.trim()) {
    return err.datos.message.trim();
  }
  if (typeof err?.mensaje === "string" && err.mensaje.trim()) {
    return err.mensaje.trim();
  }
  if (typeof err?.message === "string" && err.message.trim()) {
    return err.message.trim();
  }
  return respaldo;
}

function normalizarBecario(remoto: any): BecarioVista {
  if (!remoto || typeof remoto !== "object") {
    return {
      id: 0,
      nombre: "Becario Institucional",
      ci: "0000000",
      expedicion: "LP",
      estado_civil: "Soltero(a)",
      sexo: "M",
      carrera: "No especificada",
      universidad: "No especificada",
      ceti: 1,
      celular: "00000000",
      correo: "",
      fecha_nacimiento: "01/01/2000",
      edad: 20,
      direccion: "",
      ciudad: "El Alto",
      iglesia: "",
      iglesia_id: null,
      lugar_practica: "Oficina Central Diaconía IFD - El Alto",
      lugar_practica_id: null,
      supervisor_id: null,
      tutor_nombre: "",
      tutor_correo: "",
      estado: "activo",
      horas_mes_actual: 0,
      horas_meta_mes: 36.0,
      historial_horas_mes: [],
    };
  }

  const ci_str = remoto.ci ? String(remoto.ci).trim() : "";

  const nombre =
    (typeof remoto.nombre === "string" && remoto.nombre.trim() !== "" ? remoto.nombre : null) ||
    (remoto.usuario && typeof remoto.usuario.nombre === "string" ? remoto.usuario.nombre : null) ||
    "Becario Institucional";

  const correo =
    (typeof remoto.correo === "string" && remoto.correo.trim() !== "" ? remoto.correo : null) ||
    (remoto.usuario && typeof remoto.usuario.correo === "string" ? remoto.usuario.correo : null) ||
    `${(nombre || "becario").toLowerCase().replace(/\s+/g, "")}@diaconia.bo`;

  const iglesia =
    typeof remoto.iglesia === "string"
      ? remoto.iglesia
      : remoto.iglesia?.nombre || "Iglesia Institucional";

  const iglesia_id =
    remoto.iglesia_id != null && Number(remoto.iglesia_id) > 0
      ? Number(remoto.iglesia_id)
      : remoto.iglesia && typeof remoto.iglesia === "object" && Number(remoto.iglesia.id) > 0
      ? Number(remoto.iglesia.id)
      : null;

  const lugar_practica =
    typeof remoto.lugar_practica === "string"
      ? remoto.lugar_practica
      : remoto.lugar_practica?.nombre || "Oficina Central Diaconía IFD - El Alto";

  const lugar_practica_id =
    remoto.lugar_practica_id != null && Number(remoto.lugar_practica_id) > 0
      ? Number(remoto.lugar_practica_id)
      : remoto.lugar_practica &&
        typeof remoto.lugar_practica === "object" &&
        Number(remoto.lugar_practica.id) > 0
      ? Number(remoto.lugar_practica.id)
      : null;

  const tutor_nombre =
    remoto.tutor_nombre ||
    remoto.supervisor?.nombre ||
    "";

  const tutor_correo =
    remoto.tutor_correo ||
    remoto.supervisor?.correo ||
    "";

  const supervisor_id =
    remoto.supervisor_id ??
    (remoto.supervisor ? remoto.supervisor.id : null);

  const horas_mes_actual =
    typeof remoto.horas_mes_actual === "number"
      ? remoto.horas_mes_actual
      : 0;

  const horas_meta_mes =
    typeof remoto.horas_meta_mes === "number"
      ? remoto.horas_meta_mes
      : 36.0;

  const historial_horas_mes: HorasMesHistorico[] =
    Array.isArray(remoto.historial_horas_mes) && remoto.historial_horas_mes.length > 0
      ? remoto.historial_horas_mes
      : [];

  const estado: "activo" | "pendiente_validacion" =
    remoto.estado === "activo" || remoto.estado === "pendiente_validacion"
      ? remoto.estado
      : remoto.datos_validados === false || remoto.confirmacion_datos_pendiente
      ? "pendiente_validacion"
      : "activo";

  const exp_raw = (remoto.expedicion || remoto.lugar_expedicion || "LP").trim().toUpperCase();

  return {
    id: remoto.id || 1,
    nombre,
    ci: ci_str || "0000000",
    expedicion: TERMINACIONES_CI_BOLIVIA.some((t) => t.codigo === exp_raw) ? exp_raw : "LP",
    complemento: remoto.complemento || (ci_str.includes("-") ? ci_str.split("-")[1]?.trim().toUpperCase() : undefined),
    estado_civil: remoto.estado_civil || "Soltero(a)",
    sexo: remoto.sexo === "M" || remoto.sexo === "F" ? remoto.sexo : "M",
    carrera: remoto.carrera || "Carrera Universitaria",
    universidad: remoto.universidad || "Universidad Mayor de San Andrés",
    ceti: typeof remoto.ceti === "number" ? remoto.ceti : 1,
    celular: remoto.celular || "70000000",
    correo,
    fecha_nacimiento: remoto.fecha_nacimiento || "01/01/2000",
    edad: typeof remoto.edad === "number" ? remoto.edad : 22,
    direccion: remoto.direccion || "Zona Central",
    ciudad: remoto.ciudad || "El Alto",
    iglesia,
    iglesia_id,
    lugar_practica,
    lugar_practica_id,
    supervisor_id,
    tutor_nombre,
    tutor_correo,
    estado,
    horas_mes_actual,
    horas_meta_mes,
    historial_horas_mes,
    tiene_usuario: remoto.usuario !== undefined || remoto.usuario_id !== undefined
      ? Boolean(remoto.usuario || remoto.usuario_id)
      : true,
    usuario_id: remoto.usuario_id ?? (remoto.usuario ? remoto.usuario.id : null),
    url_carnet: remoto.url_carnet,
    nombre_archivo_carnet: remoto.nombre_archivo_carnet || `CI_${ci_str || "doc"}.pdf`,
    url_kardex: remoto.url_kardex,
    nombre_archivo_kardex: remoto.nombre_archivo_kardex || `Kardex_2026_${remoto.universidad || "UMSA"}.pdf`,
    fecha_subida_documentos: remoto.fecha_subida_documentos || "2026-02-15",
    modalidad_pasajes: (remoto.modalidad_pasajes as any) || "ida_y_vuelta",
    configuracion_pasajes_actividades: (remoto.configuracion_pasajes_actividades as any) || {
      practicas: "ida_y_vuelta",
      escuela_lideres: "ida_y_vuelta",
      acciones_servicio: "ida_y_vuelta",
    },
  };
}

export function GestionBecarios() {
  const { usuario } = usarAutenticacion();
  const [descargando_pdf_estudiante, set_descargando_pdf_estudiante] = useState<string | null>(null);

  const descargarExpedienteRecorridosEstudiante = async (
    becario_id: number,
    nombre: string,
    mes_consulta = obtenerMesActualLaPaz()
  ) => {
    try {
      set_descargando_pdf_estudiante('recorridos_' + becario_id);
      toast.info('Generando expediente mensual de recorridos...', {
        description: 'Estudiante: ' + nombre + ' · Mes: ' + mes_consulta,
      });
      await descargarPdfConResiliencia(
        '/pdf/recorridos-estudiante/' + becario_id + '?mes=' + mes_consulta,
        'Expediente_Recorridos_' + nombre.replace(/\s+/g, '_') + '_' + mes_consulta.replace('-', '_') + '.pdf',
        'recorridos_estudiante',
        { becario_id, mes: mes_consulta }
      );
      toast.success('Expediente de recorridos descargado exitosamente');
    } catch (_e) {
      toast.error('Error al exportar el expediente de recorridos en PDF');
    } finally {
      set_descargando_pdf_estudiante(null);
    }
  };

  const descargarAsistenciaMensualEstudiante = async (
    becario_id: number,
    nombre: string,
    mes_consulta = obtenerMesActualLaPaz()
  ) => {
    try {
      set_descargando_pdf_estudiante('asistencia_' + becario_id);
      toast.info('Generando kárdex de asistencia mensual...', {
        description: 'Estudiante: ' + nombre + ' · Mes: ' + mes_consulta,
      });
      await descargarPdfConResiliencia(
        '/pdf/asistencia-estudiante/' + becario_id + '?mes=' + mes_consulta,
        'Asistencia_Mensual_' + nombre.replace(/\s+/g, '_') + '_' + mes_consulta.replace('-', '_') + '.pdf',
        'asistencia_estudiante',
        { becario_id, mes: mes_consulta }
      );
      toast.success('Kárdex de asistencia mensual descargado exitosamente');
    } catch (_e) {
      toast.error('Error al exportar la asistencia mensual en PDF');
    } finally {
      set_descargando_pdf_estudiante(null);
    }
  };
  const es_admin = esAdministradorAutenticado(usuario);
  const es_supervisor = esMentorAutenticado(usuario);

  const [lista_becarios, set_lista_becarios] = useState<BecarioVista[]>([]);
  const [sedes_bd, set_sedes_bd] = useState<SedePracticaOpcion[]>([]);
  const [iglesias_bd, set_iglesias_bd] = useState<IglesiaCatalogoOpcion[]>([]);
  const [busqueda, set_busqueda] = useState("");
  const [modal_abierto, set_modal_abierto] = useState(false);

  // Estados para modales de Horas y Ficha Completa
  const [becario_horas_modal, set_becario_horas_modal] = useState<BecarioVista | null>(null);
  const [becario_ficha_modal, set_becario_ficha_modal] = useState<BecarioVista | null>(null);

  // Estados y sincronización interactiva para Modal de Extracto Bancario de Horas (BKL-07)
  const [modal_horas_mes_seleccionado, set_modal_horas_mes_seleccionado] = useState<string>(
    () => obtenerMesActualLaPaz()
  );
  const [modal_horas_busqueda_mes, set_modal_horas_busqueda_mes] = useState<string>("");
  const [modal_horas_vista, set_modal_horas_vista] = useState<"extracto_diario" | "resumen_mensual">("extracto_diario");
  const [modal_horas_datos, set_modal_horas_datos] = useState<RespuestaExtractoMensual | null>(null);
  const [modal_horas_cargando, set_modal_horas_cargando] = useState<boolean>(false);

  useEffect(() => {
    if (!becario_horas_modal) return;
    let montado = true;
    async function cargarExtractoModal() {
      set_modal_horas_cargando(true);
      try {
        const resp = await obtenerExtractoMensualAsistencia(
          modal_horas_mes_seleccionado,
          becario_horas_modal?.id
        );
        if (montado && resp) set_modal_horas_datos(resp);
      } catch {
        if (montado) {
          set_modal_horas_datos(
            generarExtractoMensualDeterminista(becario_horas_modal?.id || 1, modal_horas_mes_seleccionado)
          );
        }
      } finally {
        if (montado) set_modal_horas_cargando(false);
      }
    }
    cargarExtractoModal();
    return () => {
      montado = false;
    };
  }, [becario_horas_modal, modal_horas_mes_seleccionado]);

  useEffect(() => {
    let montado = true;
    clienteApi
      .get<any[]>("/api/lugares-practica")
      .then((res) => {
        if (!montado || !Array.isArray(res) || res.length === 0) return;
        const sedes_tipadas: SedePracticaOpcion[] = res
          .map((l) => {
            const id_num = Number(l?.id);
            const nombre_limpio = String(l?.nombre || "").trim();
            const radio = Number(l?.radio_tolerancia_m ?? l?.radioToleranciaM ?? 0);
            return {
              id: id_num,
              nombre: nombre_limpio,
              radio_tolerancia_m: Number.isFinite(radio) && radio > 0 ? radio : undefined,
              direccion: l?.direccion ?? null,
            };
          })
          .filter((s) => Number.isFinite(s.id) && s.id > 0 && s.nombre.length > 0);

        if (sedes_tipadas.length > 0) {
          set_sedes_bd(sedes_tipadas);
          set_nuevo_lugar_id((prev) => prev ?? sedes_tipadas[0].id);
          set_nuevo_lugar((prev) =>
            prev && prev !== SEDE_INSTITUCIONAL_POR_DEFECTO ? prev : sedes_tipadas[0].nombre
          );
          set_sede_masiva_id((prev) => prev ?? sedes_tipadas[0].id);
        }
      })
      .catch(() => {});

    clienteApi
      .get<any[]>("/api/iglesias")
      .then((res) => {
        if (!montado || !Array.isArray(res)) return;
        const iglesias_tipadas: IglesiaCatalogoOpcion[] = res
          .map((ig) => ({
            id: Number(ig?.id),
            nombre: String(ig?.nombre || "").trim(),
          }))
          .filter((ig) => Number.isFinite(ig.id) && ig.id > 0 && ig.nombre.length > 0);
        if (iglesias_tipadas.length > 0) {
          set_iglesias_bd(iglesias_tipadas);
        }
      })
      .catch(() => {});

    return () => {
      montado = false;
    };
  }, []);

  const { datos: becarios_remotos, invalidar } = useConsulta<BecarioVista[]>(
    `lista_becarios_${usuario?.id || "global"}`,
    async () => {
      try {
        const respuesta = await clienteApi.get<any[]>("/api/becarios");
        if (Array.isArray(respuesta)) {
          const normalizados = respuesta.map(normalizarBecario);
          if (esMentorAutenticado(usuario)) {
            return normalizados.filter((b) => esBecarioDeSupervisor(b, usuario));
          }
          return normalizados;
        }
      } catch {
        return [];
      }
      return [];
    },
    {
      datos_iniciales: [],
    }
  );

  useEffect(() => {
    if (becarios_remotos && Array.isArray(becarios_remotos)) {
      set_lista_becarios(becarios_remotos);
    }
  }, [becarios_remotos]);

  // Lista adaptada al rol: el supervisor SÓLO ve a los becarios que supervisa
  const lista_para_rol = useMemo(() => {
    if (es_supervisor) {
      return lista_becarios.filter((b) => esBecarioDeSupervisor(b, usuario));
    }
    return lista_becarios;
  }, [lista_becarios, es_supervisor, usuario]);

  // Estados del formulario nuevo becario (Estandarizado Bolivia SEGIP)
  const [nuevo_nombre, set_nuevo_nombre] = useState("");
  const [nuevo_ci, set_nuevo_ci] = useState("");
  const [nuevo_expedicion, set_nuevo_expedicion] = useState("LP");
  const [nuevo_complemento, set_nuevo_complemento] = useState("");
  const [nueva_carrera, set_nueva_carrera] = useState("");
  const [nueva_universidad, set_nueva_universidad] = useState("UMSA");
  const [nueva_iglesia, set_nueva_iglesia] = useState("");
  const [nuevo_lugar, set_nuevo_lugar] = useState(SEDE_INSTITUCIONAL_POR_DEFECTO);
  const [nuevo_lugar_id, set_nuevo_lugar_id] = useState<number | null>(null);
  const [nuevo_estado, set_nuevo_estado] = useState<"pendiente_validacion" | "activo">("pendiente_validacion");
  const [nuevo_documento_nombre, set_nuevo_documento_nombre] = useState("");
  const [nuevo_documento_url, set_nuevo_documento_url] = useState("");
  const [nuevo_documento_tamano, set_nuevo_documento_tamano] = useState("");

  // Documentos específicos de identidad y académicos
  const [nuevo_carnet_nombre, set_nuevo_carnet_nombre] = useState("");
  const [nuevo_carnet_url, set_nuevo_carnet_url] = useState("");
  const [nuevo_carnet_tamano, set_nuevo_carnet_tamano] = useState("");

  const [nuevo_kardex_nombre, set_nuevo_kardex_nombre] = useState("");
  const [nuevo_kardex_url, set_nuevo_kardex_url] = useState("");
  const [nuevo_kardex_tamano, set_nuevo_kardex_tamano] = useState("");

  const [guardando_becario, set_guardando_becario] = useState(false);

  // Estados para Modal de Edición de Becario (Exclusivo Administrador)
  const [modal_editar_abierto, set_modal_editar_abierto] = useState(false);
  const [becario_a_editar, set_becario_a_editar] = useState<BecarioVista | null>(null);
  const [edit_nombre, set_edit_nombre] = useState("");
  const [edit_ci, set_edit_ci] = useState("");
  const [edit_expedicion, set_edit_expedicion] = useState("LP");
  const [edit_complemento, set_edit_complemento] = useState("");
  const [edit_carrera, set_edit_carrera] = useState("");
  const [edit_universidad, set_edit_universidad] = useState("UMSA");
  const [edit_correo, set_edit_correo] = useState("");
  const [edit_celular, set_edit_celular] = useState("");
  const [edit_sexo, set_edit_sexo] = useState<"M" | "F">("F");
  const [edit_estado_civil, set_edit_estado_civil] = useState("Soltero(a)");
  const [edit_fecha_nacimiento, set_edit_fecha_nacimiento] = useState("2003-01-01");
  const [edit_direccion, set_edit_direccion] = useState("");
  const [edit_ciudad, set_edit_ciudad] = useState("La Paz");
  const [edit_iglesia, set_edit_iglesia] = useState("");
  const [edit_iglesia_id, set_edit_iglesia_id] = useState<number | null>(null);
  const [edit_sede, set_edit_sede] = useState(SEDE_INSTITUCIONAL_POR_DEFECTO);
  const [edit_sede_id, set_edit_sede_id] = useState<number | null>(null);
  const [error_edicion_modal, set_error_edicion_modal] = useState<string | null>(null);
  const [edit_supervisor, set_edit_supervisor] = useState("");

  // Estados para asignación rápida y masiva de sedes (Pestaña Asignación & Sedes)
  const [becarios_seleccionados_sede, set_becarios_seleccionados_sede] = useState<number[]>([]);
  const [sede_masiva_id, set_sede_masiva_id] = useState<number | null>(null);
  const [guardando_sede_masiva, set_guardando_sede_masiva] = useState(false);
  const [modal_cambiar_sede_abierto, set_modal_cambiar_sede_abierto] = useState(false);
  const [becario_cambio_sede, set_becario_cambio_sede] = useState<BecarioVista | null>(null);
  const [sede_individual_id, set_sede_individual_id] = useState<number | null>(null);
  const [guardando_sede_individual, set_guardando_sede_individual] = useState(false);
  const [error_cambio_sede, set_error_cambio_sede] = useState<string | null>(null);
  const [edit_supervisor_id, set_edit_supervisor_id] = useState<number>(0);
  const [filtro_supervisor_edicion, set_filtro_supervisor_edicion] = useState("");
  const [edit_estado, set_edit_estado] = useState<"activo" | "pendiente_validacion">("activo");
  const [edit_ceti, set_edit_ceti] = useState(1);
  const [edit_horas_meta_mes, set_edit_horas_meta_mes] = useState(36);
  const [edit_carnet_nombre, set_edit_carnet_nombre] = useState("");
  const [edit_carnet_url, set_edit_carnet_url] = useState("");
  const [edit_kardex_nombre, set_edit_kardex_nombre] = useState("");
  const [edit_kardex_url, set_edit_kardex_url] = useState("");
  const [guardando_edicion, set_guardando_edicion] = useState(false);

  // Estados para Modal de Configuración de Pasajes (Solo Ida / Ida y Vuelta - TAREA-14)
  const [modal_pasajes_abierto, set_modal_pasajes_abierto] = useState(false);
  const [becario_pasajes, set_becario_pasajes] = useState<BecarioVista | null>(null);
  const [modalidad_pasajes_gral, set_modalidad_pasajes_gral] = useState<"ida_y_vuelta" | "solo_ida">("ida_y_vuelta");
  const [pasajes_practicas, set_pasajes_practicas] = useState<"ida_y_vuelta" | "solo_ida">("ida_y_vuelta");
  const [pasajes_escuela, set_pasajes_escuela] = useState<"ida_y_vuelta" | "solo_ida">("ida_y_vuelta");
  const [pasajes_servicio, set_pasajes_servicio] = useState<"ida_y_vuelta" | "solo_ida">("ida_y_vuelta");
  const [guardando_config_pasajes, set_guardando_config_pasajes] = useState(false);

  // Estado del Visor de Documentos Oficiales
  const [documento_visor_seleccionado, set_documento_visor_seleccionado] = useState<{
    tipo: "carnet" | "kardex";
    becario: BecarioVista;
  } | null>(null);

  // Catálogos dinámicos para Combobox (Carreras por Universidad e Iglesias Diaconía/BUMAND)
  const opciones_carreras_nuevo = useMemo(
    () => generarOpcionesCarreras(nueva_universidad),
    [nueva_universidad]
  );
  const opciones_carreras_edicion = useMemo(
    () => generarOpcionesCarreras(edit_universidad),
    [edit_universidad]
  );
  const opciones_iglesias = useMemo(
    () => generarOpcionesIglesias(),
    []
  );

  const manejarSubirCarnetNuevo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast.error("Archivo demasiado grande", { description: "El carnet debe ser menor a 15 MB." });
      return;
    }
    const tamano = file.size > 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(file.size / 1024)} KB`;
    set_nuevo_carnet_nombre(file.name);
    set_nuevo_carnet_tamano(tamano);
    const lector = new FileReader();
    lector.onload = () => set_nuevo_carnet_url(lector.result as string);
    lector.readAsDataURL(file);
    toast.success("Cédula de Identidad adjuntada", { description: file.name });
  };

  const manejarSubirKardexNuevo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast.error("Archivo demasiado grande", { description: "El kárdex debe ser menor a 15 MB." });
      return;
    }
    const tamano = file.size > 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(file.size / 1024)} KB`;
    set_nuevo_kardex_nombre(file.name);
    set_nuevo_kardex_tamano(tamano);
    const lector = new FileReader();
    lector.onload = () => set_nuevo_kardex_url(lector.result as string);
    lector.readAsDataURL(file);
    toast.success("Kárdex académico adjuntado", { description: file.name });
  };

  const manejarSubirDocumentoNuevoBecario = (e: React.ChangeEvent<HTMLInputElement>) => {
    manejarSubirCarnetNuevo(e);
  };

  const manejarSubirCarnetEdicion = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    set_edit_carnet_nombre(file.name);
    const lector = new FileReader();
    lector.onload = () => set_edit_carnet_url(lector.result as string);
    lector.readAsDataURL(file);
    toast.success("Carnet actualizado en formulario", { description: file.name });
  };

  const manejarSubirKardexEdicion = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    set_edit_kardex_nombre(file.name);
    const lector = new FileReader();
    lector.onload = () => set_edit_kardex_url(lector.result as string);
    lector.readAsDataURL(file);
    toast.success("Kárdex actualizado en formulario", { description: file.name });
  };

  // Catálogo reactivo de Supervisores Institucionales (cargados dinámicamente desde backend /usuarios?rol=supervisor)
  const [lista_supervisores, set_lista_supervisores] = useState<SupervisorInstitucional[]>(SUPERVISORES_CATALOGO_BASE);
  const [subvista_directorio, set_subvista_directorio] = useState<"becarios" | "supervisores">("becarios");
  const [filtro_tipo_supervisores, set_filtro_tipo_supervisores] = useState<"todos" | "con_becarios" | "disponibles">("todos");
  const [busqueda_supervisores, set_busqueda_supervisores] = useState("");

  // Modal para designar / transferir becario a supervisor
  const [modal_designar_abierto, set_modal_designar_abierto] = useState(false);
  const [supervisor_para_designar, set_supervisor_para_designar] = useState<SupervisorInstitucional | null>(null);
  const [becario_a_designar_id, set_becario_a_designar_id] = useState<number | null>(null);

  // Estado para Asignar / Cambiar Supervisor (Modal)
  const [modal_supervisor_abierto, set_modal_supervisor_abierto] = useState(false);
  const [becario_seleccionado, set_becario_seleccionado] = useState<BecarioVista | null>(null);
  const [supervisor_seleccionado, set_supervisor_seleccionado] = useState("");
  const [supervisor_seleccionado_id, set_supervisor_seleccionado_id] = useState<number>(0);
  const [filtro_supervisor_modal, set_filtro_supervisor_modal] = useState("");

  useEffect(() => {
    let montado = true;
    async function cargarSupervisoresRemotos() {
      try {
        const respuesta = await clienteApi.get<any[]>("/usuarios?rol=supervisor");
        if (montado && Array.isArray(respuesta) && respuesta.length > 0) {
          const catalogo_por_correo = new Map<string, SupervisorInstitucional>();
          const catalogo_por_nombre = new Map<string, SupervisorInstitucional>();
          SUPERVISORES_CATALOGO_BASE.forEach((s) => {
            const correo_norm = (s.correo || "").toLowerCase().trim();
            const nombre_norm = (s.nombre || "").toLowerCase().trim();
            if (correo_norm) catalogo_por_correo.set(correo_norm, s);
            if (nombre_norm) catalogo_por_nombre.set(nombre_norm, s);
          });

          const mapa_por_id = new Map<number, SupervisorInstitucional>();
          const correos_vistos = new Set<string>();

          respuesta.forEach((item) => {
            if (!item?.id) return;
            const id_num = Number(item.id);
            const nombre = String(item.nombre || "Mentor").trim();
            const correo = String(item.correo || "").trim();
            const correo_norm = correo.toLowerCase();
            const nombre_norm = nombre.toLowerCase();

            if (correo_norm && correos_vistos.has(correo_norm)) return;
            if (correo_norm) correos_vistos.add(correo_norm);

            const base =
              (correo_norm ? catalogo_por_correo.get(correo_norm) : undefined) ||
              catalogo_por_nombre.get(nombre_norm);

            const sedes_remotas: string[] =
              Array.isArray(item.sedes) && item.sedes.length > 0
                ? item.sedes.filter(Boolean)
                : item.lugar_practica?.nombre
                ? [String(item.lugar_practica.nombre)]
                : typeof item.sede === "string" && item.sede.trim()
                ? [item.sede.trim()]
                : base?.sedes && base.sedes.length > 0
                ? base.sedes
                : [SEDE_INSTITUCIONAL_POR_DEFECTO];

            mapa_por_id.set(id_num, {
              id: id_num,
              nombre: nombre || base?.nombre || "Mentor",
              correo: correo || base?.correo || "",
              sedes: sedes_remotas,
            });
          });

          const ordenados = Array.from(mapa_por_id.values()).sort((a, b) =>
            a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" })
          );
          set_lista_supervisores(ordenados);
        }
      } catch (error) {
        console.warn("No se pudieron cargar supervisores dinámicos, usando catálogo base de respaldo:", error);
      }
    }
    cargarSupervisoresRemotos();
    return () => {
      montado = false;
    };
  }, []);

  const supervisores_filtrados_modal = useMemo(() => {
    if (!filtro_supervisor_modal.trim()) return lista_supervisores;
    const q = filtro_supervisor_modal.toLowerCase().trim();
    return lista_supervisores.filter(
      (s) => s.nombre.toLowerCase().includes(q) || s.correo.toLowerCase().includes(q)
    );
  }, [lista_supervisores, filtro_supervisor_modal]);

  const supervisores_filtrados_edicion = useMemo(() => {
    if (!filtro_supervisor_edicion.trim()) return lista_supervisores;
    const q = filtro_supervisor_edicion.toLowerCase().trim();
    return lista_supervisores.filter(
      (s) => s.nombre.toLowerCase().includes(q) || s.correo.toLowerCase().includes(q)
    );
  }, [lista_supervisores, filtro_supervisor_edicion]);

  // Estado para Verificación Mensual y Pestañas Temáticas
  const [verificacion_mensual_activa, set_verificacion_mensual_activa] = useState(false);
  const [pestaña_activa, set_pestaña_activa] = useState<"directorio" | "horas" | "sedes" | "validaciones">("directorio");

  const {
    confirmarCierreSinCompletar,
    confirmarEliminacionRegistro,
    confirmarAccionInstitucional,
    DialogoConfirmacionInstitucional,
  } = useConfirmacionDialogo();

  const becarios_en_riesgo = useMemo(() => {
    return lista_para_rol.filter((b) => (b.horas_mes_actual ?? 0) < 27);
  }, [lista_para_rol]);

  const becarios_pendientes = useMemo(() => {
    return lista_para_rol.filter((b) => b.estado === "pendiente_validacion");
  }, [lista_para_rol]);

  const sedes_unicas = useMemo(() => {
    const conjunto = new Set<string>();
    lista_para_rol.forEach((b) => {
      const nombre_sede = typeof b.lugar_practica === "string" ? b.lugar_practica : (b.lugar_practica as any)?.nombre;
      if (nombre_sede) conjunto.add(nombre_sede);
    });
    return Array.from(conjunto);
  }, [lista_para_rol]);

  const estadisticas_supervisores = useMemo(() => {
    const total_supervisores = lista_supervisores.length;
    const asignaciones = lista_supervisores.map((sup) => {
      const correo_sup = (sup.correo || "").toLowerCase().trim();
      const nombre_sup = (sup.nombre || "").toLowerCase().trim();
      const becarios_asignados = lista_para_rol.filter((b) => {
        if (b.supervisor_id != null && Number(b.supervisor_id) === Number(sup.id)) {
          return true;
        }
        if (b.supervisor_id != null && Number(b.supervisor_id) > 0) {
          return false;
        }
        const correo_tut = (b.tutor_correo || "").toLowerCase().trim();
        if (correo_tut && correo_sup && correo_tut === correo_sup) return true;
        if (b.tutor_nombre) {
          const nom_b = b.tutor_nombre.toLowerCase().trim();
          if (nom_b && nombre_sup && (nom_b === nombre_sup || nombre_sup.includes(nom_b) || nom_b.includes(nombre_sup))) {
            return true;
          }
        }
        return false;
      });
      return { supervisor: sup, becarios: becarios_asignados };
    });

    const con_becarios = asignaciones.filter((item) => item.becarios.length > 0).length;
    const sin_becarios = total_supervisores - con_becarios;
    const total_becarios_supervisados = lista_para_rol.filter(
      (b) => Boolean(b.tutor_nombre || b.supervisor_id)
    ).length;

    return {
      total_supervisores,
      con_becarios,
      sin_becarios,
      total_becarios_supervisados,
      asignaciones,
    };
  }, [lista_supervisores, lista_para_rol]);

  const asignaciones_filtradas = useMemo(() => {
    return estadisticas_supervisores.asignaciones.filter(({ supervisor, becarios }) => {
      if (filtro_tipo_supervisores === "con_becarios" && becarios.length === 0) return false;
      if (filtro_tipo_supervisores === "disponibles" && becarios.length > 0) return false;

      if (!busqueda_supervisores.trim()) return true;
      const q = busqueda_supervisores.toLowerCase().trim();
      if (supervisor.nombre.toLowerCase().includes(q)) return true;
      if (supervisor.correo.toLowerCase().includes(q)) return true;
      if (
        becarios.some(
          (b) =>
            b.nombre.toLowerCase().includes(q) ||
            b.ci.includes(q) ||
            b.carrera.toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      return false;
    });
  }, [estadisticas_supervisores, filtro_tipo_supervisores, busqueda_supervisores]);

  const abrirModalDesignarABecario = (supervisor: SupervisorInstitucional) => {
    if (!es_admin) {
      toast.error("Acción restringida: Solo el Administrador puede designar becarios.");
      return;
    }
    set_supervisor_para_designar(supervisor);
    set_becario_a_designar_id(lista_becarios[0]?.id || null);
    set_modal_designar_abierto(true);
  };

  const manejarConfirmarDesignacionBecario = async () => {
    if (!supervisor_para_designar || !becario_a_designar_id) return;
    const becario_dest = lista_becarios.find((b) => b.id === becario_a_designar_id);
    if (!becario_dest) return;

    try {
      await clienteApi.put(`/api/becarios/${becario_dest.id}/asignar-supervisor`, {
        supervisor_id: supervisor_para_designar.id,
      });
    } catch (err_api) {
      console.warn("Persistencia remota falló, aplicando optimista:", err_api);
    }

    set_lista_becarios((prev) =>
      prev.map((b) =>
        b.id === becario_dest.id
          ? {
              ...b,
              supervisor_id: supervisor_para_designar.id,
              tutor_nombre: supervisor_para_designar.nombre,
              tutor_correo: supervisor_para_designar.correo,
            }
          : b
      )
    );

    toast.success("Becario asignado exitosamente", {
      description: `${becario_dest.nombre} ahora está asignado(a) a ${supervisor_para_designar.nombre}.`,
    });
    set_modal_designar_abierto(false);
    set_supervisor_para_designar(null);
    await invalidar();
  };

  const tiene_cambios_nuevo_becario =
    nuevo_nombre.trim() !== "" ||
    nuevo_ci.trim() !== "" ||
    nueva_carrera.trim() !== "" ||
    nueva_iglesia.trim() !== "";

  const intentarCerrarModalBecario = () => {
    confirmarCierreSinCompletar(
      tiene_cambios_nuevo_becario,
      () => {
        set_modal_abierto(false);
        set_nuevo_nombre("");
        set_nuevo_ci("");
        set_nuevo_complemento("");
        set_nueva_carrera("");
        set_nueva_iglesia("");
        set_nuevo_documento_nombre("");
        set_nuevo_documento_url("");
        set_nuevo_documento_tamano("");
        set_nuevo_carnet_nombre("");
        set_nuevo_carnet_url("");
        set_nuevo_carnet_tamano("");
        set_nuevo_kardex_nombre("");
        set_nuevo_kardex_url("");
        set_nuevo_kardex_tamano("");
        set_nuevo_estado("pendiente_validacion");
      },
      "Registro de Nuevo Becario"
    );
  };

  // Filtrado reactivo defensivo contra propiedades nulas o indefinidas
  const busqueda_limpia = (busqueda || "").toLowerCase().trim();
  const becarios_filtrados = lista_para_rol.filter((b) => {
    if (!b) return false;
    const nombre = (b.nombre || "").toLowerCase();
    const ci = String(b.ci || "");
    const carrera = (b.carrera || "").toLowerCase();
    const universidad = (b.universidad || "").toLowerCase();
    const sede = (
      typeof b.lugar_practica === "string"
        ? b.lugar_practica
        : (b.lugar_practica as any)?.nombre || ""
    ).toLowerCase();
    const tutor = (b.tutor_nombre || "").toLowerCase();
    const iglesia = (
      typeof b.iglesia === "string" ? b.iglesia : (b.iglesia as any)?.nombre || ""
    ).toLowerCase();
    return (
      nombre.includes(busqueda_limpia) ||
      ci.includes(busqueda_limpia) ||
      carrera.includes(busqueda_limpia) ||
      universidad.includes(busqueda_limpia) ||
      sede.includes(busqueda_limpia) ||
      tutor.includes(busqueda_limpia) ||
      iglesia.includes(busqueda_limpia)
    );
  });

  useEffect(() => {
    if (!modal_editar_abierto || !becario_a_editar || sedes_bd.length === 0) return;
    if (edit_sede_id != null && edit_sede_id > 0) return;
    const resuelta = resolverSedePractica(
      becario_a_editar.lugar_practica_id,
      edit_sede || becario_a_editar.lugar_practica,
      sedes_bd
    );
    if (resuelta) {
      set_edit_sede_id(resuelta.id);
      set_edit_sede(resuelta.nombre);
    }
  }, [modal_editar_abierto, becario_a_editar, edit_sede_id, edit_sede, sedes_bd]);

  const sede_seleccionada_edicion = useMemo(
    () => resolverSedePractica(edit_sede_id, edit_sede, sedes_bd),
    [edit_sede_id, edit_sede, sedes_bd]
  );

  const sede_seleccionada_creacion = useMemo(
    () => resolverSedePractica(nuevo_lugar_id, nuevo_lugar, sedes_bd),
    [nuevo_lugar_id, nuevo_lugar, sedes_bd]
  );

  const sede_seleccionada_masiva = useMemo(
    () => resolverSedePractica(sede_masiva_id, null, sedes_bd),
    [sede_masiva_id, sedes_bd]
  );

  const sede_seleccionada_individual = useMemo(
    () => resolverSedePractica(sede_individual_id, null, sedes_bd),
    [sede_individual_id, sedes_bd]
  );

  const manejarGuardarBecario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!es_admin) {
      toast.error("Acción restringida: Solo el Administrador puede registrar nuevos becarios.");
      return;
    }
    if (!nuevo_nombre.trim() || !nuevo_ci.trim()) {
      toast.error("El nombre completo y el C.I. son obligatorios");
      return;
    }

    const sede_resuelta = resolverSedePractica(nuevo_lugar_id, nuevo_lugar, sedes_bd);
    if (sedes_bd.length > 0 && !sede_resuelta) {
      toast.error("Debe seleccionar una sede de prácticas válida del catálogo.");
      return;
    }

    const iglesia_id_resuelta = resolverIglesiaIdPorNombre(
      nueva_iglesia,
      null,
      "",
      iglesias_bd
    );

    try {
      set_guardando_becario(true);

      const ci_limpio = nuevo_complemento.trim()
        ? `${nuevo_ci.trim()}-${nuevo_complemento.trim().toUpperCase()}`
        : nuevo_ci.trim();

      const payload: Record<string, unknown> = {
        ci: ci_limpio,
        lugar_expedicion: nuevo_expedicion,
        nombre: nuevo_nombre.trim(),
        carrera: nueva_carrera.trim() || "Ingeniería de Sistemas",
        universidad: nueva_universidad,
        fecha_ingreso: new Date().toISOString().split("T")[0],
        ...(sede_resuelta ? { lugar_practica_id: sede_resuelta.id } : {}),
        ...(iglesia_id_resuelta ? { iglesia_id: iglesia_id_resuelta } : {}),
        ...(nuevo_carnet_url ? { url_carnet: nuevo_carnet_url } : {}),
        ...(nuevo_kardex_url ? { url_kardex: nuevo_kardex_url } : {}),
      };

      const creado_remoto = await clienteApi.post<any>("/api/becarios", payload);

      const nuevo_normalizado = normalizarBecario(creado_remoto);
      const nuevo: BecarioVista = {
        ...nuevo_normalizado,
        lugar_practica_id: sede_resuelta?.id ?? nuevo_normalizado.lugar_practica_id ?? null,
        lugar_practica: sede_resuelta?.nombre || nuevo_normalizado.lugar_practica,
        iglesia: nueva_iglesia.trim() || nuevo_normalizado.iglesia,
        iglesia_id: iglesia_id_resuelta ?? nuevo_normalizado.iglesia_id ?? null,
        nombre_archivo_carnet: nuevo_carnet_nombre || nuevo_normalizado.nombre_archivo_carnet,
        nombre_archivo_kardex: nuevo_kardex_nombre || nuevo_normalizado.nombre_archivo_kardex,
      };

      set_lista_becarios((prev) => [nuevo, ...prev]);
      set_nuevo_nombre("");
      set_nuevo_ci("");
      set_nuevo_complemento("");
      set_nuevo_expedicion("LP");
      set_nueva_carrera("");
      set_nueva_iglesia("");
      set_nuevo_lugar_id(sedes_bd[0]?.id ?? null);
      set_nuevo_lugar(sedes_bd[0]?.nombre ?? SEDE_INSTITUCIONAL_POR_DEFECTO);
      set_nuevo_carnet_nombre("");
      set_nuevo_carnet_url("");
      set_nuevo_carnet_tamano("");
      set_nuevo_kardex_nombre("");
      set_nuevo_kardex_url("");
      set_nuevo_kardex_tamano("");
      set_modal_abierto(false);

      toast.success(`Becario ${nuevo.nombre} registrado exitosamente en nómina.`, {
        description: `C.I. ${nuevo.ci} ${nuevo.expedicion} · Sede: ${nuevo.lugar_practica}.`,
      });
      await invalidar();
    } catch (err: any) {
      const mensaje_error = extraerMensajeErrorApi(
        err,
        "No se pudo registrar el becario en el servidor."
      );
      toast.error("Error al registrar becario", {
        description: mensaje_error,
      });
    } finally {
      set_guardando_becario(false);
    }
  };

  const abrirModalEditarBecario = (becario: BecarioVista) => {
    if (!es_admin) {
      toast.error("Acción restringida: Solo el Administrador puede editar datos de becarios.");
      return;
    }
    set_becario_a_editar(becario);
    set_error_edicion_modal(null);
    set_edit_nombre(becario.nombre || "");

    const partes_ci = (becario.ci || "").split("-");
    set_edit_ci(partes_ci[0] || "");
    set_edit_complemento(partes_ci[1] || becario.complemento || "");

    const exp_normalizada = (becario.expedicion || "LP").trim().toUpperCase();
    const existe_exp = TERMINACIONES_CI_BOLIVIA.some((t) => t.codigo === exp_normalizada);
    set_edit_expedicion(existe_exp ? exp_normalizada : "LP");

    set_edit_carrera(becario.carrera || "");
    set_edit_universidad(becario.universidad || "UMSA");
    set_edit_correo(becario.correo || "");
    set_edit_celular(becario.celular || "");
    set_edit_sexo((becario.sexo as "M" | "F") || "F");
    set_edit_estado_civil(becario.estado_civil || "Soltero(a)");
    set_edit_fecha_nacimiento(becario.fecha_nacimiento || "2003-01-01");
    set_edit_direccion(becario.direccion || "");
    set_edit_ciudad(becario.ciudad || "La Paz");

    const nombre_iglesia_actual =
      typeof becario.iglesia === "string"
        ? becario.iglesia
        : (becario.iglesia as any)?.nombre || "";
    set_edit_iglesia(nombre_iglesia_actual);
    set_edit_iglesia_id(
      becario.iglesia_id ??
        resolverIglesiaIdPorNombre(nombre_iglesia_actual, null, "", iglesias_bd) ??
        null
    );

    const nombre_sede_actual =
      typeof becario.lugar_practica === "string"
        ? becario.lugar_practica
        : (becario.lugar_practica as any)?.nombre || SEDE_INSTITUCIONAL_POR_DEFECTO;
    const sede_resuelta = resolverSedePractica(
      becario.lugar_practica_id,
      nombre_sede_actual,
      sedes_bd
    );
    set_edit_sede_id(sede_resuelta?.id ?? becario.lugar_practica_id ?? null);
    set_edit_sede(sede_resuelta?.nombre || nombre_sede_actual);

    const sup_inicial = resolverSupervisor(
      becario.supervisor_id || becario.tutor_nombre || becario.tutor_correo,
      lista_supervisores
    );
    set_edit_supervisor_id(sup_inicial.id);
    set_edit_supervisor(sup_inicial.nombre);
    set_filtro_supervisor_edicion("");
    set_edit_estado(becario.estado === "activo" ? "activo" : "pendiente_validacion");
    set_edit_ceti(becario.ceti ?? 1);
    set_edit_horas_meta_mes(becario.horas_meta_mes ?? 36);
    set_edit_carnet_nombre(becario.nombre_archivo_carnet || "");
    set_edit_carnet_url(becario.url_carnet || "");
    set_edit_kardex_nombre(becario.nombre_archivo_kardex || "");
    set_edit_kardex_url(becario.url_kardex || "");
    set_modal_editar_abierto(true);
  };

  const guardarEdicionBecario = async () => {
    if (!becario_a_editar) return;
    if (!es_admin) {
      toast.error("Acción restringida: Solo el Administrador puede editar datos.");
      return;
    }
    if (!edit_nombre.trim()) {
      toast.error("El nombre completo es obligatorio.");
      return;
    }
    if (!edit_ci.trim()) {
      toast.error("El número de carnet de identidad (C.I.) es obligatorio.");
      return;
    }

    const sede_resuelta = resolverSedePractica(edit_sede_id, edit_sede, sedes_bd);
    const lugar_practica_id_final =
      sede_resuelta?.id ?? (edit_sede_id && edit_sede_id > 0 ? edit_sede_id : undefined);

    if (sedes_bd.length > 0 && !lugar_practica_id_final) {
      const msg = "Debe seleccionar una sede de prácticas válida del catálogo institucional.";
      set_error_edicion_modal(msg);
      toast.error(msg);
      return;
    }

    set_error_edicion_modal(null);
    set_guardando_edicion(true);
    try {
      const ci_formateado = edit_complemento.trim()
        ? `${edit_ci.trim()}-${edit_complemento.trim().toUpperCase()}`
        : edit_ci.trim();

      const supervisor_encontrado =
        lista_supervisores.find((s) => s.id === edit_supervisor_id) ||
        resolverSupervisor(edit_supervisor, lista_supervisores);

      const iglesia_id_final = resolverIglesiaIdPorNombre(
        edit_iglesia,
        edit_iglesia_id ?? becario_a_editar.iglesia_id,
        becario_a_editar.iglesia,
        iglesias_bd
      );

      const payload_actualizacion: Record<string, unknown> = {
        nombre: edit_nombre.trim(),
        ci: ci_formateado,
        lugar_expedicion: edit_expedicion,
        carrera: edit_carrera.trim(),
        universidad: edit_universidad,
        institucion: "Fundación Diaconía FRIF-IFD",
        celular: edit_celular.trim(),
        estado_civil: edit_estado_civil,
        sexo: edit_sexo,
        fecha_nacimiento: edit_fecha_nacimiento,
        direccion: edit_direccion.trim(),
        ciudad: edit_ciudad.trim(),
        ceti: Number(edit_ceti) || 1,
        ...(lugar_practica_id_final ? { lugar_practica_id: lugar_practica_id_final } : {}),
        ...(iglesia_id_final ? { iglesia_id: iglesia_id_final } : {}),
        ...(supervisor_encontrado?.id > 0 ? { supervisor_id: supervisor_encontrado.id } : {}),
        ...(edit_carnet_url || becario_a_editar.url_carnet
          ? { url_carnet: edit_carnet_url || becario_a_editar.url_carnet }
          : {}),
        ...(edit_kardex_url || becario_a_editar.url_kardex
          ? { url_kardex: edit_kardex_url || becario_a_editar.url_kardex }
          : {}),
      };

      const respuesta_remota = await clienteApi.put<any>(
        `/api/becarios/${becario_a_editar.id}`,
        payload_actualizacion
      );

      const normalizado_servidor = normalizarBecario(respuesta_remota);
      const id_sede_confirmada =
        normalizado_servidor.lugar_practica_id ?? lugar_practica_id_final ?? null;
      const sede_confirmada =
        resolverSedePractica(id_sede_confirmada, edit_sede, sedes_bd) ?? sede_resuelta;

      const becario_actualizado: BecarioVista = {
        ...becario_a_editar,
        ...normalizado_servidor,
        correo: edit_correo.trim() || normalizado_servidor.correo || becario_a_editar.correo,
        iglesia: edit_iglesia.trim() || normalizado_servidor.iglesia || becario_a_editar.iglesia,
        iglesia_id: iglesia_id_final ?? normalizado_servidor.iglesia_id ?? becario_a_editar.iglesia_id ?? null,
        lugar_practica_id: id_sede_confirmada,
        lugar_practica: sede_confirmada?.nombre || normalizado_servidor.lugar_practica || edit_sede,
        supervisor_id: supervisor_encontrado?.id ?? normalizado_servidor.supervisor_id ?? becario_a_editar.supervisor_id,
        tutor_nombre: supervisor_encontrado?.nombre || normalizado_servidor.tutor_nombre || becario_a_editar.tutor_nombre,
        tutor_correo: supervisor_encontrado?.correo || normalizado_servidor.tutor_correo || becario_a_editar.tutor_correo,
        estado: edit_estado,
        horas_mes_actual: becario_a_editar.horas_mes_actual,
        horas_meta_mes: edit_horas_meta_mes,
        nombre_archivo_carnet: edit_carnet_nombre || becario_a_editar.nombre_archivo_carnet,
        nombre_archivo_kardex: edit_kardex_nombre || becario_a_editar.nombre_archivo_kardex,
      };

      set_lista_becarios((prev) =>
        prev.map((b) => (b.id === becario_a_editar.id ? becario_actualizado : b))
      );

      if (becario_ficha_modal && becario_ficha_modal.id === becario_a_editar.id) {
        set_becario_ficha_modal(becario_actualizado);
      }

      await invalidar();

      toast.success("Expediente actualizado en base de datos", {
        description: `${becario_actualizado.nombre} · Sede asignada: ${becario_actualizado.lugar_practica}.`,
      });
      set_modal_editar_abierto(false);
      set_becario_a_editar(null);
      set_error_edicion_modal(null);
    } catch (err: any) {
      const mensaje_error = extraerMensajeErrorApi(
        err,
        "No se pudieron guardar los cambios en el servidor. Verifique la conexión o los datos ingresados."
      );
      set_error_edicion_modal(mensaje_error);
      toast.error("No se pudo guardar la edición del becario", {
        description: mensaje_error,
      });
    } finally {
      set_guardando_edicion(false);
    }
  };

  const abrirModalCambiarSedeBecario = (becario: BecarioVista) => {
    if (!es_admin) {
      toast.error("Acción restringida: Solo el Administrador puede cambiar sedes de práctica.");
      return;
    }
    const sede_actual = resolverSedePractica(
      becario.lugar_practica_id,
      becario.lugar_practica,
      sedes_bd
    );
    set_becario_cambio_sede(becario);
    set_sede_individual_id(sede_actual?.id ?? becario.lugar_practica_id ?? sedes_bd[0]?.id ?? null);
    set_error_cambio_sede(null);
    set_modal_cambiar_sede_abierto(true);
  };

  const guardarCambioSedeIndividual = async () => {
    if (!becario_cambio_sede || !es_admin) return;
    const sede_objetivo = resolverSedePractica(sede_individual_id, null, sedes_bd);
    if (!sede_objetivo) {
      const msg = "Debe seleccionar una sede de prácticas válida.";
      set_error_cambio_sede(msg);
      toast.error(msg);
      return;
    }

    set_error_cambio_sede(null);
    set_guardando_sede_individual(true);
    try {
      await clienteApi.put(`/api/becarios/${becario_cambio_sede.id}`, {
        lugar_practica_id: sede_objetivo.id,
      });

      set_lista_becarios((prev) =>
        prev.map((b) =>
          b.id === becario_cambio_sede.id
            ? {
                ...b,
                lugar_practica_id: sede_objetivo.id,
                lugar_practica: sede_objetivo.nombre,
              }
            : b
        )
      );

      await invalidar();

      toast.success("Sede de prácticas actualizada", {
        description: `${becario_cambio_sede.nombre} fue asignado(a) a ${sede_objetivo.nombre}.`,
      });
      set_modal_cambiar_sede_abierto(false);
      set_becario_cambio_sede(null);
    } catch (err: any) {
      const mensaje_error = extraerMensajeErrorApi(
        err,
        "No se pudo persistir el cambio de sede en el servidor."
      );
      set_error_cambio_sede(mensaje_error);
      toast.error("Error al cambiar la sede", {
        description: mensaje_error,
      });
    } finally {
      set_guardando_sede_individual(false);
    }
  };

  const alternarSeleccionBecarioSede = (becario_id: number) => {
    set_becarios_seleccionados_sede((prev) =>
      prev.includes(becario_id)
        ? prev.filter((id) => id !== becario_id)
        : [...prev, becario_id]
    );
  };

  const alternarSeleccionTodosSede = () => {
    const ids_visibles = becarios_filtrados.map((b) => b.id);
    const todos_marcados =
      ids_visibles.length > 0 &&
      ids_visibles.every((id) => becarios_seleccionados_sede.includes(id));
    if (todos_marcados) {
      set_becarios_seleccionados_sede((prev) => prev.filter((id) => !ids_visibles.includes(id)));
    } else {
      set_becarios_seleccionados_sede((prev) => Array.from(new Set([...prev, ...ids_visibles])));
    }
  };

  const ejecutarAsignacionMasivaSede = async () => {
    if (!es_admin) {
      toast.error("Acción restringida: Solo el Administrador puede reasignar sedes.");
      return;
    }
    if (becarios_seleccionados_sede.length === 0) {
      toast.error("Seleccione al menos un becario en la tabla para asignar sede.");
      return;
    }
    const sede_objetivo = resolverSedePractica(sede_masiva_id, null, sedes_bd);
    if (!sede_objetivo) {
      toast.error("Seleccione una sede destino válida del catálogo.");
      return;
    }

    set_guardando_sede_masiva(true);
    const ids_exitosos: number[] = [];
    const errores: string[] = [];

    try {
      for (const becario_id of becarios_seleccionados_sede) {
        try {
          await clienteApi.put(`/api/becarios/${becario_id}`, {
            lugar_practica_id: sede_objetivo.id,
          });
          ids_exitosos.push(becario_id);
        } catch (err: any) {
          const bec = lista_becarios.find((b) => b.id === becario_id);
          errores.push(
            `${bec?.nombre || `ID #${becario_id}`}: ${extraerMensajeErrorApi(err, "Error de servidor")}`
          );
        }
      }

      if (ids_exitosos.length > 0) {
        set_lista_becarios((prev) =>
          prev.map((b) =>
            ids_exitosos.includes(b.id)
              ? {
                  ...b,
                  lugar_practica_id: sede_objetivo.id,
                  lugar_practica: sede_objetivo.nombre,
                }
              : b
          )
        );
        await invalidar();
      }

      if (errores.length === 0) {
        set_becarios_seleccionados_sede([]);
        toast.success(`Sede asignada a ${ids_exitosos.length} becario(s)`, {
          description: `Sede persistida en base de datos: ${sede_objetivo.nombre}.`,
        });
      } else if (ids_exitosos.length > 0) {
        set_becarios_seleccionados_sede((prev) =>
          prev.filter((id) => !ids_exitosos.includes(id))
        );
        toast.error(
          `Se actualizaron ${ids_exitosos.length}, pero fallaron ${errores.length} becario(s)`,
          {
            description: errores[0],
          }
        );
      } else {
        toast.error("No se pudo actualizar la sede en el servidor", {
          description: errores[0] || "Verifique conexión y permisos.",
        });
      }
    } finally {
      set_guardando_sede_masiva(false);
    }
  };

  const abrirModalAsignarSupervisor = (becario: BecarioVista) => {
    if (!es_admin) {
      toast.error("Acción restringida: Solo el Administrador puede asignar supervisores.");
      return;
    }
    set_becario_seleccionado(becario);
    const sup_inicial = resolverSupervisor(
      becario.supervisor_id || becario.tutor_nombre || becario.tutor_correo,
      lista_supervisores
    );
    set_supervisor_seleccionado_id(sup_inicial.id);
    set_supervisor_seleccionado(sup_inicial.nombre);
    set_filtro_supervisor_modal("");
    set_modal_supervisor_abierto(true);
  };

  const manejarGuardarSupervisor = async () => {
    if (!becario_seleccionado) return;

    const supervisor_encontrado =
      lista_supervisores.find((s) => s.id === supervisor_seleccionado_id) ||
      resolverSupervisor(supervisor_seleccionado, lista_supervisores);

    try {
      await clienteApi.put(`/api/becarios/${becario_seleccionado.id}/asignar-supervisor`, {
        supervisor_id: supervisor_encontrado.id,
      });
    } catch (err_api) {
      console.warn("Fallo persistencia remota de supervisor, aplicando optimista local:", err_api);
    }

    set_lista_becarios((prev) =>
      prev.map((b) =>
        b.id === becario_seleccionado.id
          ? {
              ...b,
              supervisor_id: supervisor_encontrado.id,
              tutor_nombre: supervisor_encontrado.nombre,
              tutor_correo: supervisor_encontrado.correo,
            }
          : b
      )
    );

    toast.success(
      `Mentor ${supervisor_encontrado.nombre} asignado a ${becario_seleccionado.nombre}`
    );
    set_modal_supervisor_abierto(false);
    set_becario_seleccionado(null);
    await invalidar();
  };

  const abrirModalConfigurarPasajes = (becario: BecarioVista) => {
    if (!es_admin) {
      toast.error("Acción restringida: Solo el Administrador puede configurar modalidades de pasaje.");
      return;
    }
    set_becario_pasajes(becario);
    const mod = (becario as any).modalidad_pasajes || "ida_y_vuelta";
    const cfg = (becario as any).configuracion_pasajes_actividades || {};
    set_modalidad_pasajes_gral(mod);
    set_pasajes_practicas(cfg.practicas || mod);
    set_pasajes_escuela(cfg.escuela_lideres || mod);
    set_pasajes_servicio(cfg.acciones_servicio || mod);
    set_modal_pasajes_abierto(true);
  };

  const guardarConfiguracionPasajes = async () => {
    if (!becario_pasajes) return;
    set_guardando_config_pasajes(true);
    try {
      const payload_actividades = {
        practicas: pasajes_practicas,
        escuela_lideres: pasajes_escuela,
        acciones_servicio: pasajes_servicio,
      };

      const usuario_id_valido =
        becario_pasajes.usuario_id && !isNaN(Number(becario_pasajes.usuario_id))
          ? Number(becario_pasajes.usuario_id)
          : undefined;

      await clienteApi.patch(`/api/becarios/${becario_pasajes.id}/configuracion-pasajes`, {
        modalidad_pasajes: modalidad_pasajes_gral,
        configuracion_pasajes_actividades: payload_actividades,
        ci: becario_pasajes.ci,
        nombre: becario_pasajes.nombre,
        usuario_id: usuario_id_valido,
      });

      set_lista_becarios((prev) =>
        prev.map((b) =>
          b.id === becario_pasajes.id
            ? ({
                ...b,
                modalidad_pasajes: modalidad_pasajes_gral,
                configuracion_pasajes_actividades: payload_actividades,
              } as any)
            : b
        )
      );

      toast.success(`Modalidad de pasajes actualizada para ${becario_pasajes.nombre}`, {
        description: `Configuración: ${modalidad_pasajes_gral === "solo_ida" ? "Solo Ida" : "Ida y Vuelta"} guardada.`,
      });
      set_modal_pasajes_abierto(false);
      set_becario_pasajes(null);
      await invalidar();
    } catch (error: any) {
      toast.error(error?.mensaje || error?.message || "Error al actualizar configuración de pasajes");
    } finally {
      set_guardando_config_pasajes(false);
    }
  };

  const manejarValidarBecario = (id: number) => {
    if (!es_admin) {
      toast.error("Solo el Administrador puede validar el estado del becario.");
      return;
    }
    set_lista_becarios((prev) =>
      prev.map((b) => (b.id === id ? { ...b, estado: "activo" } : b))
    );
    toast.success("Expediente del becario validado y marcado como Activo.");
  };

  return (
    <Card className="border-[#E5E7EB] shadow-sm bg-white rounded-xl">
      <Tabs
        value={pestaña_activa}
        onValueChange={(val) => set_pestaña_activa(val as any)}
        className="w-full"
      >
        <CardHeader className="pb-4 border-b border-[#E5E7EB]/60 space-y-4">
          {/* Fila 1: Título y descripción limpia + Badges institucionales */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-xl font-bold font-display text-[#035683]">
                {es_supervisor
                  ? "Becarios Asignados a mi Supervisión"
                  : "Gestión de Becarios y Gobernanza de Expedientes"}
              </CardTitle>
              <CardDescription className="text-muted-foreground text-xs sm:text-sm">
                {es_supervisor
                  ? `Listado exclusivo de los becarios asignados bajo la tutoría y acompañamiento de ${usuario?.nombre || "su usuario"}.`
                  : "Directorio oficial de estudiantes beneficiarios del programa BUMAND - Diaconía FRIF-IFD."}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              {es_supervisor && (
                <InsigniaBecariosDesignados cantidad={lista_para_rol.length} />
              )}
              <Badge variant="outline" className="h-7 px-2.5 border-[#E5E7EB] text-[#035683] font-mono text-xs font-bold">
                Total: {lista_para_rol.length} {es_supervisor ? "asignados" : "becarios"}
              </Badge>
              {es_admin && (
                <BotonSolicitudVerificacion
                  total_becarios={lista_para_rol.length}
                  confirmarAccionInstitucional={confirmarAccionInstitucional}
                  alEmitirOrden={() => {
                    set_verificacion_mensual_activa(true);
                    invalidar();
                  }}
                />
              )}
              {verificacion_mensual_activa && (
                <Badge className="h-7 px-2.5 bg-amber-500 text-white font-mono text-[11px] font-bold flex items-center gap-1 animate-pulse">
                  <Clock className="w-3 h-3" /> Verificación en Curso
                </Badge>
              )}
            </div>
          </div>

          {/* Fila 2: TABS SUPERIORES (ARRIBA DE LA BÚSQUEDA - Ahorra espacio vertical) */}
          <TabsList className="w-full grid grid-cols-2 lg:grid-cols-4 p-1.5 bg-slate-100/90 border border-[#E5E7EB] rounded-2xl shadow-xs gap-2 group-data-horizontal/tabs:h-auto h-auto">
            <TabsTrigger
              value="directorio"
              className="w-full h-10 py-2 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer text-[#035683] hover:text-[#035683] hover:bg-white/90 data-active:bg-[#035683] data-active:text-white data-active:hover:bg-[#035683] data-active:hover:text-white data-active:shadow-xs flex items-center justify-center gap-2"
            >
              <Users className="w-4 h-4 text-[#00ABBD]" />
              <span>{es_supervisor ? "Mis Becarios" : "Directorio General"}</span>
              <span className="bg-slate-200 text-[#035683] text-[10px] px-2 py-0.5 rounded-md font-mono font-bold">
                {lista_para_rol.length}
              </span>
            </TabsTrigger>

            <TabsTrigger
              value="horas"
              className="w-full h-10 py-2 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer text-[#035683] hover:text-[#035683] hover:bg-white/90 data-active:bg-[#035683] data-active:text-white data-active:hover:bg-[#035683] data-active:hover:text-white data-active:shadow-xs flex items-center justify-center gap-2"
            >
              <Clock className="w-4 h-4 text-[#00ABBD]" />
              <span>Control de Horas</span>
              {becarios_en_riesgo.length > 0 ? (
                <span className="bg-amber-100 text-amber-800 text-[10px] px-2 py-0.5 rounded-md font-mono font-bold">
                  {becarios_en_riesgo.length} en riesgo
                </span>
              ) : (
                <span className="bg-emerald-100 text-emerald-800 text-[10px] px-2 py-0.5 rounded-md font-mono font-bold">
                  Al día
                </span>
              )}
            </TabsTrigger>

            <TabsTrigger
              value="sedes"
              className="w-full h-10 py-2 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer text-[#035683] hover:text-[#035683] hover:bg-white/90 data-active:bg-[#035683] data-active:text-white data-active:hover:bg-[#035683] data-active:hover:text-white data-active:shadow-xs flex items-center justify-center gap-2"
            >
              <Building2 className="w-4 h-4 text-[#00ABBD]" />
              <span>Asignación & Sedes</span>
              <span className="bg-[#00ABBD]/15 text-[#00808E] text-[10px] px-2 py-0.5 rounded-md font-mono font-bold">
                {sedes_unicas.length} sedes
              </span>
            </TabsTrigger>

            <TabsTrigger
              value="validaciones"
              className="w-full h-10 py-2 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer text-[#035683] hover:text-[#035683] hover:bg-white/90 data-active:bg-[#035683] data-active:text-white data-active:hover:bg-[#035683] data-active:hover:text-white data-active:shadow-xs flex items-center justify-center gap-2"
            >
              <FileCheck className="w-4 h-4 text-[#00ABBD]" />
              <span>Validaciones</span>
              {becarios_pendientes.length > 0 ? (
                <span className="bg-amber-500 text-white text-[10px] px-2 py-0.5 rounded-md font-mono font-bold animate-pulse">
                  {becarios_pendientes.length} pendientes
                </span>
              ) : (
                <span className="bg-slate-200 text-[#035683] text-[10px] px-2 py-0.5 rounded-md font-mono font-bold">
                  0
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Fila 3: TOOLBAR UNIFICADO - BÚSQUEDA + BOTONES CONTEXTUALES DE CADA PESTAÑA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
            {/* Buscador reactivo a la izquierda */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
              <Input
                placeholder={
                  pestaña_activa === "horas"
                    ? "Filtrar por becario o carrera para revisar horas..."
                    : pestaña_activa === "sedes"
                    ? "Filtrar por sede, becario o tutor asignado..."
                    : pestaña_activa === "validaciones"
                    ? "Buscar expedientes pendientes de ratificación..."
                    : es_supervisor
                    ? "Buscar entre mis becarios por nombre, CI o carrera..."
                    : "Buscar por nombre, CI, universidad o carrera..."
                }
                value={busqueda}
                onChange={(e) => set_busqueda(e.target.value)}
                className="h-10 pl-9 border-[#E5E7EB] focus-visible:ring-[#00ABBD]"
              />
            </div>

            {/* Acciones contextuales a la derecha según la pestaña activa */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {pestaña_activa === "directorio" && es_admin && (
                <Button
                  onClick={() => {
                    set_nuevo_estado("activo");
                    set_modal_abierto(true);
                  }}
                  className="h-10 px-4 bg-[#00ABBD] hover:bg-[#00ABBD]/90 text-[#035683] font-bold rounded-xl flex items-center gap-2 shadow-sm text-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nuevo Becario</span>
                </Button>
              )}

              {pestaña_activa === "horas" && (
                <Badge variant="outline" className="h-10 px-3 bg-slate-50 border-[#E5E7EB] text-[#035683] text-xs font-semibold flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-[#00ABBD]" />
                  <span>Meta Reglamentaria: 36:00:00 / mes (09:00:00 / sem flexibles)</span>
                </Badge>
              )}

              {pestaña_activa === "sedes" && (
                <Badge variant="outline" className="h-10 px-3 bg-slate-50 border-[#E5E7EB] text-[#035683] text-xs font-semibold flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#00ABBD]" />
                  <span>{sedes_unicas.length} Sedes Operativas</span>
                </Badge>
              )}

              {pestaña_activa === "validaciones" && (
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className="h-10 px-3.5 bg-emerald-50 border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-2 rounded-xl shadow-2xs"
                  >
                    <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
                    <span>Ciclo Mensual Automático Activo</span>
                  </Badge>
                  {es_admin && (
                    <Button
                      onClick={() => {
                        set_nuevo_estado("pendiente_validacion");
                        set_modal_abierto(true);
                      }}
                      className="h-10 px-3.5 bg-[#FFB600] hover:bg-[#FFB600]/90 text-[#035683] font-bold rounded-xl flex items-center gap-1.5 text-xs shadow-sm cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Registrar Pendiente</span>
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6 space-y-5">
          {/* TAB 1: DIRECTORIO GENERAL (COMPACTA, CERO SCROLL HORIZONTAL) */}
          <TabsContent value="directorio" className="space-y-4">
            {/* SELECTOR DE SUBVISTAS DEL DIRECTORIO: BECARIOS VS SUPERVISORES */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-2 bg-gradient-to-r from-slate-50 via-sky-50/40 to-slate-50 border border-[#E5E7EB] rounded-2xl shadow-2xs">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant={subvista_directorio === "becarios" ? "default" : "outline"}
                  onClick={() => set_subvista_directorio("becarios")}
                  className={cn(
                    "h-9 px-4 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-2",
                    subvista_directorio === "becarios"
                      ? "bg-[#035683] text-white shadow-xs hover:bg-[#035683]/90"
                      : "bg-white text-slate-700 border-[#E5E7EB] hover:bg-slate-100"
                  )}
                >
                  <Users className="w-4 h-4 text-[#00ABBD]" />
                  <span>📋 Directorio General de Becarios ({lista_para_rol.length})</span>
                </Button>
                <Button
                  type="button"
                  variant={subvista_directorio === "supervisores" ? "default" : "outline"}
                  onClick={() => set_subvista_directorio("supervisores")}
                  className={cn(
                    "h-9 px-4 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-2",
                    subvista_directorio === "supervisores"
                      ? "bg-[#035683] text-white shadow-xs hover:bg-[#035683]/90"
                      : "bg-white text-slate-700 border-[#E5E7EB] hover:bg-slate-100"
                  )}
                >
                  <UserCog className="w-4 h-4 text-[#00ABBD]" />
                  <span>👥 Mentores con Becarios Designados ({lista_supervisores.length})</span>
                </Button>
              </div>

              <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium pr-2">
                <Sparkles className="w-3.5 h-3.5 text-[#00ABBD]" />
                <span className="hidden sm:inline">Gestión Institucional Diaconía FRIF-IFD</span>
              </div>
            </div>

            {subvista_directorio === "becarios" ? (
              <div className="border border-[#E5E7EB] rounded-2xl overflow-hidden bg-white shadow-2xs">
                <Table>
                  <TableHeader className="bg-slate-50/80 border-b border-[#E5E7EB]">
                    <TableRow>
                      <TableHead className="w-[260px] font-bold text-[#035683]">Becario & Documento</TableHead>
                      <TableHead className="font-bold text-[#035683]">Carrera / Universidad</TableHead>
                      <TableHead className="font-bold text-[#035683]">Sede Asignada</TableHead>
                      <TableHead className="w-[240px] font-bold text-[#035683]">Mentor / Tutor Asignado</TableHead>
                      <TableHead className="w-[120px] font-bold text-[#035683] text-center">Estado</TableHead>
                      <TableHead className="w-[190px] font-bold text-[#035683] text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {becarios_filtrados.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-10 text-muted-foreground text-xs">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <Users className="w-8 h-8 text-slate-300" />
                            <p className="font-semibold text-slate-600">
                              {es_supervisor
                                ? "No tiene becarios asignados o ninguno coincide con la búsqueda."
                                : "No se encontraron becarios que coincidan con la búsqueda."}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {es_supervisor
                                ? "La administración central asigna los estudiantes a su supervisión institucional."
                                : "Verifique los términos de búsqueda o registre un nuevo becario."}
                            </p>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      becarios_filtrados.map((b) => (
                        <TableRow key={b.id} className="border-b border-[#E5E7EB]/40 hover:bg-[#00ABBD]/5 transition-colors">
                          <TableCell className="font-medium text-[#1E293B]">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-[#035683]/10 text-[#035683] flex items-center justify-center font-bold text-xs shrink-0">
                                {(b.nombre || "B").charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-xs text-[#1E293B] truncate max-w-[200px]" title={b.nombre}>
                                  {b.nombre || "Becario"}
                                </p>
                                <span className="font-mono text-[11px] font-semibold text-muted-foreground block">
                                  CI: {b.ci || "-"} {b.expedicion || ""}
                                </span>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs">
                              <p className="font-semibold text-[#1E293B] truncate max-w-[210px]" title={b.carrera}>
                                {b.carrera || "-"}
                              </p>
                              <p className="text-muted-foreground text-[11px] truncate max-w-[210px]" title={b.universidad}>
                                {b.universidad || "-"}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5 text-xs text-[#035683] font-semibold">
                              <Building2 className="w-3.5 h-3.5 text-[#00ABBD] shrink-0" />
                              <span className="truncate max-w-[190px]">
                                {typeof b.lugar_practica === "string" ? b.lugar_practica : (b.lugar_practica as any)?.nombre || "Oficina Central"}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center justify-between gap-2 max-w-[230px]">
                              <div className="min-w-0">
                                <p className="font-bold text-xs text-[#1E293B] truncate" title={b.tutor_nombre || "Sin Asignar"}>
                                  {b.tutor_nombre || "Sin Asignar"}
                                </p>
                                <span className="font-mono text-[10px] text-muted-foreground truncate block">
                                  {b.tutor_correo || "sin.correo@diaconia.bo"}
                                </span>
                              </div>
                              {es_admin && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => abrirModalAsignarSupervisor(b)}
                                  className="h-7 px-2 text-[10px] font-bold border-[#00ABBD]/40 text-[#035683] hover:bg-[#00ABBD]/10 rounded-lg flex items-center gap-1 shrink-0 cursor-pointer shadow-2xs"
                                  title={b.tutor_nombre ? "Cambiar Mentor Asignado" : "Asignar Mentor Institucional"}
                                >
                                  <RefreshCw className="w-3 h-3 text-[#00ABBD]" />
                                  <span>{b.tutor_nombre ? "Cambiar" : "Asignar"}</span>
                                </Button>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            {b.tiene_usuario === false ? (
                              <Badge
                                variant="outline"
                                className="bg-sky-50 text-sky-700 border-sky-300 text-[10px] font-bold"
                                title="Pre-registrado en nómina. Pendiente de auto-registro en App Móvil con su C.I."
                              >
                                <Smartphone className="w-3 h-3 mr-1 text-sky-600" />
                                PENDIENTE APP
                              </Badge>
                            ) : b.estado === "activo" ? (
                              <Badge
                                variant="outline"
                                className="bg-emerald-50 text-emerald-700 border-emerald-300 text-[10px] font-bold"
                              >
                                <UserCheck className="w-3 h-3 mr-1" />
                                ACTIVO
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="bg-amber-50 text-amber-700 border-amber-300 text-[10px] font-bold"
                              >
                                <Clock className="w-3 h-3 mr-1" />
                                PENDIENTE
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => set_becario_ficha_modal(b)}
                                className="h-8 px-2.5 text-xs font-bold border-[#035683]/30 text-[#035683] hover:bg-[#035683]/10 rounded-lg flex items-center gap-1 cursor-pointer"
                                title="Visualizar Datos Completos del Expediente"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#035683]" />
                                <span>Ficha</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => set_becario_horas_modal(b)}
                                className="h-8 px-2 text-xs font-bold border-[#00ABBD]/50 text-[#035683] hover:bg-[#00ABBD]/10 rounded-lg flex items-center gap-1 cursor-pointer"
                                title="Ver Historial de Horas por Mes"
                              >
                                <Clock className="w-3.5 h-3.5 text-[#00ABBD]" />
                              </Button>
                              {es_admin && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => abrirModalEditarBecario(b)}
                                  className="h-8 w-8 p-0 text-[#035683] hover:text-[#00ABBD] hover:bg-slate-100 rounded-lg cursor-pointer"
                                  title="Editar datos del becario"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </Button>
                              )}
                              {es_admin && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => abrirModalAsignarSupervisor(b)}
                                  className="h-8 w-8 p-0 text-[#035683] hover:bg-slate-100 rounded-lg cursor-pointer"
                                  title="Asignar o Cambiar Mentor Institucional"
                                >
                                  <UserCog className="w-3.5 h-3.5" />
                                </Button>
                              )}
                              {es_admin && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => abrirModalConfigurarPasajes(b)}
                                  className="h-8 w-8 p-0 text-[#007BBE] hover:text-[#035683] hover:bg-sky-50 rounded-lg cursor-pointer"
                                  title="Configurar modalidad de pasajes (Solo Ida / Ida y Vuelta)"
                                >
                                  <Bus className="w-3.5 h-3.5" />
                                </Button>
                              )}
                              {es_admin && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    confirmarEliminacionRegistro({
                                      titulo: "¿Eliminar registro de becario?",
                                      descripcion: `¿Está seguro de eliminar el registro institucional de ${b.nombre} (CI: ${b.ci})? Esta acción revocará todos sus accesos al programa.`,
                                      nombre_item: b.nombre,
                                      onConfirmar: () => {
                                        set_lista_becarios((prev) =>
                                          prev.filter((item) => item.id !== b.id)
                                        );
                                      },
                                      mensaje_exito: `Expediente de ${b.nombre} eliminado exitosamente`,
                                    });
                                  }}
                                  className="h-8 w-8 p-0 text-[#E2694B] hover:text-[#c9573b] hover:bg-rose-50 rounded-lg cursor-pointer"
                                  title="Eliminar registro"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            ) : (
              /* SUBVISTA 2: LISTA DE SUPERVISORES CON BECARIOS DESIGNADOS */
              <div className="space-y-4">
                {/* TARJETAS RESUMEN ARRIBA */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-4 bg-white border border-[#E5E7EB] rounded-2xl shadow-2xs">
                    <div className="flex items-center justify-between text-muted-foreground text-xs font-semibold">
                      <span>Total Mentores</span>
                      <Users className="w-4 h-4 text-[#00ABBD]" />
                    </div>
                    <p className="text-2xl font-black text-[#035683] mt-1">
                      {estadisticas_supervisores.total_supervisores}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Catálogo oficial de Diaconía
                    </p>
                  </div>

                  <div className="p-4 bg-white border border-[#E5E7EB] rounded-2xl shadow-2xs">
                    <div className="flex items-center justify-between text-muted-foreground text-xs font-semibold">
                      <span>Con Becarios Designados</span>
                      <UserCheck className="w-4 h-4 text-emerald-600" />
                    </div>
                    <p className="text-2xl font-black text-emerald-700 mt-1">
                      {estadisticas_supervisores.con_becarios}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Supervisando activamente
                    </p>
                  </div>

                  <div className="p-4 bg-white border border-[#E5E7EB] rounded-2xl shadow-2xs">
                    <div className="flex items-center justify-between text-muted-foreground text-xs font-semibold">
                      <span>Mentores Disponibles</span>
                      <Sparkles className="w-4 h-4 text-sky-500" />
                    </div>
                    <p className="text-2xl font-black text-[#007BBE] mt-1">
                      {estadisticas_supervisores.sin_becarios}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Listos para recibir becarios
                    </p>
                  </div>

                  <div className="p-4 bg-white border border-[#E5E7EB] rounded-2xl shadow-2xs">
                    <div className="flex items-center justify-between text-muted-foreground text-xs font-semibold">
                      <span>Becarios Asignados</span>
                      <Award className="w-4 h-4 text-[#FFB600]" />
                    </div>
                    <p className="text-2xl font-black text-[#035683] mt-1">
                      {estadisticas_supervisores.total_becarios_supervisados} / {lista_para_rol.length}
                    </p>
                    <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                      {lista_para_rol.length > 0
                        ? `${Math.round((estadisticas_supervisores.total_becarios_supervisados / lista_para_rol.length) * 100)}% Cobertura de Cohorte`
                        : "Sin becarios en cohorte"}
                    </p>
                  </div>
                </div>

                {/* BARRA DE FILTROS Y BÚSQUEDA DE SUPERVISORES */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-white border border-[#E5E7EB] rounded-2xl shadow-2xs">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                    <Input
                      placeholder="Buscar por supervisor, correo (@diaconia.bo) o nombre de becario..."
                      value={busqueda_supervisores}
                      onChange={(e) => set_busqueda_supervisores(e.target.value)}
                      className="h-10 pl-9 border-[#E5E7EB] text-xs"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant={filtro_tipo_supervisores === "todos" ? "default" : "outline"}
                      onClick={() => set_filtro_tipo_supervisores("todos")}
                      className={cn(
                        "h-8 text-xs font-bold rounded-xl cursor-pointer",
                        filtro_tipo_supervisores === "todos"
                          ? "bg-[#035683] text-white"
                          : "bg-white text-slate-700 border-[#E5E7EB]"
                      )}
                    >
                      Todos ({estadisticas_supervisores.total_supervisores})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={filtro_tipo_supervisores === "con_becarios" ? "default" : "outline"}
                      onClick={() => set_filtro_tipo_supervisores("con_becarios")}
                      className={cn(
                        "h-8 text-xs font-bold rounded-xl cursor-pointer",
                        filtro_tipo_supervisores === "con_becarios"
                          ? "bg-emerald-700 text-white"
                          : "bg-white text-slate-700 border-[#E5E7EB]"
                      )}
                    >
                      Con Becarios ({estadisticas_supervisores.con_becarios})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={filtro_tipo_supervisores === "disponibles" ? "default" : "outline"}
                      onClick={() => set_filtro_tipo_supervisores("disponibles")}
                      className={cn(
                        "h-8 text-xs font-bold rounded-xl cursor-pointer",
                        filtro_tipo_supervisores === "disponibles"
                          ? "bg-[#007BBE] text-white"
                          : "bg-white text-slate-700 border-[#E5E7EB]"
                      )}
                    >
                      Disponibles ({estadisticas_supervisores.sin_becarios})
                    </Button>
                  </div>
                </div>

                {/* LISTADO EXPANDIDO DE SUPERVISORES Y SUS BECARIOS */}
                <div className="space-y-3">
                  {asignaciones_filtradas.length === 0 ? (
                    <div className="p-10 bg-white border border-[#E5E7EB] rounded-2xl text-center text-muted-foreground text-xs space-y-2">
                      <Users className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="font-semibold text-slate-700">
                        No se encontraron supervisores que coincidan con el filtro aplicado.
                      </p>
                      <p className="text-[11px]">
                        Verifique los términos de búsqueda o seleccione otro filtro de vista.
                      </p>
                    </div>
                  ) : (
                    asignaciones_filtradas.map(({ supervisor, becarios }) => (
                      <div
                        key={supervisor.id}
                        className="border border-[#E5E7EB] rounded-2xl bg-white overflow-hidden shadow-2xs hover:shadow-sm transition-all"
                      >
                        {/* ENCABEZADO DEL SUPERVISOR */}
                        <div className="p-3.5 sm:p-4 bg-slate-50/80 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-[#035683] text-white flex items-center justify-center font-bold text-sm shadow-2xs shrink-0">
                              {supervisor.nombre.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="font-bold text-sm text-[#035683] truncate">
                                  {supervisor.nombre}
                                </h4>
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0",
                                    becarios.length > 0
                                      ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                      : "bg-slate-100 text-slate-600 border-slate-300"
                                  )}
                                >
                                  {becarios.length > 0
                                    ? `${becarios.length} ${becarios.length === 1 ? "Becario Designado" : "Becarios Designados"}`
                                    : "Disponible (Sin Becarios)"}
                                </Badge>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground mt-0.5">
                                <span className="font-mono text-[11px] text-[#007BBE]">
                                  {supervisor.correo}
                                </span>
                                <span>•</span>
                                <span className="flex items-center gap-1 text-[11px]">
                                  <Building2 className="w-3 h-3 text-[#00ABBD]" />
                                  {supervisor.sedes?.[0] || SEDE_INSTITUCIONAL_POR_DEFECTO}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* ACCIONES DEL SUPERVISOR */}
                          {es_admin && (
                            <Button
                              size="sm"
                              onClick={() => abrirModalDesignarABecario(supervisor)}
                              className="h-8 px-3 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-2xs cursor-pointer self-start sm:self-center shrink-0"
                            >
                              <UserPlus className="w-3.5 h-3.5 text-[#00ABBD]" />
                              <span>+ Designar Becario</span>
                            </Button>
                          )}
                        </div>

                        {/* LISTA DE BECARIOS DESIGNADOS A ESTE SUPERVISOR */}
                        <div className="p-3.5 sm:p-4">
                          {becarios.length === 0 ? (
                            <div className="p-3.5 rounded-xl bg-slate-50/50 border border-dashed border-[#E5E7EB] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                                <span>Mentor institucional disponible sin estudiantes asignados en este ciclo.</span>
                              </div>
                              {es_admin && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => abrirModalDesignarABecario(supervisor)}
                                  className="h-7 px-2.5 text-xs font-bold border-[#00ABBD]/40 text-[#035683] hover:bg-[#00ABBD]/10 rounded-lg cursor-pointer"
                                >
                                  Asignar Primer Estudiante
                                </Button>
                              )}
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              {becarios.map((b) => (
                                <div
                                  key={b.id}
                                  className="p-3 rounded-xl border border-[#E5E7EB] bg-white hover:border-[#00ABBD]/40 hover:bg-[#00ABBD]/5 transition-all flex items-center justify-between gap-3 shadow-2xs"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-7 h-7 rounded-full bg-[#00ABBD]/15 text-[#00808E] font-bold text-xs flex items-center justify-center shrink-0">
                                      {(b.nombre || "B").charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-bold text-xs text-slate-900 truncate" title={b.nombre}>
                                        {b.nombre}
                                      </p>
                                      <p className="text-[11px] text-muted-foreground truncate">
                                        CI: {b.ci} • {b.carrera} ({b.universidad})
                                      </p>
                                      <p className="text-[10px] text-[#035683] font-semibold truncate flex items-center gap-1 mt-0.5">
                                        <Building2 className="w-3 h-3 text-[#00ABBD]" />
                                        {typeof b.lugar_practica === "string" ? b.lugar_practica : (b.lugar_practica as any)?.nombre || SEDE_INSTITUCIONAL_POR_DEFECTO}
                                      </p>
                                    </div>
                                  </div>

                                  {es_admin && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => abrirModalAsignarSupervisor(b)}
                                      className="h-7 px-2.5 text-[11px] font-bold border-[#035683]/30 text-[#035683] hover:bg-[#035683]/10 rounded-lg flex items-center gap-1 shrink-0 cursor-pointer shadow-2xs"
                                      title={`Cambiar o reasignar supervisor de ${b.nombre}`}
                                    >
                                      <RefreshCw className="w-3 h-3 text-[#00ABBD]" />
                                      <span>Cambiar</span>
                                    </Button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </TabsContent>

          {/* TAB 2: CONTROL DE HORAS & METAS */}
          <TabsContent value="horas" className="space-y-4">
            <div className="border border-[#E5E7EB] rounded-2xl overflow-hidden bg-white shadow-2xs">
              <Table>
                <TableHeader className="bg-slate-50/80 border-b border-[#E5E7EB]">
                  <TableRow>
                    <TableHead className="w-[280px] font-bold text-[#035683]">Becario & Documento</TableHead>
                    <TableHead className="font-bold text-[#035683]">Sede Asignada</TableHead>
                    <TableHead className="w-[240px] font-bold text-[#035683]">Horas del Mes & Cumplimiento</TableHead>
                    <TableHead className="font-bold text-[#035683]">Mentor Asignado</TableHead>
                    <TableHead className="w-[180px] font-bold text-[#035683] text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {becarios_filtrados.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-10 text-muted-foreground text-xs">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Clock className="w-8 h-8 text-slate-300" />
                          <p className="font-semibold text-slate-600">
                            {es_supervisor
                              ? "No se encontraron horas de becarios asignados a su supervisión."
                              : "No se encontraron registros de horas para becarios."}
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    becarios_filtrados.map((b) => (
                      <TableRow key={b.id} className="border-b border-[#E5E7EB]/40 hover:bg-[#00ABBD]/5 transition-colors">
                        <TableCell className="font-medium text-[#1E293B]">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[#035683]/10 text-[#035683] flex items-center justify-center font-bold text-xs shrink-0">
                              {(b.nombre || "B").charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-xs text-[#1E293B] truncate max-w-[200px]" title={b.nombre}>
                                {b.nombre || "Becario"}
                              </p>
                              <span className="font-mono text-[11px] font-semibold text-muted-foreground block">
                                CI: {b.ci || "-"}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 text-xs text-[#035683] font-semibold">
                            <Building2 className="w-3.5 h-3.5 text-[#00ABBD] shrink-0" />
                            <span className="truncate max-w-[190px]">
                              {typeof b.lugar_practica === "string" ? b.lugar_practica : (b.lugar_practica as any)?.nombre || "Oficina Central"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1.5 min-w-[160px]">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold font-mono text-[#035683]">
                                {formatearHorasDecimalAHhmmss(b.horas_mes_actual ?? 0)} / {formatearHorasDecimalAHhmmss(b.horas_meta_mes ?? 36)}
                              </span>
                              <span className="text-[11px] font-semibold text-muted-foreground">
                                {(b.horas_meta_mes ?? 0) > 0 ? Math.round(((b.horas_mes_actual ?? 0) / (b.horas_meta_mes || 36)) * 100) : 0}%
                              </span>
                            </div>
                            <Progress
                              value={Math.min(100, (b.horas_meta_mes ?? 0) > 0 ? Math.round(((b.horas_mes_actual ?? 0) / (b.horas_meta_mes || 36)) * 100) : 0)}
                              className="h-1.5 bg-slate-100"
                            />
                            <div>
                              {(b.horas_mes_actual ?? 0) > (b.horas_meta_mes ?? 36) ? (
                                <span className="inline-flex items-center text-[10px] font-bold font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                  Meta Superada (+{formatearHorasDecimalAHhmmss((b.horas_mes_actual ?? 0) - (b.horas_meta_mes ?? 36))})
                                </span>
                              ) : (b.horas_mes_actual ?? 0) === (b.horas_meta_mes ?? 36) ? (
                                <span className="inline-flex items-center text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                  Meta Cumplida
                                </span>
                              ) : (b.horas_mes_actual ?? 0) >= 27 ? (
                                <span className="inline-flex items-center text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                                  En Progreso
                                </span>
                              ) : (
                                <span className="inline-flex items-center text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                  En Riesgo (&lt;27:00:00)
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs">
                            <p className="font-semibold text-[#1E293B]">{b.tutor_nombre || "Sin Asignar"}</p>
                            <p className="text-muted-foreground text-[11px] font-mono flex items-center gap-1">
                              <Mail className="w-3 h-3 text-[#00ABBD]" />
                              {b.tutor_correo || ""}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => set_becario_horas_modal(b)}
                              className="h-8 px-2.5 text-xs font-bold border-[#00ABBD]/50 text-[#035683] hover:bg-[#00ABBD]/10 rounded-lg flex items-center gap-1 cursor-pointer"
                              title="Ver Historial Completo de Horas"
                            >
                              <Clock className="w-3.5 h-3.5 text-[#00ABBD]" />
                              <span>Horas</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => set_becario_ficha_modal(b)}
                              className="h-8 w-8 p-0 text-[#035683] hover:bg-slate-100 rounded-lg cursor-pointer"
                              title="Ver Ficha"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          {/* TAB 3: ASIGNACIÓN INSTITUCIONAL & SEDES */}
          <TabsContent value="sedes" className="space-y-4">
            {/* Banner Institucional con Acceso Rápido a Supervisores */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gradient-to-r from-sky-50 via-teal-50/50 to-white border border-[#00ABBD]/30 p-3.5 rounded-2xl shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#00ABBD]/15 text-[#035683] flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-[#00ABBD]" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#035683]">
                    Asignación de Sedes y Mentores Institucionales
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    {lista_para_rol.length} becario(s) en cohorte · {sedes_bd.length || sedes_unicas.length} sedes/agencias disponibles en catálogo.
                  </p>
                </div>
              </div>
              {es_admin && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    set_pestaña_activa("directorio");
                    set_subvista_directorio("supervisores");
                  }}
                  className="h-8 text-xs font-bold border-[#00ABBD] text-[#035683] hover:bg-[#00ABBD]/10 rounded-xl flex items-center gap-1.5 shrink-0 cursor-pointer shadow-2xs"
                >
                  <UserCheck className="w-3.5 h-3.5 text-[#00ABBD]" />
                  <span>Ver Mentores con Becarios Designados</span>
                </Button>
              )}
            </div>

            {/* Barra de Reasignación Masiva / Rápida de Sede (Solo Administrador) */}
            {es_admin && sedes_bd.length > 0 && (
              <div className="p-3.5 bg-slate-50/90 border border-[#E5E7EB] rounded-2xl space-y-2.5 shadow-2xs">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[#035683]">
                    <MapPin className="w-4 h-4 text-[#00ABBD] shrink-0" />
                    <span className="font-bold">Reasignación Rápida a Sedes / Agencias:</span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "font-mono text-[10px] font-bold",
                        becarios_seleccionados_sede.length > 0
                          ? "bg-[#035683] text-white border-[#035683]"
                          : "bg-white text-slate-500 border-[#E5E7EB]"
                      )}
                    >
                      {becarios_seleccionados_sede.length} seleccionado(s)
                    </Badge>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="w-full sm:w-[300px]">
                      <Select
                        value={sede_masiva_id ? String(sede_masiva_id) : ""}
                        onValueChange={(val) => val && set_sede_masiva_id(Number(val))}
                      >
                        <SelectTrigger className="h-9 border-[#E5E7EB] bg-white text-xs">
                          <SelectValue placeholder="Seleccionar sede o agencia destino..." />
                        </SelectTrigger>
                        <SelectContent className="bg-white border-[#E5E7EB] max-h-64">
                          {sedes_bd.map((sede) => (
                            <SelectItem
                              key={sede.id}
                              value={String(sede.id)}
                              etiqueta={sede.nombre}
                            >
                              <div className="flex items-center justify-between gap-2 w-full">
                                <span className="truncate">{sede.nombre}</span>
                                {sede.radio_tolerancia_m && (
                                  <span className="font-mono text-[10px] text-[#00808E] shrink-0">
                                    {sede.radio_tolerancia_m} m
                                  </span>
                                )}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        guardando_sede_masiva ||
                        becarios_seleccionados_sede.length === 0 ||
                        !sede_masiva_id
                      }
                      onClick={ejecutarAsignacionMasivaSede}
                      className="h-9 px-3.5 bg-[#035683] hover:bg-[#024366] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {guardando_sede_masiva ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Building2 className="w-3.5 h-3.5 text-[#00ABBD]" />
                      )}
                      <span>
                        {guardando_sede_masiva
                          ? "Persistiendo..."
                          : `Asignar Sede (${becarios_seleccionados_sede.length})`}
                      </span>
                    </Button>

                    {becarios_seleccionados_sede.length > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => set_becarios_seleccionados_sede([])}
                        className="h-9 px-2.5 text-xs text-slate-600 hover:bg-slate-200/70 rounded-xl cursor-pointer"
                      >
                        Limpiar
                      </Button>
                    )}
                  </div>
                </div>

                {sede_seleccionada_masiva && esAgenciaNueva(sede_seleccionada_masiva) && (
                  <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200/80 text-[11px] text-[#035683] flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#00ABBD] shrink-0 mt-0.5" />
                    <span>
                      <strong>Agencia nueva seleccionada ({sede_seleccionada_masiva.nombre}):</strong>{" "}
                      la geocerca configurada actualmente es de{" "}
                      <strong className="font-mono">
                        {sede_seleccionada_masiva.radio_tolerancia_m ?? 80} m
                      </strong>
                      . El cambio se guardará por ID real en base de datos y se sincronizará con la app móvil del becario. Si reporta deriva GPS interior, puede calibrar el radio entre 80 m y 150 m en el módulo <em>Sedes y Bloques</em>.
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="border border-[#E5E7EB] rounded-2xl overflow-hidden bg-white shadow-2xs">
              <Table>
                <TableHeader className="bg-slate-50/80 border-b border-[#E5E7EB]">
                  <TableRow>
                    {es_admin && (
                      <TableHead className="w-[42px] text-center">
                        <input
                          type="checkbox"
                          aria-label="Seleccionar todos los becarios visibles"
                          checked={
                            becarios_filtrados.length > 0 &&
                            becarios_filtrados.every((b) =>
                              becarios_seleccionados_sede.includes(b.id)
                            )
                          }
                          onChange={alternarSeleccionTodosSede}
                          className="h-4 w-4 rounded border-slate-300 text-[#035683] cursor-pointer accent-[#035683]"
                        />
                      </TableHead>
                    )}
                    <TableHead className="w-[260px] font-bold text-[#035683]">Becario & Documento</TableHead>
                    <TableHead className="font-bold text-[#035683]">Sede de Prácticas</TableHead>
                    <TableHead className="font-bold text-[#035683]">Mentor Institucional</TableHead>
                    <TableHead className="font-bold text-[#035683]">Iglesia de Procedencia</TableHead>
                    <TableHead className="w-[240px] font-bold text-[#035683] text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {becarios_filtrados.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={es_admin ? 6 : 5} className="text-center py-10 text-muted-foreground text-xs">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Building2 className="w-8 h-8 text-slate-300" />
                          <p className="font-semibold text-slate-600">
                            {es_supervisor
                              ? "No se encontraron sedes vinculadas a sus becarios supervisados."
                              : "No se encontraron asignaciones de sedes."}
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    becarios_filtrados.map((b) => {
                      const sede_fila = resolverSedePractica(
                        b.lugar_practica_id,
                        b.lugar_practica,
                        sedes_bd
                      );
                      const esta_seleccionado = becarios_seleccionados_sede.includes(b.id);
                      return (
                      <TableRow
                        key={b.id}
                        className={cn(
                          "border-b border-[#E5E7EB]/40 hover:bg-[#00ABBD]/5 transition-colors",
                          esta_seleccionado && "bg-[#00ABBD]/10"
                        )}
                      >
                        {es_admin && (
                          <TableCell className="text-center">
                            <input
                              type="checkbox"
                              aria-label={`Seleccionar a ${b.nombre}`}
                              checked={esta_seleccionado}
                              onChange={() => alternarSeleccionBecarioSede(b.id)}
                              className="h-4 w-4 rounded border-slate-300 text-[#035683] cursor-pointer accent-[#035683]"
                            />
                          </TableCell>
                        )}
                        <TableCell className="font-medium text-[#1E293B]">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[#035683]/10 text-[#035683] flex items-center justify-center font-bold text-xs shrink-0">
                              {(b.nombre || "B").charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-xs text-[#1E293B] truncate max-w-[200px]" title={b.nombre}>
                                {b.nombre || "Becario"}
                              </p>
                              <span className="font-mono text-[11px] font-semibold text-muted-foreground block">
                                CI: {b.ci || "-"}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 text-xs text-[#035683] font-semibold">
                            <Building2 className="w-3.5 h-3.5 text-[#00ABBD] shrink-0" />
                            <span className="truncate max-w-[190px]" title={sede_fila?.nombre || b.lugar_practica}>
                              {sede_fila?.nombre ||
                                (typeof b.lugar_practica === "string"
                                  ? b.lugar_practica
                                  : (b.lugar_practica as any)?.nombre || SEDE_INSTITUCIONAL_POR_DEFECTO)}
                            </span>
                            {sede_fila?.radio_tolerancia_m && (
                              <Badge
                                variant="outline"
                                className="font-mono text-[10px] px-1.5 py-0 border-[#00ABBD]/30 text-[#00808E] bg-[#00ABBD]/5 shrink-0"
                              >
                                {sede_fila.radio_tolerancia_m} m
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs">
                            <p className="font-semibold text-[#1E293B]">{b.tutor_nombre || "Sin Asignar"}</p>
                            <p className="text-muted-foreground text-[11px] font-mono flex items-center gap-1">
                              <Mail className="w-3 h-3 text-[#00ABBD]" />
                              {b.tutor_correo || "Sin correo registrado"}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Church className="w-3.5 h-3.5 text-[#035683] shrink-0" />
                            <span className="truncate max-w-[200px]">
                              {typeof b.iglesia === "string" ? b.iglesia : (b.iglesia as any)?.nombre || "Iglesia Institucional"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {es_admin && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => abrirModalCambiarSedeBecario(b)}
                                className="h-8 px-2.5 text-xs font-bold border-[#00ABBD] text-[#035683] bg-[#00ABBD]/10 hover:bg-[#00ABBD]/20 rounded-lg flex items-center gap-1 cursor-pointer"
                                title="Cambiar sede o agencia de prácticas"
                              >
                                <MapPin className="w-3.5 h-3.5 text-[#00ABBD]" />
                                <span>Sede</span>
                              </Button>
                            )}
                            {es_admin && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => abrirModalEditarBecario(b)}
                                className="h-8 px-2.5 text-xs font-bold border-[#00ABBD]/40 text-[#035683] hover:bg-[#00ABBD]/10 rounded-lg flex items-center gap-1 cursor-pointer"
                                title="Editar expediente de práctica"
                              >
                                <Edit2 className="w-3.5 h-3.5 text-[#00ABBD]" />
                                <span className="hidden sm:inline">Editar</span>
                              </Button>
                            )}
                            {es_admin && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => abrirModalAsignarSupervisor(b)}
                                className="h-8 px-2.5 text-xs font-bold border-[#035683]/30 text-[#035683] hover:bg-[#035683]/10 rounded-lg flex items-center gap-1 cursor-pointer"
                                title="Reasignar o Cambiar Tutor"
                              >
                                <UserCog className="w-3.5 h-3.5" />
                                <span>Mentor</span>
                              </Button>
                            )}
                            {es_admin && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => abrirModalConfigurarPasajes(b)}
                                className="h-8 px-2.5 text-xs font-bold border-[#007BBE]/40 text-[#007BBE] hover:bg-sky-50 rounded-lg flex items-center gap-1 cursor-pointer"
                                title="Configurar modalidad de pasajes (Solo Ida / Ida y Vuelta)"
                              >
                                <Bus className="w-3.5 h-3.5" />
                                <span>Pasajes</span>
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => set_becario_ficha_modal(b)}
                              className="h-8 w-8 p-0 text-[#035683] hover:bg-slate-100 rounded-lg cursor-pointer"
                              title="Ver Ficha"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          {/* TAB 4: GOBERNANZA & BANDEJA DE VALIDACIONES */}
          <TabsContent value="validaciones" className="space-y-4">
            <div className="border border-[#E5E7EB] rounded-2xl overflow-hidden bg-white shadow-2xs">
              <Table>
                <TableHeader className="bg-slate-50/80 border-b border-[#E5E7EB]">
                  <TableRow>
                    <TableHead className="w-[280px] font-bold text-[#035683]">Becario & Documento</TableHead>
                    <TableHead className="font-bold text-[#035683]">Carrera / Universidad</TableHead>
                    <TableHead className="w-[160px] font-bold text-[#035683] text-center">Estado Documental</TableHead>
                    <TableHead className="w-[220px] font-bold text-[#035683] text-right">Acciones Prioritarias</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {becarios_filtrados.filter((b) => b.estado === "pendiente_validacion").length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-10 text-muted-foreground text-xs">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                          <p className="font-semibold text-emerald-900">
                            No existen expedientes con validación pendiente.
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {es_supervisor
                              ? "Todos sus becarios supervisados cuentan con sus documentos y confirmaciones ratificadas."
                              : "Todos los becarios activos cuentan con sus documentos y confirmaciones ratificadas."}
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    becarios_filtrados
                      .filter((b) => b.estado === "pendiente_validacion")
                      .map((b) => (
                        <TableRow key={b.id} className="border-b border-[#E5E7EB]/40 hover:bg-[#00ABBD]/5 transition-colors">
                          <TableCell className="font-medium text-[#1E293B]">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-xs shrink-0">
                                {(b.nombre || "B").charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-xs text-[#1E293B] truncate max-w-[200px]" title={b.nombre}>
                                  {b.nombre || "Becario"}
                                </p>
                                <span className="font-mono text-[11px] font-semibold text-muted-foreground block">
                                  CI: {b.ci || "-"}
                                </span>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs">
                              <p className="font-semibold text-[#1E293B] truncate max-w-[220px]" title={b.carrera}>
                                {b.carrera || "-"}
                              </p>
                              <p className="text-muted-foreground text-[11px] truncate max-w-[220px]" title={b.universidad}>
                                {b.universidad || "-"}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              variant="outline"
                              className="bg-amber-50 text-amber-700 border-amber-300 text-[10px] font-bold animate-pulse"
                            >
                              <Clock className="w-3 h-3 mr-1" />
                              PENDIENTE VALIDACIÓN
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              {es_admin && (
                                <Button
                                  size="sm"
                                  onClick={() => manejarValidarBecario(b.id)}
                                  className="h-8 px-3 text-xs font-bold bg-[#007BBE] hover:bg-[#035683] text-white rounded-xl flex items-center gap-1.5 shadow-2xs cursor-pointer"
                                  title="Validar expediente y marcar como Activo"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Validar</span>
                                </Button>
                              )}
                              {es_admin && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => abrirModalEditarBecario(b)}
                                  className="h-8 px-2.5 text-xs font-bold border-[#00ABBD]/40 text-[#035683] hover:bg-[#00ABBD]/10 rounded-lg flex items-center gap-1 cursor-pointer"
                                  title="Editar y corregir datos"
                                >
                                  <Edit2 className="w-3.5 h-3.5 text-[#00ABBD]" />
                                  <span>Editar</span>
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => set_becario_ficha_modal(b)}
                                className="h-8 px-2.5 text-xs font-bold border-[#035683]/30 text-[#035683] hover:bg-[#035683]/10 rounded-lg flex items-center gap-1 cursor-pointer"
                                title="Ver Ficha Completa"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#035683]" />
                                <span>Ficha</span>
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </CardContent>
      </Tabs>

      {/* Modal Registrar Nuevo Becario BUMAND (Exclusivo Administrador) */}
      {es_admin && (
        <Dialog
          open={modal_abierto}
          onOpenChange={(ab) => {
            if (!ab) intentarCerrarModalBecario();
            else set_modal_abierto(true);
          }}
        >
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-[680px] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-white rounded-2xl border-[#E5E7EB] shadow-2xl"
          >
            <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] shrink-0 bg-white">
              <DialogTitle className="text-lg font-bold text-[#035683]">
                Registrar Nuevo Becario BUMAND
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-1">
                El C.I. registrado en esta nómina servirá como clave de validación para que el estudiante cree su usuario de sistema con rol de becario (cruce de listas).
              </p>
            </DialogHeader>

            <form onSubmit={manejarGuardarBecario} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <DialogBody className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
                <div className="space-y-1">
                  <Label htmlFor="nombre_completo" className="text-xs font-semibold text-[#122029]">
                    Nombre Completo
                  </Label>
                  <Input
                    id="nombre_completo"
                    placeholder="Ej. Juan Pérez Mamani"
                    value={nuevo_nombre}
                    onChange={(e) => set_nuevo_nombre(e.target.value)}
                    required
                    className="h-10 border-[#E5E7EB] focus-visible:ring-[#00ABBD]"
                  />
                </div>

                {/* Identificación Estandarizada Bolivia SEGIP */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="ci_num" className="text-xs font-semibold text-[#122029]">
                      Cédula de Identidad (C.I.) *
                    </Label>
                    <div className="flex items-center gap-1.5">
                      <Input
                        id="ci_num"
                        placeholder="Ej. 8473921"
                        value={nuevo_ci}
                        onChange={(e) => set_nuevo_ci(e.target.value)}
                        required
                        className="h-10 flex-1 border-[#E5E7EB] font-mono text-sm focus-visible:ring-[#00ABBD]"
                      />
                      <div className="w-[110px] shrink-0">
                        <Select
                          value={nuevo_expedicion}
                          onValueChange={(v) => v && set_nuevo_expedicion(v)}
                        >
                          <SelectTrigger className="h-10 border-[#E5E7EB] bg-white font-mono font-bold text-[#035683] px-2 text-xs">
                            <SelectValue placeholder="Exp." />
                          </SelectTrigger>
                          <SelectContent className="bg-white border-[#E5E7EB] max-h-56">
                            {TERMINACIONES_CI_BOLIVIA.map((t) => (
                              <SelectItem
                                key={t.codigo}
                                value={t.codigo}
                                etiqueta={`${t.codigo} (${t.departamento})`}
                              >
                                <span className="font-mono font-bold text-[#035683] w-6 inline-block">{t.codigo}</span>
                                <span className="text-slate-600 text-xs">{t.departamento}</span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="ci_comp" className="text-xs font-semibold text-[#122029]">
                      Complemento
                    </Label>
                    <Input
                      id="ci_comp"
                      placeholder="Ej. 1A"
                      maxLength={5}
                      value={nuevo_complemento}
                      onChange={(e) => set_nuevo_complemento(e.target.value.toUpperCase())}
                      className="h-10 border-[#E5E7EB] font-mono text-xs uppercase"
                      title="Código alfanumérico SEGIP solo en caso de homonimia"
                    />
                  </div>
                </div>

                {/* Universidad (Fila individual completa) */}
                <div className="space-y-1">
                  <Label htmlFor="univ_sel" className="text-xs font-semibold text-[#122029]">
                    Universidad
                  </Label>
                  <Select
                    value={nueva_universidad}
                    onValueChange={(v) => v && set_nueva_universidad(v)}
                  >
                    <SelectTrigger id="univ_sel" className="h-10 border-[#E5E7EB] w-full">
                      <SelectValue placeholder="Universidad" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UMSA">UMSA (Universidad Mayor de San Andrés)</SelectItem>
                      <SelectItem value="UPEA">UPEA (Universidad Pública de El Alto)</SelectItem>
                      <SelectItem value="UCB">UCB (Universidad Católica Boliviana)</SelectItem>
                      <SelectItem value="UNIVALLE">UNIVALLE (Universidad del Valle)</SelectItem>
                      <SelectItem value="UNIFRANZ">UNIFRANZ (Universidad Franz Tamayo)</SelectItem>
                      <SelectItem value="EMI">EMI (Escuela Militar de Ingeniería)</SelectItem>
                      <SelectItem value="UTB">UTB (Universidad Tecnológica Boliviana)</SelectItem>
                      <SelectItem value="OTRA">Otra Universidad</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Carrera Universitaria (Fila individual completa) */}
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-[#122029]">
                    Carrera Universitaria *
                  </Label>
                  <Combobox
                    valor={nueva_carrera}
                    alCambiar={set_nueva_carrera}
                    opciones={opciones_carreras_nuevo}
                    buscable
                    permitirPersonalizado
                    placeholder="Seleccionar o escribir carrera..."
                    placeholderBusqueda="Buscar carrera en Bolivia..."
                    textoVacio="No encontrada en el catálogo. Presiona Enter o clic abajo para usar este nombre."
                    iconoPrincipal={GraduationCap}
                    className="w-full"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-[#122029]">
                    Iglesia Congregacional (Diaconía / BUMAND)
                  </Label>
                  <Combobox
                    valor={nueva_iglesia}
                    alCambiar={set_nueva_iglesia}
                    opciones={opciones_iglesias}
                    buscable
                    permitirPersonalizado
                    placeholder="Seleccionar o escribir congregación..."
                    placeholderBusqueda="Buscar congregación Diaconía..."
                    textoVacio="No encontrada en el catálogo. Presiona Enter o clic abajo para usar este nombre."
                    iconoPrincipal={Church}
                    className="w-full"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="lugar_sel" className="text-xs font-semibold text-[#122029]">
                    Sede / Lugar de Práctica Asignado
                  </Label>
                  <Select
                    value={nuevo_lugar_id ? String(nuevo_lugar_id) : ""}
                    onValueChange={(v) => {
                      if (!v) return;
                      const id_num = Number(v);
                      const encontrada = sedes_bd.find((s) => s.id === id_num);
                      if (encontrada) {
                        set_nuevo_lugar_id(encontrada.id);
                        set_nuevo_lugar(encontrada.nombre);
                      }
                    }}
                  >
                    <SelectTrigger id="lugar_sel" className="h-10 border-[#E5E7EB]">
                      <SelectValue placeholder="Seleccionar sede o agencia..." />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-[#E5E7EB] max-h-64">
                      {sedes_bd.map((sede) => (
                        <SelectItem
                          key={sede.id}
                          value={String(sede.id)}
                          etiqueta={sede.nombre}
                        >
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span className="truncate">{sede.nombre}</span>
                            {sede.radio_tolerancia_m && (
                              <span className="font-mono text-[10px] text-[#00808E] shrink-0">
                                {sede.radio_tolerancia_m} m
                              </span>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {sede_seleccionada_creacion && esAgenciaNueva(sede_seleccionada_creacion) && (
                    <p className="text-[11px] text-[#035683] bg-sky-50 border border-sky-200/80 rounded-lg px-2.5 py-1.5 mt-1">
                      Agencia nueva: geocerca actual de{" "}
                      <strong className="font-mono">
                        {sede_seleccionada_creacion.radio_tolerancia_m ?? 80} m
                      </strong>
                      . Se persistirá con ID real #{sede_seleccionada_creacion.id}.
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="estado_inicial_sel" className="text-xs font-semibold text-[#122029]">
                    Estado Inicial del Expediente
                  </Label>
                  <Select
                    value={nuevo_estado}
                    onValueChange={(v) => v && set_nuevo_estado(v as any)}
                  >
                    <SelectTrigger id="estado_inicial_sel" className="h-10 border-[#E5E7EB]">
                      <SelectValue placeholder="Estado inicial" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem
                        value="pendiente_validacion"
                        etiqueta="Pendiente de Validación"
                      >
                        <div className="flex flex-col py-0.5 text-left">
                          <span className="font-medium text-slate-800">Pendiente de Validación</span>
                          <span className="text-[11px] text-slate-500">Cruce de listas y documentación</span>
                        </div>
                      </SelectItem>
                      <SelectItem
                        value="activo"
                        etiqueta="Activo"
                      >
                        <div className="flex flex-col py-0.5 text-left">
                          <span className="font-medium text-slate-800">Activo</span>
                          <span className="text-[11px] text-slate-500">Expediente aprobado e incorporado de inmediato</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {nuevo_estado === "pendiente_validacion"
                      ? "El becario se registrará con alerta en la pestaña 'Validaciones' hasta ratificar sus documentos."
                      : "El becario se incorporará directamente como activo en el Directorio General."}
                  </p>
                </div>

                {/* Carga de Documentación Oficial (Carnet y Kárdex) */}
                <div className="space-y-3 pt-2 border-t border-[#E5E7EB]">
                  <Label className="text-xs font-bold text-[#035683] uppercase tracking-wider block">
                    Documentación Oficial de Respaldo (Carnet y Kárdex)
                  </Label>

                  {/* 1. Carnet de Identidad */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-[#122029]">
                        1. Cédula de Identidad (Carnet - Anverso / Reverso)
                      </Label>
                      {nuevo_carnet_tamano && (
                        <Badge variant="outline" className="text-[10px] font-mono border-emerald-300 text-emerald-700 bg-emerald-50">
                          {nuevo_carnet_tamano}
                        </Badge>
                      )}
                    </div>
                    <div className="relative border-2 border-dashed border-[#E5E7EB] hover:border-[#00ABBD] rounded-xl p-2.5 bg-slate-50 text-center transition-colors">
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={manejarSubirCarnetNuevo}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                      />
                      {nuevo_carnet_nombre ? (
                        <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                          <div className="flex items-center gap-1.5 truncate max-w-[360px]">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span className="truncate">{nuevo_carnet_nombre}</span>
                          </div>
                          <Badge variant="outline" className="text-[10px] border-emerald-300">C.I. Adjunto</Badge>
                        </div>
                      ) : (
                        <div className="py-0.5 text-muted-foreground text-xs flex items-center justify-center gap-2">
                          <Upload className="w-3.5 h-3.5 text-[#00ABBD]" />
                          <span>Adjuntar fotocopia o escaneo de C.I. (PDF / Imagen)</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 2. Kárdex Académico / Matrícula */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-[#122029]">
                        2. Kárdex Académico / Matrícula Universitaria
                      </Label>
                      {nuevo_kardex_tamano && (
                        <Badge variant="outline" className="text-[10px] font-mono border-emerald-300 text-emerald-700 bg-emerald-50">
                          {nuevo_kardex_tamano}
                        </Badge>
                      )}
                    </div>
                    <div className="relative border-2 border-dashed border-[#E5E7EB] hover:border-[#00ABBD] rounded-xl p-2.5 bg-slate-50 text-center transition-colors">
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={manejarSubirKardexNuevo}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                      />
                      {nuevo_kardex_nombre ? (
                        <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                          <div className="flex items-center gap-1.5 truncate max-w-[360px]">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span className="truncate">{nuevo_kardex_nombre}</span>
                          </div>
                          <Badge variant="outline" className="text-[10px] border-emerald-300">Kárdex Adjunto</Badge>
                        </div>
                      ) : (
                        <div className="py-0.5 text-muted-foreground text-xs flex items-center justify-center gap-2">
                          <Upload className="w-3.5 h-3.5 text-[#00ABBD]" />
                          <span>Adjuntar kárdex de notas o matrícula universitaria (PDF / Imagen)</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </DialogBody>

              <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA]/90 shrink-0 mt-auto flex sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={intentarCerrarModalBecario}
                  disabled={guardando_becario}
                  className="h-10 border-[#E5E7EB] rounded-xl hover:bg-slate-100"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={guardando_becario}
                  className="h-10 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl shadow-sm flex items-center gap-2"
                >
                  {guardando_becario ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Guardando en Nómina...</span>
                    </>
                  ) : (
                    <span>Guardar Becario</span>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Modal Historial de Horas Realizadas por Mes y Extracto Bancario Diario (BKL-07) */}
      <Dialog open={!!becario_horas_modal} onOpenChange={(open) => !open && set_becario_horas_modal(null)}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white rounded-2xl border-[#E5E7EB] shadow-2xl"
        >
          <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] bg-[#F8F9FA] shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#035683]/10 text-[#035683] flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 text-[#00ABBD]" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-[#035683]">
                    Extracto Mensual de Asistencia y Kárdex de Horas
                  </DialogTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    {becario_horas_modal?.nombre || "Becario"} · CI: {becario_horas_modal?.ci || "-"} {becario_horas_modal?.expedicion || ""} · {becario_horas_modal?.carrera || "-"}
                  </CardDescription>
                </div>
              </div>

              {/* Botón rápido para descargar PDF del mes seleccionado */}
              {becario_horas_modal && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    descargarAsistenciaMensualEstudiante(
                      becario_horas_modal.id,
                      becario_horas_modal.nombre,
                      modal_horas_mes_seleccionado
                    )
                  }
                  disabled={descargando_pdf_estudiante === 'asistencia_' + becario_horas_modal.id}
                  className="h-9 px-3.5 border-[#035683] text-[#035683] hover:bg-[#035683]/10 rounded-xl text-xs font-bold gap-1.5 shrink-0 self-start sm:self-center cursor-pointer"
                  title="Exportar extracto oficial del mes seleccionado en PDF con Puppeteer"
                >
                  {descargando_pdf_estudiante === 'asistencia_' + becario_horas_modal.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00ABBD]" />
                  ) : (
                    <Printer className="w-3.5 h-3.5 text-[#00ABBD]" />
                  )}
                  <span>Exportar PDF Mes</span>
                </Button>
              )}
            </div>
          </DialogHeader>

          <DialogBody className="p-6 space-y-5 overflow-y-auto flex-1 min-h-0">
            {becario_horas_modal && (() => {
              const datos_resueltos = modal_horas_datos || generarExtractoMensualDeterminista(becario_horas_modal.id, modal_horas_mes_seleccionado);
              const lista_meses = datos_resueltos.extractos;
              const extracto_seleccionado = lista_meses.find((e) => e.periodo === modal_horas_mes_seleccionado) || datos_resueltos.extracto_actual || lista_meses[0];

              const meses_gestion_modal = generarMesesGestion();
              const etiqueta_rango_modal = obtenerEtiquetaRangoGestion(meses_gestion_modal);
              const pildoras_meses_modal = meses_gestion_modal.map((m) => ({
                clave: m.clave,
                etiqueta: m.etiqueta_corta,
              }));

              const manejarBusquedaMes = (texto: string) => {
                set_modal_horas_busqueda_mes(texto);
                if (!texto.trim()) return;
                const busq = texto.trim();
                const match = lista_meses.find((e) =>
                  coincideTextoMesPeriodo(busq, e.periodo, e.mes_nombre)
                );
                if (match) {
                  set_modal_horas_mes_seleccionado(match.periodo);
                }
              };

              return (
                <div className="space-y-5">
                  {/* Tarjeta de Resumen del Mes Seleccionado */}
                  <div className="p-4 rounded-xl bg-gradient-to-r from-[#035683]/10 via-[#007BBE]/10 to-[#00ABBD]/10 border border-[#007BBE]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                          Periodo Consultado
                        </span>
                        <Badge variant="outline" className="text-xs font-mono font-bold bg-[#035683] text-white border-transparent">
                          {extracto_seleccionado.mes_nombre}
                        </Badge>
                      </div>
                      <p className="text-2xl font-bold font-mono text-[#035683]">
                        {extracto_seleccionado.horas_acumuladas_hms || formatearHorasDecimalAHhmmss(extracto_seleccionado.horas_acumuladas)}{" "}
                        <span className="text-sm font-normal text-muted-foreground">
                          / {extracto_seleccionado.meta_horas_hms || formatearHorasDecimalAHhmmss(extracto_seleccionado.meta_horas)}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-6 text-right">
                      <div>
                        <span className="text-xs text-muted-foreground block">Cumplimiento</span>
                        <p className={`text-2xl font-bold font-mono ${
                          extracto_seleccionado.diferencia_horas >= 0 ? "text-emerald-700" : "text-amber-600"
                        }`}>
                          {extracto_seleccionado.porcentaje_cumplimiento}%
                        </p>
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {extracto_seleccionado.diferencia_hms ||
                            (extracto_seleccionado.diferencia_horas >= 0
                              ? `+${formatearHorasDecimalAHhmmss(extracto_seleccionado.diferencia_horas)}`
                              : `-${formatearHorasDecimalAHhmmss(Math.abs(extracto_seleccionado.diferencia_horas))}`)}
                        </span>
                      </div>

                      <div className="border-l border-slate-200 pl-4 text-left">
                        <span className="text-xs text-muted-foreground block">Asistencias</span>
                        <p className="text-base font-bold text-[#035683]">
                          {extracto_seleccionado.jornadas_totales} jornadas
                        </p>
                        <span className="text-[11px] text-emerald-700 font-semibold">
                          {extracto_seleccionado.tasa_puntualidad}% puntualidad
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Barra de Búsqueda de Mes, Switch de Vistas y Píldoras Interactivas */}
                  <div className="p-3.5 bg-slate-50 border border-[#E5E7EB] rounded-xl space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      {/* Buscador tecleable */}
                      <div className="relative flex-1 max-w-md">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <Input
                          type="text"
                          placeholder="Buscar mes (ej. Mayo, Octubre, Diciembre)..."
                          value={modal_horas_busqueda_mes}
                          onChange={(e) => manejarBusquedaMes(e.target.value)}
                          className="pl-8 h-8 text-xs rounded-lg border-[#E5E7EB] bg-white"
                        />
                      </div>

                      {/* Conmutador de Vistas */}
                      <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-[#E5E7EB] shrink-0">
                        <button
                          type="button"
                          onClick={() => set_modal_horas_vista("extracto_diario")}
                          className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                            modal_horas_vista === "extracto_diario"
                              ? "bg-[#035683] text-white shadow-2xs"
                              : "text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          Extracto Diario del Mes
                        </button>
                        <button
                          type="button"
                          onClick={() => set_modal_horas_vista("resumen_mensual")}
                          className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                            modal_horas_vista === "resumen_mensual"
                              ? "bg-[#035683] text-white shadow-2xs"
                              : "text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          Resumen Anual de Meses
                        </button>
                      </div>
                    </div>

                    {/* Píldoras Rápidas Interactivas de Meses */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 border-t border-slate-200/60">
                      <span className="text-[11px] font-mono text-muted-foreground mr-1 shrink-0 font-bold">
                        Meses:
                      </span>
                      {pildoras_meses_modal.map((pm) => {
                        const es_seleccionado = modal_horas_mes_seleccionado === pm.clave;
                        return (
                          <button
                            key={pm.clave}
                            type="button"
                            onClick={() => {
                              set_modal_horas_mes_seleccionado(pm.clave);
                              set_modal_horas_busqueda_mes("");
                              set_modal_horas_vista("extracto_diario");
                            }}
                            className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold transition-all shrink-0 cursor-pointer ${
                              es_seleccionado
                                ? "bg-[#007BBE] text-white shadow-2xs ring-2 ring-[#007BBE]/30 scale-105"
                                : "bg-white text-slate-600 border border-[#E5E7EB] hover:bg-slate-100"
                            }`}
                          >
                            {pm.etiqueta}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* VISTA 1: Extracto Bancario Diario */}
                  {modal_horas_vista === "extracto_diario" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#035683] flex items-center gap-2">
                          <span>Movimientos Diarios · {extracto_seleccionado.mes_nombre}</span>
                          <Badge variant="outline" className="font-mono text-[10px] text-[#00ABBD] border-[#00ABBD]/30 bg-[#00ABBD]/10 font-bold">
                            {extracto_seleccionado.horas_acumuladas_hms || formatearHorasDecimalAHhmmss(extracto_seleccionado.horas_acumuladas)} computadas
                          </Badge>
                        </h4>
                        <span className="text-xs font-mono text-muted-foreground">
                          {extracto_seleccionado.movimientos.length} asistencias registradas
                        </span>
                      </div>

                      <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-2xs">
                        <Table>
                          <TableHeader className="bg-slate-50">
                            <TableRow className="border-b border-[#E5E7EB]">
                              <TableHead className="text-xs font-bold text-[#035683] pl-4">Fecha / Día</TableHead>
                              <TableHead className="text-xs font-bold text-[#035683]">Actividad / Sede</TableHead>
                              <TableHead className="text-xs font-bold text-[#035683] text-center">Hora Entrada</TableHead>
                              <TableHead className="text-xs font-bold text-[#035683] text-center">Hora Salida</TableHead>
                              <TableHead className="text-xs font-bold text-[#007BBE] text-right">Horas Día (+)</TableHead>
                              <TableHead className="text-xs font-bold text-[#035683] text-right">Saldo Acumulado</TableHead>
                              <TableHead className="text-xs font-bold text-[#035683] pr-4 text-right">Estado</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {extracto_seleccionado.movimientos.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={7} className="h-28 text-center text-xs text-muted-foreground">
                                  No hay movimientos de asistencia registrados en {extracto_seleccionado.mes_nombre}.
                                </TableCell>
                              </TableRow>
                            ) : (
                              extracto_seleccionado.movimientos.map((m) => (
                                <TableRow key={m.id} className="border-b border-[#E5E7EB]/40 hover:bg-slate-50/70 transition-colors">
                                  {/* Fecha / Día */}
                                  <TableCell className="pl-4 py-2.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono font-bold text-xs bg-slate-100 text-[#035683] px-1.5 py-0.5 rounded border border-slate-200">
                                        {m.fecha_corta}
                                      </span>
                                      <span className="text-xs font-medium text-slate-700">{m.dia_semana}</span>
                                    </div>
                                  </TableCell>

                                  {/* Actividad / Sede */}
                                  <TableCell className="py-2.5">
                                    <div className="space-y-0.5">
                                      <div className="text-xs font-bold text-[#035683]">
                                        {m.tipo_etiqueta}
                                      </div>
                                      <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                                        <MapPin className="w-3 h-3 text-[#00ABBD] shrink-0" />
                                        <span className="truncate max-w-[240px]">{m.sede}</span>
                                      </div>
                                    </div>
                                  </TableCell>

                                  {/* Entrada */}
                                  <TableCell className="text-center py-2.5">
                                    <Badge variant="outline" className="bg-emerald-50 text-emerald-800 border-emerald-300 font-mono font-bold text-xs gap-1 px-2 py-0.5">
                                      <Clock className="w-3 h-3 text-emerald-600" />
                                      {m.hora_entrada}
                                    </Badge>
                                  </TableCell>

                                  {/* Salida */}
                                  <TableCell className="text-center py-2.5">
                                    <Badge variant="outline" className="bg-sky-50 text-sky-800 border-sky-300 font-mono font-bold text-xs gap-1 px-2 py-0.5">
                                      <Clock className="w-3 h-3 text-sky-600" />
                                      {m.hora_salida || "En curso"}
                                    </Badge>
                                  </TableCell>

                                  {/* Horas Día */}
                                  <TableCell className="text-right py-2.5">
                                    <span className="font-mono font-extrabold text-xs text-[#007BBE] bg-[#007BBE]/10 px-2 py-0.5 rounded">
                                      {m.horas_dia_hms === "En curso"
                                        ? "En curso"
                                        : `+${m.horas_dia_hms || formatearHorasDecimalAHhmmss(m.horas_dia)}`}
                                    </span>
                                  </TableCell>

                                  {/* Saldo Acumulado */}
                                  <TableCell className="text-right py-2.5">
                                    <span className="font-mono font-bold text-xs text-[#035683] bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                                      {m.saldo_acumulado_hms || formatearHorasDecimalAHhmmss(m.saldo_acumulado)}
                                    </span>
                                  </TableCell>

                                  {/* Estado */}
                                  <TableCell className="pr-4 text-right py-2.5">
                                    <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 text-[10px] font-bold">
                                      Acreditado ({m.distancia_metros}m)
                                    </Badge>
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}

                  {/* VISTA 2: Resumen Anual de Meses */}
                  {modal_horas_vista === "resumen_mensual" && (
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#035683]">
                        Desglose Mensual Acumulado ({etiqueta_rango_modal})
                      </h4>
                      <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-2xs">
                        <Table>
                          <TableHeader className="bg-slate-50">
                            <TableRow className="border-b border-[#E5E7EB]">
                              <TableHead className="text-xs font-bold text-[#035683]">Mes</TableHead>
                              <TableHead className="text-xs font-bold text-[#035683]">Horas</TableHead>
                              <TableHead className="text-xs font-bold text-[#035683]">Meta</TableHead>
                              <TableHead className="text-xs font-bold text-[#035683]">Progreso</TableHead>
                              <TableHead className="text-xs font-bold text-[#035683] text-right">Estado</TableHead>
                              <TableHead className="text-xs font-bold text-[#035683] pr-4 text-right">Acción</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {lista_meses.map((h) => {
                              const es_activo = h.periodo === modal_horas_mes_seleccionado;
                              return (
                                <TableRow
                                  key={h.periodo}
                                  onClick={() => {
                                    set_modal_horas_mes_seleccionado(h.periodo);
                                    set_modal_horas_vista("extracto_diario");
                                  }}
                                  className={`border-b border-[#E5E7EB]/40 cursor-pointer transition-colors ${
                                    es_activo ? "bg-[#035683]/5 font-semibold" : "hover:bg-slate-50/70"
                                  }`}
                                >
                                  <TableCell className="text-xs font-bold text-[#1E293B]">
                                    <div className="flex items-center gap-1.5">
                                      <span>{h.mes_nombre}</span>
                                      {es_activo && (
                                        <Badge className="bg-[#007BBE] text-white text-[9px] px-1.5 py-0">
                                          Viendo
                                        </Badge>
                                      )}
                                    </div>
                                  </TableCell>
                                  <TableCell className="font-mono text-xs font-bold text-[#035683]">
                                    {h.horas_acumuladas_hms || formatearHorasDecimalAHhmmss(h.horas_acumuladas)}
                                  </TableCell>
                                  <TableCell className="font-mono text-xs text-muted-foreground">
                                    {h.meta_horas_hms || formatearHorasDecimalAHhmmss(h.meta_horas)}
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex items-center gap-2">
                                      <Progress value={Math.min(100, h.porcentaje_cumplimiento)} className="h-1.5 w-16" />
                                      <span className="text-[11px] font-mono font-semibold text-muted-foreground">
                                        {h.porcentaje_cumplimiento}%
                                      </span>
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {h.horas_acumuladas > h.meta_horas ? (
                                      <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 text-[10px] font-bold font-mono">
                                        Meta Superada (+{formatearHorasDecimalAHhmmss(h.horas_acumuladas - h.meta_horas)})
                                      </Badge>
                                    ) : h.estado_meta === "cumplido" ? (
                                      <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 text-[10px] font-bold">
                                        Meta Cumplida
                                      </Badge>
                                    ) : h.estado_meta === "en_progreso" ? (
                                      <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300 text-[10px] font-bold">
                                        En Progreso
                                      </Badge>
                                    ) : (
                                      <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 text-[10px] font-bold">
                                        En Riesgo
                                      </Badge>
                                    )}
                                  </TableCell>
                                  <TableCell className="pr-4 text-right">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        set_modal_horas_mes_seleccionado(h.periodo);
                                        set_modal_horas_vista("extracto_diario");
                                      }}
                                      className="h-7 text-xs text-[#007BBE] hover:bg-[#007BBE]/10 px-2 font-bold cursor-pointer"
                                    >
                                      Ver Diario
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}

                  <div className="p-3 bg-slate-50 border border-[#E5E7EB] rounded-xl text-xs text-muted-foreground flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#00ABBD] shrink-0" />
                    <span>
                      El cumplimiento mínimo reglamentario es de <strong>36.0 horas mensuales (9.0 horas semanales con horario flexible)</strong> de práctica y servicio institucional en BUMAND.
                    </span>
                  </div>
                </div>
              );
            })()}
          </DialogBody>

          <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA] shrink-0 flex items-center justify-between">
            <span className="text-xs text-muted-foreground font-mono">
              BUMAND Asistencia · Extracto Mensual Certificado
            </span>
            <Button
              type="button"
              variant="outline"
              onClick={() => set_becario_horas_modal(null)}
              className="h-9 border-[#E5E7EB] rounded-xl text-xs font-semibold cursor-pointer"
            >
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Ficha Completa del Becario (23 Estudiantes Oficiales) */}
      <Dialog open={!!becario_ficha_modal} onOpenChange={(open) => !open && set_becario_ficha_modal(null)}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[760px] max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white rounded-2xl border-[#E5E7EB] shadow-2xl"
        >
          <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] bg-[#F8F9FA] shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#035683] text-[#00ABBD] flex items-center justify-center font-bold text-lg shadow-sm">
                  {(becario_ficha_modal?.nombre || "B").charAt(0).toUpperCase()}
                </div>
                <div>
                  <DialogTitle className="text-lg font-bold text-[#035683]">
                    {becario_ficha_modal?.nombre || "Becario Institucional"}
                  </DialogTitle>
                  <CardDescription className="text-xs text-muted-foreground flex items-center gap-2">
                    <span>C.I.: {becario_ficha_modal?.ci || "-"} {becario_ficha_modal?.expedicion || ""}</span>
                    <span>•</span>
                    <span>{becario_ficha_modal?.carrera || "-"} ({becario_ficha_modal?.universidad || "-"})</span>
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {es_admin && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!becario_ficha_modal) return;
                      const actual = becario_ficha_modal;
                      set_becario_ficha_modal(null);
                      abrirModalEditarBecario(actual);
                    }}
                    className="h-8 px-2.5 text-xs font-bold border-[#00ABBD]/50 text-[#035683] hover:bg-[#00ABBD]/10 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    title="Editar expediente institucional"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-[#00ABBD]" />
                    <span>Editar</span>
                  </Button>
                )}
                <Badge
                  variant="outline"
                  className={
                    becario_ficha_modal?.estado === "activo"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-300 text-xs font-bold"
                      : "bg-amber-50 text-amber-700 border-amber-300 text-xs font-bold"
                  }
                >
                  {becario_ficha_modal?.estado === "activo" ? "ACTIVO" : "PENDIENTE VALIDACIÓN"}
                </Badge>
              </div>
            </div>
          </DialogHeader>

          <DialogBody className="p-6 space-y-6 overflow-y-auto flex-1 min-h-0">
            {becario_ficha_modal && (
              <>
                {/* Bloque 1: Datos Personales */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#035683] flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#00ABBD]" />
                    Datos Personales y de Identificación
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-slate-50 border border-[#E5E7EB] rounded-xl text-xs">
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Cédula de Identidad</span>
                      <p className="font-bold text-[#1E293B] font-mono">
                        {becario_ficha_modal.ci || "-"} {becario_ficha_modal.expedicion || ""}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Sexo</span>
                      <p className="font-semibold text-[#1E293B]">
                        {becario_ficha_modal.sexo === "M" ? "Masculino" : "Femenino"}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Estado Civil</span>
                      <p className="font-semibold text-[#1E293B]">{becario_ficha_modal.estado_civil || "Soltero(a)"}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Fecha de Nacimiento</span>
                      <p className="font-semibold text-[#1E293B] flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-[#00ABBD]" />
                        {becario_ficha_modal.fecha_nacimiento || "-"}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Edad Registrada</span>
                      <p className="font-semibold text-[#1E293B]">{becario_ficha_modal.edad ?? 22} años</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Teléfono Celular</span>
                      <p className="font-bold text-[#035683] font-mono flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[#00ABBD]" />
                        {becario_ficha_modal.celular || "-"}
                      </p>
                    </div>
                    <div className="sm:col-span-3">
                      <span className="text-muted-foreground block text-[11px]">Correo Institucional / Personal</span>
                      <p className="font-bold text-[#035683] font-mono flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#00ABBD]" />
                        {becario_ficha_modal.correo || "-"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bloque 2: Domicilio */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#035683] flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#00ABBD]" />
                    Residencia y Domicilio
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 border border-[#E5E7EB] rounded-xl text-xs">
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Dirección Registrada</span>
                      <p className="font-semibold text-[#1E293B]">{becario_ficha_modal.direccion || "-"}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Ciudad / Municipio</span>
                      <p className="font-semibold text-[#1E293B]">{becario_ficha_modal.ciudad || "-"}</p>
                    </div>
                  </div>
                </div>

                {/* Bloque 3: Formación y Pastoral */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#035683] flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-[#00ABBD]" />
                    Formación Universitaria y Comunidad Eclesiástica
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-slate-50 border border-[#E5E7EB] rounded-xl text-xs">
                    <div className="sm:col-span-2">
                      <span className="text-muted-foreground block text-[11px]">Universidad</span>
                      <p className="font-semibold text-[#1E293B]">{becario_ficha_modal.universidad || "-"}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Nivel CETI</span>
                      <Badge variant="outline" className="mt-0.5 border-[#035683] text-[#035683] font-bold">
                        CETI {becario_ficha_modal.ceti ?? 1}
                      </Badge>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-muted-foreground block text-[11px]">Carrera</span>
                      <p className="font-semibold text-[#1E293B]">{becario_ficha_modal.carrera || "-"}</p>
                    </div>
                    <div className="sm:col-span-3">
                      <span className="text-muted-foreground block text-[11px]">Iglesia de Membresía</span>
                      <p className="font-semibold text-[#1E293B] flex items-center gap-1.5">
                        <Church className="w-3.5 h-3.5 text-[#035683]" />
                        {typeof becario_ficha_modal.iglesia === "string" ? becario_ficha_modal.iglesia : (becario_ficha_modal.iglesia as any)?.nombre || "Iglesia Institucional"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bloque 4: Asignación BUMAND */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#035683] flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#00ABBD]" />
                    Asignación Institucional en BUMAND
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 border border-[#E5E7EB] rounded-xl text-xs">
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Sede de Prácticas</span>
                      <p className="font-bold text-[#035683]">{typeof becario_ficha_modal.lugar_practica === "string" ? becario_ficha_modal.lugar_practica : (becario_ficha_modal.lugar_practica as any)?.nombre || SEDE_INSTITUCIONAL_POR_DEFECTO}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Mentor Tutor Asignado</span>
                      <p className="font-bold text-[#1E293B]">{becario_ficha_modal.tutor_nombre || "Sin Asignar"}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">{becario_ficha_modal.tutor_correo || ""}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Horas Acumuladas Mes Actual</span>
                      <p className="font-mono font-bold text-[#035683]">
                        {formatearHorasDecimalAHhmmss(becario_ficha_modal.horas_mes_actual ?? 0)} / {formatearHorasDecimalAHhmmss(becario_ficha_modal.horas_meta_mes ?? 36)}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Porcentaje de Cumplimiento</span>
                      <p className="font-mono font-bold text-emerald-600">
                        {(becario_ficha_modal.horas_meta_mes ?? 0) > 0
                          ? Math.round(((becario_ficha_modal.horas_mes_actual ?? 0) / (becario_ficha_modal.horas_meta_mes || 36)) * 100)
                          : 0}%
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bloque 5: Expediente Documental y Acreditaciones */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#035683] flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#00ABBD]" />
                    Expediente Documental y Acreditaciones (PDF / Imágenes)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 border border-[#E5E7EB] rounded-xl text-xs">
                    {/* Tarjeta Carnet de Identidad */}
                    <div className="p-3 bg-white border border-slate-200 rounded-xl flex flex-col justify-between shadow-2xs gap-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                            <FileText className="w-4 h-4 text-rose-600" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-800 text-xs">Cédula de Identidad</p>
                            <p className="text-[10px] text-muted-foreground font-mono">
                              {becario_ficha_modal.nombre_archivo_carnet || `CI_${becario_ficha_modal.ci}_${becario_ficha_modal.expedicion}.pdf`}
                            </p>
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px] border-emerald-300 text-emerald-700 bg-emerald-50 font-bold">
                          Acreditado SEGIP
                        </Badge>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-100">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            set_documento_visor_seleccionado({
                              tipo: "carnet",
                              becario: becario_ficha_modal,
                            });
                          }}
                          className="h-7 px-2.5 text-xs text-[#035683] hover:bg-slate-100 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#00ABBD]" />
                          <span>Ver Carnet</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            toast.success(`Descargando CI_${becario_ficha_modal.ci}_${becario_ficha_modal.expedicion}.pdf`);
                          }}
                          className="h-7 px-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                          title="Descargar copia oficial"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>

                    {/* Tarjeta Matrícula / Kárdex */}
                    <div className="p-3 bg-white border border-slate-200 rounded-xl flex flex-col justify-between shadow-2xs gap-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-[#00ABBD]/10 text-[#035683] flex items-center justify-center font-bold">
                            <GraduationCap className="w-4 h-4 text-[#00ABBD]" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-800 text-xs">Matrícula / Kárdex</p>
                            <p className="text-[10px] text-muted-foreground font-mono">
                              {becario_ficha_modal.nombre_archivo_kardex || `Matricula_2026_${becario_ficha_modal.universidad || "UMSA"}.pdf`}
                            </p>
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px] border-emerald-300 text-emerald-700 bg-emerald-50 font-bold">
                          Matrícula Vigente
                        </Badge>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-100">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            set_documento_visor_seleccionado({
                              tipo: "kardex",
                              becario: becario_ficha_modal,
                            });
                          }}
                          className="h-7 px-2.5 text-xs text-[#035683] hover:bg-slate-100 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#00ABBD]" />
                          <span>Ver Kárdex</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            toast.success(`Descargando Matricula_2026_${becario_ficha_modal.universidad || "UMSA"}.pdf`);
                          }}
                          className="h-7 px-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                          title="Descargar copia oficial"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </DialogBody>

          <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA] shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={descargando_pdf_estudiante !== null}
                onClick={() =>
                  becario_ficha_modal &&
                  descargarExpedienteRecorridosEstudiante(becario_ficha_modal.id, becario_ficha_modal.nombre)
                }
                className="h-9 border-[#035683] text-[#035683] hover:bg-[#035683]/10 rounded-xl text-xs font-bold gap-1.5 shadow-2xs"
                title="Exportar expediente mensual de recorridos en PDF con Puppeteer"
              >
                {descargando_pdf_estudiante === 'recorridos_' + (becario_ficha_modal?.id ?? 0) ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00ABBD]" />
                ) : (
                  <Bus className="w-3.5 h-3.5 text-[#00ABBD]" />
                )}
                <span>Expediente Recorridos (PDF)</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={descargando_pdf_estudiante !== null}
                onClick={() =>
                  becario_ficha_modal &&
                  descargarAsistenciaMensualEstudiante(becario_ficha_modal.id, becario_ficha_modal.nombre)
                }
                className="h-9 border-[#035683] text-[#035683] hover:bg-[#035683]/10 rounded-xl text-xs font-bold gap-1.5 shadow-2xs"
                title="Exportar kárdex de asistencia mensual en PDF con Puppeteer"
              >
                {descargando_pdf_estudiante === 'asistencia_' + (becario_ficha_modal?.id ?? 0) ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00ABBD]" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-[#00ABBD]" />
                )}
                <span>Asistencia Mensual (PDF)</span>
              </Button>
            </div>

            <div className="flex items-center gap-2">
              {es_admin && (
                <Button
                  type="button"
                  variant="default"
                  onClick={() => {
                    if (!becario_ficha_modal) return;
                    const actual = becario_ficha_modal;
                    set_becario_ficha_modal(null);
                    abrirModalEditarBecario(actual);
                  }}
                  className="h-9 bg-[#035683] hover:bg-[#024366] text-white rounded-xl text-xs font-bold gap-1.5 shadow-sm cursor-pointer"
                  title="Editar expediente completo del becario"
                >
                  <Edit2 className="w-3.5 h-3.5 text-[#00ABBD]" />
                  <span>Editar Expediente</span>
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                onClick={() => set_becario_ficha_modal(null)}
                className="h-9 border-[#E5E7EB] rounded-xl text-xs font-semibold"
              >
                Cerrar
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Exclusivo de Administrador: Asignar / Cambiar Supervisor */}
      <Dialog open={modal_supervisor_abierto} onOpenChange={set_modal_supervisor_abierto}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[480px] p-0 overflow-hidden bg-white rounded-2xl border-[#E5E7EB] shadow-2xl"
        >
          <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] bg-[#F8F9FA]">
            <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
              <UserCog className="w-5 h-5 text-[#00ABBD]" />
              {becario_seleccionado?.tutor_nombre
                ? "Cambiar Mentor Institucional"
                : "Asignar Mentor Institucional"}
            </DialogTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Vincular o transferir tutor responsable para seguimiento de prácticas y rúbrica semestral.
            </CardDescription>
          </DialogHeader>

          <DialogBody className="p-6 space-y-4">
            {becario_seleccionado && (
              <div className="p-3 bg-slate-50 border border-[#E5E7EB] rounded-xl text-xs space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Estudiante Becario
                </span>
                <p className="font-bold text-[#035683] text-sm">{becario_seleccionado.nombre || "Becario"}</p>
                <p className="text-muted-foreground">
                  CI: {becario_seleccionado.ci || "-"} · {becario_seleccionado.carrera || "-"} ({becario_seleccionado.universidad || "-"})
                </p>
                <p className="text-muted-foreground font-mono text-[11px]">
                  Sede: {typeof becario_seleccionado.lugar_practica === "string" ? becario_seleccionado.lugar_practica : (becario_seleccionado.lugar_practica as any)?.nombre || SEDE_INSTITUCIONAL_POR_DEFECTO}
                </p>
              </div>
            )}

            {becario_seleccionado?.tutor_nombre && (
              <div className="p-3 bg-blue-50/70 border border-blue-200/60 rounded-xl text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#035683]">
                    Mentor Actual Asignado
                  </span>
                  <Badge variant="outline" className="bg-white text-[#035683] border-[#035683]/20 text-[10px] font-bold">
                    Actual
                  </Badge>
                </div>
                <p className="font-bold text-slate-800 text-xs">
                  {becario_seleccionado.tutor_nombre}
                </p>
                <p className="text-slate-500 font-mono text-[11px]">
                  {becario_seleccionado.tutor_correo || "sin.correo@diaconia.bo"}
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="sel-supervisor" className="text-xs font-semibold text-[#122029]">
                  {becario_seleccionado?.tutor_nombre ? "Nuevo Mentor Responsable" : "Mentor Responsable"} ({lista_supervisores.length} de Diaconía)
                </Label>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                <Input
                  placeholder={`Buscar entre los ${lista_supervisores.length} supervisores...`}
                  value={filtro_supervisor_modal}
                  onChange={(e) => set_filtro_supervisor_modal(e.target.value)}
                  className="h-8 pl-8 text-xs border-[#E5E7EB] bg-slate-50/50 mb-1"
                />
              </div>
              <Select
                value={String(supervisor_seleccionado_id || "")}
                onValueChange={(val) => {
                  if (!val) return;
                  const id_num = Number(val);
                  const enc = lista_supervisores.find((s) => s.id === id_num);
                  if (enc) {
                    set_supervisor_seleccionado_id(enc.id);
                    set_supervisor_seleccionado(enc.nombre);
                  }
                }}
              >
                <SelectTrigger id="sel-supervisor" className="h-10 border-[#E5E7EB] bg-white">
                  <SelectValue placeholder="Seleccionar nuevo supervisor" />
                </SelectTrigger>
                <SelectContent className="bg-white border-[#E5E7EB] max-h-64">
                  {supervisores_filtrados_modal.map((sup) => {
                    const conteo = lista_becarios.filter((b) =>
                      b.supervisor_id != null && Number(b.supervisor_id) > 0
                        ? Number(b.supervisor_id) === sup.id
                        : (b.tutor_correo && b.tutor_correo.toLowerCase().trim() === sup.correo.toLowerCase().trim()) ||
                          (b.tutor_nombre && b.tutor_nombre.toLowerCase().trim() === sup.nombre.toLowerCase().trim())
                    ).length;
                    return (
                      <SelectItem
                        key={sup.id}
                        value={String(sup.id)}
                        etiqueta={sup.nombre}
                      >
                        <div className="flex items-center justify-between gap-3 py-1 w-full text-left">
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-800 text-xs block truncate">
                              {sup.nombre}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono block truncate">
                              {sup.correo}
                            </span>
                          </div>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px] font-bold shrink-0 ml-2",
                              conteo > 0
                                ? "bg-[#035683]/10 text-[#035683] border-[#035683]/20"
                                : "bg-slate-100 text-slate-500 border-slate-200"
                            )}
                          >
                            {conteo === 1 ? "1 becario" : `${conteo} becarios`}
                          </Badge>
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* Acceso Rápido a Vista Completa de Supervisores */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  set_modal_supervisor_abierto(false);
                  set_pestaña_activa("directorio");
                  set_subvista_directorio("supervisores");
                }}
                className="w-full py-2 px-3 bg-slate-50 hover:bg-slate-100 border border-[#E5E7EB] rounded-xl text-xs font-semibold text-[#035683] flex items-center justify-between cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-[#00ABBD]" />
                  <span>Ver lista completa de supervisores y becarios designados</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
            </div>
          </DialogBody>

          <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA] flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => set_modal_supervisor_abierto(false)}
              className="h-9 border-[#E5E7EB] rounded-xl text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={manejarGuardarSupervisor}
              className="h-9 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl text-xs shadow-sm cursor-pointer"
            >
              {becario_seleccionado?.tutor_nombre ? "Guardar Cambio de Mentor" : "Confirmar Asignación"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Designar Becario a un Supervisor Específico */}
      <Dialog open={modal_designar_abierto} onOpenChange={set_modal_designar_abierto}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[480px] p-0 overflow-hidden bg-white rounded-2xl border-[#E5E7EB] shadow-2xl"
        >
          <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] bg-[#F8F9FA]">
            <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#00ABBD]" />
              Designar Becario a Mentor
            </DialogTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Vincular un estudiante de la cohorte a la tutoría institucional de este supervisor.
            </CardDescription>
          </DialogHeader>

          <DialogBody className="p-6 space-y-4">
            {supervisor_para_designar && (
              <div className="p-3 bg-slate-50 border border-[#E5E7EB] rounded-xl text-xs space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#035683]">
                  Mentor Seleccionado
                </span>
                <p className="font-bold text-slate-800 text-sm">{supervisor_para_designar.nombre}</p>
                <p className="text-slate-500 font-mono text-[11px]">{supervisor_para_designar.correo}</p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#122029]">
                Seleccionar Becario a Designar / Transferir
              </Label>
              <Select
                value={String(becario_a_designar_id || "")}
                onValueChange={(val) => val && set_becario_a_designar_id(Number(val))}
              >
                <SelectTrigger className="h-10 border-[#E5E7EB] bg-white text-xs">
                  <SelectValue placeholder="Seleccione un becario..." />
                </SelectTrigger>
                <SelectContent className="bg-white border-[#E5E7EB] max-h-64">
                  {lista_becarios.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)} etiqueta={b.nombre}>
                      <div className="flex flex-col py-0.5 text-left">
                        <span className="font-semibold text-slate-800 text-xs">{b.nombre}</span>
                        <span className="text-[10px] text-muted-foreground">
                          CI: {b.ci} • Tutor actual: {b.tutor_nombre || "Sin Asignar"}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </DialogBody>

          <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA] flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => set_modal_designar_abierto(false)}
              className="h-9 border-[#E5E7EB] rounded-xl text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={manejarConfirmarDesignacionBecario}
              disabled={!becario_a_designar_id}
              className="h-9 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl text-xs shadow-sm cursor-pointer"
            >
              Confirmar Designación
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Editar Becario BUMAND (Exclusivo Administrador) */}
      {es_admin && (
        <Dialog
          open={modal_editar_abierto}
          onOpenChange={(ab) => {
            if (!ab) {
              set_modal_editar_abierto(false);
              set_becario_a_editar(null);
            }
          }}
        >
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-[760px] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-white rounded-2xl border-[#E5E7EB] shadow-2xl"
          >
            <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] bg-[#F8F9FA] shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#035683] text-[#00ABBD] flex items-center justify-center font-bold text-base shadow-sm">
                    <Edit2 className="w-5 h-5 text-[#00ABBD]" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold text-[#035683]">
                      Editar Expediente de Becario
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                      Modificación autorizada de datos institucionales, académicos y de identidad (SEGIP)
                    </DialogDescription>
                  </div>
                </div>
                <Badge variant="outline" className="bg-[#035683]/10 text-[#035683] border-[#035683]/30 text-xs font-bold font-mono">
                  ID: #{becario_a_editar?.id}
                </Badge>
              </div>
            </DialogHeader>

            <DialogBody className="p-6 space-y-5 overflow-y-auto flex-1 min-h-0">
              {error_edicion_modal && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs flex items-start gap-2.5"
                >
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold">Error al guardar cambios en el servidor</p>
                    <p>{error_edicion_modal}</p>
                  </div>
                </div>
              )}

              {/* Sección 1: Identificación Oficial (SEGIP Bolivia) */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#035683] flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#00ABBD]" />
                  Identificación Oficial (SEGIP Bolivia)
                </h4>

                <div className="space-y-1">
                  <Label htmlFor="edit_nombre" className="text-xs font-semibold text-[#122029]">
                    Nombre Completo *
                  </Label>
                  <Input
                    id="edit_nombre"
                    value={edit_nombre}
                    onChange={(e) => set_edit_nombre(e.target.value)}
                    required
                    className="h-10 border-[#E5E7EB] focus-visible:ring-[#00ABBD]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="edit_ci" className="text-xs font-semibold text-[#122029]">
                      Cédula de Identidad (C.I.) *
                    </Label>
                    <div className="flex items-center gap-1.5">
                      <Input
                        id="edit_ci"
                        placeholder="Ej. 8473921"
                        value={edit_ci}
                        onChange={(e) => set_edit_ci(e.target.value)}
                        required
                        className="h-10 flex-1 border-[#E5E7EB] font-mono text-sm focus-visible:ring-[#00ABBD]"
                      />
                      <div className="w-[125px] shrink-0">
                        <Select
                          value={edit_expedicion}
                          onValueChange={(v) => v && set_edit_expedicion(v)}
                        >
                          <SelectTrigger className="h-10 border-[#E5E7EB] bg-white font-mono font-bold text-[#035683] px-2 text-xs">
                            <SelectValue placeholder="Exp." />
                          </SelectTrigger>
                          <SelectContent className="bg-white border-[#E5E7EB] max-h-56">
                            {TERMINACIONES_CI_BOLIVIA.map((t) => (
                              <SelectItem
                                key={t.codigo}
                                value={t.codigo}
                                etiqueta={`${t.codigo} (${t.departamento})`}
                              >
                                <span className="font-mono font-bold text-[#035683] w-6 inline-block">{t.codigo}</span>
                                <span className="text-slate-600 text-xs">{t.departamento}</span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="edit_complemento" className="text-xs font-semibold text-[#122029]">
                      Complemento (SEGIP)
                    </Label>
                    <Input
                      id="edit_complemento"
                      placeholder="Ej. 1A"
                      maxLength={5}
                      value={edit_complemento}
                      onChange={(e) => set_edit_complemento(e.target.value.toUpperCase())}
                      className="h-10 border-[#E5E7EB] font-mono text-xs uppercase"
                      title="Código alfanumérico SEGIP solo en caso de homonimia"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#122029]">Sexo</Label>
                    <Select
                      value={edit_sexo}
                      onValueChange={(v) => v && set_edit_sexo(v as "M" | "F")}
                    >
                      <SelectTrigger className="h-10 border-[#E5E7EB] bg-white text-xs">
                        <SelectValue placeholder="Sexo" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-[#E5E7EB]">
                        <SelectItem value="M" etiqueta="Masculino">Masculino</SelectItem>
                        <SelectItem value="F" etiqueta="Femenino">Femenino</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#122029]">Estado Civil</Label>
                    <Select
                      value={edit_estado_civil}
                      onValueChange={(v) => v && set_edit_estado_civil(v)}
                    >
                      <SelectTrigger className="h-10 border-[#E5E7EB] bg-white text-xs">
                        <SelectValue placeholder="Estado Civil" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-[#E5E7EB]">
                        <SelectItem value="Soltero(a)">Soltero(a)</SelectItem>
                        <SelectItem value="Casado(a)">Casado(a)</SelectItem>
                        <SelectItem value="Divorciado(a)">Divorciado(a)</SelectItem>
                        <SelectItem value="Viudo(a)">Viudo(a)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1 col-span-2 sm:col-span-1">
                    <Label htmlFor="edit_nac" className="text-xs font-semibold text-[#122029]">
                      Fecha Nacimiento
                    </Label>
                    <SeleccionadorFecha
                      id="edit_nac"
                      valorString={edit_fecha_nacimiento}
                      alCambiarString={(val) => set_edit_fecha_nacimiento(val)}
                      className="h-10 border-[#E5E7EB] text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Sección 2: Contacto y Residencia */}
              <div className="space-y-3 pt-2 border-t border-[#E5E7EB]/60">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#035683] flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#00ABBD]" />
                  Contacto y Residencia
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="edit_celular" className="text-xs font-semibold text-[#122029]">
                      Teléfono Celular
                    </Label>
                    <Input
                      id="edit_celular"
                      placeholder="Ej. 71234567"
                      value={edit_celular}
                      onChange={(e) => set_edit_celular(e.target.value)}
                      className="h-10 border-[#E5E7EB] font-mono text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="edit_correo" className="text-xs font-semibold text-[#122029]">
                      Correo Electrónico
                    </Label>
                    <Input
                      id="edit_correo"
                      type="email"
                      placeholder="becario@diaconia.bo"
                      value={edit_correo}
                      onChange={(e) => set_edit_correo(e.target.value)}
                      className="h-10 border-[#E5E7EB] text-xs font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="edit_ciudad" className="text-xs font-semibold text-[#122029]">
                      Ciudad / Municipio
                    </Label>
                    <Input
                      id="edit_ciudad"
                      placeholder="Ej. La Paz, El Alto"
                      value={edit_ciudad}
                      onChange={(e) => set_edit_ciudad(e.target.value)}
                      className="h-10 border-[#E5E7EB] text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="edit_direccion" className="text-xs font-semibold text-[#122029]">
                      Dirección / Domicilio
                    </Label>
                    <Input
                      id="edit_direccion"
                      placeholder="Zona, Calle, Número"
                      value={edit_direccion}
                      onChange={(e) => set_edit_direccion(e.target.value)}
                      className="h-10 border-[#E5E7EB] text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Sección 3: Formación Universitaria y Pastoral */}
              <div className="space-y-3 pt-2 border-t border-[#E5E7EB]/60">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#035683] flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-[#00ABBD]" />
                  Formación Universitaria y Pastoral
                </h4>

                <div className="space-y-3">
                  {/* Universidad (Fila individual completa) */}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#122029]">Universidad</Label>
                    <Select
                      value={edit_universidad}
                      onValueChange={(v) => v && set_edit_universidad(v)}
                    >
                      <SelectTrigger className="h-10 border-[#E5E7EB] bg-white text-xs w-full">
                        <SelectValue placeholder="Universidad" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-[#E5E7EB]">
                        <SelectItem value="UMSA">UMSA (Universidad Mayor de San Andrés)</SelectItem>
                        <SelectItem value="UPEA">UPEA (Universidad Pública de El Alto)</SelectItem>
                        <SelectItem value="UCB">UCB (Universidad Católica Boliviana)</SelectItem>
                        <SelectItem value="UNIVALLE">UNIVALLE (Universidad del Valle)</SelectItem>
                        <SelectItem value="UNIFRANZ">UNIFRANZ (Universidad Franz Tamayo)</SelectItem>
                        <SelectItem value="EMI">EMI (Escuela Militar de Ingeniería)</SelectItem>
                        <SelectItem value="UTB">UTB (Universidad Tecnológica Boliviana)</SelectItem>
                        <SelectItem value="OTRA">Otra Universidad</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Carrera Universitaria (Fila individual completa) */}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#122029]">
                      Carrera Universitaria *
                    </Label>
                    <Combobox
                      valor={edit_carrera}
                      alCambiar={set_edit_carrera}
                      opciones={opciones_carreras_edicion}
                      buscable
                      permitirPersonalizado
                      placeholder="Seleccionar o escribir carrera..."
                      placeholderBusqueda="Buscar carrera en Bolivia..."
                      textoVacio="No encontrada en el catálogo. Presiona Enter o clic abajo para usar este nombre."
                      iconoPrincipal={GraduationCap}
                      className="w-full"
                    />
                  </div>

                  {/* Iglesia Congregacional (Fila individual completa) */}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#122029]">
                      Iglesia Congregacional (Diaconía / BUMAND)
                    </Label>
                    <Combobox
                      valor={edit_iglesia}
                      alCambiar={set_edit_iglesia}
                      opciones={opciones_iglesias}
                      buscable
                      permitirPersonalizado
                      placeholder="Seleccionar o escribir congregación..."
                      placeholderBusqueda="Buscar congregación Diaconía..."
                      textoVacio="No encontrada en el catálogo. Presiona Enter o clic abajo para usar este nombre."
                      iconoPrincipal={Church}
                      className="w-full"
                    />
                  </div>

                  {/* Nivel CETI (Fila individual) */}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#122029]">Nivel CETI</Label>
                    <Select
                      value={String(edit_ceti)}
                      onValueChange={(v) => v && set_edit_ceti(Number(v))}
                    >
                      <SelectTrigger className="h-10 border-[#E5E7EB] bg-white text-xs w-full">
                        <SelectValue placeholder="CETI" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-[#E5E7EB]">
                        <SelectItem value="1">Nivel CETI 1</SelectItem>
                        <SelectItem value="2">Nivel CETI 2</SelectItem>
                        <SelectItem value="3">Nivel CETI 3</SelectItem>
                        <SelectItem value="4">Nivel CETI 4</SelectItem>
                        <SelectItem value="5">Nivel CETI 5</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Sección 4: Asignación Institucional en BUMAND */}
              <div className="space-y-3 pt-2 border-t border-[#E5E7EB]/60">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#035683] flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#00ABBD]" />
                  Asignación y Estado Institucional
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#122029]">Sede de Prácticas</Label>
                    <Select
                      value={edit_sede_id ? String(edit_sede_id) : ""}
                      onValueChange={(v) => {
                        if (!v) return;
                        const id_num = Number(v);
                        const encontrada = sedes_bd.find((s) => s.id === id_num);
                        if (encontrada) {
                          set_edit_sede_id(encontrada.id);
                          set_edit_sede(encontrada.nombre);
                        }
                      }}
                    >
                      <SelectTrigger className="h-10 border-[#E5E7EB] bg-white text-xs">
                        <SelectValue placeholder="Seleccionar sede o agencia..." />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-[#E5E7EB] max-h-64">
                        {sedes_bd.map((sede) => (
                          <SelectItem
                            key={sede.id}
                            value={String(sede.id)}
                            etiqueta={sede.nombre}
                          >
                            <div className="flex items-center justify-between gap-2 w-full">
                              <span className="truncate">{sede.nombre}</span>
                              {sede.radio_tolerancia_m && (
                                <span className="font-mono text-[10px] text-[#00808E] shrink-0">
                                  {sede.radio_tolerancia_m} m
                                </span>
                              )}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {sede_seleccionada_edicion && esAgenciaNueva(sede_seleccionada_edicion) && (
                      <p className="text-[11px] text-[#035683] bg-sky-50 border border-sky-200/80 rounded-lg px-2.5 py-1.5 mt-1">
                        Agencia nueva (#{sede_seleccionada_edicion.id}): radio geocerca{" "}
                        <strong className="font-mono">
                          {sede_seleccionada_edicion.radio_tolerancia_m ?? 80} m
                        </strong>
                        . Se guardará directamente en la base de datos.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#122029]">
                      Mentor Tutor Asignado ({lista_supervisores.length} disponibles)
                    </Label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                      <Input
                        placeholder={`Buscar entre los ${lista_supervisores.length} supervisores...`}
                        value={filtro_supervisor_edicion}
                        onChange={(e) => set_filtro_supervisor_edicion(e.target.value)}
                        className="h-8 pl-8 text-xs border-[#E5E7EB] bg-slate-50/50 mb-1"
                      />
                    </div>
                    <Select
                      value={String(edit_supervisor_id || "")}
                      onValueChange={(val) => {
                        if (!val) return;
                        const id_num = Number(val);
                        const enc = lista_supervisores.find((s) => s.id === id_num);
                        if (enc) {
                          set_edit_supervisor_id(enc.id);
                          set_edit_supervisor(enc.nombre);
                        }
                      }}
                    >
                      <SelectTrigger id="sel-supervisor-edicion" className="h-10 border-[#E5E7EB] bg-white text-xs">
                        <SelectValue placeholder="Mentor" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-[#E5E7EB] max-h-64">
                        {supervisores_filtrados_edicion.map((sup) => {
                          const conteo = lista_becarios.filter((b) =>
                            b.supervisor_id != null && Number(b.supervisor_id) > 0
                              ? Number(b.supervisor_id) === sup.id
                              : (b.tutor_correo && b.tutor_correo.toLowerCase().trim() === sup.correo.toLowerCase().trim()) ||
                                (b.tutor_nombre && b.tutor_nombre.toLowerCase().trim() === sup.nombre.toLowerCase().trim())
                          ).length;
                          return (
                            <SelectItem
                              key={sup.id}
                              value={String(sup.id)}
                              etiqueta={sup.nombre}
                            >
                              <div className="flex items-center justify-between gap-3 py-1 w-full text-left">
                                <div className="min-w-0">
                                  <span className="font-semibold text-slate-800 text-xs block truncate">
                                    {sup.nombre}
                                  </span>
                                  <span className="text-[10px] text-slate-500 font-mono block truncate">
                                    {sup.correo}
                                  </span>
                                </div>
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "text-[10px] font-bold shrink-0 ml-2",
                                    conteo > 0
                                      ? "bg-[#035683]/10 text-[#035683] border-[#035683]/20"
                                      : "bg-slate-100 text-slate-500 border-slate-200"
                                  )}
                                >
                                  {conteo === 1 ? "1 becario" : `${conteo} becarios`}
                                </Badge>
                              </div>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#122029]">Estado del Expediente</Label>
                    <Select
                      value={edit_estado}
                      onValueChange={(v) => v && set_edit_estado(v as any)}
                    >
                      <SelectTrigger className="h-10 border-[#E5E7EB] bg-white text-xs">
                        <SelectValue placeholder="Estado" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-[#E5E7EB]">
                        <SelectItem value="activo" etiqueta="Activo">
                          <span className="font-semibold text-emerald-700">Activo (Expediente Aprobado)</span>
                        </SelectItem>
                        <SelectItem value="pendiente_validacion" etiqueta="Pendiente de Validación">
                          <span className="font-semibold text-amber-700">Pendiente de Validación (Cruce Documental)</span>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="edit_meta" className="text-xs font-semibold text-[#122029]">
                      Meta Horaria Mensual
                    </Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="edit_meta"
                        type="number"
                        min="10"
                        max="80"
                        step="1"
                        value={edit_horas_meta_mes}
                        onChange={(e) => set_edit_horas_meta_mes(Number(e.target.value) || 36)}
                        className="h-10 border-[#E5E7EB] font-mono text-xs"
                      />
                      <span className="text-xs font-bold text-muted-foreground">hrs / mes</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sección 5: Expediente Documental Oficial (Carnet y Kárdex) */}
              <div className="space-y-3 pt-2 border-t border-[#E5E7EB]/60">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#035683] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#00ABBD]" />
                  Expediente Documental (Carnet y Kárdex)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Carnet de Identidad */}
                  <div className="p-3 border border-[#E5E7EB] rounded-xl bg-slate-50 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">Cédula de Identidad (SEGIP)</span>
                      <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-300">
                        {edit_carnet_nombre || becario_a_editar?.nombre_archivo_carnet ? "Cargado" : "Pendiente"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          onChange={manejarSubirCarnetEdicion}
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                        />
                        <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-bold text-[#035683] border-[#00ABBD] cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#00ABBD] mr-1" />
                          Actualizar Carnet
                        </Button>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          if (becario_a_editar) {
                            set_documento_visor_seleccionado({
                              tipo: "carnet",
                              becario: {
                                ...becario_a_editar,
                                url_carnet: edit_carnet_url || becario_a_editar.url_carnet,
                              },
                            });
                          }
                        }}
                        className="h-8 text-xs font-semibold text-[#035683] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#00ABBD] mr-1" />
                        Ver
                      </Button>
                    </div>
                    <p className="text-[10px] font-mono text-muted-foreground truncate">
                      {edit_carnet_nombre || becario_a_editar?.nombre_archivo_carnet || `CI_${edit_ci || "doc"}_${edit_expedicion}.pdf`}
                    </p>
                  </div>

                  {/* Kárdex Académico */}
                  <div className="p-3 border border-[#E5E7EB] rounded-xl bg-slate-50 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">Kárdex / Matrícula</span>
                      <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-300">
                        {edit_kardex_nombre || becario_a_editar?.nombre_archivo_kardex ? "Cargado" : "Pendiente"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          onChange={manejarSubirKardexEdicion}
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                        />
                        <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-bold text-[#035683] border-[#00ABBD] cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#00ABBD] mr-1" />
                          Actualizar Kárdex
                        </Button>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          if (becario_a_editar) {
                            set_documento_visor_seleccionado({
                              tipo: "kardex",
                              becario: {
                                ...becario_a_editar,
                                url_kardex: edit_kardex_url || becario_a_editar.url_kardex,
                              },
                            });
                          }
                        }}
                        className="h-8 text-xs font-semibold text-[#035683] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#00ABBD] mr-1" />
                        Ver
                      </Button>
                    </div>
                    <p className="text-[10px] font-mono text-muted-foreground truncate">
                      {edit_kardex_nombre || becario_a_editar?.nombre_archivo_kardex || `Kardex_2026_${edit_universidad}.pdf`}
                    </p>
                  </div>
                </div>
              </div>
            </DialogBody>

            <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA] shrink-0 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  set_modal_editar_abierto(false);
                  set_becario_a_editar(null);
                }}
                className="h-9 border-[#E5E7EB] rounded-xl text-xs font-semibold"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={guardarEdicionBecario}
                disabled={guardando_edicion}
                className="h-9 bg-[#035683] hover:bg-[#024366] text-white rounded-xl text-xs font-bold gap-1.5 shadow-sm cursor-pointer"
              >
                {guardando_edicion ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>Guardar Cambios</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Modal Exclusivo de Administrador: Cambiar Sede de Prácticas (Individual) */}
      {es_admin && (
        <Dialog
          open={modal_cambiar_sede_abierto}
          onOpenChange={(ab) => {
            if (!ab) {
              set_modal_cambiar_sede_abierto(false);
              set_becario_cambio_sede(null);
              set_error_cambio_sede(null);
            }
          }}
        >
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-[480px] p-0 overflow-hidden bg-white rounded-2xl border-[#E5E7EB] shadow-2xl"
          >
            <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] bg-[#F8F9FA]">
              <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#00ABBD]" />
                Cambiar Sede / Agencia de Prácticas
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Actualiza la sede asignada en base de datos y sincroniza la geocerca del becario.
              </DialogDescription>
            </DialogHeader>

            <DialogBody className="p-6 space-y-4">
              {error_cambio_sede && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs flex items-start gap-2"
                >
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{error_cambio_sede}</span>
                </div>
              )}

              {becario_cambio_sede && (
                <div className="p-3 bg-slate-50 border border-[#E5E7EB] rounded-xl text-xs space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Estudiante Becario
                  </span>
                  <p className="font-bold text-[#035683] text-sm">{becario_cambio_sede.nombre}</p>
                  <p className="text-muted-foreground">
                    CI: {becario_cambio_sede.ci} · Sede actual:{" "}
                    <strong className="text-slate-700">{becario_cambio_sede.lugar_practica}</strong>
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="sel-sede-individual" className="text-xs font-semibold text-[#122029]">
                  Nueva Sede / Agencia de Prácticas
                </Label>
                <Select
                  value={sede_individual_id ? String(sede_individual_id) : ""}
                  onValueChange={(val) => val && set_sede_individual_id(Number(val))}
                >
                  <SelectTrigger id="sel-sede-individual" className="h-10 border-[#E5E7EB] bg-white text-xs">
                    <SelectValue placeholder="Seleccionar sede o agencia..." />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-[#E5E7EB] max-h-64">
                    {sedes_bd.map((sede) => (
                      <SelectItem
                        key={sede.id}
                        value={String(sede.id)}
                        etiqueta={sede.nombre}
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="truncate">{sede.nombre}</span>
                          {sede.radio_tolerancia_m && (
                            <span className="font-mono text-[10px] text-[#00808E] shrink-0">
                              {sede.radio_tolerancia_m} m
                            </span>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {sede_seleccionada_individual && esAgenciaNueva(sede_seleccionada_individual) && (
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200/80 text-xs text-[#035683] flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-[#00ABBD] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold">Agencia nueva seleccionada</p>
                    <p className="text-[11px]">
                      {sede_seleccionada_individual.nombre} tiene un radio de tolerancia de{" "}
                      <strong className="font-mono">
                        {sede_seleccionada_individual.radio_tolerancia_m ?? 80} m
                      </strong>
                      . Recomendado para agencias urbanas: 80 m a 150 m (configurable en <em>Sedes y Bloques</em>).
                    </p>
                  </div>
                </div>
              )}
            </DialogBody>

            <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA] flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={guardando_sede_individual}
                onClick={() => {
                  set_modal_cambiar_sede_abierto(false);
                  set_becario_cambio_sede(null);
                  set_error_cambio_sede(null);
                }}
                className="h-9 border-[#E5E7EB] rounded-xl text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                disabled={guardando_sede_individual || !sede_individual_id}
                onClick={guardarCambioSedeIndividual}
                className="h-9 bg-[#035683] hover:bg-[#024366] text-white font-bold rounded-xl text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                {guardando_sede_individual ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>Guardar Sede</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Visor de Documentos Oficiales (Carnet y Kárdex) */}
      {documento_visor_seleccionado && (
        <ModalVisorDocumentoBecario
          abierto={Boolean(documento_visor_seleccionado)}
          alCerrar={() => set_documento_visor_seleccionado(null)}
          tipo={documento_visor_seleccionado.tipo}
          becario={documento_visor_seleccionado.becario}
        />
      )}

      {/* Modal de Configuración de Pasajes (TAREA-14) */}
      {modal_pasajes_abierto && becario_pasajes && (
        <Dialog
          open={modal_pasajes_abierto}
          onOpenChange={(ab) => {
            if (!ab) {
              set_modal_pasajes_abierto(false);
              set_becario_pasajes(null);
            }
          }}
        >
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-[560px] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-white rounded-2xl border-[#E5E7EB] shadow-2xl"
          >
            <DialogHeader className="p-6 pb-4 border-b border-[#E5E7EB] bg-[#F8F9FA] shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#007BBE]/10 border border-[#007BBE]/20 flex items-center justify-center">
                    <Bus className="w-5 h-5 text-[#007BBE]" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold text-[#035683]">
                      Configuración de Modalidad de Pasajes
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                      Define si {becario_pasajes.nombre} puede registrar &ldquo;Solo Ida&rdquo; o &ldquo;Ida y Vuelta&rdquo;
                    </DialogDescription>
                  </div>
                </div>
                <Badge variant="outline" className="text-xs font-mono bg-white border-[#E5E7EB] text-[#035683]">
                  ID: #{becario_pasajes.id}
                </Badge>
              </div>
            </DialogHeader>

            <DialogBody className="p-6 space-y-5 overflow-y-auto">
              <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-xl text-xs text-amber-900 space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-amber-950">
                  <ShieldAlert className="w-4 h-4 text-amber-700" />
                  Regla Administrativa de Viáticos
                </p>
                <p>
                  Si se restringe a <strong>&ldquo;Solo Ida&rdquo;</strong>, el becario no podrá registrar el tramo de retorno ni en la web ni en la aplicación móvil para las actividades configuradas.
                </p>
              </div>

              {/* Modalidad General */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-[#035683]">
                  Modalidad General de Pasajes
                </Label>
                <Select
                  value={modalidad_pasajes_gral}
                  onValueChange={(val) => {
                    if (val) {
                      const v = val as "ida_y_vuelta" | "solo_ida";
                      set_modalidad_pasajes_gral(v);
                      set_pasajes_practicas(v);
                      set_pasajes_escuela(v);
                      set_pasajes_servicio(v);
                    }
                  }}
                >
                  <SelectTrigger className="h-10 rounded-xl border-[#E5E7EB] text-xs font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="ida_y_vuelta">
                      Ida y Vuelta (Permite registrar ambos tramos)
                    </SelectItem>
                    <SelectItem value="solo_ida">
                      Solo Ida (Restringe registro únicamente a la ida)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Desglose por Actividad */}
              <div className="pt-2 border-t border-[#E5E7EB] space-y-3">
                <h4 className="text-xs font-bold text-[#035683] uppercase tracking-wider">
                  Configuración Específica por Actividad
                </h4>

                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-[#E5E7EB]">
                    <div>
                      <p className="text-xs font-bold text-[#035683]">Prácticas Profesionales</p>
                      <p className="text-[11px] text-muted-foreground">Lunes a viernes en sede o institución asignada</p>
                    </div>
                    <Select
                      value={pasajes_practicas}
                      onValueChange={(v) => {
                        if (v) set_pasajes_practicas(v as "ida_y_vuelta" | "solo_ida");
                      }}
                    >
                      <SelectTrigger className="w-36 h-8 text-xs font-semibold rounded-lg bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="ida_y_vuelta">Ida y Vuelta</SelectItem>
                        <SelectItem value="solo_ida">Solo Ida</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-[#E5E7EB]">
                    <div>
                      <p className="text-xs font-bold text-[#035683]">Escuela de Líderes (Viernes)</p>
                      <p className="text-[11px] text-muted-foreground">Talleres de formación presencial los viernes</p>
                    </div>
                    <Select
                      value={pasajes_escuela}
                      onValueChange={(v) => {
                        if (v) set_pasajes_escuela(v as "ida_y_vuelta" | "solo_ida");
                      }}
                    >
                      <SelectTrigger className="w-36 h-8 text-xs font-semibold rounded-lg bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="ida_y_vuelta">Ida y Vuelta</SelectItem>
                        <SelectItem value="solo_ida">Solo Ida</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-[#E5E7EB]">
                    <div>
                      <p className="text-xs font-bold text-[#035683]">Acciones de Servicio (Viernes)</p>
                      <p className="text-[11px] text-muted-foreground">Servicio diaconal y comunitario programado</p>
                    </div>
                    <Select
                      value={pasajes_servicio}
                      onValueChange={(v) => {
                        if (v) set_pasajes_servicio(v as "ida_y_vuelta" | "solo_ida");
                      }}
                    >
                      <SelectTrigger className="w-36 h-8 text-xs font-semibold rounded-lg bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="ida_y_vuelta">Ida y Vuelta</SelectItem>
                        <SelectItem value="solo_ida">Solo Ida</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </DialogBody>

            <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA] shrink-0 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  set_modal_pasajes_abierto(false);
                  set_becario_pasajes(null);
                }}
                className="h-9 border-[#E5E7EB] rounded-xl text-xs font-semibold"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={guardarConfiguracionPasajes}
                disabled={guardando_config_pasajes}
                className="h-9 bg-[#035683] hover:bg-[#024366] text-white rounded-xl text-xs font-bold gap-1.5 shadow-sm cursor-pointer"
              >
                {guardando_config_pasajes ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>Guardar Modalidad</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Diálogo de Confirmación Institucional */}
      {DialogoConfirmacionInstitucional}
    </Card>
  );
}
