"""Medición dirigida de cuadros que el recorrido general no abre solo (hay que entrar en modo
Editar, abrir un menú, desplegar una sección o tener una lectura pendiente).

Usa el Expediente 202611I404 y registros reales de la vista previa con TODO guardado bloqueado.
Cada cuadro se abre una vez y se mide en los tres tamaños de interfaz × 6 ventanas (80/100/125 % a
768 y 630 px). Las lecturas «pendientes» se simulan cambiando solo la respuesta de lectura en el
navegador; nada se escribe. Sale con código 1 si un cuadro falla la medición.

    python3 tests/navegador/dialogos_dirigidos.py [--solo TEXTO,TEXTO] [--capturas CARPETA] [--salida ARCHIVO.jsonl]
"""
import asyncio, json, re, sys, os, tempfile
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

sys.path.insert(0, os.path.dirname(__file__))
from dialogos_altura import BASE, EXPEDIENTE, MED, MENU, QUIETO, TAMANOS, VENTANAS, arg  # noqa: E402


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


def _solicitud_pendiente(filas):
    for d in filas:
        if "estado" in d:
            d["estado"] = "pendiente"


# Simulaciones de LECTURA (tabla, cambio en las filas recibidas, [otra consulta de lectura]).
SIMULA = {
    "lecturas": ("documentos", _lecturas_pendientes),
    "estado": ("expedientes", _estado_verificado),
    "cxp": ("cuentas_por_pagar", _cxp_convertible),
    "correo": ("solicitudes_correo", _solicitud_pendiente,
               lambda u: u.replace("estado=eq.pendiente", "estado=eq.confirmada") + ("&limit=2" if "offset=0" in u or "offset" not in u else "&limit=0")),
}
XML_PRUEBA = """<?xml version="1.0" encoding="UTF-8"?><ImportDUA><ImpDeclaration><Remark>PRUEBA DE MEDICION</Remark></ImpDeclaration></ImportDUA>"""
PDF_PRUEBA = b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n"


async def main():
    solo, capturas, salida = arg("--solo"), arg("--capturas"), arg("--salida")
    solos = [x.strip().lower() for x in solo.split(",")] if solo else None
    tmp = tempfile.mkdtemp()
    xml, pdf = os.path.join(tmp, "prueba-medicion.xml"), os.path.join(tmp, "prueba-medicion.pdf")
    open(xml, "w").write(XML_PRUEBA); open(pdf, "wb").write(PDF_PRUEBA)
    registros, fallos, sin_abrir, bloqueadas = [], [], [], []
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        c = await signed_in_context(b, viewport={"width": 1366, "height": 768})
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
                        await route.fulfill(status=200, headers={**resp.headers, "content-range": f"0-{max(len(filas) - 1, 0)}/{len(filas)}"} if isinstance(datos, list) else resp.headers, body=json.dumps(datos))
                    except ValueError:
                        await route.fulfill(response=resp)
                else:
                    await route.continue_()
            elif st["armado"] or (("/rest/v1/" in r.url or "/storage/v1/" in r.url) and "/rpc/" not in r.url and "/object/sign/" not in r.url):
                bloqueadas.append(f"{r.method} {r.url.split('?')[0][-70:]}")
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
            enlace = page.locator(f'a[href^="{listado}/"]').first
            await expect(enlace).to_be_attached(timeout=15000)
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
                await ir("/admin/conciliacion-bancaria"); await menu("Acciones en bloque", opcion)
            return abrir

        async def reglas_cuentas():
            await ir("/admin/conciliacion-bancaria")
            await page.get_by_role("button", name="Reglas y cuentas").click()

        async def tf_sin_uso():
            await ir("/admin/registro-diario")
            await page.get_by_role("button", name=re.compile("Números TF sin uso")).click()

        async def cambiar_tipo_documento():
            await ir(EXPEDIENTE); await tab("Documentos")
            await page.get_by_role("button", name="Cambiar tipo de documento").first.click()

        RECETAS = [
            ("Expediente · Nuevo ítem", item_nuevo), ("Expediente · Editar ítem", item_editar),
            ("Expediente · Registrar recepción", recepcion), ("Expediente · Datos detectados", datos_detectados),
            ("Expediente · Aplicar certificado de origen a partidas", certificado_partidas),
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
    if salida:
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
