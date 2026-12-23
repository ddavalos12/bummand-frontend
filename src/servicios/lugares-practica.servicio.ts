/**
 * Servicio de Gestión de Lugares y Sedes de Práctica para Frontend
 * Integración con /lugares-practica del backend BUMAND.
 */

import { clienteApi } from "../lib/cliente-api";
import { RUTAS_API } from "./rutas-api.constantes";

export interface LugarPractica {
  id: number;
  nombre: string;
  direccion?: string | null;
  latitud: number;
  longitud: number;
  radio_tolerancia_m: number;
  /** @deprecated Alias legado; preferir siempre radio_tolerancia_m */
  radio_tolerancia_metros?: number;
  bloques?: string[];
  ciudad?: string | null;
  activo?: boolean;
  creado_en?: string;
  actualizado_en?: string;
}

export interface PeticionCrearLugarPractica {
  nombre: string;
  direccion?: string;
  latitud: number;
  longitud: number;
  radio_tolerancia_m?: number;
  /** @deprecated Alias legado; se normaliza a radio_tolerancia_m antes de enviar */
  radio_tolerancia_metros?: number;
  bloques?: string[];
}

export interface PeticionActualizarLugarPractica {
  nombre?: string;
  direccion?: string;
  latitud?: number;
  longitud?: number;
  radio_tolerancia_m?: number;
  /** @deprecated Alias legado; se normaliza a radio_tolerancia_m antes de enviar */
  radio_tolerancia_metros?: number;
  bloques?: string[];
}

function normalizarLugarPracticaRespuesta(lugar: LugarPractica): LugarPractica {
  const radio =
    Number(
      lugar.radio_tolerancia_m ??
        (lugar as unknown as { radioToleranciaM?: number }).radioToleranciaM ??
        lugar.radio_tolerancia_metros ??
        60
    ) || 60;

  return {
    ...lugar,
    radio_tolerancia_m: radio,
    radio_tolerancia_metros: radio,
  };
}

function construirPayloadLugarPractica(
  datos: PeticionCrearLugarPractica | PeticionActualizarLugarPractica
): Record<string, unknown> {
  const { radio_tolerancia_metros, ...resto } = datos;
  const radio_resuelto = datos.radio_tolerancia_m ?? radio_tolerancia_metros;
  return {
    ...resto,
    ...(radio_resuelto !== undefined ? { radio_tolerancia_m: Number(radio_resuelto) } : {}),
  };
}

/**
 * Listar todas las agencias, sucursales y sedes de práctica con sus parámetros satelitales.
 */
export async function listarLugaresPractica(): Promise<LugarPractica[]> {
  const lista = await clienteApi.get<LugarPractica[]>(RUTAS_API.LUGARES_PRACTICA.BASE);
  return Array.isArray(lista) ? lista.map(normalizarLugarPracticaRespuesta) : [];
}

/**
 * Obtener detalle de una sede de práctica por su identificador.
 */
export async function obtenerLugarPracticaPorId(
  id: number
): Promise<LugarPractica> {
  const lugar = await clienteApi.get<LugarPractica>(RUTAS_API.LUGARES_PRACTICA.POR_ID(id));
  return normalizarLugarPracticaRespuesta(lugar);
}

/**
 * Registrar una nueva sede de práctica (Solo Administradores).
 */
export async function crearLugarPractica(
  datos: PeticionCrearLugarPractica
): Promise<LugarPractica> {
  const creado = await clienteApi.post<LugarPractica>(
    RUTAS_API.LUGARES_PRACTICA.BASE,
    construirPayloadLugarPractica(datos)
  );
  return normalizarLugarPracticaRespuesta(creado);
}

/**
 * Actualizar los parámetros geodésicos o dirección de una sede de práctica.
 */
export async function actualizarLugarPractica(
  id: number,
  datos: PeticionActualizarLugarPractica
): Promise<LugarPractica> {
  const actualizado = await clienteApi.put<LugarPractica>(
    RUTAS_API.LUGARES_PRACTICA.POR_ID(id),
    construirPayloadLugarPractica(datos)
  );
  return normalizarLugarPracticaRespuesta(actualizado);
}

/**
 * Eliminar una sede de práctica del catálogo institucional.
 */
export async function eliminarLugarPractica(
  id: number
): Promise<{ mensaje: string }> {
  return clienteApi.delete<{ mensaje: string }>(
    RUTAS_API.LUGARES_PRACTICA.POR_ID(id)
  );
}
