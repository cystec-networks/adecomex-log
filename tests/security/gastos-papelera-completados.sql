-- Solo lectura: prueba la función exacta usada por el trigger; no toca registros ni roles.
WITH casos(nombre,op,anterior,siguiente,administrador,aviso,esperado) AS (VALUES
 ('Administrador elimina gasto en Papelera','DELETE','{"deleted_at":"2026-10-11","monto":1075}'::jsonb,NULL::jsonb,true,false,true),
 ('Administrador restaura tras aviso','UPDATE','{"deleted_at":"2026-10-11","deleted_by":"a","monto":1075}'::jsonb,'{"deleted_at":null,"deleted_by":null,"monto":1075}'::jsonb,true,true,true),
 ('Restaurar sin aviso se rechaza','UPDATE','{"deleted_at":"2026-10-11","monto":1075}'::jsonb,'{"deleted_at":null,"deleted_by":null,"monto":1075}'::jsonb,true,false,false),
 ('No Administrador no elimina','DELETE','{"deleted_at":"2026-10-11","monto":1075}'::jsonb,NULL::jsonb,false,false,false),
 ('No Administrador no restaura','UPDATE','{"deleted_at":"2026-10-11","monto":1075}'::jsonb,'{"deleted_at":null,"deleted_by":null,"monto":1075}'::jsonb,false,true,false),
 ('Gasto activo no entra en excepción','DELETE','{"deleted_at":null,"monto":1075}'::jsonb,NULL::jsonb,true,false,false),
 ('Restaurar no permite modificar monto','UPDATE','{"deleted_at":"2026-10-11","monto":1075}'::jsonb,'{"deleted_at":null,"deleted_by":null,"monto":2000}'::jsonb,true,true,false),
 ('Restaurar no permite mover Expediente','UPDATE','{"deleted_at":"2026-10-11","expediente_id":"a"}'::jsonb,'{"deleted_at":null,"deleted_by":null,"expediente_id":"b"}'::jsonb,true,true,false)
)
SELECT nombre, private.gasto_papelera_operacion_permitida(op,anterior,siguiente,administrador,aviso) = esperado AS cumple FROM casos;
