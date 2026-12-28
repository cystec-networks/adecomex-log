# Nuevo Expediente: pendiente para la fase 2 de limpieza

No se retira código ni se cambia el encabezado en este bloque. Los cuadros Información general, Datos de importación, Declaración y Valores CIF ya usan la misma pieza y disposición que edición, dentro de `TabInfo` de `src/routes/_authenticated/expedientes.$id.tsx`.

## Qué falta antes de quitar el encabezado anterior

1. Separar la composición de creación del encabezado compartido: `panelDos` excluye `isNuevo` (líneas 805–806) y la rama `(!barraPrevia || isNuevo)` (1764) conserva los menús de creación. Esa rama no es completamente obsoleta: quitarla ahora retiraría acciones válidas de Nuevo.
2. Reubicar en una sola composición los escáneres BL/Factura, Nuevo desde XML, copiar y los menús Documentos y Reportes, DGA/VUCE y Rastreos (1723–1823), conservando los mismos permisos, contenidos y manejadores. Mantener el título completo y las dos filas de acciones del estándar de Nuevo.
3. Conservar el único destino `nuevoAccionesHost` (888, 1661 y 1823) y los botones Cancelar/Crear que se insertan desde `TabInfo` (`BotonesAccion`, 3390–3396). No duplicar el formulario ni su envío; preservar validación, borradores y numeración automática.
4. Revisar por separado las ramas `marco.activa`/`!marco.activa` (1647–1661, 1823, 1931): el marco fijo de escritorio no reemplaza la composición teléfono/tablet. No borrar la alternativa estrecha sin ofrecerle un encabezado equivalente.
5. Solo tras aprobar la fase 2, retirar ramas y estilos realmente sin referencias, midiendo creación y edición con menú plegado/desplegado y pantalla estrecha; comprobar menús, Cancelar, validación y un único botón Crear. No eliminar los estilos `expediente-nuevo-*` por su nombre: siguen usados por la pantalla activa.

## Diferencias que se conservan

Nuevo no tiene Solicitud original ni Resultado oficial DGA guardados; ambas tarjetas siguen bajo sus condiciones actuales. La identificación muestra los campos necesarios para crear, en lugar de inventar un número definitivo. No se añaden datos, permisos ni campos fiscales nuevos.
