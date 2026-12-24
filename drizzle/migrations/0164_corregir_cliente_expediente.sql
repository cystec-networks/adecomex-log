-- Dependencias de un cambio de cliente: bloqueos (impiden) y avisos (informan). Una sola fuente para la pantalla y el guardado.
CREATE OR REPLACE FUNCTION public.dependencias_corregir_cliente(p_expediente_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
AS $fn$
DECLARE
  e public.expedientes%ROWTYPE;
  bloqueos jsonb := '[]'::jsonb;
  avisos jsonb := '[]'::jsonb;
  v_lista text; n int; v_cli text;
BEGIN
  SELECT * INTO e FROM public.expedientes WHERE id = p_expediente_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'El Expediente ya no existe; recarga la página'; END IF;
  SELECT nombre INTO v_cli FROM public.clientes WHERE id = e.cliente_id;

  IF e.estado::text = 'completado' THEN
    bloqueos := bloqueos || jsonb_build_object('clave', 'completado', 'texto', 'El Expediente está Completado. Un Administrador debe reabrirlo antes de corregir el cliente.');
  END IF;

  SELECT string_agg(DISTINCT coalesce(f.encf, 'sin e-NCF'), ', '), count(DISTINCT f.id) INTO v_lista, n
    FROM public.facturas_ecf f
   WHERE f.eliminado_en IS NULL
     AND (f.id = e.factura_ecf_id
       OR EXISTS (SELECT 1 FROM public.facturas_ecf_asignaciones a WHERE a.factura_id = f.id AND a.expediente_id = e.id)
       OR EXISTS (SELECT 1 FROM public.facturas_ecf_lineas l WHERE l.factura_id = f.id AND l.expediente_id = e.id));
  IF n > 0 THEN
    bloqueos := bloqueos || jsonb_build_object('clave', 'ecf', 'texto', format('Tiene %s Factura(s) e-CF vinculada(s): %s.', n, v_lista));
  END IF;

  SELECT count(*) INTO n FROM public.mercancia_items m WHERE m.expediente_id = e.id AND m.deleted_at IS NULL AND m.liquidacion_final_en IS NOT NULL;
  IF n > 0 THEN
    bloqueos := bloqueos || jsonb_build_object('clave', 'liquidacion_final', 'texto', format('La Liquidación Final está finalizada (%s producto(s)).', n));
  END IF;

  IF EXISTS (SELECT 1 FROM public.expediente_endosos x WHERE x.expediente_id = e.id AND x.activo) THEN
    avisos := avisos || jsonb_build_object('clave', 'endoso', 'texto', 'Tiene un endoso activo: los documentos nuevos seguirán saliendo a nombre del cliente endosado.');
  END IF;
  SELECT count(*) INTO n FROM public.permisos p WHERE p.expediente_id = e.id AND p.eliminado_en IS NULL;
  IF n > 0 THEN avisos := avisos || jsonb_build_object('clave', 'permisos', 'texto', format('%s Permiso(s) VUCE de este Expediente conservan el cliente con el que se registraron; revísalos.', n)); END IF;
  SELECT count(*) INTO n FROM public.transportes t WHERE t.expediente_id = e.id;
  IF n > 0 THEN avisos := avisos || jsonb_build_object('clave', 'transportes', 'texto', format('%s Transporte(s) de este Expediente conservan el cliente con el que se registraron; revísalos.', n)); END IF;
  SELECT count(*) INTO n FROM public.documentos_generados g WHERE g.expediente_id = e.id;
  IF n > 0 THEN avisos := avisos || jsonb_build_object('clave', 'documentos_generados', 'texto', format('%s documento(s) ya generado(s) conservan el nombre del cliente anterior; vuelve a generarlos si hace falta.', n)); END IF;
  SELECT count(*) INTO n FROM public.confirmaciones_correo c WHERE c.expediente_id = e.id AND c.enviado_en IS NOT NULL;
  IF n > 0 THEN avisos := avisos || jsonb_build_object('clave', 'confirmaciones', 'texto', format('%s confirmación(es) ya enviada(s) al cliente; no se reenvían ni se modifican.', n)); END IF;
  SELECT count(*) INTO n FROM public.almacen_stock s WHERE s.expediente_id = e.id;
  IF n > 0 THEN avisos := avisos || jsonb_build_object('clave', 'almacen', 'texto', format('%s producto(s) ya enviados a Almacén desde este Expediente.', n)); END IF;
  IF e.orden_id IS NOT NULL THEN
    avisos := avisos || jsonb_build_object('clave', 'orden', 'texto', 'Proviene de una Orden de Compra, que conserva su propio cliente.');
  END IF;
  SELECT count(*) INTO n FROM public.cliente_usuarios u WHERE u.cliente_id = e.cliente_id AND coalesce(u.activo, true);
  IF n > 0 THEN avisos := avisos || jsonb_build_object('clave', 'portal', 'texto', format('%s usuario(s) del portal de %s dejarán de ver este Expediente.', n, coalesce(v_cli, 'el cliente anterior'))); END IF;

  RETURN jsonb_build_object('bloqueos', bloqueos, 'avisos', avisos);
END;
$fn$;

REVOKE ALL ON FUNCTION public.dependencias_corregir_cliente(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dependencias_corregir_cliente(uuid) TO authenticated, service_role;

-- Corrección del cliente: solo Administrador, motivo obligatorio, sin bloqueos, con Auditoría.
CREATE OR REPLACE FUNCTION public.corregir_cliente_expediente(p_expediente_id uuid, p_cliente_id uuid, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
  e public.expedientes%ROWTYPE;
  v_ant public.clientes%ROWTYPE;
  v_nuevo public.clientes%ROWTYPE;
  v_dep jsonb;
  v_portal int;
BEGIN
  IF v_uid IS NULL OR NOT private.has_role(v_uid, 'admin'::app_role) THEN
    RAISE EXCEPTION 'Solo un Administrador puede corregir el cliente de un Expediente' USING ERRCODE = '42501';
  END IF;
  IF v_motivo IS NULL OR char_length(v_motivo) < 10 THEN
    RAISE EXCEPTION 'Escribe el motivo de la corrección (mínimo 10 caracteres)';
  END IF;
  SELECT * INTO e FROM public.expedientes WHERE id = p_expediente_id FOR UPDATE;
  IF NOT FOUND OR e.eliminado_en IS NOT NULL THEN RAISE EXCEPTION 'El Expediente ya no existe; recarga la página'; END IF;
  SELECT * INTO v_nuevo FROM public.clientes WHERE id = p_cliente_id;
  IF NOT FOUND OR NOT coalesce(v_nuevo.activo, true) THEN RAISE EXCEPTION 'El cliente elegido no existe o está inactivo'; END IF;
  IF e.cliente_id IS NOT DISTINCT FROM p_cliente_id THEN RAISE EXCEPTION 'El Expediente ya tiene ese cliente'; END IF;

  v_dep := public.dependencias_corregir_cliente(p_expediente_id);
  IF jsonb_array_length(v_dep->'bloqueos') > 0 THEN
    RAISE EXCEPTION 'No se puede corregir el cliente: %',
      (SELECT string_agg(b->>'texto', ' ') FROM jsonb_array_elements(v_dep->'bloqueos') b);
  END IF;

  SELECT * INTO v_ant FROM public.clientes WHERE id = e.cliente_id;
  PERFORM set_config('app.corregir_cliente', 'on', true);
  UPDATE public.expedientes SET cliente_id = p_cliente_id WHERE id = p_expediente_id;
  PERFORM set_config('app.corregir_cliente', 'off', true);

  SELECT count(*) INTO v_portal FROM public.cliente_usuarios u WHERE u.cliente_id = p_cliente_id AND coalesce(u.activo, true);
  INSERT INTO public.auditoria (entidad, entidad_id, accion, usuario_id, cambios)
  VALUES ('expedientes', p_expediente_id, 'cliente_corregido', v_uid, jsonb_build_object(
    'expediente', e.numero,
    'cliente_anterior_id', e.cliente_id, 'cliente_anterior', v_ant.nombre, 'cliente_anterior_rnc', v_ant.rnc,
    'cliente_nuevo_id', p_cliente_id, 'cliente_nuevo', v_nuevo.nombre, 'cliente_nuevo_rnc', v_nuevo.rnc,
    'motivo', v_motivo, 'avisos', v_dep->'avisos', 'usuarios_portal_cliente_nuevo', v_portal,
    'usuario', (SELECT nombre FROM public.profiles WHERE id = v_uid)));

  RETURN jsonb_build_object('expediente', e.numero, 'cliente_anterior', v_ant.nombre, 'cliente_nuevo', v_nuevo.nombre, 'avisos', v_dep->'avisos');
END;
$fn$;

REVOKE ALL ON FUNCTION public.corregir_cliente_expediente(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.corregir_cliente_expediente(uuid, uuid, text) TO authenticated, service_role;

-- Un cliente ya asignado solo cambia por «Corregir cliente»; ningún otro guardado lo puede reemplazar.
CREATE OR REPLACE FUNCTION public.expediente_proteger_cliente()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
BEGIN
  IF OLD.cliente_id IS NOT NULL AND NEW.cliente_id IS DISTINCT FROM OLD.cliente_id
     AND coalesce(current_setting('app.corregir_cliente', true), '') <> 'on' THEN
    RAISE EXCEPTION 'El cliente de un Expediente guardado solo se cambia con «Corregir cliente» (Administrador).' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_expediente_proteger_cliente ON public.expedientes;
CREATE TRIGGER trg_expediente_proteger_cliente BEFORE UPDATE OF cliente_id ON public.expedientes
  FOR EACH ROW EXECUTE FUNCTION public.expediente_proteger_cliente();