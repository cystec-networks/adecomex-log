"""Regression for the common table zone on Facturación e-CF, Cuentas por Cobrar, Permisos VUCE and Transportes.
Business writes are blocked; preference writes are answered locally (nothing reaches the account).
Run: python3 tests/navegador/tablas_tramo2.py --pantalla transportes --salida /tmp/t.json --capturas /tmp/cap
Matrix: Compacta/Normal/Amplia x zoom 80/100/125 (1366 wide) x 768/630 px x menu abierto/cerrado/flotante.
Fails on page overflow, nested scroll, hidden or non-sticky Acciones, loose header, fewer than five whole rows,
the assistant covering the last row's actions, the work area scrolling at 125 % (768 px) instead of the summary folding,
a summary that does not fold/unfold or is not sent to the account, a mouse drag that moves Acciones, a trash that deletes without asking, a broken «Columnas» menu, group/total rows out of step with the
visible columns, a column drag that moves Acciones, or any console error (e.g. the reorder helper inside <thead>).
"""
import asyncio, argparse, json
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

PANTALLAS = {
 'facturacion': dict(ruta='/admin/facturacion', zona='Facturas e-CF', pref='tabla-columnas:facturacion-ecf:v1', ocultar='ITBIS', id='itbis', columnas=9, extra=0, resumen='aviso', prefResumen='tabla-resumen:facturacion-ecf:v1'),
 'cxc': dict(ruta='/admin/cuentas-por-cobrar', zona='Facturas por cobrar', pref='tabla-columnas:cuentas-por-cobrar:v1', ocultar='Pagado', id='pagado', columnas=10, extra=1, resumen='saldos', prefResumen='tabla-resumen:cuentas-por-cobrar:v1'),
 'permisos': dict(ruta='/permisos', zona='Permisos VUCE', pref='tabla-columnas:permisos-vuce:v1', ocultar='Institución', id='institucion', columnas=10, extra=0, resumen=None, prefResumen=None),
 'transportes': dict(ruta='/transportes', zona='Transportes', pref='tabla-columnas:transportes:v1', ocultar='Destino', id='destino', columnas=11, extra=0, resumen='totales', prefResumen='tabla-resumen:transportes:v1'),
}
MEDIR = r"""()=>{const z=document.querySelector('.tabla-zona'),m=document.querySelector('main'),t=z.querySelector('table'),marco=z.parentElement;
const sc=e=>/(auto|scroll)/.test(getComputedStyle(e).overflowY)&&e.scrollHeight>e.clientHeight+1;
const minimo=parseFloat(getComputedStyle(marco).minHeight);
const mainOverflow=m.scrollHeight-m.clientHeight; m.scrollTop=m.scrollHeight; z.scrollTop=0;
const anc=[];for(let a=marco.parentElement;a&&a!==m;a=a.parentElement)if(sc(a))anc.push(a.className);
const max=z.scrollWidth-z.clientWidth; const out={};
for(const [k,x] of [['der',max],['izq',0]]){z.scrollLeft=x;const r=z.getBoundingClientRect();
 const vis=[...t.querySelectorAll(':scope > tbody > tr > [data-tabla-acciones]')].filter(a=>{const q=a.getBoundingClientRect();return q.height>0&&q.bottom>r.top+40&&q.top<r.bottom-12});
 out[k]={n:vis.length,mal:vis.filter(a=>{const q=a.getBoundingClientRect();return q.right>r.right+1||q.left<r.left-1||getComputedStyle(a).position!=='sticky'}).length};
 if(k==='der'){out.grupoFuera=[...t.querySelectorAll('.tabla-grupo-contenido')].filter(g=>{const q=g.getBoundingClientRect();return q.height>0&&q.bottom>r.top&&q.top<r.bottom&&(q.right>r.right+1||q.left<r.left-1)}).length}}
const r=z.getBoundingClientRect(),h=t.tHead.rows[0].cells[0].getBoundingClientRect(),lim=Math.min(r.bottom-8,innerHeight);
const filas=[...t.tBodies[0].rows].filter(x=>{const q=x.getBoundingClientRect();return q.height>0&&q.top>=h.bottom-1&&q.bottom<=lim+1}).length;
const bar=marco.querySelector('.tabla-barra[data-orientation="horizontal"]'),br=bar?.getBoundingClientRect();
z.scrollTop=Math.min(300,z.scrollHeight-z.clientHeight);const fijo=Math.abs(t.tHead.rows[0].cells[0].getBoundingClientRect().top-z.getBoundingClientRect().top)<=2;
return {anchoPagina:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth,desplazaPagina:Math.max(0,mainOverflow),modo:mainOverflow<=1?'ajustada':'minimo',
 altoZona:Math.round(r.height),minimo,zonaBottom:Math.round(r.bottom),vh:innerHeight,ancestros:anc,anidados:[...z.querySelectorAll('*')].filter(sc).length,
 acciones:out,encabezadoFijo:fijo,filasEnteras:filas,desbordeTabla:max,barraVisible:!!br&&br.height>0,barraBottom:br?Math.round(br.bottom):null,resumen:document.querySelector('[data-tabla-resumen]')?.dataset.tablaResumen??null,columnas:t.tHead.rows[0].cells.length}}"""
FIN = r"""()=>{const z=document.querySelector('.tabla-zona'),t=z.querySelector('table'),m=document.querySelector('main');m.scrollTop=m.scrollHeight;z.scrollTop=z.scrollHeight;z.scrollLeft=z.scrollWidth;
const r=z.getBoundingClientRect(),b=document.querySelector('button[aria-label^="Abrir "]').getBoundingClientRect(),a={l:b.left-4,t:b.top-4,r:b.right+4,b:b.bottom+4};
const filas=[...t.querySelectorAll(':scope > tbody > tr')].filter(x=>x.getBoundingClientRect().height>0&&x.querySelector(':scope > [data-tabla-acciones] :is(button,a)'));
const ult=filas[filas.length-1],btns=ult?[...ult.querySelectorAll(':scope > [data-tabla-acciones] :is(button,a)')].map(x=>x.getBoundingClientRect()):[];
const th=t.tHead.querySelector('[data-tabla-acciones]'),g=document.createRange();g.selectNodeContents(th);
return {botones:btns.length,solape:Math.max(0,...btns.map(q=>Math.max(0,Math.min(q.right,a.r)-Math.max(q.left,a.l))*Math.max(0,Math.min(q.bottom,a.b)-Math.max(q.top,a.t)))),
 despeje:btns.length?Math.round(b.top-Math.max(...btns.map(q=>q.bottom))):null,aire:Math.round(r.right-g.getBoundingClientRect().right),alFinal:z.scrollTop>=z.scrollHeight-z.clientHeight-1}}"""
# Group, detail and total rows must span exactly the visible columns.
SPANS = r"""()=>{const t=document.querySelector('.tabla-zona table'),n=t.tHead.rows[0].cells.length;
return {n,malas:[...t.querySelectorAll(':scope > tbody > tr, :scope > tfoot > tr')].filter(x=>[...x.cells].reduce((s,c)=>s+c.colSpan,0)!==n).map(x=>x.dataset.tablaFila||'dato'),
 grupos:t.querySelectorAll('tr[data-tabla-fila="grupo"]').length,totales:t.querySelectorAll('tr[data-tabla-fila="total"]').length,
 encabezados:[...t.tHead.rows[0].cells].map(c=>c.dataset.columnaId||c.innerText.trim().replace(/[\s▲▼↕]+$/,''))}}"""

async def main():
 ap=argparse.ArgumentParser();ap.add_argument('--pantalla',required=True,choices=PANTALLAS);ap.add_argument('--salida',default='/tmp/tablas-tramo2.json');ap.add_argument('--capturas',default='/tmp/tablas-tramo2-capturas')
 args=ap.parse_args();cfg=PANTALLAS[args.pantalla];cap=Path(args.capturas);cap.mkdir(parents=True,exist_ok=True);res=[];errores=[];bloqueadas=[];prefs=[]
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);c=await signed_in_context(b,viewport={'width':1366,'height':768})
  async def guardia(route):
   q=route.request
   # The person's own saved column/summary choices must not change what the test expects: read them as «never chose».
   if q.method=='GET' and 'preferencias_usuario' in q.url and 'clave=eq.tabla-' in q.url: await route.fulfill(status=200,content_type='application/json',body='[]')
   elif q.method in ('GET','HEAD','OPTIONS') or '/auth/v1/token' in q.url or '/rpc/' in q.url or '/object/sign/' in q.url: await route.continue_()
   elif 'preferencias_usuario' in q.url:
    prefs.append(json.loads(q.post_data or 'null'));await route.fulfill(status=201,content_type='application/json',body='[]')
   else: bloqueadas.append(q.method+' '+q.url.split('?')[0][-60:]);await route.abort()
  await c.route('**/*',guardia);page=await c.new_page()
  page.on('pageerror',lambda e:errores.append(str(e)[:300]))
  page.on('console',lambda m:errores.append(m.text[:300]) if m.type=='error' and 'Failed to load resource' not in m.text and 'Failed to fetch' not in m.text else None)
  try:
   await page.goto('http://localhost:8080'+cfg['ruta'],wait_until='domcontentloaded')
   zona=page.get_by_role('region',name=cfg['zona'],exact=True)
   await expect(zona).to_be_visible(timeout=30000);await expect(zona.locator('table > tbody > tr').nth(1)).to_be_visible(timeout=30000)
   await expect(page.get_by_role('cell',name='Cargando…',exact=True)).to_have_count(0)
   if args.pantalla=='transportes':
    # Closed states start collapsed: open them so the list has enough rows to judge.
    for g in await zona.locator('tr[data-tabla-fila="grupo"]').all(): await g.click()
    await expect(zona.locator('table > tbody > tr').nth(12)).to_be_visible()
   filas0=await zona.locator('table > tbody > tr').count();assert filas0>=8,('pocas filas reales',filas0)
   assert (await page.evaluate(SPANS))['n']==cfg['columnas']+cfg['extra']
   for tam,etq in [('compacta','Compacta · 12–13 px'),('normal','Normal · 13 px'),('amplia','Amplia · 14 px')]:
    await page.set_viewport_size({'width':1366,'height':768})
    await page.get_by_role('button',name='Tamaño de interfaz',exact=True).click()
    await page.get_by_role('menuitemradio',name=etq,exact=True).click()
    await expect(page.locator('.interfaz-escritorio-previa')).to_have_attribute('data-tamano-interfaz',tam)
    for zoom in [80,100,125]:
     for alto in [768,630]:
      W,H=round(1366*100/zoom),round(alto*100/zoom);await page.set_viewport_size({'width':W,'height':H})
      for menu in ['abierto','cerrado','flotante']:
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
       # The summary folds by itself when the five rows plus the bar would not fit; it reopens when they do.
       if cfg['resumen'] and zoom==80 and alto==768: await expect(page.locator('[data-tabla-resumen]')).to_have_attribute('data-tabla-resumen','abierto')
       await page.wait_for_function("()=>{const r=document.querySelector('[data-tabla-resumen]'),m=document.querySelector('main');return !r||r.dataset.tablaResumen!=='abierto'||m.scrollHeight-m.clientHeight<=1}")
       d=await page.evaluate(MEDIR);d.update(pantalla=args.pantalla,tamano=tam,zoom=zoom,alto=alto,menu=menu)
       if alto==768: assert d['modo']=='ajustada',('la barra no queda a la vista sin desplazar el área',d)
       assert d['anchoPagina']<=1,d
       assert not d['ancestros'] and not d['anidados'],d
       assert d['acciones']['der']['n']>0 and d['acciones']['der']['mal']==0 and d['acciones']['izq']['mal']==0 and d['acciones']['izq']['n']>0,d
       assert d['acciones'].get('grupoFuera',0)==0,d
       assert d['encabezadoFijo'],d
       assert d['filasEnteras']>=5,d
       if d['modo']=='ajustada':
        assert d['zonaBottom']<=d['vh']+1 and d['vh']-d['zonaBottom']<=70,d
       else:
        # Window too short for everything above the table: the zone keeps its five-row minimum and the work area scrolls.
        assert d['altoZona']<=d['minimo']+2 and d['zonaBottom']<=d['vh']+1,d
       if d['desbordeTabla']>1: assert d['barraVisible'] and abs(d['barraBottom']-d['zonaBottom'])<=2,d
       f=await page.evaluate(FIN);assert f['solape']==0 and f['alFinal'] and f['aire']>=14,(f,d)
       d.update(solapeAsistente=f['solape'],despejeAsistente=f['despeje'],aireAcciones=f['aire'],botonesUltimaFila=f['botones'])
       res.append(d);print('OK',tam,zoom,alto,menu,d['modo'],d['resumen'],'filas',d['filasEnteras'],'zona',d['altoZona'],'desb',d['desbordeTabla'],flush=True)
       if tam=='normal' and alto==768 and menu=='abierto':
        await page.evaluate("()=>{const z=document.querySelector('.tabla-zona');z.scrollTop=0;z.scrollLeft=0;document.querySelector('main').scrollTop=0}")
        await page.screenshot(path=str(cap/f"{args.pantalla}-{zoom}.png"),animations='disabled')
       if menu=='flotante': await page.keyboard.press('Escape')
   # ---- «Columnas», group/total rows and (Transportes) column dragging, at Normal 100 %.
   await page.set_viewport_size({'width':1366,'height':768})
   await page.reload(wait_until='domcontentloaded');await expect(zona).to_be_visible(timeout=30000)
   await expect(zona.locator('table > tbody > tr').nth(1)).to_be_visible(timeout=30000)
   n0=cfg['columnas']+cfg['extra'];await expect(zona.locator('table > thead > tr > th')).to_have_count(n0)
   s0=await page.evaluate(SPANS);assert not s0['malas'],s0
   await page.get_by_role('button',name='Columnas',exact=True).click()
   await expect(page.get_by_role('menuitemcheckbox',name='Acciones',exact=True)).to_be_disabled()
   await page.get_by_role('menuitemcheckbox',name=cfg['ocultar'],exact=True).click()
   await expect(page.get_by_role('menuitemcheckbox',name=cfg['ocultar'],exact=True)).to_have_attribute('aria-checked','false')
   await page.keyboard.press('Escape');await expect(page.get_by_role('menu')).to_have_count(0)
   await expect(zona.locator('table > thead > tr > th')).to_have_count(n0-1)
   s1=await page.evaluate(SPANS);assert not s1['malas'] and s1['n']==n0-1,s1
   mias=[x for x in prefs if x and x.get('clave')==cfg['pref']];assert mias and cfg['id'] in mias[-1]['valor']['ocultas'],prefs
   extra={}
   if args.pantalla=='cxc':
    await zona.get_by_role('button',name='Ver historial de pagos',exact=True).first.click()
    await expect(zona.locator('tr[data-tabla-fila="detalle"]')).to_have_count(1)
    s2=await page.evaluate(SPANS);assert not s2['malas'] and s2['totales']==1,s2
    anidado=await page.evaluate("()=>{const h=document.querySelector('.tabla-zona tr[data-tabla-fila=\"detalle\"] thead');return h?getComputedStyle(h).position:'sin pagos'}")
    assert anidado in ('static','sin pagos'),anidado;extra['historial']=anidado
   if args.pantalla=='facturacion':
    grupo=zona.locator('tr[data-tabla-fila="grupo"]').first;antes=await zona.locator('table > tbody > tr').count()
    await grupo.click();await expect(grupo).to_have_attribute('aria-expanded','false')
    assert await zona.locator('table > tbody > tr').count()<antes
    await grupo.click();await expect(zona.locator('table > tbody > tr')).to_have_count(antes);extra['grupos']=s1['grupos']
   if args.pantalla=='transportes':
    assert s1['totales']>=1 and s1['grupos']>=1,s1
    # Show a column that starts hidden: nothing was removed, only hidden.
    await page.get_by_role('button',name='Columnas',exact=True).click()
    await page.get_by_role('menuitemcheckbox',name='Estado',exact=True).click()
    await page.keyboard.press('Escape');await expect(page.get_by_role('menu')).to_have_count(0)
    await expect(zona.locator('th[data-columna-id="estado"]')).to_have_count(1)
    s3=await page.evaluate(SPANS);assert not s3['malas'],s3
    # Drag with the keyboard handle: the column moves, Acciones stays last and sticky.
    orden=s3['encabezados'];i=orden.index('cliente')
    asa=zona.get_by_role('button',name='Mover columna Cliente',exact=True);await asa.focus()
    vivo=page.get_by_role('status').filter(has_text='Draggable item cliente')
    await page.keyboard.press('Space');await expect(vivo).to_contain_text('droppable area cliente')
    await page.keyboard.press('ArrowRight');await expect(vivo).to_contain_text('was moved over droppable area '+orden[i+1])
    await page.keyboard.press('Space')
    await page.wait_for_function("([i])=>document.querySelector('.tabla-zona table').tHead.rows[0].cells[i].dataset.columnaId!=='cliente'",[i])
    s4=await page.evaluate(SPANS);assert s4['encabezados'][i+1]=='cliente' and s4['encabezados'][-1].lower()=='acciones' and not s4['malas'],s4
    assert await page.evaluate("()=>getComputedStyle(document.querySelector('.tabla-zona thead [data-tabla-acciones]')).position")=='sticky'
    assert any(x and x.get('clave')=='transportes-columnas-orden' for x in prefs),prefs
    extra['arrastre']={'antes':orden,'despues':s4['encabezados']}
    # Drag with the mouse: one column over its neighbour, then one dropped on Acciones; Acciones stays last and sticky.
    async def arrastrar(origen,destino):
     await page.evaluate("()=>{document.querySelector('.tabla-zona').scrollLeft=0}")
     a=await zona.locator(f'th[data-columna-id="{origen}"] button[aria-label^="Mover columna"]').bounding_box();b2=await zona.locator(destino).bounding_box()
     await page.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2);await page.mouse.down()
     await page.mouse.move(a['x']+a['width']/2+12,a['y']+a['height']/2,steps=4)
     await page.mouse.move(b2['x']+b2['width']/2+6,b2['y']+b2['height']/2,steps=12);await page.mouse.up()
    o=s4['encabezados'];x,y=o[1],o[2]
    await arrastrar(x,f'th[data-columna-id="{y}"]')
    await page.wait_for_function("([x])=>document.querySelector('.tabla-zona table').tHead.rows[0].cells[2].dataset.columnaId===x",[x])
    s6=await page.evaluate(SPANS);assert s6['encabezados'][-1].lower()=='acciones' and not s6['malas'],s6
    await arrastrar(s6['encabezados'][3],'th[data-tabla-acciones]')
    await expect(page.get_by_role('status').filter(has_text='was dropped')).to_have_count(1)
    s7=await page.evaluate(SPANS);assert s7['encabezados'][-1].lower()=='acciones' and sorted(s7['encabezados'])==sorted(s6['encabezados']) and not s7['malas'],s7
    assert await page.evaluate("()=>{const z=document.querySelector('.tabla-zona'),a=z.querySelector('thead [data-tabla-acciones]');z.scrollLeft=0;const q=a.getBoundingClientRect(),r=z.getBoundingClientRect();return getComputedStyle(a).position==='sticky'&&q.right<=r.right+1}")
    extra['arrastreRaton']={'antes':o,'vecina':s6['encabezados'],'sobreAcciones':s7['encabezados']}
   # One «Restablecer columnas» returns visibility (and the dragged order) to the start.
   await page.get_by_role('button',name='Columnas',exact=True).click()
   await page.get_by_role('menuitem',name='Restablecer columnas',exact=True).click()
   await expect(zona.locator('table > thead > tr > th')).to_have_count(n0)
   s5=await page.evaluate(SPANS);# Transportes: the reset also returns the dragged order to the original one.
   esperado=['numero_viaje','expediente','cliente','transportista','placa','destino','fecha_salida','eta','flete','ganancia'] if args.pantalla=='transportes' else s0['encabezados'][:-1]
   assert not s5['malas'] and s5['encabezados'][:-1]==esperado and s5['encabezados'][-1].lower()=='acciones',(s5,s0)
   if args.pantalla=='facturacion':
    # The trash still asks before deleting: cancelling sends nothing.
    avisos=[];antes_b=len(bloqueadas)
    async def cancelar(dlg): avisos.append(dlg.message);await dlg.dismiss()
    page.on('dialog',cancelar)
    await zona.get_by_role('button',name='Enviar a papelera').first.click()
    await page.wait_for_function("()=>true");page.remove_listener('dialog',cancelar)
    assert len(avisos)==1 and 'a papelera?' in avisos[0] and len(bloqueadas)==antes_b,(avisos,bloqueadas[antes_b:])
    extra['papelera']=avisos[0]
   if cfg['resumen']:
    # Summary: open at 100 %, folds and unfolds by hand, the choice goes to the account, nothing inside is lost.
    cuerpo=page.locator('[data-tabla-resumen]');await expect(cuerpo).to_have_attribute('data-tabla-resumen','abierto')
    texto0=await cuerpo.inner_text();alto0=(await page.evaluate(MEDIR))['altoZona'];assert texto0.strip()
    await page.get_by_role('button',name='Ocultar '+cfg['resumen'],exact=True).click()
    await expect(cuerpo).to_have_attribute('data-tabla-resumen','plegado');await expect(cuerpo).to_be_hidden()
    mias=[x for x in prefs if x and x.get('clave')==cfg['prefResumen']];assert mias and mias[-1]['valor']['plegado'] is True,prefs[-3:]
    alto1=(await page.evaluate(MEDIR))['altoZona'];assert alto1>alto0,(alto0,alto1)
    await page.get_by_role('button',name='Mostrar '+cfg['resumen'],exact=True).click()
    await expect(cuerpo).to_have_attribute('data-tabla-resumen','abierto');await expect(cuerpo).to_be_visible()
    mias=[x for x in prefs if x and x.get('clave')==cfg['prefResumen']];assert mias[-1]['valor']['plegado'] is False,prefs[-3:]
    assert await cuerpo.inner_text()==texto0
    # The account's choice wins on a browser with no local copy (saved per person, not per browser).
    uid=await page.evaluate("()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.endsWith('-auth-token')))).user.id")
    await page.evaluate("([k])=>localStorage.removeItem(k)",[f"adecomex:{cfg['prefResumen']}:{uid}"])
    async def cuenta(route):
     if route.request.method=='GET' and 'tabla-resumen' in route.request.url:
      await route.fulfill(status=200,content_type='application/json',headers={'content-range':'0-0/1'},body=json.dumps({'valor':{'plegado':True,'actualizadoEn':'2026-12-14T03:00:00.000Z'}}))
     else: await route.fallback()
    await c.route('**/rest/v1/preferencias_usuario*',cuenta)
    await page.reload(wait_until='domcontentloaded');await expect(zona).to_be_visible(timeout=30000)
    await expect(page.locator('[data-tabla-resumen]')).to_have_attribute('data-tabla-resumen','plegado')
    await c.unroute('**/rest/v1/preferencias_usuario*',cuenta)
    await page.evaluate("([k])=>localStorage.removeItem(k)",[f"adecomex:{cfg['prefResumen']}:{uid}"])
    # Folded by itself at 125 %: opening it by hand shows it anyway, with the same content.
    await page.reload(wait_until='domcontentloaded');await expect(zona).to_be_visible(timeout=30000)
    await page.set_viewport_size({'width':1093,'height':614})
    await expect(page.locator('[data-tabla-resumen]')).to_have_attribute('data-tabla-resumen','plegado-automatico')
    await page.get_by_role('button',name='Mostrar '+cfg['resumen'],exact=True).click()
    await expect(page.locator('[data-tabla-resumen]')).to_have_attribute('data-tabla-resumen','abierto')
    await page.evaluate("([k])=>localStorage.removeItem(k)",[f"adecomex:{cfg['prefResumen']}:{uid}"])
    extra['resumen']={'altoZonaAbierto':alto0,'altoZonaPlegado':alto1}
   assert not errores,errores
   Path(args.salida).write_text(json.dumps({'pantalla':args.pantalla,'mediciones':res,'errores':errores,'escriturasBloqueadas':bloqueadas,'preferenciasSimuladas':len(prefs),'filas':filas0,'columnas':s0['encabezados'],'extra':extra},indent=1))
   print('PASS',args.pantalla,len(res),'mediciones; minimo',sum(1 for x in res if x['modo']=='minimo'),'; errores',len(errores),'; escrituras bloqueadas',len(bloqueadas))
  except Exception:
   print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(cap/f'fallo-{args.pantalla}.png'));raise
  finally: await b.close()
asyncio.run(main())
