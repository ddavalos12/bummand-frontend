"use client";

import React, { useState, useEffect } from "react";
import {
  Utensils,
  Coffee,
  Plus,
  FileText,
  Download,
  Calendar,
  Building,
  CheckCircle2,
  Clock,
  Printer,
  Coins,
  ShieldCheck,
  Search,
  Receipt,
  UserCheck,
  Sparkles,
  Trash2,
  ChefHat,
  ShoppingBag,
  Users,
  Check,
  AlertCircle,
  Loader2,
  ArrowRight,
  X,
} from "lucide-react";
import { useConfirmacionDialogo } from "@/hooks/useConfirmacionDialogo";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SeleccionadorFecha } from "@/components/ui/seleccionador-fecha";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TarjetaSpotlight,
  ContadorRodilloAnimado,
  BotonJuicy,
} from "@/components/animaciones";
import { usarAutenticacion } from "@/contextos/autenticacion-contexto";
import { clienteApi } from "@/lib/cliente-api";
import { useConsulta } from "@/hooks/useConsulta";
import { useTiempoReal } from "@/hooks/useTiempoReal";
import { toast } from "sonner";
import { descargarPdfConResiliencia } from "@/lib/generador-pdf-cliente";
import { SelectorPlanillaDonacion } from "@/components/reportes/selector-planilla-donacion";
import {
  obtenerHoyLaPaz,
  obtenerRangoMesActualLaPaz,
} from "@/lib/fechas-institucionales";

export type ModalidadPreparacionRefrigerio =
  | "cocina_diaconia"
  | "traido_de_casa"
  | "compra_directa";

export interface InsumoRefrigerio {
  id: string;
  insumo: string;
  cantidad: string;
  costo_bs: number;
  pagado_por_becario: string;
}

export interface RegistroRacionRefrigerio {
  id: number;
  fecha: string;
  evento_o_jornada: string;
  tipo_refrigerio?: "desayuno" | "refrigerio_tarde" | "almuerzo_taller" | "especial_diaconal";
  becario_encargado: string;
  becario_encargado_1: string;
  becario_encargado_2: string;
  becario_encargado_1_id?: number | null;
  becario_encargado_2_id?: number | null;
  becario_id?: number | null;
  modalidad_preparacion?: ModalidadPreparacionRefrigerio;
  ingredientes_detalle?: InsumoRefrigerio[];
  cantidad_raciones: number;
  costo_unitario_bs: number;
  costo_total_bs: number;
  presupuesto_referencial_bs?: number;
  porcentaje_devolucion?: number;
  monto_devolucion_bs?: number;
  becario_receptor_devolucion_nombre?: string | null;
  fecha_devolucion?: string | null;
  sede_nombre: string;
  bloque: string;
  responsable_entrega: string;
  estado_reposicion:
    | "pendiente"
    | "sorteado_programado"
    | "rendido_pendiente"
    | "revisado_supervisor"
    | "aprobado_administracion"
    | "reembolsada";
  supervisor_revisor?: string | null;
  fecha_revision_supervisor?: string | null;
  administrador_revisor?: string | null;
  fecha_aprobacion_admin?: string | null;
  observaciones?: string;
}

export const BECARIOS_OFICIALES = [
  "Adai Belen Huayta Cardozo",
  "Alejandro Roberth Paredes Tarquino",
  "Aydee Ruth Ali Condori",
  "Carlos Oscar Luna Lizarraga",
  "Daniel Davalos Quiñonez",
  "Edgar Elías Alarcon Huanca",
  "Gonzalo Valencia Laura",
  "Gustavo Ariel Condori Montaño",
  "Isaías Daniel Herrera Mamani",
  "Johan Ludving Misme Flores",
  "José Marcos Suñagua Quispe",
  "Joselin Wara Huanca Paucara",
  "Lisbeth Pacasi Machaca",
  "Mariela Dayana Jimenez Chambi",
  "Mateo Miguel Cussi Flores",
  "Matias Jose Uri Flores",
  "Mayherli Alejandra Loza Villalobos",
  "Milenka Quispe Coarite",
  "Nilda Amalia Churata Paye",
  "Noemi Callisaya Alvarez",
  "Ronald Mauricio Quiquijana Mayta",
  "Ruddy Flores Tapia",
  "Selena Fernanda Pillco Mamani",
];

export function ControlRefrigerios() {
  const { usuario } = usarAutenticacion();
  const es_admin = usuario?.rol === "administrador";
  const es_supervisor = usuario?.rol === "supervisor" || es_admin;
  const es_becario = usuario?.rol === "becario";

  const {
    confirmarCierreSinCompletar,
    confirmarEliminacionRegistro,
    DialogoConfirmacionInstitucional,
  } = useConfirmacionDialogo();

  const [registros, set_registros] = useState<RegistroRacionRefrigerio[]>([]);

  const { datos: registros_servidor, invalidar } = useConsulta<RegistroRacionRefrigerio[]>(
    "refrigerios_lista",
    async () => {
      try {
        const resp = await clienteApi.get<any[]>("/api/refrigerios");
        if (Array.isArray(resp)) {
          return resp.map((item, idx) => {
            const nombre_compuesto =
              item.becario_nombre ||
              item.becario_encargado ||
              [item.becario_encargado_1_nombre, item.becario_encargado_2_nombre]
                .filter(Boolean)
                .join(" y ") ||
              "Becarios Asignados";
            const enc_1 =
              item.becario_encargado_1_nombre ||
              item.becario_encargado_1 ||
              (nombre_compuesto.includes(" y ") ? nombre_compuesto.split(" y ")[0] : nombre_compuesto) ||
              "Becario 1";
            const enc_2 =
              item.becario_encargado_2_nombre ||
              item.becario_encargado_2 ||
              (nombre_compuesto.includes(" y ") ? nombre_compuesto.split(" y ")[1] : "") ||
              "Becario 2";

            return {
              id: item.id || idx + 1,
              fecha: item.fecha ? String(item.fecha).split("T")[0] : obtenerHoyLaPaz(),
              evento_o_jornada: item.descripcion || item.evento_o_jornada || "Viernes Formativo - Escuela de Líderes",
              tipo_refrigerio: item.tipo_refrigerio || "refrigerio_tarde",
              becario_encargado: `${enc_1}${enc_2 ? ` y ${enc_2}` : ""}`,
              becario_encargado_1: enc_1,
              becario_encargado_2: enc_2,
              becario_encargado_1_id: item.becario_encargado_1_id ?? item.becario_id ?? null,
              becario_encargado_2_id: item.becario_encargado_2_id ?? null,
              becario_id: item.becario_id ?? item.becario_encargado_1_id ?? null,
              modalidad_preparacion: item.modalidad_preparacion || "cocina_diaconia",
              cantidad_raciones: Number(item.cantidad_raciones) || 23,
              costo_unitario_bs: Number(item.costo_unitario_bs) || 5.0,
              costo_total_bs: Number(item.costo_total_bs) || 0,
              presupuesto_referencial_bs: Number(item.presupuesto_referencial_bs) || 115.0,
              porcentaje_devolucion: Number(item.porcentaje_devolucion) || 100,
              monto_devolucion_bs: Number(item.monto_devolucion_bs ?? item.costo_total_bs) || 0,
              becario_receptor_devolucion_nombre: item.becario_receptor_devolucion_nombre || null,
              fecha_devolucion: item.fecha_entrega_devolucion || item.fecha_devolucion || null,
              sede_nombre: item.lugar_practica?.nombre || item.sede_nombre || "Oficina Central Diaconía IFD - El Alto",
              bloque: item.bloque || "Bloque B (Auditorio)",
              responsable_entrega: item.responsable_entrega || "Coordinación General BUMAND",
              estado_reposicion: (item.estado_reposicion || "rendido_pendiente") as RegistroRacionRefrigerio["estado_reposicion"],
              administrador_revisor: item.administrador_revisor || item.administrador_nombre || null,
              fecha_aprobacion_admin: item.fecha_aprobacion_admin || null,
              observaciones: item.observaciones || "Rendición de refrigerio por la dupla.",
            };
          });
        }
      } catch {}
      return [];
    },
    { datos_iniciales: [] }
  );

  useEffect(() => {
    if (registros_servidor) {
      set_registros(registros_servidor);
    }
  }, [registros_servidor]);
  const [busqueda, set_busqueda] = useState("");
  const [modal_nuevo_abierto, set_modal_nuevo_abierto] = useState(false);
  const [modo_admin_modal, set_modo_admin_modal] = useState<"designar" | "contingencia">("designar");
  const [modal_rendir_abierto, set_modal_rendir_abierto] = useState(false);
  const [item_para_rendir, set_item_para_rendir] = useState<RegistroRacionRefrigerio | null>(null);
  const [rendir_menu, set_rendir_menu] = useState("");
  const [rendir_raciones, set_rendir_raciones] = useState("23");
  const [rendir_costo_total, set_rendir_costo_total] = useState("115.00");
  const [rendir_sede, set_rendir_sede] = useState("Oficina Central Diaconía IFD - El Alto");
  const [rendir_bloque, set_rendir_bloque] = useState("Bloque B (Auditorio)");
  const [rendir_observaciones, set_rendir_observaciones] = useState("");
  const [enviando_rendicion, set_enviando_rendicion] = useState(false);
  const [modal_devolucion_abierto, set_modal_devolucion_abierto] = useState(false);
  const [item_para_devolucion, set_item_para_devolucion] =
    useState<RegistroRacionRefrigerio | null>(null);
  const [becario_receptor_elegido, set_becario_receptor_elegido] = useState<string>("");

  const [planilla_seleccionada, set_planilla_seleccionada] =
    useState<RegistroRacionRefrigerio | null>(null);

  const [lista_becarios, set_lista_becarios] = useState<string[]>([]);
  const [mapa_becario_ids, set_mapa_becario_ids] = useState<Record<string, number>>({});
  const [sedes_bd, set_sedes_bd] = useState<string[]>([]);

  // Estados para auditoría por intervalo de fechas
  const [fecha_inicio_auditoria, set_fecha_inicio_auditoria] = useState(
    () => obtenerRangoMesActualLaPaz().inicio
  );
  const [fecha_fin_auditoria, set_fecha_fin_auditoria] = useState(
    () => obtenerRangoMesActualLaPaz().fin
  );
  const [descargando_pdf_auditoria, set_descargando_pdf_auditoria] = useState(false);
  const [descargando_pdf_id, set_descargando_pdf_id] = useState<number | null>(null);

  useTiempoReal({
    eventos: {
      refrigerio_actualizado: () => {
        invalidar();
      },
    },
  });

  useEffect(() => {
    async function cargarBecariosYSedes() {
      try {
        const [respuesta_directorio, respuesta_becarios, sedes_api] = await Promise.all([
          clienteApi.get<any[]>("/api/becarios/directorio-nombres").catch(() => []),
          clienteApi.get<any[]>("/api/becarios").catch(() => []),
          clienteApi.get<any[]>("/api/lugares-practica").catch(() => []),
        ]);
        const fuente =
          Array.isArray(respuesta_becarios) && respuesta_becarios.length > 0
            ? respuesta_becarios
            : respuesta_directorio;

        if (Array.isArray(fuente) && fuente.length > 0) {
          const mapa_ids: Record<string, number> = {};
          const nombres: string[] = [];
          for (const b of fuente) {
            const nom = String(b.nombre || b.usuario?.nombre || "").trim();
            if (!nom) continue;
            nombres.push(nom);
            if (b.id) mapa_ids[nom] = Number(b.id);
          }
          const nombres_unicos = Array.from(new Set(nombres)).sort((a, b) => a.localeCompare(b));
          if (nombres_unicos.length > 0) {
            set_lista_becarios(nombres_unicos);
            set_mapa_becario_ids(mapa_ids);
            set_nuevo_encargado_1((prev) => prev || nombres_unicos[0]);
            set_nuevo_encargado_2((prev) => prev || nombres_unicos[1] || nombres_unicos[0]);
          }
        }
        if (Array.isArray(sedes_api) && sedes_api.length > 0) {
          const nombres_sedes = sedes_api.map((s) => s.nombre).filter(Boolean);
          if (nombres_sedes.length > 0) {
            set_sedes_bd(nombres_sedes);
            set_nueva_sede(nombres_sedes[0]);
          }
        }
      } catch {
        // Mantiene estado limpio si falla la carga
      }
    }
    cargarBecariosYSedes();
  }, []);

  const COSTO_OFICIAL_RACION_BS = 5.0;
  const cantidad_raciones_base = lista_becarios.length > 0 ? lista_becarios.length : 23;

  // Formulario nuevo refrigerio (Escuela de Líderes - Dupla del Viernes)
  const [fecha_defecto_refrigerio] = useState(() => obtenerHoyLaPaz());
  const [nueva_fecha, set_nueva_fecha] = useState(fecha_defecto_refrigerio);
  const [nuevo_evento, set_nuevo_evento] = useState("Escuela de Líderes (Viernes Formativo)");
  const [nuevo_encargado_1, set_nuevo_encargado_1] = useState(
    BECARIOS_OFICIALES[0] || "Adai Belen Huayta Cardozo"
  );
  const [nuevo_encargado_2, set_nuevo_encargado_2] = useState(
    BECARIOS_OFICIALES[1] || "Alejandro Roberth Paredes Tarquino"
  );
  const [cantidad_override, set_cantidad_override] = useState<string | null>(null);
  const [costo_total_override, set_costo_total_override] = useState<string | null>(null);
  const [nueva_sede, set_nueva_sede] = useState("Oficina Central El Alto");
  const [nuevo_bloque, set_nuevo_bloque] = useState("Bloque A (Administración)");
  const [nuevo_responsable_entrega, set_nuevo_responsable_entrega] = useState("Coordinación General BUMAND");
  const [nuevas_observaciones, set_nuevas_observaciones] = useState("");

  const nueva_cantidad = cantidad_override ?? String(cantidad_raciones_base);
  const raciones_calculadas = Math.max(0, parseInt(nueva_cantidad, 10) || 0);
  const nuevo_costo_total =
    costo_total_override ?? (raciones_calculadas * COSTO_OFICIAL_RACION_BS).toFixed(2);
  const costo_total_ingresado = Math.max(
    0,
    parseFloat(nuevo_costo_total.replace(",", ".")) || 0
  );
  const costo_unitario_calculado =
    raciones_calculadas > 0
      ? Number((costo_total_ingresado / raciones_calculadas).toFixed(2))
      : 0;
  const presupuesto_oficial_calculado = Number(
    (raciones_calculadas * COSTO_OFICIAL_RACION_BS).toFixed(2)
  );

  const manejarCambioCantidad = (valor: string) => {
    set_cantidad_override(valor);
  };

  const manejarCambioCostoTotal = (valor: string) => {
    set_costo_total_override(valor);
  };

  const resetearFormularioRefrigerio = () => {
    set_nueva_fecha(fecha_defecto_refrigerio);
    set_nuevo_evento("Escuela de Líderes (Viernes Formativo)");
    set_nuevo_encargado_1(BECARIOS_OFICIALES[0] || "Adai Belen Huayta Cardozo");
    set_nuevo_encargado_2(BECARIOS_OFICIALES[1] || "Alejandro Roberth Paredes Tarquino");
    set_cantidad_override(null);
    set_costo_total_override(null);
    set_nueva_sede("Oficina Central El Alto");
    set_nuevo_bloque("Bloque A (Administración)");
    set_nuevo_responsable_entrega("Coordinación General BUMAND");
    set_nuevas_observaciones("");
  };

  const tiene_cambios_refrigerio =
    nueva_fecha !== fecha_defecto_refrigerio ||
    nuevo_evento !== "Escuela de Líderes (Viernes Formativo)" ||
    nuevo_encargado_1 !== (BECARIOS_OFICIALES[0] || "Adai Belen Huayta Cardozo") ||
    nuevo_encargado_2 !== (BECARIOS_OFICIALES[1] || "Alejandro Roberth Paredes Tarquino") ||
    cantidad_override !== null ||
    costo_total_override !== null ||
    nueva_sede !== "Oficina Central El Alto" ||
    nuevo_bloque !== "Bloque A (Administración)" ||
    nuevo_responsable_entrega !== "Coordinación General BUMAND" ||
    nuevas_observaciones !== "";

  const intentarCerrarModalRefrigerio = () => {
    confirmarCierreSinCompletar(
      tiene_cambios_refrigerio,
      () => {
        resetearFormularioRefrigerio();
        set_modo_admin_modal("designar");
        set_modal_nuevo_abierto(false);
      },
      "Designación de Refrigerios"
    );
  };

  const abrirModalRendirTurno = (item: RegistroRacionRefrigerio) => {
    set_item_para_rendir(item);
    const es_pendiente_inicial = item.estado_reposicion === "sorteado_programado" && Number(item.costo_total_bs) <= 0;
    const raciones_ref = item.cantidad_raciones > 0 ? item.cantidad_raciones : cantidad_raciones_base;
    set_rendir_menu(es_pendiente_inicial ? "" : item.evento_o_jornada);
    set_rendir_raciones(String(raciones_ref));
    set_rendir_costo_total(
      es_pendiente_inicial
        ? (raciones_ref * COSTO_OFICIAL_RACION_BS).toFixed(2)
        : Number(item.costo_total_bs || raciones_ref * COSTO_OFICIAL_RACION_BS).toFixed(2)
    );
    set_rendir_sede(item.sede_nombre || "Oficina Central Diaconía IFD - El Alto");
    set_rendir_bloque(item.bloque || "Bloque B (Auditorio)");
    set_rendir_observaciones(es_pendiente_inicial ? "" : item.observaciones || "");
    set_modal_rendir_abierto(true);
  };

  const manejarRendirTurnoDupla = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item_para_rendir) return;

    const cant = parseInt(rendir_raciones, 10);
    const costo_t_raw = parseFloat(rendir_costo_total.replace(",", "."));
    if (!rendir_menu.trim()) {
      toast.error("Menú requerido", {
        description: "Describe el menú o alimento preparado/adquirido para este viernes.",
      });
      return;
    }
    if (!Number.isFinite(cant) || cant < 1) {
      toast.error("Cantidad de raciones inválida", {
        description: "Ingresa una cantidad entera mayor o igual a 1.",
      });
      return;
    }
    if (!Number.isFinite(costo_t_raw) || costo_t_raw <= 0) {
      toast.error("Costo total inválido", {
        description: "Ingresa el monto total real gastado mayor a Bs 0.00.",
      });
      return;
    }

    const costo_t = Number(costo_t_raw.toFixed(2));
    try {
      set_enviando_rendicion(true);
      await clienteApi.patch(`/api/refrigerios/${item_para_rendir.id}/rendir`, {
        descripcion: rendir_menu.trim(),
        cantidad_raciones: cant,
        costo_total_bs: costo_t,
        sede_nombre: rendir_sede,
        bloque: rendir_bloque,
        observaciones: rendir_observaciones.trim() || undefined,
      });

      set_modal_rendir_abierto(false);
      set_item_para_rendir(null);
      toast.success("Rendición registrada exitosamente", {
        description: `Se registró el descargo de la dupla por Bs ${costo_t.toFixed(2)} para reembolso al 100%.`,
      });
      await invalidar();
    } catch (error) {
      toast.error("No se pudo registrar la rendición", {
        description:
          error instanceof Error
            ? error.message
            : "Solo los becarios de la dupla designada pueden rendir este viernes.",
      });
    } finally {
      set_enviando_rendicion(false);
    }
  };

  // Guardar designación de dupla (flujo normal) o registro excepcional por administración
  const manejarGuardarRefrigerio = async (e: React.FormEvent) => {
    e.preventDefault();

    if (nuevo_encargado_1 === nuevo_encargado_2) {
      toast.error("Selecciona dos becarios distintos", {
        id: "refrigerio-dupla-repetida",
        description: "La dupla encargada debe estar conformada por dos personas diferentes.",
      });
      return;
    }

    const enc_1_id = mapa_becario_ids[nuevo_encargado_1];
    const enc_2_id = mapa_becario_ids[nuevo_encargado_2];

    if (modo_admin_modal === "designar") {
      if (!enc_1_id || !enc_2_id) {
        toast.error("No se pudo identificar el ID de la dupla seleccionada", {
          description: "Recarga la página para sincronizar el padrón de becarios.",
        });
        return;
      }

      try {
        await clienteApi.post("/api/refrigerios/designar-dupla", {
          fecha: nueva_fecha,
          becario_encargado_1_id: enc_1_id,
          becario_encargado_2_id: enc_2_id,
          descripcion: nuevo_evento.trim() || undefined,
          sede: [nueva_sede, nuevo_bloque].filter(Boolean).join(" - "),
          observaciones: nuevas_observaciones.trim() || undefined,
          cantidad_raciones: raciones_calculadas > 0 ? raciones_calculadas : undefined,
        });

        resetearFormularioRefrigerio();
        set_modo_admin_modal("designar");
        set_modal_nuevo_abierto(false);
        toast.success(`Dupla designada para el ${nueva_fecha}.`, {
          description: `Solo ${nuevo_encargado_1} y ${nuevo_encargado_2} podrán registrar y rendir este refrigerio.`,
        });
        await invalidar();
      } catch (error) {
        toast.error("No se pudo designar la dupla del refrigerio", {
          description: error instanceof Error ? error.message : "Intente nuevamente.",
        });
      }
      return;
    }

    const cant = parseInt(nueva_cantidad, 10);
    const costo_t_raw = parseFloat(nuevo_costo_total.replace(",", "."));
    if (!Number.isFinite(cant) || cant < 1) {
      toast.error("Cantidad de raciones inválida", {
        id: "refrigerio-cantidad-invalida",
        description: "Ingrese una cantidad entera mayor o igual a 1.",
      });
      return;
    }
    if (!Number.isFinite(costo_t_raw) || costo_t_raw <= 0) {
      toast.error("Costo total inválido", {
        id: "refrigerio-costo-invalido",
        description: "Ingrese un monto total gastado mayor a Bs 0.00.",
      });
      return;
    }

    const costo_t = Number(costo_t_raw.toFixed(2));
    const precio_u = Number((costo_t / cant).toFixed(2));
    const presupuesto_ref = Number((cant * COSTO_OFICIAL_RACION_BS).toFixed(2));
    const evento_final = nuevo_evento.trim() || "Escuela de Líderes (Viernes Formativo)";

    try {
      await clienteApi.post("/api/refrigerios", {
        fecha: nueva_fecha,
        descripcion: evento_final,
        cantidad_raciones: cant,
        costo_unitario_bs: precio_u,
        costo_total_bs: costo_t,
        presupuesto_referencial_bs: presupuesto_ref,
        responsable_entrega: nuevo_responsable_entrega.trim() || "Coordinación General BUMAND",
        observaciones: nuevas_observaciones.trim() || undefined,
        sede_nombre: nueva_sede,
        bloque: nuevo_bloque,
        becario_encargado_1_id: enc_1_id,
        becario_encargado_2_id: enc_2_id,
        becario_encargado_1_nombre: nuevo_encargado_1,
        becario_encargado_2_nombre: nuevo_encargado_2,
        becario_nombre: `${nuevo_encargado_1} y ${nuevo_encargado_2}`,
        estado_reposicion: "rendido_pendiente",
      });

      resetearFormularioRefrigerio();
      set_modo_admin_modal("designar");
      set_modal_nuevo_abierto(false);
      toast.success(`Rendición directa registrada para ${cant} raciones.`, {
        description: `Atribuido a la dupla: ${nuevo_encargado_1} y ${nuevo_encargado_2}. Costo total: Bs ${costo_t.toFixed(2)}.`,
      });
      await invalidar();
    } catch (error) {
      toast.error("No se pudo registrar el refrigerio en base de datos", {
        description: error instanceof Error ? error.message : "Intente nuevamente.",
      });
    }
  };

  // Flujo de 2 pasos: Nivel 1 - Revisado por Supervisor
  const manejarRevisarSupervisor = async (item: RegistroRacionRefrigerio) => {
    const nombre_revisor = usuario?.nombre || "Mentor Diaconía";
    const fecha_actual = obtenerHoyLaPaz();

    try {
      await clienteApi.patch(`/api/refrigerios/${item.id}/revisar-supervisor`, {
        supervisor_nombre: nombre_revisor,
      });
    } catch {
      // Fallback local
    }

    set_registros((prev) =>
      prev.map((r) =>
        r.id === item.id
          ? {
              ...r,
              estado_reposicion: "revisado_supervisor",
              supervisor_revisor: nombre_revisor,
              fecha_revision_supervisor: fecha_actual,
            }
          : r
      )
    );

    toast.success("Planilla marcada como Revisada por Mentor", {
      description: `Se validó el descargo de insumos de ${item.becario_encargado}. Listo para aprobación de Administración.`,
    });
  };

  // Flujo de 2 pasos: Nivel 2 - Abrir modal de devolución 100% por Administración
  const abrirModalAprobarAdministracion = (item: RegistroRacionRefrigerio) => {
    set_item_para_devolucion(item);
    // Seleccionar por defecto al primer becario o al que más gastó
    set_becario_receptor_elegido(item.becario_encargado_1);
    set_modal_devolucion_abierto(true);
  };

  const confirmarAprobacionDevolucion100 = async () => {
    if (!item_para_devolucion || !becario_receptor_elegido) {
      toast.error("Debes seleccionar a cuál de los dos becarios se le entrega la devolución del 100%.");
      return;
    }

    const receptor_id =
      becario_receptor_elegido === item_para_devolucion.becario_encargado_1
        ? item_para_devolucion.becario_encargado_1_id || mapa_becario_ids[becario_receptor_elegido]
        : item_para_devolucion.becario_encargado_2_id || mapa_becario_ids[becario_receptor_elegido];

    if (!receptor_id) {
      toast.error("No se pudo resolver el ID del becario receptor.");
      return;
    }

    const nombre_admin = usuario?.nombre || "Administración Central";
    const fecha_actual = obtenerHoyLaPaz();

    try {
      await clienteApi.patch(
        `/api/refrigerios/${item_para_devolucion.id}/aprobar-administracion`,
        {
          becario_receptor_devolucion_id: receptor_id,
          becario_receptor_devolucion_nombre: becario_receptor_elegido,
          administrador_nombre: nombre_admin,
        }
      );
    } catch (error) {
      toast.error("No se pudo aprobar la devolución en base de datos", {
        description: error instanceof Error ? error.message : "Intente nuevamente.",
      });
      return;
    }

    set_registros((prev) =>
      prev.map((r) =>
        r.id === item_para_devolucion.id
          ? {
              ...r,
              estado_reposicion: "aprobado_administracion",
              porcentaje_devolucion: 100,
              monto_devolucion_bs: r.costo_total_bs,
              becario_receptor_devolucion_nombre: becario_receptor_elegido,
              fecha_devolucion: fecha_actual,
              administrador_revisor: nombre_admin,
              fecha_aprobacion_admin: fecha_actual,
            }
          : r
      )
    );

    set_modal_devolucion_abierto(false);
    toast.success("¡Devolución del 100% Aprobada y Desembolsada!", {
      description: `Monto total de Bs ${item_para_devolucion.costo_total_bs.toFixed(2)} reembolsado al 100% a: ${becario_receptor_elegido}.`,
    });
    set_item_para_devolucion(null);
    await invalidar();
  };

  // Descarga del PDF oficial real con resiliencia
  const manejarDescargarPlanillaPdf = async (reg: RegistroRacionRefrigerio) => {
    try {
      set_descargando_pdf_id(reg.id);
      toast.info("Generando Reporte Oficial de Refrigerio en PDF...", {
        description: `Procesando descargo del ${reg.fecha}.`,
      });

      await descargarPdfConResiliencia(
        `/api/pdf/refrigerios/${reg.id}`,
        `Reporte_Refrigerio_${reg.id}_${reg.fecha}.pdf`,
        "refrigerios",
        { becario_id: reg.id, fecha_inicio: reg.fecha, fecha_fin: reg.fecha }
      );

      toast.success("Reporte de Refrigerio en PDF descargado exitosamente");
    } catch {
      toast.error("No se pudo generar el PDF de refrigerio", {
        description: "Ocurrió un problema al procesar el archivo.",
      });
    } finally {
      set_descargando_pdf_id(null);
    }
  };

  // Extracción de Reporte PDF por Intervalo de Fechas para Auditoría con resiliencia
  const manejarDescargarPdfAuditoria = async () => {
    try {
      set_descargando_pdf_auditoria(true);
      toast.info("Extrayendo Reporte para Contabilidad de Refrigerios en PDF...", {
        description: `Intervalo: Desde ${fecha_inicio_auditoria} hasta ${fecha_fin_auditoria}.`,
      });

      const endpoint = `/api/pdf/refrigerios?fecha_inicio=${fecha_inicio_auditoria}&fecha_fin=${fecha_fin_auditoria}`;
      const nombre_archivo = `Reporte_Refrigerios_Contabilidad_${fecha_inicio_auditoria}_al_${fecha_fin_auditoria}.pdf`;

      await descargarPdfConResiliencia(endpoint, nombre_archivo, "auditoria", {
        modulo: "refrigerios",
        fecha_inicio: fecha_inicio_auditoria,
        fecha_fin: fecha_fin_auditoria,
      });

      toast.success("Reporte para Contabilidad de Refrigerios descargado exitosamente");
    } catch {
      toast.error("Error al extraer reporte PDF para Contabilidad de refrigerios", {
        description: "Ocurrió un problema al procesar el documento.",
      });
    } finally {
      set_descargando_pdf_auditoria(false);
    }
  };

  const manejarEliminarRegistro = (item: RegistroRacionRefrigerio) => {
    confirmarEliminacionRegistro({
      titulo: "¿Eliminar registro de refrigerio?",
      descripcion: `¿Está seguro de eliminar el registro de raciones de "${item.evento_o_jornada}" del ${item.fecha}? Se eliminará permanentemente de la base de datos y de la aplicación móvil.`,
      nombre_item: `${item.evento_o_jornada} (${item.fecha})`,
      onConfirmar: async () => {
        try {
          await clienteApi.delete(`/api/refrigerios/${item.id}`);
          set_registros((prev) => prev.filter((r) => r.id !== item.id));
          await invalidar();
          toast.success("Registro de refrigerio eliminado de la base de datos y APK");
        } catch (error) {
          toast.error("No se pudo eliminar el registro de refrigerio", {
            description:
              error instanceof Error
                ? error.message
                : "Verifica tus permisos de Administrador/Supervisor.",
          });
        }
      },
    });
  };

  // Detectar si el becario autenticado es uno de los 2 encargados asignados en algún viernes activo
  const coincideBecario = (r: RegistroRacionRefrigerio) => {
    if (!usuario) return false;
    const id_becario_usuario = usuario.becario_id ? Number(usuario.becario_id) : null;
    if (id_becario_usuario) {
      if (
        Number(r.becario_encargado_1_id) === id_becario_usuario ||
        Number(r.becario_encargado_2_id) === id_becario_usuario ||
        Number(r.becario_id) === id_becario_usuario
      ) {
        return true;
      }
    }
    const nombre_u = usuario.nombre?.trim().toLowerCase();
    return (
      Boolean(nombre_u) &&
      (r.becario_encargado_1.trim().toLowerCase() === nombre_u ||
        r.becario_encargado_2.trim().toLowerCase() === nombre_u)
    );
  };

  const mis_turnos_becario = es_becario ? registros.filter(coincideBecario) : [];
  const estados_prioridad = ["sorteado_programado", "rendido_pendiente", "revisado_supervisor"];
  const refrigerio_vigente =
    estados_prioridad
      .map((estado) => mis_turnos_becario.find((r) => r.estado_reposicion === estado))
      .find(Boolean) ?? mis_turnos_becario[0];

  const es_encargado_este_viernes = Boolean(es_becario && refrigerio_vigente);

  const es_encargado_uno = (() => {
    if (!refrigerio_vigente || !usuario) return true;
    const id_becario_usuario = usuario.becario_id ? Number(usuario.becario_id) : null;
    if (id_becario_usuario && refrigerio_vigente.becario_encargado_1_id) {
      return Number(refrigerio_vigente.becario_encargado_1_id) === id_becario_usuario;
    }
    return (
      refrigerio_vigente.becario_encargado_1.trim().toLowerCase() ===
      usuario.nombre?.trim().toLowerCase()
    );
  })();

  const companero_dupla = refrigerio_vigente
    ? es_encargado_uno
      ? refrigerio_vigente.becario_encargado_2 || "Compañero Asignado"
      : refrigerio_vigente.becario_encargado_1 || "Compañero Asignado"
    : "Compañero Asignado";

  // Métricas dinámicas desde base de datos
  const total_raciones = registros.reduce((acc, r) => acc + r.cantidad_raciones, 0);
  const costo_total_acumulado = registros.reduce((acc, r) => acc + r.costo_total_bs, 0);
  const costo_promedio_por_racion =
    total_raciones > 0 ? costo_total_acumulado / total_raciones : COSTO_OFICIAL_RACION_BS;
  const raciones_pendientes = registros.filter(
    (r) =>
      r.estado_reposicion === "pendiente" ||
      r.estado_reposicion === "rendido_pendiente" ||
      r.estado_reposicion === "sorteado_programado"
  ).length;
  const [fondo_multas_aplicado, set_fondo_multas_aplicado] = useState<number>(0);

  useEffect(() => {
    clienteApi
      .get<{ total_multas_bs?: number; multas_recaudadas_bs?: number }>("/dashboard/estadisticas")
      .then((res) => {
        if (res) {
          const monto = res.multas_recaudadas_bs ?? res.total_multas_bs ?? 0;
          set_fondo_multas_aplicado(Number(monto) || 0);
        }
      })
      .catch(() => {
        set_fondo_multas_aplicado(0);
      });
  }, []);

  const registros_filtrados = registros.filter(
    (r) =>
      r.evento_o_jornada.toLowerCase().includes(busqueda.toLowerCase()) ||
      r.sede_nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      r.responsable_entrega.toLowerCase().includes(busqueda.toLowerCase()) ||
      r.becario_encargado.toLowerCase().includes(busqueda.toLowerCase()) ||
      r.becario_encargado_1.toLowerCase().includes(busqueda.toLowerCase()) ||
      r.becario_encargado_2.toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* ============================================================== */}
      {/* BANNER DESTACADO SI EL USUARIO ES UNO DE LOS 2 ENCARGADOS      */}
      {/* ============================================================== */}
      {es_encargado_este_viernes && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#035683] via-[#007BBE] to-[#00808E] p-6 text-white shadow-md border border-[#00ABBD]/30">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-[#FFB600] text-xs font-bold font-mono">
                <Sparkles className="w-3.5 h-3.5" />
                <span>TU TURNO EN LA DUPLA DEL VIERNES</span>
              </div>
              <h3 className="text-xl font-bold font-display tracking-tight text-white">
                ¡Eres el encargado del refrigerio de este viernes junto a {companero_dupla}!
              </h3>
              <p className="text-xs text-white/90 leading-relaxed">
                El presupuesto institucional referencial es de <strong>Bs 5.00 por ración</strong> ({cantidad_raciones_base} raciones × Bs 5.00 = <strong>Bs {(cantidad_raciones_base * COSTO_OFICIAL_RACION_BS).toFixed(2)}</strong>), con su respectiva <strong>devolución íntegra al 100%</strong> según el gasto real rendido.
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {refrigerio_vigente && refrigerio_vigente.estado_reposicion !== "aprobado_administracion" && (
                <Button
                  onClick={() => abrirModalRendirTurno(refrigerio_vigente)}
                  className="bg-[#FFB600] hover:bg-[#FFB600]/90 text-[#035683] font-bold text-xs h-10 px-4 rounded-xl shadow-sm gap-2 cursor-pointer"
                >
                  <ChefHat className="w-4 h-4 text-[#035683]" />
                  <span>
                    {refrigerio_vigente.estado_reposicion === "sorteado_programado"
                      ? "Registrar Raciones de Refrigerio"
                      : "Actualizar mi Rendición"}
                  </span>
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* CABECERA PRINCIPAL Y ACCIONES DEL MÓDULO                       */}
      {/* ============================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-[#E5E7EB] shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Utensils className="w-5 h-5 text-[#035683]" />
            <h2 className="text-xl font-bold font-display text-[#035683]">
              Control y Liquidación de Refrigerios Institucionales
            </h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Gestión de duplas de los viernes, asignación de raciones y devolución íntegra al 100%.
          </p>
        </div>

        {(es_admin || es_supervisor) && (
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Botón: Designar Dupla / Gestión de Turno */}
            <Dialog
              open={modal_nuevo_abierto}
              onOpenChange={(abierto) => {
                if (!abierto) {
                  intentarCerrarModalRefrigerio();
                } else {
                  set_modal_nuevo_abierto(true);
                }
              }}
            >
              <DialogTrigger asChild>
                <div>
                  <BotonJuicy variante="primario" tamaño="md">
                    <Plus className="w-4 h-4" />
                    <span>Designar Dupla del Viernes</span>
                  </BotonJuicy>
                </div>
              </DialogTrigger>

              <DialogContent
                showCloseButton={false}
                className="sm:max-w-[620px] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-white border border-[#E5E7EB] rounded-2xl shadow-2xl"
              >
                <DialogHeader
                  showCloseButton={false}
                  className="p-5 pb-3 border-b border-[#E5E7EB] bg-[#F8F9FA] flex flex-row items-center justify-between"
                >
                  <div>
                    <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
                      <Utensils className="w-5 h-5 text-[#00ABBD]" />
                      <span>
                        {modo_admin_modal === "designar"
                          ? "Designar Dupla del Viernes"
                          : "Registro Directo por Contingencia"}
                      </span>
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                      {modo_admin_modal === "designar"
                        ? "Asigna la dupla encargada del viernes para que solo ellos registren su refrigerio en la app."
                        : "Registro excepcional atribuido automáticamente a la dupla seleccionada."}
                    </DialogDescription>
                  </div>
                  {/* Botón X de cierre solicitado por el usuario */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={intentarCerrarModalRefrigerio}
                    className="h-8 w-8 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-200 cursor-pointer"
                    aria-label="Cerrar modal"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </DialogHeader>

                <form onSubmit={manejarGuardarRefrigerio} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                  <DialogBody className="p-5 space-y-4 overflow-y-auto flex-1 min-h-0 bg-white">
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => set_modo_admin_modal("designar")}
                        className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          modo_admin_modal === "designar"
                            ? "bg-white text-[#035683] shadow-xs"
                            : "text-slate-600 hover:text-[#035683]"
                        }`}
                      >
                        Designar Dupla (Recomendado)
                      </button>
                      <button
                        type="button"
                        onClick={() => set_modo_admin_modal("contingencia")}
                        className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          modo_admin_modal === "contingencia"
                            ? "bg-white text-[#035683] shadow-xs"
                            : "text-slate-600 hover:text-[#035683]"
                        }`}
                      >
                        Registro Directo (Contingencia)
                      </button>
                    </div>

                    {/* Recuadro informativo */}
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                      <span className="font-bold flex items-center gap-1 text-[#035683]">
                        <Coins className="w-3.5 h-3.5 text-[#FFB600]" />
                        Presupuesto Referencial: Bs {COSTO_OFICIAL_RACION_BS.toFixed(2)} por persona ({raciones_calculadas} raciones × Bs {COSTO_OFICIAL_RACION_BS.toFixed(2)} = Bs {presupuesto_oficial_calculado.toFixed(2)})
                      </span>
                      <p className="text-[11px] text-slate-600">
                        {modo_admin_modal === "designar"
                          ? "Al designar a los dos becarios, únicamente ellos verán el turno activo y podrán registrar su menú e insumos desde la web o la app móvil. Administración no figura como registrante."
                          : "El registro queda atribuido directamente a los dos becarios de la dupla para su control contable y reembolso del 100%."}
                      </p>
                    </div>

                    {/* Fila 1: Fecha de Entrega (Viernes) y Evento o Jornada Vinculada */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">Fecha de Entrega (Viernes)</Label>
                      <SeleccionadorFecha
                        valorString={nueva_fecha}
                        alCambiarString={(val) => set_nueva_fecha(val)}
                        className="h-9 text-xs border-[#E5E7EB]"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">Evento o Jornada Vinculada</Label>
                      <Input
                        placeholder="Ej. Escuela de Líderes (Viernes Formativo)"
                        value={nuevo_evento}
                        onChange={(e) => set_nuevo_evento(e.target.value)}
                        required
                        className="h-9 text-xs border-[#E5E7EB]"
                      />
                    </div>
                  </div>

                  {/* Fila 2: Dupla de Becarios Encargados del Viernes */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#035683]">
                      <Users className="w-4 h-4 text-[#00ABBD]" />
                      <span>Dupla de Becarios Encargados del Viernes</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold text-slate-600">Becario Encargado 1</Label>
                        <Select
                          value={nuevo_encargado_1}
                          onValueChange={(val) => val && set_nuevo_encargado_1(val)}
                        >
                          <SelectTrigger className="h-9 text-xs border-[#E5E7EB] bg-white">
                            <SelectValue placeholder="Encargado 1" />
                          </SelectTrigger>
                          <SelectContent className="max-h-56">
                            {lista_becarios.map((b) => (
                              <SelectItem key={b} value={b}>
                                {b}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold text-slate-600">Becario Encargado 2</Label>
                        <Select
                          value={nuevo_encargado_2}
                          onValueChange={(val) => val && set_nuevo_encargado_2(val)}
                        >
                          <SelectTrigger className="h-9 text-xs border-[#E5E7EB] bg-white">
                            <SelectValue placeholder="Encargado 2" />
                          </SelectTrigger>
                          <SelectContent className="max-h-56">
                            {lista_becarios.map((b) => (
                              <SelectItem key={b} value={b}>
                                {b}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  {/* Fila 3: Cantidad de Raciones y Costo Total (solo en registro de contingencia) */}
                  {modo_admin_modal === "contingencia" && (
                  <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#035683]">Cálculo de Raciones y Costo Unitario</span>
                      <Badge variant="outline" className="text-[10px] border-[#00ABBD]/40 text-[#00808E] bg-[#00ABBD]/10 rounded-full">
                        Unitario calculado automático
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="space-y-1">
                        <Label htmlFor="refrigerio-cantidad" className="text-xs font-semibold text-[#035683]">
                          Cantidad de Raciones
                        </Label>
                        <Input
                          id="refrigerio-cantidad"
                          type="number"
                          min={1}
                          step={1}
                          value={nueva_cantidad}
                          onChange={(e) => manejarCambioCantidad(e.target.value)}
                          required
                          className="h-9 text-xs font-mono border-[#E5E7EB] bg-white rounded-xl"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="refrigerio-costo-total" className="text-xs font-semibold text-[#035683]">
                          Costo Total (Bs)
                        </Label>
                        <Input
                          id="refrigerio-costo-total"
                          type="number"
                          step="0.01"
                          min={0.01}
                          value={nuevo_costo_total}
                          onChange={(e) => manejarCambioCostoTotal(e.target.value)}
                          required
                          className="h-9 text-xs font-mono font-bold text-[#035683] border-[#E5E7EB] bg-white rounded-xl"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold text-[#035683]">
                          Costo Unitario (Bs)
                        </Label>
                        <div className="h-9 px-3 rounded-xl bg-white border border-[#00ABBD]/40 flex items-center justify-between">
                          <span className="font-mono font-bold text-[#007BBE] text-xs">
                            Bs {costo_unitario_calculado.toFixed(2)}
                          </span>
                          <span className="text-[10px] text-muted-foreground">Auto</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  )}

                  {/* Fila 4: Sede Institucional y Bloque */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">Sede Institucional</Label>
                      <Select value={nueva_sede} onValueChange={(val) => val && set_nueva_sede(val)}>
                        <SelectTrigger className="h-9 text-xs border-[#E5E7EB]">
                          <SelectValue placeholder="Oficina Central El Alto" />
                        </SelectTrigger>
                        <SelectContent>
                          {(sedes_bd.length > 0
                            ? sedes_bd
                            : ["Oficina Central Diaconía IFD - El Alto"]
                          ).map((nombre_sede) => (
                            <SelectItem key={nombre_sede} value={nombre_sede}>
                              {nombre_sede}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">Bloque</Label>
                      <Select value={nuevo_bloque} onValueChange={(val) => val && set_nuevo_bloque(val)}>
                        <SelectTrigger className="h-9 text-xs border-[#E5E7EB]">
                          <SelectValue placeholder="Bloque A (Administración)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Bloque A (Administración)">Bloque A (Administración)</SelectItem>
                          <SelectItem value="Bloque B (Auditorio)">Bloque B (Auditorio)</SelectItem>
                          <SelectItem value="Bloque Único">Bloque Único</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Fila 5: Supervisor / Responsable de Entrega */}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Mentor / Responsable de Entrega</Label>
                    <Input
                      placeholder="Coordinación General BUMAND"
                      value={nuevo_responsable_entrega}
                      onChange={(e) => set_nuevo_responsable_entrega(e.target.value)}
                      className="h-9 text-xs border-[#E5E7EB]"
                    />
                  </div>

                  {/* Fila 6: Observaciones / Menú Detallado */}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Observaciones / Menú Detallado</Label>
                    <Textarea
                      placeholder="Detalle de los alimentos entregados a los becarios..."
                      value={nuevas_observaciones}
                      onChange={(e) => set_nuevas_observaciones(e.target.value)}
                      rows={3}
                      className="text-xs border-[#E5E7EB] rounded-xl resize-none"
                    />
                  </div>
                </DialogBody>

                <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA] flex justify-end gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={intentarCerrarModalRefrigerio}
                    className="rounded-xl text-xs h-9"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    className="bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl text-xs h-9 shadow-sm cursor-pointer"
                  >
                    {modo_admin_modal === "designar" ? "Confirmar Designación de Dupla" : "Guardar Rendición"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* BARRA DE AUDITORÍA: INTERVALO DE FECHAS Y EXTRACCIÓN PDF       */}
      {/* ============================================================== */}
      {(es_admin || es_supervisor) && (
        <>
          <div className="p-4 bg-white rounded-2xl border border-[#E5E7EB] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#00ABBD]" />
                <span className="text-xs font-bold text-[#035683] uppercase tracking-wider">
                  Contabilidad de Refrigerios:
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground font-medium">Desde:</span>
                <SeleccionadorFecha
                  valorString={fecha_inicio_auditoria}
                  alCambiarString={(val) => set_fecha_inicio_auditoria(val)}
                  className="h-8 text-xs border-[#E5E7EB] w-36"
                />
                <span className="text-[11px] text-muted-foreground font-medium">Hasta:</span>
                <SeleccionadorFecha
                  valorString={fecha_fin_auditoria}
                  alCambiarString={(val) => set_fecha_fin_auditoria(val)}
                  className="h-8 text-xs border-[#E5E7EB] w-36"
                />
              </div>
            </div>

            <Button
              size="sm"
              disabled={descargando_pdf_auditoria}
              onClick={manejarDescargarPdfAuditoria}
              className="h-9 px-3.5 bg-[#035683] hover:bg-[#035683]/90 text-white font-bold text-xs rounded-xl shadow-xs gap-1.5 shrink-0"
            >
              {descargando_pdf_auditoria ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FFB600]" />
              ) : (
                <Printer className="w-3.5 h-3.5 text-[#FFB600]" />
              )}
              <span>Extraer Reporte PDF para Contabilidad</span>
            </Button>
          </div>

          <SelectorPlanillaDonacion
            tipo_disponible="refrigerio"
            fecha_inicio={fecha_inicio_auditoria}
            fecha_fin={fecha_fin_auditoria}
            al_cambiar_fechas={(ini, fin) => {
              set_fecha_inicio_auditoria(ini);
              set_fecha_fin_auditoria(fin);
            }}
            mostrar_selector_periodo={false}
            titulo="Planilla Donación Refrigerio BUMAN-D"
            subtitulo="Emite la planilla oficial para Contabilidad (Sin firma de becarios) o Archivo del Área (Con firma de becarios) con las fechas activas y los 2 firmantes."
            etiqueta_insignia="PLANILLA OFICIAL · REFRIGERIOS"
          />
        </>
      )}

      {/* ============================================================== */}
      {/* TARJETAS DE MÉTRICAS EJECUTIVAS DE REFRIGERIOS                 */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <TarjetaSpotlight
          color_luz="rgba(23, 180, 196, 0.15)"
          className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs space-y-2"
        >
          <span className="text-[11px] font-mono font-bold uppercase text-muted-foreground block">
            Raciones Distribuidas
          </span>
          <div className="text-3xl font-bold font-display text-[#035683]">
            <ContadorRodilloAnimado valor={total_raciones} sufijo=" raciones" />
          </div>
          <p className="text-[11px] text-emerald-600 font-medium">{cantidad_raciones_base} becarios activos por viernes</p>
        </TarjetaSpotlight>

        <TarjetaSpotlight
          color_luz="rgba(6, 58, 107, 0.15)"
          className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs space-y-2"
        >
          <span className="text-[11px] font-mono font-bold uppercase text-muted-foreground block">
            Devolución al 100% Acumulada
          </span>
          <div className="text-3xl font-bold font-display text-[#035683]">
            Bs <ContadorRodilloAnimado valor={Math.round(costo_total_acumulado)} />
          </div>
          <p className="text-[11px] text-muted-foreground">
            Tarifa oficial: Bs {COSTO_OFICIAL_RACION_BS.toFixed(2)} / ración · Promedio calculado: Bs {costo_promedio_por_racion.toFixed(2)}
          </p>
        </TarjetaSpotlight>

        <TarjetaSpotlight
          color_luz="rgba(248, 199, 102, 0.2)"
          className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs space-y-2"
        >
          <span className="text-[11px] font-mono font-bold uppercase text-[#035683] flex items-center gap-1">
            <Coins className="w-3.5 h-3.5 text-[#FFB600]" />
            Aporte de Fondo Multas
          </span>
          <div className="text-3xl font-bold font-display text-[#FFB600]">
            Bs {fondo_multas_aplicado.toFixed(2)}
          </div>
          <p className="text-[11px] text-muted-foreground">Recaudación reinvertida en refrigerios</p>
        </TarjetaSpotlight>

        <TarjetaSpotlight
          color_luz="rgba(226, 105, 75, 0.15)"
          className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs space-y-2"
        >
          <span className="text-[11px] font-mono font-bold uppercase text-muted-foreground block">
            Planillas en Proceso
          </span>
          <div className="text-3xl font-bold font-display text-amber-600">
            <ContadorRodilloAnimado valor={raciones_pendientes} sufijo=" planillas" />
          </div>
          <p className="text-[11px] text-amber-700 font-medium">Revisión o desembolso pendiente</p>
        </TarjetaSpotlight>
      </div>

      {/* ============================================================== */}
      {/* BARRA DE FILTRO Y BÚSQUEDA                                     */}
      {/* ============================================================== */}
      <div className="p-4 bg-white rounded-2xl border border-[#E5E7EB] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por dupla, jornada o sede..."
            value={busqueda}
            onChange={(e) => set_busqueda(e.target.value)}
            className="pl-9 text-xs rounded-xl border-[#E5E7EB] h-10 bg-slate-50/50"
          />
        </div>
        <Badge variant="outline" className="text-xs font-mono border-[#00ABBD] text-[#035683]">
          {registros_filtrados.length} Registros de Viernes
        </Badge>
      </div>

      {/* ============================================================== */}
      {/* TABLA PRINCIPAL DE REGISTROS DE REFRIGERIO                     */}
      {/* ============================================================== */}
      <Card className="border-[#E5E7EB] shadow-sm bg-white rounded-2xl overflow-hidden">
        <CardHeader className="bg-slate-50/60 p-5 border-b border-[#E5E7EB]/60">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-bold text-[#035683]">
              Historial de Raciones, Duplas y Devolución del 100%
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-[#E5E7EB]/50">
            {registros_filtrados.length === 0 && (
              <div className="p-8 text-center space-y-2">
                <Users className="w-8 h-8 mx-auto text-[#00ABBD]/70" />
                <p className="text-sm font-bold text-[#035683]">
                  {es_becario
                    ? "Aún no tienes turnos asignados en Refrigerios"
                    : "No se encontraron registros de refrigerios"}
                </p>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  {es_becario
                    ? "Solo los dos becarios de la dupla designada para un viernes pueden visualizar y registrar el refrigerio correspondiente a su turno."
                    : "Designa una dupla de becarios para habilitar el registro de raciones del próximo viernes."}
                </p>
              </div>
            )}
            {registros_filtrados.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#035683]/10 text-[#035683] flex items-center justify-center font-bold text-sm shrink-0">
                    <Coffee className="w-5 h-5 text-[#035683]" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#035683]">
                        {item.evento_o_jornada}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1 font-mono text-[11px]">
                        <Calendar className="w-3 h-3 text-[#00ABBD]" /> {item.fecha}
                      </span>
                      <span>·</span>
                      <span className="flex items-center gap-1 font-medium text-[#1E293B]">
                        <Building className="w-3.5 h-3.5 text-[#035683]" />
                        {item.sede_nombre} ({item.bloque})
                      </span>
                    </div>

                    {/* Dupla Destacada */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="flex items-center gap-1 font-semibold text-[#035683] bg-[#00ABBD]/10 px-2.5 py-1 rounded-lg">
                        <UserCheck className="w-3.5 h-3.5 text-[#00ABBD]" />
                        Dupla Encargada: <strong>{item.becario_encargado_1}</strong> & <strong>{item.becario_encargado_2}</strong>
                      </span>
                    </div>


                    {item.observaciones && (
                      <p className="text-[11px] text-muted-foreground italic">{item.observaciones}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-3.5 border-t lg:border-t-0 pt-3 lg:pt-0 border-gray-100">
                  <div className="text-left sm:text-right space-y-0.5 font-mono">
                    <div className="text-xs font-bold text-[#035683]">
                      {item.cantidad_raciones} raciones x Bs {item.costo_unitario_bs.toFixed(2)}
                    </div>
                    <div className="text-sm font-bold text-[#E2694B]">
                      Gasto 100%: Bs {item.costo_total_bs.toFixed(2)}
                    </div>
                  </div>

                  {/* Estado de Reposición y Devolución 100% */}
                  <div className="min-w-[140px] text-right space-y-1">
                    {item.estado_reposicion === "aprobado_administracion" ? (
                      <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 font-bold text-xs gap-1.5 py-1 px-2.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        <span>100% Devuelto a: {item.becario_receptor_devolucion_nombre || item.becario_encargado_1}</span>
                      </Badge>
                    ) : item.estado_reposicion === "revisado_supervisor" ? (
                      <Badge className="bg-sky-100 text-sky-800 border-sky-300 font-bold text-xs gap-1 py-1 px-2.5">
                        <Check className="w-3.5 h-3.5 text-sky-700" />
                        <span>Revisado por Mentor</span>
                      </Badge>
                    ) : item.estado_reposicion === "sorteado_programado" ? (
                      <Badge className="bg-purple-100 text-purple-800 border-purple-300 font-bold text-xs gap-1 py-1 px-2.5">
                        <Users className="w-3.5 h-3.5 text-purple-700" />
                        <span>Dupla Asignada</span>
                      </Badge>
                    ) : (
                      <Badge className="bg-amber-100 text-amber-800 border-amber-300 font-bold text-xs gap-1 py-1 px-2.5">
                        <Clock className="w-3.5 h-3.5 text-amber-700" />
                        <span>Rendición Pendiente</span>
                      </Badge>
                    )}
                  </div>

                  {/* Acciones de Flujo */}
                  <div className="flex items-center gap-1.5">
                    {/* Botón Flujo: Registrar / Editar Rendición (exclusivo dupla asignada o Admin/Mentor) */}
                    {item.estado_reposicion !== "aprobado_administracion" &&
                      (es_admin || es_supervisor || coincideBecario(item)) && (
                        <Button
                          size="sm"
                          onClick={() => abrirModalRendirTurno(item)}
                          className="h-8 px-2.5 text-xs bg-[#007BBE] hover:bg-[#035683] text-white rounded-lg font-bold flex items-center gap-1 shadow-xs cursor-pointer"
                          title="Registrar o actualizar menú, raciones y costo del refrigerio"
                        >
                          <ChefHat className="w-3.5 h-3.5" />
                          <span>
                            {item.estado_reposicion === "sorteado_programado" ? "Rendir Turno" : "Editar"}
                          </span>
                        </Button>
                      )}

                    {/* Botón Flujo: Aprobar Devolución 100% por Administración */}
                    {es_admin &&
                      item.estado_reposicion !== "aprobado_administracion" && (
                        <Button
                          size="sm"
                          onClick={() => abrirModalAprobarAdministracion(item)}
                          className="h-8 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1 shadow-xs cursor-pointer"
                          title="Aprobar y Registrar Devolución 100% de fondos"
                        >
                          <Coins className="w-3.5 h-3.5 text-[#FFB600]" />
                          <span>Aprobar 100%</span>
                        </Button>
                      )}

                    {/* Botón: Ver Planilla */}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => set_planilla_seleccionada(item)}
                      className="h-8 px-2 text-xs border-slate-300 text-slate-700 rounded-lg font-bold flex items-center gap-1"
                      title="Ver Planilla Oficial"
                    >
                      <FileText className="w-3.5 h-3.5" />
                    </Button>

                    {/* Botón: Descargar PDF Real */}
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={descargando_pdf_id === item.id}
                      onClick={() => manejarDescargarPlanillaPdf(item)}
                      className="h-8 px-2 text-xs rounded-lg hover:bg-slate-100 text-[#035683]"
                      title="Descargar Reporte Oficial en PDF"
                    >
                      {descargando_pdf_id === item.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00ABBD]" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                    </Button>

                    {/* Botón: Eliminar */}
                    {(es_admin || es_supervisor) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => manejarEliminarRegistro(item)}
                        className="h-8 px-2 text-xs rounded-lg hover:bg-red-50 text-red-600 hover:text-red-700 cursor-pointer"
                        title="Eliminar Registro de Raciones (Web + APK)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ============================================================== */}
      {/* DIÁLOGO MODAL: RENDICIÓN EXCLUSIVA DE DUPLA DESIGNADA          */}
      {/* ============================================================== */}
      {item_para_rendir && (
        <Dialog open={modal_rendir_abierto} onOpenChange={set_modal_rendir_abierto}>
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-[580px] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-white border border-[#E5E7EB] rounded-2xl shadow-2xl"
          >
            <DialogHeader
              showCloseButton={false}
              className="p-5 pb-3 border-b border-[#E5E7EB] bg-[#F8F9FA]"
            >
              <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
                <ChefHat className="w-5 h-5 text-[#00ABBD]" />
                <span>Registrar Rendición del Turno Asignado</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Completa el menú, raciones y costo real gastado para la dupla del viernes {item_para_rendir.fecha}.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={manejarRendirTurnoDupla} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <DialogBody className="p-5 space-y-4 overflow-y-auto flex-1 min-h-0 bg-white text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#035683] flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#00ABBD]" />
                      Dupla Designada (Bloqueada)
                    </span>
                    <Badge variant="outline" className="text-[10px] font-mono border-[#00ABBD] text-[#035683]">
                      {item_para_rendir.fecha}
                    </Badge>
                  </div>
                  <p className="font-semibold text-slate-800">
                    {item_para_rendir.becario_encargado_1} y {item_para_rendir.becario_encargado_2}
                  </p>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="rendir-menu" className="text-xs font-semibold text-[#035683]">
                    Menú o Refrigerio Preparado / Adquirido
                  </Label>
                  <Input
                    id="rendir-menu"
                    placeholder="Ej. Sándwich de huevo con refresco de linaza"
                    value={rendir_menu}
                    onChange={(e) => set_rendir_menu(e.target.value)}
                    required
                    className="h-9 text-xs border-[#E5E7EB] rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="rendir-raciones" className="text-xs font-semibold text-[#035683]">
                      Cantidad Real de Raciones
                    </Label>
                    <Input
                      id="rendir-raciones"
                      type="number"
                      min={1}
                      step={1}
                      value={rendir_raciones}
                      onChange={(e) => set_rendir_raciones(e.target.value)}
                      required
                      className="h-9 text-xs font-mono border-[#E5E7EB] rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="rendir-costo" className="text-xs font-semibold text-[#035683]">
                      Costo Total Gastado (Bs) — 100% Reembolso
                    </Label>
                    <Input
                      id="rendir-costo"
                      type="number"
                      step="0.01"
                      min={0.01}
                      value={rendir_costo_total}
                      onChange={(e) => set_rendir_costo_total(e.target.value)}
                      required
                      className="h-9 text-xs font-mono font-bold text-[#035683] border-[#E5E7EB] rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Sede Institucional</Label>
                    <Select value={rendir_sede} onValueChange={(val) => val && set_rendir_sede(val)}>
                      <SelectTrigger className="h-9 text-xs border-[#E5E7EB]">
                        <SelectValue placeholder="Selecciona una sede" />
                      </SelectTrigger>
                      <SelectContent>
                        {(sedes_bd.length > 0
                          ? sedes_bd
                          : ["Oficina Central Diaconía IFD - El Alto"]
                        ).map((nombre_sede) => (
                          <SelectItem key={nombre_sede} value={nombre_sede}>
                            {nombre_sede}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Bloque</Label>
                    <Select value={rendir_bloque} onValueChange={(val) => val && set_rendir_bloque(val)}>
                      <SelectTrigger className="h-9 text-xs border-[#E5E7EB]">
                        <SelectValue placeholder="Bloque B (Auditorio)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Bloque A (Administración)">Bloque A (Administración)</SelectItem>
                        <SelectItem value="Bloque B (Auditorio)">Bloque B (Auditorio)</SelectItem>
                        <SelectItem value="Bloque Único">Bloque Único</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="rendir-obs" className="text-xs font-semibold">
                    Detalle de Insumos / Observaciones
                  </Label>
                  <Textarea
                    id="rendir-obs"
                    placeholder="Indica los ingredientes comprados, montos o aclaraciones para reembolso..."
                    value={rendir_observaciones}
                    onChange={(e) => set_rendir_observaciones(e.target.value)}
                    rows={3}
                    className="text-xs border-[#E5E7EB] rounded-xl resize-none"
                  />
                </div>
              </DialogBody>

              <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA] flex justify-end gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => set_modal_rendir_abierto(false)}
                  className="rounded-xl text-xs h-9"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={enviando_rendicion}
                  className="bg-[#035683] hover:bg-[#035683]/90 text-white font-bold rounded-xl text-xs h-9 shadow-sm cursor-pointer"
                >
                  {enviando_rendicion ? "Guardando..." : "Guardar Rendición de Dupla"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* ============================================================== */}
      {/* DIÁLOGO MODAL OBLIGATORIO: APROBACIÓN DEVOLUCIÓN 100%          */}
      {/* ============================================================== */}
      {item_para_devolucion && (
        <Dialog open={modal_devolucion_abierto} onOpenChange={set_modal_devolucion_abierto}>
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-[540px] max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white border-[#E5E7EB] rounded-2xl shadow-2xl"
          >
            <DialogHeader
              showCloseButton={false}
              className="p-5 pb-3 border-b border-[#E5E7EB] bg-gradient-to-r from-emerald-50 to-teal-50"
            >
              <DialogTitle className="text-base font-bold text-emerald-950 flex items-center gap-2">
                <Coins className="w-5 h-5 text-emerald-600" />
                Aprobación de Devolución del 100% (Administración)
              </DialogTitle>
              <CardDescription className="text-xs text-emerald-800">
                Selección obligatoria del becario receptor único para el desembolso total del descargo.
              </CardDescription>
            </DialogHeader>

            <DialogBody className="p-5 space-y-4 overflow-y-auto flex-1 min-h-0 text-xs">
              {/* Resumen Financiero */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#035683]">
                    {item_para_devolucion.evento_o_jornada}
                  </span>
                  <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300 font-mono font-bold">
                    100% REEMBOLSO
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground pt-1 border-t border-slate-200">
                  <div>
                    <span>Fecha: </span>
                    <strong className="text-slate-800">{item_para_devolucion.fecha}</strong>
                  </div>
                  <div>
                    <span>Raciones: </span>
                    <strong className="text-slate-800">{item_para_devolucion.cantidad_raciones} becarios</strong>
                  </div>
                  <div className="col-span-2">
                    <span>Monto Total Rendido (100%): </span>
                    <strong className="text-base text-emerald-700 font-mono">
                      Bs {item_para_devolucion.costo_total_bs.toFixed(2)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Selector Obligatorio del Receptor Único */}
              <div className="space-y-3 p-4 rounded-xl border-2 border-[#00ABBD]/40 bg-[#00ABBD]/5">
                <div className="space-y-1">
                  <Label className="text-xs font-bold text-[#035683] block">
                    ¿A cuál de los 2 becarios encargados se realiza la devolución total (100% — Bs {item_para_devolucion.costo_total_bs.toFixed(2)})?
                  </Label>
                  <p className="text-[11px] text-slate-600">
                    Por normativa institucional, el monto total se transfiere a un único integrante de la dupla, quien luego concilia internamente con su compañero según los gastos realizados.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 pt-1">
                  {/* Opción 1: Encargado 1 */}
                  <label
                    onClick={() => set_becario_receptor_elegido(item_para_devolucion.becario_encargado_1)}
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                      becario_receptor_elegido === item_para_devolucion.becario_encargado_1
                        ? "bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/30"
                        : "bg-white border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          becario_receptor_elegido === item_para_devolucion.becario_encargado_1
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-slate-300"
                        }`}
                      >
                        {becario_receptor_elegido === item_para_devolucion.becario_encargado_1 && (
                          <Check className="w-3 h-3" />
                        )}
                      </div>
                      <div>
                        <span className="font-bold text-slate-800 block">
                          {item_para_devolucion.becario_encargado_1}
                        </span>
                        <span className="text-[10px] text-slate-500">Becario Encargado 1 de la Dupla</span>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px] border-emerald-300 text-emerald-800 font-mono">
                      Receptor 100%
                    </Badge>
                  </label>

                  {/* Opción 2: Encargado 2 */}
                  <label
                    onClick={() => set_becario_receptor_elegido(item_para_devolucion.becario_encargado_2)}
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                      becario_receptor_elegido === item_para_devolucion.becario_encargado_2
                        ? "bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/30"
                        : "bg-white border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          becario_receptor_elegido === item_para_devolucion.becario_encargado_2
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-slate-300"
                        }`}
                      >
                        {becario_receptor_elegido === item_para_devolucion.becario_encargado_2 && (
                          <Check className="w-3 h-3" />
                        )}
                      </div>
                      <div>
                        <span className="font-bold text-slate-800 block">
                          {item_para_devolucion.becario_encargado_2}
                        </span>
                        <span className="text-[10px] text-slate-500">Becario Encargado 2 de la Dupla</span>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px] border-emerald-300 text-emerald-800 font-mono">
                      Receptor 100%
                    </Badge>
                  </label>
                </div>
              </div>
            </DialogBody>

            <DialogFooter className="p-4 px-6 border-t border-[#E5E7EB] bg-[#F8F9FA] flex justify-end gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => set_modal_devolucion_abierto(false)}
                className="rounded-xl text-xs h-9"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={confirmarAprobacionDevolucion100}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs h-9 gap-1.5 shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>Confirmar Desembolso al 100%</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* ============================================================== */}
      {/* DIÁLOGO MODAL: VISOR DE PLANILLA OFICIAL DE REPOSICIÓN         */}
      {/* ============================================================== */}
      {planilla_seleccionada && (
        <Dialog
          open={Boolean(planilla_seleccionada)}
          onOpenChange={(abierto) => !abierto && set_planilla_seleccionada(null)}
        >
          <DialogContent
            showCloseButton={false}
            className="max-w-xl rounded-2xl p-0 overflow-hidden bg-white border border-[#E5E7EB] shadow-2xl"
          >
            <DialogHeader
              showCloseButton={false}
              className="p-5 pb-3 border-b border-[#E5E7EB] bg-[#F8F9FA]"
            >
              <DialogTitle className="text-base font-bold text-[#035683] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                Planilla Oficial de Refrigerios y Devolución 100%
              </DialogTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Documento de contabilidad diaconal emitido para reintegro íntegro de fondos.
              </CardDescription>
            </DialogHeader>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-4 bg-slate-50 border border-[#E5E7EB] rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#035683]">
                    {planilla_seleccionada.evento_o_jornada}
                  </span>
                  <Badge className="font-mono text-[10px] bg-[#035683] text-white">
                    REP-{planilla_seleccionada.id.toString().slice(-4)}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-muted-foreground pt-1 border-t border-slate-200">
                  <div>
                    <span className="text-slate-500 block">Fecha del Viernes:</span>
                    <strong className="text-slate-800">{planilla_seleccionada.fecha}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Dupla Encargada:</span>
                    <strong className="text-[#035683]">
                      {planilla_seleccionada.becario_encargado_1} & {planilla_seleccionada.becario_encargado_2}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Sede y Bloque:</span>
                    <strong className="text-slate-800">
                      {planilla_seleccionada.sede_nombre} ({planilla_seleccionada.bloque})
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Raciones Entregadas:</span>
                    <strong className="text-slate-800">
                      {planilla_seleccionada.cantidad_raciones} becarios
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Costo Unitario:</span>
                    <strong className="text-slate-800">
                      Bs {planilla_seleccionada.costo_unitario_bs.toFixed(2)}
                    </strong>
                  </div>
                </div>
              </div>


              {/* Tarjeta de Importe Total al 100% */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-[#035683] to-[#00808E] text-white flex items-center justify-between">
                <div>
                  <span className="text-[11px] uppercase font-mono text-[#FFB600] block font-bold">
                    Devolución Íntegra al 100%
                  </span>
                  <span className="text-2xl font-bold font-display text-white">
                    Bs {planilla_seleccionada.costo_total_bs.toFixed(2)}
                  </span>
                </div>
                <div className="text-right text-xs text-white/90">
                  {planilla_seleccionada.becario_receptor_devolucion_nombre ? (
                    <div>
                      <p className="text-[10px] text-white/70">100% Desembolsado a:</p>
                      <p className="font-bold text-[#FFB600]">
                        {planilla_seleccionada.becario_receptor_devolucion_nombre}
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-[10px] text-white/70">Estado:</p>
                      <p className="font-bold text-amber-300">Pendiente de Desembolso</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <DialogFooter className="p-4 border-t border-[#E5E7EB] bg-[#F8F9FA] flex justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => set_planilla_seleccionada(null)}
                className="rounded-xl text-xs"
              >
                Cerrar
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => manejarDescargarPlanillaPdf(planilla_seleccionada)}
                  className="rounded-xl text-xs bg-[#035683] hover:bg-[#035683]/90 text-white font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Descargar PDF Oficial
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Diálogo de Confirmación Institucional */}
      {DialogoConfirmacionInstitucional}
    </div>
  );
}
