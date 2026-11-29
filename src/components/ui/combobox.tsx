"use client";

import * as React from "react";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Check, ChevronDown, Search, X, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface OpcionCombobox {
  valor: string;
  etiqueta: string;
  descripcion?: string;
  colorPunto?: string;
  icono?: React.ComponentType<{ className?: string }>;
  badge?: string;
  deshabilitado?: boolean;
}

export interface ComboboxProps {
  valor: string;
  alCambiar: (valor: string) => void;
  opciones: OpcionCombobox[];
  placeholder?: string;
  buscable?: boolean;
  placeholderBusqueda?: string;
  textoVacio?: string;
  className?: string;
  classNameContenido?: string;
  deshabilitado?: boolean;
  tamaño?: "sm" | "default";
  alineacion?: "start" | "end";
  iconoPrincipal?: React.ComponentType<{ className?: string }>;
  permitirPersonalizado?: boolean;
}

function normalizarTextoBusqueda(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function Combobox({
  valor,
  alCambiar,
  opciones,
  placeholder = "Seleccionar opción...",
  buscable = false,
  placeholderBusqueda = "Buscar opción...",
  textoVacio = "No se encontraron opciones.",
  className,
  classNameContenido,
  deshabilitado = false,
  tamaño = "default",
  alineacion = "start",
  iconoPrincipal: IconoPrincipal,
  permitirPersonalizado = false,
}: ComboboxProps) {
  const [abierto, set_abierto] = React.useState(false);
  const [busqueda, set_busqueda] = React.useState("");
  const input_busqueda_ref = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (abierto && buscable) {
      const temporizador = setTimeout(() => {
        input_busqueda_ref.current?.focus();
      }, 40);
      return () => clearTimeout(temporizador);
    } else {
      set_busqueda("");
    }
  }, [abierto, buscable]);

  const opcion_seleccionada = React.useMemo(
    () => opciones.find((o) => o.valor === valor),
    [opciones, valor],
  );

  const opciones_filtradas = React.useMemo(() => {
    if (!buscable || !busqueda.trim()) return opciones;
    const termino = normalizarTextoBusqueda(busqueda);
    return opciones.filter((o) => {
      const etiqueta_norm = normalizarTextoBusqueda(o.etiqueta || "");
      const descripcion_norm = normalizarTextoBusqueda(o.descripcion || "");
      const valor_norm = normalizarTextoBusqueda(o.valor || "");
      return (
        etiqueta_norm.includes(termino) ||
        descripcion_norm.includes(termino) ||
        valor_norm.includes(termino)
      );
    });
  }, [opciones, busqueda, buscable]);

  const IconoOpcion = opcion_seleccionada?.icono;

  return (
    <PopoverPrimitive.Root open={abierto} onOpenChange={set_abierto}>
      <div className={cn("relative inline-block w-full text-left", className)}>
        <PopoverPrimitive.Trigger
          disabled={deshabilitado}
          render={
            <button
              type="button"
              disabled={deshabilitado}
              aria-haspopup="listbox"
              aria-expanded={abierto}
              className={cn(
                "w-full flex items-center justify-between gap-2 bg-white text-slate-800 border border-[#E5E7EB] rounded-xl font-medium transition-all outline-none",
                "hover:border-[#00ABBD] hover:bg-slate-50/60 focus-visible:ring-2 focus-visible:ring-[#00ABBD]/30 focus-visible:border-[#00ABBD]",
                "disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-2xs",
                tamaño === "sm" ? "h-8 px-2.5 text-xs" : "h-10 px-3 text-xs sm:text-sm",
                abierto && "border-[#00ABBD] ring-2 ring-[#00ABBD]/20",
              )}
            >
              <span className="flex items-center gap-2 truncate">
                {IconoPrincipal && (
                  <IconoPrincipal className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                )}
                {opcion_seleccionada?.colorPunto && (
                  <span
                    className={cn(
                      "w-2 h-2 rounded-full shrink-0",
                      opcion_seleccionada.colorPunto,
                    )}
                  />
                )}
                {IconoOpcion && (
                  <IconoOpcion className="w-3.5 h-3.5 text-[#035683] shrink-0" />
                )}
                <span className="truncate">
                  {opcion_seleccionada ? opcion_seleccionada.etiqueta : (valor || placeholder)}
                </span>
              </span>

              <ChevronDown
                className={cn(
                  "w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200",
                  abierto && "rotate-180 text-[#035683]",
                )}
              />
            </button>
          }
        />

        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Positioner
            align={alineacion}
            side="bottom"
            sideOffset={4}
            className="isolate z-[150]"
          >
            <PopoverPrimitive.Popup
              role="listbox"
              className={cn(
                "z-[150] w-(--anchor-width) min-w-[240px] origin-(--transform-origin) rounded-xl border border-[#E5E7EB] bg-white p-1 text-slate-800 shadow-lg shadow-black/5 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 duration-100",
                classNameContenido,
              )}
            >
              {buscable && (
                <div className="p-1 pb-1.5 border-b border-[#E5E7EB]/60 mb-1">
                  <div className="relative flex items-center">
                    <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2 pointer-events-none" />
                    <input
                      ref={input_busqueda_ref}
                      type="text"
                      value={busqueda}
                      onChange={(e) => set_busqueda(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && permitirPersonalizado && busqueda.trim()) {
                          e.preventDefault();
                          alCambiar(busqueda.trim());
                          set_abierto(false);
                        }
                      }}
                      placeholder={placeholderBusqueda}
                      className="w-full h-8 pl-7 pr-6 text-xs bg-slate-50 border border-[#E5E7EB]/80 rounded-lg outline-none focus:border-[#00ABBD] focus:bg-white transition-colors"
                    />
                    {busqueda && (
                      <button
                        type="button"
                        onClick={() => set_busqueda("")}
                        className="absolute right-1.5 text-muted-foreground hover:text-slate-800 p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {permitirPersonalizado &&
                busqueda.trim() &&
                !opciones.some(
                  (o) =>
                    normalizarTextoBusqueda(o.valor) === normalizarTextoBusqueda(busqueda) ||
                    normalizarTextoBusqueda(o.etiqueta) === normalizarTextoBusqueda(busqueda),
                ) && (
                  <button
                    type="button"
                    onClick={() => {
                      alCambiar(busqueda.trim());
                      set_abierto(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 mb-1 rounded-lg text-left text-xs bg-[#00ABBD]/10 text-[#035683] font-semibold hover:bg-[#00ABBD]/20 transition-colors cursor-pointer border border-[#00ABBD]/30"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <Plus className="w-3.5 h-3.5 text-[#00ABBD] shrink-0" />
                      <span className="truncate">Usar personalizada: &quot;{busqueda.trim()}&quot;</span>
                    </span>
                    <span className="text-[10px] bg-white px-1.5 py-0.5 rounded font-mono text-[#035683] border border-[#00ABBD]/20 shrink-0">
                      Enter
                    </span>
                  </button>
                )}

              <div className="max-h-60 overflow-y-auto space-y-0.5 overscroll-contain">
                {opciones_filtradas.length === 0 ? (
                  <div className="py-3 px-2 text-center text-xs text-muted-foreground">
                    {textoVacio}
                  </div>
                ) : (
                  opciones_filtradas.map((opcion) => {
                    const seleccionada = opcion.valor === valor;
                    const IconoItem = opcion.icono;

                    return (
                      <button
                        key={opcion.valor}
                        type="button"
                        role="option"
                        aria-selected={seleccionada}
                        disabled={opcion.deshabilitado}
                        onClick={() => {
                          if (!opcion.deshabilitado) {
                            alCambiar(opcion.valor);
                            set_abierto(false);
                          }
                        }}
                        className={cn(
                          "w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer outline-none",
                          "hover:bg-slate-100 hover:text-[#035683]",
                          "focus-visible:bg-slate-100 focus-visible:text-[#035683]",
                          seleccionada
                            ? "bg-[#035683]/10 font-bold text-[#035683]"
                            : "text-slate-700",
                          opcion.deshabilitado &&
                            "opacity-40 cursor-not-allowed hover:bg-transparent",
                        )}
                      >
                        <span className="flex items-center gap-2 truncate flex-1 min-w-0">
                          {opcion.colorPunto && (
                            <span
                              className={cn(
                                "w-2 h-2 rounded-full shrink-0",
                                opcion.colorPunto,
                              )}
                            />
                          )}
                          {IconoItem && (
                            <IconoItem
                              className={cn(
                                "w-3.5 h-3.5 shrink-0",
                                seleccionada ? "text-[#035683]" : "text-slate-400",
                              )}
                            />
                          )}
                          <span className="flex flex-col text-left min-w-0">
                            <span className="truncate font-medium">{opcion.etiqueta}</span>
                            {opcion.descripcion && (
                              <span className="truncate text-[10px] text-slate-500 font-normal">
                                {opcion.descripcion}
                              </span>
                            )}
                          </span>
                        </span>

                        <span className="flex items-center gap-1.5 shrink-0">
                          {opcion.badge && (
                            <span className="px-1.5 py-0.5 text-[10px] rounded-md bg-slate-100 font-mono text-slate-600 border border-slate-200">
                              {opcion.badge}
                            </span>
                          )}
                          <Check
                            className={cn(
                              "w-3.5 h-3.5 text-[#00ABBD] transition-opacity",
                              seleccionada ? "opacity-100" : "opacity-0",
                            )}
                          />
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </PopoverPrimitive.Popup>
          </PopoverPrimitive.Positioner>
        </PopoverPrimitive.Portal>
      </div>
    </PopoverPrimitive.Root>
  );
}
