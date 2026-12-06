# Authenticated route rules
- Expediente toolbar preview is opt-in and identity-scoped via `barra-expediente-vista-previa`; keep existing save handlers and form hosts, and route State menu closure requests to the existing requirements panel and confirmation rather than create a second mutation path, so rollout cannot change permissions or drafts.
- Expediente «Producto correcto» (Rectificación técnica) autosaves on blur only in created expedientes for the roles allowed by the expedientes UPDATE policy (others see it read-only), as a single-column partial UPDATE guarded by `producto-correcto-rectificacion.ts`, and patches the edit-mode base and query cache, so it never resends the form or marks the global save dirty; Nuevo keeps it in the create payload.

- Preview State-menu eligibility uses `expediente-estado-menu`; save acknowledgements observe successful-save sequences with a local timer so opening a record never implies a save.

- Single-row preview keeps State/save visible and overflows Rastreos, DGA/VUCE, then Generar; regression menu requests reuse the existing dialog/mutation, preserving audit and validation.
- Expediente list preview is identity-scoped and independently reversible; its RLS client reads all 500-row pages with exact-count verification and stable ordering, and memoizes explicit search fields (active merchandise/endorsements only), so the API cap cannot silently truncate searches. Keep existing filters and CierreLoteBoton unchanged.
