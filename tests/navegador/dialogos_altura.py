"""Prueba de navegador: ningún cuadro de diálogo es más alto que la ventana y
sus botones de acción («Guardar», etc.) quedan a la vista sin desplazar.

Abre los cuadros reales de la vista previa con la sesión ya iniciada, bloquea todo
guardado, y mide cada cuadro en 80/100/125 % (1366 × 768 y altura real de ventana,
630 px) con los tres tamaños de interfaz. Sale con código 1 si algo falla.

    python3 tests/navegador/dialogos_altura.py [--solo TEXTO,TEXTO] [--tamano compacta|normal|amplia] [--capturas CARPETA] [--salida ARCHIVO.jsonl]

En la forma por defecto (`auto`) falla además si el título se pierde al desplazar, si hay doble barra,
si la cabecera o el pie no llegan al borde del cuadro o si un menú desplegable queda tapado por el pie.
"""
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

# Por defecto mide la vista previa; con DIALOGOS_BASE=https://… mide el sitio publicado con la misma sesión.
BASE = os.environ.get("DIALOGOS_BASE", "http://localhost:8080").rstrip("/")


async def contexto(b, **opciones):
    """Contexto con la sesión ya iniciada, en la vista previa o en el sitio publicado (mismo backend)."""
    if BASE.startswith("http://localhost"):
        return await signed_in_context(b, **opciones)
    d = json.load(open(os.path.expanduser("~/.cache/lovable-auth/session.json")))
    estado = {"cookies": [{**c, "url": BASE} for c in d.get("cookies", [])],
              "origins": [{"origin": BASE, "localStorage": [{"name": d["storage_key"], "value": json.dumps(d["session"])}]}]}
    return await b.new_context(storage_state=estado, **opciones)
EXPEDIENTE = "/expedientes/d83d6702-968f-48c0-94a1-cebd8761247a"  # 202611I404
PANTALLAS = [  # (nombre, ruta); las pestañas de cada pantalla se recorren solas
    ("Gastos Operativos", "/admin/gastos-operativos"),
    ("Facturación (e-CF)", "/admin/facturacion"),
    ("Pendientes de vincular", "/admin/facturacion/pendientes"),
    ("Plantillas", "/admin/plantillas-documentos"),
    ("Empleados", "/rrhh/empleados"),
    ("Novedades", "/admin/novedades"),
    ("Inscripciones", "/academia/inscripciones"),
    ("Cuentas por Pagar", "/admin/cuentas-por-pagar"),
    ("Cuentas por Cobrar", "/admin/cuentas-por-cobrar"),
    ("Reembolsos de Gastos", "/admin/reembolsos"),
    ("Honorarios de Terceros", "/admin/honorarios-terceros"),
    ("Detalle del Expediente", EXPEDIENTE),
    ("Expedientes", "/expedientes"),
    ("Correos", "/expedientes/correo"),
    ("Papelera de Expedientes", "/expedientes/papelera"),
    ("Pagos por Transferencia", "/admin/solicitudes-pago-transferencia"),
    ("Solicitudes de Pago (transporte)", "/admin/solicitudes-pago-transporte"),
    ("Conciliación Bancaria", "/admin/conciliacion-bancaria"),
    ("Cotizaciones de Servicios", "/admin/cotizaciones-servicios"),
    ("Catálogos", "/admin/catalogos"),
    ("Catálogo de Productos DGA", "/admin/catalogo-productos-dga"),
    ("Catálogo de Viajes", "/admin/catalogo-viajes-transporte"),
    ("Base normativa", "/admin/base-normativa"),
    ("Archivos sin uso", "/admin/archivos-sin-uso"),
    ("Usuarios", "/admin/usuarios"),
    ("Accesos de clientes", "/admin/accesos-clientes"),
    ("Clientes", "/clientes"),
    ("Transporte nuevo", "/transportes/nuevo"),
    ("Almacén", "/almacen"),
    ("Almacenes", "/almacenes"),
    ("Permisos", "/permisos"),
    ("Consulta Arancelaria", "/consulta-arancelaria"),
    ("Préstamos", "/rrhh/prestamos"),
    ("Préstamos a terceros", "/rrhh/prestamos-terceros"),
    ("Documentos Legales", "/legal/documentos"),
    ("Programas", "/academia/programas"),
    ("Estudiantes", "/academia/estudiantes"),
    ("Accesos de estudiantes", "/academia/accesos-estudiantes"),
    ("Logística nueva", "/logistica/nuevo"),
]
# Pantallas de detalle que se abren desde el primer registro de su listado (si no hay registros, se omiten).
DESDE_LISTADO = [("Detalle de Empleado", "/rrhh/empleados"), ("Detalle de Orden", "/ordenes"), ("Detalle de Cotización", "/cotizaciones")]
# Cuadros que la prueba debe encontrar sí o sí (si desaparecen, la prueba falla).
OBLIGATORIOS = [
    "Nuevo gasto operativo", "Registrar Factura e-CF", "Nueva plantilla", "Editar plantilla",
    "Nuevo empleado", "Agregar novedad", "Nueva inscripción", "Nueva cuenta por pagar",
]
TAMANOS = ["compacta", "normal", "amplia"]
VENTANAS = [(f"{z}%·{etq}", round(1366 * 100 / z), round(alto * 100 / z))
            for z in (80, 100, 125) for etq, alto in (("768", 768), ("630 real", 630))]

TAG = r"""(max)=>{document.querySelectorAll('[data-crawl]').forEach(e=>e.removeAttribute('data-crawl'));
const m=document.querySelector('[data-testid="area-trabajo"]')||document.querySelector('main');if(!m)return [];
const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&!e.disabled};
const nom=e=>(e.getAttribute('aria-label')||e.getAttribute('title')||e.textContent||'').trim().replace(/\s+/g,' ').slice(0,48);
const no=/eliminar|borrar|anular|descargar|exportar|excel|csv|imprimir|salir|actualizar|refrescar|columnas|grupos|filtros|enfoque|ordenar|siguiente|anterior|p[aá]gina|leer ahora|sincron|enviar|aprobar|rechazar|guardar|cancelar|descartar|copiar enlace|compartir|whatsapp|correo/i;
const si=/^(\+\s*)?(aplicar|corregir|dividir|completar|reabrir|releer|simular|remitentes|reglas|n[uú]meros tf|conciliaciones|conciliar|copiar recurrentes|nuev|agregar|a[ñn]adir|registrar|crear|importar|subir|invitar|solicitar|generar|escanear|editar|pago|pagar|cobro|abonar|adjuntar|cargar|vincular|convertir|configurar|cambiar|marcar|ver |vista previa|historial|papelera|estado de cuenta|pdf)/i;
const c=[];const vistos=new Set();
for(const b of m.querySelectorAll('button')){if(!vis(b)||b.closest('[role=tablist]'))continue;const n=nom(b);if(!n||!si.test(n)||no.test(n))continue;
 const enFila=!!b.closest('tbody');const k=(enFila?'fila:':'')+n;if(vistos.has(k))continue;vistos.add(k);c.push([b,n,enFila?'fila':'pantalla'])}
return c.slice(0,max).map(([b,n,o],i)=>{b.setAttribute('data-crawl',String(i));return {i,n,o}})}"""

MED = r"""()=>{const ds=[...document.querySelectorAll('[role=dialog],[role=alertdialog]')].filter(d=>d.getBoundingClientRect().height>0&&!d.closest('[data-sidebar]')&&!d.closest('[data-radix-popper-content-wrapper]'));const d=ds[ds.length-1];if(!d)return null;
const r=d.getBoundingClientRect();const vh=innerHeight;const sc=e=>{const s=getComputedStyle(e);return /(auto|scroll)/.test(s.overflowY)&&e.scrollHeight>e.clientHeight+1};
const acc=/^(guardar|cancelar|crear|registrar|confirmar|aceptar|aplicar|importar|cerrar|continuar|generar|subir|agregar|a[ñn]adir|invitar|solicitar|actualizar|convertir|vincular|procesar|extraer|marcar|copiar|enviar)/i;
const bs=[...d.querySelectorAll('button')].filter(b=>acc.test((b.textContent||'').trim())&&b.getBoundingClientRect().height>0);
const pies=[...d.querySelectorAll('[data-slot="dialog-footer"]')].filter(p=>p.getBoundingClientRect().height>0);const pie=pies[pies.length-1];
const fin=pie?[...pie.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().height>0):bs.filter(b=>/^(guardar|cancelar)/i.test((b.textContent||'').trim())).slice(-2);
const enV=b=>{const x=b.getBoundingClientRect();if(!(x.top>=-1&&x.bottom<=vh+1))return false;for(let a=b.parentElement;a&&a!==d.parentElement;a=a.parentElement){if(getComputedStyle(a).overflowY==='visible')continue;const y=a.getBoundingClientRect();if(x.top<y.top-1||x.bottom>y.bottom+1)return false}return true};
const tit=d.querySelector('h2');const cab=d.querySelector('[data-slot="dialog-header"]');
const modo=d.hasAttribute('data-dialogo-fijo')?'fijo':d.hasAttribute('data-dialogo-auto')?'auto':d.hasAttribute('data-dialogo-visor')?'visor':d.hasAttribute('data-dialogo-libre')?'libre':d.getAttribute('role')==='alertdialog'?'aviso':'sin marca';
const desp=sc(d);const max=d.scrollHeight-d.clientHeight;
const en=()=>({titulo:tit?enV(tit):null,botones:fin.every(enV)});
const ini=en();let mitad=null,final=null;if(desp){d.scrollTop=max/2;mitad=en();d.scrollTop=max;final=en();d.scrollTop=0}
const anid=[...d.querySelectorAll('*')].filter(e=>{if(e.tagName==='TEXTAREA'||e.clientHeight<=40||!sc(e))return false;for(let a=e.parentElement;a&&a!==d.parentElement;a=a.parentElement)if(sc(a))return true;return false}).map(e=>(e.className||e.tagName).toString().slice(0,60));
const pr=pie&&pie.getBoundingClientRect(),cr=cab&&cab.getBoundingClientRect();
return {titulo:((tit||{}).textContent||'').trim().replace(/\s+/g,' ').slice(0,70),rol:d.getAttribute('role'),modo,fijo:modo==='fijo',
 alto:Math.round(r.height),vh,fuera:Math.max(0,Math.round(r.bottom-vh),Math.round(-r.top)),despPropio:desp,contenido:d.scrollHeight,
 tituloVisible:ini.titulo,botones:fin.map(b=>(b.textContent||'').trim().slice(0,24)),botonesVisibles:ini.botones,mitad,final,
 dobleBarra:anid,pies:pies.length,pieAlBorde:pr?Math.abs(pr.bottom-r.bottom)<=2&&Math.abs(pr.left-r.left)<=2&&Math.abs(pr.right-r.right)<=2:null,
 cabAlBorde:cr?Math.abs(cr.top-r.top)<=2&&Math.abs(cr.left-r.left)<=2&&Math.abs(cr.right-r.right)<=2:null,
 pasos:/paso\s*\d|siguiente|anterior|continuar|revisar/i.test(d.textContent||''),
 tamano:document.documentElement.getAttribute('data-tamano-interfaz'),control:getComputedStyle(document.documentElement).getPropertyValue('--control-interfaz').trim()}}"""

# Menú desplegable del último selector del cuadro: debe abrirse por encima del pie de botones.
MENU = r"""()=>{const l=[...document.querySelectorAll('[role=listbox]')].filter(e=>e.getBoundingClientRect().height>0).pop();if(!l)return null;
const lr=l.getBoundingClientRect();const o=[...l.querySelectorAll('[role=option]')].find(e=>{const y=e.getBoundingClientRect();return y.top>=Math.max(0,lr.top)&&y.bottom<=Math.min(innerHeight,lr.bottom)})||l;const x=o.getBoundingClientRect();const e=document.elementFromPoint(x.left+x.width/2,x.top+Math.min(x.height/2,10));
return {encima:!!e&&l.contains(e),dentro:x.top>=-1&&x.top<innerHeight}}"""

QUIETO = """()=>{const ds=[...document.querySelectorAll('[role=dialog],[role=alertdialog]')];const d=ds[ds.length-1];
return !!d&&d.getAnimations().every(a=>a.playState==='finished')&&new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))}"""


def arg(nombre):
    return sys.argv[sys.argv.index(nombre) + 1] if nombre in sys.argv else None


async def main():
    solo, capturas, salida, un_tamano = arg("--solo"), arg("--capturas"), arg("--salida"), arg("--tamano")
    solos = [x.strip().lower() for x in solo.split(",")] if solo else None
    registros, fallos, encontrados, bloqueadas = [], [], set(), 0
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        for tamano in ([un_tamano] if un_tamano else TAMANOS):
            c = await contexto(b, viewport={"width": 1366, "height": 768})
            page = await c.new_page()
            st = {"armado": False}

            async def guard(route):
                nonlocal bloqueadas
                r = route.request
                if r.method in ("GET", "HEAD", "OPTIONS") or "/auth/v1/token" in r.url:
                    await route.continue_()
                elif st["armado"] or (("/rest/v1/" in r.url or "/storage/v1/" in r.url) and "/rpc/" not in r.url and "/object/sign/" not in r.url):
                    bloqueadas += 1
                    await route.abort()
                else:
                    await route.continue_()

            await c.route("**/*", guard)
            page.on("dialog", lambda d: asyncio.ensure_future(d.dismiss()))
            dialogos = page.locator("[role=dialog],[role=alertdialog]")

            async def cargar(ruta, pestana=None):
                st["armado"] = False
                await page.set_viewport_size({"width": 1366, "height": 768})
                await page.goto(BASE + ruta, wait_until="domcontentloaded")
                await expect(page.locator('[data-testid="area-trabajo"] button, main button').filter(visible=True).first).to_be_visible(timeout=30000)
                try:
                    await expect(page.locator('[data-testid="area-trabajo"] tbody tr, main tbody tr').first).to_be_visible(timeout=4000)
                except AssertionError:
                    pass
                await page.evaluate("t=>document.documentElement.setAttribute('data-tamano-interfaz',t)", tamano)
                st["armado"] = True
                if pestana:
                    await page.get_by_role("tab", name=pestana, exact=True).click()
                    await expect(page.get_by_role("tab", name=pestana, exact=True)).to_have_attribute("data-state", "active")

            async def cerrar():
                for _ in range(4):
                    if await dialogos.count() == 0:
                        return True
                    await page.keyboard.press("Escape")
                    try:
                        await expect(dialogos).to_have_count(0, timeout=1200)
                    except AssertionError:
                        pass
                return await dialogos.count() == 0

            pantallas = list(PANTALLAS)
            for nombre, listado in DESDE_LISTADO:
                if solos and not any(x in nombre.lower() for x in solos):
                    continue
                try:
                    await cargar(listado)
                    hrefs = await page.locator(f'a[href^="{listado}/"]').evaluate_all("es=>es.map(e=>e.getAttribute('href'))")
                    hrefs = [h for h in hrefs if re.search(r"/[0-9a-f-]{36}$", h)]
                    if hrefs:
                        pantallas.append((nombre, hrefs[0]))
                except Exception:
                    pass
            for nombre, ruta in pantallas:
                if solos and not any(x in nombre.lower() for x in solos):
                    continue
                try:
                    await cargar(ruta)
                except Exception as e:
                    fallos.append(f"{nombre} [{tamano}]: no cargó ({str(e)[:80]})")
                    continue
                pestanas = [t.strip() for t in await page.locator('[data-testid="area-trabajo"] [role=tab], main [role=tab]').all_inner_texts() if t.strip()][:14] or [None]
                for pestana in pestanas:
                    try:
                        if pestana:
                            await cargar(ruta, pestana)
                        cands = await page.evaluate(TAG, 40)
                    except Exception as e:
                        registros.append({"pantalla": nombre, "pestana": pestana, "tamano": tamano, "error": str(e)[:120]})
                        continue
                    url0 = page.url
                    for cnd in cands:
                        reg = {"pantalla": nombre, "pestana": pestana, "tamano": tamano, "boton": cnd["n"], "origen": cnd["o"]}
                        try:
                            loc = page.locator(f'[data-crawl="{cnd["i"]}"]')
                            if await loc.count() == 0:
                                await cargar(ruta, pestana)
                                await page.evaluate(TAG, 40)
                            await loc.click(timeout=4000)
                            try:
                                await expect(dialogos.last).to_be_visible(timeout=1500)
                            except AssertionError:
                                reg["sinCuadro"] = True
                            else:
                                reg["medidas"] = {}
                                for etq, vw, vh in VENTANAS:
                                    await page.set_viewport_size({"width": vw, "height": vh})
                                    await page.wait_for_function(QUIETO, timeout=4000)
                                    m = await page.evaluate(MED)
                                    if not m:
                                        break
                                    reg["titulo"] = m["titulo"] or cnd["n"]
                                    reg["medidas"][etq] = m
                                    donde = f'{nombre} · {reg["titulo"]} [{tamano}, {etq}]'
                                    if m["fuera"] > 0:
                                        fallos.append(f'{donde}: el cuadro se sale {m["fuera"]} px de la ventana')
                                    elif m["botones"] and not (m["botonesVisibles"] and (m["mitad"] or {}).get("botones", True) and (m["final"] or {}).get("botones", True)):
                                        fallos.append(f'{donde}: botones fuera de la vista ({"/".join(m["botones"])})')
                                    if m["modo"] == "auto":
                                        if m["mitad"] and m["mitad"]["titulo"] is False:
                                            fallos.append(f'{donde}: el título se pierde al desplazar')
                                        if m["dobleBarra"]:
                                            fallos.append(f'{donde}: doble barra de desplazamiento ({m["dobleBarra"][0]})')
                                        if m["pieAlBorde"] is False or m["cabAlBorde"] is False:
                                            fallos.append(f'{donde}: cabecera o pie no llegan al borde del cuadro')
                                    if tamano == "compacta" and etq == "100%·630 real" and m["modo"] == "auto":
                                        combo = dialogos.last.locator("[role=combobox]:not([disabled])").last
                                        if await combo.count():
                                            flotantes = await page.locator("[data-radix-popper-content-wrapper]").count()
                                            try:
                                                await combo.scroll_into_view_if_needed(timeout=1500)
                                                await combo.click(timeout=1500)
                                                await expect(page.locator("[role=listbox]").last).to_be_visible(timeout=1500)
                                                await page.wait_for_function("()=>{const l=[...document.querySelectorAll('[role=listbox]')].pop();return !!l&&l.getAnimations().every(a=>a.playState==='finished')&&(l.parentElement?l.parentElement.getAnimations():[]).every(a=>a.playState==='finished')}", timeout=1500)
                                                mm = await page.evaluate(MENU)
                                                m["menu"] = mm
                                                if mm and not mm["encima"]:
                                                    fallos.append(f'{donde}: el menú desplegable queda tapado')
                                                await page.keyboard.press("Escape")
                                                await expect(page.locator("[role=listbox]")).to_have_count(0, timeout=1500)
                                            except Exception:
                                                m["menu"] = "no se abrió"
                                            if await page.locator("[data-radix-popper-content-wrapper]").count() > flotantes:
                                                await page.keyboard.press("Escape")
                                            if await dialogos.count() == 0:
                                                break
                                    if capturas and etq == "100%·630 real":
                                        await page.screenshot(path=f'{capturas}/{re.sub("[^a-z0-9]+", "-", (nombre + "-" + reg["titulo"]).lower())[:70]}-{tamano}.png')
                                if reg.get("titulo"):
                                    encontrados.add(reg["titulo"])
                                await page.set_viewport_size({"width": 1366, "height": 768})
                            if not await cerrar() or page.url != url0:
                                await cargar(ruta, pestana)
                                await page.evaluate(TAG, 40)
                        except Exception as e:
                            reg["error"] = str(e)[:120]
                            try:
                                await cargar(ruta, pestana)
                                await page.evaluate(TAG, 40)
                            except Exception:
                                pass
                        registros.append(reg)
            await c.close()
        await b.close()
    if not solo:
        for t in OBLIGATORIOS:
            if t not in encontrados:
                fallos.append(f"No se pudo abrir el cuadro obligatorio «{t}»")
    if salida:
        with open(salida, "w") as f:
            for r in registros:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
    medidos = sum(len(r.get("medidas", {})) for r in registros)
    print(f"Cuadros distintos: {len(encontrados)} · mediciones: {medidos} · guardados bloqueados: {bloqueadas} · fallos: {len(fallos)}")
    for f in dict.fromkeys(fallos):
        print("FALLA:", f)
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    asyncio.run(main())
