export function esAtajoBusqueda(evento: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "isComposing">, destino: "listado" | "global") {
  if (evento.isComposing || evento.altKey) return false;
  return destino === "listado"
    ? evento.key === "/" && !evento.ctrlKey && !evento.metaKey && !evento.shiftKey
    : evento.key.toLowerCase() === "k" && (evento.ctrlKey || evento.metaKey) && !evento.shiftKey;
}

export function puedeEnfocarBusqueda(doc: Document, target: EventTarget | null) {
  if (target instanceof Element && target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return false;
  // Radix portals, native dialogs and menus count as open windows too.
  return !Array.from(doc.querySelectorAll('[role="dialog"], [role="alertdialog"], dialog[open], [role="menu"][data-state="open"], [role="listbox"]'))
    .some(elemento => elemento.getClientRects().length > 0);
}