export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      almacen_movimientos: {
        Row: {
          almacen_stock_id: string
          cantidad: number
          creado_por: string | null
          created_at: string
          destinatario: string | null
          fecha: string
          id: string
          nota: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          almacen_stock_id: string
          cantidad: number
          creado_por?: string | null
          created_at?: string
          destinatario?: string | null
          fecha?: string
          id?: string
          nota?: string | null
          tipo?: string
        }
        Update: {
          almacen_stock_id?: string
          cantidad?: number
          creado_por?: string | null
          created_at?: string
          destinatario?: string | null
          fecha?: string
          id?: string
          nota?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "almacen_movimientos_almacen_stock_id_fkey"
            columns: ["almacen_stock_id"]
            isOneToOne: false
            referencedRelation: "almacen_stock"
            referencedColumns: ["id"]
          },
        ]
      }
      almacen_stock: {
        Row: {
          almacen_id: string | null
          cantidad: number
          cantidad_disponible: number
          codigo_arancelario: string | null
          costo_unitario_real: number
          costo_venta_unitario: number
          creado_por: string | null
          created_at: string
          expediente_id: string
          fecha_entrada: string
          id: string
          mercancia_item_id: string
          pais_origen: string | null
          producto: string
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          almacen_id?: string | null
          cantidad?: number
          cantidad_disponible?: number
          codigo_arancelario?: string | null
          costo_unitario_real?: number
          costo_venta_unitario?: number
          creado_por?: string | null
          created_at?: string
          expediente_id: string
          fecha_entrada?: string
          id?: string
          mercancia_item_id: string
          pais_origen?: string | null
          producto: string
          unidad?: string | null
        }
        Update: {
          almacen_id?: string | null
          cantidad?: number
          cantidad_disponible?: number
          codigo_arancelario?: string | null
          costo_unitario_real?: number
          costo_venta_unitario?: number
          creado_por?: string | null
          created_at?: string
          expediente_id?: string
          fecha_entrada?: string
          id?: string
          mercancia_item_id?: string
          pais_origen?: string | null
          producto?: string
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "almacen_stock_almacen_id_fkey"
            columns: ["almacen_id"]
            isOneToOne: false
            referencedRelation: "almacenes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "almacen_stock_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "almacen_stock_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "almacen_stock_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "almacen_stock_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "almacen_stock_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "almacen_stock_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "almacen_stock_mercancia_item_id_fkey"
            columns: ["mercancia_item_id"]
            isOneToOne: true
            referencedRelation: "mercancia_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "almacen_stock_mercancia_item_id_fkey"
            columns: ["mercancia_item_id"]
            isOneToOne: true
            referencedRelation: "v_mercancia_cliente"
            referencedColumns: ["id"]
          },
        ]
      }
      almacenes: {
        Row: {
          activo: boolean
          created_at: string
          id: string
          nombre: string
          ubicacion: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre: string
          ubicacion?: string | null
        }
        Update: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre?: string
          ubicacion?: string | null
        }
        Relationships: []
      }
      archivos_conservados: {
        Row: {
          bucket: string
          creado_en: string
          creado_por: string | null
          id: string
          motivo: string | null
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          bucket?: string
          creado_en?: string
          creado_por?: string | null
          id?: string
          motivo?: string | null
          storage_path: string
        }
        Update: {
          bucket?: string
          creado_en?: string
          creado_por?: string | null
          id?: string
          motivo?: string | null
          storage_path?: string
        }
        Relationships: []
      }
      archivos_papelera: {
        Row: {
          bucket: string
          eliminado_en: string
          eliminado_por: string | null
          id: string
          lote_id: string
          mime: string | null
          motivo: string | null
          storage_path: string
          subido_en: string | null
          tamano: number | null
        }
        ComputedFields: never
        Insert: {
          bucket?: string
          eliminado_en?: string
          eliminado_por?: string | null
          id?: string
          lote_id: string
          mime?: string | null
          motivo?: string | null
          storage_path: string
          subido_en?: string | null
          tamano?: number | null
        }
        Update: {
          bucket?: string
          eliminado_en?: string
          eliminado_por?: string | null
          id?: string
          lote_id?: string
          mime?: string | null
          motivo?: string | null
          storage_path?: string
          subido_en?: string | null
          tamano?: number | null
        }
        Relationships: []
      }
      asistente_preguntas_frecuentes: {
        Row: {
          activo: boolean
          created_at: string
          id: string
          orden: number
          pregunta: string
          respuesta: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          id?: string
          orden?: number
          pregunta: string
          respuesta?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          id?: string
          orden?: number
          pregunta?: string
          respuesta?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      auditoria: {
        Row: {
          accion: string
          cambios: Json | null
          created_at: string
          entidad: string
          entidad_id: string | null
          id: string
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          accion: string
          cambios?: Json | null
          created_at?: string
          entidad: string
          entidad_id?: string | null
          id?: string
          usuario_id?: string | null
        }
        Update: {
          accion?: string
          cambios?: Json | null
          created_at?: string
          entidad?: string
          entidad_id?: string | null
          id?: string
          usuario_id?: string | null
        }
        Relationships: []
      }
      autocompletado_lotes: {
        Row: {
          anterior: NonNullable<Json>
          aplicado_en: string
          contenedores: NonNullable<Json>
          deshecho_en: string | null
          deshecho_por: string | null
          documento_id: string | null
          expediente_id: string
          fuente: string
          id: string
          lote_id: string
        }
        ComputedFields: never
        Insert: {
          anterior?: NonNullable<Json>
          aplicado_en?: string
          contenedores?: NonNullable<Json>
          deshecho_en?: string | null
          deshecho_por?: string | null
          documento_id?: string | null
          expediente_id: string
          fuente: string
          id?: string
          lote_id?: string
        }
        Update: {
          anterior?: NonNullable<Json>
          aplicado_en?: string
          contenedores?: NonNullable<Json>
          deshecho_en?: string | null
          deshecho_por?: string | null
          documento_id?: string | null
          expediente_id?: string
          fuente?: string
          id?: string
          lote_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "autocompletado_lotes_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autocompletado_lotes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autocompletado_lotes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autocompletado_lotes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "autocompletado_lotes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "autocompletado_lotes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "autocompletado_lotes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      banco_conciliaciones: {
        Row: {
          creado_por: string | null
          created_at: string
          diferencia: number
          id: string
          monto_aplicado: number
          monto_diario: number
          motivo_diferencia: string | null
          movimiento_id: string
          origen_tipo: string
          solicitud_id: string
        }
        ComputedFields: never
        Insert: {
          creado_por?: string | null
          created_at?: string
          diferencia?: number
          id?: string
          monto_aplicado: number
          monto_diario: number
          motivo_diferencia?: string | null
          movimiento_id: string
          origen_tipo: string
          solicitud_id: string
        }
        Update: {
          creado_por?: string | null
          created_at?: string
          diferencia?: number
          id?: string
          monto_aplicado?: number
          monto_diario?: number
          motivo_diferencia?: string | null
          movimiento_id?: string
          origen_tipo?: string
          solicitud_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "banco_conciliaciones_movimiento_id_fkey"
            columns: ["movimiento_id"]
            isOneToOne: false
            referencedRelation: "banco_movimientos"
            referencedColumns: ["id"]
          },
        ]
      }
      banco_config: {
        Row: {
          actualizado_por: string | null
          cuenta: string
          fecha_saldo_inicial: string
          saldo_inicial: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actualizado_por?: string | null
          cuenta: string
          fecha_saldo_inicial: string
          saldo_inicial?: number
          updated_at?: string
        }
        Update: {
          actualizado_por?: string | null
          cuenta?: string
          fecha_saldo_inicial?: string
          saldo_inicial?: number
          updated_at?: string
        }
        Relationships: []
      }
      banco_cuentas_beneficiario: {
        Row: {
          activo: boolean
          beneficiario: string
          created_at: string
          cuenta: string
          id: string
          notas: string | null
          origen: string
          tipo: string
          titulares: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          beneficiario?: string
          created_at?: string
          cuenta: string
          id?: string
          notas?: string | null
          origen?: string
          tipo?: string
          titulares?: string[]
          updated_at?: string
        }
        Update: {
          activo?: boolean
          beneficiario?: string
          created_at?: string
          cuenta?: string
          id?: string
          notas?: string | null
          origen?: string
          tipo?: string
          titulares?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      banco_lotes_automaticos: {
        Row: {
          archivo: string | null
          comisiones: number
          conciliados: number
          creadas: number
          creado_en: string
          creado_por: string | null
          deshecho_en: string | null
          deshecho_por: string | null
          deshechos: number | null
          detalle: NonNullable<Json>
          id: string
          no_aplica: number
          origen: string
          revision: number
          tf_liberados: string[]
          total: number
        }
        ComputedFields: never
        Insert: {
          archivo?: string | null
          comisiones?: number
          conciliados?: number
          creadas?: number
          creado_en?: string
          creado_por?: string | null
          deshecho_en?: string | null
          deshecho_por?: string | null
          deshechos?: number | null
          detalle?: NonNullable<Json>
          id?: string
          no_aplica?: number
          origen?: string
          revision?: number
          tf_liberados?: string[]
          total?: number
        }
        Update: {
          archivo?: string | null
          comisiones?: number
          conciliados?: number
          creadas?: number
          creado_en?: string
          creado_por?: string | null
          deshecho_en?: string | null
          deshecho_por?: string | null
          deshechos?: number | null
          detalle?: NonNullable<Json>
          id?: string
          no_aplica?: number
          origen?: string
          revision?: number
          tf_liberados?: string[]
          total?: number
        }
        Relationships: []
      }
      banco_movimientos: {
        Row: {
          codigo_transaccion: string | null
          conciliado: boolean
          conciliado_auto: boolean
          conciliado_en: string | null
          conciliado_id: string | null
          conciliado_por: string | null
          conciliado_tipo: string | null
          created_at: string
          cuenta: string
          descripcion: string | null
          diferencia_diario: number | null
          fecha: string
          hash_linea: string
          id: string
          lote_conciliacion: string | null
          lote_marcado: string | null
          monto: number
          motivo_diferencia: string | null
          notas: string | null
          numero_cheque: string | null
          referencia: string | null
          revision_motivo: string | null
          tipo: string
          vinculado_movimiento_id: string | null
        }
        ComputedFields: never
        Insert: {
          codigo_transaccion?: string | null
          conciliado?: boolean
          conciliado_auto?: boolean
          conciliado_en?: string | null
          conciliado_id?: string | null
          conciliado_por?: string | null
          conciliado_tipo?: string | null
          created_at?: string
          cuenta?: string
          descripcion?: string | null
          diferencia_diario?: number | null
          fecha: string
          hash_linea: string
          id?: string
          lote_conciliacion?: string | null
          lote_marcado?: string | null
          monto: number
          motivo_diferencia?: string | null
          notas?: string | null
          numero_cheque?: string | null
          referencia?: string | null
          revision_motivo?: string | null
          tipo: string
          vinculado_movimiento_id?: string | null
        }
        Update: {
          codigo_transaccion?: string | null
          conciliado?: boolean
          conciliado_auto?: boolean
          conciliado_en?: string | null
          conciliado_id?: string | null
          conciliado_por?: string | null
          conciliado_tipo?: string | null
          created_at?: string
          cuenta?: string
          descripcion?: string | null
          diferencia_diario?: number | null
          fecha?: string
          hash_linea?: string
          id?: string
          lote_conciliacion?: string | null
          lote_marcado?: string | null
          monto?: number
          motivo_diferencia?: string | null
          notas?: string | null
          numero_cheque?: string | null
          referencia?: string | null
          revision_motivo?: string | null
          tipo?: string
          vinculado_movimiento_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "banco_movimientos_vinculado_movimiento_id_fkey"
            columns: ["vinculado_movimiento_id"]
            isOneToOne: false
            referencedRelation: "banco_movimientos"
            referencedColumns: ["id"]
          },
        ]
      }
      banco_reglas: {
        Row: {
          activo: boolean
          beneficiario: string | null
          categoria: string | null
          concepto: string | null
          created_at: string
          id: string
          orden: number
          palabra_clave: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          beneficiario?: string | null
          categoria?: string | null
          concepto?: string | null
          created_at?: string
          id?: string
          orden?: number
          palabra_clave: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          beneficiario?: string | null
          categoria?: string | null
          concepto?: string | null
          created_at?: string
          id?: string
          orden?: number
          palabra_clave?: string
          updated_at?: string
        }
        Relationships: []
      }
      calculos_pre_liquidacion: {
        Row: {
          creado_por: string | null
          created_at: string
          datos_entrada: NonNullable<Json>
          id: string
          nombre_importador: string | null
          resultado: NonNullable<Json>
          tasa_cambio: number | null
        }
        ComputedFields: never
        Insert: {
          creado_por?: string | null
          created_at?: string
          datos_entrada: NonNullable<Json>
          id?: string
          nombre_importador?: string | null
          resultado: NonNullable<Json>
          tasa_cambio?: number | null
        }
        Update: {
          creado_por?: string | null
          created_at?: string
          datos_entrada?: NonNullable<Json>
          id?: string
          nombre_importador?: string | null
          resultado?: NonNullable<Json>
          tasa_cambio?: number | null
        }
        Relationships: []
      }
      capitulo_notas: {
        Row: {
          capitulo: number
          notas_texto: string
          vigente_desde: string
        }
        ComputedFields: never
        Insert: {
          capitulo: number
          notas_texto: string
          vigente_desde?: string
        }
        Update: {
          capitulo?: number
          notas_texto?: string
          vigente_desde?: string
        }
        Relationships: []
      }
      catalogo_acuerdos: {
        Row: {
          codigo: string
          created_at: string
          estado: string
          id: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          estado?: string
          id?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_arancelario: {
        Row: {
          activo: boolean
          capitulo: number | null
          capitulo_titulo: string
          codigo: string
          codigo_partida: string
          created_at: string
          descripcion: string
          es_hoja: boolean
          exento_itbis: boolean | null
          gravamen_pct: number | null
          id: string
          nivel: number
          notas_legales: string | null
          requiere_permiso: boolean
          seccion: string
          updated_at: string
          vigente_desde: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          capitulo?: number | null
          capitulo_titulo: string
          codigo: string
          codigo_partida: string
          created_at?: string
          descripcion: string
          es_hoja: boolean
          exento_itbis?: boolean | null
          gravamen_pct?: number | null
          id?: string
          nivel: number
          notas_legales?: string | null
          requiere_permiso?: boolean
          seccion: string
          updated_at?: string
          vigente_desde?: string
        }
        Update: {
          activo?: boolean
          capitulo?: number | null
          capitulo_titulo?: string
          codigo?: string
          codigo_partida?: string
          created_at?: string
          descripcion?: string
          es_hoja?: boolean
          exento_itbis?: boolean | null
          gravamen_pct?: number | null
          id?: string
          nivel?: number
          notas_legales?: string | null
          requiere_permiso?: boolean
          seccion?: string
          updated_at?: string
          vigente_desde?: string
        }
        Relationships: []
      }
      catalogo_areas: {
        Row: {
          codigo: string
          created_at: string
          id: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          id?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          codigo?: string
          created_at?: string
          id?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_conceptos_gasto: {
        Row: {
          codigo: string
          created_at: string
          es_reembolso_defecto: boolean
          estado: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          es_reembolso_defecto?: boolean
          estado?: string
          id?: string
          nombre: string
        }
        Update: {
          codigo?: string
          created_at?: string
          es_reembolso_defecto?: boolean
          estado?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      catalogo_contactos: {
        Row: {
          activo: boolean
          created_at: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      catalogo_criterio_origen: {
        Row: {
          codigo: string
          created_at: string
          estado: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          estado?: string
          id?: string
          nombre: string
        }
        Update: {
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      catalogo_documentos_requeridos: {
        Row: {
          codigo: string
          created_at: string
          estado: string
          id: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          estado?: string
          id?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_estados_producto: {
        Row: {
          codigo: string
          created_at: string
          estado: string
          id: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          estado?: string
          id?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_etapas_logistica: {
        Row: {
          activo: boolean
          codigo: string
          id: string
          nombre: string
          orden: number
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          id?: string
          nombre: string
          orden: number
        }
        Update: {
          activo?: boolean
          codigo?: string
          id?: string
          nombre?: string
          orden?: number
        }
        Relationships: []
      }
      catalogo_gestores_honorarios: {
        Row: {
          codigo: string
          created_at: string
          estado: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          estado?: string
          id?: string
          nombre: string
        }
        Update: {
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      catalogo_hitos: {
        Row: {
          activo: boolean
          codigo: string
          con_alerta: boolean
          created_at: string
          descripcion: string | null
          id: string
          nombre: string
          orden: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          con_alerta?: boolean
          created_at?: string
          descripcion?: string | null
          id?: string
          nombre: string
          orden?: number
          updated_at?: string
        }
        Update: {
          activo?: boolean
          codigo?: string
          con_alerta?: boolean
          created_at?: string
          descripcion?: string | null
          id?: string
          nombre?: string
          orden?: number
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_incoterms: {
        Row: {
          activo: boolean
          created_at: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      catalogo_metodo_calificacion: {
        Row: {
          codigo: string
          created_at: string
          estado: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          estado?: string
          id?: string
          nombre: string
        }
        Update: {
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      catalogo_metodos_transporte: {
        Row: {
          codigo: string
          created_at: string
          estado: string
          id: string
          nombre: string
          nombre_eng: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          estado?: string
          id?: string
          nombre: string
          nombre_eng?: string | null
          updated_at?: string
        }
        Update: {
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          nombre?: string
          nombre_eng?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_paises: {
        Row: {
          activo: boolean
          codigo: string
          created_at: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          created_at?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          codigo?: string
          created_at?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_proveedores_logisticos: {
        Row: {
          activo: boolean
          contacto: string | null
          created_at: string
          email: string | null
          id: string
          nombre: string
          tax_id: string | null
          telefono: string | null
          tipo: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          contacto?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nombre: string
          tax_id?: string | null
          telefono?: string | null
          tipo?: string | null
        }
        Update: {
          activo?: boolean
          contacto?: string | null
          created_at?: string
          email?: string | null
          id?: string
          nombre?: string
          tax_id?: string | null
          telefono?: string | null
          tipo?: string | null
        }
        Relationships: []
      }
      catalogo_puertos: {
        Row: {
          activo: boolean
          cod_pais: string | null
          codigo: string
          created_at: string
          nombre: string
          pais: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          cod_pais?: string | null
          codigo: string
          created_at?: string
          nombre: string
          pais?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          cod_pais?: string | null
          codigo?: string
          created_at?: string
          nombre?: string
          pais?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_regimenes: {
        Row: {
          codigo: string
          created_at: string
          dias_habiles_presentar: number | null
          estado: string
          id: string
          nombre: string
          suspensivo_impuestos: boolean
          tipo_operacion: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          dias_habiles_presentar?: number | null
          estado?: string
          id?: string
          nombre: string
          suspensivo_impuestos?: boolean
          tipo_operacion?: string
          updated_at?: string
        }
        Update: {
          codigo?: string
          created_at?: string
          dias_habiles_presentar?: number | null
          estado?: string
          id?: string
          nombre?: string
          suspensivo_impuestos?: boolean
          tipo_operacion?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_tarifas_servicios: {
        Row: {
          activo: boolean
          categoria: string | null
          codigo: string | null
          created_at: string
          descripcion: string | null
          gravado: boolean
          id: string
          moneda: string
          servicio: string
          tarifa: number
          unidad: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          categoria?: string | null
          codigo?: string | null
          created_at?: string
          descripcion?: string | null
          gravado?: boolean
          id?: string
          moneda?: string
          servicio: string
          tarifa?: number
          unidad?: string
        }
        Update: {
          activo?: boolean
          categoria?: string | null
          codigo?: string | null
          created_at?: string
          descripcion?: string | null
          gravado?: boolean
          id?: string
          moneda?: string
          servicio?: string
          tarifa?: number
          unidad?: string
        }
        Relationships: []
      }
      catalogo_tasa_servicio_aduanero: {
        Row: {
          activo: boolean
          id: string
          tarifa_usd: number
          tipo_despacho: string
          unidad: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          id?: string
          tarifa_usd: number
          tipo_despacho: string
          unidad: string
        }
        Update: {
          activo?: boolean
          id?: string
          tarifa_usd?: number
          tipo_despacho?: string
          unidad?: string
        }
        Relationships: []
      }
      catalogo_tasas_arancelarias: {
        Row: {
          acuerdo_preferencial: string | null
          aplica_isc: boolean
          codigo_arancelario: string
          created_at: string
          origen_expediente_id: string | null
          origen_nota: string | null
          pct_gravamen: number | null
          pct_gravamen_preferencial: number | null
          pct_isc: number | null
          pct_itbis: number | null
          updated_at: string
          verificado: boolean
          verificado_at: string | null
          verificado_por: string | null
        }
        ComputedFields: never
        Insert: {
          acuerdo_preferencial?: string | null
          aplica_isc?: boolean
          codigo_arancelario: string
          created_at?: string
          origen_expediente_id?: string | null
          origen_nota?: string | null
          pct_gravamen?: number | null
          pct_gravamen_preferencial?: number | null
          pct_isc?: number | null
          pct_itbis?: number | null
          updated_at?: string
          verificado?: boolean
          verificado_at?: string | null
          verificado_por?: string | null
        }
        Update: {
          acuerdo_preferencial?: string | null
          aplica_isc?: boolean
          codigo_arancelario?: string
          created_at?: string
          origen_expediente_id?: string | null
          origen_nota?: string | null
          pct_gravamen?: number | null
          pct_gravamen_preferencial?: number | null
          pct_isc?: number | null
          pct_itbis?: number | null
          updated_at?: string
          verificado?: boolean
          verificado_at?: string | null
          verificado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_tasas_arancelarias_origen_expediente_id_fkey"
            columns: ["origen_expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogo_tasas_arancelarias_origen_expediente_id_fkey"
            columns: ["origen_expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogo_tasas_arancelarias_origen_expediente_id_fkey"
            columns: ["origen_expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "catalogo_tasas_arancelarias_origen_expediente_id_fkey"
            columns: ["origen_expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "catalogo_tasas_arancelarias_origen_expediente_id_fkey"
            columns: ["origen_expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "catalogo_tasas_arancelarias_origen_expediente_id_fkey"
            columns: ["origen_expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      catalogo_tasas_cambio: {
        Row: {
          created_at: string
          created_by: string | null
          fecha: string
          id: string
          notas: string | null
          tasa: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          fecha: string
          id?: string
          notas?: string | null
          tasa: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          fecha?: string
          id?: string
          notas?: string | null
          tasa?: number
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_terceros_extranjeros: {
        Row: {
          activo: boolean
          created_at: string
          direccion: string | null
          email: string | null
          fax: string | null
          id: string
          nombre: string
          pais_codigo: string | null
          pais_nombre: string | null
          rol_siga: string
          telefono: string | null
          tid: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          direccion?: string | null
          email?: string | null
          fax?: string | null
          id?: string
          nombre: string
          pais_codigo?: string | null
          pais_nombre?: string | null
          rol_siga?: string
          telefono?: string | null
          tid: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          direccion?: string | null
          email?: string | null
          fax?: string | null
          id?: string
          nombre?: string
          pais_codigo?: string | null
          pais_nombre?: string | null
          rol_siga?: string
          telefono?: string | null
          tid?: string
        }
        Relationships: []
      }
      catalogo_tipo_bl: {
        Row: {
          activo: boolean
          codigo: string
          created_at: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          created_at?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          codigo?: string
          created_at?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_tipo_consignatario: {
        Row: {
          activo: boolean
          codigo: string
          created_at: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          created_at?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          codigo?: string
          created_at?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_tipo_courier: {
        Row: {
          activo: boolean
          codigo: string
          created_at: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          created_at?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          codigo?: string
          created_at?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_tipo_documento_siga: {
        Row: {
          activo: boolean
          codigo: string
          created_at: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          created_at?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          codigo?: string
          created_at?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_tipo_emisor: {
        Row: {
          codigo: string
          created_at: string
          estado: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          estado?: string
          id?: string
          nombre: string
        }
        Update: {
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      catalogo_tipo_transito: {
        Row: {
          activo: boolean
          codigo: string
          created_at: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          created_at?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          codigo?: string
          created_at?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_tipo_transporte_manifiesto: {
        Row: {
          activo: boolean
          codigo: string
          created_at: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          created_at?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          codigo?: string
          created_at?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_tipos_carga: {
        Row: {
          activo: boolean
          created_at: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      catalogo_tipos_despacho: {
        Row: {
          codigo: string
          created_at: string
          estado: string
          id: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          estado?: string
          id?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_tipos_documento_id: {
        Row: {
          codigo: string
          created_at: string
          id: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          id?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          codigo?: string
          created_at?: string
          id?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_tratamientos_certificado: {
        Row: {
          codigo: string
          created_at: string
          estado: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          estado?: string
          id?: string
          nombre: string
        }
        Update: {
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      catalogo_unidades: {
        Row: {
          activo: boolean
          codigo: string
          created_at: string
          nombre: string
          nombre_eng: string | null
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          created_at?: string
          nombre: string
          nombre_eng?: string | null
          tipo?: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          codigo?: string
          created_at?: string
          nombre?: string
          nombre_eng?: string | null
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_uso_certificado: {
        Row: {
          codigo: string
          created_at: string
          estado: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          estado?: string
          id?: string
          nombre: string
        }
        Update: {
          codigo?: string
          created_at?: string
          estado?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      catalogo_viajes_transporte: {
        Row: {
          activo: boolean
          created_at: string
          created_by: string | null
          destino: string
          id: string
          moneda: string
          notas: string | null
          origen: string
          precio: number
          tipo_servicio: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          created_by?: string | null
          destino: string
          id?: string
          moneda?: string
          notas?: string | null
          origen: string
          precio?: number
          tipo_servicio?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          created_by?: string | null
          destino?: string
          id?: string
          moneda?: string
          notas?: string | null
          origen?: string
          precio?: number
          tipo_servicio?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cliente_usuarios: {
        Row: {
          activo: boolean
          cliente_id: string
          created_at: string
          created_by: string | null
          debe_cambiar_password: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          cliente_id: string
          created_at?: string
          created_by?: string | null
          debe_cambiar_password?: boolean
          user_id: string
        }
        Update: {
          activo?: boolean
          cliente_id?: string
          created_at?: string
          created_by?: string | null
          debe_cambiar_password?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cliente_usuarios_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes: {
        Row: {
          activo: boolean
          contacto: string | null
          correo_generado: boolean
          created_at: string
          created_by: string | null
          direccion: string | null
          email: string | null
          id: string
          nombre: string
          registrado_proindustria: boolean
          rnc: string | null
          telefono: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          contacto?: string | null
          correo_generado?: boolean
          created_at?: string
          created_by?: string | null
          direccion?: string | null
          email?: string | null
          id?: string
          nombre: string
          registrado_proindustria?: boolean
          rnc?: string | null
          telefono?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          contacto?: string | null
          correo_generado?: boolean
          created_at?: string
          created_by?: string | null
          direccion?: string | null
          email?: string | null
          id?: string
          nombre?: string
          registrado_proindustria?: boolean
          rnc?: string | null
          telefono?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      confirmaciones_correo: {
        Row: {
          asunto: string
          cc: string | null
          created_at: string
          cuerpo: string
          enviado_en: string | null
          estado: string
          expediente_id: string | null
          id: string
          id_hilo: string | null
          para: string
          solicitud_correo_id: string | null
        }
        ComputedFields: never
        Insert: {
          asunto: string
          cc?: string | null
          created_at?: string
          cuerpo: string
          enviado_en?: string | null
          estado?: string
          expediente_id?: string | null
          id?: string
          id_hilo?: string | null
          para: string
          solicitud_correo_id?: string | null
        }
        Update: {
          asunto?: string
          cc?: string | null
          created_at?: string
          cuerpo?: string
          enviado_en?: string | null
          estado?: string
          expediente_id?: string | null
          id?: string
          id_hilo?: string | null
          para?: string
          solicitud_correo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "confirmaciones_correo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "confirmaciones_correo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "confirmaciones_correo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "confirmaciones_correo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "confirmaciones_correo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "confirmaciones_correo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "confirmaciones_correo_solicitud_correo_id_fkey"
            columns: ["solicitud_correo_id"]
            isOneToOne: false
            referencedRelation: "solicitudes_correo"
            referencedColumns: ["id"]
          },
        ]
      }
      copiloto_clasificaciones: {
        Row: {
          archivo: string
          created_at: string
          created_by: string
          id: string
          lineas: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          archivo: string
          created_at?: string
          created_by?: string
          id?: string
          lineas: NonNullable<Json>
        }
        Update: {
          archivo?: string
          created_at?: string
          created_by?: string
          id?: string
          lineas?: NonNullable<Json>
        }
        Relationships: []
      }
      correo_documentos_combinados: {
        Row: {
          bloqueado_hasta: string | null
          created_at: string
          documento_id: string | null
          error: string | null
          estado: string
          expediente_id: string | null
          id: string
          intentos: number
          motivo: string
          nombre: string
          paginas: number | null
          procesado_en: string | null
          resultado: NonNullable<Json>
          solicitud_id: string | null
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          bloqueado_hasta?: string | null
          created_at?: string
          documento_id?: string | null
          error?: string | null
          estado?: string
          expediente_id?: string | null
          id?: string
          intentos?: number
          motivo?: string
          nombre: string
          paginas?: number | null
          procesado_en?: string | null
          resultado?: NonNullable<Json>
          solicitud_id?: string | null
          storage_path: string
        }
        Update: {
          bloqueado_hasta?: string | null
          created_at?: string
          documento_id?: string | null
          error?: string | null
          estado?: string
          expediente_id?: string | null
          id?: string
          intentos?: number
          motivo?: string
          nombre?: string
          paginas?: number | null
          procesado_en?: string | null
          resultado?: NonNullable<Json>
          solicitud_id?: string | null
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "correo_documentos_combinados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correo_documentos_combinados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correo_documentos_combinados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "correo_documentos_combinados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "correo_documentos_combinados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "correo_documentos_combinados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "correo_documentos_combinados_solicitud_id_fkey"
            columns: ["solicitud_id"]
            isOneToOne: false
            referencedRelation: "solicitudes_correo"
            referencedColumns: ["id"]
          },
        ]
      }
      correos_recibidos: {
        Row: {
          adjuntos_borrados_en: string | null
          adjuntos_en_gmail: number | null
          adjuntos_respaldo: NonNullable<Json>
          adjuntos_total: number
          advertencias: string[]
          alerta_vista_en: string | null
          alerta_vista_por: string | null
          asunto: string
          cc: string | null
          clave: string
          cola_causa: string | null
          conflictos: NonNullable<Json>
          created_at: string
          cuerpo: string | null
          descartado_en: string | null
          descarte_categoria: string | null
          destinatarios: string | null
          en_cola_desde: string | null
          expediente_id: string | null
          expediente_numero: string | null
          fecha_correo: string | null
          id: string
          id_hilo: string | null
          id_mensaje: string | null
          intentos: number
          motivo: string | null
          pdfs_en_gmail: number | null
          primer_intento_at: string
          propuestas: NonNullable<Json>
          recuperado_en: string | null
          recuperado_por: string | null
          reintentable: boolean
          remitente: string
          remitente_correo: string | null
          resultado: string
          solicitud_id: string | null
          ultimo_intento_at: string
          updated_at: string
          vinculo: string | null
        }
        ComputedFields: never
        Insert: {
          adjuntos_borrados_en?: string | null
          adjuntos_en_gmail?: number | null
          adjuntos_respaldo?: NonNullable<Json>
          adjuntos_total?: number
          advertencias?: string[]
          alerta_vista_en?: string | null
          alerta_vista_por?: string | null
          asunto?: string
          cc?: string | null
          clave: string
          cola_causa?: string | null
          conflictos?: NonNullable<Json>
          created_at?: string
          cuerpo?: string | null
          descartado_en?: string | null
          descarte_categoria?: string | null
          destinatarios?: string | null
          en_cola_desde?: string | null
          expediente_id?: string | null
          expediente_numero?: string | null
          fecha_correo?: string | null
          id?: string
          id_hilo?: string | null
          id_mensaje?: string | null
          intentos?: number
          motivo?: string | null
          pdfs_en_gmail?: number | null
          primer_intento_at?: string
          propuestas?: NonNullable<Json>
          recuperado_en?: string | null
          recuperado_por?: string | null
          reintentable?: boolean
          remitente?: string
          remitente_correo?: string | null
          resultado?: string
          solicitud_id?: string | null
          ultimo_intento_at?: string
          updated_at?: string
          vinculo?: string | null
        }
        Update: {
          adjuntos_borrados_en?: string | null
          adjuntos_en_gmail?: number | null
          adjuntos_respaldo?: NonNullable<Json>
          adjuntos_total?: number
          advertencias?: string[]
          alerta_vista_en?: string | null
          alerta_vista_por?: string | null
          asunto?: string
          cc?: string | null
          clave?: string
          cola_causa?: string | null
          conflictos?: NonNullable<Json>
          created_at?: string
          cuerpo?: string | null
          descartado_en?: string | null
          descarte_categoria?: string | null
          destinatarios?: string | null
          en_cola_desde?: string | null
          expediente_id?: string | null
          expediente_numero?: string | null
          fecha_correo?: string | null
          id?: string
          id_hilo?: string | null
          id_mensaje?: string | null
          intentos?: number
          motivo?: string | null
          pdfs_en_gmail?: number | null
          primer_intento_at?: string
          propuestas?: NonNullable<Json>
          recuperado_en?: string | null
          recuperado_por?: string | null
          reintentable?: boolean
          remitente?: string
          remitente_correo?: string | null
          resultado?: string
          solicitud_id?: string | null
          ultimo_intento_at?: string
          updated_at?: string
          vinculo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "correos_recibidos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correos_recibidos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correos_recibidos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "correos_recibidos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "correos_recibidos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "correos_recibidos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "correos_recibidos_solicitud_id_fkey"
            columns: ["solicitud_id"]
            isOneToOne: false
            referencedRelation: "solicitudes_correo"
            referencedColumns: ["id"]
          },
        ]
      }
      costos: {
        Row: {
          concepto: string
          created_at: string
          estado_cobro: string
          estado_facturacion: string
          expediente_id: string
          fecha_pago: string | null
          id: string
          moneda: Database["public"]["Enums"]["moneda"]
          monto_estimado: number
          monto_real: number
          observaciones: string | null
          referencia: string | null
        }
        ComputedFields: never
        Insert: {
          concepto: string
          created_at?: string
          estado_cobro?: string
          estado_facturacion?: string
          expediente_id: string
          fecha_pago?: string | null
          id?: string
          moneda?: Database["public"]["Enums"]["moneda"]
          monto_estimado?: number
          monto_real?: number
          observaciones?: string | null
          referencia?: string | null
        }
        Update: {
          concepto?: string
          created_at?: string
          estado_cobro?: string
          estado_facturacion?: string
          expediente_id?: string
          fecha_pago?: string | null
          id?: string
          moneda?: Database["public"]["Enums"]["moneda"]
          monto_estimado?: number
          monto_real?: number
          observaciones?: string | null
          referencia?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "costos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "costos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "costos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "costos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "costos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "costos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      costos_producto: {
        Row: {
          concepto: string
          created_at: string
          expediente_id: string
          id: string
          moneda: string
          monto_estimado: number
          monto_real: number
          observaciones: string | null
        }
        ComputedFields: never
        Insert: {
          concepto: string
          created_at?: string
          expediente_id: string
          id?: string
          moneda?: string
          monto_estimado?: number
          monto_real?: number
          observaciones?: string | null
        }
        Update: {
          concepto?: string
          created_at?: string
          expediente_id?: string
          id?: string
          moneda?: string
          monto_estimado?: number
          monto_real?: number
          observaciones?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "costos_producto_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "costos_producto_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "costos_producto_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "costos_producto_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "costos_producto_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "costos_producto_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      cotizacion_productos: {
        Row: {
          aplica_isc: boolean | null
          cantidad: number | null
          cod_marca: string | null
          cod_modelo: string | null
          codigo_arancelario: string | null
          cotizacion_id: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          detalle_producto: string | null
          especificaciones: string | null
          estado_producto_codigo: string | null
          id: string
          item_no: number | null
          marca: string | null
          modelo: string | null
          pais_origen: string | null
          pais_origen_codigo: string | null
          pct_gravamen: number | null
          pct_isc: number | null
          pct_itbis: number | null
          peso: number | null
          product_code: string | null
          unidad_codigo: string | null
          unidad_medida: string | null
          updated_at: string
          valor_fob: number | null
        }
        ComputedFields: never
        Insert: {
          aplica_isc?: boolean | null
          cantidad?: number | null
          cod_marca?: string | null
          cod_modelo?: string | null
          codigo_arancelario?: string | null
          cotizacion_id: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          detalle_producto?: string | null
          especificaciones?: string | null
          estado_producto_codigo?: string | null
          id?: string
          item_no?: number | null
          marca?: string | null
          modelo?: string | null
          pais_origen?: string | null
          pais_origen_codigo?: string | null
          pct_gravamen?: number | null
          pct_isc?: number | null
          pct_itbis?: number | null
          peso?: number | null
          product_code?: string | null
          unidad_codigo?: string | null
          unidad_medida?: string | null
          updated_at?: string
          valor_fob?: number | null
        }
        Update: {
          aplica_isc?: boolean | null
          cantidad?: number | null
          cod_marca?: string | null
          cod_modelo?: string | null
          codigo_arancelario?: string | null
          cotizacion_id?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          detalle_producto?: string | null
          especificaciones?: string | null
          estado_producto_codigo?: string | null
          id?: string
          item_no?: number | null
          marca?: string | null
          modelo?: string | null
          pais_origen?: string | null
          pais_origen_codigo?: string | null
          pct_gravamen?: number | null
          pct_isc?: number | null
          pct_itbis?: number | null
          peso?: number | null
          product_code?: string | null
          unidad_codigo?: string | null
          unidad_medida?: string | null
          updated_at?: string
          valor_fob?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cotizacion_productos_cotizacion_id_fkey"
            columns: ["cotizacion_id"]
            isOneToOne: false
            referencedRelation: "cotizaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      cotizaciones: {
        Row: {
          cliente_id: string | null
          contacto: string | null
          created_at: string
          created_by: string | null
          destino: string | null
          documento_url: string | null
          eliminado_en: string | null
          eliminado_por: string | null
          estado: Database["public"]["Enums"]["cotizacion_estado"]
          fecha_emision: string
          fecha_vigencia: string | null
          flete: number | null
          id: string
          incoterm: string | null
          moneda: Database["public"]["Enums"]["moneda"]
          notas: string | null
          numero: string | null
          orden_id: string | null
          origen: string | null
          otros: number | null
          peso_kg: number | null
          seguro: number | null
          suplidor: string | null
          suplidor_rnc: string | null
          tarifa_propuesta: number | null
          tasa_cambio_usada: number | null
          tipo_carga: string | null
          tipo_mercancia: string | null
          tipo_operacion: string | null
          updated_at: string
          vendedor_id: string | null
          volumen_m3: number | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          contacto?: string | null
          created_at?: string
          created_by?: string | null
          destino?: string | null
          documento_url?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          estado?: Database["public"]["Enums"]["cotizacion_estado"]
          fecha_emision?: string
          fecha_vigencia?: string | null
          flete?: number | null
          id?: string
          incoterm?: string | null
          moneda?: Database["public"]["Enums"]["moneda"]
          notas?: string | null
          numero?: string | null
          orden_id?: string | null
          origen?: string | null
          otros?: number | null
          peso_kg?: number | null
          seguro?: number | null
          suplidor?: string | null
          suplidor_rnc?: string | null
          tarifa_propuesta?: number | null
          tasa_cambio_usada?: number | null
          tipo_carga?: string | null
          tipo_mercancia?: string | null
          tipo_operacion?: string | null
          updated_at?: string
          vendedor_id?: string | null
          volumen_m3?: number | null
        }
        Update: {
          cliente_id?: string | null
          contacto?: string | null
          created_at?: string
          created_by?: string | null
          destino?: string | null
          documento_url?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          estado?: Database["public"]["Enums"]["cotizacion_estado"]
          fecha_emision?: string
          fecha_vigencia?: string | null
          flete?: number | null
          id?: string
          incoterm?: string | null
          moneda?: Database["public"]["Enums"]["moneda"]
          notas?: string | null
          numero?: string | null
          orden_id?: string | null
          origen?: string | null
          otros?: number | null
          peso_kg?: number | null
          seguro?: number | null
          suplidor?: string | null
          suplidor_rnc?: string | null
          tarifa_propuesta?: number | null
          tasa_cambio_usada?: number | null
          tipo_carga?: string | null
          tipo_mercancia?: string | null
          tipo_operacion?: string | null
          updated_at?: string
          vendedor_id?: string | null
          volumen_m3?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cotizaciones_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizaciones_orden_fk"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "ordenes"
            referencedColumns: ["id"]
          },
        ]
      }
      cotizaciones_servicios: {
        Row: {
          cliente_id: string | null
          creado_por: string | null
          created_at: string
          estado: string
          expediente_id: string | null
          factura_id: string | null
          fecha: string
          fecha_vigencia: string | null
          id: string
          notas: string | null
          numero: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          creado_por?: string | null
          created_at?: string
          estado?: string
          expediente_id?: string | null
          factura_id?: string | null
          fecha?: string
          fecha_vigencia?: string | null
          id?: string
          notas?: string | null
          numero: string
          updated_at?: string
        }
        Update: {
          cliente_id?: string | null
          creado_por?: string | null
          created_at?: string
          estado?: string
          expediente_id?: string | null
          factura_id?: string | null
          fecha?: string
          fecha_vigencia?: string | null
          id?: string
          notas?: string | null
          numero?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cotizaciones_servicios_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizaciones_servicios_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizaciones_servicios_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizaciones_servicios_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "cotizaciones_servicios_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "cotizaciones_servicios_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "cotizaciones_servicios_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "cotizaciones_servicios_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cotizaciones_servicios_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["id"]
          },
        ]
      }
      cotizaciones_servicios_lineas: {
        Row: {
          cantidad: number
          codigo: string | null
          cotizacion_id: string
          descripcion: string | null
          gravado: boolean
          id: string
          moneda: string
          orden: number
          servicio: string
          subtotal: number
          tarifa_unitaria: number
        }
        ComputedFields: never
        Insert: {
          cantidad?: number
          codigo?: string | null
          cotizacion_id: string
          descripcion?: string | null
          gravado?: boolean
          id?: string
          moneda?: string
          orden?: number
          servicio: string
          subtotal?: number
          tarifa_unitaria?: number
        }
        Update: {
          cantidad?: number
          codigo?: string | null
          cotizacion_id?: string
          descripcion?: string | null
          gravado?: boolean
          id?: string
          moneda?: string
          orden?: number
          servicio?: string
          subtotal?: number
          tarifa_unitaria?: number
        }
        Relationships: [
          {
            foreignKeyName: "cotizaciones_servicios_lineas_cotizacion_id_fkey"
            columns: ["cotizacion_id"]
            isOneToOne: false
            referencedRelation: "cotizaciones_servicios"
            referencedColumns: ["id"]
          },
        ]
      }
      cuentas_por_pagar: {
        Row: {
          categoria: Database["public"]["Enums"]["cxp_categoria"]
          created_at: string
          created_by: string | null
          estado: Database["public"]["Enums"]["cxp_estado"]
          expediente_id: string | null
          factura_archivo_nombre: string | null
          factura_archivo_path: string | null
          factura_archivo_sha256: string | null
          fecha_factura: string | null
          fecha_vencimiento: string | null
          gasto_id: string | null
          gasto_operativo_id: string | null
          id: string
          lectura_factura: Json | null
          moneda: string
          monto_pagado: number
          monto_total: number
          ncf_proveedor: string | null
          notas: string | null
          numero_factura: string | null
          proveedor_nombre: string
          proveedor_rnc: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          categoria?: Database["public"]["Enums"]["cxp_categoria"]
          created_at?: string
          created_by?: string | null
          estado?: Database["public"]["Enums"]["cxp_estado"]
          expediente_id?: string | null
          factura_archivo_nombre?: string | null
          factura_archivo_path?: string | null
          factura_archivo_sha256?: string | null
          fecha_factura?: string | null
          fecha_vencimiento?: string | null
          gasto_id?: string | null
          gasto_operativo_id?: string | null
          id?: string
          lectura_factura?: Json | null
          moneda?: string
          monto_pagado?: number
          monto_total?: number
          ncf_proveedor?: string | null
          notas?: string | null
          numero_factura?: string | null
          proveedor_nombre: string
          proveedor_rnc?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          categoria?: Database["public"]["Enums"]["cxp_categoria"]
          created_at?: string
          created_by?: string | null
          estado?: Database["public"]["Enums"]["cxp_estado"]
          expediente_id?: string | null
          factura_archivo_nombre?: string | null
          factura_archivo_path?: string | null
          factura_archivo_sha256?: string | null
          fecha_factura?: string | null
          fecha_vencimiento?: string | null
          gasto_id?: string | null
          gasto_operativo_id?: string | null
          id?: string
          lectura_factura?: Json | null
          moneda?: string
          monto_pagado?: number
          monto_total?: number
          ncf_proveedor?: string | null
          notas?: string | null
          numero_factura?: string | null
          proveedor_nombre?: string
          proveedor_rnc?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cuentas_por_pagar_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_por_pagar_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_por_pagar_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "cuentas_por_pagar_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "cuentas_por_pagar_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "cuentas_por_pagar_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "cuentas_por_pagar_gasto_id_fkey"
            columns: ["gasto_id"]
            isOneToOne: false
            referencedRelation: "gastos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuentas_por_pagar_gasto_operativo_id_fkey"
            columns: ["gasto_operativo_id"]
            isOneToOne: false
            referencedRelation: "gastos_operativos"
            referencedColumns: ["id"]
          },
        ]
      }
      cxc_pagos: {
        Row: {
          creado_por: string | null
          created_at: string
          es_retencion: boolean
          factura_id: string
          fecha_pago: string
          id: string
          lote_pago: string | null
          metodo_pago: string | null
          monto: number
          notas: string | null
          referencia: string | null
        }
        ComputedFields: never
        Insert: {
          creado_por?: string | null
          created_at?: string
          es_retencion?: boolean
          factura_id: string
          fecha_pago?: string
          id?: string
          lote_pago?: string | null
          metodo_pago?: string | null
          monto: number
          notas?: string | null
          referencia?: string | null
        }
        Update: {
          creado_por?: string | null
          created_at?: string
          es_retencion?: boolean
          factura_id?: string
          fecha_pago?: string
          id?: string
          lote_pago?: string | null
          metodo_pago?: string | null
          monto?: number
          notas?: string | null
          referencia?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cxc_pagos_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cxc_pagos_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["id"]
          },
        ]
      }
      dga_areas: {
        Row: {
          area: string
          codigo: string
          localizacion: string | null
        }
        ComputedFields: never
        Insert: {
          area: string
          codigo: string
          localizacion?: string | null
        }
        Update: {
          area?: string
          codigo?: string
          localizacion?: string | null
        }
        Relationships: []
      }
      dga_depositos_destino: {
        Row: {
          area_codigo: string | null
          centro_logistico: string | null
          codigo: string
          created_at: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_codigo?: string | null
          centro_logistico?: string | null
          codigo: string
          created_at?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          area_codigo?: string | null
          centro_logistico?: string | null
          codigo?: string
          created_at?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      dga_paises: {
        Row: {
          codigo: string
          pais: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          pais: string
        }
        Update: {
          codigo?: string
          pais?: string
        }
        Relationships: []
      }
      dga_productos_historico: {
        Row: {
          aplica_isc: boolean
          busqueda: string | null
          cod_marca: string | null
          cod_modelo: string | null
          codigo_producto: string
          created_at: string
          especificaciones: string | null
          estado: string | null
          marca: string | null
          modelo: string | null
          nombre_producto: string | null
          pais: string | null
          partida_arancelaria: string | null
          pct_gravamen: number | null
          pct_isc: number | null
          pct_itbis: number | null
          regimen: string | null
          unidad: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aplica_isc?: boolean
          busqueda?: never
          cod_marca?: string | null
          cod_modelo?: string | null
          codigo_producto: string
          created_at?: string
          especificaciones?: string | null
          estado?: string | null
          marca?: string | null
          modelo?: string | null
          nombre_producto?: string | null
          pais?: string | null
          partida_arancelaria?: string | null
          pct_gravamen?: number | null
          pct_isc?: number | null
          pct_itbis?: number | null
          regimen?: string | null
          unidad?: string | null
          updated_at?: string
        }
        Update: {
          aplica_isc?: boolean
          busqueda?: never
          cod_marca?: string | null
          cod_modelo?: string | null
          codigo_producto?: string
          created_at?: string
          especificaciones?: string | null
          estado?: string | null
          marca?: string | null
          modelo?: string | null
          nombre_producto?: string | null
          pais?: string | null
          partida_arancelaria?: string | null
          pct_gravamen?: number | null
          pct_isc?: number | null
          pct_itbis?: number | null
          regimen?: string | null
          unidad?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      dga_puerto_area: {
        Row: {
          area_codigo: string
          created_at: string
          puerto_codigo: string
        }
        ComputedFields: never
        Insert: {
          area_codigo: string
          created_at?: string
          puerto_codigo: string
        }
        Update: {
          area_codigo?: string
          created_at?: string
          puerto_codigo?: string
        }
        Relationships: []
      }
      dga_puertos: {
        Row: {
          codigo: string
          codigo_pais: string | null
          pais: string | null
          puerto: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          codigo_pais?: string | null
          pais?: string | null
          puerto: string
        }
        Update: {
          codigo?: string
          codigo_pais?: string | null
          pais?: string | null
          puerto?: string
        }
        Relationships: []
      }
      documento_versiones: {
        Row: {
          actualizado_en_previo: string | null
          actualizado_origen_previo: string | null
          actualizado_por_previo: string | null
          codigo_siga: string | null
          created_at: string
          documento_id: string
          expediente_id: string
          file_hash: string | null
          id: string
          origen: string
          reemplazado_en: string
          reemplazado_por: string | null
          storage_path: string
          subido_en: string
          subido_por: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en_previo?: string | null
          actualizado_origen_previo?: string | null
          actualizado_por_previo?: string | null
          codigo_siga?: string | null
          created_at?: string
          documento_id: string
          expediente_id: string
          file_hash?: string | null
          id?: string
          origen?: string
          reemplazado_en?: string
          reemplazado_por?: string | null
          storage_path: string
          subido_en: string
          subido_por?: string | null
          tipo: string
        }
        Update: {
          actualizado_en_previo?: string | null
          actualizado_origen_previo?: string | null
          actualizado_por_previo?: string | null
          codigo_siga?: string | null
          created_at?: string
          documento_id?: string
          expediente_id?: string
          file_hash?: string | null
          id?: string
          origen?: string
          reemplazado_en?: string
          reemplazado_por?: string | null
          storage_path?: string
          subido_en?: string
          subido_por?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "documento_versiones_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
        ]
      }
      documentos: {
        Row: {
          actualizado_en: string | null
          actualizado_origen: string | null
          actualizado_por: string | null
          codigo_siga: string | null
          creado_por: string | null
          created_at: string
          emitido_por: string | null
          enviado_en: string | null
          enviado_por: string | null
          estado: Database["public"]["Enums"]["doc_estado"]
          expediente_id: string
          fecha_emision: string | null
          fecha_recepcion: string | null
          fecha_vencimiento: string | null
          file_hash: string | null
          id: string
          incoterm: string | null
          lectura_dua: Json | null
          lectura_operativa: Json | null
          lectura_recibo: Json | null
          lectura_siga: Json | null
          moneda: string | null
          observaciones: string | null
          orden_compra: string | null
          orden_id: string | null
          origen_cambio: string | null
          referencia: string | null
          responsable_id: string | null
          storage_path: string | null
          tipo: string
          updated_at: string
          valor_flete: number | null
          valor_fob: number | null
          valor_seguro: number | null
          valor_total: number | null
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string | null
          actualizado_origen?: string | null
          actualizado_por?: string | null
          codigo_siga?: string | null
          creado_por?: string | null
          created_at?: string
          emitido_por?: string | null
          enviado_en?: string | null
          enviado_por?: string | null
          estado?: Database["public"]["Enums"]["doc_estado"]
          expediente_id: string
          fecha_emision?: string | null
          fecha_recepcion?: string | null
          fecha_vencimiento?: string | null
          file_hash?: string | null
          id?: string
          incoterm?: string | null
          lectura_dua?: Json | null
          lectura_operativa?: Json | null
          lectura_recibo?: Json | null
          lectura_siga?: Json | null
          moneda?: string | null
          observaciones?: string | null
          orden_compra?: string | null
          orden_id?: string | null
          origen_cambio?: string | null
          referencia?: string | null
          responsable_id?: string | null
          storage_path?: string | null
          tipo: string
          updated_at?: string
          valor_flete?: number | null
          valor_fob?: number | null
          valor_seguro?: number | null
          valor_total?: number | null
        }
        Update: {
          actualizado_en?: string | null
          actualizado_origen?: string | null
          actualizado_por?: string | null
          codigo_siga?: string | null
          creado_por?: string | null
          created_at?: string
          emitido_por?: string | null
          enviado_en?: string | null
          enviado_por?: string | null
          estado?: Database["public"]["Enums"]["doc_estado"]
          expediente_id?: string
          fecha_emision?: string | null
          fecha_recepcion?: string | null
          fecha_vencimiento?: string | null
          file_hash?: string | null
          id?: string
          incoterm?: string | null
          lectura_dua?: Json | null
          lectura_operativa?: Json | null
          lectura_recibo?: Json | null
          lectura_siga?: Json | null
          moneda?: string | null
          observaciones?: string | null
          orden_compra?: string | null
          orden_id?: string | null
          origen_cambio?: string | null
          referencia?: string | null
          responsable_id?: string | null
          storage_path?: string | null
          tipo?: string
          updated_at?: string
          valor_flete?: number | null
          valor_fob?: number | null
          valor_seguro?: number | null
          valor_total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "documentos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "documentos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "documentos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "documentos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "documentos_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "ordenes"
            referencedColumns: ["id"]
          },
        ]
      }
      documentos_generados: {
        Row: {
          creado_por: string | null
          created_at: string
          expediente_id: string
          html_resuelto: string
          id: string
          plantilla_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          creado_por?: string | null
          created_at?: string
          expediente_id: string
          html_resuelto: string
          id?: string
          plantilla_id?: string | null
          updated_at?: string
        }
        Update: {
          creado_por?: string | null
          created_at?: string
          expediente_id?: string
          html_resuelto?: string
          id?: string
          plantilla_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "documentos_generados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_generados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_generados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "documentos_generados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "documentos_generados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "documentos_generados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "documentos_generados_plantilla_id_fkey"
            columns: ["plantilla_id"]
            isOneToOne: false
            referencedRelation: "plantillas_documentos"
            referencedColumns: ["id"]
          },
        ]
      }
      documentos_legales_empresa: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          entidad_emisora: string | null
          fecha_emision: string | null
          fecha_vencimiento: string | null
          id: string
          notas: string | null
          numero_referencia: string | null
          responsable: string | null
          storage_path: string | null
          tipo: Database["public"]["Enums"]["documento_legal_tipo"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          entidad_emisora?: string | null
          fecha_emision?: string | null
          fecha_vencimiento?: string | null
          id?: string
          notas?: string | null
          numero_referencia?: string | null
          responsable?: string | null
          storage_path?: string | null
          tipo: Database["public"]["Enums"]["documento_legal_tipo"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          entidad_emisora?: string | null
          fecha_emision?: string | null
          fecha_vencimiento?: string | null
          id?: string
          notas?: string | null
          numero_referencia?: string | null
          responsable?: string | null
          storage_path?: string | null
          tipo?: Database["public"]["Enums"]["documento_legal_tipo"]
          updated_at?: string
        }
        Relationships: []
      }
      documentos_papelera: {
        Row: {
          codigo_siga: string | null
          documento: NonNullable<Json>
          documento_id: string
          eliminado_en: string
          eliminado_por: string | null
          expediente_id: string
          id: string
          motivo: string | null
          storage_path: string | null
          tipo: string
          versiones: NonNullable<Json>
          vinculos: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          codigo_siga?: string | null
          documento: NonNullable<Json>
          documento_id: string
          eliminado_en?: string
          eliminado_por?: string | null
          expediente_id: string
          id?: string
          motivo?: string | null
          storage_path?: string | null
          tipo: string
          versiones?: NonNullable<Json>
          vinculos?: NonNullable<Json>
        }
        Update: {
          codigo_siga?: string | null
          documento?: NonNullable<Json>
          documento_id?: string
          eliminado_en?: string
          eliminado_por?: string | null
          expediente_id?: string
          id?: string
          motivo?: string | null
          storage_path?: string | null
          tipo?: string
          versiones?: NonNullable<Json>
          vinculos?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "documentos_papelera_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_papelera_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_papelera_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "documentos_papelera_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "documentos_papelera_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "documentos_papelera_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      empleado_documentos: {
        Row: {
          created_by: string | null
          empleado_id: string
          fecha_subida: string
          fecha_vencimiento: string | null
          id: string
          notas: string | null
          storage_path: string | null
          tipo: Database["public"]["Enums"]["documento_empleado_tipo"]
        }
        ComputedFields: never
        Insert: {
          created_by?: string | null
          empleado_id: string
          fecha_subida?: string
          fecha_vencimiento?: string | null
          id?: string
          notas?: string | null
          storage_path?: string | null
          tipo: Database["public"]["Enums"]["documento_empleado_tipo"]
        }
        Update: {
          created_by?: string | null
          empleado_id?: string
          fecha_subida?: string
          fecha_vencimiento?: string | null
          id?: string
          notas?: string | null
          storage_path?: string | null
          tipo?: Database["public"]["Enums"]["documento_empleado_tipo"]
        }
        Relationships: [
          {
            foreignKeyName: "empleado_documentos_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
        ]
      }
      empleado_prestamos: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          empleado_id: string
          estado: Database["public"]["Enums"]["prestamo_estado"]
          fecha_prestamo: string
          id: string
          moneda: string
          monto_pagado: number
          monto_prestado: number
          motivo: string | null
          notas: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          empleado_id: string
          estado?: Database["public"]["Enums"]["prestamo_estado"]
          fecha_prestamo?: string
          id?: string
          moneda?: string
          monto_pagado?: number
          monto_prestado?: number
          motivo?: string | null
          notas?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          empleado_id?: string
          estado?: Database["public"]["Enums"]["prestamo_estado"]
          fecha_prestamo?: string
          id?: string
          moneda?: string
          monto_pagado?: number
          monto_prestado?: number
          motivo?: string | null
          notas?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "empleado_prestamos_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
        ]
      }
      empleado_vacaciones: {
        Row: {
          created_at: string
          created_by: string | null
          dias_tomados: number
          empleado_id: string
          estado: string
          fecha_fin: string
          fecha_inicio: string
          id: string
          notas: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          dias_tomados: number
          empleado_id: string
          estado?: string
          fecha_fin: string
          fecha_inicio: string
          id?: string
          notas?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          dias_tomados?: number
          empleado_id?: string
          estado?: string
          fecha_fin?: string
          fecha_inicio?: string
          id?: string
          notas?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "empleado_vacaciones_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
        ]
      }
      empleados: {
        Row: {
          afp: string | null
          afp_monto_fijo: number | null
          ars: string | null
          ars_monto_fijo: number | null
          cargo: string | null
          cedula: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          departamento: string | null
          direccion: string | null
          email: string | null
          estado: Database["public"]["Enums"]["empleado_estado"]
          fecha_baja: string | null
          fecha_ingreso: string
          fecha_nacimiento: string | null
          id: string
          moneda: string
          motivo_baja: string | null
          nombre: string
          notas: string | null
          numero_tss: string | null
          salario_base: number | null
          telefono: string | null
          tipo_contrato: Database["public"]["Enums"]["tipo_contrato"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          afp?: string | null
          afp_monto_fijo?: number | null
          ars?: string | null
          ars_monto_fijo?: number | null
          cargo?: string | null
          cedula?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          departamento?: string | null
          direccion?: string | null
          email?: string | null
          estado?: Database["public"]["Enums"]["empleado_estado"]
          fecha_baja?: string | null
          fecha_ingreso: string
          fecha_nacimiento?: string | null
          id?: string
          moneda?: string
          motivo_baja?: string | null
          nombre: string
          notas?: string | null
          numero_tss?: string | null
          salario_base?: number | null
          telefono?: string | null
          tipo_contrato?: Database["public"]["Enums"]["tipo_contrato"]
          updated_at?: string
        }
        Update: {
          afp?: string | null
          afp_monto_fijo?: number | null
          ars?: string | null
          ars_monto_fijo?: number | null
          cargo?: string | null
          cedula?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          departamento?: string | null
          direccion?: string | null
          email?: string | null
          estado?: Database["public"]["Enums"]["empleado_estado"]
          fecha_baja?: string | null
          fecha_ingreso?: string
          fecha_nacimiento?: string | null
          id?: string
          moneda?: string
          motivo_baja?: string | null
          nombre?: string
          notas?: string | null
          numero_tss?: string | null
          salario_base?: number | null
          telefono?: string | null
          tipo_contrato?: Database["public"]["Enums"]["tipo_contrato"]
          updated_at?: string
        }
        Relationships: []
      }
      envios_dgii: {
        Row: {
          archivo_path: string | null
          cantidad_registros: number
          created_at: string
          fecha_enviado: string | null
          fecha_generado: string
          formato: string
          generado_por: string | null
          id: string
          monto_total: number
          numero_acuse: string | null
          periodo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archivo_path?: string | null
          cantidad_registros?: number
          created_at?: string
          fecha_enviado?: string | null
          fecha_generado?: string
          formato: string
          generado_por?: string | null
          id?: string
          monto_total?: number
          numero_acuse?: string | null
          periodo: string
          updated_at?: string
        }
        Update: {
          archivo_path?: string | null
          cantidad_registros?: number
          created_at?: string
          fecha_enviado?: string | null
          fecha_generado?: string
          formato?: string
          generado_por?: string | null
          id?: string
          monto_total?: number
          numero_acuse?: string | null
          periodo?: string
          updated_at?: string
        }
        Relationships: []
      }
      estudiante_usuarios: {
        Row: {
          activo: boolean
          created_at: string
          created_by: string | null
          debe_cambiar_password: boolean
          estudiante_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          created_by?: string | null
          debe_cambiar_password?: boolean
          estudiante_id: string
          user_id: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          created_by?: string | null
          debe_cambiar_password?: boolean
          estudiante_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "estudiante_usuarios_estudiante_id_fkey"
            columns: ["estudiante_id"]
            isOneToOne: false
            referencedRelation: "estudiantes"
            referencedColumns: ["id"]
          },
        ]
      }
      estudiantes: {
        Row: {
          cedula_pasaporte: string | null
          correo_generado: boolean
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          email: string | null
          empresa: string | null
          id: string
          nombre: string
          notas: string | null
          telefono: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cedula_pasaporte?: string | null
          correo_generado?: boolean
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          email?: string | null
          empresa?: string | null
          id?: string
          nombre: string
          notas?: string | null
          telefono?: string | null
          updated_at?: string
        }
        Update: {
          cedula_pasaporte?: string | null
          correo_generado?: boolean
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          email?: string | null
          empresa?: string | null
          id?: string
          nombre?: string
          notas?: string | null
          telefono?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      etapas: {
        Row: {
          comentario: string | null
          created_at: string
          estado: Database["public"]["Enums"]["etapa_estado"]
          evidencia_path: string | null
          expediente_id: string
          fecha_cierre: string | null
          fecha_inicio: string | null
          id: string
          nombre: string
          orden: number
          responsable_id: string | null
        }
        ComputedFields: never
        Insert: {
          comentario?: string | null
          created_at?: string
          estado?: Database["public"]["Enums"]["etapa_estado"]
          evidencia_path?: string | null
          expediente_id: string
          fecha_cierre?: string | null
          fecha_inicio?: string | null
          id?: string
          nombre: string
          orden: number
          responsable_id?: string | null
        }
        Update: {
          comentario?: string | null
          created_at?: string
          estado?: Database["public"]["Enums"]["etapa_estado"]
          evidencia_path?: string | null
          expediente_id?: string
          fecha_cierre?: string | null
          fecha_inicio?: string | null
          id?: string
          nombre?: string
          orden?: number
          responsable_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "etapas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "etapas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "etapas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "etapas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "etapas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "etapas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      expediente_cierre_lote_items: {
        Row: {
          created_at: string
          expediente_id: string
          hitos: NonNullable<Json>
          id: string
          lote_id: string
          revertido: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expediente_id: string
          hitos?: NonNullable<Json>
          id?: string
          lote_id: string
          revertido?: boolean
        }
        Update: {
          created_at?: string
          expediente_id?: string
          hitos?: NonNullable<Json>
          id?: string
          lote_id?: string
          revertido?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "expediente_cierre_lote_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_cierre_lote_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_cierre_lote_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_cierre_lote_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_cierre_lote_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_cierre_lote_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_cierre_lote_items_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "expediente_cierre_lotes"
            referencedColumns: ["id"]
          },
        ]
      }
      expediente_cierre_lotes: {
        Row: {
          cantidad: number
          creado_por: string | null
          created_at: string
          deshecho_en: string | null
          deshecho_por: string | null
          hitos_no_aplica: number
          id: string
        }
        ComputedFields: never
        Insert: {
          cantidad?: number
          creado_por?: string | null
          created_at?: string
          deshecho_en?: string | null
          deshecho_por?: string | null
          hitos_no_aplica?: number
          id?: string
        }
        Update: {
          cantidad?: number
          creado_por?: string | null
          created_at?: string
          deshecho_en?: string | null
          deshecho_por?: string | null
          hitos_no_aplica?: number
          id?: string
        }
        Relationships: []
      }
      expediente_contenedores: {
        Row: {
          created_at: string
          expediente_id: string
          id: string
          item_no: number | null
          numero_contenedor: string
          sello1: string | null
          sello2: string | null
          tipo_contenedor: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expediente_id: string
          id?: string
          item_no?: number | null
          numero_contenedor: string
          sello1?: string | null
          sello2?: string | null
          tipo_contenedor?: string | null
        }
        Update: {
          created_at?: string
          expediente_id?: string
          id?: string
          item_no?: number | null
          numero_contenedor?: string
          sello1?: string | null
          sello2?: string | null
          tipo_contenedor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expediente_contenedores_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_contenedores_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_contenedores_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_contenedores_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_contenedores_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_contenedores_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      expediente_endosos: {
        Row: {
          activo: boolean
          consignatario_endosado_id: string
          consignatario_original_id: string | null
          created_at: string
          created_by: string | null
          documento_id: string | null
          expediente_id: string
          fecha_endoso: string | null
          id: string
          observaciones: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          consignatario_endosado_id: string
          consignatario_original_id?: string | null
          created_at?: string
          created_by?: string | null
          documento_id?: string | null
          expediente_id: string
          fecha_endoso?: string | null
          id?: string
          observaciones?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          consignatario_endosado_id?: string
          consignatario_original_id?: string | null
          created_at?: string
          created_by?: string | null
          documento_id?: string | null
          expediente_id?: string
          fecha_endoso?: string | null
          id?: string
          observaciones?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expediente_endosos_consignatario_endosado_id_fkey"
            columns: ["consignatario_endosado_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_endosos_consignatario_original_id_fkey"
            columns: ["consignatario_original_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_endosos_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_endosos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_endosos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_endosos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_endosos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_endosos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_endosos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      expediente_envios_gestor: {
        Row: {
          created_at: string
          enviado_en: string
          enviado_por: string | null
          expediente_id: string
          gestor_id: string | null
          gestor_nombre: string
          id: string
          notas: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enviado_en?: string
          enviado_por?: string | null
          expediente_id: string
          gestor_id?: string | null
          gestor_nombre?: string
          id?: string
          notas?: string | null
        }
        Update: {
          created_at?: string
          enviado_en?: string
          enviado_por?: string | null
          expediente_id?: string
          gestor_id?: string | null
          gestor_nombre?: string
          id?: string
          notas?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expediente_envios_gestor_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_envios_gestor_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_envios_gestor_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_envios_gestor_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_envios_gestor_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_envios_gestor_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_envios_gestor_gestor_id_fkey"
            columns: ["gestor_id"]
            isOneToOne: false
            referencedRelation: "catalogo_gestores_honorarios"
            referencedColumns: ["id"]
          },
        ]
      }
      expediente_hitos: {
        Row: {
          auto_correo_id: string | null
          auto_detalle: Json | null
          auto_fecha: string | null
          auto_origen: string | null
          auto_ref_id: string | null
          auto_solicitud_id: string | null
          created_at: string
          estado: Database["public"]["Enums"]["hito_estado"]
          expediente_id: string
          fecha_cumplimiento: string | null
          fecha_programada: string | null
          hito_codigo: string
          id: string
          notas: string | null
          orden: number
          responsable_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_correo_id?: string | null
          auto_detalle?: Json | null
          auto_fecha?: string | null
          auto_origen?: string | null
          auto_ref_id?: string | null
          auto_solicitud_id?: string | null
          created_at?: string
          estado?: Database["public"]["Enums"]["hito_estado"]
          expediente_id: string
          fecha_cumplimiento?: string | null
          fecha_programada?: string | null
          hito_codigo: string
          id?: string
          notas?: string | null
          orden?: number
          responsable_id?: string | null
          updated_at?: string
        }
        Update: {
          auto_correo_id?: string | null
          auto_detalle?: Json | null
          auto_fecha?: string | null
          auto_origen?: string | null
          auto_ref_id?: string | null
          auto_solicitud_id?: string | null
          created_at?: string
          estado?: Database["public"]["Enums"]["hito_estado"]
          expediente_id?: string
          fecha_cumplimiento?: string | null
          fecha_programada?: string | null
          hito_codigo?: string
          id?: string
          notas?: string | null
          orden?: number
          responsable_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expediente_hitos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_hitos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_hitos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_hitos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_hitos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_hitos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_hitos_hito_codigo_fkey"
            columns: ["hito_codigo"]
            isOneToOne: false
            referencedRelation: "catalogo_hitos"
            referencedColumns: ["codigo"]
          },
        ]
      }
      expediente_servicio_aduanero: {
        Row: {
          cantidad: number
          created_at: string
          expediente_id: string
          id: string
          tipo_despacho: string
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          created_at?: string
          expediente_id: string
          id?: string
          tipo_despacho: string
        }
        Update: {
          cantidad?: number
          created_at?: string
          expediente_id?: string
          id?: string
          tipo_despacho?: string
        }
        Relationships: [
          {
            foreignKeyName: "expediente_servicio_aduanero_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_servicio_aduanero_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_servicio_aduanero_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_servicio_aduanero_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_servicio_aduanero_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_servicio_aduanero_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      expediente_siga_procesos: {
        Row: {
          created_at: string
          created_by: string | null
          doc_embarque: string | null
          documento_id: string | null
          estado: string | null
          etiqueta: string | null
          expediente_id: string
          fecha: string | null
          fecha_creacion: string | null
          fecha_creacion_texto: string | null
          fecha_texto: string | null
          id: string
          numero_solicitud: string | null
          origen: string | null
          proceso: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          doc_embarque?: string | null
          documento_id?: string | null
          estado?: string | null
          etiqueta?: string | null
          expediente_id: string
          fecha?: string | null
          fecha_creacion?: string | null
          fecha_creacion_texto?: string | null
          fecha_texto?: string | null
          id?: string
          numero_solicitud?: string | null
          origen?: string | null
          proceso: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          doc_embarque?: string | null
          documento_id?: string | null
          estado?: string | null
          etiqueta?: string | null
          expediente_id?: string
          fecha?: string | null
          fecha_creacion?: string | null
          fecha_creacion_texto?: string | null
          fecha_texto?: string | null
          id?: string
          numero_solicitud?: string | null
          origen?: string | null
          proceso?: string
        }
        Relationships: [
          {
            foreignKeyName: "expediente_siga_procesos_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_siga_procesos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_siga_procesos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_siga_procesos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_siga_procesos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_siga_procesos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "expediente_siga_procesos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      expedientes: {
        Row: {
          acuerdo_codigo: string | null
          acuerdo_comercial: string | null
          area_aduanera: string | null
          area_aduanera_codigo: string | null
          auto_documento: NonNullable<Json>
          bl_awb: string | null
          buyer_codigo: string | null
          buyer_nacionalidad: string | null
          buyer_nombre: string | null
          canal_riesgo: string | null
          cantidad_bultos: number | null
          cantidad_despacho: number | null
          certificado_emisor_codigo: string | null
          certificado_periodo_desde: string | null
          certificado_periodo_hasta: string | null
          certificado_productor_rnc: string | null
          certificado_remark: string | null
          certificado_transporte_desc: string | null
          certificado_tratamiento_codigo: string | null
          certificado_uso_codigo: string | null
          cierre_snapshot: Json | null
          cliente_id: string | null
          contacto_solicitud: string | null
          created_at: string
          created_by: string | null
          declarante_codigo: string | null
          declarante_nacionalidad: string | null
          declarante_nombre: string | null
          deposito_destino: string | null
          deposito_destino_codigo: string | null
          descripcion_mercancia: string | null
          dga_auto: NonNullable<Json>
          eliminado_en: string | null
          eliminado_por: string | null
          estado: Database["public"]["Enums"]["expediente_estado"]
          etapa_actual: number
          factura_comercial: string | null
          factura_ecf_id: string | null
          fecha_aprobacion_despacho: string | null
          fecha_cargado: string | null
          fecha_cierre: string | null
          fecha_compromiso: string | null
          fecha_despachado: string | null
          fecha_en_transito: string | null
          fecha_entregado: string | null
          fecha_facturado: string | null
          fecha_llegada_real: string | null
          fecha_presentacion_real: string | null
          fecha_presentado: string | null
          fecha_recibido: string | null
          fecha_tasa_manual: string | null
          fecha_verificado: string | null
          flete: number | null
          forzar_regreso_estado: boolean
          id: string
          impuestos_override_at: string | null
          impuestos_override_manual: boolean
          impuestos_override_por: string | null
          incoterm: string | null
          liq_dga_manifiesto: string | null
          liq_dga_resultado_inspeccion: string | null
          liq_oficial_total: number | null
          liq_recibo_banco: string | null
          liq_recibo_numero: string | null
          liq_recibo_transaccion: string | null
          liq_siga_estado: string | null
          liq_siga_fecha_pago: string | null
          liq_siga_fecha_registro: string | null
          liq_siga_numero: string | null
          liq_siga_pin_pago: string | null
          liq_siga_registro_at: string | null
          liq_siga_termino_at: string | null
          medio_transporte: string | null
          metodo_transporte_codigo: string | null
          motivo_regreso_estado: string | null
          naviera: string | null
          numero: string
          numero_certificado_origen: string | null
          numero_dua: string | null
          numero_igra: string | null
          numero_tramite_rectificacion: string | null
          numero_vuce: string | null
          numeros_contenedores: string | null
          observaciones: string | null
          observaciones_estructura: Json | null
          orden_id: string | null
          otros: number | null
          pais_origen: string | null
          pais_origen_codigo: string | null
          pais_procedencia: string | null
          pais_procedencia_codigo: string | null
          peso_bruto: number | null
          peso_neto: number | null
          pin_almacenaje: string | null
          pin_almacenaje_fecha_pago: string | null
          pin_almacenaje_fecha_registro: string | null
          pin_almacenaje_monto: number | null
          pin_contenedor: string | null
          pin_contenedor_fecha_pago: string | null
          pin_contenedor_fecha_registro: string | null
          pin_contenedor_monto: number | null
          plazo_presentar_override: number | null
          preferencia_comercial: string | null
          producto_correcto_rectificacion: string | null
          puerto_arribo: string | null
          puerto_arribo_codigo: string | null
          puerto_salida: string | null
          puerto_salida_codigo: string | null
          rectificacion_tecnica: boolean
          reembolso_estado: string
          reembolso_fecha_pago: string | null
          reembolso_generado_at: string | null
          regimen_aduanero: string | null
          regimen_codigo: string | null
          regimen_codigo_exportacion: string | null
          responsable_id: string | null
          seguro: number | null
          seguro_modo: string | null
          seguro_tasa: number | null
          siga_administracion: string | null
          siga_auto: NonNullable<Json>
          siga_bandera: string | null
          siga_bl_madre: string | null
          siga_buque: string | null
          siga_control_carga: string | null
          siga_empresa_transportista: string | null
          siga_fecha_llegada: string | null
          siga_terminal: string | null
          siga_viaje: string | null
          sin_codigo_dga: boolean
          sla_dias: number | null
          solicitud_id: string | null
          suplidor: string | null
          suplidor_rnc: string | null
          tasa_cambio_congelada: boolean
          tasa_cambio_usada: number | null
          tipo_carga: string | null
          tipo_despacho_aduanero: string | null
          tipo_despacho_codigo: string | null
          tipo_operacion: string | null
          total_cif: number | null
          total_fob: number | null
          updated_at: string
          updated_by: string | null
          valores_enviados: boolean
          valores_enviados_at: string | null
          zf_aplica: boolean | null
          zf_otros_valores: number | null
          zf_valor_cif: number | null
          zf_valor_materiales: number | null
          zf_valor_salario: number | null
          zf_valor_servicio: number | null
        }
        ComputedFields: never
        Insert: {
          acuerdo_codigo?: string | null
          acuerdo_comercial?: string | null
          area_aduanera?: string | null
          area_aduanera_codigo?: string | null
          auto_documento?: NonNullable<Json>
          bl_awb?: string | null
          buyer_codigo?: string | null
          buyer_nacionalidad?: string | null
          buyer_nombre?: string | null
          canal_riesgo?: string | null
          cantidad_bultos?: number | null
          cantidad_despacho?: number | null
          certificado_emisor_codigo?: string | null
          certificado_periodo_desde?: string | null
          certificado_periodo_hasta?: string | null
          certificado_productor_rnc?: string | null
          certificado_remark?: string | null
          certificado_transporte_desc?: string | null
          certificado_tratamiento_codigo?: string | null
          certificado_uso_codigo?: string | null
          cierre_snapshot?: Json | null
          cliente_id?: string | null
          contacto_solicitud?: string | null
          created_at?: string
          created_by?: string | null
          declarante_codigo?: string | null
          declarante_nacionalidad?: string | null
          declarante_nombre?: string | null
          deposito_destino?: string | null
          deposito_destino_codigo?: string | null
          descripcion_mercancia?: string | null
          dga_auto?: NonNullable<Json>
          eliminado_en?: string | null
          eliminado_por?: string | null
          estado?: Database["public"]["Enums"]["expediente_estado"]
          etapa_actual?: number
          factura_comercial?: string | null
          factura_ecf_id?: string | null
          fecha_aprobacion_despacho?: string | null
          fecha_cargado?: string | null
          fecha_cierre?: string | null
          fecha_compromiso?: string | null
          fecha_despachado?: string | null
          fecha_en_transito?: string | null
          fecha_entregado?: string | null
          fecha_facturado?: string | null
          fecha_llegada_real?: string | null
          fecha_presentacion_real?: string | null
          fecha_presentado?: string | null
          fecha_recibido?: string | null
          fecha_tasa_manual?: string | null
          fecha_verificado?: string | null
          flete?: number | null
          forzar_regreso_estado?: boolean
          id?: string
          impuestos_override_at?: string | null
          impuestos_override_manual?: boolean
          impuestos_override_por?: string | null
          incoterm?: string | null
          liq_dga_manifiesto?: string | null
          liq_dga_resultado_inspeccion?: string | null
          liq_oficial_total?: number | null
          liq_recibo_banco?: string | null
          liq_recibo_numero?: string | null
          liq_recibo_transaccion?: string | null
          liq_siga_estado?: string | null
          liq_siga_fecha_pago?: string | null
          liq_siga_fecha_registro?: string | null
          liq_siga_numero?: string | null
          liq_siga_pin_pago?: string | null
          liq_siga_registro_at?: string | null
          liq_siga_termino_at?: string | null
          medio_transporte?: string | null
          metodo_transporte_codigo?: string | null
          motivo_regreso_estado?: string | null
          naviera?: string | null
          numero?: string
          numero_certificado_origen?: string | null
          numero_dua?: string | null
          numero_igra?: string | null
          numero_tramite_rectificacion?: string | null
          numero_vuce?: string | null
          numeros_contenedores?: string | null
          observaciones?: string | null
          observaciones_estructura?: Json | null
          orden_id?: string | null
          otros?: number | null
          pais_origen?: string | null
          pais_origen_codigo?: string | null
          pais_procedencia?: string | null
          pais_procedencia_codigo?: string | null
          peso_bruto?: number | null
          peso_neto?: number | null
          pin_almacenaje?: string | null
          pin_almacenaje_fecha_pago?: string | null
          pin_almacenaje_fecha_registro?: string | null
          pin_almacenaje_monto?: number | null
          pin_contenedor?: string | null
          pin_contenedor_fecha_pago?: string | null
          pin_contenedor_fecha_registro?: string | null
          pin_contenedor_monto?: number | null
          plazo_presentar_override?: number | null
          preferencia_comercial?: string | null
          producto_correcto_rectificacion?: string | null
          puerto_arribo?: string | null
          puerto_arribo_codigo?: string | null
          puerto_salida?: string | null
          puerto_salida_codigo?: string | null
          rectificacion_tecnica?: boolean
          reembolso_estado?: string
          reembolso_fecha_pago?: string | null
          reembolso_generado_at?: string | null
          regimen_aduanero?: string | null
          regimen_codigo?: string | null
          regimen_codigo_exportacion?: string | null
          responsable_id?: string | null
          seguro?: number | null
          seguro_modo?: string | null
          seguro_tasa?: number | null
          siga_administracion?: string | null
          siga_auto?: NonNullable<Json>
          siga_bandera?: string | null
          siga_bl_madre?: string | null
          siga_buque?: string | null
          siga_control_carga?: string | null
          siga_empresa_transportista?: string | null
          siga_fecha_llegada?: string | null
          siga_terminal?: string | null
          siga_viaje?: string | null
          sin_codigo_dga?: boolean
          sla_dias?: number | null
          solicitud_id?: string | null
          suplidor?: string | null
          suplidor_rnc?: string | null
          tasa_cambio_congelada?: boolean
          tasa_cambio_usada?: number | null
          tipo_carga?: string | null
          tipo_despacho_aduanero?: string | null
          tipo_despacho_codigo?: string | null
          tipo_operacion?: string | null
          total_cif?: number | null
          total_fob?: number | null
          updated_at?: string
          updated_by?: string | null
          valores_enviados?: boolean
          valores_enviados_at?: string | null
          zf_aplica?: boolean | null
          zf_otros_valores?: number | null
          zf_valor_cif?: number | null
          zf_valor_materiales?: number | null
          zf_valor_salario?: number | null
          zf_valor_servicio?: number | null
        }
        Update: {
          acuerdo_codigo?: string | null
          acuerdo_comercial?: string | null
          area_aduanera?: string | null
          area_aduanera_codigo?: string | null
          auto_documento?: NonNullable<Json>
          bl_awb?: string | null
          buyer_codigo?: string | null
          buyer_nacionalidad?: string | null
          buyer_nombre?: string | null
          canal_riesgo?: string | null
          cantidad_bultos?: number | null
          cantidad_despacho?: number | null
          certificado_emisor_codigo?: string | null
          certificado_periodo_desde?: string | null
          certificado_periodo_hasta?: string | null
          certificado_productor_rnc?: string | null
          certificado_remark?: string | null
          certificado_transporte_desc?: string | null
          certificado_tratamiento_codigo?: string | null
          certificado_uso_codigo?: string | null
          cierre_snapshot?: Json | null
          cliente_id?: string | null
          contacto_solicitud?: string | null
          created_at?: string
          created_by?: string | null
          declarante_codigo?: string | null
          declarante_nacionalidad?: string | null
          declarante_nombre?: string | null
          deposito_destino?: string | null
          deposito_destino_codigo?: string | null
          descripcion_mercancia?: string | null
          dga_auto?: NonNullable<Json>
          eliminado_en?: string | null
          eliminado_por?: string | null
          estado?: Database["public"]["Enums"]["expediente_estado"]
          etapa_actual?: number
          factura_comercial?: string | null
          factura_ecf_id?: string | null
          fecha_aprobacion_despacho?: string | null
          fecha_cargado?: string | null
          fecha_cierre?: string | null
          fecha_compromiso?: string | null
          fecha_despachado?: string | null
          fecha_en_transito?: string | null
          fecha_entregado?: string | null
          fecha_facturado?: string | null
          fecha_llegada_real?: string | null
          fecha_presentacion_real?: string | null
          fecha_presentado?: string | null
          fecha_recibido?: string | null
          fecha_tasa_manual?: string | null
          fecha_verificado?: string | null
          flete?: number | null
          forzar_regreso_estado?: boolean
          id?: string
          impuestos_override_at?: string | null
          impuestos_override_manual?: boolean
          impuestos_override_por?: string | null
          incoterm?: string | null
          liq_dga_manifiesto?: string | null
          liq_dga_resultado_inspeccion?: string | null
          liq_oficial_total?: number | null
          liq_recibo_banco?: string | null
          liq_recibo_numero?: string | null
          liq_recibo_transaccion?: string | null
          liq_siga_estado?: string | null
          liq_siga_fecha_pago?: string | null
          liq_siga_fecha_registro?: string | null
          liq_siga_numero?: string | null
          liq_siga_pin_pago?: string | null
          liq_siga_registro_at?: string | null
          liq_siga_termino_at?: string | null
          medio_transporte?: string | null
          metodo_transporte_codigo?: string | null
          motivo_regreso_estado?: string | null
          naviera?: string | null
          numero?: string
          numero_certificado_origen?: string | null
          numero_dua?: string | null
          numero_igra?: string | null
          numero_tramite_rectificacion?: string | null
          numero_vuce?: string | null
          numeros_contenedores?: string | null
          observaciones?: string | null
          observaciones_estructura?: Json | null
          orden_id?: string | null
          otros?: number | null
          pais_origen?: string | null
          pais_origen_codigo?: string | null
          pais_procedencia?: string | null
          pais_procedencia_codigo?: string | null
          peso_bruto?: number | null
          peso_neto?: number | null
          pin_almacenaje?: string | null
          pin_almacenaje_fecha_pago?: string | null
          pin_almacenaje_fecha_registro?: string | null
          pin_almacenaje_monto?: number | null
          pin_contenedor?: string | null
          pin_contenedor_fecha_pago?: string | null
          pin_contenedor_fecha_registro?: string | null
          pin_contenedor_monto?: number | null
          plazo_presentar_override?: number | null
          preferencia_comercial?: string | null
          producto_correcto_rectificacion?: string | null
          puerto_arribo?: string | null
          puerto_arribo_codigo?: string | null
          puerto_salida?: string | null
          puerto_salida_codigo?: string | null
          rectificacion_tecnica?: boolean
          reembolso_estado?: string
          reembolso_fecha_pago?: string | null
          reembolso_generado_at?: string | null
          regimen_aduanero?: string | null
          regimen_codigo?: string | null
          regimen_codigo_exportacion?: string | null
          responsable_id?: string | null
          seguro?: number | null
          seguro_modo?: string | null
          seguro_tasa?: number | null
          siga_administracion?: string | null
          siga_auto?: NonNullable<Json>
          siga_bandera?: string | null
          siga_bl_madre?: string | null
          siga_buque?: string | null
          siga_control_carga?: string | null
          siga_empresa_transportista?: string | null
          siga_fecha_llegada?: string | null
          siga_terminal?: string | null
          siga_viaje?: string | null
          sin_codigo_dga?: boolean
          sla_dias?: number | null
          solicitud_id?: string | null
          suplidor?: string | null
          suplidor_rnc?: string | null
          tasa_cambio_congelada?: boolean
          tasa_cambio_usada?: number | null
          tipo_carga?: string | null
          tipo_despacho_aduanero?: string | null
          tipo_despacho_codigo?: string | null
          tipo_operacion?: string | null
          total_cif?: number | null
          total_fob?: number | null
          updated_at?: string
          updated_by?: string | null
          valores_enviados?: boolean
          valores_enviados_at?: string | null
          zf_aplica?: boolean | null
          zf_otros_valores?: number | null
          zf_valor_cif?: number | null
          zf_valor_materiales?: number | null
          zf_valor_salario?: number | null
          zf_valor_servicio?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "expedientes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expedientes_factura_ecf_id_fkey"
            columns: ["factura_ecf_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expedientes_factura_ecf_id_fkey"
            columns: ["factura_ecf_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expedientes_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "ordenes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expedientes_solicitud_id_fkey"
            columns: ["solicitud_id"]
            isOneToOne: false
            referencedRelation: "solicitudes"
            referencedColumns: ["id"]
          },
        ]
      }
      facturas: {
        Row: {
          concepto: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          ecf_linea_id: string | null
          editada_manual: boolean
          estado: string
          expediente_id: string
          factura_ecf_id: string | null
          fecha_emision: string | null
          fecha_pago: string | null
          gravado: boolean | null
          id: string
          itbis: number
          monto: number
          notas: string | null
          referencia: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          concepto: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          ecf_linea_id?: string | null
          editada_manual?: boolean
          estado?: string
          expediente_id: string
          factura_ecf_id?: string | null
          fecha_emision?: string | null
          fecha_pago?: string | null
          gravado?: boolean | null
          id?: string
          itbis?: number
          monto?: number
          notas?: string | null
          referencia?: string | null
          updated_at?: string
        }
        Update: {
          concepto?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          ecf_linea_id?: string | null
          editada_manual?: boolean
          estado?: string
          expediente_id?: string
          factura_ecf_id?: string | null
          fecha_emision?: string | null
          fecha_pago?: string | null
          gravado?: boolean | null
          id?: string
          itbis?: number
          monto?: number
          notas?: string | null
          referencia?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "facturas_ecf_linea_id_fkey"
            columns: ["ecf_linea_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf_lineas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "facturas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "facturas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "facturas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "facturas_factura_ecf_id_fkey"
            columns: ["factura_ecf_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_factura_ecf_id_fkey"
            columns: ["factura_ecf_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["id"]
          },
        ]
      }
      facturas_ecf: {
        Row: {
          cdt: number
          cliente_id: string | null
          cliente_razon_social: string | null
          cliente_rnc: string | null
          codigo_seguridad: string | null
          created_at: string
          created_by: string | null
          eliminado_en: string | null
          eliminado_por: string | null
          encf: string
          estado: string
          fecha_anulacion: string | null
          fecha_emision: string
          fecha_firma: string | null
          fecha_vencimiento_ncf: string | null
          fecha_vencimiento_pago: string | null
          forma_pago_venta: string | null
          id: string
          isr_percibido_venta: number
          itbis_percibido_venta: number
          itbis_retenido_terceros: number
          monto_total: number
          motivo_anulacion: string | null
          notas: string | null
          otros_impuestos: number
          pdf_url: string | null
          propina_legal: number
          retencion_renta_terceros: number
          subtotal_exento: number
          subtotal_gravado: number
          tasa_itbis: number
          tipo_comprobante: string
          tipo_ingreso: string
          total_isc_av: number
          total_isc_e: number
          total_itbis: number
          updated_at: string
          vinculo_por_linea: boolean
        }
        ComputedFields: never
        Insert: {
          cdt?: number
          cliente_id?: string | null
          cliente_razon_social?: string | null
          cliente_rnc?: string | null
          codigo_seguridad?: string | null
          created_at?: string
          created_by?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          encf: string
          estado?: string
          fecha_anulacion?: string | null
          fecha_emision: string
          fecha_firma?: string | null
          fecha_vencimiento_ncf?: string | null
          fecha_vencimiento_pago?: string | null
          forma_pago_venta?: string | null
          id?: string
          isr_percibido_venta?: number
          itbis_percibido_venta?: number
          itbis_retenido_terceros?: number
          monto_total?: number
          motivo_anulacion?: string | null
          notas?: string | null
          otros_impuestos?: number
          pdf_url?: string | null
          propina_legal?: number
          retencion_renta_terceros?: number
          subtotal_exento?: number
          subtotal_gravado?: number
          tasa_itbis?: number
          tipo_comprobante: string
          tipo_ingreso?: string
          total_isc_av?: number
          total_isc_e?: number
          total_itbis?: number
          updated_at?: string
          vinculo_por_linea?: boolean
        }
        Update: {
          cdt?: number
          cliente_id?: string | null
          cliente_razon_social?: string | null
          cliente_rnc?: string | null
          codigo_seguridad?: string | null
          created_at?: string
          created_by?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          encf?: string
          estado?: string
          fecha_anulacion?: string | null
          fecha_emision?: string
          fecha_firma?: string | null
          fecha_vencimiento_ncf?: string | null
          fecha_vencimiento_pago?: string | null
          forma_pago_venta?: string | null
          id?: string
          isr_percibido_venta?: number
          itbis_percibido_venta?: number
          itbis_retenido_terceros?: number
          monto_total?: number
          motivo_anulacion?: string | null
          notas?: string | null
          otros_impuestos?: number
          pdf_url?: string | null
          propina_legal?: number
          retencion_renta_terceros?: number
          subtotal_exento?: number
          subtotal_gravado?: number
          tasa_itbis?: number
          tipo_comprobante?: string
          tipo_ingreso?: string
          total_isc_av?: number
          total_isc_e?: number
          total_itbis?: number
          updated_at?: string
          vinculo_por_linea?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "facturas_ecf_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      facturas_ecf_asignaciones: {
        Row: {
          created_at: string
          created_by: string | null
          expediente_id: string | null
          factura_id: string
          id: string
          linea_id: string
          monto: number
          origen: string
          transporte_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expediente_id?: string | null
          factura_id: string
          id?: string
          linea_id: string
          monto: number
          origen?: string
          transporte_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expediente_id?: string | null
          factura_id?: string
          id?: string
          linea_id?: string
          monto?: number
          origen?: string
          transporte_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "facturas_ecf_asignaciones_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_ecf_asignaciones_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_ecf_asignaciones_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "facturas_ecf_asignaciones_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "facturas_ecf_asignaciones_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "facturas_ecf_asignaciones_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "facturas_ecf_asignaciones_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_ecf_asignaciones_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_ecf_asignaciones_linea_id_fkey"
            columns: ["linea_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf_lineas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_ecf_asignaciones_transporte_id_fkey"
            columns: ["transporte_id"]
            isOneToOne: false
            referencedRelation: "transportes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_ecf_asignaciones_transporte_id_fkey"
            columns: ["transporte_id"]
            isOneToOne: false
            referencedRelation: "v_transporte_viajes_facturados"
            referencedColumns: ["transporte_id"]
          },
        ]
      }
      facturas_ecf_lineas: {
        Row: {
          cantidad: number
          codigo: string | null
          created_at: string
          descripcion: string
          descuento: number
          expediente_id: string | null
          factura_id: string
          gravado: boolean
          id: string
          itbis: number
          orden: number
          precio: number
          recargo: number
          tipo_concepto: string | null
          transporte_id: string | null
          unidad: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          cantidad?: number
          codigo?: string | null
          created_at?: string
          descripcion?: string
          descuento?: number
          expediente_id?: string | null
          factura_id: string
          gravado?: boolean
          id?: string
          itbis?: number
          orden?: number
          precio?: number
          recargo?: number
          tipo_concepto?: string | null
          transporte_id?: string | null
          unidad?: string | null
          valor?: number
        }
        Update: {
          cantidad?: number
          codigo?: string | null
          created_at?: string
          descripcion?: string
          descuento?: number
          expediente_id?: string | null
          factura_id?: string
          gravado?: boolean
          id?: string
          itbis?: number
          orden?: number
          precio?: number
          recargo?: number
          tipo_concepto?: string | null
          transporte_id?: string | null
          unidad?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "facturas_ecf_lineas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_ecf_lineas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_ecf_lineas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "facturas_ecf_lineas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "facturas_ecf_lineas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "facturas_ecf_lineas_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "facturas_ecf_lineas_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_ecf_lineas_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_ecf_lineas_transporte_id_fkey"
            columns: ["transporte_id"]
            isOneToOne: false
            referencedRelation: "transportes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturas_ecf_lineas_transporte_id_fkey"
            columns: ["transporte_id"]
            isOneToOne: false
            referencedRelation: "v_transporte_viajes_facturados"
            referencedColumns: ["transporte_id"]
          },
        ]
      }
      fuentes_novedades: {
        Row: {
          activa: boolean
          created_at: string
          id: string
          nombre: string
          notas: string | null
          tipo: string
          ultima_revision: string | null
          ultimo_estado: string
          ultimo_mensaje: string | null
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          created_at?: string
          id?: string
          nombre: string
          notas?: string | null
          tipo?: string
          ultima_revision?: string | null
          ultimo_estado?: string
          ultimo_mensaje?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          activa?: boolean
          created_at?: string
          id?: string
          nombre?: string
          notas?: string | null
          tipo?: string
          ultima_revision?: string | null
          ultimo_estado?: string
          ultimo_mensaje?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      fuentes_novedades_intentos: {
        Row: {
          codigo_http: number | null
          created_at: string
          estado: string
          exito: boolean
          fuente_id: string
          id: string
          mensaje: string | null
          modo: string | null
          nuevas: number
        }
        ComputedFields: never
        Insert: {
          codigo_http?: number | null
          created_at?: string
          estado: string
          exito: boolean
          fuente_id: string
          id?: string
          mensaje?: string | null
          modo?: string | null
          nuevas?: number
        }
        Update: {
          codigo_http?: number | null
          created_at?: string
          estado?: string
          exito?: boolean
          fuente_id?: string
          id?: string
          mensaje?: string | null
          modo?: string | null
          nuevas?: number
        }
        Relationships: [
          {
            foreignKeyName: "fuentes_novedades_intentos_fuente_id_fkey"
            columns: ["fuente_id"]
            isOneToOne: false
            referencedRelation: "fuentes_novedades"
            referencedColumns: ["id"]
          },
        ]
      }
      gastos: {
        Row: {
          adjunto_path: string | null
          concepto: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          es_reembolso: boolean
          expediente_id: string
          fecha: string | null
          fecha_pago: string | null
          forma_pago: string | null
          id: string
          impuesto_selectivo_consumo: number
          isr_percibido_compras: number
          isr_retenido: number
          itbis_facturado: number
          itbis_llevado_costo: number
          itbis_percibido_compras: number
          itbis_proporcionalidad_349: number
          itbis_retenido: number
          monto: number
          monto_facturado: number
          monto_facturado_bienes: number
          monto_facturado_servicios: number
          monto_propina_legal: number
          ncf_modificado: string | null
          ncf_proveedor: string | null
          notas: string | null
          otros_impuestos_tasas: number
          pago_estado: string
          proveedor: string | null
          rnc_cedula_proveedor: string | null
          tipo_bienes_servicios: number | null
          tipo_id_proveedor: string | null
          tipo_ncf_proveedor: string | null
          tipo_retencion_isr: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adjunto_path?: string | null
          concepto: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          es_reembolso?: boolean
          expediente_id: string
          fecha?: string | null
          fecha_pago?: string | null
          forma_pago?: string | null
          id?: string
          impuesto_selectivo_consumo?: number
          isr_percibido_compras?: number
          isr_retenido?: number
          itbis_facturado?: number
          itbis_llevado_costo?: number
          itbis_percibido_compras?: number
          itbis_proporcionalidad_349?: number
          itbis_retenido?: number
          monto?: number
          monto_facturado?: number
          monto_facturado_bienes?: number
          monto_facturado_servicios?: number
          monto_propina_legal?: number
          ncf_modificado?: string | null
          ncf_proveedor?: string | null
          notas?: string | null
          otros_impuestos_tasas?: number
          pago_estado?: string
          proveedor?: string | null
          rnc_cedula_proveedor?: string | null
          tipo_bienes_servicios?: number | null
          tipo_id_proveedor?: string | null
          tipo_ncf_proveedor?: string | null
          tipo_retencion_isr?: number | null
          updated_at?: string
        }
        Update: {
          adjunto_path?: string | null
          concepto?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          es_reembolso?: boolean
          expediente_id?: string
          fecha?: string | null
          fecha_pago?: string | null
          forma_pago?: string | null
          id?: string
          impuesto_selectivo_consumo?: number
          isr_percibido_compras?: number
          isr_retenido?: number
          itbis_facturado?: number
          itbis_llevado_costo?: number
          itbis_percibido_compras?: number
          itbis_proporcionalidad_349?: number
          itbis_retenido?: number
          monto?: number
          monto_facturado?: number
          monto_facturado_bienes?: number
          monto_facturado_servicios?: number
          monto_propina_legal?: number
          ncf_modificado?: string | null
          ncf_proveedor?: string | null
          notas?: string | null
          otros_impuestos_tasas?: number
          pago_estado?: string
          proveedor?: string | null
          rnc_cedula_proveedor?: string | null
          tipo_bienes_servicios?: number | null
          tipo_id_proveedor?: string | null
          tipo_ncf_proveedor?: string | null
          tipo_retencion_isr?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gastos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "gastos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "gastos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "gastos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      gastos_operativos: {
        Row: {
          categoria: Database["public"]["Enums"]["gasto_categoria"]
          comprobante_url: string | null
          concepto: string
          created_at: string
          created_by: string | null
          eliminado_en: string | null
          eliminado_por: string | null
          es_recurrente: boolean
          fecha: string
          forma_pago: string | null
          id: string
          impuesto_selectivo_consumo: number
          isr_percibido_compras: number
          isr_retenido: number
          itbis_facturado: number
          itbis_llevado_costo: number
          itbis_percibido_compras: number
          itbis_proporcionalidad_349: number
          itbis_retenido: number
          moneda: Database["public"]["Enums"]["moneda"]
          monto: number
          monto_facturado: number
          monto_facturado_bienes: number
          monto_facturado_servicios: number
          monto_propina_legal: number
          ncf_modificado: string | null
          ncf_proveedor: string | null
          notas: string | null
          otros_impuestos_tasas: number
          rnc_cedula_proveedor: string | null
          tipo_bienes_servicios: number | null
          tipo_id_proveedor: string | null
          tipo_ncf_proveedor: string | null
          tipo_retencion_isr: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          categoria?: Database["public"]["Enums"]["gasto_categoria"]
          comprobante_url?: string | null
          concepto: string
          created_at?: string
          created_by?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          es_recurrente?: boolean
          fecha: string
          forma_pago?: string | null
          id?: string
          impuesto_selectivo_consumo?: number
          isr_percibido_compras?: number
          isr_retenido?: number
          itbis_facturado?: number
          itbis_llevado_costo?: number
          itbis_percibido_compras?: number
          itbis_proporcionalidad_349?: number
          itbis_retenido?: number
          moneda?: Database["public"]["Enums"]["moneda"]
          monto: number
          monto_facturado?: number
          monto_facturado_bienes?: number
          monto_facturado_servicios?: number
          monto_propina_legal?: number
          ncf_modificado?: string | null
          ncf_proveedor?: string | null
          notas?: string | null
          otros_impuestos_tasas?: number
          rnc_cedula_proveedor?: string | null
          tipo_bienes_servicios?: number | null
          tipo_id_proveedor?: string | null
          tipo_ncf_proveedor?: string | null
          tipo_retencion_isr?: number | null
          updated_at?: string
        }
        Update: {
          categoria?: Database["public"]["Enums"]["gasto_categoria"]
          comprobante_url?: string | null
          concepto?: string
          created_at?: string
          created_by?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          es_recurrente?: boolean
          fecha?: string
          forma_pago?: string | null
          id?: string
          impuesto_selectivo_consumo?: number
          isr_percibido_compras?: number
          isr_retenido?: number
          itbis_facturado?: number
          itbis_llevado_costo?: number
          itbis_percibido_compras?: number
          itbis_proporcionalidad_349?: number
          itbis_retenido?: number
          moneda?: Database["public"]["Enums"]["moneda"]
          monto?: number
          monto_facturado?: number
          monto_facturado_bienes?: number
          monto_facturado_servicios?: number
          monto_propina_legal?: number
          ncf_modificado?: string | null
          ncf_proveedor?: string | null
          notas?: string | null
          otros_impuestos_tasas?: number
          rnc_cedula_proveedor?: string | null
          tipo_bienes_servicios?: number | null
          tipo_id_proveedor?: string | null
          tipo_ncf_proveedor?: string | null
          tipo_retencion_isr?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      hitos_lote_items: {
        Row: {
          evento_fecha: string
          expediente_id: string
          fecha: string
          hito_codigo: string
          hito_id: string
          id: string
          lote_id: string
          origen: string
          prev_estado: Database["public"]["Enums"]["hito_estado"]
          revertido: boolean
        }
        ComputedFields: never
        Insert: {
          evento_fecha: string
          expediente_id: string
          fecha: string
          hito_codigo: string
          hito_id: string
          id?: string
          lote_id: string
          origen: string
          prev_estado?: Database["public"]["Enums"]["hito_estado"]
          revertido?: boolean
        }
        Update: {
          evento_fecha?: string
          expediente_id?: string
          fecha?: string
          hito_codigo?: string
          hito_id?: string
          id?: string
          lote_id?: string
          origen?: string
          prev_estado?: Database["public"]["Enums"]["hito_estado"]
          revertido?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "hitos_lote_items_hito_id_fkey"
            columns: ["hito_id"]
            isOneToOne: false
            referencedRelation: "expediente_hitos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hitos_lote_items_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "hitos_lotes"
            referencedColumns: ["id"]
          },
        ]
      }
      hitos_lotes: {
        Row: {
          conservados: number | null
          creado_en: string
          creado_por: string | null
          descripcion: string
          deshecho_en: string | null
          deshecho_por: string | null
          id: string
          revertidos: number | null
          total: number
        }
        ComputedFields: never
        Insert: {
          conservados?: number | null
          creado_en?: string
          creado_por?: string | null
          descripcion?: string
          deshecho_en?: string | null
          deshecho_por?: string | null
          id?: string
          revertidos?: number | null
          total?: number
        }
        Update: {
          conservados?: number | null
          creado_en?: string
          creado_por?: string | null
          descripcion?: string
          deshecho_en?: string | null
          deshecho_por?: string | null
          id?: string
          revertidos?: number | null
          total?: number
        }
        Relationships: []
      }
      ia_cache: {
        Row: {
          clave: string
          created_at: string
          funcion: string
          modelo: string
          resultado: string
          usado_at: string
          usos: number
        }
        ComputedFields: never
        Insert: {
          clave: string
          created_at?: string
          funcion: string
          modelo: string
          resultado: string
          usado_at?: string
          usos?: number
        }
        Update: {
          clave?: string
          created_at?: string
          funcion?: string
          modelo?: string
          resultado?: string
          usado_at?: string
          usos?: number
        }
        Relationships: []
      }
      ia_configuracion: {
        Row: {
          creditos_agotados_at: string | null
          creditos_agotados_mensaje: string | null
          presupuesto_mensual: number | null
          singleton: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          creditos_agotados_at?: string | null
          creditos_agotados_mensaje?: string | null
          presupuesto_mensual?: number | null
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          creditos_agotados_at?: string | null
          creditos_agotados_mensaje?: string | null
          presupuesto_mensual?: number | null
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ia_consumo: {
        Row: {
          costo_estimado: number
          created_at: string
          funcion: string
          id: string
          modelo: string
          reutilizado: boolean
          tokens_entrada: number
          tokens_salida: number
          usuario_id: string | null
          via_texto: boolean
        }
        ComputedFields: never
        Insert: {
          costo_estimado?: number
          created_at?: string
          funcion: string
          id?: string
          modelo: string
          reutilizado?: boolean
          tokens_entrada?: number
          tokens_salida?: number
          usuario_id?: string | null
          via_texto?: boolean
        }
        Update: {
          costo_estimado?: number
          created_at?: string
          funcion?: string
          id?: string
          modelo?: string
          reutilizado?: boolean
          tokens_entrada?: number
          tokens_salida?: number
          usuario_id?: string | null
          via_texto?: boolean
        }
        Relationships: []
      }
      ia_limites: {
        Row: {
          accion: string | null
          funcion: string
          limite_diario: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          accion?: string | null
          funcion: string
          limite_diario?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          accion?: string | null
          funcion?: string
          limite_diario?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      incidencias: {
        Row: {
          accion_correctiva: string | null
          created_by: string | null
          descripcion: string | null
          estado: Database["public"]["Enums"]["incidencia_estado"]
          expediente_id: string | null
          fecha_apertura: string
          fecha_resolucion: string | null
          id: string
          logistica_id: string | null
          responsable_id: string | null
          severidad: Database["public"]["Enums"]["incidencia_severidad"]
          tipo: string
        }
        ComputedFields: never
        Insert: {
          accion_correctiva?: string | null
          created_by?: string | null
          descripcion?: string | null
          estado?: Database["public"]["Enums"]["incidencia_estado"]
          expediente_id?: string | null
          fecha_apertura?: string
          fecha_resolucion?: string | null
          id?: string
          logistica_id?: string | null
          responsable_id?: string | null
          severidad?: Database["public"]["Enums"]["incidencia_severidad"]
          tipo: string
        }
        Update: {
          accion_correctiva?: string | null
          created_by?: string | null
          descripcion?: string | null
          estado?: Database["public"]["Enums"]["incidencia_estado"]
          expediente_id?: string | null
          fecha_apertura?: string
          fecha_resolucion?: string | null
          id?: string
          logistica_id?: string | null
          responsable_id?: string | null
          severidad?: Database["public"]["Enums"]["incidencia_severidad"]
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "incidencias_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidencias_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidencias_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "incidencias_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "incidencias_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "incidencias_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "incidencias_logistica_id_fkey"
            columns: ["logistica_id"]
            isOneToOne: false
            referencedRelation: "operaciones_logistica"
            referencedColumns: ["id"]
          },
        ]
      }
      inscripcion_cuotas: {
        Row: {
          created_at: string
          descripcion: string | null
          estado: Database["public"]["Enums"]["cuota_estado"]
          fecha_pagada: string | null
          fecha_vencimiento: string | null
          id: string
          inscripcion_id: string
          monto: number
          monto_pagado: number
          numero_cuota: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descripcion?: string | null
          estado?: Database["public"]["Enums"]["cuota_estado"]
          fecha_pagada?: string | null
          fecha_vencimiento?: string | null
          id?: string
          inscripcion_id: string
          monto?: number
          monto_pagado?: number
          numero_cuota: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          descripcion?: string | null
          estado?: Database["public"]["Enums"]["cuota_estado"]
          fecha_pagada?: string | null
          fecha_vencimiento?: string | null
          id?: string
          inscripcion_id?: string
          monto?: number
          monto_pagado?: number
          numero_cuota?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inscripcion_cuotas_inscripcion_id_fkey"
            columns: ["inscripcion_id"]
            isOneToOne: false
            referencedRelation: "inscripciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripcion_cuotas_inscripcion_id_fkey"
            columns: ["inscripcion_id"]
            isOneToOne: false
            referencedRelation: "v_inscripciones_estudiante"
            referencedColumns: ["id"]
          },
        ]
      }
      inscripciones: {
        Row: {
          created_at: string
          created_by: string | null
          descuento_aplicado: number
          estado: Database["public"]["Enums"]["inscripcion_estado"]
          estudiante_id: string
          factura_ecf_id: string | null
          fecha_inscripcion: string
          id: string
          monto_pagado: number
          monto_total: number
          notas: string | null
          programa_id: string
          referido_por_estudiante_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          descuento_aplicado?: number
          estado?: Database["public"]["Enums"]["inscripcion_estado"]
          estudiante_id: string
          factura_ecf_id?: string | null
          fecha_inscripcion?: string
          id?: string
          monto_pagado?: number
          monto_total?: number
          notas?: string | null
          programa_id: string
          referido_por_estudiante_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          descuento_aplicado?: number
          estado?: Database["public"]["Enums"]["inscripcion_estado"]
          estudiante_id?: string
          factura_ecf_id?: string | null
          fecha_inscripcion?: string
          id?: string
          monto_pagado?: number
          monto_total?: number
          notas?: string | null
          programa_id?: string
          referido_por_estudiante_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inscripciones_estudiante_id_fkey"
            columns: ["estudiante_id"]
            isOneToOne: false
            referencedRelation: "estudiantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripciones_factura_ecf_id_fkey"
            columns: ["factura_ecf_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripciones_factura_ecf_id_fkey"
            columns: ["factura_ecf_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripciones_programa_id_fkey"
            columns: ["programa_id"]
            isOneToOne: false
            referencedRelation: "programas_academia"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripciones_programa_id_fkey"
            columns: ["programa_id"]
            isOneToOne: false
            referencedRelation: "v_programas_estudiante"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripciones_referido_por_estudiante_id_fkey"
            columns: ["referido_por_estudiante_id"]
            isOneToOne: false
            referencedRelation: "estudiantes"
            referencedColumns: ["id"]
          },
        ]
      }
      itbis_declaraciones: {
        Row: {
          created_at: string
          estado: string
          fecha_presentada: string | null
          interes_indemnizatorio: number
          periodo: string
          recargos: number
          saldo_favor_anterior: number
          sanciones: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado?: string
          fecha_presentada?: string | null
          interes_indemnizatorio?: number
          periodo: string
          recargos?: number
          saldo_favor_anterior?: number
          sanciones?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          estado?: string
          fecha_presentada?: string | null
          interes_indemnizatorio?: number
          periodo?: string
          recargos?: number
          saldo_favor_anterior?: number
          sanciones?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      itbis_retenciones_recibidas: {
        Row: {
          cliente_o_agente: string | null
          created_at: string
          created_by: string | null
          id: string
          monto: number
          notas: string | null
          periodo: string
          referencia: string | null
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cliente_o_agente?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          monto?: number
          notas?: string | null
          periodo: string
          referencia?: string | null
          tipo: string
          updated_at?: string
        }
        Update: {
          cliente_o_agente?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          monto?: number
          notas?: string | null
          periodo?: string
          referencia?: string | null
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      logistica_contenedores: {
        Row: {
          created_at: string
          id: string
          item_no: number | null
          numero_contenedor: string
          operacion_logistica_id: string
          placa: string | null
          sello1: string | null
          sello2: string | null
          tipo_contenedor: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_no?: number | null
          numero_contenedor: string
          operacion_logistica_id: string
          placa?: string | null
          sello1?: string | null
          sello2?: string | null
          tipo_contenedor?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          item_no?: number | null
          numero_contenedor?: string
          operacion_logistica_id?: string
          placa?: string | null
          sello1?: string | null
          sello2?: string | null
          tipo_contenedor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "logistica_contenedores_operacion_logistica_id_fkey"
            columns: ["operacion_logistica_id"]
            isOneToOne: false
            referencedRelation: "operaciones_logistica"
            referencedColumns: ["id"]
          },
        ]
      }
      logistica_documentos: {
        Row: {
          created_at: string
          documento_url: string | null
          id: string
          nombre_archivo: string | null
          operacion_logistica_id: string
          subido_por: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          documento_url?: string | null
          id?: string
          nombre_archivo?: string | null
          operacion_logistica_id: string
          subido_por?: string | null
          tipo: string
        }
        Update: {
          created_at?: string
          documento_url?: string | null
          id?: string
          nombre_archivo?: string | null
          operacion_logistica_id?: string
          subido_por?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "logistica_documentos_operacion_logistica_id_fkey"
            columns: ["operacion_logistica_id"]
            isOneToOne: false
            referencedRelation: "operaciones_logistica"
            referencedColumns: ["id"]
          },
        ]
      }
      mercancia_items: {
        Row: {
          aplica_isc: boolean | null
          cantidad: number | null
          certificado_origen_numero: string | null
          cod_marca: string | null
          cod_modelo: string | null
          codigo_arancelario: string | null
          costo_venta_unitario: number | null
          created_at: string
          criterio_origen_codigo: string | null
          deleted_at: string | null
          deleted_by: string | null
          detalle_producto: string | null
          es_organico: boolean | null
          especificaciones: string | null
          estado_producto_codigo: string | null
          expediente_id: string
          grado_alcohol: number | null
          gravamen_real: number | null
          id: string
          isc_real: number | null
          itbis_proindustria: boolean
          itbis_real: number | null
          item_no: number
          liquidacion_final_en: string | null
          liquidacion_final_por: string | null
          marca: string | null
          metodo_calificacion_codigo: string | null
          modelo: string | null
          pais_origen: string | null
          pais_origen_codigo: string | null
          pct_ganancia_venta: number | null
          pct_gravamen: number | null
          pct_isc: number | null
          pct_itbis: number | null
          peso: number | null
          product_code: string | null
          product_year: number | null
          tiene_certificado_origen: boolean | null
          unidad_codigo: string | null
          unidad_medida: string | null
          updated_at: string
          valor_fob: number | null
          valor_fob_4d: number | null
        }
        ComputedFields: never
        Insert: {
          aplica_isc?: boolean | null
          cantidad?: number | null
          certificado_origen_numero?: string | null
          cod_marca?: string | null
          cod_modelo?: string | null
          codigo_arancelario?: string | null
          costo_venta_unitario?: number | null
          created_at?: string
          criterio_origen_codigo?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          detalle_producto?: string | null
          es_organico?: boolean | null
          especificaciones?: string | null
          estado_producto_codigo?: string | null
          expediente_id: string
          grado_alcohol?: number | null
          gravamen_real?: number | null
          id?: string
          isc_real?: number | null
          itbis_proindustria?: boolean
          itbis_real?: number | null
          item_no: number
          liquidacion_final_en?: string | null
          liquidacion_final_por?: string | null
          marca?: string | null
          metodo_calificacion_codigo?: string | null
          modelo?: string | null
          pais_origen?: string | null
          pais_origen_codigo?: string | null
          pct_ganancia_venta?: number | null
          pct_gravamen?: number | null
          pct_isc?: number | null
          pct_itbis?: number | null
          peso?: number | null
          product_code?: string | null
          product_year?: number | null
          tiene_certificado_origen?: boolean | null
          unidad_codigo?: string | null
          unidad_medida?: string | null
          updated_at?: string
          valor_fob?: number | null
          valor_fob_4d?: number | null
        }
        Update: {
          aplica_isc?: boolean | null
          cantidad?: number | null
          certificado_origen_numero?: string | null
          cod_marca?: string | null
          cod_modelo?: string | null
          codigo_arancelario?: string | null
          costo_venta_unitario?: number | null
          created_at?: string
          criterio_origen_codigo?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          detalle_producto?: string | null
          es_organico?: boolean | null
          especificaciones?: string | null
          estado_producto_codigo?: string | null
          expediente_id?: string
          grado_alcohol?: number | null
          gravamen_real?: number | null
          id?: string
          isc_real?: number | null
          itbis_proindustria?: boolean
          itbis_real?: number | null
          item_no?: number
          liquidacion_final_en?: string | null
          liquidacion_final_por?: string | null
          marca?: string | null
          metodo_calificacion_codigo?: string | null
          modelo?: string | null
          pais_origen?: string | null
          pais_origen_codigo?: string | null
          pct_ganancia_venta?: number | null
          pct_gravamen?: number | null
          pct_isc?: number | null
          pct_itbis?: number | null
          peso?: number | null
          product_code?: string | null
          product_year?: number | null
          tiene_certificado_origen?: boolean | null
          unidad_codigo?: string | null
          unidad_medida?: string | null
          updated_at?: string
          valor_fob?: number | null
          valor_fob_4d?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "mercancia_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mercancia_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mercancia_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "mercancia_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "mercancia_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "mercancia_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      normativa_documentos: {
        Row: {
          archivo_bytes: number | null
          archivo_nombre: string | null
          archivo_path: string | null
          created_at: string
          created_by: string | null
          estado_vigencia: string
          fecha_emision: string | null
          fecha_emision_detectada: boolean
          fragmentos_listos: number
          fragmentos_total: number
          fuente_url: string | null
          id: string
          notas: string | null
          numero: string | null
          numero_detectado: boolean
          paginas: number | null
          paginas_sin_texto: number | null
          procesado_at: string | null
          procesamiento_estado: string
          procesamiento_mensaje: string | null
          tipo: string
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archivo_bytes?: number | null
          archivo_nombre?: string | null
          archivo_path?: string | null
          created_at?: string
          created_by?: string | null
          estado_vigencia?: string
          fecha_emision?: string | null
          fecha_emision_detectada?: boolean
          fragmentos_listos?: number
          fragmentos_total?: number
          fuente_url?: string | null
          id?: string
          notas?: string | null
          numero?: string | null
          numero_detectado?: boolean
          paginas?: number | null
          paginas_sin_texto?: number | null
          procesado_at?: string | null
          procesamiento_estado?: string
          procesamiento_mensaje?: string | null
          tipo?: string
          titulo: string
          updated_at?: string
        }
        Update: {
          archivo_bytes?: number | null
          archivo_nombre?: string | null
          archivo_path?: string | null
          created_at?: string
          created_by?: string | null
          estado_vigencia?: string
          fecha_emision?: string | null
          fecha_emision_detectada?: boolean
          fragmentos_listos?: number
          fragmentos_total?: number
          fuente_url?: string | null
          id?: string
          notas?: string | null
          numero?: string | null
          numero_detectado?: boolean
          paginas?: number | null
          paginas_sin_texto?: number | null
          procesado_at?: string | null
          procesamiento_estado?: string
          procesamiento_mensaje?: string | null
          tipo?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: []
      }
      normativa_fragmentos: {
        Row: {
          articulo: string | null
          contenido: string
          created_at: string
          documento_id: string
          embedding: string | null
          id: string
          orden: number
          pagina_fin: number
          pagina_inicio: number
        }
        ComputedFields: never
        Insert: {
          articulo?: string | null
          contenido: string
          created_at?: string
          documento_id: string
          embedding?: string | null
          id?: string
          orden: number
          pagina_fin: number
          pagina_inicio: number
        }
        Update: {
          articulo?: string | null
          contenido?: string
          created_at?: string
          documento_id?: string
          embedding?: string | null
          id?: string
          orden?: number
          pagina_fin?: number
          pagina_inicio?: number
        }
        Relationships: [
          {
            foreignKeyName: "normativa_fragmentos_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "normativa_documentos"
            referencedColumns: ["id"]
          },
        ]
      }
      novedades_comercio_exterior: {
        Row: {
          categoria: string
          clasificacion_criterio: number | null
          clasificacion_manual: boolean
          created_at: string
          created_by: string | null
          documento_bytes: number | null
          documento_clave: string | null
          documento_sha256: string | null
          embedding: string | null
          enlace_codigo_http: number | null
          enlace_es_pdf: boolean | null
          enlace_estado: string | null
          enlace_mensaje: string | null
          enlace_verificado_at: string | null
          fecha_captura: string
          fecha_publicacion: string | null
          fuente_id: string | null
          fuente_nombre: string
          id: string
          impacto: string | null
          origen: string
          relevancia: string | null
          resumen: string
          sectores: string[]
          titulo: string
          updated_at: string
          url: string
          url_clave: string | null
        }
        ComputedFields: never
        Insert: {
          categoria: string
          clasificacion_criterio?: number | null
          clasificacion_manual?: boolean
          created_at?: string
          created_by?: string | null
          documento_bytes?: number | null
          documento_clave?: never
          documento_sha256?: string | null
          embedding?: string | null
          enlace_codigo_http?: number | null
          enlace_es_pdf?: boolean | null
          enlace_estado?: string | null
          enlace_mensaje?: string | null
          enlace_verificado_at?: string | null
          fecha_captura?: string
          fecha_publicacion?: string | null
          fuente_id?: string | null
          fuente_nombre: string
          id?: string
          impacto?: string | null
          origen?: string
          relevancia?: string | null
          resumen: string
          sectores?: string[]
          titulo: string
          updated_at?: string
          url: string
          url_clave?: never
        }
        Update: {
          categoria?: string
          clasificacion_criterio?: number | null
          clasificacion_manual?: boolean
          created_at?: string
          created_by?: string | null
          documento_bytes?: number | null
          documento_clave?: never
          documento_sha256?: string | null
          embedding?: string | null
          enlace_codigo_http?: number | null
          enlace_es_pdf?: boolean | null
          enlace_estado?: string | null
          enlace_mensaje?: string | null
          enlace_verificado_at?: string | null
          fecha_captura?: string
          fecha_publicacion?: string | null
          fuente_id?: string | null
          fuente_nombre?: string
          id?: string
          impacto?: string | null
          origen?: string
          relevancia?: string | null
          resumen?: string
          sectores?: string[]
          titulo?: string
          updated_at?: string
          url?: string
          url_clave?: never
        }
        Relationships: [
          {
            foreignKeyName: "novedades_comercio_exterior_fuente_id_fkey"
            columns: ["fuente_id"]
            isOneToOne: false
            referencedRelation: "fuentes_novedades"
            referencedColumns: ["id"]
          },
        ]
      }
      novedades_descartadas: {
        Row: {
          created_at: string
          documento_bytes: number | null
          documento_clave: string | null
          documento_sha256: string | null
          fuente_id: string | null
          id: string
          titulo: string | null
          url: string
          url_clave: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          documento_bytes?: number | null
          documento_clave?: never
          documento_sha256?: string | null
          fuente_id?: string | null
          id?: string
          titulo?: string | null
          url: string
          url_clave?: never
        }
        Update: {
          created_at?: string
          documento_bytes?: number | null
          documento_clave?: never
          documento_sha256?: string | null
          fuente_id?: string | null
          id?: string
          titulo?: string | null
          url?: string
          url_clave?: never
        }
        Relationships: [
          {
            foreignKeyName: "novedades_descartadas_fuente_id_fkey"
            columns: ["fuente_id"]
            isOneToOne: false
            referencedRelation: "fuentes_novedades"
            referencedColumns: ["id"]
          },
        ]
      }
      novedades_revision_estado: {
        Row: {
          estado: string
          id: number
          lock_hasta: string | null
          motivo_pausa: string | null
          pausa_tipo: string | null
          ultima_ejecucion: string | null
          ultimo_resultado: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          estado?: string
          id?: number
          lock_hasta?: string | null
          motivo_pausa?: string | null
          pausa_tipo?: string | null
          ultima_ejecucion?: string | null
          ultimo_resultado?: Json | null
          updated_at?: string
        }
        Update: {
          estado?: string
          id?: number
          lock_hasta?: string | null
          motivo_pausa?: string | null
          pausa_tipo?: string | null
          ultima_ejecucion?: string | null
          ultimo_resultado?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      novedades_vistas: {
        Row: {
          novedad_id: string
          user_id: string
          vista_at: string
        }
        ComputedFields: never
        Insert: {
          novedad_id: string
          user_id: string
          vista_at?: string
        }
        Update: {
          novedad_id?: string
          user_id?: string
          vista_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "novedades_vistas_novedad_id_fkey"
            columns: ["novedad_id"]
            isOneToOne: false
            referencedRelation: "novedades_comercio_exterior"
            referencedColumns: ["id"]
          },
        ]
      }
      numeracion_expedientes_referencia: {
        Row: {
          actualizado_at: string
          numero: string
          singleton: boolean
        }
        ComputedFields: never
        Insert: {
          actualizado_at?: string
          numero: string
          singleton?: boolean
        }
        Update: {
          actualizado_at?: string
          numero?: string
          singleton?: boolean
        }
        Relationships: []
      }
      numeracion_operaciones_contadores: {
        Row: {
          periodo: string
          ultima_secuencia: number
        }
        ComputedFields: never
        Insert: {
          periodo: string
          ultima_secuencia?: number
        }
        Update: {
          periodo?: string
          ultima_secuencia?: number
        }
        Relationships: []
      }
      operacion_logistica_etapas: {
        Row: {
          comentario: string | null
          completado_por: string | null
          estado: string
          etapa_codigo: string
          fecha_cumplimiento: string | null
          id: string
          operacion_logistica_id: string
        }
        ComputedFields: never
        Insert: {
          comentario?: string | null
          completado_por?: string | null
          estado?: string
          etapa_codigo: string
          fecha_cumplimiento?: string | null
          id?: string
          operacion_logistica_id: string
        }
        Update: {
          comentario?: string | null
          completado_por?: string | null
          estado?: string
          etapa_codigo?: string
          fecha_cumplimiento?: string | null
          id?: string
          operacion_logistica_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operacion_logistica_etapas_etapa_codigo_fkey"
            columns: ["etapa_codigo"]
            isOneToOne: false
            referencedRelation: "catalogo_etapas_logistica"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "operacion_logistica_etapas_operacion_logistica_id_fkey"
            columns: ["operacion_logistica_id"]
            isOneToOne: false
            referencedRelation: "operaciones_logistica"
            referencedColumns: ["id"]
          },
        ]
      }
      operaciones_logistica: {
        Row: {
          agente_entrega: string | null
          agente_entrega_contacto: string | null
          area_code: string | null
          biz_company_code: string | null
          bl_awb: string | null
          bl_hijo_numero: string | null
          bl_type: string | null
          booking: string | null
          buque: string | null
          cantidad_bultos: number | null
          cliente_id: string | null
          comprador_direccion: string | null
          comprador_email: string | null
          comprador_nombre: string | null
          comprador_tax_id: string | null
          comprador_telefono: string | null
          consignee_calle: string | null
          consignee_ciudad: string | null
          consignee_doc_numero: string | null
          consignee_doc_tipo: string | null
          consignee_fax: string | null
          consignee_pais: string | null
          consignee_tipo: string | null
          consignee_zip: string | null
          consignee_zona: string | null
          consignor_calle: string | null
          consignor_ciudad: string | null
          consignor_doc_numero: string | null
          consignor_doc_tipo: string | null
          consignor_fax: string | null
          consignor_pais: string | null
          consignor_tipo: string | null
          consignor_zip: string | null
          consignor_zona: string | null
          contenedor: string | null
          costo_interno_total: number | null
          cotizacion_id: string | null
          country_code: string | null
          creado_por: string | null
          created_at: string
          destino: string | null
          eliminado_en: string | null
          eliminado_por: string | null
          empty_yn: boolean
          es_mercancia_peligrosa: boolean
          estado: string
          eta: string | null
          expediente_id: string | null
          express_type: string | null
          fecha_arribo: string | null
          fecha_embarque: string | null
          fecha_recogida: string | null
          fecha_salida: string | null
          flete_moneda: string | null
          flete_monto: number | null
          gastos_locales_monto: number | null
          hazmat_clase: string | null
          hazmat_contaminante_marino: boolean
          hazmat_grupo_empaque: string | null
          hazmat_nombre_tecnico: string | null
          hazmat_punto_inflamacion: string | null
          hazmat_recargo: number | null
          hazmat_un_numero: string | null
          id: string
          incoterm: string | null
          loading_location_code: string | null
          lugar_recepcion: string | null
          manifiesto_no: string | null
          naviera: string | null
          notify_calle: string | null
          notify_ciudad: string | null
          notify_doc_numero: string | null
          notify_doc_tipo: string | null
          notify_email: string | null
          notify_fax: string | null
          notify_nombre: string | null
          notify_pais: string | null
          notify_party: string | null
          notify_telefono: string | null
          notify_tipo: string | null
          notify_zip: string | null
          notify_zona: string | null
          numero: string
          observaciones: string | null
          orden_id: string | null
          origen: string | null
          otros_monto: number | null
          peso_bruto_kg: number | null
          producto: string | null
          proveedor_email: string | null
          proveedor_logistico: string | null
          proveedor_logistico_tid: string | null
          proveedor_telefono: string | null
          puerto_descarga: string | null
          puerto_destino: string | null
          responsable_id: string | null
          seguro_monto: number | null
          shipper_direccion: string | null
          shipper_email: string | null
          shipper_nombre: string | null
          shipper_tax_id: string | null
          shipper_telefono: string | null
          terminos_flete: string | null
          tipo: string
          tipo_bultos: string | null
          tipo_operacion: string | null
          transit_type: string | null
          unloading_location_code: string | null
          updated_at: string
          via_entrance: string | null
          volumen_m3: number | null
          voyage: string | null
        }
        ComputedFields: never
        Insert: {
          agente_entrega?: string | null
          agente_entrega_contacto?: string | null
          area_code?: string | null
          biz_company_code?: string | null
          bl_awb?: string | null
          bl_hijo_numero?: string | null
          bl_type?: string | null
          booking?: string | null
          buque?: string | null
          cantidad_bultos?: number | null
          cliente_id?: string | null
          comprador_direccion?: string | null
          comprador_email?: string | null
          comprador_nombre?: string | null
          comprador_tax_id?: string | null
          comprador_telefono?: string | null
          consignee_calle?: string | null
          consignee_ciudad?: string | null
          consignee_doc_numero?: string | null
          consignee_doc_tipo?: string | null
          consignee_fax?: string | null
          consignee_pais?: string | null
          consignee_tipo?: string | null
          consignee_zip?: string | null
          consignee_zona?: string | null
          consignor_calle?: string | null
          consignor_ciudad?: string | null
          consignor_doc_numero?: string | null
          consignor_doc_tipo?: string | null
          consignor_fax?: string | null
          consignor_pais?: string | null
          consignor_tipo?: string | null
          consignor_zip?: string | null
          consignor_zona?: string | null
          contenedor?: string | null
          costo_interno_total?: number | null
          cotizacion_id?: string | null
          country_code?: string | null
          creado_por?: string | null
          created_at?: string
          destino?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          empty_yn?: boolean
          es_mercancia_peligrosa?: boolean
          estado?: string
          eta?: string | null
          expediente_id?: string | null
          express_type?: string | null
          fecha_arribo?: string | null
          fecha_embarque?: string | null
          fecha_recogida?: string | null
          fecha_salida?: string | null
          flete_moneda?: string | null
          flete_monto?: number | null
          gastos_locales_monto?: number | null
          hazmat_clase?: string | null
          hazmat_contaminante_marino?: boolean
          hazmat_grupo_empaque?: string | null
          hazmat_nombre_tecnico?: string | null
          hazmat_punto_inflamacion?: string | null
          hazmat_recargo?: number | null
          hazmat_un_numero?: string | null
          id?: string
          incoterm?: string | null
          loading_location_code?: string | null
          lugar_recepcion?: string | null
          manifiesto_no?: string | null
          naviera?: string | null
          notify_calle?: string | null
          notify_ciudad?: string | null
          notify_doc_numero?: string | null
          notify_doc_tipo?: string | null
          notify_email?: string | null
          notify_fax?: string | null
          notify_nombre?: string | null
          notify_pais?: string | null
          notify_party?: string | null
          notify_telefono?: string | null
          notify_tipo?: string | null
          notify_zip?: string | null
          notify_zona?: string | null
          numero: string
          observaciones?: string | null
          orden_id?: string | null
          origen?: string | null
          otros_monto?: number | null
          peso_bruto_kg?: number | null
          producto?: string | null
          proveedor_email?: string | null
          proveedor_logistico?: string | null
          proveedor_logistico_tid?: string | null
          proveedor_telefono?: string | null
          puerto_descarga?: string | null
          puerto_destino?: string | null
          responsable_id?: string | null
          seguro_monto?: number | null
          shipper_direccion?: string | null
          shipper_email?: string | null
          shipper_nombre?: string | null
          shipper_tax_id?: string | null
          shipper_telefono?: string | null
          terminos_flete?: string | null
          tipo?: string
          tipo_bultos?: string | null
          tipo_operacion?: string | null
          transit_type?: string | null
          unloading_location_code?: string | null
          updated_at?: string
          via_entrance?: string | null
          volumen_m3?: number | null
          voyage?: string | null
        }
        Update: {
          agente_entrega?: string | null
          agente_entrega_contacto?: string | null
          area_code?: string | null
          biz_company_code?: string | null
          bl_awb?: string | null
          bl_hijo_numero?: string | null
          bl_type?: string | null
          booking?: string | null
          buque?: string | null
          cantidad_bultos?: number | null
          cliente_id?: string | null
          comprador_direccion?: string | null
          comprador_email?: string | null
          comprador_nombre?: string | null
          comprador_tax_id?: string | null
          comprador_telefono?: string | null
          consignee_calle?: string | null
          consignee_ciudad?: string | null
          consignee_doc_numero?: string | null
          consignee_doc_tipo?: string | null
          consignee_fax?: string | null
          consignee_pais?: string | null
          consignee_tipo?: string | null
          consignee_zip?: string | null
          consignee_zona?: string | null
          consignor_calle?: string | null
          consignor_ciudad?: string | null
          consignor_doc_numero?: string | null
          consignor_doc_tipo?: string | null
          consignor_fax?: string | null
          consignor_pais?: string | null
          consignor_tipo?: string | null
          consignor_zip?: string | null
          consignor_zona?: string | null
          contenedor?: string | null
          costo_interno_total?: number | null
          cotizacion_id?: string | null
          country_code?: string | null
          creado_por?: string | null
          created_at?: string
          destino?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          empty_yn?: boolean
          es_mercancia_peligrosa?: boolean
          estado?: string
          eta?: string | null
          expediente_id?: string | null
          express_type?: string | null
          fecha_arribo?: string | null
          fecha_embarque?: string | null
          fecha_recogida?: string | null
          fecha_salida?: string | null
          flete_moneda?: string | null
          flete_monto?: number | null
          gastos_locales_monto?: number | null
          hazmat_clase?: string | null
          hazmat_contaminante_marino?: boolean
          hazmat_grupo_empaque?: string | null
          hazmat_nombre_tecnico?: string | null
          hazmat_punto_inflamacion?: string | null
          hazmat_recargo?: number | null
          hazmat_un_numero?: string | null
          id?: string
          incoterm?: string | null
          loading_location_code?: string | null
          lugar_recepcion?: string | null
          manifiesto_no?: string | null
          naviera?: string | null
          notify_calle?: string | null
          notify_ciudad?: string | null
          notify_doc_numero?: string | null
          notify_doc_tipo?: string | null
          notify_email?: string | null
          notify_fax?: string | null
          notify_nombre?: string | null
          notify_pais?: string | null
          notify_party?: string | null
          notify_telefono?: string | null
          notify_tipo?: string | null
          notify_zip?: string | null
          notify_zona?: string | null
          numero?: string
          observaciones?: string | null
          orden_id?: string | null
          origen?: string | null
          otros_monto?: number | null
          peso_bruto_kg?: number | null
          producto?: string | null
          proveedor_email?: string | null
          proveedor_logistico?: string | null
          proveedor_logistico_tid?: string | null
          proveedor_telefono?: string | null
          puerto_descarga?: string | null
          puerto_destino?: string | null
          responsable_id?: string | null
          seguro_monto?: number | null
          shipper_direccion?: string | null
          shipper_email?: string | null
          shipper_nombre?: string | null
          shipper_tax_id?: string | null
          shipper_telefono?: string | null
          terminos_flete?: string | null
          tipo?: string
          tipo_bultos?: string | null
          tipo_operacion?: string | null
          transit_type?: string | null
          unloading_location_code?: string | null
          updated_at?: string
          via_entrance?: string | null
          volumen_m3?: number | null
          voyage?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "operaciones_logistica_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operaciones_logistica_cotizacion_id_fkey"
            columns: ["cotizacion_id"]
            isOneToOne: false
            referencedRelation: "cotizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operaciones_logistica_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operaciones_logistica_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operaciones_logistica_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "operaciones_logistica_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "operaciones_logistica_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "operaciones_logistica_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "operaciones_logistica_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "ordenes"
            referencedColumns: ["id"]
          },
        ]
      }
      orden_productos: {
        Row: {
          aplica_isc: boolean | null
          cantidad: number | null
          cod_marca: string | null
          cod_modelo: string | null
          codigo_arancelario: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          detalle_producto: string | null
          especificaciones: string | null
          estado_producto_codigo: string | null
          id: string
          item_no: number | null
          marca: string | null
          modelo: string | null
          orden_id: string
          pais_origen: string | null
          pais_origen_codigo: string | null
          pct_gravamen: number | null
          pct_isc: number | null
          pct_itbis: number | null
          peso: number | null
          product_code: string | null
          unidad_codigo: string | null
          unidad_medida: string | null
          updated_at: string
          valor_fob: number | null
        }
        ComputedFields: never
        Insert: {
          aplica_isc?: boolean | null
          cantidad?: number | null
          cod_marca?: string | null
          cod_modelo?: string | null
          codigo_arancelario?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          detalle_producto?: string | null
          especificaciones?: string | null
          estado_producto_codigo?: string | null
          id?: string
          item_no?: number | null
          marca?: string | null
          modelo?: string | null
          orden_id: string
          pais_origen?: string | null
          pais_origen_codigo?: string | null
          pct_gravamen?: number | null
          pct_isc?: number | null
          pct_itbis?: number | null
          peso?: number | null
          product_code?: string | null
          unidad_codigo?: string | null
          unidad_medida?: string | null
          updated_at?: string
          valor_fob?: number | null
        }
        Update: {
          aplica_isc?: boolean | null
          cantidad?: number | null
          cod_marca?: string | null
          cod_modelo?: string | null
          codigo_arancelario?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          detalle_producto?: string | null
          especificaciones?: string | null
          estado_producto_codigo?: string | null
          id?: string
          item_no?: number | null
          marca?: string | null
          modelo?: string | null
          orden_id?: string
          pais_origen?: string | null
          pais_origen_codigo?: string | null
          pct_gravamen?: number | null
          pct_isc?: number | null
          pct_itbis?: number | null
          peso?: number | null
          product_code?: string | null
          unidad_codigo?: string | null
          unidad_medida?: string | null
          updated_at?: string
          valor_fob?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orden_productos_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "ordenes"
            referencedColumns: ["id"]
          },
        ]
      }
      ordenes: {
        Row: {
          cliente_id: string | null
          cot_contacto: string | null
          cot_destino: string | null
          cot_fecha_emision: string | null
          cot_fecha_vigencia: string | null
          cot_incoterm: string | null
          cot_moneda: Database["public"]["Enums"]["moneda"] | null
          cot_notas: string | null
          cot_numero: string | null
          cot_origen: string | null
          cot_peso_kg: number | null
          cot_suplidor: string | null
          cot_suplidor_rnc: string | null
          cot_tarifa_propuesta: number | null
          cot_tipo_carga: string | null
          cot_tipo_mercancia: string | null
          cot_tipo_operacion: string | null
          cot_volumen_m3: number | null
          cotizacion_id: string | null
          created_at: string
          created_by: string | null
          destino: string | null
          eliminado_en: string | null
          eliminado_por: string | null
          estado: Database["public"]["Enums"]["orden_estado"]
          id: string
          incoterm: string | null
          moneda: Database["public"]["Enums"]["moneda"] | null
          notas: string | null
          numero: string | null
          origen: string | null
          pedido_cliente: string | null
          peso_kg: number | null
          solicitud_id: string | null
          tarifa_propuesta: number | null
          updated_at: string
          vendedor_id: string | null
          volumen_m3: number | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          cot_contacto?: string | null
          cot_destino?: string | null
          cot_fecha_emision?: string | null
          cot_fecha_vigencia?: string | null
          cot_incoterm?: string | null
          cot_moneda?: Database["public"]["Enums"]["moneda"] | null
          cot_notas?: string | null
          cot_numero?: string | null
          cot_origen?: string | null
          cot_peso_kg?: number | null
          cot_suplidor?: string | null
          cot_suplidor_rnc?: string | null
          cot_tarifa_propuesta?: number | null
          cot_tipo_carga?: string | null
          cot_tipo_mercancia?: string | null
          cot_tipo_operacion?: string | null
          cot_volumen_m3?: number | null
          cotizacion_id?: string | null
          created_at?: string
          created_by?: string | null
          destino?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          estado?: Database["public"]["Enums"]["orden_estado"]
          id?: string
          incoterm?: string | null
          moneda?: Database["public"]["Enums"]["moneda"] | null
          notas?: string | null
          numero?: string | null
          origen?: string | null
          pedido_cliente?: string | null
          peso_kg?: number | null
          solicitud_id?: string | null
          tarifa_propuesta?: number | null
          updated_at?: string
          vendedor_id?: string | null
          volumen_m3?: number | null
        }
        Update: {
          cliente_id?: string | null
          cot_contacto?: string | null
          cot_destino?: string | null
          cot_fecha_emision?: string | null
          cot_fecha_vigencia?: string | null
          cot_incoterm?: string | null
          cot_moneda?: Database["public"]["Enums"]["moneda"] | null
          cot_notas?: string | null
          cot_numero?: string | null
          cot_origen?: string | null
          cot_peso_kg?: number | null
          cot_suplidor?: string | null
          cot_suplidor_rnc?: string | null
          cot_tarifa_propuesta?: number | null
          cot_tipo_carga?: string | null
          cot_tipo_mercancia?: string | null
          cot_tipo_operacion?: string | null
          cot_volumen_m3?: number | null
          cotizacion_id?: string | null
          created_at?: string
          created_by?: string | null
          destino?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          estado?: Database["public"]["Enums"]["orden_estado"]
          id?: string
          incoterm?: string | null
          moneda?: Database["public"]["Enums"]["moneda"] | null
          notas?: string | null
          numero?: string | null
          origen?: string | null
          pedido_cliente?: string | null
          peso_kg?: number | null
          solicitud_id?: string | null
          tarifa_propuesta?: number | null
          updated_at?: string
          vendedor_id?: string | null
          volumen_m3?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ordenes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordenes_cotizacion_id_fkey"
            columns: ["cotizacion_id"]
            isOneToOne: true
            referencedRelation: "cotizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordenes_solicitud_id_fkey"
            columns: ["solicitud_id"]
            isOneToOne: false
            referencedRelation: "solicitudes"
            referencedColumns: ["id"]
          },
        ]
      }
      permisos: {
        Row: {
          cliente_id: string | null
          codigo_siga: string | null
          created_at: string
          created_by: string | null
          documento_url: string | null
          eliminado_en: string | null
          eliminado_por: string | null
          estado: Database["public"]["Enums"]["permiso_estado"]
          estado_vuce: string | null
          expediente_id: string | null
          fecha_aprobacion: string | null
          fecha_emision: string | null
          fecha_solicitud: string | null
          fecha_solicitud_vuce: string | null
          fecha_vencimiento: string | null
          id: string
          institucion_emisora: string | null
          numero: string
          numero_resolucion: string | null
          observaciones: string | null
          orden_id: string | null
          productos: NonNullable<Json>
          tipo: Database["public"]["Enums"]["permiso_tipo"] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          codigo_siga?: string | null
          created_at?: string
          created_by?: string | null
          documento_url?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          estado?: Database["public"]["Enums"]["permiso_estado"]
          estado_vuce?: string | null
          expediente_id?: string | null
          fecha_aprobacion?: string | null
          fecha_emision?: string | null
          fecha_solicitud?: string | null
          fecha_solicitud_vuce?: string | null
          fecha_vencimiento?: string | null
          id?: string
          institucion_emisora?: string | null
          numero: string
          numero_resolucion?: string | null
          observaciones?: string | null
          orden_id?: string | null
          productos?: NonNullable<Json>
          tipo?: Database["public"]["Enums"]["permiso_tipo"] | null
          updated_at?: string
        }
        Update: {
          cliente_id?: string | null
          codigo_siga?: string | null
          created_at?: string
          created_by?: string | null
          documento_url?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          estado?: Database["public"]["Enums"]["permiso_estado"]
          estado_vuce?: string | null
          expediente_id?: string | null
          fecha_aprobacion?: string | null
          fecha_emision?: string | null
          fecha_solicitud?: string | null
          fecha_solicitud_vuce?: string | null
          fecha_vencimiento?: string | null
          id?: string
          institucion_emisora?: string | null
          numero?: string
          numero_resolucion?: string | null
          observaciones?: string | null
          orden_id?: string | null
          productos?: NonNullable<Json>
          tipo?: Database["public"]["Enums"]["permiso_tipo"] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "permisos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "permisos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "permisos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "permisos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "permisos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "permisos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "permisos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "permisos_orden_id_fkey"
            columns: ["orden_id"]
            isOneToOne: false
            referencedRelation: "ordenes"
            referencedColumns: ["id"]
          },
        ]
      }
      plantillas_documentos: {
        Row: {
          activo: boolean
          categoria: string
          contenido_html: string
          creado_por: string | null
          created_at: string
          id: string
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          categoria?: string
          contenido_html?: string
          creado_por?: string | null
          created_at?: string
          id?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          categoria?: string
          contenido_html?: string
          creado_por?: string | null
          created_at?: string
          id?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      preferencias_usuario: {
        Row: {
          clave: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
          valor: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          clave: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
          valor: NonNullable<Json>
        }
        Update: {
          clave?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
          valor?: NonNullable<Json>
        }
        Relationships: []
      }
      prestamos_terceros: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          estado: Database["public"]["Enums"]["prestamo_tercero_estado"]
          fecha_prestamo: string
          id: string
          moneda: string
          monto_pagado: number
          monto_prestado: number
          nombre_deudor: string
          notas: string | null
          relacion: string | null
          tasa_interes_pct: number
          telefono: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          estado?: Database["public"]["Enums"]["prestamo_tercero_estado"]
          fecha_prestamo?: string
          id?: string
          moneda?: string
          monto_pagado?: number
          monto_prestado?: number
          nombre_deudor: string
          notas?: string | null
          relacion?: string | null
          tasa_interes_pct?: number
          telefono?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          estado?: Database["public"]["Enums"]["prestamo_tercero_estado"]
          fecha_prestamo?: string
          id?: string
          moneda?: string
          monto_pagado?: number
          monto_prestado?: number
          nombre_deudor?: string
          notas?: string | null
          relacion?: string | null
          tasa_interes_pct?: number
          telefono?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          activo: boolean
          created_at: string
          email: string | null
          firma_cargo: string | null
          firma_nombre: string | null
          id: string
          is_portal_account: boolean
          nombre: string
          telefono: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          email?: string | null
          firma_cargo?: string | null
          firma_nombre?: string | null
          id: string
          is_portal_account?: boolean
          nombre?: string
          telefono?: string | null
        }
        Update: {
          activo?: boolean
          created_at?: string
          email?: string | null
          firma_cargo?: string | null
          firma_nombre?: string | null
          id?: string
          is_portal_account?: boolean
          nombre?: string
          telefono?: string | null
        }
        Relationships: []
      }
      programas_academia: {
        Row: {
          cantidad_encuentros: number | null
          certificacion: string | null
          created_at: string
          created_by: string | null
          cupo_maximo: number | null
          descripcion: string | null
          descuento_referido_pct: number
          dirigido_a: string | null
          duracion_horas: number | null
          enlace_classroom: string | null
          estado: Database["public"]["Enums"]["programa_estado"]
          fecha_fin: string | null
          fecha_inicio: string | null
          horas_por_encuentro: number | null
          id: string
          metodologia: NonNullable<Json>
          modalidad: string | null
          moneda: string
          nombre: string
          plan_pago: NonNullable<Json>
          precio: number
          temario: NonNullable<Json>
          tipo: Database["public"]["Enums"]["programa_tipo"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cantidad_encuentros?: number | null
          certificacion?: string | null
          created_at?: string
          created_by?: string | null
          cupo_maximo?: number | null
          descripcion?: string | null
          descuento_referido_pct?: number
          dirigido_a?: string | null
          duracion_horas?: number | null
          enlace_classroom?: string | null
          estado?: Database["public"]["Enums"]["programa_estado"]
          fecha_fin?: string | null
          fecha_inicio?: string | null
          horas_por_encuentro?: number | null
          id?: string
          metodologia?: NonNullable<Json>
          modalidad?: string | null
          moneda?: string
          nombre: string
          plan_pago?: NonNullable<Json>
          precio?: number
          temario?: NonNullable<Json>
          tipo: Database["public"]["Enums"]["programa_tipo"]
          updated_at?: string
        }
        Update: {
          cantidad_encuentros?: number | null
          certificacion?: string | null
          created_at?: string
          created_by?: string | null
          cupo_maximo?: number | null
          descripcion?: string | null
          descuento_referido_pct?: number
          dirigido_a?: string | null
          duracion_horas?: number | null
          enlace_classroom?: string | null
          estado?: Database["public"]["Enums"]["programa_estado"]
          fecha_fin?: string | null
          fecha_inicio?: string | null
          horas_por_encuentro?: number | null
          id?: string
          metodologia?: NonNullable<Json>
          modalidad?: string | null
          moneda?: string
          nombre?: string
          plan_pago?: NonNullable<Json>
          precio?: number
          temario?: NonNullable<Json>
          tipo?: Database["public"]["Enums"]["programa_tipo"]
          updated_at?: string
        }
        Relationships: []
      }
      recepcion_lineas: {
        Row: {
          calidad: string
          cantidad_esperada: number
          cantidad_recibida: number
          created_at: string
          id: string
          mercancia_item_id: string
          observaciones: string | null
          peso_esperado: number | null
          peso_recibido: number | null
          recepcion_id: string
        }
        ComputedFields: never
        Insert: {
          calidad?: string
          cantidad_esperada: number
          cantidad_recibida: number
          created_at?: string
          id?: string
          mercancia_item_id: string
          observaciones?: string | null
          peso_esperado?: number | null
          peso_recibido?: number | null
          recepcion_id: string
        }
        Update: {
          calidad?: string
          cantidad_esperada?: number
          cantidad_recibida?: number
          created_at?: string
          id?: string
          mercancia_item_id?: string
          observaciones?: string | null
          peso_esperado?: number | null
          peso_recibido?: number | null
          recepcion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recepcion_lineas_mercancia_item_id_fkey"
            columns: ["mercancia_item_id"]
            isOneToOne: false
            referencedRelation: "mercancia_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recepcion_lineas_mercancia_item_id_fkey"
            columns: ["mercancia_item_id"]
            isOneToOne: false
            referencedRelation: "v_mercancia_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recepcion_lineas_recepcion_id_fkey"
            columns: ["recepcion_id"]
            isOneToOne: false
            referencedRelation: "recepciones"
            referencedColumns: ["id"]
          },
        ]
      }
      recepciones: {
        Row: {
          created_at: string
          expediente_id: string
          fecha_recepcion: string
          id: string
          observaciones: string | null
          recibido_por: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expediente_id: string
          fecha_recepcion?: string
          id?: string
          observaciones?: string | null
          recibido_por?: string | null
        }
        Update: {
          created_at?: string
          expediente_id?: string
          fecha_recepcion?: string
          id?: string
          observaciones?: string | null
          recibido_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recepciones_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recepciones_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recepciones_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "recepciones_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "recepciones_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "recepciones_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      recibos_pago: {
        Row: {
          afp_monto: number
          ars_monto: number
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          descuento_prestamo: number
          empleado_id: string
          id: string
          isr_monto: number
          neto_pagado: number
          notas: string | null
          otros_descuentos: number
          otros_descuentos_concepto: string | null
          periodo_fin: string
          periodo_inicio: string
          prestamo_id: string | null
          salario_quincena: number
        }
        ComputedFields: never
        Insert: {
          afp_monto?: number
          ars_monto?: number
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          descuento_prestamo?: number
          empleado_id: string
          id?: string
          isr_monto?: number
          neto_pagado?: number
          notas?: string | null
          otros_descuentos?: number
          otros_descuentos_concepto?: string | null
          periodo_fin: string
          periodo_inicio: string
          prestamo_id?: string | null
          salario_quincena?: number
        }
        Update: {
          afp_monto?: number
          ars_monto?: number
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          descuento_prestamo?: number
          empleado_id?: string
          id?: string
          isr_monto?: number
          neto_pagado?: number
          notas?: string | null
          otros_descuentos?: number
          otros_descuentos_concepto?: string | null
          periodo_fin?: string
          periodo_inicio?: string
          prestamo_id?: string | null
          salario_quincena?: number
        }
        Relationships: [
          {
            foreignKeyName: "recibos_pago_empleado_id_fkey"
            columns: ["empleado_id"]
            isOneToOne: false
            referencedRelation: "empleados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recibos_pago_prestamo_id_fkey"
            columns: ["prestamo_id"]
            isOneToOne: false
            referencedRelation: "empleado_prestamos"
            referencedColumns: ["id"]
          },
        ]
      }
      recordatorios_descartados: {
        Row: {
          created_at: string
          id: string
          reminder_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reminder_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reminder_id?: string
          user_id?: string
        }
        Relationships: []
      }
      remitentes_clientes: {
        Row: {
          cliente_id: string
          correo: string
          created_at: string
          created_by: string | null
          empresa_documento: string
          id: string
          nombre_documento: string | null
          origen: string
        }
        ComputedFields: never
        Insert: {
          cliente_id: string
          correo: string
          created_at?: string
          created_by?: string | null
          empresa_documento?: string
          id?: string
          nombre_documento?: string | null
          origen?: string
        }
        Update: {
          cliente_id?: string
          correo?: string
          created_at?: string
          created_by?: string | null
          empresa_documento?: string
          id?: string
          nombre_documento?: string | null
          origen?: string
        }
        Relationships: [
          {
            foreignKeyName: "remitentes_clientes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      remitentes_ignorados: {
        Row: {
          activo: boolean
          created_at: string
          created_by: string | null
          id: string
          motivo: string | null
          patron: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          motivo?: string | null
          patron: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          motivo?: string | null
          patron?: string
          updated_at?: string
        }
        Relationships: []
      }
      solicitud_productos: {
        Row: {
          aplica_isc: boolean | null
          cantidad: number | null
          cod_marca: string | null
          cod_modelo: string | null
          codigo_arancelario: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          detalle_producto: string | null
          especificaciones: string | null
          estado_producto_codigo: string | null
          id: string
          item_no: number | null
          marca: string | null
          modelo: string | null
          pais_origen: string | null
          pais_origen_codigo: string | null
          pct_gravamen: number | null
          pct_isc: number | null
          pct_itbis: number | null
          peso: number | null
          product_code: string | null
          solicitud_id: string
          unidad_codigo: string | null
          unidad_medida: string | null
          updated_at: string
          valor_fob: number | null
        }
        ComputedFields: never
        Insert: {
          aplica_isc?: boolean | null
          cantidad?: number | null
          cod_marca?: string | null
          cod_modelo?: string | null
          codigo_arancelario?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          detalle_producto?: string | null
          especificaciones?: string | null
          estado_producto_codigo?: string | null
          id?: string
          item_no?: number | null
          marca?: string | null
          modelo?: string | null
          pais_origen?: string | null
          pais_origen_codigo?: string | null
          pct_gravamen?: number | null
          pct_isc?: number | null
          pct_itbis?: number | null
          peso?: number | null
          product_code?: string | null
          solicitud_id: string
          unidad_codigo?: string | null
          unidad_medida?: string | null
          updated_at?: string
          valor_fob?: number | null
        }
        Update: {
          aplica_isc?: boolean | null
          cantidad?: number | null
          cod_marca?: string | null
          cod_modelo?: string | null
          codigo_arancelario?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          detalle_producto?: string | null
          especificaciones?: string | null
          estado_producto_codigo?: string | null
          id?: string
          item_no?: number | null
          marca?: string | null
          modelo?: string | null
          pais_origen?: string | null
          pais_origen_codigo?: string | null
          pct_gravamen?: number | null
          pct_isc?: number | null
          pct_itbis?: number | null
          peso?: number | null
          product_code?: string | null
          solicitud_id?: string
          unidad_codigo?: string | null
          unidad_medida?: string | null
          updated_at?: string
          valor_fob?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "solicitud_productos_solicitud_id_fkey"
            columns: ["solicitud_id"]
            isOneToOne: false
            referencedRelation: "solicitudes"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitudes: {
        Row: {
          bl_awb: string | null
          cliente_id: string | null
          contacto: string | null
          created_at: string
          created_by: string | null
          eliminado_en: string | null
          eliminado_por: string | null
          estado: Database["public"]["Enums"]["solicitud_estado"]
          factura_comercial: string | null
          fecha_arribo_est: string | null
          id: string
          incoterm: string | null
          medio_transporte: string | null
          numero: string
          observaciones: string | null
          origen: string | null
          origen_codigo: string | null
          prioridad: Database["public"]["Enums"]["prioridad"]
          puerto_llegada: string | null
          puerto_llegada_codigo: string | null
          responsable_id: string | null
          tipo_carga: string | null
          tipo_operacion: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bl_awb?: string | null
          cliente_id?: string | null
          contacto?: string | null
          created_at?: string
          created_by?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          estado?: Database["public"]["Enums"]["solicitud_estado"]
          factura_comercial?: string | null
          fecha_arribo_est?: string | null
          id?: string
          incoterm?: string | null
          medio_transporte?: string | null
          numero?: string
          observaciones?: string | null
          origen?: string | null
          origen_codigo?: string | null
          prioridad?: Database["public"]["Enums"]["prioridad"]
          puerto_llegada?: string | null
          puerto_llegada_codigo?: string | null
          responsable_id?: string | null
          tipo_carga?: string | null
          tipo_operacion?: string | null
          updated_at?: string
        }
        Update: {
          bl_awb?: string | null
          cliente_id?: string | null
          contacto?: string | null
          created_at?: string
          created_by?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          estado?: Database["public"]["Enums"]["solicitud_estado"]
          factura_comercial?: string | null
          fecha_arribo_est?: string | null
          id?: string
          incoterm?: string | null
          medio_transporte?: string | null
          numero?: string
          observaciones?: string | null
          origen?: string | null
          origen_codigo?: string | null
          prioridad?: Database["public"]["Enums"]["prioridad"]
          puerto_llegada?: string | null
          puerto_llegada_codigo?: string | null
          responsable_id?: string | null
          tipo_carga?: string | null
          tipo_operacion?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitudes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitudes_correo: {
        Row: {
          adjuntos: NonNullable<Json>
          advertencias: string[]
          asunto: string | null
          bl_awb: string | null
          cantidad: string | null
          cc: string | null
          cliente_id: string | null
          cliente_nombre: string | null
          cotizacion_id: string | null
          created_at: string
          cuerpo: string
          destinatarios: string | null
          estado: string
          eta: string | null
          expediente_id: string | null
          factura_comercial: string | null
          id: string
          id_hilo: string | null
          mensaje_aislado: string | null
          motivo_descarte: string | null
          peso_bruto_kg: number | null
          producto: string | null
          remitente: string | null
          remitente_correo: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adjuntos?: NonNullable<Json>
          advertencias?: string[]
          asunto?: string | null
          bl_awb?: string | null
          cantidad?: string | null
          cc?: string | null
          cliente_id?: string | null
          cliente_nombre?: string | null
          cotizacion_id?: string | null
          created_at?: string
          cuerpo: string
          destinatarios?: string | null
          estado?: string
          eta?: string | null
          expediente_id?: string | null
          factura_comercial?: string | null
          id?: string
          id_hilo?: string | null
          mensaje_aislado?: string | null
          motivo_descarte?: string | null
          peso_bruto_kg?: number | null
          producto?: string | null
          remitente?: string | null
          remitente_correo?: string | null
          updated_at?: string
        }
        Update: {
          adjuntos?: NonNullable<Json>
          advertencias?: string[]
          asunto?: string | null
          bl_awb?: string | null
          cantidad?: string | null
          cc?: string | null
          cliente_id?: string | null
          cliente_nombre?: string | null
          cotizacion_id?: string | null
          created_at?: string
          cuerpo?: string
          destinatarios?: string | null
          estado?: string
          eta?: string | null
          expediente_id?: string | null
          factura_comercial?: string | null
          id?: string
          id_hilo?: string | null
          mensaje_aislado?: string | null
          motivo_descarte?: string | null
          peso_bruto_kg?: number | null
          producto?: string | null
          remitente?: string | null
          remitente_correo?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitudes_correo_cotizacion_id_fkey"
            columns: ["cotizacion_id"]
            isOneToOne: false
            referencedRelation: "cotizaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_correo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_correo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_correo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "solicitudes_correo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "solicitudes_correo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "solicitudes_correo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      solicitudes_pago_transferencia: {
        Row: {
          anulado_en: string | null
          anulado_motivo: string | null
          anulado_por: string | null
          banco_movimiento_id: string | null
          beneficiario: string
          categoria: string
          concepto: string
          creado_por: string | null
          created_at: string
          descuento_cxc: number | null
          eliminado_en: string | null
          estado: string
          factura_compra: string | null
          fecha: string
          id: string
          monto: number
          origen: string
          retroactiva: boolean
          secuencia: string
          solicitud_transporte_id: string | null
          tf_excel: boolean
          tf_retroactivo: boolean
        }
        ComputedFields: never
        Insert: {
          anulado_en?: string | null
          anulado_motivo?: string | null
          anulado_por?: string | null
          banco_movimiento_id?: string | null
          beneficiario: string
          categoria: string
          concepto: string
          creado_por?: string | null
          created_at?: string
          descuento_cxc?: number | null
          eliminado_en?: string | null
          estado?: string
          factura_compra?: string | null
          fecha?: string
          id?: string
          monto: number
          origen?: string
          retroactiva?: boolean
          secuencia?: string
          solicitud_transporte_id?: string | null
          tf_excel?: boolean
          tf_retroactivo?: boolean
        }
        Update: {
          anulado_en?: string | null
          anulado_motivo?: string | null
          anulado_por?: string | null
          banco_movimiento_id?: string | null
          beneficiario?: string
          categoria?: string
          concepto?: string
          creado_por?: string | null
          created_at?: string
          descuento_cxc?: number | null
          eliminado_en?: string | null
          estado?: string
          factura_compra?: string | null
          fecha?: string
          id?: string
          monto?: number
          origen?: string
          retroactiva?: boolean
          secuencia?: string
          solicitud_transporte_id?: string | null
          tf_excel?: boolean
          tf_retroactivo?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "solicitudes_pago_transferencia_banco_movimiento_id_fkey"
            columns: ["banco_movimiento_id"]
            isOneToOne: false
            referencedRelation: "banco_movimientos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_pago_transferencia_solicitud_transporte_id_fkey"
            columns: ["solicitud_transporte_id"]
            isOneToOne: false
            referencedRelation: "solicitudes_pago_transporte"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitudes_pago_transporte: {
        Row: {
          cantidad_viajes: number
          catalogo_viaje_id: string | null
          cliente_id: string | null
          created_at: string
          descripcion: string | null
          descuento_cxc: number | null
          destino: string | null
          estado: string
          estado_transporte: string | null
          eta: string | null
          factura_costo_fecha: string | null
          factura_costo_numero: string | null
          fecha_salida: string | null
          id: string
          moneda: string
          monto: number
          numero_control: string | null
          numero_viaje: string | null
          origen: string | null
          placa_contenedor: string | null
          porcentaje_margen: number | null
          precio_viaje: number | null
          referencia_viaje: string | null
          telefono: string | null
          tf_excel: boolean
          tf_retroactivo: boolean
          transporte_id: string | null
          transportista_nombre: string
          transportista_rnc: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad_viajes?: number
          catalogo_viaje_id?: string | null
          cliente_id?: string | null
          created_at?: string
          descripcion?: string | null
          descuento_cxc?: number | null
          destino?: string | null
          estado?: string
          estado_transporte?: string | null
          eta?: string | null
          factura_costo_fecha?: string | null
          factura_costo_numero?: string | null
          fecha_salida?: string | null
          id?: string
          moneda?: string
          monto?: number
          numero_control?: string | null
          numero_viaje?: string | null
          origen?: string | null
          placa_contenedor?: string | null
          porcentaje_margen?: number | null
          precio_viaje?: number | null
          referencia_viaje?: string | null
          telefono?: string | null
          tf_excel?: boolean
          tf_retroactivo?: boolean
          transporte_id?: string | null
          transportista_nombre: string
          transportista_rnc?: string | null
        }
        Update: {
          cantidad_viajes?: number
          catalogo_viaje_id?: string | null
          cliente_id?: string | null
          created_at?: string
          descripcion?: string | null
          descuento_cxc?: number | null
          destino?: string | null
          estado?: string
          estado_transporte?: string | null
          eta?: string | null
          factura_costo_fecha?: string | null
          factura_costo_numero?: string | null
          fecha_salida?: string | null
          id?: string
          moneda?: string
          monto?: number
          numero_control?: string | null
          numero_viaje?: string | null
          origen?: string | null
          placa_contenedor?: string | null
          porcentaje_margen?: number | null
          precio_viaje?: number | null
          referencia_viaje?: string | null
          telefono?: string | null
          tf_excel?: boolean
          tf_retroactivo?: boolean
          transporte_id?: string | null
          transportista_nombre?: string
          transportista_rnc?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "solicitudes_pago_transporte_catalogo_viaje_id_fkey"
            columns: ["catalogo_viaje_id"]
            isOneToOne: false
            referencedRelation: "catalogo_viajes_transporte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_pago_transporte_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_pago_transporte_transporte_id_fkey"
            columns: ["transporte_id"]
            isOneToOne: false
            referencedRelation: "transportes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_pago_transporte_transporte_id_fkey"
            columns: ["transporte_id"]
            isOneToOne: false
            referencedRelation: "v_transporte_viajes_facturados"
            referencedColumns: ["transporte_id"]
          },
        ]
      }
      system_settings: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          updated_by?: string | null
          value: string
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: []
      }
      tareas_turno: {
        Row: {
          hasta: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          hasta?: string
          nombre: string
        }
        Update: {
          hasta?: string
          nombre?: string
        }
        Relationships: []
      }
      tf_sin_uso_notas: {
        Row: {
          actualizado_por: string | null
          liberado_de: string | null
          liberado_en: string | null
          nota: string
          reutilizar: boolean
          secuencia: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actualizado_por?: string | null
          liberado_de?: string | null
          liberado_en?: string | null
          nota?: string
          reutilizar?: boolean
          secuencia: string
          updated_at?: string
        }
        Update: {
          actualizado_por?: string | null
          liberado_de?: string | null
          liberado_en?: string | null
          nota?: string
          reutilizar?: boolean
          secuencia?: string
          updated_at?: string
        }
        Relationships: []
      }
      transporte_avisos_cerrados: {
        Row: {
          aviso: string
          cerrado_en: string
          cerrado_por: string
          facturado: number | null
          falta: number | null
          id: string
          motivo: string
          nota: string | null
          total: number | null
          transporte_id: string
        }
        ComputedFields: never
        Insert: {
          aviso?: string
          cerrado_en?: string
          cerrado_por?: string
          facturado?: number | null
          falta?: number | null
          id?: string
          motivo: string
          nota?: string | null
          total?: number | null
          transporte_id: string
        }
        Update: {
          aviso?: string
          cerrado_en?: string
          cerrado_por?: string
          facturado?: number | null
          falta?: number | null
          id?: string
          motivo?: string
          nota?: string | null
          total?: number | null
          transporte_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transporte_avisos_cerrados_transporte_id_fkey"
            columns: ["transporte_id"]
            isOneToOne: false
            referencedRelation: "transportes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporte_avisos_cerrados_transporte_id_fkey"
            columns: ["transporte_id"]
            isOneToOne: false
            referencedRelation: "v_transporte_viajes_facturados"
            referencedColumns: ["transporte_id"]
          },
        ]
      }
      transporte_cargos_adicionales: {
        Row: {
          created_at: string
          created_by: string | null
          factura_id: string
          id: string
          monto: number
          motivo: string
          motivo_retiro: string | null
          nota: string | null
          retirado_en: string | null
          retirado_por: string | null
          transporte_id: string
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          factura_id: string
          id?: string
          monto: number
          motivo: string
          motivo_retiro?: string | null
          nota?: string | null
          retirado_en?: string | null
          retirado_por?: string | null
          transporte_id: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          factura_id?: string
          id?: string
          monto?: number
          motivo?: string
          motivo_retiro?: string | null
          nota?: string | null
          retirado_en?: string | null
          retirado_por?: string | null
          transporte_id?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transporte_cargos_adicionales_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporte_cargos_adicionales_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporte_cargos_adicionales_transporte_id_fkey"
            columns: ["transporte_id"]
            isOneToOne: false
            referencedRelation: "transportes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporte_cargos_adicionales_transporte_id_fkey"
            columns: ["transporte_id"]
            isOneToOne: false
            referencedRelation: "v_transporte_viajes_facturados"
            referencedColumns: ["transporte_id"]
          },
        ]
      }
      transporte_facturas_ecf: {
        Row: {
          created_at: string
          created_by: string | null
          factura_ecf_id: string
          id: string
          transporte_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          factura_ecf_id: string
          id?: string
          transporte_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          factura_ecf_id?: string
          id?: string
          transporte_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transporte_facturas_ecf_factura_ecf_id_fkey"
            columns: ["factura_ecf_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporte_facturas_ecf_factura_ecf_id_fkey"
            columns: ["factura_ecf_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporte_facturas_ecf_transporte_id_fkey"
            columns: ["transporte_id"]
            isOneToOne: false
            referencedRelation: "transportes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transporte_facturas_ecf_transporte_id_fkey"
            columns: ["transporte_id"]
            isOneToOne: false
            referencedRelation: "v_transporte_viajes_facturados"
            referencedColumns: ["transporte_id"]
          },
        ]
      }
      transporte_tarifas_cliente: {
        Row: {
          activo: boolean
          cliente_id: string
          created_at: string
          created_by: string | null
          desde: string
          destino: string
          id: string
          origen: string
          precio: number
          precio_comprobante: number | null
          tipo_servicio: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          cliente_id: string
          created_at?: string
          created_by?: string | null
          desde: string
          destino: string
          id?: string
          origen: string
          precio: number
          precio_comprobante?: number | null
          tipo_servicio?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          activo?: boolean
          cliente_id?: string
          created_at?: string
          created_by?: string | null
          desde?: string
          destino?: string
          id?: string
          origen?: string
          precio?: number
          precio_comprobante?: number | null
          tipo_servicio?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transporte_tarifas_cliente_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      transportes: {
        Row: {
          cantidad_viajes: number | null
          cliente_id: string | null
          contenedores_cantidad: number | null
          contenedores_detalle: string | null
          costo_chofer: number | null
          costo_combustible: number | null
          costo_otros: number | null
          costo_peajes: number | null
          costo_viaje: number | null
          created_at: string
          created_by: string | null
          descuento_cxc: number | null
          destino: string | null
          eliminado_en: string | null
          eliminado_por: string | null
          estado: Database["public"]["Enums"]["transporte_estado"]
          eta: string | null
          expediente_id: string | null
          factura_costo_fecha: string | null
          factura_costo_numero: string | null
          factura_ecf_id: string | null
          factura_fecha: string | null
          factura_numero: string | null
          fecha_salida: string | null
          flete_moneda: Database["public"]["Enums"]["moneda"] | null
          flete_monto: number | null
          id: string
          ingreso_facturado: number | null
          numero_control_pago: string | null
          numero_viaje: string
          observaciones: string | null
          origen: string | null
          pago_estado:
            | Database["public"]["Enums"]["transporte_pago_estado"]
            | null
          pago_referencia: string | null
          placa_contenedor: string | null
          porcentaje_margen: number | null
          precio_viaje: number | null
          solicitud_pago_id: string | null
          tipo: Database["public"]["Enums"]["transporte_tipo"] | null
          tipo_servicio_venta: string | null
          transportista: string | null
          transportista_rnc: string | null
          transportista_telefono: string | null
          updated_at: string
          venta_moneda: string | null
          venta_monto: number | null
          venta_numero_factura: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad_viajes?: number | null
          cliente_id?: string | null
          contenedores_cantidad?: number | null
          contenedores_detalle?: string | null
          costo_chofer?: number | null
          costo_combustible?: number | null
          costo_otros?: number | null
          costo_peajes?: number | null
          costo_viaje?: number | null
          created_at?: string
          created_by?: string | null
          descuento_cxc?: number | null
          destino?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          estado?: Database["public"]["Enums"]["transporte_estado"]
          eta?: string | null
          expediente_id?: string | null
          factura_costo_fecha?: string | null
          factura_costo_numero?: string | null
          factura_ecf_id?: string | null
          factura_fecha?: string | null
          factura_numero?: string | null
          fecha_salida?: string | null
          flete_moneda?: Database["public"]["Enums"]["moneda"] | null
          flete_monto?: number | null
          id?: string
          ingreso_facturado?: number | null
          numero_control_pago?: string | null
          numero_viaje?: string
          observaciones?: string | null
          origen?: string | null
          pago_estado?:
            | Database["public"]["Enums"]["transporte_pago_estado"]
            | null
          pago_referencia?: string | null
          placa_contenedor?: string | null
          porcentaje_margen?: number | null
          precio_viaje?: number | null
          solicitud_pago_id?: string | null
          tipo?: Database["public"]["Enums"]["transporte_tipo"] | null
          tipo_servicio_venta?: string | null
          transportista?: string | null
          transportista_rnc?: string | null
          transportista_telefono?: string | null
          updated_at?: string
          venta_moneda?: string | null
          venta_monto?: number | null
          venta_numero_factura?: string | null
        }
        Update: {
          cantidad_viajes?: number | null
          cliente_id?: string | null
          contenedores_cantidad?: number | null
          contenedores_detalle?: string | null
          costo_chofer?: number | null
          costo_combustible?: number | null
          costo_otros?: number | null
          costo_peajes?: number | null
          costo_viaje?: number | null
          created_at?: string
          created_by?: string | null
          descuento_cxc?: number | null
          destino?: string | null
          eliminado_en?: string | null
          eliminado_por?: string | null
          estado?: Database["public"]["Enums"]["transporte_estado"]
          eta?: string | null
          expediente_id?: string | null
          factura_costo_fecha?: string | null
          factura_costo_numero?: string | null
          factura_ecf_id?: string | null
          factura_fecha?: string | null
          factura_numero?: string | null
          fecha_salida?: string | null
          flete_moneda?: Database["public"]["Enums"]["moneda"] | null
          flete_monto?: number | null
          id?: string
          ingreso_facturado?: number | null
          numero_control_pago?: string | null
          numero_viaje?: string
          observaciones?: string | null
          origen?: string | null
          pago_estado?:
            | Database["public"]["Enums"]["transporte_pago_estado"]
            | null
          pago_referencia?: string | null
          placa_contenedor?: string | null
          porcentaje_margen?: number | null
          precio_viaje?: number | null
          solicitud_pago_id?: string | null
          tipo?: Database["public"]["Enums"]["transporte_tipo"] | null
          tipo_servicio_venta?: string | null
          transportista?: string | null
          transportista_rnc?: string | null
          transportista_telefono?: string | null
          updated_at?: string
          venta_moneda?: string | null
          venta_monto?: number | null
          venta_numero_factura?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transportes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "transportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "transportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "transportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "transportes_factura_ecf_id_fkey"
            columns: ["factura_ecf_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transportes_factura_ecf_id_fkey"
            columns: ["factura_ecf_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transportes_solicitud_pago_id_fkey"
            columns: ["solicitud_pago_id"]
            isOneToOne: false
            referencedRelation: "solicitudes_pago_transporte"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_cuotas_estudiante: {
        Row: {
          descripcion: string | null
          estado: Database["public"]["Enums"]["cuota_estado"] | null
          fecha_pagada: string | null
          fecha_vencimiento: string | null
          id: string | null
          inscripcion_id: string | null
          monto: number | null
          monto_pagado: number | null
          numero_cuota: number | null
        }
        ComputedFields: never
        Insert: {
          descripcion?: string | null
          estado?: Database["public"]["Enums"]["cuota_estado"] | null
          fecha_pagada?: string | null
          fecha_vencimiento?: string | null
          id?: string | null
          inscripcion_id?: string | null
          monto?: number | null
          monto_pagado?: number | null
          numero_cuota?: number | null
        }
        Update: {
          descripcion?: string | null
          estado?: Database["public"]["Enums"]["cuota_estado"] | null
          fecha_pagada?: string | null
          fecha_vencimiento?: string | null
          id?: string | null
          inscripcion_id?: string | null
          monto?: number | null
          monto_pagado?: number | null
          numero_cuota?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inscripcion_cuotas_inscripcion_id_fkey"
            columns: ["inscripcion_id"]
            isOneToOne: false
            referencedRelation: "inscripciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripcion_cuotas_inscripcion_id_fkey"
            columns: ["inscripcion_id"]
            isOneToOne: false
            referencedRelation: "v_inscripciones_estudiante"
            referencedColumns: ["id"]
          },
        ]
      }
      v_dashboard_financiero_ingresos: {
        Row: {
          a_mano: boolean | null
          ajuste: string | null
          cliente_id: string | null
          fecha: string | null
          id: string | null
          monto: number | null
          monto_registrado: number | null
          numero: string | null
          origen: string | null
          precio: number | null
          viajes: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_expedientes_cliente: {
        Row: {
          bl_awb: string | null
          cliente_id: string | null
          created_at: string | null
          descripcion_mercancia: string | null
          estado: Database["public"]["Enums"]["expediente_estado"] | null
          fecha_compromiso: string | null
          fecha_despachado: string | null
          fecha_en_transito: string | null
          fecha_entregado: string | null
          fecha_facturado: string | null
          fecha_llegada_real: string | null
          fecha_presentado: string | null
          fecha_recibido: string | null
          fecha_verificado: string | null
          id: string | null
          numero: string | null
          numero_dua: string | null
          numero_vuce: string | null
          numeros_contenedores: string | null
          pais_origen: string | null
          peso_neto: number | null
          puerto_arribo: string | null
          suplidor: string | null
        }
        ComputedFields: never
        Insert: {
          bl_awb?: string | null
          cliente_id?: string | null
          created_at?: string | null
          descripcion_mercancia?: string | null
          estado?: Database["public"]["Enums"]["expediente_estado"] | null
          fecha_compromiso?: string | null
          fecha_despachado?: string | null
          fecha_en_transito?: string | null
          fecha_entregado?: string | null
          fecha_facturado?: string | null
          fecha_llegada_real?: string | null
          fecha_presentado?: string | null
          fecha_recibido?: string | null
          fecha_verificado?: string | null
          id?: string | null
          numero?: string | null
          numero_dua?: string | null
          numero_vuce?: string | null
          numeros_contenedores?: string | null
          pais_origen?: string | null
          peso_neto?: number | null
          puerto_arribo?: string | null
          suplidor?: string | null
        }
        Update: {
          bl_awb?: string | null
          cliente_id?: string | null
          created_at?: string | null
          descripcion_mercancia?: string | null
          estado?: Database["public"]["Enums"]["expediente_estado"] | null
          fecha_compromiso?: string | null
          fecha_despachado?: string | null
          fecha_en_transito?: string | null
          fecha_entregado?: string | null
          fecha_facturado?: string | null
          fecha_llegada_real?: string | null
          fecha_presentado?: string | null
          fecha_recibido?: string | null
          fecha_verificado?: string | null
          id?: string | null
          numero?: string | null
          numero_dua?: string | null
          numero_vuce?: string | null
          numeros_contenedores?: string | null
          pais_origen?: string | null
          peso_neto?: number | null
          puerto_arribo?: string | null
          suplidor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expedientes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      v_facturas_cliente: {
        Row: {
          encf: string | null
          expediente_id: string | null
          fecha_emision: string | null
          id: string | null
          monto_total: number | null
          pdf_url: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_inscripciones_estudiante: {
        Row: {
          created_at: string | null
          estado: Database["public"]["Enums"]["inscripcion_estado"] | null
          estudiante_id: string | null
          fecha_inscripcion: string | null
          id: string | null
          monto_pagado: number | null
          monto_total: number | null
          programa_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          estado?: Database["public"]["Enums"]["inscripcion_estado"] | null
          estudiante_id?: string | null
          fecha_inscripcion?: string | null
          id?: string | null
          monto_pagado?: number | null
          monto_total?: number | null
          programa_id?: string | null
        }
        Update: {
          created_at?: string | null
          estado?: Database["public"]["Enums"]["inscripcion_estado"] | null
          estudiante_id?: string | null
          fecha_inscripcion?: string | null
          id?: string | null
          monto_pagado?: number | null
          monto_total?: number | null
          programa_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inscripciones_estudiante_id_fkey"
            columns: ["estudiante_id"]
            isOneToOne: false
            referencedRelation: "estudiantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripciones_programa_id_fkey"
            columns: ["programa_id"]
            isOneToOne: false
            referencedRelation: "programas_academia"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inscripciones_programa_id_fkey"
            columns: ["programa_id"]
            isOneToOne: false
            referencedRelation: "v_programas_estudiante"
            referencedColumns: ["id"]
          },
        ]
      }
      v_mercancia_cliente: {
        Row: {
          cantidad: number | null
          detalle_producto: string | null
          expediente_id: string | null
          id: string | null
          item_no: number | null
          peso: number | null
          unidad_medida: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad?: number | null
          detalle_producto?: string | null
          expediente_id?: string | null
          id?: string | null
          item_no?: number | null
          peso?: number | null
          unidad_medida?: string | null
        }
        Update: {
          cantidad?: number | null
          detalle_producto?: string | null
          expediente_id?: string | null
          id?: string | null
          item_no?: number | null
          peso?: number | null
          unidad_medida?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mercancia_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mercancia_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mercancia_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "mercancia_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "mercancia_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "mercancia_items_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      v_pagos_cliente: {
        Row: {
          expediente_id: string | null
          factura_id: string | null
          fecha_pago: string | null
          id: string | null
          monto: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "cxc_pagos_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "facturas_ecf"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cxc_pagos_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["id"]
          },
        ]
      }
      v_permisos_cliente: {
        Row: {
          estado: Database["public"]["Enums"]["permiso_estado"] | null
          expediente_id: string | null
          fecha_emision: string | null
          fecha_solicitud: string | null
          fecha_vencimiento: string | null
          id: string | null
          numero: string | null
          tipo: Database["public"]["Enums"]["permiso_tipo"] | null
        }
        ComputedFields: never
        Insert: {
          estado?: Database["public"]["Enums"]["permiso_estado"] | null
          expediente_id?: string | null
          fecha_emision?: string | null
          fecha_solicitud?: string | null
          fecha_vencimiento?: string | null
          id?: string | null
          numero?: string | null
          tipo?: Database["public"]["Enums"]["permiso_tipo"] | null
        }
        Update: {
          estado?: Database["public"]["Enums"]["permiso_estado"] | null
          expediente_id?: string | null
          fecha_emision?: string | null
          fecha_solicitud?: string | null
          fecha_vencimiento?: string | null
          id?: string | null
          numero?: string | null
          tipo?: Database["public"]["Enums"]["permiso_tipo"] | null
        }
        Relationships: [
          {
            foreignKeyName: "permisos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "permisos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "permisos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "permisos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "permisos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "permisos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      v_programas_estudiante: {
        Row: {
          cantidad_encuentros: number | null
          certificacion: string | null
          descripcion: string | null
          dirigido_a: string | null
          duracion_horas: number | null
          enlace_classroom: string | null
          estado: Database["public"]["Enums"]["programa_estado"] | null
          fecha_fin: string | null
          fecha_inicio: string | null
          horas_por_encuentro: number | null
          id: string | null
          metodologia: Json | null
          modalidad: string | null
          nombre: string | null
          temario: Json | null
          tipo: Database["public"]["Enums"]["programa_tipo"] | null
        }
        ComputedFields: never
        Insert: {
          cantidad_encuentros?: number | null
          certificacion?: string | null
          descripcion?: string | null
          dirigido_a?: string | null
          duracion_horas?: number | null
          enlace_classroom?: string | null
          estado?: Database["public"]["Enums"]["programa_estado"] | null
          fecha_fin?: string | null
          fecha_inicio?: string | null
          horas_por_encuentro?: number | null
          id?: string | null
          metodologia?: Json | null
          modalidad?: string | null
          nombre?: string | null
          temario?: Json | null
          tipo?: Database["public"]["Enums"]["programa_tipo"] | null
        }
        Update: {
          cantidad_encuentros?: number | null
          certificacion?: string | null
          descripcion?: string | null
          dirigido_a?: string | null
          duracion_horas?: number | null
          enlace_classroom?: string | null
          estado?: Database["public"]["Enums"]["programa_estado"] | null
          fecha_fin?: string | null
          fecha_inicio?: string | null
          horas_por_encuentro?: number | null
          id?: string | null
          metodologia?: Json | null
          modalidad?: string | null
          nombre?: string | null
          temario?: Json | null
          tipo?: Database["public"]["Enums"]["programa_tipo"] | null
        }
        Relationships: []
      }
      v_rentabilidad_expediente: {
        Row: {
          cliente_id: string | null
          estado: Database["public"]["Enums"]["expediente_estado"] | null
          expediente_id: string | null
          margen_pct: number | null
          margen_real: number | null
          numero: string | null
          total_costos_reales: number | null
          total_costos_usd: number | null
          total_facturado: number | null
          total_gastos: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "expedientes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      v_rentabilidad_expediente_transporte: {
        Row: {
          cliente_id: string | null
          estado: Database["public"]["Enums"]["expediente_estado"] | null
          expediente_id: string | null
          ingreso_cedido: number | null
          ingreso_total: number | null
          ingreso_transporte: number | null
          margen_pct: number | null
          margen_real: number | null
          margen_sin_transporte: number | null
          numero: string | null
          total_costos_reales: number | null
          total_costos_usd: number | null
          total_facturado: number | null
          total_gastos: number | null
          transportes_compartidos: Json | null
          transportes_via: Json | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "expedientes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      v_transporte_viajes_facturados: {
        Row: {
          cantidad_viajes: number | null
          cerrado_en: string | null
          cierre_id: string | null
          cierre_motivo: string | null
          estado: string | null
          expediente_id: string | null
          facturado_transporte: number | null
          numero_viaje: string | null
          precio_viaje: number | null
          total_pedido: number | null
          transporte_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "transportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expedientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_expedientes_cliente"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_facturas_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "transportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_pagos_cliente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "transportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente"
            referencedColumns: ["expediente_id"]
          },
          {
            foreignKeyName: "transportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "v_rentabilidad_expediente_transporte"
            referencedColumns: ["expediente_id"]
          },
        ]
      }
      vista_registro_diario: {
        Row: {
          beneficiario: string | null
          categoria: string | null
          concepto: string | null
          conciliado: boolean | null
          descuento_cxc: number | null
          diferencia_banco: number | null
          estado: string | null
          fecha: string | null
          fecha_banco: string | null
          id: string | null
          monto: number | null
          motivo_diferencia: string | null
          movimiento_id: string | null
          neto: number | null
          origen: string | null
          origen_tipo: string | null
          referencia: string | null
          referencia_bancaria: string | null
          retroactiva: boolean | null
          secuencia: string | null
          solicitud_id: string | null
          tf_excel: boolean | null
          tf_retroactivo: boolean | null
        }
        ComputedFields: never
        Relationships: []
      }
      vista_tf_sin_uso: {
        Row: {
          actualizado_por: string | null
          nota: string | null
          reutilizable: boolean | null
          secuencia: string | null
          transportes_que_lo_mencionan: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      agregar_factura_transporte: {
        Args: {
          _detalle: string
          _factura_id: string
          _numero: string
          _transporte_id: string
        }
        Returns: boolean
      }
      aplicar_autocompletado_operativo: {
        Args: {
          p_campos: Json
          p_documento: string
          p_estado: string
          p_expediente: string
          p_lectura: Json
          p_origen: string
        }
        Returns: Json
      }
      aplicar_hito_automatico: {
        Args: {
          p_codigo: string
          p_detalle: Json
          p_expediente: string
          p_fecha: string
          p_origen: string
          p_recalcular: boolean
          p_ref: string
        }
        Returns: boolean
      }
      aplicar_hito_despacho_siga: {
        Args: {
          p_detalle: Json
          p_expediente: string
          p_fecha: string
          p_ref: string
        }
        Returns: string[]
      }
      aplicar_lote_cierre: { Args: { p_items: Json }; Returns: string }
      aplicar_lote_hitos_retroactivos: {
        Args: { p_codigos?: string[]; p_excluir?: string[] }
        Returns: string
      }
      aplicar_seguimiento_siga: {
        Args: {
          p_campos: Json
          p_documento: string
          p_estado: string
          p_expediente: string
          p_lectura: Json
          p_origen: string
          p_procesos: Json
        }
        Returns: Json
      }
      aprender_cuenta_beneficiario: {
        Args: { p_beneficiario: string; p_descripcion: string; p_tipo: string }
        Returns: undefined
      }
      aprobar_confirmacion_correo: {
        Args: {
          p_asunto: string
          p_cc: string
          p_cuerpo: string
          p_id: string
          p_para: string
        }
        Returns: string
      }
      archivo_conservar: {
        Args: { _motivo?: string; _ruta: string }
        Returns: string
      }
      archivo_quitar_conservado: { Args: { _id: string }; Returns: undefined }
      archivos_enviar_papelera: {
        Args: { _motivo?: string; _rutas: string[] }
        Returns: Json
      }
      archivos_purgar_papelera: { Args: { _ids: string[] }; Returns: Json }
      archivos_restaurar_papelera: { Args: { _ids: string[] }; Returns: number }
      archivos_sin_uso: {
        Args: Record<PropertyKey, never>
        Returns: {
          expediente_numero: string
          mime: string
          storage_path: string
          subido_en: string
          tamano: number
        }[]
      }
      buscar_expedientes_por_bl: {
        Args: { p_bl: string }
        Returns: {
          id: string
          numero: string
        }[]
      }
      buscar_expedientes_por_vuce: {
        Args: { p_vuce: string }
        Returns: {
          id: string
          numero: string
        }[]
      }
      buscar_normativa: {
        Args: { p_embedding: string; p_limite?: number }
        Returns: {
          articulo: string
          contenido: string
          documento_id: string
          estado_vigencia: string
          fecha_emision: string
          fragmento_id: string
          fuente_url: string
          numero: string
          pagina_fin: number
          pagina_inicio: number
          similitud: number
          tipo: string
          titulo: string
        }[]
      }
      buscar_novedades: {
        Args: { p_embedding: string; p_limite?: number }
        Returns: {
          categoria: string
          fecha_captura: string
          fecha_publicacion: string
          fuente_nombre: string
          impacto: string
          relevancia: string
          resumen: string
          sectores: string[]
          similitud: number
          titulo: string
          url: string
        }[]
      }
      calc_itbis_periodo: { Args: { _periodo: string }; Returns: Json }
      calcular_interes_prestamo_tercero: {
        Args: { _fecha_prestamo: string; _monto: number; _tasa_pct: number }
        Returns: number
      }
      calcular_vacaciones_acumuladas: {
        Args: { _fecha_ingreso: string }
        Returns: number
      }
      calcular_vacaciones_vigentes: {
        Args: { _dias_tomados_ultimo_anio: number; _fecha_ingreso: string }
        Returns: number
      }
      completar_expediente: {
        Args: { p_id: string; p_motivo?: string; p_snapshot?: Json }
        Returns: Json
      }
      completar_hito_documentos_correo: {
        Args: { p_expediente: string; p_solicitud: string }
        Returns: boolean
      }
      conciliar_automatico_importacion: {
        Args: {
          p_archivo?: string
          p_items: Json
          p_origen?: string
          p_previsto?: Json
          p_revision?: Json
          p_simular?: boolean
        }
        Returns: Json
      }
      conciliar_exactas_lote: {
        Args: { p_asignar_tf?: boolean; p_pares: Json; p_tf_previstos?: Json }
        Returns: Json
      }
      conciliar_movimiento_diario: {
        Args: { p_entradas: Json; p_motivo?: string; p_movimiento: string }
        Returns: Json
      }
      convertir_correo_cotizacion: {
        Args: {
          p_cliente_id?: string
          p_cotizacion_id?: string
          p_recordar_empresa?: string
          p_solicitud_id: string
        }
        Returns: string
      }
      corregir_cliente_expediente: {
        Args: {
          p_cliente_id: string
          p_expediente_id: string
          p_motivo: string
        }
        Returns: Json
      }
      correo_original_solicitud: {
        Args: { p_solicitud: string }
        Returns: {
          correo_id: string
          fecha: string
        }[]
      }
      crear_entrada_diario_desde_banco: {
        Args: {
          p_beneficiario: string
          p_categoria: string
          p_concepto: string
          p_fecha: string
          p_movimiento: string
          p_tf_previsto?: string
        }
        Returns: Json
      }
      crear_entradas_diario_lote: {
        Args: {
          p_beneficiario: string
          p_beneficiarios?: Json
          p_categoria: string
          p_concepto: string
          p_movimientos: string[]
          p_tf_previstos?: string[]
        }
        Returns: Json
      }
      crear_solicitud_correo_sin_duplicado: {
        Args: { p_solicitud: Json }
        Returns: string
      }
      dependencias_corregir_cliente: {
        Args: { p_expediente_id: string }
        Returns: Json
      }
      deshacer_autocompletado_lote: { Args: { p_lote: string }; Returns: Json }
      deshacer_conciliacion_banco: {
        Args: {
          p_anular_creada?: boolean
          p_motivo?: string
          p_movimiento: string
        }
        Returns: Json
      }
      deshacer_lote_automatico: {
        Args: { p_lote: string; p_motivo?: string }
        Returns: Json
      }
      deshacer_lote_cierre: { Args: { p_lote: string }; Returns: number }
      deshacer_lote_conciliacion: { Args: { p_lote: string }; Returns: number }
      deshacer_lote_hitos: { Args: { p_lote: string }; Returns: Json }
      deshacer_lote_no_aplica: { Args: { p_lote: string }; Returns: number }
      documento_cambiar_tipo: {
        Args: {
          _codigo_siga?: string
          _documento_id: string
          _motivo?: string
          _tipo: string
        }
        Returns: undefined
      }
      documento_enviar_papelera: {
        Args: { _documento_id: string; _motivo?: string }
        Returns: string
      }
      documento_nombre_archivo: { Args: { _path: string }; Returns: string }
      documento_purgar_papelera: {
        Args: { _papelera_id: string }
        Returns: string[]
      }
      documento_restaurar_papelera: {
        Args: { _papelera_id: string }
        Returns: string
      }
      estado_presupuesto_ia: {
        Args: Record<PropertyKey, never>
        Returns: {
          correos_cola_causa: string
          correos_en_cola: number
          creditos_agotados_at: string
          creditos_agotados_mensaje: string
          funciones_sobre_limite: Json
          gastado_mes: number
          presupuesto: number
          restante_pct: number
        }[]
      }
      expediente_docs_core_faltantes: { Args: { _id: string }; Returns: string }
      expirar_cotizaciones_vencidas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      fecha_dia_sd: { Args: { p_fecha: string }; Returns: string }
      fusionar_adjuntos_correo: {
        Args: { p_anterior: Json; p_nuevo: Json }
        Returns: Json
      }
      fusionar_datos_correo: {
        Args: { p_anterior: Json; p_nuevo: Json }
        Returns: Json
      }
      gasto_ia_desde: {
        Args: { p_desde: string; p_funcion: string }
        Returns: number
      }
      gastos_papelera_lote: {
        Args: {
          p_accion: string
          p_aviso?: boolean
          p_confirmacion?: string
          p_ids: string[]
        }
        Returns: number
      }
      guardar_cargos_adicionales_factura: {
        Args: { p_cargos: Json; p_factura: string }
        Returns: Json
      }
      guardar_facturas_transporte: {
        Args: {
          _anteriores: string[]
          _facturas: string[]
          _transporte_id: string
        }
        Returns: boolean
      }
      guardar_lineas_ecf: {
        Args: { p_factura: string; p_lineas: Json; p_por_linea: boolean }
        Returns: undefined
      }
      guardar_solicitud_correo_pendiente: {
        Args: { p_solicitud: Json }
        Returns: Json
      }
      guardar_vinculos_factura_ecf: {
        Args: { p_asignaciones: Json; p_factura: string; p_tipos: Json }
        Returns: Json
      }
      hechos_cierre_expedientes: {
        Args: { p_ids: string[] }
        Returns: {
          expediente_id: string
          hechos: Json
        }[]
      }
      hitos_documentos_correo_pendientes: {
        Args: Record<PropertyKey, never>
        Returns: {
          correo_id: string
          expediente_id: string
          fecha_correo: string
          numero: string
          solicitud_id: string
        }[]
      }
      hitos_retroactivos_candidatos: {
        Args: Record<PropertyKey, never>
        Returns: {
          correo_id: string
          detalle: Json
          estado_expediente: string
          evento_fecha: string
          expediente_id: string
          fecha: string
          fecha_programada: string
          hito_codigo: string
          hito_id: string
          numero: string
          origen: string
          ref_id: string
          solicitud_id: string
        }[]
      }
      immutable_unaccent: { Args: { "": string }; Returns: string }
      importar_capitulo_notas: { Args: { _filas: Json }; Returns: Json }
      importar_catalogo_arancelario: { Args: { _filas: Json }; Returns: Json }
      importe_ecf_transporte: {
        Args: { p_factura: string; p_transporte: string }
        Returns: number
      }
      incrementar_numero_expediente: {
        Args: { p_numero: string }
        Returns: string
      }
      listar_encargados_logistica: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          nombre: string
        }[]
      }
      listar_vendedores: {
        Args: Record<PropertyKey, never>
        Returns: {
          nombre: string
          user_id: string
        }[]
      }
      marcar_movimiento_banco: {
        Args: {
          p_motivo?: string
          p_movimiento: string
          p_tipo: string
          p_vinculado?: string
        }
        Returns: undefined
      }
      marcar_no_aplica_lote: {
        Args: { p_hasta: string; p_movimientos: string[] }
        Returns: Json
      }
      marcar_password_cambiada_cliente: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      marcar_password_cambiada_estudiante: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      normativa_guardar_embeddings: { Args: { p_lote: Json }; Returns: number }
      novedad_documento_clave: { Args: { p_url: string }; Returns: string }
      novedad_url_clave: { Args: { p_url: string }; Returns: string }
      novedades_token_valido: { Args: { p_token: string }; Returns: boolean }
      novedades_tomar_lock: { Args: { p_minutos?: number }; Returns: boolean }
      paquete_archivo_retirable: {
        Args: { _expediente_id: string; _ruta: string }
        Returns: boolean
      }
      paquete_enviar_papelera: {
        Args: { _expediente_id: string; _rutas: string[] }
        Returns: number
      }
      paquete_marcar_enviado: {
        Args: { _documento_id: string; _enviado: boolean }
        Returns: undefined
      }
      pendientes_cierre_desde_hechos: {
        Args: { h: Json; p_omitir_checklist?: boolean }
        Returns: string[]
      }
      precargar_cuentas_banco: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      previsualizar_tf: { Args: { p_cantidad: number }; Returns: string[] }
      previsualizar_tf_exactas: { Args: { p_entradas: Json }; Returns: Json }
      reabrir_expediente: {
        Args: { p_id: string; p_motivo: string }
        Returns: undefined
      }
      recalcular_hito_factura_venta: {
        Args: { p_expediente: string }
        Returns: boolean
      }
      recalcular_hito_permiso_vuce: {
        Args: { p_expediente: string }
        Returns: boolean
      }
      reemplazar_servicio_aduanero: {
        Args: { _expediente_id: string; _filas: Json }
        Returns: number
      }
      referencia_expediente_anterior: {
        Args: { p_numero: string }
        Returns: string
      }
      registrar_intento_correo: { Args: { p: Json }; Returns: Json }
      reservar_documento_combinado: {
        Args: { p_id?: string }
        Returns: {
          bloqueado_hasta: string | null
          created_at: string
          documento_id: string | null
          error: string | null
          estado: string
          expediente_id: string | null
          id: string
          intentos: number
          motivo: string
          nombre: string
          paginas: number | null
          procesado_en: string | null
          resultado: NonNullable<Json>
          solicitud_id: string | null
          storage_path: string
        }[]
        SetofOptions: {
          from: "*"
          to: "correo_documentos_combinados"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      resumen_consumo_ia: {
        Args: { p_desde: string; p_hasta: string }
        Returns: {
          costo: number
          dia: string
          funcion: string
          llamadas: number
          modelo: string
          reutilizadas: number
          tokens_entrada: number
          tokens_salida: number
          via_texto: number
        }[]
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      siguiente_numero_expediente: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      siguiente_numero_operacion: { Args: { p_tipo: string }; Returns: string }
      siguiente_tf: { Args: Record<PropertyKey, never>; Returns: string }
      soltar_turno_tarea: { Args: { p_nombre: string }; Returns: undefined }
      tf_nuevo_numero: { Args: Record<PropertyKey, never>; Returns: string }
      tomar_turno_tarea: {
        Args: { p_nombre: string; p_segundos: number }
        Returns: boolean
      }
      unaccent: { Args: { "": string }; Returns: string }
      validar_token_tarea: {
        Args: { p_nombre: string; p_token: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "operaciones"
        | "ejecutivo"
        | "agente_aduanal"
        | "documentacion"
        | "transporte"
        | "finanzas"
        | "contabilidad"
        | "academia"
        | "rrhh"
        | "vendedor"
        | "logistica"
      cotizacion_estado:
        | "solicitada"
        | "en_proceso"
        | "cotizada"
        | "aprobada"
        | "rechazada"
        | "expirada"
      cuota_estado: "pendiente" | "pagada" | "disputada"
      cxp_categoria:
        | "compras"
        | "transportes"
        | "servicios"
        | "miscelaneos"
        | "otros"
      cxp_estado: "pendiente" | "parcial" | "pagado" | "disputado"
      doc_estado:
        | "pendiente"
        | "recibido"
        | "observado"
        | "aprobado"
        | "vencido"
      documento_empleado_tipo:
        | "cedula"
        | "contrato_firmado"
        | "inscripcion_tss"
        | "curriculum"
        | "referencias"
        | "certificado_medico"
        | "otros"
      documento_legal_tipo:
        | "registro_mercantil"
        | "rnc_dgii"
        | "fianza_aduanal"
        | "licencia_agente_aduanas"
        | "acta_asamblea"
        | "certificado_digital_siga"
        | "registro_nombre_comercial_onapi"
        | "poliza_seguro"
        | "otro"
      empleado_estado: "activo" | "inactivo" | "baja"
      etapa_estado: "pendiente" | "en_curso" | "completada" | "bloqueada"
      expediente_estado:
        | "digitar"
        | "en_transito"
        | "manifestado"
        | "presentar"
        | "verificar"
        | "facturar"
        | "despachado"
        | "entregado"
        | "completado"
      gasto_categoria:
        | "nomina"
        | "gastos_menores_ncf"
        | "gastos_financieros_ncf"
        | "pago_transportes_ncf"
        | "compras_ncf"
        | "otros"
      hito_estado: "pendiente" | "en_curso" | "completado" | "no_aplica"
      incidencia_estado: "abierta" | "en_gestion" | "resuelta" | "cerrada"
      incidencia_severidad: "baja" | "media" | "alta" | "critica"
      inscripcion_estado:
        | "inscrito"
        | "en_curso"
        | "completado"
        | "retirado"
        | "cancelado"
      moneda: "USD" | "DOP" | "EUR"
      orden_estado:
        | "abierta"
        | "en_transito"
        | "declarada"
        | "impuestos_pagados"
        | "despachada"
        | "entregada"
      permiso_estado:
        | "solicitado"
        | "en_tramite"
        | "aprobado"
        | "rechazado"
        | "vencido"
        | "pendiente_pago"
      permiso_tipo:
        | "sanitario"
        | "fitosanitario"
        | "indocal"
        | "ambiental"
        | "agricola"
        | "zoosanitario"
        | "ministerio_salud"
        | "otro"
      prestamo_estado: "activo" | "pagado" | "cancelado"
      prestamo_tercero_estado: "activo" | "pagado" | "cancelado"
      prioridad: "baja" | "media" | "alta" | "urgente"
      programa_estado:
        | "planificado"
        | "activo"
        | "en_curso"
        | "finalizado"
        | "cancelado"
      programa_tipo: "diplomado" | "curso" | "taller"
      solicitud_estado:
        | "recibida"
        | "en_revision"
        | "aprobada"
        | "rechazada"
        | "convertida"
      tipo_contrato:
        | "indefinido"
        | "tiempo_determinado"
        | "por_cierta_obra"
        | "entrenamiento"
      transporte_estado:
        | "programado"
        | "en_transito"
        | "entregado"
        | "retrasado"
        | "facturado"
      transporte_pago_estado: "pendiente" | "parcial" | "pagado"
      transporte_tipo: "maritimo" | "aereo" | "terrestre"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "operaciones",
        "ejecutivo",
        "agente_aduanal",
        "documentacion",
        "transporte",
        "finanzas",
        "contabilidad",
        "academia",
        "rrhh",
        "vendedor",
        "logistica",
      ],
      cotizacion_estado: [
        "solicitada",
        "en_proceso",
        "cotizada",
        "aprobada",
        "rechazada",
        "expirada",
      ],
      cuota_estado: ["pendiente", "pagada", "disputada"],
      cxp_categoria: [
        "compras",
        "transportes",
        "servicios",
        "miscelaneos",
        "otros",
      ],
      cxp_estado: ["pendiente", "parcial", "pagado", "disputado"],
      doc_estado: ["pendiente", "recibido", "observado", "aprobado", "vencido"],
      documento_empleado_tipo: [
        "cedula",
        "contrato_firmado",
        "inscripcion_tss",
        "curriculum",
        "referencias",
        "certificado_medico",
        "otros",
      ],
      documento_legal_tipo: [
        "registro_mercantil",
        "rnc_dgii",
        "fianza_aduanal",
        "licencia_agente_aduanas",
        "acta_asamblea",
        "certificado_digital_siga",
        "registro_nombre_comercial_onapi",
        "poliza_seguro",
        "otro",
      ],
      empleado_estado: ["activo", "inactivo", "baja"],
      etapa_estado: ["pendiente", "en_curso", "completada", "bloqueada"],
      expediente_estado: [
        "digitar",
        "en_transito",
        "manifestado",
        "presentar",
        "verificar",
        "facturar",
        "despachado",
        "entregado",
        "completado",
      ],
      gasto_categoria: [
        "nomina",
        "gastos_menores_ncf",
        "gastos_financieros_ncf",
        "pago_transportes_ncf",
        "compras_ncf",
        "otros",
      ],
      hito_estado: ["pendiente", "en_curso", "completado", "no_aplica"],
      incidencia_estado: ["abierta", "en_gestion", "resuelta", "cerrada"],
      incidencia_severidad: ["baja", "media", "alta", "critica"],
      inscripcion_estado: [
        "inscrito",
        "en_curso",
        "completado",
        "retirado",
        "cancelado",
      ],
      moneda: ["USD", "DOP", "EUR"],
      orden_estado: [
        "abierta",
        "en_transito",
        "declarada",
        "impuestos_pagados",
        "despachada",
        "entregada",
      ],
      permiso_estado: [
        "solicitado",
        "en_tramite",
        "aprobado",
        "rechazado",
        "vencido",
        "pendiente_pago",
      ],
      permiso_tipo: [
        "sanitario",
        "fitosanitario",
        "indocal",
        "ambiental",
        "agricola",
        "zoosanitario",
        "ministerio_salud",
        "otro",
      ],
      prestamo_estado: ["activo", "pagado", "cancelado"],
      prestamo_tercero_estado: ["activo", "pagado", "cancelado"],
      prioridad: ["baja", "media", "alta", "urgente"],
      programa_estado: [
        "planificado",
        "activo",
        "en_curso",
        "finalizado",
        "cancelado",
      ],
      programa_tipo: ["diplomado", "curso", "taller"],
      solicitud_estado: [
        "recibida",
        "en_revision",
        "aprobada",
        "rechazada",
        "convertida",
      ],
      tipo_contrato: [
        "indefinido",
        "tiempo_determinado",
        "por_cierta_obra",
        "entrenamiento",
      ],
      transporte_estado: [
        "programado",
        "en_transito",
        "entregado",
        "retrasado",
        "facturado",
      ],
      transporte_pago_estado: ["pendiente", "parcial", "pagado"],
      transporte_tipo: ["maritimo", "aereo", "terrestre"],
    },
  },
} as const
