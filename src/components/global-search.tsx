import { SearchInput, ListadoSinResultados } from "@/components/busqueda";
import { useEffect, useRef, useState } from "react";
import { sanitizeSearchTerm } from "@/lib/search-filter";
import { compactarIdentificador, patronIdentificador, prepararBusqueda } from "@/lib/busqueda-identificadores";
import { Loader2, FolderKanban, Inbox, FileCheck2, Truck, Users } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useListadoExpedientesPreview } from "@/components/use-listado-expedientes-preview";
import { esAtajoBusqueda, puedeEnfocarBusqueda } from "@/lib/busqueda-atajos";

type Result = {
  id: string;
  kind: "expediente" | "solicitud" | "permiso" | "transporte" | "cliente";
  primary: string;
  secondary?: string;
  href: string;
};

const KIND_META = {
  expediente: { label: "Expedientes", icon: FolderKanban },
  solicitud: { label: "Solicitudes", icon: Inbox },
  permiso: { label: "Permisos VUCE", icon: FileCheck2 },
  transporte: { label: "Transportes", icon: Truck },
  cliente: { label: "Clientes", icon: Users },
} as const;

function useDebounced<T>(value: T, delay = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

export function GlobalSearch() {
  const preview = useListadoExpedientesPreview();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const debounced = useDebounced(query.trim(), 250);
  const boxRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!preview.activa) return;
    const enfocar = (event: KeyboardEvent) => {
      if (!esAtajoBusqueda(event, "global") || !puedeEnfocarBusqueda(document, event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", enfocar);
    return () => window.removeEventListener("keydown", enfocar);
  }, [preview.activa]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const { data, isFetching } = useQuery({
    queryKey: ["global-search", debounced],
    enabled: debounced.length >= 2,
    queryFn: async (): Promise<Result[]> => {
      // Hasta ocho códigos pegados; cada uno se busca por separado.
      const terminos = prepararBusqueda(debounced).terminos.slice(0, 8);
      // Nombres: comparación normal. Códigos: además, sin espacios, guiones, puntos ni barras.
      const filtro = (textos: string[], identificadores: string[]) => {
        const partes: string[] = [];
        for (const termino of terminos) {
          const texto = sanitizeSearchTerm(termino.texto);
          if (texto) for (const columna of [...textos, ...identificadores]) partes.push(`${columna}.ilike.%${texto}%`);
          const patron = patronIdentificador(termino.compacto);
          if (patron) for (const columna of identificadores) partes.push(`${columna}.imatch."${patron}"`);
        }
        return partes.join(",");
      };
      if (!filtro(["x"], ["y"])) return [];
      const [exp, sol, per, tra, cli] = await Promise.all([
        supabase
          .from("expedientes")
          .select("id,numero,bl_awb,numero_dua,numero_vuce,numeros_contenedores, cliente:clientes(nombre)")
          .is("eliminado_en", null)
          .or(filtro([], ["numero", "bl_awb", "numero_dua", "numero_vuce", "numeros_contenedores"]))
          .limit(5),
        supabase
          .from("solicitudes")
          .select("id,numero,origen,puerto_llegada, cliente:clientes(nombre)")
          .is("eliminado_en", null)
          .or(filtro(["origen", "puerto_llegada"], ["numero"]))
          .limit(5),
        supabase
          .from("permisos")
          .select("id,numero,numero_resolucion,institucion_emisora")
          .is("eliminado_en", null)
          .or(filtro(["institucion_emisora"], ["numero", "numero_resolucion"]))
          .limit(5),
        supabase
          .from("transportes")
          .select("id,numero_viaje,placa_contenedor,transportista")
          .is("eliminado_en", null)
          .or(filtro(["transportista"], ["numero_viaje", "placa_contenedor"]))
          .limit(5),
        supabase
          .from("clientes")
          .select("id,nombre,rnc")
          .or(filtro(["nombre"], ["rnc"]))
          .limit(5),
      ]);

      const out: Result[] = [];
      for (const e of exp.data ?? []) {
        out.push({
          id: e.id,
          kind: "expediente",
          primary: e.numero,
          secondary: [(e as any).cliente?.nombre, e.bl_awb, e.numero_dua,
            // El contenedor solo se muestra cuando es lo que se buscó.
            terminos.some(t => t.compacto && compactarIdentificador(e.numeros_contenedores ?? "").includes(t.compacto)) ? e.numeros_contenedores : null,
          ].filter(Boolean).join(" · "),
          href: `/expedientes/${e.id}`,
        });
      }
      for (const s of sol.data ?? []) {
        out.push({
          id: s.id,
          kind: "solicitud",
          primary: s.numero,
          secondary: [(s as any).cliente?.nombre, s.origen, s.puerto_llegada].filter(Boolean).join(" · "),
          href: `/solicitudes/${s.id}`,
        });
      }
      for (const p of per.data ?? []) {
        out.push({
          id: p.id,
          kind: "permiso",
          primary: p.numero,
          secondary: [p.numero_resolucion, p.institucion_emisora].filter(Boolean).join(" · "),
          href: `/permisos/${p.id}`,
        });
      }
      for (const t of tra.data ?? []) {
        out.push({
          id: t.id,
          kind: "transporte",
          primary: t.numero_viaje,
          secondary: [t.transportista, t.placa_contenedor].filter(Boolean).join(" · "),
          href: `/transportes/${t.id}`,
        });
      }
      for (const c of cli.data ?? []) {
        out.push({
          id: c.id,
          kind: "cliente",
          primary: c.nombre,
          secondary: c.rnc ?? undefined,
          href: `/clientes`,
        });
      }
      return out;
    },
  });

  const grouped = groupBy(data ?? [], (r) => r.kind);
  const showPanel = open && debounced.length >= 2;

  return (
    <div ref={boxRef} className="relative min-w-0 flex-1 max-w-md">
      <SearchInput
        ref={inputRef}
        aria-label={preview.activa ? "Buscar en toda la aplicación" : "Buscar expediente, BL/AWB, solicitud, cliente"}
        value={query}
        onValueChange={(value) => {
          setQuery(value);
          setOpen(true);
        }}
        onClear={() => setOpen(false)}
        onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
        onFocus={() => setOpen(true)}
        placeholder={preview.activa ? "Buscar en toda la aplicación…" : "Buscar expediente, BL/AWB, solicitud, cliente…"}
        className="w-full"
        inputClassName="h-9 bg-background"
      />
      {isFetching && debounced.length >= 2 && (
        <Loader2 className={`h-4 w-4 absolute ${query ? "right-9" : "right-3"} top-1/2 -translate-y-1/2 text-muted-foreground animate-spin`} />
      )}
      {showPanel && (
        <div className="absolute top-full mt-1 left-0 right-0 bg-popover border rounded-md shadow-lg z-50 max-h-[70vh] overflow-auto">
          {(!data || data.length === 0) && !isFetching && (
            <ListadoSinResultados
              busqueda={debounced}
              onLimpiarBusqueda={() => { setQuery(""); setOpen(false); }}
              mensajeVacio="Sin resultados."
              className="p-4"
            />
          )}
          {(Object.keys(grouped) as Array<Result["kind"]>).map((kind) => {
            const Icon = KIND_META[kind].icon;
            return (
              <div key={kind} className="border-b last:border-0">
                <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground bg-muted/40 flex items-center gap-1.5">
                  <Icon className="h-3 w-3" />
                  {KIND_META[kind].label}
                </div>
                <ul>
                  {grouped[kind].map((r) => (
                    <li key={`${r.kind}-${r.id}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          setQuery("");
                          navigate({ to: r.href });
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-muted/50 flex flex-col"
                      >
                        <span className={`text-sm font-medium truncate ${r.kind === "expediente" ? "expediente-numero" : ""}`}>{r.primary}</span>
                        {r.secondary && <span className="text-xs text-muted-foreground truncate">{r.secondary}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function groupBy<T, K extends string>(arr: T[], key: (t: T) => K): Record<K, T[]> {
  const out = {} as Record<K, T[]>;
  for (const item of arr) {
    const k = key(item);
    (out[k] ||= []).push(item);
  }
  return out;
}
