"""Regression for the common table zone, tramo 3: Productos DGA, Solicitudes de Pago (transporte), Correos (Registro),
Archivos sin uso (three tabs), Consulta Arancelaria and Conciliación Bancaria.
Business writes are blocked; preference writes are answered locally (nothing reaches the account).
Run: python3 tests/navegador/tablas_tramo3.py --pantalla correos --salida /tmp/t.json --capturas /tmp/cap
Matrix: real browser zoom through the device pixel ratio (100/125/150 % of a 1366 px wide window) x Compacta/Normal/Amplia
x 768 px (and 630 px at 100/125 %) x menu abierto/cerrado/flotante. At 150 % the window is 911 px wide and the app uses its
narrow layout, so only one menu state exists there.
Fails on page overflow, nested scroll, hidden or non-sticky Acciones, loose header, fewer whole rows than the screen's
minimum, the assistant covering the last row's actions, the work area scrolling at 100/125 % (768 px) instead of the summary
folding, a broken «Columnas» menu or summary, group/empty rows out of step with the visible columns, a long list that lost
rows, changed search/filters/paging in Consulta Arancelaria, a purge without the typed confirmation, or any console error.
"""
import asyncio, argparse, json, re
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

P=dict
PANTALLAS = {
 'productos': P(ruta='/admin/catalogo-productos-dga', zona='Productos cargados', pref='tabla-columnas:productos-dga:v1', ocultar='Marca', id='marca', columnas=13, extra=0, resumen='carga', prefResumen='tabla-resumen:productos-dga:v1', filas=8),
 'solicitudes': P(ruta='/admin/solicitudes-pago-transporte', zona='Solicitudes de Pago de Transporte', pref='tabla-columnas:solicitudes-pago-transporte:v1', ocultar='Ruta', id='ruta', columnas=9, extra=0, resumen='totales', prefResumen='tabla-resumen:solicitudes-pago-transporte:v1', filas=8),
 'correos': P(ruta='/expedientes/correo', pestana='Registro de correos', zona='Registro de correos recibidos', pref='tabla-columnas:correos-registro:v1', ocultar='Intentos', id='intentos', columnas=6, extra=1, resumen='nota', prefResumen='tabla-resumen:correos-registro:v1', filas=100, minFilas=2),
 'correos-solicitudes': P(ruta='/expedientes/correo', zona='Solicitudes recibidas por correo', pref='tabla-columnas:correos-solicitudes:v1', ocultar='Producto', id='producto', columnas=8, extra=1, resumen=None, prefResumen=None, filas=70, simularSolicitudes=70, minFilas=5, minFilas125=5),
 'archivos': P(ruta='/admin/archivos-sin-uso', zona='Archivos sin uso', pref='tabla-columnas:archivos-sin-uso:v1', ocultar='Subido', id='subido', columnas=5, extra=1, resumen='resumen', prefResumen='tabla-resumen:archivos-sin-uso:v1', filas=100),
 'arancel': P(ruta='/consulta-arancelaria', zona='Partidas del arancel', pref='tabla-columnas:consulta-arancelaria:v1', ocultar='Capítulo', id='capitulo', columnas=5, extra=0, resumen=None, prefResumen=None, filas=50, sinAcciones=True),
 'conciliacion': P(ruta='/admin/conciliacion-bancaria', zona='Movimientos bancarios', pref='tabla-columnas:conciliacion-bancaria:v1', ocultar='Referencia', id='referencia', columnas=9, extra=0, resumen='saldos', prefResumen='tabla-resumen:conciliacion-bancaria:v1', filas=50, minFilas=3),
}
MEDIR = r"""(sinAcciones)=>{const z=document.querySelector('.tabla-zona'),m=document.querySelector('main'),t=z.querySelector('table'),marco=z.parentElement;
const sc=e=>/(auto|scroll)/.test(getComputedStyle(e).overflowY)&&e.scrollHeight>e.clientHeight+1;
const minimo=parseFloat(getComputedStyle(marco).minHeight);
const mainOverflow=m.scrollHeight-m.clientHeight; m.scrollTop=0; z.scrollTop=0;
const barra0=marco.querySelector('.tabla-barra[data-orientation="horizontal"]')?.getBoundingClientRect();
const barraALaVista=!barra0||barra0.height===0||barra0.bottom<=innerHeight+1;
const r0=z.getBoundingClientRect(),h0=t.tHead.rows[0].cells[0].getBoundingClientRect(),lim0=Math.min(r0.bottom-8,innerHeight);
const filasSinBajar=[...t.tBodies[0].rows].filter(x=>{const q=x.getBoundingClientRect();return q.height>0&&q.top>=h0.bottom-1&&q.bottom<=lim0+1}).length;
m.scrollTop=m.scrollHeight;
const anc=[];for(let a=marco.parentElement;a&&a!==m;a=a.parentElement)if(sc(a))anc.push(a.className);
const max=z.scrollWidth-z.clientWidth; const out={};
for(const [k,x] of [['der',max],['izq',0]]){z.scrollLeft=x;const r=z.getBoundingClientRect();
 const vis=[...t.querySelectorAll(':scope > tbody > tr > [data-tabla-acciones]')].filter(a=>{const q=a.getBoundingClientRect();return q.height>0&&q.bottom>r.top+40&&q.top<r.bottom-12});
 out[k]={n:vis.length,mal:vis.filter(a=>{const q=a.getBoundingClientRect();return q.right>r.right+1||q.left<r.left-1||getComputedStyle(a).position!=='sticky'}).length};
 if(k==='der'){out.grupoFuera=[...t.querySelectorAll('.tabla-grupo-contenido')].filter(g=>{const q=g.getBoundingClientRect();return q.height>0&&q.bottom>r.top&&q.top<r.bottom&&(q.right>r.right+1||q.left<r.left-1)}).length}}
const r=z.getBoundingClientRect(),h=t.tHead.rows[0].cells[0].getBoundingClientRect(),lim=Math.min(r.bottom-8,innerHeight);
const filas=[...t.tBodies[0].rows].filter(x=>{const q=x.getBoundingClientRect();return q.height>0&&q.top>=h.bottom-1&&q.bottom<=lim+1}).length;
const bar=marco.querySelector('.tabla-barra[data-orientation="horizontal"]'),br=bar?.getBoundingClientRect();
z.scrollTop=Math.min(300,z.scrollHeight-z.clientHeight);const fijo=Math.abs(t.tHead.rows[0].cells[0].getBoundingClientRect().top-z.getBoundingClientRect().top)<=2;z.scrollTop=0;
return {anchoPagina:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth,desplazaPagina:Math.max(0,mainOverflow),modo:mainOverflow<=1?'ajustada':'minimo',
 altoZona:Math.round(r.height),minimo,zonaBottom:Math.round(r.bottom),vh:innerHeight,ancestros:anc,anidados:[...z.querySelectorAll('*')].filter(sc).length,
 acciones:out,encabezadoFijo:fijo,filasEnteras:filas,filasSinBajar,barraALaVista,desbordeTabla:max,barraVisible:!!br&&br.height>0,barraBottom:br?Math.round(br.bottom):null,resumen:document.querySelector('[data-tabla-resumen]')?.dataset.tablaResumen??null,columnas:t.tHead.rows[0].cells.length,dpr:devicePixelRatio,filasTotales:t.tBodies[0].rows.length}}"""
FIN = r"""()=>{const z=document.querySelector('.tabla-zona'),t=z.querySelector('table'),m=document.querySelector('main');m.scrollTop=m.scrollHeight;z.scrollTop=z.scrollHeight;z.scrollLeft=z.scrollWidth;
const r=z.getBoundingClientRect(),bt=document.querySelector('button[aria-label^="Abrir "]');if(!bt)return {sinAsistente:true,alFinal:z.scrollTop>=z.scrollHeight-z.clientHeight-1};const b=bt.getBoundingClientRect(),a={l:b.left-4,t:b.top-4,r:b.right+4,b:b.bottom+4};
const filas=[...t.querySelectorAll(':scope > tbody > tr')].filter(x=>x.getBoundingClientRect().height>0&&x.querySelector(':scope > [data-tabla-acciones] :is(button,a)'));
const ult=filas[filas.length-1],btns=ult?[...ult.querySelectorAll(':scope > [data-tabla-acciones] :is(button,a)')].map(x=>x.getBoundingClientRect()):[];
const ultFila=[...t.tBodies[0].rows].filter(x=>x.getBoundingClientRect().height>0).pop().getBoundingClientRect();
const th=t.tHead.querySelector('[data-tabla-acciones]');let aire=null;if(th){const g=document.createRange();g.selectNodeContents(th);aire=Math.round(r.right-g.getBoundingClientRect().right)}
return {botones:btns.length,solape:Math.max(0,...btns.map(q=>Math.max(0,Math.min(q.right,a.r)-Math.max(q.left,a.l))*Math.max(0,Math.min(q.bottom,a.b)-Math.max(q.top,a.t)))),
 despeje:Math.round(b.top-(btns.length?Math.max(...btns.map(q=>q.bottom)):ultFila.bottom)),aire,alFinal:z.scrollTop>=z.scrollHeight-z.clientHeight-1}}"""
SPANS = r"""()=>{const t=document.querySelector('.tabla-zona table'),n=t.tHead.rows[0].cells.length;
return {n,malas:[...t.querySelectorAll(':scope > tbody > tr, :scope > tfoot > tr')].filter(x=>[...x.cells].reduce((s,c)=>s+c.colSpan,0)!==n).map(x=>x.dataset.tablaFila||'dato'),
 grupos:t.querySelectorAll('tr[data-tabla-fila="grupo"]').length,filas:t.tBodies[0].rows.length,
 encabezados:[...t.tHead.rows[0].cells].map(c=>c.innerText.trim())}}"""

async def main():
 ap=argparse.ArgumentParser();ap.add_argument('--pantalla',required=True,choices=PANTALLAS);ap.add_argument('--salida',default='/tmp/tablas-tramo3.json');ap.add_argument('--capturas',default='/tmp/tablas-tramo3-capturas');ap.add_argument('--zooms',default='100,125,150')
 args=ap.parse_args();cfg=PANTALLAS[args.pantalla];cap=Path(args.capturas);cap.mkdir(parents=True,exist_ok=True);res=[];errores=[];bloqueadas=[];prefs=[];extra={};fallosFilas=[];solicitudesSimuladas=[]
 sinAcc=bool(cfg.get('sinAcciones'));minFilas=cfg.get('minFilas',5)
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True)
  async def guardia(route):
   q=route.request
   # The person's own saved column/summary choices must not change what the test expects: read them as «never chose».
   if cfg.get('simularSolicitudes') and q.method=='GET' and '/rest/v1/solicitudes_correo' in q.url:
    # Read real discarded requests and present the first 70 as pending only in this browser response.
    respuesta=await route.fetch(url=q.url.replace('estado=eq.pendiente','estado=eq.descartada'))
    filas=(await respuesta.json())[:cfg['simularSolicitudes']]
    solicitudesSimuladas[:]=filas
    await route.fulfill(status=200,content_type='application/json',headers={'content-range':f'0-{len(filas)-1}/{len(filas)}'},body=json.dumps(filas))
   elif q.method=='GET' and 'preferencias_usuario' in q.url and 'clave=eq.tabla-' in q.url: await route.fulfill(status=200,content_type='application/json',body='[]')
   elif q.method in ('GET','HEAD','OPTIONS') or '/auth/v1/token' in q.url or '/rpc/' in q.url or '/object/sign/' in q.url: await route.continue_()
   elif 'preferencias_usuario' in q.url:
    prefs.append(json.loads(q.post_data or 'null'));await route.fulfill(status=201,content_type='application/json',body='[]')
   else: bloqueadas.append(q.method+' '+q.url.split('?')[0][-60:]);await route.abort()
  async def nueva(zoom):
   c=await signed_in_context(b,viewport={'width':1366,'height':768},device_scale_factor=zoom/100)
   await c.route('**/*',guardia);page=await c.new_page()
   page.on('pageerror',lambda e:errores.append(str(e)[:300]))
   page.on('console',lambda m:errores.append(m.text[:300]) if m.type=='error' and 'Failed to load resource' not in m.text and 'Failed to fetch' not in m.text else None)
   return c,page
  async def abrir(page,recargar=False):
   if recargar: await page.reload(wait_until='domcontentloaded')
   else: await page.goto('http://localhost:8080'+cfg['ruta'],wait_until='domcontentloaded')
   if cfg.get('pestana'):
    t=page.get_by_role('tab',name=cfg['pestana'],exact=True);await expect(t).to_be_visible(timeout=30000);await t.focus();await page.keyboard.press('Enter');await expect(t).to_have_attribute('aria-selected','true')
   zona=page.get_by_role('region',name=cfg['zona'],exact=True)
   await expect(zona).to_be_visible(timeout=40000);await expect(zona.locator('table > tbody > tr').nth(1)).to_be_visible(timeout=40000)
   await expect(page.get_by_role('cell',name='Cargando…',exact=True)).to_have_count(0)
   return zona
  page=None
  try:
   for zoom in [int(x) for x in args.zooms.split(',')]:
    c,page=await nueva(zoom);zona=await abrir(page)
    filas0=await zona.locator('table > tbody > tr').count();assert filas0>=cfg['filas'],('faltan filas reales: la lista no llegó completa',filas0)
    assert (await page.evaluate(SPANS))['n']==cfg['columnas']+cfg['extra']
    estrecha=round(1366*100/zoom)<1000
    for tam,etq in [('compacta','Compacta · 12–13 px'),('normal','Normal · 13 px'),('amplia','Amplia · 14 px')]:
     await page.set_viewport_size({'width':1366,'height':768})
     await page.get_by_role('button',name='Tamaño de interfaz',exact=True).click()
     await page.get_by_role('menuitemradio',name=etq,exact=True).click()
     await expect(page.locator('.interfaz-escritorio-previa')).to_have_attribute('data-tamano-interfaz',tam)
     for alto in ([768] if estrecha else [768,630]):
      W,H=round(1366*100/zoom),round(alto*100/zoom);await page.set_viewport_size({'width':W,'height':H})
      for menu in (['estrecha'] if estrecha else ['abierto','cerrado','flotante']):
       if not estrecha:
        abierto=await page.locator('[data-state="expanded"][data-side="left"]').count()>0;quiero=menu=='abierto'
        if abierto!=quiero:
         boton=page.get_by_test_id('barra-superior').get_by_role('button',name='Toggle Sidebar',exact=True)
         if abierto and W<1200: await boton.focus();await page.keyboard.press('Enter')
         else: await boton.click()
        await expect(page.locator('[data-side="left"][data-state]')).to_have_attribute('data-state','expanded' if quiero else 'collapsed')
        await page.wait_for_function("()=>!document.getAnimations().some(a=>a.playState==='running' && a.effect?.target?.closest('[data-side]'))")
        if menu=='flotante':
         await page.get_by_role('button',name='FINANZAS: abrir opciones',exact=True).click()
         await expect(page.get_by_role('button',name='Fijar menú abierto',exact=True)).to_be_visible()
       await expect(zona).to_be_visible()
       # The summary folds by itself when the minimum rows plus the bar would not fit.
       await page.wait_for_function("()=>{const r=document.querySelector('[data-tabla-resumen]'),m=document.querySelector('main');return !r||innerWidth<768||r.dataset.tablaResumen!=='abierto'||m.scrollHeight-m.clientHeight<=1}")
       d=await page.evaluate(MEDIR,sinAcc);d.update(pantalla=args.pantalla,tamano=tam,zoom=zoom,alto=alto,menu=menu)
       assert abs(d['dpr']-zoom/100)<0.01,d
       assert d['anchoPagina']<=1,d
       assert not d['ancestros'] and not d['anidados'],d
       if not sinAcc:
        assert d['acciones']['der']['n']>0 and d['acciones']['der']['mal']==0 and d['acciones']['izq']['mal']==0 and d['acciones']['izq']['n']>0,d
       assert d['acciones'].get('grupoFuera',0)==0,d
       assert d['encabezadoFijo'],d
       if not estrecha:
        if alto==768: assert d['modo']=='ajustada' and d['barraALaVista'],('la barra no queda a la vista sin desplazar el área',d)
        minimoExigido=cfg.get('minFilas125',minFilas) if zoom==125 else minFilas
        if d['filasEnteras']<minimoExigido: fallosFilas.append({'zoom':zoom,'tamano':tam,'alto':alto,'menu':menu,'filas':d['filasEnteras'],'exigidas':minimoExigido})
        if d['modo']=='ajustada': assert d['zonaBottom']<=d['vh']+1 and d['vh']-d['zonaBottom']<=70,d
        else: assert d['altoZona']<=d['minimo']+2 and d['zonaBottom']<=d['vh']+1,d
       if d['desbordeTabla']>1: assert d['barraVisible'] and abs(d['barraBottom']-d['zonaBottom'])<=2,d
       f=await page.evaluate(FIN);assert f['alFinal'],(f,d)
       if not f.get('sinAsistente'):
        assert f['solape']==0 and f['despeje']>=0,(f,d)
        if f['aire'] is not None: assert f['aire']>=14,(f,d)
       d.update(solapeAsistente=f.get('solape'),despejeAsistente=f.get('despeje'),aireAcciones=f.get('aire'))
       res.append(d);print('OK',zoom,tam,alto,menu,d['modo'],d['resumen'],'filas',d['filasEnteras'],'sinBajar',d['filasSinBajar'],'barra',d['barraALaVista'],'zona',d['altoZona'],'desb',d['desbordeTabla'],flush=True)
       if tam=='normal' and alto==768 and menu in ('abierto','estrecha'):
        await page.evaluate("()=>{const z=document.querySelector('.tabla-zona');z.scrollTop=0;z.scrollLeft=0;document.querySelector('main').scrollTop=0}")
        await page.screenshot(path=str(cap/f"{args.pantalla}-{zoom}.png"),animations='disabled')
       if menu=='flotante': await page.keyboard.press('Escape')
    if zoom!=100: await c.close();continue
    # ---- «Columnas», summary and screen-specific rules, at Normal 100 %.
    await page.set_viewport_size({'width':1366,'height':768})
    zona=await abrir(page,recargar=True)
    n0=cfg['columnas']+cfg['extra'];await expect(zona.locator('table > thead > tr > th')).to_have_count(n0)
    s0=await page.evaluate(SPANS);assert not s0['malas'],s0
    prod=await zona.locator('[data-solicitud-producto]').evaluate_all("""bs=>bs.map(b=>({titulo:b.title,texto:b.textContent,lineas:getComputedStyle(b).webkitLineClamp,recortado:b.scrollHeight>b.clientHeight+1}))""") if args.pantalla=='correos-solicitudes' else []
    await page.get_by_role('button',name='Columnas',exact=True).click()
    await page.get_by_role('menuitemcheckbox',name=cfg['ocultar'],exact=True).click()
    await expect(page.get_by_role('menuitemcheckbox',name=cfg['ocultar'],exact=True)).to_have_attribute('aria-checked','false')
    fijas=await page.get_by_role('menuitemcheckbox',disabled=True).count();assert fijas>=2,fijas
    await page.keyboard.press('Escape');await expect(page.get_by_role('menu')).to_have_count(0)
    await expect(zona.locator('table > thead > tr > th')).to_have_count(n0-1)
    s1=await page.evaluate(SPANS);assert not s1['malas'] and s1['n']==n0-1,s1
    mias=[x for x in prefs if x and x.get('clave')==cfg['pref']];assert mias and cfg['id'] in mias[-1]['valor']['ocultas'],prefs
    if args.pantalla=='correos':
     # All pages of the list are still read; group rows (Descartadas) span exactly the visible columns.
     extra['filasRegistro']=s0['filas']
     a=zona.locator('tbody button[aria-expanded="false"]').first;await a.click();await expect(zona.locator('tbody button[aria-expanded="true"]')).to_have_count(1)
     await page.get_by_role('button',name='Descartadas',exact=True).click()
     await expect(zona.locator('tr[data-tabla-fila="grupo"]').first).to_be_visible(timeout=30000)
     s2=await page.evaluate(SPANS);assert not s2['malas'] and s2['grupos']>=1 and s2['n']==n0-1,s2;extra['gruposDescartadas']=s2['grupos'];extra['filasDescartadas']=s2['filas']
     await page.get_by_role('button',name='Errores + Creadas + Adjuntadas',exact=True).click()
     await expect(zona.locator('tr[data-tabla-fila="grupo"]')).to_have_count(0)
     # Solicitudes tab keeps its message and counter.
     await page.get_by_role('tab',name='Solicitudes',exact=False).first.click()
     extra['solicitudes']=await page.get_by_role('tabpanel').inner_text()
     await page.get_by_role('tab',name=cfg['pestana'],exact=True).click();await expect(zona).to_be_visible()
    if args.pantalla=='correos-solicitudes':
     avisosDestacados=await zona.locator('[data-solicitud-avisos]').evaluate_all("""bs=>bs.map(b=>({n:Number(b.dataset.solicitudAvisos),fondo:getComputedStyle(b).backgroundColor,peso:getComputedStyle(b).fontWeight}))""")
     assert len(avisosDestacados)==70,avisosDestacados
     assert any(x['n']>0 for x in avisosDestacados),avisosDestacados
     assert all(x['fondo'] not in ('rgba(0, 0, 0, 0)','transparent') and int(x['peso'])>=600 for x in avisosDestacados if x['n']>0),avisosDestacados
     extra['avisosDestacados']=sum(x['n']>0 for x in avisosDestacados)
     # Every visible subject is clamped to two lines, keeps its full native hover text and still expands the message.
     asuntos=await zona.locator('tbody button.line-clamp-2[aria-expanded]').evaluate_all("""bs=>bs.map(b=>({titulo:b.title,texto:b.textContent,lineas:getComputedStyle(b).webkitLineClamp,recortado:b.scrollHeight>b.clientHeight+1}))""")
     assert len(asuntos)>0 and all(a['titulo']==a['texto'] and a['lineas']=='2' for a in asuntos),asuntos
     assert any(a['recortado'] for a in asuntos),'la simulación no contiene un asunto que pruebe el recorte'
     primero=zona.locator('tbody button.line-clamp-2[aria-expanded]').first;await primero.click();await expect(primero).to_have_attribute('aria-expanded','true')
     await expect(zona.locator('tr[data-tabla-fila="detalle"]')).to_have_count(1)
     detalle=zona.locator('tr[data-tabla-fila="detalle"]')
     await expect(detalle.get_by_text('Adjuntos y avisos',exact=True)).to_be_visible()
     resumen=await primero.locator('xpath=ancestor::tr').locator('[data-solicitud-resumen]').inner_text()
     resumen=' '.join(resumen.split())
     contenido=await detalle.locator('[data-solicitud-documentos]').inner_text()
     assert re.fullmatch(r'\d+ adjuntos? · \d+ avisos?',resumen),resumen
     asuntoPrimero=await primero.inner_text()
     origen=next(x for x in solicitudesSimuladas if ((x.get('asunto') or '').strip() and x['asunto'] or '(sin asunto)')==asuntoPrimero)
     adjuntos=origen.get('adjuntos') or [];avisos=origen.get('advertencias') or []
     assert resumen==f'{len(adjuntos)} adjunto{"" if len(adjuntos)==1 else "s"} · {len(avisos)} aviso{"" if len(avisos)==1 else "s"}',resumen
     assert all(a['nombre'] in contenido for a in adjuntos),contenido
     assert all(a in contenido for a in avisos),contenido
     extra['adjuntosAvisos']={'resumen':resumen,'detalleConservado':True}
     # Compact sender and product: the row keeps one client line and a two-line product, with the full text in the hover help and in the detail.
     rem=await zona.locator('[data-solicitud-remitente]').evaluate_all("""bs=>bs.map(b=>({titulo:b.title,texto:b.innerText.trim(),alto:Math.round(b.getBoundingClientRect().height)}))""")
     assert len(rem)==70 and all(x['texto'] and x['titulo'].split('\n')[0]==x['texto'] for x in rem),rem[:3]
     correos=[(x.get('remitente_correo') or x.get('remitente')) for x in solicitudesSimuladas]
     assert all((not c) or any(c in x['titulo'] for x in rem) for c in correos),'falta un correo de remitente en la ayuda'
     assert max(x['alto'] for x in rem)<=24,max(x['alto'] for x in rem)
     assert len(prod)==70 and all(x['lineas']=='2' and (x['texto']=='—' or x['titulo']==x['texto']) for x in prod),prod[:3]
     ficha=await detalle.locator('[data-solicitud-remitente-detalle]').inner_text()
     filaRem=await primero.locator('xpath=ancestor::tr').locator('[data-solicitud-remitente]').get_attribute('title')
     assert all(parte in ficha for parte in filaRem.split('\n')),(filaRem,ficha)
     correoOrigen=origen.get('remitente_correo') or origen.get('remitente')
     assert (not correoOrigen) or correoOrigen in ficha,ficha
     assert (not origen.get('producto')) or origen['producto'] in ficha,ficha
     if not origen.get('cliente_id') and origen.get('cliente_nombre') and 'Cliente sin registrar' in filaRem: assert f"Leído: {origen['cliente_nombre']}" in ficha,ficha
     extra['remitenteProducto']={'remitentes':len(rem),'conNota':sum('\n' in x['titulo'] and len(x['titulo'].split('\n'))>2 for x in rem),'productosRecortados':sum(x['recortado'] for x in prod),'detalleConservado':True}
     await detalle.locator('[data-solicitud-remitente-detalle]').screenshot(path=str(cap/'remitente-producto-detalle.png'),animations='disabled')
     await page.screenshot(path=str(cap/'adjuntos-avisos-detalle.png'),animations='disabled')
     await primero.click();await expect(primero).to_have_attribute('aria-expanded','false')
     await expect(zona.locator('[data-solicitud-documentos]')).to_have_count(0)
     # A request without subject still opens its detail: it is the only place with its attachments and warnings.
     assert len(asuntos)==70,len(asuntos)
     sinAsunto=zona.get_by_role('button',name='(sin asunto)',exact=True)
     extra['sinAsunto']=await sinAsunto.count()
     if extra['sinAsunto']:
      await sinAsunto.first.click();await expect(zona.locator('tr[data-tabla-fila="detalle"]').get_by_text('Adjuntos y avisos',exact=True)).to_be_visible()
      await sinAsunto.first.click();await expect(zona.locator('[data-solicitud-documentos]')).to_have_count(0)
     extra['asuntos']={'total':len(asuntos),'recortados':sum(a['recortado'] for a in asuntos),'maximoLineas':2,'detalleAbreYCIerra':True}
    if args.pantalla=='arancel':
     # Search, filters and paging behave as before; the header stays fixed on every page.
     pie=page.locator('footer').filter(has_text='partidas');total=await pie.locator('span').first.inner_text();assert '1–100' in total,total
     await page.get_by_role('button',name='Página siguiente',exact=True).click();await expect(pie).to_contain_text('101–200')
     assert (await page.evaluate(MEDIR,True))['encabezadoFijo']
     await page.get_by_role('button',name='Página anterior',exact=True).click();await expect(pie).to_contain_text('· 1–100')
     await page.get_by_label('Buscar código o descripción').fill('arroz');await expect(pie).not_to_contain_text(total)
     await expect(zona.locator('tbody tr').filter(has_text=re.compile('arroz',re.I)).first).to_be_visible();await expect(page.get_by_label('Buscando')).to_have_count(0)
     con=await pie.locator('span').first.inner_text();assert not con.startswith('0 '),con
     await page.get_by_label('Filtrar capítulo').click();await page.get_by_role('option',name='Capítulo 10',exact=True).click()
     await expect(page.get_by_role('button',name='Ver notas del Capítulo',exact=True)).to_be_visible();await expect(pie).not_to_contain_text(con)
     cap10=await pie.locator('span').first.inner_text()
     await zona.locator('tbody tr').first.click();await expect(page.get_by_role('dialog')).to_contain_text('Notas legales');await page.keyboard.press('Escape')
     await page.get_by_label('Buscar código o descripción').fill('')
     await page.get_by_label('Filtrar capítulo').click();await page.get_by_role('option',name='Todos los capítulos',exact=True).click();await expect(pie).to_contain_text(total)
     extra['arancel']={'todas':total,'arroz':con,'arrozCapitulo10':cap10}
    if args.pantalla=='archivos':
     extra['filasVista']=s0['filas']
     await expect(page.get_by_role('button',name='Enviar a la Papelera',exact=True)).to_be_visible()
     # Papelera: definitive deletion still needs the typed word; cancelling sends nothing.
     antes=len(bloqueadas)
     await page.get_by_role('tab',name='Papelera de archivos',exact=False).click()
     zp=page.get_by_role('region',name='Papelera de archivos',exact=True);await expect(zp.locator('tbody tr').first).to_be_visible(timeout=30000)
     dp=await page.evaluate(MEDIR,False);assert dp['anchoPagina']<=1 and dp['acciones']['izq']['mal']==0 and dp['encabezadoFijo'] and not dp['anidados'],dp
     sp=await page.evaluate(SPANS);assert not sp['malas'],sp
     await zp.get_by_role('checkbox').first.click()
     await page.get_by_role('button',name='Borrar definitivamente',exact=True).click()
     dlg=page.get_by_role('dialog');await expect(dlg).to_contain_text('Esta acción es irreversible')
     conf=dlg.get_by_role('button',name='Borrar definitivamente',exact=True);await expect(conf).to_be_disabled()
     await dlg.get_by_label('Escribe ELIMINAR para confirmar').fill('eliminar');await expect(conf).to_be_disabled()
     await dlg.get_by_role('button',name='Cancelar',exact=True).click();await expect(dlg).to_have_count(0)
     assert len(bloqueadas)==antes,bloqueadas[antes:]
     extra['papelera']={'filas':sp['filas'],'confirmacionReforzada':True}
     await page.get_by_role('tab',name='Conservados',exact=False).click()
     zc=page.get_by_role('region',name='Archivos conservados',exact=True);await expect(zc.locator('tbody tr').first).to_be_visible(timeout=30000)
     dc=await page.evaluate(MEDIR,False);assert dc['anchoPagina']<=1 and dc['acciones']['izq']['mal']==0 and not dc['anidados'],dc
     extra['conservados']={'filas':(await page.evaluate(SPANS))['filas']}
     await page.get_by_role('tab',name='Vista previa',exact=False).click();await expect(zona).to_be_visible()
    await page.get_by_role('button',name='Columnas',exact=True).click()
    await page.get_by_role('menuitem',name='Restablecer columnas',exact=True).click()
    await expect(zona.locator('table > thead > tr > th')).to_have_count(n0)
    s5=await page.evaluate(SPANS);assert not s5['malas'] and s5['encabezados']==s0['encabezados'],(s5,s0)
    if cfg['resumen']:
     # Summary: open when there is room, folds/unfolds by hand, the choice goes to the account, nothing inside is lost.
     await page.set_viewport_size({'width':1366,'height':1500})
     cuerpo=page.locator('[data-tabla-resumen]');await expect(cuerpo).to_have_attribute('data-tabla-resumen','abierto')
     texto0=await cuerpo.inner_text();alto0=(await page.evaluate(MEDIR,sinAcc))['altoZona'];assert texto0.strip()
     await page.get_by_role('button',name='Ocultar '+cfg['resumen'],exact=True).click()
     await expect(cuerpo).to_have_attribute('data-tabla-resumen','plegado');await expect(cuerpo).to_be_hidden()
     mias=[x for x in prefs if x and x.get('clave')==cfg['prefResumen']];assert mias and mias[-1]['valor']['plegado'] is True,prefs[-3:]
     alto1=(await page.evaluate(MEDIR,sinAcc))['altoZona'];assert alto1>alto0,(alto0,alto1)
     await page.get_by_role('button',name='Mostrar '+cfg['resumen'],exact=True).click()
     await expect(cuerpo).to_have_attribute('data-tabla-resumen','abierto');await expect(cuerpo).to_be_visible()
     mias=[x for x in prefs if x and x.get('clave')==cfg['prefResumen']];assert mias[-1]['valor']['plegado'] is False,prefs[-3:]
     assert await cuerpo.inner_text()==texto0
     uid=await page.evaluate("()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.endsWith('-auth-token')))).user.id")
     await page.evaluate("([k])=>localStorage.removeItem(k)",[f"adecomex:{cfg['prefResumen']}:{uid}"])
     # The account's choice wins on a browser with no local copy (saved per person, not per browser).
     async def cuenta(route):
      if route.request.method=='GET' and 'tabla-resumen' in route.request.url:
       await route.fulfill(status=200,content_type='application/json',headers={'content-range':'0-0/1'},body=json.dumps({'valor':{'plegado':True,'actualizadoEn':'2026-12-14T03:00:00.000Z'}}))
      else: await route.fallback()
     await c.route('**/rest/v1/preferencias_usuario*',cuenta)
     zona=await abrir(page,recargar=True)
     await expect(page.locator('[data-tabla-resumen]')).to_have_attribute('data-tabla-resumen','plegado')
     await c.unroute('**/rest/v1/preferencias_usuario*',cuenta)
     await page.evaluate("([k])=>localStorage.removeItem(k)",[f"adecomex:{cfg['prefResumen']}:{uid}"])
     extra['resumen']={'altoZonaAbierto':alto0,'altoZonaPlegado':alto1}
    await c.close()
   assert not errores,errores
   Path(args.salida).write_text(json.dumps({'pantalla':args.pantalla,'mediciones':res,'errores':errores,'escriturasBloqueadas':bloqueadas,'preferenciasSimuladas':len(prefs),'extra':extra,'fallosFilas':fallosFilas},indent=1,ensure_ascii=False))
   assert not fallosFilas,fallosFilas
   print('PASS',args.pantalla,len(res),'mediciones; minimo',sum(1 for x in res if x['modo']=='minimo'),'; errores',len(errores),'; escrituras bloqueadas',len(bloqueadas),'; extra',json.dumps(extra,ensure_ascii=False)[:600])
  except Exception:
   if page and not page.is_closed():
    print('URL',page.url,'ERRORES',errores,'BLOQUEADAS',bloqueadas[-10:])
    print((await page.locator('body').aria_snapshot())[:6000]);await page.screenshot(path=str(cap/f'fallo-{args.pantalla}.png'))
   raise
  finally: await b.close()
asyncio.run(main())
