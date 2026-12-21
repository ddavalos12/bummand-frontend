"use client";

import { ProveedorAutenticacion } from "@/contextos/autenticacion-contexto";
import { GestorRecordatoriosSesion } from "@/components/notificaciones/gestor-recordatorios-sesion";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

export function Proveedores({ children }: { children: React.ReactNode }) {
  return (
    <ProveedorAutenticacion>
      <GestorRecordatoriosSesion />
      <TooltipProvider>
        {children}
        <Toaster richColors position="top-right" />
      </TooltipProvider>
    </ProveedorAutenticacion>
  );
}
