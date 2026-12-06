import { Children, cloneElement, createContext, forwardRef, Fragment, isValidElement, useContext, useEffect, useState, type HTMLAttributes, type ReactElement, type ReactNode } from "react";
import { useCurrentUser } from "@/lib/auth-hooks";
import { puedeVerInterfazEscritorio } from "@/lib/interfaz-escritorio-vista-previa";

type MarcoComun = { activa: boolean; habilitada: boolean; alternar: (valor: boolean) => void };
const MarcoContext = createContext<MarcoComun>({ activa: false, habilitada: true, alternar: () => {} });
export const MarcoComunProvider = MarcoContext.Provider;
export const useMarcoComun = () => useContext(MarcoContext);

/** Presentation-only rollback, independent of account preferences and business data. */
export function useMarcoComunPreview(escritorio: boolean) {
  const { user } = useCurrentUser();
  const disponible = puedeVerInterfazEscritorio(user?.id);
  const clave = user?.id ? `adecomex:marco-comun:v1:${user.id}` : null;
  const [habilitada, setHabilitada] = useState(true);
  useEffect(() => {
    try { setHabilitada(clave ? localStorage.getItem(clave) !== "false" : true); } catch { setHabilitada(true); }
  }, [clave]);
  return {
    activa: disponible && escritorio && habilitada,
    habilitada,
    alternar: (valor: boolean) => {
      setHabilitada(valor);
      try { if (clave) localStorage.setItem(clave, String(valor)); } catch { /* Reversal still works in memory. */ }
    },
  };
}

function tieneTitulo(nodo: ReactNode): boolean {
  return Children.toArray(nodo).some(hijo => {
    if (!isValidElement<{ children?: ReactNode }>(hijo)) return false;
    return hijo.type === "h1" || ((typeof hijo.type === "string" || hijo.type === Fragment) && tieneTitulo(hijo.props.children));
  });
}

/** Only intrinsic title wrappers are adapted; controls, handlers and forms remain untouched. */
function separarInformacion(nodo: ReactNode, informacion: ReactNode[]): ReactNode {
  return Children.map(nodo, hijo => {
    if (!isValidElement<HTMLAttributes<HTMLElement>>(hijo)) return hijo;
    if ("data-marco-informacion" in hijo.props) { informacion.push(hijo); return null; }
    if (hijo.type === Fragment) return cloneElement(hijo, { children: separarInformacion(hijo.props.children, informacion) });
    if (typeof hijo.type !== "string") return hijo;
    if (hijo.type === "p") { informacion.push(hijo); return null; }
    if (hijo.type === "h1") return cloneElement(hijo as ReactElement<HTMLAttributes<HTMLElement>>, { className: `${hijo.props.className ?? ""} marco-titulo-texto` });
    if (!tieneTitulo(hijo.props.children)) {
      if (Children.toArray(hijo.props.children).some(n => isValidElement(n) && "data-marco-informacion" in (n.props as object))) {
        return cloneElement(hijo, { children: separarInformacion(hijo.props.children, informacion) });
      }
      return hijo;
    }
    const contenido = Children.map(hijo.props.children, nieto => {
      if (isValidElement(nieto) && nieto.type === "p") { informacion.push(nieto); return null; }
      return separarInformacion(nieto, informacion);
    });
    return cloneElement(hijo, { className: `${hijo.props.className ?? ""} marco-titulo-grupo`, children: contenido });
  });
}

/** Legacy markup is returned verbatim outside Francisco's desktop preview. */
export const MarcoEncabezado = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function MarcoEncabezado({ children, className, ...props }, ref) {
  const { activa } = useMarcoComun();
  if (!activa) return <div {...props} ref={ref} className={className}>{children}</div>;
  const informacion: ReactNode[] = [];
  const fila = separarInformacion(children, informacion);
  return <div {...props} ref={ref} className="marco-encabezado">
    <div className={`${className ?? ""} marco-encabezado-fila`} data-marco-fila-titulo>{fila}</div>
    {informacion.length > 0 && <div className="marco-informacion">{informacion}</div>}
  </div>;
});