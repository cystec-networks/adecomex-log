export const TTL_DOCUMENTO_LOCAL_MS = 5 * 60_000;

const BASE = "adecomex-visor-temporal";
const ALMACEN = "documentos";
const VERSION = 1;

export type DocumentoLocalVisor = {
  id: string;
  bytes: ArrayBuffer;
  nombre: string;
  titulo: string;
  creado: number;
  expedienteId?: string;
};

function abrirBase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("Este navegador no permite preparar el documento temporal para otra pestaña."));
      return;
    }
    const solicitud = window.indexedDB.open(BASE, VERSION);
    solicitud.onupgradeneeded = () => {
      const db = solicitud.result;
      if (!db.objectStoreNames.contains(ALMACEN)) db.createObjectStore(ALMACEN, { keyPath: "id" });
    };
    solicitud.onsuccess = () => resolve(solicitud.result);
    solicitud.onerror = () => reject(solicitud.error ?? new Error("No se pudo abrir el almacenamiento temporal del visor."));
    solicitud.onblocked = () => reject(new Error("Otra pestaña está bloqueando el almacenamiento temporal del visor."));
  });
}

async function ejecutar<T>(operacion: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrirBase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(ALMACEN, "readwrite");
      const solicitud = operacion(tx.objectStore(ALMACEN));
      solicitud.onsuccess = () => resolve(solicitud.result);
      solicitud.onerror = () => reject(solicitud.error ?? new Error("No se pudo acceder al documento temporal."));
      tx.onabort = () => reject(tx.error ?? new Error("No se pudo completar el acceso al documento temporal."));
    });
  } finally {
    db.close();
  }
}

export async function eliminarDocumentoLocal(id: string): Promise<void> {
  await ejecutar((store) => store.delete(id));
}

export async function limpiarDocumentosLocalesCaducados(ahora = Date.now()): Promise<void> {
  const db = await abrirBase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(ALMACEN, "readwrite");
      const cursor = tx.objectStore(ALMACEN).openCursor();
      cursor.onsuccess = () => {
        const actual = cursor.result;
        if (!actual) return;
        const registro = actual.value as DocumentoLocalVisor;
        if (ahora - registro.creado >= TTL_DOCUMENTO_LOCAL_MS) actual.delete();
        actual.continue();
      };
      cursor.onerror = () => reject(cursor.error);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Guarda una copia local y efímera solo para abrir /visor; nunca la sube al backend. */
export async function guardarDocumentoLocal(entrada: {
  bytes: Uint8Array;
  nombre: string;
  titulo: string;
  expedienteId?: string;
}): Promise<string> {
  if (entrada.bytes.byteLength === 0) throw new Error("El documento generado está vacío. Vuelve a generarlo.");
  await limpiarDocumentosLocalesCaducados().catch(() => undefined);
  const copia = new Uint8Array(entrada.bytes.byteLength);
  copia.set(entrada.bytes);
  const id = window.crypto.randomUUID();
  const registro: DocumentoLocalVisor = {
    id,
    bytes: copia.buffer,
    nombre: entrada.nombre,
    titulo: entrada.titulo,
    creado: Date.now(),
    ...(entrada.expedienteId ? { expedienteId: entrada.expedienteId } : {}),
  };
  try {
    await ejecutar((store) => store.add(registro));
  } catch (error) {
    throw new Error(`No se pudo preparar el documento para otra pestaña. Puedes descargarlo desde la vista previa. ${error instanceof Error ? error.message : ""}`.trim());
  }
  window.setTimeout(() => { void eliminarDocumentoLocal(id).catch(() => undefined); }, TTL_DOCUMENTO_LOCAL_MS);
  return id;
}

/** Consume los bytes: una lectura correcta o caducada elimina la copia local. */
export async function consumirDocumentoLocal(id: string): Promise<DocumentoLocalVisor | null> {
  const registro = await ejecutar((store) => store.get(id)) as DocumentoLocalVisor | undefined;
  await eliminarDocumentoLocal(id);
  if (!registro || Date.now() - registro.creado >= TTL_DOCUMENTO_LOCAL_MS) return null;
  return registro;
}
