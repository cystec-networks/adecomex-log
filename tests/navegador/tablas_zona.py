"""Regression for opt-in table pages. All business/preference writes are blocked.
Run: python3 tests/navegador/tablas_zona.py --salida /tmp/tablas.json --capturas /tmp/capturas
1366x768/630 equivalent zoom 80/100/125, three interface sizes, open/closed/flyout.
Fails on page overflow, nested vertical scroll, hidden Actions or non-sticky header,
on the assistant bubble covering the last row's actions, on fewer than five whole rows,
on the Acciones header glued to the edge and on a broken «Columnas» menu.
"""
import asyncio, argparse, json, re
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

MEASURE = r"""()=>{const z=document.querySelector('.tabla-zona'),m=document.querySelector('main'),t=z.querySelector('table'),r=z.getBoundingClientRect();
const bar=z.parentElement.querySelector('.tabla-barra[data-orientation="horizontal"]'),br=bar?.getBoundingClientRect();
const sc=e=>/(auto|scroll)/.test(getComputedStyle(e).overflowY)&&e.scrollHeight>e.clientHeight+1;
const ancestors=[];for(let a=z.parentElement;a;a=a.parentElement)if(sc(a))ancestors.push(a.className);
const visibleActions=[...t.querySelectorAll('tbody [data-tabla-acciones]')].filter(a=>{const q=a.getBoundingClientRect();return q.bottom>r.top+40&&q.top<r.bottom-12});
const badActions=visibleActions.filter(a=>{const q=a.getBoundingClientRect();return q.right>r.right+1||q.left<r.left-1||getComputedStyle(a).position!=='sticky'}).length;
return {pageOverflow:Math.max(document.documentElement.scrollWidth-innerWidth,document.body.scrollWidth-innerWidth),zoneBottom:r.bottom,vh:innerHeight,
 mainOverflow:m.scrollHeight-m.clientHeight,ancestors,nested:[...z.querySelectorAll('*')].filter(sc).length,
 actionFailures:badActions,visibleActions:visibleActions.length,headerTop:t.tHead.getBoundingClientRect().top,zoneTop:r.top,
 barVisible:!!br&&br.height>0,barBottom:br?.bottom??null,horizontalBar:z.offsetHeight-z.clientHeight,verticalBar:z.offsetWidth-z.clientWidth,scrollX:z.scrollWidth-z.clientWidth,scrollY:z.scrollHeight-z.clientHeight,rows:t.tBodies[0].rows.length};}"""
# Last row scrolled to the end: its action buttons must stay clear of the assistant bubble (+4 px for hover).
FIN = r"""()=>{const z=document.querySelector('.tabla-zona'),t=z.querySelector('table'),r=z.getBoundingClientRect();
const b=document.querySelector('button[aria-label^="Abrir "]').getBoundingClientRect(),a={l:b.left-4,t:b.top-4,r:b.right+4,b:b.bottom+4};
const rows=[...t.tBodies[0].rows],last=rows[rows.length-1];const btns=[...last.querySelectorAll('[data-tabla-acciones] button')].map(x=>x.getBoundingClientRect());
const th=t.tHead.querySelector('[data-tabla-acciones]'),g=document.createRange();g.selectNodeContents(th);
return {botones:btns.length,solape:Math.max(0,...btns.map(q=>Math.max(0,Math.min(q.right,a.r)-Math.max(q.left,a.l))*Math.max(0,Math.min(q.bottom,a.b)-Math.max(q.top,a.t)))),
 despeje:Math.round(b.top-Math.max(...btns.map(q=>q.bottom))),aire:Math.round(r.right-g.getBoundingClientRect().right),alFinal:z.scrollTop>=z.scrollHeight-z.clientHeight-1}}"""
# Whole rows between the sticky header and the horizontal bar.
ENTERAS = r"""()=>{const z=document.querySelector('.tabla-zona'),t=z.querySelector('table'),r=z.getBoundingClientRect(),h=t.tHead.getBoundingClientRect();
return [...t.tBodies[0].rows].filter(x=>{const q=x.getBoundingClientRect();return q.top>=h.bottom-1&&q.bottom<=r.bottom-8+1}).length}"""
PREF='tabla-columnas:pagos-transferencia:v1'
async def main():
 ap=argparse.ArgumentParser();ap.add_argument('--salida',default='/tmp/tablas-zona.json');ap.add_argument('--capturas',default='/tmp/tablas-capturas');args=ap.parse_args()
 cap=Path(args.capturas);cap.mkdir(parents=True,exist_ok=True); results=[];errors=[];blocked=[];prefs=[]
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);c=await signed_in_context(b,viewport={'width':1366,'height':768})
  async def guard(route):
   req=route.request
   if req.method in ('GET','HEAD','OPTIONS') or '/auth/v1/token' in req.url: await route.continue_()
   elif '/rpc/' in req.url or '/object/sign/' in req.url: await route.continue_()
   else:
    if 'preferencias_usuario' in req.url and PREF in (req.post_data or ''): prefs.append(json.loads(req.post_data))
    blocked.append(req.method);await route.abort()
  await c.route('**/*',guard);page=await c.new_page()
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text and 'Failed to fetch' not in m.text else None)
  try:
   await page.goto('http://localhost:8080/admin/solicitudes-pago-transferencia',wait_until='domcontentloaded')
   await expect(page.get_by_role('button',name='Nueva Solicitud',exact=True)).to_be_visible()
   zone=page.get_by_role('region',name='Solicitudes de pago por transferencia',exact=True)
   await expect(zone).to_be_visible();await expect(page.get_by_role('cell',name='Cargando…',exact=True)).to_have_count(0)
   initial=await zone.locator('tbody tr').count(); assert initial>1,'No real rows available'
   for size,label in [('compacta','Compacta · 12–13 px'),('normal','Normal · 13 px'),('amplia','Amplia · 14 px')]:
    await page.get_by_role('button',name='Tamaño de interfaz',exact=True).click()
    await expect(page.get_by_role('menuitemradio',name=label,exact=True)).to_be_visible()
    await page.get_by_role('menuitemradio',name=label,exact=True).click()
    await expect(page.locator('.interfaz-escritorio-previa')).to_have_attribute('data-tamano-interfaz',size)
    for zoom in [80,100,125]:
     for height in [768,630]:
      await page.set_viewport_size({'width':round(1366*100/zoom),'height':round(height*100/zoom)})
      for menu in ['abierto','cerrado','flotante']:
       sidebar=page.locator('[data-sidebar="sidebar"]').filter(visible=True)
       # Sidebar's desktop container carries the expanded/collapsed state.
       expanded=await page.locator('[data-state="expanded"][data-side="left"]').count()>0
       want=menu=='abierto'
       if expanded!=want:
        toggle=page.get_by_test_id('barra-superior').get_by_role('button',name='Toggle Sidebar',exact=True)
        # At 125% the opened sidebar is an overlay covering the trigger; use its keyboard control.
        if expanded and round(1366*100/zoom)<1200:
         await toggle.focus();await page.keyboard.press('Enter')
        else:await toggle.click()
       await expect(page.locator('[data-side="left"][data-state]')).to_have_attribute('data-state','expanded' if want else 'collapsed')
       await page.wait_for_function("()=>!document.getAnimations().some(a=>a.playState==='running' && a.effect?.target?.closest('[data-side]'))")
       if menu=='flotante':
        await page.get_by_role('button',name='FINANZAS: abrir opciones',exact=True).click()
        await expect(page.get_by_role('button',name='Fijar menú abierto',exact=True)).to_be_visible()
       await zone.evaluate('(z)=>{z.scrollTop=Math.min(500,z.scrollHeight-z.clientHeight);z.scrollLeft=z.scrollWidth-z.clientWidth}')
       await expect(page.get_by_role('columnheader',name='Acciones',exact=True)).to_be_visible()
       data=await page.evaluate(MEASURE);data.update(size=size,zoom=zoom,height=height,menu=menu)
       assert data['pageOverflow']<=1,data
       assert data['zoneBottom']<=data['vh']+1 and data['vh']-data['zoneBottom']<=70,data
       assert data['mainOverflow']<=1 and not data['ancestors'] and not data['nested'],data
       assert data['visibleActions']>0 and data['actionFailures']==0,data
       assert abs(data['headerTop']-data['zoneTop'])<=2,data
       assert data['rows']==initial,data
       if data['scrollX']>1:
        await expect(page.locator('.tabla-barra[data-orientation="horizontal"]')).to_be_visible()
        assert data['barVisible'] and abs(data['barBottom']-data['zoneBottom'])<=2,data
       # Repeat at the opposite horizontal edge; Actions must not disappear there either.
       await zone.evaluate('(z)=>z.scrollLeft=0')
       left=await page.evaluate(MEASURE);assert left['actionFailures']==0 and left['visibleActions']>0,left
       await zone.evaluate('(z)=>{z.scrollTop=0}')
       enteras=await page.evaluate(ENTERAS);assert enteras>=5,('filas enteras',enteras,data)
       await zone.evaluate('(z)=>{z.scrollTop=z.scrollHeight;z.scrollLeft=z.scrollWidth}')
       await page.wait_for_function("()=>{const z=document.querySelector('.tabla-zona');return z.scrollTop>=z.scrollHeight-z.clientHeight-1}")
       fin=await page.evaluate(FIN);assert fin['botones']==3 and fin['solape']==0 and fin['alFinal'],('asistente',fin,data)
       assert fin['aire']>=14,('aire del encabezado Acciones',fin,data)
       data.update(filasEnteras=enteras,solapeAsistente=fin['solape'],despejeAsistente=fin['despeje'],aireAcciones=fin['aire'])
       if size=='normal' and height==768 and menu=='abierto':
        W,H=round(1366*100/zoom),round(height*100/zoom)
        await page.screenshot(path=str(cap/f'ultima-fila-{zoom}.png'),clip={'x':W-560,'y':H-300,'width':560,'height':300},animations='disabled')
       results.append(data);print('OK',size,zoom,height,menu, 'rows',initial,'bar',round(data['zoneBottom']),flush=True)
       if size=='normal' and height==768 and menu in ['abierto','cerrado']:
        await page.screenshot(path=str(cap/f'{size}-{zoom}-{menu}.png'),animations='disabled')
       if menu=='flotante':await page.keyboard.press('Escape')
   # Search, edit and permissions remain unchanged; no save is executed.
   await zone.evaluate('(z)=>{z.scrollTop=0;z.scrollLeft=0}')
   seq=await zone.locator('tbody tr').first.locator('td').first.inner_text();seq=re.search(r'TF-\d+',seq).group(0)
   search=page.get_by_role('textbox',name='Buscar por secuencia, beneficiario, concepto…',exact=True)
   await search.fill(seq);await expect(zone.get_by_role('button',name='Editar',exact=True)).to_be_visible();await expect(zone.locator('tbody tr')).to_have_count(1)
   await zone.get_by_role('button',name='Editar',exact=True).click()
   await expect(page.get_by_role('heading',name='Editar Solicitud',exact=True)).to_be_visible()
   await page.keyboard.press('Escape');await expect(page.get_by_role('heading',name='Editar Solicitud',exact=True)).to_have_count(0)
   await search.fill('');await expect(zone.locator('tbody tr')).to_have_count(initial)
   # Empty results keep the same region, and keyboard scrolling is usable.
   await search.fill('SIN-RESULTADO-PRUEBA-TABLA');await expect(page.get_by_role('cell',name='Sin solicitudes',exact=True)).to_be_visible()
   await search.fill('');await expect(zone.locator('tbody tr')).to_have_count(initial)
   await zone.focus();await page.keyboard.press('End')
   await page.wait_for_function("()=>document.querySelector('.tabla-zona').scrollTop>0")
   await expect(zone).to_be_focused()
   # Drag the visible horizontal handle at the foot without going to the last row.
   await zone.evaluate('(z)=>{z.scrollLeft=0;z.scrollTop=0}')
   horizontal=page.locator('.tabla-barra[data-orientation="horizontal"]')
   await expect(horizontal).to_be_visible()
   handle=horizontal.locator('> div');await expect(handle).to_be_visible()
   rect=await handle.bounding_box();await page.mouse.move(rect['x']+rect['width']/2,rect['y']+rect['height']/2)
   await page.mouse.down();await page.mouse.move(rect['x']+rect['width']/2+80,rect['y']+rect['height']/2,steps=8);await page.mouse.up()
   await page.wait_for_function("()=>document.querySelector('.tabla-zona').scrollLeft>0")
   # «Columnas»: hide one, the choice goes to the person's account and browser, reset restores it.
   await page.set_viewport_size({'width':1366,'height':768})
   uid=await page.evaluate("()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.endsWith('-auth-token')))).user.id")
   await expect(zone.get_by_role('columnheader')).to_have_count(9)
   await page.get_by_role('button',name='Columnas',exact=True).click()
   for fija in ['Secuencia','Acciones']: await expect(page.get_by_role('menuitemcheckbox',name=fija,exact=True)).to_be_disabled()
   await page.get_by_role('menuitemcheckbox',name='Concepto',exact=True).click()
   await expect(page.get_by_role('menuitemcheckbox',name='Concepto',exact=True)).to_have_attribute('aria-checked','false')
   await page.keyboard.press('Escape');await expect(page.get_by_role('menu')).to_have_count(0)
   await expect(zone.get_by_role('columnheader',name='Concepto',exact=True)).to_have_count(0)
   await expect(zone.get_by_role('columnheader')).to_have_count(8)
   assert await zone.locator('tbody tr').first.locator('td').count()==8
   assert prefs and prefs[-1]['clave']==PREF and prefs[-1]['user_id']==uid and prefs[-1]['valor']['ocultas']==['concepto'],prefs
   local=await page.evaluate("([k])=>JSON.parse(localStorage.getItem(k))",[f'adecomex:{PREF}:{uid}']);assert local['ocultas']==['concepto'],local
   await search.fill('SIN-RESULTADO-PRUEBA-TABLA');await expect(page.get_by_role('cell',name='Sin solicitudes',exact=True)).to_have_attribute('colspan','8')
   await search.fill('');await expect(zone.locator('tbody tr')).to_have_count(initial)
   # The choice survives a reload (browser copy; the account copy is blocked in this run).
   await page.reload(wait_until='domcontentloaded');await expect(zone).to_be_visible()
   await expect(page.get_by_role('cell',name='Cargando…',exact=True)).to_have_count(0)
   await expect(zone.get_by_role('columnheader')).to_have_count(8)
   await page.get_by_role('button',name='Columnas',exact=True).click()
   await page.get_by_role('menuitem',name='Restablecer columnas',exact=True).click()
   await expect(zone.get_by_role('columnheader')).to_have_count(9)
   assert prefs[-1]['valor']['ocultas']==[] and len(prefs)>=2,prefs
   # A choice stored in the account wins over a browser without a copy (another computer).
   await page.evaluate("([k])=>localStorage.removeItem(k)",[f'adecomex:{PREF}:{uid}'])
   async def cuenta(route):
    if route.request.method=='GET' and 'clave=eq.'+PREF.replace(':','%3A') in route.request.url or (route.request.method=='GET' and 'clave=eq.'+PREF in route.request.url):
     await route.fulfill(status=200,content_type='application/json',headers={'content-range':'0-0/1'},body=json.dumps({'valor':{'ocultas':['categoria','descuento'],'actualizadoEn':'2026-12-14T03:00:00.000Z'}}))
    else: await route.fallback()
   await c.route('**/rest/v1/preferencias_usuario*',cuenta)
   await page.reload(wait_until='domcontentloaded');await expect(zone).to_be_visible()
   await expect(zone.get_by_role('columnheader',name='Categoría',exact=True)).to_have_count(0)
   await expect(zone.get_by_role('columnheader',name='Descuento CxC',exact=True)).to_have_count(0)
   await expect(zone.get_by_role('columnheader')).to_have_count(7)
   await c.unroute('**/rest/v1/preferencias_usuario*',cuenta)
   await page.evaluate("([k])=>localStorage.removeItem(k)",[f'adecomex:{PREF}:{uid}'])
   await page.reload(wait_until='domcontentloaded');await expect(zone).to_be_visible()
   await expect(page.get_by_role('cell',name='Cargando…',exact=True)).to_have_count(0)
   await expect(zone.get_by_role('columnheader')).to_have_count(9)
   # Window too short for the minimum: the zone keeps its minimum and the work area scrolls instead of clipping.
   await page.set_viewport_size({'width':1366,'height':400})
   corto=await page.evaluate("()=>{const z=document.querySelector('.tabla-zona'),m=document.querySelector('main');return {alto:z.getBoundingClientRect().height,min:parseFloat(getComputedStyle(z.parentElement).minHeight),mainScroll:m.scrollHeight-m.clientHeight}}")
   assert corto['min']>=260 and corto['alto']>=corto['min']-1 and corto['mainScroll']>0,corto
   await page.set_viewport_size({'width':1366,'height':768})
   # Negative control: without the free band the assistant covers the last row's actions again.
   await zone.evaluate("z=>{z.querySelector('.tabla-zona-fin').style.display='none';z.scrollTop=z.scrollHeight;z.scrollLeft=z.scrollWidth}")
   await page.wait_for_function("()=>{const z=document.querySelector('.tabla-zona');return z.scrollTop>=z.scrollHeight-z.clientHeight-1}")
   assert (await page.evaluate(FIN))['solape']>0
   await zone.evaluate("z=>{z.querySelector('.tabla-zona-fin').style.removeProperty('display');z.scrollTop=0;z.scrollLeft=0}")
   # Negative controls: demonstrate the regression detects both missing sticky and page overflow.
   await zone.evaluate("z=>z.querySelectorAll('tbody [data-tabla-acciones]').forEach(a=>a.style.position='static')")
   assert (await page.evaluate(MEASURE))['actionFailures']>0
   await zone.evaluate("z=>z.querySelectorAll('tbody [data-tabla-acciones]').forEach(a=>a.style.removeProperty('position'))")
   await page.evaluate("()=>{const n=document.createElement('div');n.id='overflow-control';n.style.cssText='position:absolute;left:0;top:0;width:3000px;height:1px';document.body.append(n)}")
   assert (await page.evaluate(MEASURE))['pageOverflow']>0
   await page.evaluate("()=>document.getElementById('overflow-control').remove()")
   assert not errors,errors
   Path(args.salida).write_text(json.dumps({'measurements':results,'errors':errors,'writesBlocked':len(blocked),'rows':initial,'searchEditEmptyKeyboard':'pass','columnas':'pass','prefWrites':prefs},indent=2))
   print('PASS',len(results),'measurements; errors',len(errors),'writes blocked',len(blocked))
  except Exception:
   print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(cap/'failure.png'));raise
  finally:await b.close()
asyncio.run(main())
