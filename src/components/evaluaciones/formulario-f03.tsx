"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Printer,
  UserCheck,
  FileText,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Building2,
  Save,
  Loader2,
  Award,
  Upload,
  Eye,
  Stamp,
  RotateCcw,
  AlertTriangle,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { clienteApi } from "@/lib/cliente-api";
import { usarAutenticacion } from "@/contextos/autenticacion-contexto";
import { esAdministradorAutenticado } from "@/lib/filtro-mentor";
import {
  descargarPdfFormularioF03DesdeDatos,
} from "@/lib/generador-pdf-cliente";
import {
  DocumentoFirmadoF03Metadata,
  subirDocumentoFirmadoF03,
} from "@/servicios/evaluaciones.servicio";
import { BotonesAccionEvaluacion } from "./botones-accion-evaluacion";
import { useConfirmacionDialogo } from "@/hooks/useConfirmacionDialogo";

import {
  ModalVisorArchivoEstandar,
  useVisorArchivoEstandar,
} from "@/components/comunes/visor-archivo-estandar";

export interface PropiedadesFormularioF03 {
  becario_id?: number;
  evaluacion_id?: number | null;
  periodo_id?: number;
  becario_ci?: string;
  nombre_becario_inicial?: string;
  iglesia_actual?: string;
  pastor_actual?: string;
  celular_actual?: string;
  datos_f03?: Record<string, unknown> | null;
  puntaje_inicial?: number | null;
  solo_lectura?: boolean;
  modo_revision_admin?: boolean;
  es_becario?: boolean;
  estado_actual?: string;
  convalidado_actual?: boolean;
  archivo_pdf_inicial?: string | null;
  documento_firmado_inicial?: DocumentoFirmadoF03Metadata | null;
  catalogo_iglesias?: Array<{
    id: number | string;
    nombre: string;
    pastor_nombre?: string;
    pastor_telefono?: string;
    pastor_correo?: string;
    direccion?: string;
  }>;
  alGuardar?: (resultado: {
    becario_id: number;
    puntaje: number;
    estado: string;
    convalidado?: boolean;
    pastor_nombre?: string;
    iglesia_nombre?: string;
    pastor_celular?: string;
    campos_formulario?: Record<string, unknown>;
    archivo_pdf?: string | null;
    documento_firmado?: DocumentoFirmadoF03Metadata | null;
  }) => void;
  alSubirDocumentoFirmado?: (documento: DocumentoFirmadoF03Metadata) => void;
  alEliminarDocumentoFirmado?: (becario_id: number) => void;
  alReiniciarF03?: (becario_id: number) => void;
  alEnviarExito?: () => void;
  alCerrar?: () => void;
  alCancelar?: () => void;
}

export type FormularioF03Props = PropiedadesFormularioF03;

/**
 * @component FormularioF03
 * @description Formulario ministerial F-03 del Pastor de la congregación con sus 3 secciones
 * canónicas completas (Datos pastor/iglesia, Preguntas 1 a 13 con pills y textareas, Declaración jurada
 * con C.I., calificación oficial sobre 20 puntos y exportación a PDF oficial convalidado).
 */
export function FormularioF03({
  becario_id,
  evaluacion_id,
  periodo_id,
  becario_ci,
  nombre_becario_inicial = "",
  iglesia_actual,
  pastor_actual,
  celular_actual,
  datos_f03,
  puntaje_inicial,
  solo_lectura = false,
  modo_revision_admin = false,
  es_becario = false,
  estado_actual,
  convalidado_actual,
  archivo_pdf_inicial,
  documento_firmado_inicial,
  catalogo_iglesias,
  alGuardar,
  alSubirDocumentoFirmado,
  alEliminarDocumentoFirmado,
  alReiniciarF03,
  alEnviarExito,
  alCerrar,
  alCancelar,
}: PropiedadesFormularioF03) {
  const { usuario } = usarAutenticacion();
  const es_admin = esAdministradorAutenticado(usuario) && !es_becario;

  const [cargando_pdf, set_cargando_pdf] = useState(false);
  const [guardando, set_guardando] = useState(false);
  const [observando_f03, set_observando_f03] = useState(false);
  const [mostrando_panel_observacion, set_mostrando_panel_observacion] = useState(false);
  const [motivo_observacion, set_motivo_observacion] = useState(
    (datos_f03?.observacion_administracion as string) || ""
  );
  const [observacion_vigente, set_observacion_vigente] = useState(
    (datos_f03?.observacion_administracion as string) || ""
  );
  const [subiendo_firmado, set_subiendo_firmado] = useState(false);
  const [confirmacion_eliminacion_f03, set_confirmacion_eliminacion_f03] = useState<
    "documento_firmado" | "reiniciar_f03" | null
  >(null);
  const [eliminando_f03, set_eliminando_f03] = useState(false);
  const [revirtiendo_aprobacion, set_revirtiendo_aprobacion] = useState(false);
  const {
    confirmarAccionInstitucional,
    DialogoConfirmacionInstitucional,
  } = useConfirmacionDialogo();
  const [periodo_id_remoto, set_periodo_id_remoto] = useState<number | undefined>(periodo_id);
  const [tiene_registro_f03_remoto, set_tiene_registro_f03_remoto] = useState<boolean>(
    Boolean(
      evaluacion_id ||
        (estado_actual && estado_actual !== "pendiente") ||
        documento_firmado_inicial?.url ||
        archivo_pdf_inicial ||
        (datos_f03 && Object.keys(datos_f03).length > 0)
    )
  );
  const [error_formulario, set_error_formulario] = useState<string | null>(null);
  const [iglesias_cargadas, set_iglesias_cargadas] = useState<
    Array<{
      id: number | string;
      nombre: string;
      pastor_nombre?: string;
      pastor_telefono?: string;
      pastor_correo?: string;
      direccion?: string;
    }>
  >(catalogo_iglesias || []);
  const [estado_remoto, set_estado_remoto] = useState<string | undefined>(estado_actual);
  const [documento_firmado, set_documento_firmado] =
    useState<DocumentoFirmadoF03Metadata | null>(
      documento_firmado_inicial ||
        (archivo_pdf_inicial
          ? {
              url: archivo_pdf_inicial,
              nombre: archivo_pdf_inicial.split("/").pop() || "Formulario_F03_Firmado.pdf",
            }
          : null)
    );
  const input_archivo_ref = useRef<HTMLInputElement | null>(null);

  const estado_efectivo = estado_remoto || estado_actual || "pendiente";
  const esta_convalidado_f03 =
    Boolean(convalidado_actual) ||
    estado_efectivo === "completado" ||
    estado_efectivo === "completada" ||
    estado_efectivo === "aprobado" ||
    estado_efectivo === "aprobada";
  const becario_ya_envio_digital =
    es_becario &&
    (esta_convalidado_f03 ||
      estado_efectivo === "en_revision" ||
      estado_efectivo === "en_revision_administracion" ||
      estado_efectivo === "en_revision_supervisor");

  const respuestas_bloqueadas = Boolean(
    solo_lectura || modo_revision_admin || becario_ya_envio_digital
  );
  const puede_calificar = !es_becario && (!solo_lectura || Boolean(modo_revision_admin));
  const puede_subir_firmado = !(es_becario && esta_convalidado_f03);
  const periodo_id_efectivo = periodo_id ?? periodo_id_remoto;
  const tiene_registro_f03 = Boolean(
    tiene_registro_f03_remoto ||
      evaluacion_id ||
      documento_firmado?.url ||
      (estado_efectivo && estado_efectivo !== "pendiente")
  );

  const lista_iglesias =
    catalogo_iglesias && catalogo_iglesias.length > 0
      ? catalogo_iglesias
      : iglesias_cargadas;

  // Sección I: Datos Pastor e Iglesia con soporte de Catálogo Institucional
  const visor_archivo = useVisorArchivoEstandar();
  const [origen_datos_iglesia, set_origen_datos_iglesia] = useState<"catalogo" | "manual">("catalogo");
  const [iglesia_seleccionada_id, set_iglesia_seleccionada_id] = useState<string>(
    lista_iglesias[0]?.id !== undefined ? String(lista_iglesias[0].id) : ""
  );

  const [pastor_nombre, set_pastor_nombre] = useState(
    pastor_actual || (datos_f03?.pastor_nombre as string) || (lista_iglesias[0] as any)?.pastor_nombre || ""
  );
  const [pastor_correo, set_pastor_correo] = useState(
    (datos_f03?.pastor_correo as string) || (lista_iglesias[0] as any)?.pastor_correo || ""
  );
  const [pastor_celular, set_pastor_celular] = useState(
    celular_actual || (datos_f03?.pastor_celular as string) || (lista_iglesias[0] as any)?.pastor_telefono || ""
  );
  const [iglesia_nombre, set_iglesia_nombre] = useState(
    iglesia_actual || (datos_f03?.iglesia_nombre as string) || lista_iglesias[0]?.nombre || ""
  );
  const [iglesia_direccion, set_iglesia_direccion] = useState(
    (datos_f03?.iglesia_direccion as string) || (lista_iglesias[0] as any)?.direccion || ""
  );
  const [lider_nombre, set_lider_nombre] = useState((datos_f03?.lider_nombre as string) || "");
  const [lider_cargo, set_lider_cargo] = useState((datos_f03?.lider_cargo as string) || "");

  // Calificación Módulo 1 (Sobre 20 puntos)
  const [puntaje_f03, set_puntaje_f03] = useState<number>(
    puntaje_inicial !== undefined && puntaje_inicial !== null
      ? Number(puntaje_inicial)
      : datos_f03?.puntaje_f03 !== undefined && datos_f03?.puntaje_f03 !== null
      ? Number(datos_f03.puntaje_f03)
      : 0
  );

  // Sección II: Preguntas 1 a 13
  const [becario_nombre, set_becario_nombre] = useState(nombre_becario_inicial);
  const [frecuencia_asistencia, set_frecuencia_asistencia] = useState(
    (datos_f03?.frecuencia_asistencia as string) ||
      (datos_f03?.frecuencia as string) ||
      (datos_f03?.p5_puntualidad as string) ||
      ""
  );
  const [demuestra_compromiso, set_demuestra_compromiso] = useState(
    (datos_f03?.demuestra_compromiso as string) ||
      (datos_f03?.compromiso as string) ||
      (datos_f03?.p7_actitud as string) ||
      ""
  );
  const [ocupa_cargo, set_ocupa_cargo] = useState(
    (datos_f03?.ocupa_cargo as string) ||
      (datos_f03?.cargo_iglesia === "Sí" || datos_f03?.cargo_iglesia === "No"
        ? (datos_f03.cargo_iglesia as string)
        : "")
  );
  const [cargo_actual, set_cargo_actual] = useState(
    (datos_f03?.cargo_actual as string) ||
      (datos_f03?.cargo_2025 as string) ||
      (datos_f03?.p4_actividades as string) ||
      ""
  );
  const [cumplimiento_cargos, set_cumplimiento_cargos] = useState(
    (datos_f03?.cumplimiento_cargos as string) ||
      (datos_f03?.cumplimiento as string) ||
      ""
  );

  const [pregunta_conviccion, set_pregunta_conviccion] = useState(
    (datos_f03?.conviccion_llamado as string) || (datos_f03?.p1_conviccion as string) || ""
  );
  const [pregunta_ejemplo, set_pregunta_ejemplo] = useState(
    (datos_f03?.ejemplo_congregacion as string) || (datos_f03?.p2_ejemplo as string) || ""
  );
  const [pregunta_capacitaciones, set_pregunta_capacitaciones] = useState(
    (datos_f03?.compromiso_capacitaciones as string) || (datos_f03?.p3_capacitaciones as string) || ""
  );
  const [pregunta_testimonio, set_pregunta_testimonio] = useState(
    (datos_f03?.testimonio_cristiano as string) || (datos_f03?.p8_testimonio as string) || ""
  );
  const [pregunta_relacion, set_pregunta_relacion] = useState(
    (datos_f03?.relacion_miembros as string) || (datos_f03?.p9_relacion_miembros as string) || ""
  );
  const [pregunta_nuevos_lideres, set_pregunta_nuevos_lideres] = useState(
    (datos_f03?.desarrollo_nuevos_lideres as string) || (datos_f03?.p6_liderazgo as string) || ""
  );
  const [pregunta_fortalezas, set_pregunta_fortalezas] = useState(
    (datos_f03?.fortalezas as string) || (datos_f03?.p10_fortalezas as string) || ""
  );
  const [pregunta_debilidades, set_pregunta_debilidades] = useState(
    (datos_f03?.debilidades as string) || (datos_f03?.p11_debilidades as string) || (datos_f03?.p12_aspectos_mejorar as string) || ""
  );
  const [pregunta_opinion, set_pregunta_opinion] = useState(
    (datos_f03?.opinion_general as string) || (datos_f03?.p13_recomendacion as string) || ""
  );

  // Sección III: Declaración Jurada
  const [declara_nombre, set_declara_nombre] = useState(
    (datos_f03?.declara_nombre as string) || pastor_actual || (lista_iglesias[0] as any)?.pastor_nombre || ""
  );
  const [declara_ci, set_declara_ci] = useState(
    (datos_f03?.declara_ci as string) || (datos_f03?.declaracion_ci as string) || ""
  );
  const [declara_aceptada, set_declara_aceptada] = useState(
    datos_f03?.declara_aceptada !== undefined || datos_f03?.declara_conforme !== undefined
      ? Boolean(datos_f03.declara_aceptada ?? datos_f03.declara_conforme)
      : false
  );

  // Sincronizar dinámicamente cuando cambian las props iniciales o datos_f03 del becario seleccionado
  useEffect(() => {
    if (nombre_becario_inicial) set_becario_nombre(nombre_becario_inicial);
    if (iglesia_actual) set_iglesia_nombre(iglesia_actual);
    if (pastor_actual) {
      set_pastor_nombre(pastor_actual);
      set_declara_nombre(pastor_actual);
    }
    if (celular_actual) set_pastor_celular(celular_actual);
    if (puntaje_inicial !== undefined && puntaje_inicial !== null) {
      set_puntaje_f03(Number(puntaje_inicial));
    }

    if (datos_f03) {
      if (datos_f03.pastor_nombre) set_pastor_nombre(String(datos_f03.pastor_nombre));
      if (datos_f03.pastor_correo) set_pastor_correo(String(datos_f03.pastor_correo));
      if (datos_f03.pastor_celular) set_pastor_celular(String(datos_f03.pastor_celular));
      if (datos_f03.iglesia_nombre) set_iglesia_nombre(String(datos_f03.iglesia_nombre));
      if (datos_f03.iglesia_direccion) set_iglesia_direccion(String(datos_f03.iglesia_direccion));
      if (datos_f03.lider_nombre) set_lider_nombre(String(datos_f03.lider_nombre));
      if (datos_f03.lider_cargo) set_lider_cargo(String(datos_f03.lider_cargo));

      if (datos_f03.frecuencia_asistencia || datos_f03.frecuencia || datos_f03.p5_puntualidad) {
        set_frecuencia_asistencia(
          String(datos_f03.frecuencia_asistencia || datos_f03.frecuencia || datos_f03.p5_puntualidad)
        );
      }
      if (datos_f03.demuestra_compromiso || datos_f03.compromiso || datos_f03.p7_actitud) {
        set_demuestra_compromiso(
          String(datos_f03.demuestra_compromiso || datos_f03.compromiso || datos_f03.p7_actitud)
        );
      }
      if (datos_f03.ocupa_cargo !== undefined) {
        set_ocupa_cargo(String(datos_f03.ocupa_cargo));
      } else if (datos_f03.cargo_iglesia === "Sí" || datos_f03.cargo_iglesia === "No") {
        set_ocupa_cargo(String(datos_f03.cargo_iglesia));
      }
      if (datos_f03.cargo_actual || datos_f03.cargo_2025 || datos_f03.p4_actividades) {
        set_cargo_actual(String(datos_f03.cargo_actual || datos_f03.cargo_2025 || datos_f03.p4_actividades));
      }
      if (datos_f03.cumplimiento_cargos || datos_f03.cumplimiento) {
        set_cumplimiento_cargos(String(datos_f03.cumplimiento_cargos || datos_f03.cumplimiento));
      }

      set_pregunta_conviccion(
        String(datos_f03.conviccion_llamado || datos_f03.p1_conviccion || "")
      );
      set_pregunta_ejemplo(
        String(datos_f03.ejemplo_congregacion || datos_f03.p2_ejemplo || "")
      );
      set_pregunta_capacitaciones(
        String(datos_f03.compromiso_capacitaciones || datos_f03.p3_capacitaciones || "")
      );
      set_pregunta_testimonio(
        String(datos_f03.testimonio_cristiano || datos_f03.p8_testimonio || "")
      );
      set_pregunta_relacion(
        String(datos_f03.relacion_miembros || datos_f03.p9_relacion_miembros || "")
      );
      set_pregunta_nuevos_lideres(
        String(datos_f03.desarrollo_nuevos_lideres || datos_f03.p6_liderazgo || "")
      );
      set_pregunta_fortalezas(
        String(datos_f03.fortalezas || datos_f03.p10_fortalezas || "")
      );
      set_pregunta_debilidades(
        String(datos_f03.debilidades || datos_f03.p11_debilidades || datos_f03.p12_aspectos_mejorar || "")
      );
      set_pregunta_opinion(
        String(datos_f03.opinion_general || datos_f03.p13_recomendacion || "")
      );

      if (datos_f03.declara_nombre) set_declara_nombre(String(datos_f03.declara_nombre));
      if (datos_f03.declara_ci || datos_f03.declaracion_ci) {
        set_declara_ci(String(datos_f03.declara_ci || datos_f03.declaracion_ci));
      }
      if (datos_f03.declara_aceptada !== undefined || datos_f03.declara_conforme !== undefined) {
        set_declara_aceptada(Boolean(datos_f03.declara_aceptada ?? datos_f03.declara_conforme));
      }
      if (datos_f03.puntaje_f03 !== undefined && datos_f03.puntaje_f03 !== null) {
        set_puntaje_f03(Number(datos_f03.puntaje_f03));
      }
      if (datos_f03.observacion_administracion) {
        set_observacion_vigente(String(datos_f03.observacion_administracion));
        set_motivo_observacion(String(datos_f03.observacion_administracion));
      }
      if (datos_f03.documento_firmado_url && !documento_firmado_inicial) {
        set_documento_firmado({
          url: String(datos_f03.documento_firmado_url),
          nombre: String(
            datos_f03.documento_firmado_nombre || "Formulario_F03_Firmado.pdf"
          ),
          mime_type: datos_f03.documento_firmado_mime
            ? String(datos_f03.documento_firmado_mime)
            : undefined,
          tamano: datos_f03.documento_firmado_tamano
            ? String(datos_f03.documento_firmado_tamano)
            : undefined,
          fecha_subida: datos_f03.documento_firmado_fecha
            ? String(datos_f03.documento_firmado_fecha)
            : null,
        });
      }
    } else {
      set_pregunta_conviccion("");
      set_pregunta_ejemplo("");
      set_pregunta_capacitaciones("");
      set_pregunta_testimonio("");
      set_pregunta_relacion("");
      set_pregunta_nuevos_lideres("");
      set_pregunta_fortalezas("");
      set_pregunta_debilidades("");
      set_pregunta_opinion("");
    }
  }, [becario_id, nombre_becario_inicial, iglesia_actual, pastor_actual, celular_actual, puntaje_inicial, datos_f03, documento_firmado_inicial]);

  useEffect(() => {
    if (documento_firmado_inicial) {
      set_documento_firmado(documento_firmado_inicial);
    } else if (archivo_pdf_inicial) {
      set_documento_firmado({
        url: archivo_pdf_inicial,
        nombre: archivo_pdf_inicial.split("/").pop() || "Formulario_F03_Firmado.pdf",
      });
    }
  }, [documento_firmado_inicial, archivo_pdf_inicial]);

  useEffect(() => {
    let activo = true;
    async function cargarContextoF03() {
      if ((!catalogo_iglesias || catalogo_iglesias.length === 0) && es_becario) {
        try {
          const lista = await clienteApi.get<any[]>("/iglesias");
          if (activo && Array.isArray(lista)) {
            set_iglesias_cargadas(lista);
          }
        } catch {
          // Catálogo opcional
        }
      }
      if (becario_id) {
        try {
          const resp = await clienteApi.get<any>(`/evaluaciones/f03/becario/${becario_id}`);
          if (!activo || !resp) return;
          if (resp.estado) set_estado_remoto(String(resp.estado));
          if (resp.periodo_id && Number(resp.periodo_id) > 0) {
            set_periodo_id_remoto(Number(resp.periodo_id));
          }
          if (resp.evaluacion_id) {
            set_tiene_registro_f03_remoto(true);
          }
          if (resp.puntaje !== undefined && resp.puntaje !== null) {
            set_puntaje_f03(Number(resp.puntaje));
          }
          if (resp.observaciones && (resp.estado === "observado" || resp.estado === "observada")) {
            set_observacion_vigente(String(resp.observaciones));
            set_motivo_observacion(String(resp.observaciones));
          }
          if (resp.documento_firmado?.url) {
            set_documento_firmado(resp.documento_firmado);
          } else if (resp.archivo_pdf) {
            set_documento_firmado({
              url: String(resp.archivo_pdf),
              nombre:
                String(resp.archivo_pdf).split("/").pop() ||
                "Formulario_F03_Firmado.pdf",
            });
          }
          const cf = (resp.campos_formulario || {}) as Record<string, unknown>;
          const tiene_datos_remotos = Boolean(resp.evaluacion_id) || Object.keys(cf).length > 0;
          if (resp.pastor_nombre) set_pastor_nombre(String(resp.pastor_nombre));
          if (resp.pastor_correo) set_pastor_correo(String(resp.pastor_correo));
          if (resp.pastor_celular) set_pastor_celular(String(resp.pastor_celular));
          if (resp.iglesia_nombre) set_iglesia_nombre(String(resp.iglesia_nombre));
          if (resp.iglesia_direccion) set_iglesia_direccion(String(resp.iglesia_direccion));
          if (tiene_datos_remotos) {
            if (cf.lider_nombre) set_lider_nombre(String(cf.lider_nombre));
            if (cf.lider_cargo) set_lider_cargo(String(cf.lider_cargo));
            if (cf.frecuencia_asistencia || cf.frecuencia || cf.p5_puntualidad) {
              set_frecuencia_asistencia(
                String(cf.frecuencia_asistencia || cf.frecuencia || cf.p5_puntualidad)
              );
            }
            if (cf.demuestra_compromiso || cf.compromiso || cf.p7_actitud) {
              set_demuestra_compromiso(
                String(cf.demuestra_compromiso || cf.compromiso || cf.p7_actitud)
              );
            }
            if (cf.ocupa_cargo !== undefined && cf.ocupa_cargo !== null && cf.ocupa_cargo !== "") {
              set_ocupa_cargo(String(cf.ocupa_cargo));
            } else if (cf.cargo_iglesia === "Sí" || cf.cargo_iglesia === "No") {
              set_ocupa_cargo(String(cf.cargo_iglesia));
            }
            if (cf.cargo_actual || cf.cargo_2025 || cf.p4_actividades) {
              set_cargo_actual(String(cf.cargo_actual || cf.cargo_2025 || cf.p4_actividades));
            }
            if (cf.cumplimiento_cargos || cf.cumplimiento) {
              set_cumplimiento_cargos(String(cf.cumplimiento_cargos || cf.cumplimiento));
            }
            if (cf.conviccion_llamado || cf.p1_conviccion) {
              set_pregunta_conviccion(String(cf.conviccion_llamado || cf.p1_conviccion));
            }
            if (cf.ejemplo_congregacion || cf.p2_ejemplo) {
              set_pregunta_ejemplo(String(cf.ejemplo_congregacion || cf.p2_ejemplo));
            }
            if (cf.compromiso_capacitaciones || cf.p3_capacitaciones) {
              set_pregunta_capacitaciones(
                String(cf.compromiso_capacitaciones || cf.p3_capacitaciones)
              );
            }
            if (cf.testimonio_cristiano || cf.p8_testimonio) {
              set_pregunta_testimonio(String(cf.testimonio_cristiano || cf.p8_testimonio));
            }
            if (cf.relacion_miembros || cf.p9_relacion_miembros) {
              set_pregunta_relacion(String(cf.relacion_miembros || cf.p9_relacion_miembros));
            }
            if (cf.desarrollo_nuevos_lideres || cf.p6_liderazgo) {
              set_pregunta_nuevos_lideres(
                String(cf.desarrollo_nuevos_lideres || cf.p6_liderazgo)
              );
            }
            if (cf.fortalezas || cf.p10_fortalezas) {
              set_pregunta_fortalezas(String(cf.fortalezas || cf.p10_fortalezas));
            }
            if (cf.debilidades || cf.p11_debilidades || cf.p12_aspectos_mejorar) {
              set_pregunta_debilidades(
                String(cf.debilidades || cf.p11_debilidades || cf.p12_aspectos_mejorar)
              );
            }
            if (cf.opinion_general || cf.p13_recomendacion) {
              set_pregunta_opinion(String(cf.opinion_general || cf.p13_recomendacion));
            }
            if (cf.declara_nombre) set_declara_nombre(String(cf.declara_nombre));
            if (cf.declara_ci || cf.declaracion_ci) {
              set_declara_ci(String(cf.declara_ci || cf.declaracion_ci));
            }
            if (cf.declara_aceptada !== undefined || cf.declara_conforme !== undefined) {
              set_declara_aceptada(Boolean(cf.declara_aceptada ?? cf.declara_conforme));
            }
          }
        } catch {
          // Sin F-03 previo registrado
        }
      }
    }
    cargarContextoF03();
    return () => {
      activo = false;
    };
  }, [becario_id, es_becario]);

  const manejarSeleccionIglesia = (id: string) => {
    set_iglesia_seleccionada_id(id);
    if (id === "manual") {
      set_origen_datos_iglesia("manual");
      return;
    }
    const encontrada = lista_iglesias.find((i) => String(i.id) === id);
    if (encontrada) {
      set_iglesia_nombre(encontrada.nombre);
      const nombreP = (encontrada as any).pastor_nombre || (encontrada as any).pastor || "";
      const correoP = (encontrada as any).pastor_correo || (encontrada as any).pastor_email || "";
      const celP = (encontrada as any).pastor_celular || (encontrada as any).pastor_telefono || (encontrada as any).telefono || "";
      const dirP = (encontrada as any).direccion || "";

      set_pastor_nombre(nombreP);
      set_declara_nombre(nombreP);
      set_pastor_correo(correoP);
      set_pastor_celular(celP);
      set_iglesia_direccion(dirP);
      toast.info(`Datos cargados desde catálogo: ${encontrada.nombre}`);
    }
  };

  const guardarEvaluacionF03 = async (aprobar_directo = true) => {
    if (!pastor_nombre.trim()) {
      set_error_formulario("Debe completar el nombre del pastor evaluador.");
      return;
    }
    if (!declara_aceptada) {
      set_error_formulario("Debe marcar la casilla de declaración jurada antes de guardar.");
      return;
    }

    set_error_formulario(null);
    set_guardando(true);

    const iglesia_resuelta = (iglesia_nombre?.trim() || "Iglesia Evangélica Local").slice(0, 150);
    const pastor_nombre_limpio = pastor_nombre.trim().slice(0, 150);
    const pastor_correo_limpio = (pastor_correo || "").trim().slice(0, 150);
    const pastor_celular_limpio = (pastor_celular || "").trim().slice(0, 30);
    const iglesia_direccion_limpia = (iglesia_direccion || "").trim().slice(0, 255);

    const campos_respuestas = {
      lider_nombre,
      lider_cargo,
      frecuencia_asistencia,
      demuestra_compromiso,
      ocupa_cargo,
      cargo_actual,
      cargo_2025: cargo_actual,
      cumplimiento_cargos,
      conviccion_llamado: pregunta_conviccion,
      ejemplo_congregacion: pregunta_ejemplo,
      compromiso_capacitaciones: pregunta_capacitaciones,
      testimonio_cristiano: pregunta_testimonio,
      relacion_miembros: pregunta_relacion,
      desarrollo_nuevos_lideres: pregunta_nuevos_lideres,
      fortalezas: pregunta_fortalezas,
      debilidades: pregunta_debilidades,
      opinion_general: pregunta_opinion,
      declara_nombre,
      declara_ci,
      declara_aceptada,
      declara_conforme: declara_aceptada,
      convalidado: aprobar_directo,
    };

    const nuevo_estado = aprobar_directo ? "completada" : "en_revision";

    const cuerpo = {
      becario_id: becario_id || 1,
      becario_ci: becario_ci || undefined,
      becario_nombre: becario_nombre || nombre_becario_inicial,
      pastor_nombre: pastor_nombre_limpio,
      pastor_correo: pastor_correo_limpio,
      pastor_celular: pastor_celular_limpio,
      iglesia_nombre: iglesia_resuelta,
      iglesia_direccion: iglesia_direccion_limpia,
      puntaje: Number(puntaje_f03),
      observaciones: pregunta_opinion,
      estado: aprobar_directo ? "completado" : "en_revision",
      convalidado: aprobar_directo,
      campos_formulario: campos_respuestas,
    };

    try {
      const id_becario_destino = becario_id || 1;
      try {
        await clienteApi.post(`/api/evaluaciones/f03/becario/${id_becario_destino}`, cuerpo);
      } catch (error_principal) {
        // Fallback endpoint alternativo (solo ante ruta no encontrada o error de red);
        // errores de validación/autorización del endpoint principal se propagan tal cual.
        const codigo_estado = (error_principal as { codigo_estado?: number })?.codigo_estado ?? 0;
        if (codigo_estado !== 404 && codigo_estado !== 0) {
          throw error_principal;
        }
        try {
          await clienteApi.post(`/api/evaluaciones/${id_becario_destino}/formulario-f03`, cuerpo);
        } catch {
          throw error_principal;
        }
      }

      toast.success(
        aprobar_directo
          ? "Evaluación F-03 aprobada y guardada con éxito"
          : "Revisión de Evaluación F-03 guardada",
        {
          description: aprobar_directo
            ? `Calificación oficial de ${puntaje_f03} / 20 pts convalidada para ${becario_nombre}.`
            : `Puntaje actualizado a ${puntaje_f03} / 20 pts para ${becario_nombre} (En Revisión para aprobar).`,
        }
      );

      if (alGuardar) {
        alGuardar({
          becario_id: becario_id || 1,
          puntaje: Number(puntaje_f03),
          estado: nuevo_estado,
          convalidado: aprobar_directo,
          pastor_nombre: pastor_nombre_limpio,
          iglesia_nombre: iglesia_resuelta,
          pastor_celular: pastor_celular_limpio,
          campos_formulario: campos_respuestas,
          archivo_pdf: documento_firmado?.url || null,
          documento_firmado,
        });
      }
      if (es_becario) {
        set_estado_remoto("en_revision_administracion");
      }
      if (alEnviarExito) alEnviarExito();
    } catch (error) {
      const detalle_error =
        (error as { mensaje?: string; message?: string })?.mensaje ||
        (error as { mensaje?: string; message?: string })?.message ||
        "Error al registrar la evaluación pastoral en el servidor.";
      set_error_formulario(detalle_error);
      toast.error("Error al registrar la evaluación pastoral en el servidor.", {
        description: detalle_error,
      });
    } finally {
      set_guardando(false);
    }
  };

  const observarDevolverF03 = async () => {
    const motivo_limpio = motivo_observacion.trim();
    if (!motivo_limpio) {
      set_error_formulario(
        "Debe ingresar el motivo de observación (ej. falta firma del pastor o sello legible en el PDF) para devolver el F-03."
      );
      return;
    }

    set_error_formulario(null);
    set_observando_f03(true);

    const iglesia_resuelta = (iglesia_nombre?.trim() || "Iglesia Evangélica Local").slice(0, 150);
    const pastor_nombre_limpio = (pastor_nombre || "").trim().slice(0, 150);
    const pastor_correo_limpio = (pastor_correo || "").trim().slice(0, 150);
    const pastor_celular_limpio = (pastor_celular || "").trim().slice(0, 30);
    const iglesia_direccion_limpia = (iglesia_direccion || "").trim().slice(0, 255);

    const campos_respuestas = {
      lider_nombre,
      lider_cargo,
      frecuencia_asistencia,
      demuestra_compromiso,
      ocupa_cargo,
      cargo_actual,
      cargo_2025: cargo_actual,
      cumplimiento_cargos,
      conviccion_llamado: pregunta_conviccion,
      ejemplo_congregacion: pregunta_ejemplo,
      compromiso_capacitaciones: pregunta_capacitaciones,
      testimonio_cristiano: pregunta_testimonio,
      relacion_miembros: pregunta_relacion,
      desarrollo_nuevos_lideres: pregunta_nuevos_lideres,
      fortalezas: pregunta_fortalezas,
      debilidades: pregunta_debilidades,
      opinion_general: pregunta_opinion,
      declara_nombre,
      declara_ci,
      declara_aceptada,
      declara_conforme: declara_aceptada,
      convalidado: false,
      observacion_administracion: motivo_limpio,
    };

    const cuerpo = {
      becario_id: becario_id || 1,
      becario_ci: becario_ci || undefined,
      becario_nombre: becario_nombre || nombre_becario_inicial,
      pastor_nombre: pastor_nombre_limpio || undefined,
      pastor_correo: pastor_correo_limpio || undefined,
      pastor_celular: pastor_celular_limpio || undefined,
      iglesia_nombre: iglesia_resuelta,
      iglesia_direccion: iglesia_direccion_limpia || undefined,
      puntaje: Number(puntaje_f03),
      observaciones: motivo_limpio,
      estado: "observado",
      convalidado: false,
      campos_formulario: campos_respuestas,
    };

    try {
      const id_becario_destino = becario_id || 1;
      try {
        await clienteApi.post(`/api/evaluaciones/f03/becario/${id_becario_destino}`, cuerpo);
      } catch (error_principal) {
        const codigo_estado = (error_principal as { codigo_estado?: number })?.codigo_estado ?? 0;
        if (codigo_estado !== 404 && codigo_estado !== 0) {
          throw error_principal;
        }
        try {
          await clienteApi.post(`/api/evaluaciones/${id_becario_destino}/formulario-f03`, cuerpo);
        } catch {
          throw error_principal;
        }
      }

      set_estado_remoto("observado");
      set_observacion_vigente(motivo_limpio);
      set_mostrando_panel_observacion(false);

      toast.warning("Formulario F-03 observado y devuelto al becario", {
        description: `Se habilitó la corrección y resubida del documento firmado para ${becario_nombre || nombre_becario_inicial}.`,
      });

      if (alGuardar) {
        alGuardar({
          becario_id: becario_id || 1,
          puntaje: Number(puntaje_f03),
          estado: "observado",
          convalidado: false,
          pastor_nombre: pastor_nombre_limpio,
          iglesia_nombre: iglesia_resuelta,
          pastor_celular: pastor_celular_limpio,
          campos_formulario: campos_respuestas,
          archivo_pdf: documento_firmado?.url || null,
          documento_firmado,
        });
      }
      if (alEnviarExito) alEnviarExito();
    } catch (error) {
      const detalle_error =
        (error as { mensaje?: string; message?: string })?.mensaje ||
        (error as { mensaje?: string; message?: string })?.message ||
        "Error al registrar la observación del Formulario F-03 en el servidor.";
      set_error_formulario(detalle_error);
      toast.error("No se pudo observar el Formulario F-03.", {
        description: detalle_error,
      });
    } finally {
      set_observando_f03(false);
    }
  };

  const manejarSubidaDocumentoFirmado = async (
    evento: React.ChangeEvent<HTMLInputElement>
  ) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;

    const nombre_lower = archivo.name.toLowerCase();
    const valido =
      nombre_lower.endsWith(".pdf") ||
      nombre_lower.endsWith(".jpg") ||
      nombre_lower.endsWith(".jpeg") ||
      nombre_lower.endsWith(".png");
    if (!valido) {
      toast.error("Formato no permitido", {
        description: "Solo se aceptan archivos PDF, JPG o PNG del formulario firmado y sellado.",
      });
      return;
    }
    if (archivo.size > 15 * 1024 * 1024) {
      toast.error("Archivo demasiado grande", {
        description: "El archivo no debe superar los 15 MB.",
      });
      return;
    }

    set_subiendo_firmado(true);
    set_error_formulario(null);
    try {
      const resp = await subirDocumentoFirmadoF03(archivo, {
        becario_id: becario_id || undefined,
      });
      set_documento_firmado(resp.documento_firmado);
      if (alSubirDocumentoFirmado) {
        alSubirDocumentoFirmado(resp.documento_firmado);
      }
      toast.success("Formulario F-03 firmado y sellado subido con éxito", {
        description: `Archivo "${resp.documento_firmado.nombre}" vinculado al Módulo 01.`,
      });
    } catch (error) {
      const detalle =
        (error as { mensaje?: string; message?: string })?.mensaje ||
        (error as { mensaje?: string; message?: string })?.message ||
        "No se pudo subir el documento firmado y sellado.";
      set_error_formulario(detalle);
      toast.error("Error al subir documento firmado", { description: detalle });
    } finally {
      set_subiendo_firmado(false);
    }
  };

  const ejecutarConfirmacionEliminacionF03 = async () => {
    if (!confirmacion_eliminacion_f03 || !es_admin || !becario_id) return;
    set_eliminando_f03(true);
    set_error_formulario(null);

    const query_periodo = periodo_id_efectivo ? `?periodo_id=${periodo_id_efectivo}` : "";
    const nombre_estudiante = becario_nombre || nombre_becario_inicial || "el becario";

    try {
      if (confirmacion_eliminacion_f03 === "documento_firmado") {
        await clienteApi.delete(
          `/evaluaciones/f03/becario/${becario_id}/documento-firmado${query_periodo}`
        );

        set_documento_firmado(null);
        if (esta_convalidado_f03) {
          set_estado_remoto("en_revision");
        }
        set_confirmacion_eliminacion_f03(null);

        toast.success("Documento firmado F-03 borrado", {
          description: `Se conservan las respuestas 1–13. ${nombre_estudiante} ya puede volver a subir el archivo firmado y sellado.`,
        });

        if (alEliminarDocumentoFirmado) {
          alEliminarDocumentoFirmado(becario_id);
        } else if (alGuardar) {
          alGuardar({
            becario_id,
            puntaje: Number(puntaje_f03),
            estado: estado_efectivo,
            convalidado: esta_convalidado_f03,
            pastor_nombre,
            iglesia_nombre,
            pastor_celular,
            archivo_pdf: null,
            documento_firmado: null,
          });
        }
        if (alEnviarExito) alEnviarExito();
      } else {
        await clienteApi.delete(`/evaluaciones/f03/becario/${becario_id}${query_periodo}`);

        set_documento_firmado(null);
        set_estado_remoto("pendiente");
        set_puntaje_f03(0);
        set_observacion_vigente("");
        set_motivo_observacion("");
        set_mostrando_panel_observacion(false);
        set_tiene_registro_f03_remoto(false);
        set_frecuencia_asistencia("");
        set_demuestra_compromiso("");
        set_ocupa_cargo("");
        set_cargo_actual("");
        set_cumplimiento_cargos("");
        set_pregunta_conviccion("");
        set_pregunta_ejemplo("");
        set_pregunta_capacitaciones("");
        set_pregunta_testimonio("");
        set_pregunta_relacion("");
        set_pregunta_nuevos_lideres("");
        set_pregunta_fortalezas("");
        set_pregunta_debilidades("");
        set_pregunta_opinion("");
        set_declara_ci("");
        set_declara_aceptada(false);
        set_confirmacion_eliminacion_f03(null);

        toast.success("Evaluación F-03 reiniciada por completo", {
          description: `Se eliminó el envío F-03 y el documento firmado de ${nombre_estudiante}. Ya puede rehacerlo y subirlo desde cero.`,
        });

        if (alReiniciarF03) {
          alReiniciarF03(becario_id);
        } else if (alGuardar) {
          alGuardar({
            becario_id,
            puntaje: 0,
            estado: "pendiente",
            convalidado: false,
            pastor_nombre,
            iglesia_nombre,
            pastor_celular,
            campos_formulario: {},
            archivo_pdf: null,
            documento_firmado: null,
          });
        }
        if (alEnviarExito) alEnviarExito();
      }
    } catch (error) {
      const detalle =
        (error as { mensaje?: string; message?: string })?.mensaje ||
        (error as { mensaje?: string; message?: string })?.message ||
        "No se pudo completar la operación en el servidor.";
      set_error_formulario(detalle);
      toast.error("Error al eliminar en Módulo 01 (F-03)", {
        description: detalle,
      });
    } finally {
      set_eliminando_f03(false);
    }
  };

  const exportarPdfF03 = async () => {
    if (!pastor_nombre.trim()) {
      set_error_formulario("Debe completar el nombre del pastor antes de exportar el PDF.");
      return;
    }

    set_error_formulario(null);
    set_cargando_pdf(true);
    toast.info("Generando copia oficial del Formulario F-03 en PDF...", {
      description: "Incluye tus respuestas y espacio para firma del pastor y sello de la iglesia.",
    });

    const campos_pdf = {
      lider_nombre,
      lider_cargo,
      frecuencia_asistencia,
      demuestra_compromiso,
      ocupa_cargo,
      cargo_actual,
      cargo_2025: cargo_actual,
      cumplimiento_cargos,
      conviccion_llamado: pregunta_conviccion,
      ejemplo_congregacion: pregunta_ejemplo,
      compromiso_capacitaciones: pregunta_capacitaciones,
      testimonio_cristiano: pregunta_testimonio,
      relacion_miembros: pregunta_relacion,
      desarrollo_nuevos_lideres: pregunta_nuevos_lideres,
      fortalezas: pregunta_fortalezas,
      debilidades: pregunta_debilidades,
      opinion_general: pregunta_opinion,
      declara_nombre: declara_nombre || pastor_nombre,
      declara_ci,
      declara_conforme: declara_aceptada,
      declara_aceptada,
    };

    const reactivos_respaldo: Array<[string, string, string, string]> = [
      ["1", "Nombre del becario universitario", becario_nombre || nombre_becario_inicial || "Becario", ""],
      ["2", "Frecuencia de asistencia a la iglesia", frecuencia_asistencia || "Sin responder", ""],
      ["3", "Compromiso con el Señor y la Iglesia", demuestra_compromiso || "Sin responder", ""],
      ["4", "Cargo actual en la iglesia", ocupa_cargo ? `${ocupa_cargo}${cargo_actual ? ` (${cargo_actual})` : ""}` : "Sin responder", ""],
      ["5", "Cumplimiento de cargos", cumplimiento_cargos || "Sin responder", ""],
      ["6", "Convicción al llamado de Dios", pregunta_conviccion || "Sin responder", ""],
      ["7", "Ejemplo en la congregación", pregunta_ejemplo || "Sin responder", ""],
      ["8", "Compromiso con capacitaciones", pregunta_capacitaciones || "Sin responder", ""],
      ["9", "Testimonio cristiano", pregunta_testimonio || "Sin responder", ""],
      ["10", "Relación con líderes y miembros", pregunta_relacion || "Sin responder", ""],
      ["11", "Desarrollo de nuevos líderes", pregunta_nuevos_lideres || "Sin responder", ""],
      ["12", "Fortalezas y debilidades", `Fortalezas: ${pregunta_fortalezas || "-"} | Debilidades: ${pregunta_debilidades || "-"}`, ""],
      ["13", "Opinión general acerca del becario", pregunta_opinion || "Sin responder", ""],
    ];

    try {
      const nombre_limpio = (becario_nombre || nombre_becario_inicial || "Becario").replace(/\s+/g, "_");
      await descargarPdfFormularioF03DesdeDatos(
        {
          becario_id: becario_id || undefined,
          becario_nombre: becario_nombre || nombre_becario_inicial,
          becario_ci: becario_ci || undefined,
          pastor_nombre: pastor_nombre.trim(),
          pastor_correo: pastor_correo.trim(),
          pastor_celular: pastor_celular.trim(),
          iglesia_nombre: iglesia_nombre.trim() || "Iglesia Local",
          iglesia_direccion: iglesia_direccion.trim(),
          lider_nombre: lider_nombre.trim(),
          lider_cargo: lider_cargo.trim(),
          puntaje: puede_calificar ? Number(puntaje_f03) : undefined,
          estado: estado_efectivo,
          observaciones: pregunta_opinion,
          declara_nombre: declara_nombre || pastor_nombre,
          declara_ci,
          declara_conforme: declara_aceptada,
          campos_formulario: campos_pdf,
        },
        `Formulario_F03_${nombre_limpio}.pdf`,
        {
          becario_id: becario_id || 1,
          becario_nombre: becario_nombre || nombre_becario_inicial,
          ci: becario_ci,
          iglesia: iglesia_nombre,
          iglesia_direccion,
          pastor: pastor_nombre,
          pastor_correo,
          pastor_celular,
          lider_nombre,
          lider_cargo,
          puntaje: puntaje_f03,
          estado: estado_efectivo,
          observaciones: pregunta_opinion,
          declara_nombre: declara_nombre || pastor_nombre,
          declara_ci,
          declara_conforme: declara_aceptada,
          reactivos: reactivos_respaldo,
        }
      );

      toast.success("Formulario F-03 exportado en PDF", {
        description:
          "Imprímelo para que tu pastor lo firme y selle en la iglesia, luego súbelo en la Sección IV.",
      });
    } catch (_e) {
      toast.error("No se pudo generar el PDF del Formulario F-03.");
    } finally {
      set_cargando_pdf(false);
    }
  };

  return (
    <Card className="border-[#E5E7EB] shadow-sm bg-white rounded-2xl overflow-hidden max-h-[85vh] flex flex-col">
      <CardHeader className="border-b border-[#E5E7EB] p-4 sm:p-5 pb-4 shrink-0 bg-[#F8F9FA]">
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <div className="min-w-0">
              <CardTitle className="font-display font-bold text-base text-[#035683] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#FFB600] shrink-0" />
                <span>Formulario F-03 · Evaluación Ministerial del Becario</span>
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Escuela de Líderes BUMAND — a certificar por el Pastor de la iglesia local.
              </CardDescription>
            </div>
            <span className="whitespace-nowrap shrink-0 self-start inline-flex items-center gap-1 text-xs font-mono font-bold text-[#035683] bg-[#00ABBD]/10 border border-[#00ABBD]/30 px-3 py-1 rounded-full">
              Nota: {puntaje_f03.toFixed(1)} / 20 pts
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {modo_revision_admin ? (
              <Badge
                variant="outline"
                className="bg-amber-50 text-amber-900 border-amber-300 font-bold text-[10px] inline-flex items-center gap-1 rounded-full"
              >
                <ShieldCheck className="w-3 h-3 text-amber-600 shrink-0" />
                <span>Modo Revisión Administrativa · Respuestas del Becario Protegidas</span>
              </Badge>
            ) : solo_lectura ? (
              <Badge
                variant="outline"
                className="bg-amber-50 text-amber-800 border-amber-300 font-bold text-[10px] rounded-full"
              >
                Modo Consulta · Solo Lectura
              </Badge>
            ) : null}
            <Badge
              variant="outline"
              className="border-[#00ABBD] text-[#035683] font-bold text-[10px] rounded-full whitespace-nowrap"
            >
              Módulo 01 · 20% Oficial
            </Badge>
            {(estado_efectivo === "observado" || estado_efectivo === "observada") && (
              <Badge
                variant="outline"
                className="bg-rose-50 text-rose-700 border-rose-300 font-bold text-[10px] rounded-full inline-flex items-center gap-1 whitespace-nowrap"
              >
                <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                <span>Observado / Devuelto</span>
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="overflow-y-auto p-4 sm:p-5 flex-1 space-y-6">
        {(estado_efectivo === "observado" || estado_efectivo === "observada") && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-2.5 text-xs text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold text-amber-900">
                Formulario F-03 observado por Administración
              </p>
              <p className="text-amber-800 leading-relaxed">
                {observacion_vigente ||
                  "Verifique la firma del pastor, el sello de la iglesia y las respuestas antes de reenviar."}
              </p>
            </div>
          </div>
        )}
        {/* BANNER CALIFICACIÓN MINISTERIAL (SOLO ADMINISTRACIÓN / MENTOR) */}
        {!es_becario && (
          <div className="p-4 bg-gradient-to-r from-[#035683]/10 via-[#00ABBD]/10 to-amber-50 rounded-xl border border-[#00ABBD]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="text-xs font-bold text-[#035683] flex items-center gap-1.5 uppercase tracking-wide">
                <Award className="w-4 h-4 text-[#FFB600]" />
                Calificación Pastoral Asignada (Módulo 1)
              </span>
              <p className="text-[11px] text-muted-foreground">
                Define el puntaje sobre 20.00 puntos que impactará directamente en la Sábana Consolidada Semestral.
              </p>
              <p className="text-[11px] font-semibold text-[#035683]">
                Revise las respuestas de las 13 preguntas (incluyendo preguntas abiertas) y asigne/convalide la calificación sobre 20.00 puntos.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min="0"
                  max="20"
                  step="0.5"
                  value={puntaje_f03}
                  disabled={!puede_calificar}
                  readOnly={!puede_calificar}
                  onChange={(e) => set_puntaje_f03(Math.min(20, Math.max(0, Number(e.target.value) || 0)))}
                  className="w-24 h-9 text-center font-bold text-base text-[#035683] bg-white border-[#00ABBD] rounded-xl disabled:bg-slate-50 disabled:opacity-85"
                />
                <span className="text-xs font-bold text-slate-500">/ 20 pts</span>
              </div>
            </div>
          </div>
        )}

        {/* SECCIÓN I: Datos Pastor e Iglesia con Combobox Institucional */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#035683]" />
              <h4 className="font-display text-xs font-bold text-[#035683] uppercase">
                I. Datos del pastor y de la iglesia local
              </h4>
            </div>

            <div className="flex items-center gap-1.5 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                disabled={respuestas_bloqueadas}
                onClick={() => set_origen_datos_iglesia("catalogo")}
                className={`px-2 py-0.5 text-[11px] font-bold rounded-md transition-all ${
                  origen_datos_iglesia === "catalogo"
                    ? "bg-[#035683] text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                } disabled:opacity-60`}
              >
                Catálogo Institucional ({lista_iglesias.length})
              </button>
              <button
                type="button"
                disabled={respuestas_bloqueadas}
                onClick={() => set_origen_datos_iglesia("manual")}
                className={`px-2 py-0.5 text-[11px] font-bold rounded-md transition-all ${
                  origen_datos_iglesia === "manual"
                    ? "bg-[#035683] text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                } disabled:opacity-60`}
              >
                Texto Libre (Manual)
              </button>
            </div>
          </div>

          {origen_datos_iglesia === "catalogo" && (
            <div className="p-3 bg-[#035683]/5 border border-[#00ABBD]/30 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-[#035683] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#00ABBD]" />
                  Seleccionar Congregación / Sede del Directorio Oficial:
                </Label>
                <Badge variant="outline" className="text-[10px] bg-white border-[#00ABBD] text-[#035683]">
                  Autocompletado Activo
                </Badge>
              </div>
              <Select
                value={String(iglesia_seleccionada_id)}
                disabled={respuestas_bloqueadas}
                onValueChange={(val) => val && manejarSeleccionIglesia(val)}
              >
                <SelectTrigger className="w-full h-9 text-xs font-medium rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-slate-800 disabled:bg-slate-50 disabled:opacity-85">
                  <SelectValue placeholder="Seleccionar congregación o sede" />
                </SelectTrigger>
                <SelectContent className="bg-white border-[#E5E7EB] rounded-xl max-h-72 z-[120]">
                  {lista_iglesias.map((ig) => {
                    const pastor = (ig as any).pastor_nombre || (ig as any).pastor || "";
                    return (
                      <SelectItem key={ig.id} value={String(ig.id)} className="text-xs">
                        {ig.nombre} {pastor ? `· ${pastor}` : ""}
                      </SelectItem>
                    );
                  })}
                  <SelectItem value="manual" className="text-xs">
                    Otra congregación no listada (Ingreso manual)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <Label className="text-xs">Nombre del pastor *</Label>
              <Input
                value={pastor_nombre}
                disabled={respuestas_bloqueadas}
                readOnly={respuestas_bloqueadas}
                onChange={(e) => {
                  set_pastor_nombre(e.target.value);
                  set_declara_nombre(e.target.value);
                }}
                className="h-8 text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800"
              />
            </div>
            <div>
              <Label className="text-xs">Correo del pastor *</Label>
              <Input
                type="email"
                value={pastor_correo}
                disabled={respuestas_bloqueadas}
                readOnly={respuestas_bloqueadas}
                onChange={(e) => set_pastor_correo(e.target.value)}
                className="h-8 text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800"
              />
            </div>
            <div>
              <Label className="text-xs">N.º celular del pastor</Label>
              <Input
                value={pastor_celular}
                disabled={respuestas_bloqueadas}
                readOnly={respuestas_bloqueadas}
                onChange={(e) => set_pastor_celular(e.target.value)}
                className="h-8 text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800"
              />
            </div>
            <div>
              <Label className="text-xs">Nombre de la iglesia</Label>
              <Input
                value={iglesia_nombre}
                disabled={respuestas_bloqueadas}
                readOnly={respuestas_bloqueadas}
                onChange={(e) => set_iglesia_nombre(e.target.value)}
                className="h-8 text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs">Dirección de la iglesia</Label>
              <Input
                value={iglesia_direccion}
                disabled={respuestas_bloqueadas}
                readOnly={respuestas_bloqueadas}
                onChange={(e) => set_iglesia_direccion(e.target.value)}
                className="h-8 text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* SECCIÓN II: Preguntas 1 a 13 */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 pb-1 border-b border-[#E5E7EB]">
            <FileText className="w-4 h-4 text-[#00ABBD]" />
            <h4 className="font-display text-xs font-bold text-[#035683] uppercase">
              II. Referencias acerca del becario universitario
            </h4>
          </div>

          <div>
            <Label className="text-xs">1. Nombre del becario</Label>
            <Input
              value={becario_nombre}
              disabled={respuestas_bloqueadas}
              readOnly={respuestas_bloqueadas}
              onChange={(e) => set_becario_nombre(e.target.value)}
              className="h-8 text-xs border-[#E5E7EB] mt-1 font-semibold text-[#035683] disabled:bg-slate-50 disabled:text-[#035683]"
            />
          </div>

          <div>
            <Label className="text-xs">2. ¿Con qué frecuencia el becario asiste a la iglesia?</Label>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {[
                "Es miembro en plena comunión",
                "Asiste sólo domingos",
                "Viene como visita",
                "No asiste",
              ].map((opc) => (
                <button
                  key={opc}
                  type="button"
                  disabled={respuestas_bloqueadas}
                  onClick={() => set_frecuencia_asistencia(opc)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-all ${
                    frecuencia_asistencia === opc
                      ? "bg-[#00ABBD]/15 border-[#00ABBD] text-[#00808E] font-bold"
                      : "border-[#E5E7EB] bg-white text-slate-700 hover:bg-slate-50"
                  } disabled:opacity-85 disabled:cursor-not-allowed`}
                >
                  {opc}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label className="text-xs">3. ¿Demuestra compromiso en las reuniones?</Label>
            <div className="flex gap-2 mt-1.5">
              {["Sí", "Parcialmente", "No"].map((opc) => (
                <button
                  key={opc}
                  type="button"
                  disabled={respuestas_bloqueadas}
                  onClick={() => set_demuestra_compromiso(opc)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-all ${
                    demuestra_compromiso === opc
                      ? "bg-[#00ABBD]/15 border-[#00ABBD] text-[#00808E] font-bold"
                      : "border-[#E5E7EB] bg-white text-slate-700 hover:bg-slate-50"
                  } disabled:opacity-85 disabled:cursor-not-allowed`}
                >
                  {opc}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label className="text-xs">4. ¿Ocupa algún cargo en la congregación?</Label>
            <div className="flex gap-2 mt-1.5 mb-2">
              {["Sí", "No"].map((opc) => (
                <button
                  key={opc}
                  type="button"
                  disabled={respuestas_bloqueadas}
                  onClick={() => set_ocupa_cargo(opc)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-all ${
                    ocupa_cargo === opc
                      ? "bg-[#00ABBD]/15 border-[#00ABBD] text-[#00808E] font-bold"
                      : "border-[#E5E7EB] bg-white text-slate-700 hover:bg-slate-50"
                  } disabled:opacity-85 disabled:cursor-not-allowed`}
                >
                  {opc}
                </button>
              ))}
            </div>

            {ocupa_cargo === "Sí" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 bg-slate-50 rounded-lg border border-[#E5E7EB]">
                <div>
                  <Label className="text-xs">Cargo actual</Label>
                  <Input
                    value={cargo_actual}
                    disabled={respuestas_bloqueadas}
                    readOnly={respuestas_bloqueadas}
                    onChange={(e) => set_cargo_actual(e.target.value)}
                    className="h-8 text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-100 disabled:text-slate-800"
                  />
                </div>
                <div>
                  <Label className="text-xs">Cumplimiento de cargos</Label>
                  <Input
                    value={cumplimiento_cargos}
                    disabled={respuestas_bloqueadas}
                    readOnly={respuestas_bloqueadas}
                    onChange={(e) => set_cumplimiento_cargos(e.target.value)}
                    className="h-8 text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-100 disabled:text-slate-800"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <Label className="text-xs">5. ¿Cómo describiría su convicción de llamado?</Label>
            <Textarea
              rows={2}
              value={pregunta_conviccion}
              disabled={respuestas_bloqueadas}
              readOnly={respuestas_bloqueadas}
              onChange={(e) => set_pregunta_conviccion(e.target.value)}
              className="text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800 disabled:opacity-90"
            />
          </div>

          <div>
            <Label className="text-xs">6. ¿En qué áreas es ejemplo para la congregación?</Label>
            <Textarea
              rows={2}
              value={pregunta_ejemplo}
              disabled={respuestas_bloqueadas}
              readOnly={respuestas_bloqueadas}
              onChange={(e) => set_pregunta_ejemplo(e.target.value)}
              className="text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800 disabled:opacity-90"
            />
          </div>

          <div>
            <Label className="text-xs">7. ¿Asiste a capacitaciones y estudios bíblicos?</Label>
            <Textarea
              rows={2}
              value={pregunta_capacitaciones}
              disabled={respuestas_bloqueadas}
              readOnly={respuestas_bloqueadas}
              onChange={(e) => set_pregunta_capacitaciones(e.target.value)}
              className="text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800 disabled:opacity-90"
            />
          </div>

          <div>
            <Label className="text-xs">8. Testimonio cristiano dentro y fuera de la iglesia</Label>
            <Textarea
              rows={2}
              value={pregunta_testimonio}
              disabled={respuestas_bloqueadas}
              readOnly={respuestas_bloqueadas}
              onChange={(e) => set_pregunta_testimonio(e.target.value)}
              className="text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800 disabled:opacity-90"
            />
          </div>

          <div>
            <Label className="text-xs">9. Relaciones interpersonales con líderes y miembros</Label>
            <Textarea
              rows={2}
              value={pregunta_relacion}
              disabled={respuestas_bloqueadas}
              readOnly={respuestas_bloqueadas}
              onChange={(e) => set_pregunta_relacion(e.target.value)}
              className="text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800 disabled:opacity-90"
            />
          </div>

          <div>
            <Label className="text-xs">10. ¿Desarrolla o mentorea a nuevos líderes?</Label>
            <Textarea
              rows={2}
              value={pregunta_nuevos_lideres}
              disabled={respuestas_bloqueadas}
              readOnly={respuestas_bloqueadas}
              onChange={(e) => set_pregunta_nuevos_lideres(e.target.value)}
              className="text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800 disabled:opacity-90"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <Label className="text-xs">11. Principales fortalezas</Label>
              <Textarea
                rows={2}
                value={pregunta_fortalezas}
                disabled={respuestas_bloqueadas}
                readOnly={respuestas_bloqueadas}
                onChange={(e) => set_pregunta_fortalezas(e.target.value)}
                className="text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800 disabled:opacity-90"
              />
            </div>
            <div>
              <Label className="text-xs">12. Áreas por mejorar o debilidades</Label>
              <Textarea
                rows={2}
                value={pregunta_debilidades}
                disabled={respuestas_bloqueadas}
                readOnly={respuestas_bloqueadas}
                onChange={(e) => set_pregunta_debilidades(e.target.value)}
                className="text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800 disabled:opacity-90"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">13. Opinión general acerca del becario</Label>
            <Textarea
              rows={2}
              value={pregunta_opinion}
              disabled={respuestas_bloqueadas}
              readOnly={respuestas_bloqueadas}
              onChange={(e) => set_pregunta_opinion(e.target.value)}
              className="text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800 disabled:opacity-90"
            />
          </div>
        </div>

        {/* SECCIÓN III: Declaración Jurada */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2 pb-1 border-b border-[#E5E7EB]">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <h4 className="font-display text-xs font-bold text-[#035683] uppercase">
              III. Declaración
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Nombre del pastor (declaración)</Label>
              <Input
                value={declara_nombre}
                disabled={respuestas_bloqueadas}
                readOnly={respuestas_bloqueadas}
                onChange={(e) => set_declara_nombre(e.target.value)}
                className="h-8 text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800"
              />
            </div>
            <div>
              <Label className="text-xs">C.I. del pastor</Label>
              <Input
                value={declara_ci}
                disabled={respuestas_bloqueadas}
                readOnly={respuestas_bloqueadas}
                onChange={(e) => set_declara_ci(e.target.value)}
                className="h-8 text-xs border-[#E5E7EB] mt-1 disabled:bg-slate-50 disabled:text-slate-800"
              />
            </div>
          </div>

          <div className="flex items-start gap-2 p-2.5 rounded-lg border border-[#E5E7EB] bg-slate-50 text-xs">
            <Checkbox
              id="f03-check"
              checked={declara_aceptada}
              disabled={respuestas_bloqueadas}
              onCheckedChange={(c) => set_declara_aceptada(Boolean(c))}
              className="mt-0.5"
            />
            <Label htmlFor="f03-check" className="text-[11px] leading-tight cursor-pointer">
              Como pastor de la congregación del/la becario, declaro que todos los datos proporcionados son verídicos.
            </Label>
          </div>

          {error_formulario && (
            <div className="p-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error_formulario}</span>
            </div>
          )}
        </div>

        {/* SECCIÓN IV: Documento F-03 Firmado y Sellado por la Iglesia */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2">
              <Stamp className="w-4 h-4 text-[#007BBE]" />
              <h4 className="font-display text-xs font-bold text-[#035683] uppercase">
                IV. Formulario Firmado y Sellado por la Iglesia
              </h4>
            </div>
            {documento_firmado?.url ? (
              <Badge
                variant="outline"
                className="bg-emerald-50 border-emerald-300 text-emerald-800 text-[10px] font-bold rounded-full"
              >
                <CheckCircle2 className="w-3 h-3 mr-1" />
                Firmado y Sellado Adjunto
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="bg-amber-50 border-amber-300 text-amber-800 text-[10px] font-bold rounded-full"
              >
                Pendiente de archivo firmado
              </Badge>
            )}
          </div>

          <div className="p-3.5 rounded-xl border border-[#00ABBD]/30 bg-[#F8FAFC] space-y-3">
            <p className="text-[11px] text-slate-600 leading-relaxed">
              <strong>Flujo institucional:</strong> 1) Llena el formulario y pulsa{" "}
              <span className="font-semibold text-[#035683]">Exportar copia en PDF</span>. 2) Imprímelo
              para que tu pastor lo <strong>firme y selle en la iglesia</strong>. 3) Sube aquí el
              documento firmado y sellado (PDF, JPG o PNG).
            </p>

            {documento_firmado?.url && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-emerald-900 truncate">
                      {documento_firmado.nombre || "Formulario_F03_Firmado.pdf"}
                    </p>
                    <p className="text-[10px] text-emerald-700">
                      {documento_firmado.tamano ? `${documento_firmado.tamano} · ` : ""}
                      {documento_firmado.fecha_subida
                        ? `Subido: ${new Date(documento_firmado.fecha_subida).toLocaleDateString("es-BO")}`
                        : "Documento cargado en el sistema"}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      visor_archivo.abrirVisor({
                        url: documento_firmado.url,
                        titulo: "Formulario Pastoral F-03 Firmado y Sellado",
                        nombre_archivo:
                          documento_firmado.nombre || "Formulario_F03_Firmado.pdf",
                        subtitulo: becario_nombre || nombre_becario_inicial || undefined,
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-bold rounded-xl bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 shrink-0 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Visualizar</span>
                  </Button>

                  {es_admin && becario_id && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={eliminando_f03 || guardando || observando_f03}
                      onClick={() => set_confirmacion_eliminacion_f03("documento_firmado")}
                      title="Borrar únicamente el archivo firmado para que el becario vuelva a subirlo (conserva las respuestas 1–13)"
                      className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-bold rounded-xl bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      <span>Borrar documento firmado</span>
                    </Button>
                  )}
                </div>
              </div>
            )}

            {puede_subir_firmado && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={input_archivo_ref}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  className="hidden"
                  onChange={manejarSubidaDocumentoFirmado}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={subiendo_firmado}
                  onClick={() => input_archivo_ref.current?.click()}
                  className="h-9 px-3.5 text-xs font-bold rounded-xl border-[#007BBE] text-[#035683] hover:bg-[#007BBE]/10 gap-1.5"
                >
                  {subiendo_firmado ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00ABBD]" />
                  ) : (
                    <Upload className="w-3.5 h-3.5 text-[#007BBE]" />
                  )}
                  <span>
                    {subiendo_firmado
                      ? "Subiendo documento..."
                      : documento_firmado?.url
                      ? "Reemplazar formulario firmado y sellado (PDF / foto)"
                      : "Subir formulario firmado y sellado (PDF / foto)"}
                  </span>
                </Button>
              </div>
            )}
          </div>
        </div>
      </CardContent>

      {puede_calificar && modo_revision_admin && mostrando_panel_observacion && (
        <div className="px-4 py-3 border-t border-rose-200 bg-rose-50/70 shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label
              htmlFor="motivo-observacion-f03"
              className="text-xs font-bold text-rose-800 flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              Motivo de Observación / Devolución del Formulario F-03 *
            </Label>
            <button
              type="button"
              onClick={() => set_mostrando_panel_observacion(false)}
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Ocultar
            </button>
          </div>
          <Textarea
            id="motivo-observacion-f03"
            rows={2}
            value={motivo_observacion}
            onChange={(e) => set_motivo_observacion(e.target.value)}
            placeholder="Ej. Falta firma manuscrita del pastor o sello oficial legible de la iglesia en el PDF adjunto."
            className="text-xs bg-white border-rose-200 rounded-xl"
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={observando_f03}
              onClick={() => set_mostrando_panel_observacion(false)}
              className="h-8 px-3 text-xs font-bold rounded-xl border-slate-300 bg-white text-slate-700"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={observando_f03 || guardando}
              onClick={observarDevolverF03}
              className="h-8 px-3.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white gap-1.5 cursor-pointer"
            >
              {observando_f03 ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" />
              )}
              <span>Confirmar Devolución al Becario</span>
            </Button>
          </div>
        </div>
      )}

      <div className="p-3.5 sm:p-4 border-t border-[#E5E7EB] bg-[#F8F9FA] shrink-0 flex flex-wrap items-center justify-between gap-2">
        {(alCancelar || alCerrar) && (
          <Button
            type="button"
            variant="outline"
            onClick={alCancelar || alCerrar}
            className="h-9 sm:h-10 px-3.5 sm:px-4 text-xs font-bold rounded-xl border-slate-300 hover:bg-slate-100 text-[#035683] whitespace-nowrap"
          >
            {solo_lectura && !modo_revision_admin ? "Cerrar Vista F-03" : "Cerrar"}
          </Button>
        )}

        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <Button
            type="button"
            variant="outline"
            disabled={cargando_pdf || guardando || observando_f03}
            onClick={exportarPdfF03}
            className="border-slate-300 hover:bg-slate-100 text-[#035683] font-bold text-xs rounded-xl h-9 sm:h-10 px-3.5 sm:px-4 shadow-xs gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {cargando_pdf ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#00ABBD]" />
            ) : (
              <Printer className="w-4 h-4 text-[#00ABBD]" />
            )}
            <span>Exportar copia en PDF</span>
          </Button>

          {es_becario && (
            <BotonesAccionEvaluacion
              tamano="md"
              mostrar_revisar={false}
              estado={becario_ya_envio_digital ? "completado" : "pendiente"}
              texto_pendiente={guardando ? "Enviando..." : "Enviar Formulario a Recepción"}
              titulo_pendiente="Enviar el Formulario F-03 para revisión de Administración"
              alEjecutarPendiente={() => guardarEvaluacionF03(false)}
              texto_completado="Enviado a Recepción"
              titulo_completado="Formulario F-03 enviado"
              cargando={guardando}
            />
          )}

          {es_admin && modo_revision_admin && tiene_registro_f03 && becario_id && (
            <Button
              type="button"
              variant="outline"
              disabled={guardando || cargando_pdf || observando_f03 || eliminando_f03}
              onClick={() => set_confirmacion_eliminacion_f03("reiniciar_f03")}
              className="h-9 sm:h-10 px-3.5 sm:px-4 border-rose-300 text-rose-700 bg-white hover:bg-rose-50 font-bold rounded-xl text-xs gap-1.5 cursor-pointer whitespace-nowrap"
              title="Eliminar el documento firmado y reiniciar toda la evaluación F-03 para que el becario la llene desde cero"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>Reiniciar F-03</span>
            </Button>
          )}

          {puede_calificar && modo_revision_admin && esta_convalidado_f03 && becario_id && (
            <Button
              type="button"
              variant="outline"
              disabled={guardando || cargando_pdf || observando_f03 || eliminando_f03 || revirtiendo_aprobacion}
              onClick={() => {
                const query_periodo = periodo_id_remoto ? `?periodo_id=${periodo_id_remoto}` : "";
                confirmarAccionInstitucional({
                  titulo: "¿Revertir aprobación del Formulario F-03?",
                  descripcion: `Se revertirá la aprobación de ${becario_nombre || nombre_becario_inicial || "este becario"} y volverá a estado 'En Revisión'. Las respuestas 1–13 y el PDF firmado se conservarán intactos.`,
                  texto_confirmar: "Sí, revertir aprobación",
                  texto_cancelar: "Cancelar",
                  tipo: "advertencia",
                  onConfirmar: async () => {
                    set_revirtiendo_aprobacion(true);
                    try {
                      await clienteApi.patch(
                        `/evaluaciones/f03/becario/${becario_id}/revertir-aprobacion${query_periodo}`,
                        {}
                      );
                      set_estado_remoto("en_revision_administracion");
                      toast.success("Aprobación del Formulario F-03 revertida", {
                        description: "El formulario volvió a estado En Revisión (se conservaron las respuestas y el PDF).",
                      });
                      alGuardar?.({
                        becario_id,
                        puntaje: 0,
                        estado: "en_revision_administracion",
                        convalidado: false,
                        pastor_nombre: pastor_nombre || "",
                        pastor_celular: pastor_celular || "",
                        iglesia_nombre: iglesia_nombre || "",
                        campos_formulario: { convalidado: false },
                      });
                    } catch (error) {
                      const detalle =
                        (error as { mensaje?: string; message?: string })?.mensaje ||
                        (error as { mensaje?: string; message?: string })?.message ||
                        "No se pudo revertir la aprobación del Formulario F-03.";
                      toast.error("Error al revertir aprobación", { description: detalle });
                      throw error;
                    } finally {
                      set_revirtiendo_aprobacion(false);
                    }
                  },
                });
              }}
              className="h-9 sm:h-10 px-3.5 sm:px-4 border-amber-300 text-amber-800 bg-amber-50/70 hover:bg-amber-100 font-bold rounded-xl text-xs gap-1.5 cursor-pointer whitespace-nowrap"
              title="Revertir la aprobación/convalidación sin eliminar respuestas ni el documento firmado"
            >
              {revirtiendo_aprobacion ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700 shrink-0" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              )}
              <span>Revertir Aprobación</span>
            </Button>
          )}

          {puede_calificar && modo_revision_admin && (
            <Button
              type="button"
              variant="outline"
              disabled={guardando || cargando_pdf || observando_f03 || eliminando_f03}
              onClick={() => set_mostrando_panel_observacion((prev) => !prev)}
              className="h-9 sm:h-10 px-3.5 sm:px-4 border-rose-300 text-rose-700 bg-rose-50/70 hover:bg-rose-100 font-bold rounded-xl text-xs gap-1.5 cursor-pointer whitespace-nowrap"
              title="Observar y devolver el Formulario F-03 al becario si falta firma o sello en el PDF adjunto"
            >
              <RotateCcw className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>Observar / Devolver F-03</span>
            </Button>
          )}

          {puede_calificar && modo_revision_admin && (
            <Button
              type="button"
              variant="outline"
              disabled={guardando || cargando_pdf || observando_f03}
              onClick={() => guardarEvaluacionF03(false)}
              className="h-9 sm:h-10 px-3.5 sm:px-4 border-[#035683] text-[#035683] hover:bg-[#035683]/5 font-bold rounded-xl text-xs gap-1.5 cursor-pointer whitespace-nowrap"
              title="Guardar cambios de puntaje como revisión pendiente de aprobación"
            >
              <Save className="w-3.5 h-3.5 text-[#00ABBD] shrink-0" />
              <span>Guardar Revisión</span>
            </Button>
          )}

          {puede_calificar && (() => {
            const esta_convalidado_inicial =
              convalidado_actual !== undefined
                ? Boolean(convalidado_actual)
                : estado_actual === "completada" ||
                  estado_actual === "completado" ||
                  estado_actual === "aprobada" ||
                  estado_actual === "aprobado";
            const puntaje_modificado =
              puntaje_inicial !== undefined &&
              puntaje_inicial !== null &&
              Number(puntaje_f03) !== Number(puntaje_inicial);
            const mostrar_completado =
              esta_convalidado_inicial &&
              !puntaje_modificado &&
              estado_efectivo !== "observado" &&
              estado_efectivo !== "observada";

            const solicitarConfirmacionAprobacion = () => {
              const nota_num = Number(puntaje_f03) || 0;
              confirmarAccionInstitucional({
                titulo: "¿Confirmar aprobación y convalidación del Formulario F-03?",
                descripcion: `Se convalidará oficialmente el Formulario F-03 de ${
                  becario_nombre || nombre_becario_inicial || "este becario"
                } con una calificación de ${nota_num.toFixed(1)} / 20 pts.${
                  nota_num <= 0
                    ? " Atención: la calificación seleccionada es 0.0 / 20 pts."
                    : ""
                }`,
                texto_confirmar: "Sí, aprobar y convalidar",
                texto_cancelar: "Cancelar",
                tipo: nota_num <= 0 ? "advertencia" : "primario",
                onConfirmar: async () => {
                  await guardarEvaluacionF03(true);
                },
              });
            };

            return (
              <BotonesAccionEvaluacion
                tamano="md"
                mostrar_revisar={false}
                estado={mostrar_completado ? "completado" : "pendiente"}
                texto_pendiente={guardando ? "Guardando..." : "Aprobar y Guardar F-03"}
                titulo_pendiente="Convalidar y guardar calificación oficial del formulario F-03"
                alEjecutarPendiente={solicitarConfirmacionAprobacion}
                texto_completado={guardando ? "Actualizando..." : "Aprobado"}
                titulo_completado="F-03 convalidado — clic para actualizar aprobación"
                alHacerClicCompletado={solicitarConfirmacionAprobacion}
                cargando={guardando}
              />
            );
          })()}
        </div>
      </div>
      <ModalVisorArchivoEstandar {...visor_archivo.modal_props} />

      {/* Diálogo de Confirmación para Borrar PDF Firmado o Reiniciar F-03 (Solo Admin) */}
      <AlertDialog
        open={confirmacion_eliminacion_f03 !== null}
        onOpenChange={(abierto) => {
          if (!abierto && !eliminando_f03) {
            set_confirmacion_eliminacion_f03(null);
          }
        }}
      >
        <AlertDialogContent className="z-[70]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-rose-700">
              <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                {confirmacion_eliminacion_f03 === "documento_firmado"
                  ? "¿Borrar documento firmado del F-03?"
                  : "¿Reiniciar Evaluación F-03 por completo?"}
              </span>
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmacion_eliminacion_f03 === "documento_firmado" ? (
                <>
                  Se eliminará únicamente el PDF o foto firmado de{" "}
                  <strong>{becario_nombre || nombre_becario_inicial || "este becario"}</strong> en
                  la base de datos y en la nube. Las respuestas de las preguntas 1 a 13 se
                  conservarán intactas y el becario quedará habilitado para volver a subir el
                  documento firmado y sellado.
                </>
              ) : (
                <>
                  Se eliminará el documento firmado y se reiniciará por completo la evaluación de
                  iglesia F-03 (respuestas 1–13 y puntaje) de{" "}
                  <strong>{becario_nombre || nombre_becario_inicial || "este becario"}</strong> en
                  este periodo. El becario podrá volver a llenarla y subir el archivo firmado desde
                  cero.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={eliminando_f03}>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              disabled={eliminando_f03}
              onClick={ejecutarConfirmacionEliminacionF03}
              className="h-10 px-4 rounded-xl font-semibold text-xs bg-rose-600 hover:bg-rose-700 text-white shadow-sm gap-1.5 cursor-pointer"
            >
              {eliminando_f03 ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>
                {eliminando_f03
                  ? "Procesando..."
                  : confirmacion_eliminacion_f03 === "documento_firmado"
                  ? "Sí, borrar documento"
                  : "Sí, reiniciar F-03"}
              </span>
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Diálogo Institucional de Confirmación (Aprobar / Revertir) */}
      {DialogoConfirmacionInstitucional}
    </Card>
  );
}
