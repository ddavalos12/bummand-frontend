import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  debeAdjuntarAutorizacion,
  detectarJsonErrorEnTexto,
  detectarTipoArchivo,
  esArchivoImagen,
  esArchivoPdf,
  esUrlPublicaExterna,
  etiquetaTipoDocumento,
  extraerNombreArchivoDeUrl,
  formatearTamanoBytes,
  obtenerExtensionArchivo,
  obtenerUrlsCandidatasArchivo,
  parsearErrorRespuestaArchivo,
  resolverUrlArchivo,
} from "./archivos.ts";

describe("Helpers de Visualizador Estándar de Archivos (src/lib/archivos.ts)", () => {
  it("resuelve URLs de R2 hacia el proxy /api/uploads sin duplicar /api, además de data URLs, blob URLs y rutas relativas /uploads", () => {
    const url_r2_f03 =
      "https://pub-a65648f05f3946cf841689de904f73d1.r2.dev/f03/f03-firmado-123.pdf";

    assert.equal(
      resolverUrlArchivo("data:application/pdf;base64,JVBERi0="),
      "data:application/pdf;base64,JVBERi0="
    );
    assert.equal(
      resolverUrlArchivo("blob:https://bummand-frontend.vercel.app/123"),
      "blob:https://bummand-frontend.vercel.app/123"
    );
    assert.equal(resolverUrlArchivo(""), "");
    assert.equal(resolverUrlArchivo(null), "");

    const prev_api = process.env.NEXT_PUBLIC_API_URL;
    try {
      delete process.env.NEXT_PUBLIC_API_URL;
      assert.equal(
        resolverUrlArchivo(url_r2_f03),
        "/api/uploads/f03/f03-firmado-123.pdf"
      );

      process.env.NEXT_PUBLIC_API_URL = "https://bummand-backend.vercel.app/";
      assert.equal(
        resolverUrlArchivo(url_r2_f03),
        "https://bummand-backend.vercel.app/api/uploads/f03/f03-firmado-123.pdf"
      );
      assert.equal(
        resolverUrlArchivo("/uploads/academicos/test.pdf"),
        "https://bummand-backend.vercel.app/uploads/academicos/test.pdf"
      );

      process.env.NEXT_PUBLIC_API_URL = "https://bummand-backend.vercel.app/api";
      assert.equal(
        resolverUrlArchivo(url_r2_f03),
        "https://bummand-backend.vercel.app/api/uploads/f03/f03-firmado-123.pdf"
      );
      assert.equal(
        resolverUrlArchivo("/api/uploads/f03/f03-firmado-123.pdf"),
        "https://bummand-backend.vercel.app/api/uploads/f03/f03-firmado-123.pdf"
      );

      process.env.NEXT_PUBLIC_API_URL = "https://bummand-backend.vercel.app/api/";
      assert.equal(
        resolverUrlArchivo(url_r2_f03),
        "https://bummand-backend.vercel.app/api/uploads/f03/f03-firmado-123.pdf"
      );

      assert.deepEqual(
        obtenerUrlsCandidatasArchivo(url_r2_f03),
        [
          "https://bummand-backend.vercel.app/api/uploads/f03/f03-firmado-123.pdf",
          "/api/uploads/f03/f03-firmado-123.pdf",
          url_r2_f03,
        ]
      );
    } finally {
      if (prev_api === undefined) {
        delete process.env.NEXT_PUBLIC_API_URL;
      } else {
        process.env.NEXT_PUBLIC_API_URL = prev_api;
      }
    }
  });

  it("detecta correctamente archivos PDF, Imagen y Otros por Content-Type y extensión", () => {
    assert.equal(
      detectarTipoArchivo({
        url: "https://pub-xxx.r2.dev/academicos/doc-123",
        content_type: "application/pdf; charset=binary",
      }),
      "pdf"
    );
    assert.equal(
      detectarTipoArchivo({
        url: "https://pub-xxx.r2.dev/academicos/record.pdf?token=abc",
      }),
      "pdf"
    );
    assert.equal(esArchivoPdf("data:application/pdf;base64,AAA"), true);

    assert.equal(
      detectarTipoArchivo({
        url: "https://pub-xxx.r2.dev/evidencias/foto-1",
        content_type: "image/webp",
      }),
      "imagen"
    );
    assert.equal(
      detectarTipoArchivo({
        url: "/uploads/justificaciones/receta.JPG",
      }),
      "imagen"
    );
    assert.equal(esArchivoImagen("https://pub-xxx.r2.dev/x.png"), true);
    assert.equal(esArchivoImagen("https://pub-xxx.r2.dev/x.pdf"), false);

    assert.equal(
      detectarTipoArchivo({
        url: "https://pub-xxx.r2.dev/documentos/planilla.xlsx",
        content_type:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      "otro"
    );
    assert.equal(
      detectarTipoArchivo({
        url: "https://pub-xxx.r2.dev/documentos/informe.docx",
      }),
      "otro"
    );
    assert.equal(
      detectarTipoArchivo({
        url: "https://pub-xxx.r2.dev/sin-extension",
        tipo_forzado: "pdf",
      }),
      "pdf"
    );
  });

  it("adjunta Authorization solo para URLs del backend y nunca para Cloudflare R2 público", () => {
    const api_base = "https://bummand-backend.vercel.app";
    const url_r2 =
      "https://pub-a65648f05f3946cf841689de904f73d1.r2.dev/academicos/academico-1797919716649.pdf";
    const url_backend_uploads =
      "https://bummand-backend.vercel.app/uploads/academicos/academico-1797273058993.jpg";

    assert.equal(esUrlPublicaExterna(url_r2), true);
    assert.equal(debeAdjuntarAutorizacion(url_r2, api_base), false);

    assert.equal(esUrlPublicaExterna(url_backend_uploads), false);
    assert.equal(debeAdjuntarAutorizacion(url_backend_uploads, api_base), true);
    assert.equal(debeAdjuntarAutorizacion("/uploads/academicos/doc.pdf", api_base), true);
    assert.equal(debeAdjuntarAutorizacion("data:application/pdf;base64,AA", api_base), false);
    assert.equal(
      debeAdjuntarAutorizacion("blob:https://bummand-frontend.vercel.app/1", api_base),
      false
    );
  });

  it("intercepta errores 404 y JSON ERR-9002 devolviendo mensajes amigables en español sin JSON crudo", () => {
    const cuerpo_err_9002 = JSON.stringify({
      codigo_error: "ERR-9002",
      mensaje: "Archivo no encontrado en el repositorio",
      statusCode: 404,
    });

    const deteccion = detectarJsonErrorEnTexto(cuerpo_err_9002);
    assert.equal(deteccion.es_error, true);
    assert.equal(deteccion.codigo_error, "ERR-9002");

    const estado_404 = parsearErrorRespuestaArchivo(404, "application/json", cuerpo_err_9002);
    assert.equal(estado_404.titulo, "Archivo no disponible");
    assert.equal(estado_404.codigo_error, "ERR-9002");
    assert.equal(estado_404.codigo_estado, 404);
    assert.ok(!estado_404.mensaje.includes("{"));
    assert.ok(estado_404.mensaje.includes("no se encuentra disponible"));

    const estado_401 = parsearErrorRespuestaArchivo(401, "application/json", "");
    assert.equal(estado_401.titulo, "Acceso restringido");

    const estado_500 = parsearErrorRespuestaArchivo(500, "application/json", "");
    assert.equal(estado_500.titulo, "Servicio temporalmente no disponible");

    const estado_red = parsearErrorRespuestaArchivo(0, null, "Failed to fetch");
    assert.equal(estado_red.titulo, "No se pudo cargar el documento");
    assert.equal(estado_red.codigo_error, "ERR-RED");
  });

  it("extrae nombres, extensiones, tamaños y etiquetas legibles", () => {
    assert.equal(
      extraerNombreArchivoDeUrl(
        "https://pub-xxx.r2.dev/academicos/Formulario%20F03%20(1).pdf?v=2"
      ),
      "Formulario F03 (1).pdf"
    );
    assert.equal(
      extraerNombreArchivoDeUrl("data:image/png;base64,AA", "captura.png"),
      "captura.png"
    );
    assert.equal(
      obtenerExtensionArchivo("https://pub-xxx.r2.dev/a/b/planilla.XLSX?x=1"),
      "xlsx"
    );
    assert.equal(formatearTamanoBytes(512), "512 B");
    assert.equal(formatearTamanoBytes(2048), "2.0 KB");
    assert.equal(formatearTamanoBytes(2 * 1024 * 1024), "2.00 MB");
    assert.equal(etiquetaTipoDocumento("pdf"), "PDF");
    assert.equal(etiquetaTipoDocumento("imagen"), "Imagen");
    assert.equal(etiquetaTipoDocumento("otro", "docx"), "Word");
    assert.equal(etiquetaTipoDocumento("otro", "xlsx"), "Hoja de cálculo");
    assert.equal(etiquetaTipoDocumento("otro", "bin"), "Documento");
  });
});
