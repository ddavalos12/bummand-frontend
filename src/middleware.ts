import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(_solicitud: NextRequest) {
  // La ruta /evaluar-mentor admite acceso público directo mediante token QR firmado (HMAC-SHA256).
  // La validación del token QR o de la sesión autenticada se gestiona en la página y en el backend.
  return NextResponse.next();
}

export const config = {
  matcher: ["/evaluar-mentor/:path*"],
};
