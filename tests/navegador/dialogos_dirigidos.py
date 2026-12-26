"""Medición dirigida de cuadros que el recorrido general no abre solo (hay que entrar en modo
Editar, abrir un menú, desplegar una sección o tener una lectura pendiente).

Usa el Expediente 202611I404 y registros reales de la vista previa con TODO guardado bloqueado.
Cada cuadro se abre una vez y se mide en los tres tamaños de interfaz × 6 ventanas (80/100/125 % a
768 y 630 px). Las lecturas «pendientes» se simulan cambiando solo la respuesta de lectura en el
navegador; nada se escribe. Sale con código 1 si un cuadro falla la medición.

    python3 tests/navegador/dialogos_dirigidos.py [--solo TEXTO,TEXTO] [--capturas CARPETA] [--salida ARCHIVO.jsonl] [--envio]

Con --envio no mide: rellena los campos vacíos, pulsa el botón principal de cada cuadro con el guardado
bloqueado y anota qué se enviaría (destino y valor), para comprobar que el pie común sigue enviando.
"""
import asyncio, json, re, sys, os, tempfile
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

sys.path.insert(0, os.path.dirname(__file__))
from dialogos_altura import BASE, EXPEDIENTE, contexto, MED, MENU, QUIETO, TAMANOS, VENTANAS, arg  # noqa: E402


def _lecturas_pendientes(filas):
    for d in filas:
        for campo in ("lectura_operativa", "lectura_siga"):
            if isinstance(d.get(campo), dict) and d[campo].get("estado") == "aplicado":
                d[campo]["estado"] = "pendiente"


def _estado_verificado(filas):
    for d in filas:
        if d.get("id") == EXPEDIENTE.split("/")[-1] and "estado" in d:
            d["estado"] = "verificado"; d["fecha_aprobacion_despacho"] = None


def _cxp_convertible(filas):
    for d in filas:
        if d.get("estado") == "pagado" and "gasto_operativo_id" in d:
            d["gasto_operativo_id"] = None
            break


def _muchas_partidas(filas):
    # Repite la mercancía real hasta 14 filas (solo en lo que el navegador recibe) para probar la lista larga.
    if filas and "item_no" in filas[0] and len(filas) < 14:
        base = list(filas)
        for i in range(len(base), 14):
            f = dict(base[i % len(base)]); f["id"] = f"00000000-0000-4000-8000-{i:012d}"; f["item_no"] = i + 1
            filas.append(f)


def _solicitud_pendiente(filas):
    for d in filas:
        if "estado" in d:
            d["estado"] = "pendiente"


# Simulaciones de LECTURA (tabla, cambio en las filas recibidas, [otra consulta de lectura]).
SIMULA = {
    "lecturas": ("documentos", _lecturas_pendientes),
    "estado": ("expedientes", _estado_verificado),
    "partidas": ("mercancia_items", _muchas_partidas),
    "cxp": ("cuentas_por_pagar", _cxp_convertible),
    "correo": ("solicitudes_correo", _solicitud_pendiente,
               lambda u: u.replace("estado=eq.pendiente", "estado=eq.confirmada") + ("&limit=2" if "offset=0" in u or "offset" not in u else "&limit=0")),
}
XML_PRUEBA = """<?xml version="1.0" encoding="UTF-8"?><ImportDUA><ImpDeclaration><Remark>PRUEBA DE MEDICION</Remark></ImpDeclaration></ImportDUA>"""
PDF_PRUEBA = b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n"


ALCANZA = r"""()=>{const ds=[...document.querySelectorAll('[role=dialog]')].filter(d=>!d.closest('[data-radix-popper-content-wrapper]'));const d=ds[ds.length-1];if(!d)return null;
const cs=[...d.querySelectorAll('input:not([type=hidden]):not([type=file]),textarea,[role=checkbox],[role=combobox],li,tbody tr')].filter(e=>!e.closest('[data-slot="dialog-footer"]')&&e.getBoundingClientRect().height>0);const e=cs[cs.length-1];if(!e)return null;
const s0=d.scrollTop;e.scrollIntoView({block:'center'});const x=e.getBoundingClientRect();let ok=x.top>=-1&&x.bottom<=innerHeight+1;
for(let a=e.parentElement;ok&&a&&a!==d.parentElement;a=a.parentElement){if(getComputedStyle(a).overflowY==='visible')continue;const y=a.getBoundingClientRect();if(x.top<y.top-1||x.bottom>y.bottom+1)ok=false}
d.querySelectorAll('*').forEach(n=>{if(n.scrollTop)n.scrollTop=0});d.scrollTop=s0;return ok}"""


async def main():
    solo, capturas, salida = arg("--solo"), arg("--capturas"), arg("--salida")
    envio = "--envio" in sys.argv; envios = []
    solos = [x.strip().lower() for x in solo.split(",")] if solo else None
    tmp = tempfile.mkdtemp()
    xml, pdf = os.path.join(tmp, "prueba-medicion.xml"), os.path.join(tmp, "prueba-medicion.pdf")
    open(xml, "w").write(XML_PRUEBA); open(pdf, "wb").write(PDF_PRUEBA)
    registros, fallos, sin_abrir, bloqueadas = [], [], [], []
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        c = await contexto(b, viewport={"width": 1366, "height": 768})
        page = await c.new_page()
        st = {"armado": False, "simular": None}

        async def guard(route):
            r = route.request
            if r.method in ("GET", "HEAD", "OPTIONS") or "/auth/v1/token" in r.url:
                tabla = st["simular"] and re.search(r"/rest/v1/(\w+)", r.url)
                if tabla and r.method == "GET" and tabla.group(1) == SIMULA[st["simular"]][0]:
                    # Solo cambia lo que el navegador recibe al LEER; no se escribe nada.
                    url = SIMULA[st["simular"]][2](r.url) if len(SIMULA[st["simular"]]) > 2 else r.url
                    resp = await route.fetch(url=url)
                    try:
                        datos = json.loads(await resp.text())
                        filas = [d for d in (datos if isinstance(datos, list) else [datos]) if isinstance(d, dict)]
                        SIMULA[st["simular"]][1](filas)
                        await route.fulfill(status=200, headers={**resp.headers, "content-range": f"0-{max(len(filas) - 1, 0)}/{len(filas)}"} if isinstance(datos, list) else resp.headers, body=json.dumps(filas if isinstance(datos, list) else datos))
                    except ValueError:
                        await route.fulfill(response=resp)
                else:
                    await route.continue_()
            elif st["armado"] or (("/rest/v1/" in r.url or "/storage/v1/" in r.url) and "/rpc/" not in r.url and "/object/sign/" not in r.url):
                bloqueadas.append(f"{r.method} {r.url.split('?')[0][-70:]}")
                if st.get("envio") is not None and "trackevents" not in r.url:
                    st["envio"].append({"metodo": r.method, "destino": re.sub(r"^https?://[^/]+", "", r.url)[:90], "valor": (r.post_data or "")[:700] if not (r.headers.get("content-type") or "").startswith("multipart") else "(archivo adjunto)"})
                await route.abort()
            else:
                await route.continue_()

        await c.route("**/*", guard)
        page.on("dialog", lambda d: asyncio.ensure_future(d.dismiss()))
        dialogos = page.locator("[role=dialog],[role=alertdialog]")
        area = page.locator('[data-testid="area-trabajo"]')

        async def ir(ruta, simular=None):
            st["armado"], st["simular"] = False, simular
            await page.set_viewport_size({"width": 1366, "height": 768})
            await page.evaluate("()=>document.documentElement.setAttribute('data-tamano-interfaz','compacta')")
            await page.goto("about:blank")
            await page.goto(BASE + ruta, wait_until="domcontentloaded")
            await expect(area.locator("button").filter(visible=True).first).to_be_visible(timeout=30000)
            st["armado"] = True

        async def primer_detalle(listado):
            await ir(listado)
            # Espera a que el listado traiga registros reales (no basta el enlace «Nuevo» del menú).
            await page.wait_for_function("""(l)=>[...document.querySelectorAll('a[href^="'+l+'/"]')].some(a=>/\\/[0-9a-f-]{36}$/.test(a.getAttribute('href')))""", arg=listado, timeout=30000)
            hrefs = await page.locator(f'a[href^="{listado}/"]').evaluate_all("es=>es.map(e=>e.getAttribute('href'))")
            hrefs = [h for h in hrefs if re.search(r"/[0-9a-f-]{36}$", h)]
            await ir(hrefs[0])

        async def editar():
            await page.get_by_role("button", name="Editar", exact=True).first.click()
            await expect(page.get_by_role("button", name="Cancelar edición")).to_be_visible()

        async def seccion(texto):
            t = area.locator("[aria-expanded]").filter(has_text=texto).first
            await expect(t).to_be_visible()
            if await t.get_attribute("aria-expanded") == "false":
                await t.click()
                await expect(t).to_have_attribute("aria-expanded", "true")

        async def menu(boton, opcion, exacto=False):
            await page.get_by_role("button", name=boton, exact=exacto).first.click()
            await page.get_by_role("menu").locator("[role=menuitem],button").filter(has_text=opcion).first.click()

        async def tab(nombre):
            await page.get_by_role("tab", name=nombre, exact=True).first.click()

        # --- recetas: cada una deja abierto el cuadro que se mide ---
        async def item_nuevo():
            await ir(EXPEDIENTE); await editar(); await seccion("4. Descripción de mercancía")
            await page.get_by_role("button", name="Agregar ítem").click()

        async def item_editar():
            await ir(EXPEDIENTE); await editar(); await seccion("4. Descripción de mercancía")
            await page.locator("#req-mercancia").get_by_title("Editar", exact=True).first.click()

        async def recepcion():
            await ir(EXPEDIENTE); await tab("Recepción")
            bt = page.get_by_role("button", name="Registrar Recepción")
            await expect(bt).to_be_enabled(timeout=15000)
            await bt.click()

        async def datos_detectados():
            await ir(EXPEDIENTE, simular="lecturas"); await tab("Documentos")
            await page.get_by_text("Datos detectados sin revisar").first.locator("xpath=..").get_by_role("button").first.click()

        async def seguimiento_siga():
            await ir(EXPEDIENTE, simular="lecturas"); await tab("Documentos")
            await page.get_by_text("Leído, sin aplicar.").filter(visible=True).first.locator("xpath=..").get_by_role("button", name="Revisar").click()

        async def certificado_partidas():
            await ir(EXPEDIENTE); await editar(); await seccion("3. Declaración")
            bt = page.get_by_role("button", name="Aplicar a partidas")
            await expect(bt).to_be_visible()
            if await bt.is_disabled():
                await page.get_by_placeholder("CO-2026-00123").fill("PRUEBA-MEDICION")
            await bt.click()

        async def certificado_partidas_larga():
            await ir(EXPEDIENTE, simular="partidas"); await editar(); await seccion("3. Declaración")
            bt = page.get_by_role("button", name="Aplicar a partidas")
            await expect(bt).to_be_visible()
            if await bt.is_disabled():
                await page.get_by_placeholder("CO-2026-00123").fill("PRUEBA-MEDICION")
            await bt.click()
            await expect(dialogos.last.get_by_text("/14)")).to_be_visible()

        async def xml_certificado():
            await ir(EXPEDIENTE); await menu("Generar", "Generar XML Certificado de Origen", True)

        async def xml_siga():
            await ir(EXPEDIENTE); await menu("Generar", "Generar XML SIGA", True)

        async def config_agencia():
            await xml_siga()
            await expect(dialogos.last).to_be_visible()
            await page.get_by_role("button", name="Configurar agencia").click()
            await expect(page.get_by_role("heading", name="Configuración de la agencia")).to_be_visible()

        async def nuevo_xml():
            await ir("/expedientes/nuevo")
            await page.get_by_role("button", name="Nuevo desde XML").click()

        async def nuevo_xml_leido():
            await nuevo_xml()
            await dialogos.last.locator("input[type=file]").set_input_files(xml)
            await page.get_by_role("button", name="Leer XML").click()
            await expect(dialogos.last.get_by_text(re.compile("Nada se guarda todavía|llenar el formulario a mano"))).to_be_visible()

        async def manifiesto():
            await primer_detalle("/logistica"); await menu(re.compile("Generar|Documentos|Acciones"), "Generar Manifiesto XML (SIGA)")

        async def manifiesto_consolidado():
            await primer_detalle("/logistica"); await menu(re.compile("Generar|Documentos|Acciones"), "Generar Manifiesto Consolidado XML (SIGA)")

        async def requisitos_estado():
            # El Expediente real no tiene requisitos pendientes en su paso siguiente: se simula en lectura
            # que está en Verificado y sin fecha de aprobación de despacho; el cambio nunca se guarda.
            await ir(EXPEDIENTE, simular="estado"); await editar()
            await page.get_by_role("button", name=re.compile("^Estado del expediente")).first.click()
            await page.get_by_role("menuitem", name="Despachado", exact=True).click()

        async def regresar_estado():
            await ir(EXPEDIENTE); await editar()
            await page.get_by_role("button", name=re.compile("^Estado del expediente")).first.click()
            await page.get_by_role("menuitem", name=re.compile("Regresar a un estado anterior")).click()

        async def convertir_gasto():
            await ir("/admin/cuentas-por-pagar", simular="cxp")
            await page.get_by_role("button", name="Convertir a Gasto Operativo").first.click()

        async def escanear_proveedor():
            await ir("/admin/cuentas-por-pagar")
            await page.get_by_role("button", name=re.compile("Nueva cuenta")).first.click()
            await page.get_by_role("button", name="Escanear factura (IA)").click()
            await expect(page.get_by_role("heading", name="Escanear factura de proveedor")).to_be_visible()

        async def escanear_proveedor_archivo():
            await escanear_proveedor()
            await page.locator("#cxp-archivo-factura").set_input_files(pdf)
            await expect(page.get_by_role("button", name="Extraer datos")).to_be_enabled()

        async def vincular_factura():
            await ir("/admin/facturacion")
            await page.get_by_role("button", name="Vincular").first.click()

        async def preliquidacion():
            await primer_detalle("/cotizaciones")
            await page.get_by_role("button", name="Calcular estimado").first.click()

        async def producto_dga():
            await ir("/admin/catalogo-productos-dga")
            await area.locator("tbody tr").first.locator("td").last.locator("button").first.click()

        async def detalle_programa():
            await ir("/academia/programas")
            await area.locator("button:has(svg.lucide-eye)").first.click()

        async def convertir_cotizacion():
            await ir("/expedientes/correo", simular="correo")
            await area.locator("button:not([disabled])").filter(has_text="Convertir en Cotización de Compra").first.click()

        def bloque(opcion):
            async def abrir():
                await ir("/admin/conciliacion-bancaria")
                await expect(area.locator("tbody tr").first).to_be_visible(timeout=30000)  # movimientos ya cargados
                await menu("Acciones en bloque", opcion)
            return abrir

        async def reglas_cuentas():
            await ir("/admin/conciliacion-bancaria")
            await page.get_by_role("button", name="Más acciones").click()
            await page.get_by_role("menuitem", name="Reglas y cuentas").click()

        async def tf_sin_uso():
            await ir("/admin/registro-diario")
            await page.get_by_role("button", name=re.compile("Números TF sin uso")).click()

        async def cambiar_tipo_documento():
            await ir(EXPEDIENTE); await tab("Documentos")
            await page.get_by_role("button", name="Cambiar tipo de documento").first.click()

        PREP = r"""()=>{const ds=[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].filter(d=>!d.closest('[data-radix-popper-content-wrapper]'));const d=ds[ds.length-1];
const vis=b=>b.getBoundingClientRect().height>0;const txt=b=>(b.textContent||'').trim().replace(/\s+/g,' ');
const pie=[...d.querySelectorAll('[data-slot="dialog-footer"],[data-slot="alert-dialog-footer"]')].filter(vis).pop();
const no=/^(cancelar|cerrar|volver|atr[aá]s|no,|descartar|omitir|ver |quitar|limpiar)/i;const acc=/^(guardar|crear|registrar|confirmar|aceptar|aplicar|importar|continuar|generar|subir|agregar|a[ñn]adir|actualizar|convertir|vincular|procesar|extraer|marcar|enviar|usar|leer|calcular|conciliar|ejecutar|simular|s[ií])/i;
const bs=[...(pie||d).querySelectorAll('button')].filter(b=>vis(b)&&txt(b)&&!no.test(txt(b))&&(pie||acc.test(txt(b))));const b=bs[bs.length-1];
document.querySelectorAll('[data-envio]').forEach(e=>e.removeAttribute('data-envio'));if(b)b.setAttribute('data-envio','1');
const f=b&&b.closest('form')||d.querySelector('form');const r=b&&b.getBoundingClientRect();
const sc=e=>{const s=getComputedStyle(e);return /(auto|scroll)/.test(s.overflowY)&&e.scrollHeight>e.clientHeight+1};
const barras=[d,...d.querySelectorAll('*')].filter(e=>e.tagName!=='TEXTAREA'&&e.clientHeight>40&&sc(e)).length;
return {titulo:((d.querySelector('h2')||{}).textContent||'').trim().slice(0,70),modo:d.hasAttribute('data-dialogo-fijo')?'fijo':d.hasAttribute('data-dialogo-auto')?'auto':d.hasAttribute('data-dialogo-visor')?'visor':d.getAttribute('role')==='alertdialog'?'aviso':'otro',
 formulario:!!f,pieComun:!!pie,botones:[...(pie||d).querySelectorAll('button')].filter(vis).map(txt).filter(Boolean).slice(-4),boton:b?txt(b):null,deshabilitado:!!b&&b.disabled,
 botonVisible:!!r&&r.top>=0&&r.bottom<=innerHeight,barrasVerticales:barras,campos:d.querySelectorAll('input:not([type=hidden]):not([type=file]),textarea,[role=combobox]').length}}"""

        async def comprobar_envio(nombre):
            """Con el guardado bloqueado: rellena lo vacío, pulsa el botón principal y anota qué se enviaría."""
            await page.set_viewport_size({"width": 1366, "height": 630})
            try:
                await page.wait_for_function(QUIETO, timeout=4000)
            except Exception:
                pass
            d = dialogos.last
            r = {"cuadro": nombre, **(await page.evaluate(PREP))}
            # Botón principal fuera del pie común (el pie solo trae «Cancelar»).
            otro = {"Cuentas por Pagar · Escanear factura de proveedor (archivo elegido)": "Extraer datos"}.get(nombre)
            if otro:
                await d.get_by_role("button", name=otro).evaluate("b=>{document.querySelectorAll('[data-envio]').forEach(e=>e.removeAttribute('data-envio'));b.setAttribute('data-envio','1')}")
                r["boton"], r["botonFueraDelPie"] = otro, True
            ins = d.locator("input:not([type=file]):not([type=checkbox]):not([type=radio]):not([type=hidden]):not([disabled]):not([readonly]), textarea:not([disabled]):not([readonly])")
            rellenos = []
            for i in range(await ins.count()):
                e = ins.nth(i)
                try:
                    if not await e.is_visible() or await e.input_value():
                        continue
                    t = (await e.get_attribute("type")) or "text"
                    modo = (await e.get_attribute("inputmode")) or ""
                    v = {"email": "prueba@ejemplo.com", "number": "7", "date": "2026-12-13", "tel": "8095550000"}.get(t, "7" if modo in ("decimal", "numeric") else "PRUEBA-ENVIO")
                    await e.fill(v, timeout=1500); rellenos.append(v)
                except Exception:
                    pass
            r["rellenos"] = len(rellenos)
            async def habilitado(ms):
                try:  # el botón se habilita cuando el cuadro termina de evaluar lo que leyó
                    await page.wait_for_function("()=>{const b=document.querySelector('[data-envio]');return !b||!b.disabled}", timeout=ms)
                    return True
                except Exception:
                    return False
            if not await habilitado(8000):
                # Falta elegir algo: marca la primera casilla y elige la primera opción de cada selector vacío.
                elegidos = []
                casilla = d.locator('[role=checkbox][data-state=unchecked]:not([disabled]), input[type=checkbox]:not(:checked):not([disabled]), input[type=radio]:not(:checked):not([disabled])').first
                if await casilla.count():
                    try:
                        await casilla.click(timeout=1500); elegidos.append("casilla")
                    except Exception:
                        pass
                combos = d.locator("[role=combobox]:not([disabled])")
                for i in range(await combos.count()):
                    if await habilitado(300):
                        break
                    try:
                        await combos.nth(i).click(timeout=1500)
                        op = page.locator("[role=option]:not([data-disabled])").first
                        await expect(op).to_be_visible(timeout=1500)
                        elegidos.append((await op.inner_text()).strip()[:40]); await op.click(timeout=1500)
                    except Exception:
                        await page.keyboard.press("Escape")
                for i in range(await ins.count()):  # campos que aparecen tras elegir (p. ej. el motivo)
                    try:
                        if await ins.nth(i).is_visible() and not await ins.nth(i).input_value():
                            await ins.nth(i).fill("PRUEBA-ENVIO", timeout=1000)
                    except Exception:
                        pass
                r["elegidoParaHabilitar"] = elegidos
                await habilitado(3000)
            if not otro:  # el pie puede haber cambiado de botones al terminar la evaluación
                r.update({k: v for k, v in (await page.evaluate(PREP)).items() if k in ("boton", "botonVisible", "botones")})
            else:
                r["botonVisible"] = await page.evaluate("()=>{const x=document.querySelector('[data-envio]').getBoundingClientRect();return x.top>=0&&x.bottom<=innerHeight}")
            r.update(await page.evaluate("()=>{const b=document.querySelector('[data-envio]');return b?{deshabilitado:b.disabled,boton:(b.textContent||'').trim().replace(/\\s+/g,' ')}:{}}"))
            bt = page.locator('[data-envio="1"]')
            if not r.get("boton") or not await bt.count():
                r["resultado"] = "sin botón de acción (cuadro informativo)"; return r
            if r["deshabilitado"]:
                r["resultado"] = "botón principal deshabilitado (falta un dato obligatorio que la prueba no rellena)"
                if capturas:
                    await page.screenshot(path=f'{capturas}/envio-{re.sub("[^a-z0-9]+", "-", nombre.lower())[:60]}.png')
                return r
            st["envio"] = []; n = await dialogos.count(); descargas = []
            local0 = await page.evaluate("()=>Object.fromEntries(Object.entries(localStorage))")
            page.on("download", lambda dl: descargas.append(dl.suggested_filename))
            await bt.click(timeout=4000)
            try:
                await page.wait_for_function("""(n)=>document.querySelectorAll('[role=dialog],[role=alertdialog]').length!==n||!!document.querySelector('[data-sonner-toast]')||!!document.querySelector('[role=dialog] [aria-invalid=true],[role=dialog] .text-destructive,[role=dialog] :invalid')""", arg=n, timeout=3500)
            except Exception:
                pass
            try:
                await page.wait_for_event("requestfailed", timeout=1500)
            except Exception:
                pass
            r["envios"] = st["envio"][:3]; st["envio"] = None
            r["descargas"] = descargas
            # Cuadros que guardan solo en este navegador (sin enviar nada al servidor).
            r["enEsteNavegador"] = await page.evaluate("(a)=>Object.entries(localStorage).filter(([k,v])=>a[k]!==v&&!/auth-token|ultimaActividad/.test(k)).map(([k,v])=>k+' = '+v.slice(0,300))", local0)
            r["avisos"] = [t.strip()[:140] for t in await page.locator("[data-sonner-toast]").all_inner_texts()][:3]
            r["cuadrosAbiertos"] = [n, await dialogos.count()]
            r["invalidos"] = await page.evaluate("()=>[...document.querySelectorAll('[role=dialog] :invalid,[role=dialog] [aria-invalid=true]')].filter(e=>e.tagName!=='FORM'&&e.tagName!=='FIELDSET').map(e=>e.name||e.id||e.placeholder||e.getAttribute('aria-label')||e.tagName).slice(0,5)")
            if capturas:
                await page.screenshot(path=f'{capturas}/envio-{re.sub("[^a-z0-9]+", "-", nombre.lower())[:60]}.png')
            return r

        RECETAS = [
            ("Expediente · Nuevo ítem", item_nuevo), ("Expediente · Editar ítem", item_editar),
            ("Expediente · Registrar recepción", recepcion), ("Expediente · Datos detectados", datos_detectados),
            ("Expediente · Aplicar certificado de origen a partidas", certificado_partidas),
            ("Expediente · Certificado de origen con lista larga (14 partidas simuladas)", certificado_partidas_larga),
            ("Expediente · XML Certificado de Origen", xml_certificado),
            ("Expediente · Configuración de la agencia", config_agencia),
            ("Nuevo Expediente · Nuevo desde XML (vacío)", nuevo_xml), ("Nuevo Expediente · Nuevo desde XML (archivo leído)", nuevo_xml_leido),
            ("Expediente · Seguimiento SIGA", seguimiento_siga), ("Expediente · XML SIGA", xml_siga),
            ("Logística · Manifiesto XML", manifiesto), ("Logística · Manifiesto Consolidado XML", manifiesto_consolidado),
            ("Expediente · Aviso de requisitos al cambiar de estado", requisitos_estado),
            ("Expediente · Regresar a un estado anterior", regresar_estado),
            ("Expediente · Cambiar tipo de documento (paso 1 de 2)", cambiar_tipo_documento),
            ("Cuentas por Pagar · Convertir a Gasto Operativo", convertir_gasto),
            ("Cuentas por Pagar · Escanear factura de proveedor (vacío)", escanear_proveedor),
            ("Cuentas por Pagar · Escanear factura de proveedor (archivo elegido)", escanear_proveedor_archivo),
            ("Facturación · Vincular factura", vincular_factura), ("Cotización de compras · Pre-Liquidación", preliquidacion),
            ("Catálogo de Productos DGA · Editar producto", producto_dga), ("Programas · Detalle de programa", detalle_programa),
            ("Correos · Convertir en Cotización de Compra", convertir_cotizacion),
            ("Conciliación · No aplica (anterior al Diario)", bloque(re.compile("^No aplica"))),
            ("Conciliación · Vincular comisiones con su pago", bloque(re.compile("^Vincular comisiones"))),
            ("Conciliación · Crear entradas por lote", bloque(re.compile("^Crear entradas por lote"))),
            ("Conciliación · Conciliar sugerencias exactas", bloque(re.compile("^Conciliar sugerencias exactas"))),
            ("Conciliación · Ejecutar conciliación automática", bloque(re.compile("Ejecutar conciliación automática"))),
            ("Conciliación · Conciliaciones automáticas (deshacer)", bloque(re.compile("^Conciliaciones automáticas"))),
            ("Conciliación · Reglas y cuentas", reglas_cuentas), ("Registro de Diario · Números TF sin uso", tf_sin_uso),
        ]

        for nombre, receta in RECETAS:
            if solos and not any(x in nombre.lower() for x in solos):
                continue
            n0 = len(bloqueadas)
            try:
                await receta()
                await expect(dialogos.last).to_be_visible(timeout=8000)
            except Exception as e:
                motivo = str(e).split("\n")[0][:160]
                sin_abrir.append((nombre, motivo))
                print(f"SIN ABRIR: {nombre}: {motivo}")
                try:
                    print((await page.locator("body").aria_snapshot())[-1500:])
                except Exception:
                    pass
                continue
            if envio:
                envios.append(await comprobar_envio(nombre))
                print("ENVIO", json.dumps(envios[-1], ensure_ascii=False))
                continue
            titulo, combos, fallos0 = None, 0, len(fallos)
            for tamano in TAMANOS:
                await page.evaluate("t=>document.documentElement.setAttribute('data-tamano-interfaz',t)", tamano)
                reg = {"pantalla": nombre.split(" · ")[0], "receta": nombre, "tamano": tamano, "medidas": {}}
                for etq, vw, vh in VENTANAS:
                    await page.set_viewport_size({"width": vw, "height": vh})
                    try:
                        await page.wait_for_function(QUIETO, timeout=4000)
                    except Exception:
                        print(f"AVISO {nombre} [{tamano}, {etq}]: la animación de apertura no terminó en 4 s; se mide igual")
                    m = await page.evaluate(MED)
                    if not m:
                        fallos.append(f"{nombre} [{tamano}, {etq}]: el cuadro se cerró solo"); break
                    titulo = m["titulo"] or nombre
                    reg["titulo"] = titulo; reg["medidas"][etq] = m; combos += 1
                    donde = f"{nombre} [{tamano}, {etq}]"
                    if m["fuera"] > 0:
                        fallos.append(f'{donde}: el cuadro se sale {m["fuera"]} px de la ventana')
                    elif m["botones"] and not (m["botonesVisibles"] and (m["mitad"] or {}).get("botones", True) and (m["final"] or {}).get("botones", True)):
                        fallos.append(f'{donde}: botones fuera de la vista ({"/".join(m["botones"])})')
                    if m["modo"] == "auto":
                        if m["mitad"] and m["mitad"]["titulo"] is False:
                            fallos.append(f"{donde}: el título se pierde al desplazar")
                        if m["dobleBarra"]:
                            fallos.append(f'{donde}: doble barra de desplazamiento ({m["dobleBarra"][0]})')
                        if m["pieAlBorde"] is False or m["cabAlBorde"] is False:
                            fallos.append(f"{donde}: cabecera o pie no llegan al borde del cuadro")
                    # El último control del cuerpo debe poder traerse a la vista (nada recortado sin barra).
                    alc = await page.evaluate(ALCANZA)
                    if alc is False:
                        fallos.append(f"{donde}: el último control del cuadro queda recortado y no se puede alcanzar")
                    m["ultimoControlAlcanzable"] = alc
                    if tamano == "compacta" and etq == "100%·630 real":
                        if capturas:
                            await page.screenshot(path=f'{capturas}/{re.sub("[^a-z0-9]+", "-", nombre.lower())[:70]}.png')
                        combo = dialogos.last.locator("[role=combobox]:not([disabled])").last
                        if m["modo"] in ("auto", "fijo") and await combo.count():
                            flotantes = await page.locator("[data-radix-popper-content-wrapper]").count()
                            try:
                                await combo.scroll_into_view_if_needed(timeout=1500)
                                await combo.click(timeout=1500)
                                await expect(page.locator("[role=listbox]").last).to_be_visible(timeout=1500)
                                await page.wait_for_function("()=>{const l=[...document.querySelectorAll('[role=listbox]')].pop();return !!l&&l.getAnimations().every(a=>a.playState==='finished')&&(l.parentElement?l.parentElement.getAnimations():[]).every(a=>a.playState==='finished')}", timeout=1500)
                                mm = await page.evaluate(MENU); m["menu"] = mm
                                if mm and not mm["encima"]:
                                    fallos.append(f"{donde}: el menú desplegable queda tapado")
                                await page.keyboard.press("Escape")
                                await expect(page.locator("[role=listbox]")).to_have_count(0, timeout=1500)
                            except Exception:
                                m["menu"] = "no se abrió"
                            if await page.locator("[data-radix-popper-content-wrapper]").count() > flotantes:
                                await page.keyboard.press("Escape")
                registros.append(reg)
            m1 = (registros[-1]["medidas"] or {}).get("100%·630 real", {})
            print(f'OK {nombre} → «{titulo}» · modo {m1.get("modo")} · {combos}/18 · alto {m1.get("alto")} de {m1.get("vh")} · contenido {m1.get("contenido")} · botones {m1.get("botones")} · fallos {len(fallos) - fallos0} · bloqueos {len(bloqueadas) - n0}')
        await c.close(); await b.close()
    if envio and salida:
        json.dump(envios, open(salida, "w"), ensure_ascii=False, indent=1)
    elif salida:
        with open(salida, "w") as f:
            for r in registros:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"Cuadros abiertos: {len({r['receta'] for r in registros})} · mediciones: {sum(len(r['medidas']) for r in registros)} · sin abrir: {len(sin_abrir)} · guardados bloqueados: {len(bloqueadas)} · fallos: {len(fallos)}")
    for x in dict.fromkeys(bloqueadas):
        print("BLOQUEADO:", x)
    for f in dict.fromkeys(fallos):
        print("FALLA:", f)
    sys.exit(1 if fallos or (sin_abrir and not solo) else 0)


if __name__ == "__main__":
    asyncio.run(main())
