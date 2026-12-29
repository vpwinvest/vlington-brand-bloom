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
      contact_submissions: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      erp_accounts: {
        Row: {
          active: boolean
          iban: string
          id: string
          name: string
          opening_balance: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          iban?: string
          id?: string
          name: string
          opening_balance?: number
        }
        Update: {
          active?: boolean
          iban?: string
          id?: string
          name?: string
          opening_balance?: number
        }
        Relationships: []
      }
      erp_audit: {
        Row: {
          action: string
          at: string
          changes: Json | null
          entity: string
          entity_id: string
          id: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          at?: string
          changes?: Json | null
          entity: string
          entity_id: string
          id?: never
          user_id?: string | null
        }
        Update: {
          action?: string
          at?: string
          changes?: Json | null
          entity?: string
          entity_id?: string
          id?: never
          user_id?: string | null
        }
        Relationships: []
      }
      erp_cost_centers: {
        Row: {
          active: boolean
          budget: number | null
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          budget?: number | null
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          budget?: number | null
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      erp_inbox: {
        Row: {
          attempts: number
          detail: string
          file_name: string
          file_path: string | null
          id: string
          message_key: string
          payment_id: string | null
          purchase_id: string | null
          received_at: string
          sale_id: string | null
          sender: string
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          detail?: string
          file_name?: string
          file_path?: string | null
          id?: string
          message_key: string
          payment_id?: string | null
          purchase_id?: string | null
          received_at?: string
          sale_id?: string | null
          sender?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          detail?: string
          file_name?: string
          file_path?: string | null
          id?: string
          message_key?: string
          payment_id?: string | null
          purchase_id?: string | null
          received_at?: string
          sale_id?: string | null
          sender?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "erp_inbox_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "erp_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_inbox_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "erp_v_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_inbox_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "erp_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_inbox_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "erp_v_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_inbox_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "erp_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_inbox_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "erp_v_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_invites: {
        Row: {
          code: string
          created_at: string
          email: string
          expires_at: string
          id: string
          role: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          role?: string
          used_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          role?: string
          used_at?: string | null
        }
        Relationships: []
      }
      erp_items: {
        Row: {
          active: boolean
          cost_price: number
          created_at: string
          id: string
          kind: string
          min_stock: number
          name: string
          sale_price: number
          sku: string
          unit: string
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cost_price?: number
          created_at?: string
          id?: string
          kind?: string
          min_stock?: number
          name: string
          sale_price?: number
          sku: string
          unit?: string
          vat_rate?: number
        }
        Update: {
          active?: boolean
          cost_price?: number
          created_at?: string
          id?: string
          kind?: string
          min_stock?: number
          name?: string
          sale_price?: number
          sku?: string
          unit?: string
          vat_rate?: number
        }
        Relationships: []
      }
      erp_members: {
        Row: {
          active: boolean
          created_at: string
          email: string
          name: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          name?: string
          role?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          name?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      erp_order_lines: {
        Row: {
          description: string
          id: string
          item_id: string | null
          net: number
          order_id: string
          position: number
          qty: number
          received: number
          unit_price: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          description: string
          id?: string
          item_id?: string | null
          net?: number
          order_id: string
          position: number
          qty: number
          received?: number
          unit_price?: number
          vat_rate?: number
        }
        Update: {
          description?: string
          id?: string
          item_id?: string | null
          net?: number
          order_id?: string
          position?: number
          qty?: number
          received?: number
          unit_price?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "erp_order_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "erp_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_order_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "erp_v_stock"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "erp_order_lines_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "erp_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_order_lines_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "erp_v_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_orders: {
        Row: {
          cost_center_id: string | null
          created_at: string
          date: string
          delivery_address: string
          expected_date: string | null
          id: string
          net: number
          notes: string
          number: string
          sent_at: string | null
          sent_to: string | null
          status: string
          supplier_id: string
          total: number
          vat: number
        }
        ComputedFields: never
        Insert: {
          cost_center_id?: string | null
          created_at?: string
          date?: string
          delivery_address?: string
          expected_date?: string | null
          id?: string
          net?: number
          notes?: string
          number: string
          sent_at?: string | null
          sent_to?: string | null
          status?: string
          supplier_id: string
          total?: number
          vat?: number
        }
        Update: {
          cost_center_id?: string | null
          created_at?: string
          date?: string
          delivery_address?: string
          expected_date?: string | null
          id?: string
          net?: number
          notes?: string
          number?: string
          sent_at?: string | null
          sent_to?: string | null
          status?: string
          supplier_id?: string
          total?: number
          vat?: number
        }
        Relationships: [
          {
            foreignKeyName: "erp_orders_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "erp_cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "erp_parties"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_parties: {
        Row: {
          active: boolean
          address: string
          created_at: string
          email: string
          iban: string
          id: string
          is_customer: boolean
          is_supplier: boolean
          name: string
          nif: string
          notes: string
          payment_days: number
          phone: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string
          created_at?: string
          email?: string
          iban?: string
          id?: string
          is_customer?: boolean
          is_supplier?: boolean
          name: string
          nif?: string
          notes?: string
          payment_days?: number
          phone?: string
        }
        Update: {
          active?: boolean
          address?: string
          created_at?: string
          email?: string
          iban?: string
          id?: string
          is_customer?: boolean
          is_supplier?: boolean
          name?: string
          nif?: string
          notes?: string
          payment_days?: number
          phone?: string
        }
        Relationships: []
      }
      erp_payment_allocations: {
        Row: {
          amount: number
          id: string
          payment_id: string
          purchase_id: string | null
          sale_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          id?: string
          payment_id: string
          purchase_id?: string | null
          sale_id?: string | null
        }
        Update: {
          amount?: number
          id?: string
          payment_id?: string
          purchase_id?: string | null
          sale_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "erp_payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "erp_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "erp_v_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_payment_allocations_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "erp_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_payment_allocations_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "erp_v_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_payment_allocations_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "erp_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_payment_allocations_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "erp_v_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_payments: {
        Row: {
          account_id: string | null
          amount: number
          cancelled: boolean
          created_at: string
          date: string
          direction: string
          id: string
          method: string
          party_id: string
          receipt_file: string | null
          receipt_number: string | null
          receipt_status: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount: number
          cancelled?: boolean
          created_at?: string
          date?: string
          direction: string
          id?: string
          method?: string
          party_id: string
          receipt_file?: string | null
          receipt_number?: string | null
          receipt_status?: string
          reference?: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          cancelled?: boolean
          created_at?: string
          date?: string
          direction?: string
          id?: string
          method?: string
          party_id?: string
          receipt_file?: string | null
          receipt_number?: string | null
          receipt_status?: string
          reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "erp_payments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "erp_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_payments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "erp_v_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_payments_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "erp_parties"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_purchase_lines: {
        Row: {
          description: string
          id: string
          item_id: string | null
          net: number
          position: number
          purchase_id: string
          qty: number
          unit_price: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          description: string
          id?: string
          item_id?: string | null
          net?: number
          position: number
          purchase_id: string
          qty?: number
          unit_price?: number
          vat_rate?: number
        }
        Update: {
          description?: string
          id?: string
          item_id?: string | null
          net?: number
          position?: number
          purchase_id?: string
          qty?: number
          unit_price?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "erp_purchase_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "erp_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_purchase_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "erp_v_stock"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "erp_purchase_lines_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "erp_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_purchase_lines_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "erp_v_purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_purchases: {
        Row: {
          atcud: string
          cost_center_id: string | null
          created_at: string
          doc_type: string
          due_date: string
          file_path: string | null
          id: string
          issue_date: string
          net: number
          notes: string
          number: string
          number_key: string | null
          reverse_charge: boolean
          source: string
          status: string
          supplier_id: string
          total: number
          vat: number
          warnings: string[]
          withholding: number
        }
        ComputedFields: never
        Insert: {
          atcud?: string
          cost_center_id?: string | null
          created_at?: string
          doc_type?: string
          due_date: string
          file_path?: string | null
          id?: string
          issue_date: string
          net: number
          notes?: string
          number: string
          number_key?: never
          reverse_charge?: boolean
          source?: string
          status?: string
          supplier_id: string
          total: number
          vat?: number
          warnings?: string[]
          withholding?: number
        }
        Update: {
          atcud?: string
          cost_center_id?: string | null
          created_at?: string
          doc_type?: string
          due_date?: string
          file_path?: string | null
          id?: string
          issue_date?: string
          net?: number
          notes?: string
          number?: string
          number_key?: never
          reverse_charge?: boolean
          source?: string
          status?: string
          supplier_id?: string
          total?: number
          vat?: number
          warnings?: string[]
          withholding?: number
        }
        Relationships: [
          {
            foreignKeyName: "erp_purchases_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "erp_cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_purchases_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "erp_parties"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_sale_lines: {
        Row: {
          description: string
          id: string
          item_id: string | null
          net: number
          position: number
          qty: number
          sale_id: string
          unit_price: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          description: string
          id?: string
          item_id?: string | null
          net: number
          position: number
          qty: number
          sale_id: string
          unit_price: number
          vat_rate?: number
        }
        Update: {
          description?: string
          id?: string
          item_id?: string | null
          net?: number
          position?: number
          qty?: number
          sale_id?: string
          unit_price?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "erp_sale_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "erp_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_sale_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "erp_v_stock"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "erp_sale_lines_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "erp_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_sale_lines_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "erp_v_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_sales: {
        Row: {
          atcud: string
          cost_center_id: string | null
          created_at: string
          customer_id: string
          doc_type: string
          due_date: string
          file_path: string | null
          id: string
          issue_date: string
          net: number
          notes: string
          number: string | null
          source: string
          status: string
          total: number
          vat: number
          vat_exemption: string
          warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          atcud?: string
          cost_center_id?: string | null
          created_at?: string
          customer_id: string
          doc_type?: string
          due_date?: string
          file_path?: string | null
          id?: string
          issue_date?: string
          net?: number
          notes?: string
          number?: string | null
          source?: string
          status?: string
          total?: number
          vat?: number
          vat_exemption?: string
          warehouse_id?: string | null
        }
        Update: {
          atcud?: string
          cost_center_id?: string | null
          created_at?: string
          customer_id?: string
          doc_type?: string
          due_date?: string
          file_path?: string | null
          id?: string
          issue_date?: string
          net?: number
          notes?: string
          number?: string | null
          source?: string
          status?: string
          total?: number
          vat?: number
          vat_exemption?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "erp_sales_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "erp_cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "erp_parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_sales_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "erp_warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_settings: {
        Row: {
          allowed_senders: string[]
          company_address: string
          company_email: string
          company_name: string
          company_nif: string
          id: number
          inbox_address: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed_senders?: string[]
          company_address?: string
          company_email?: string
          company_name?: string
          company_nif?: string
          id?: number
          inbox_address?: string
          updated_at?: string
        }
        Update: {
          allowed_senders?: string[]
          company_address?: string
          company_email?: string
          company_name?: string
          company_nif?: string
          id?: number
          inbox_address?: string
          updated_at?: string
        }
        Relationships: []
      }
      erp_stock_moves: {
        Row: {
          cost_center_id: string | null
          created_at: string
          date: string
          id: string
          item_id: string
          notes: string
          order_id: string | null
          purchase_id: string | null
          qty: number
          reason: string
          sale_id: string | null
          unit_cost: number | null
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          cost_center_id?: string | null
          created_at?: string
          date?: string
          id?: string
          item_id: string
          notes?: string
          order_id?: string | null
          purchase_id?: string | null
          qty: number
          reason: string
          sale_id?: string | null
          unit_cost?: number | null
          warehouse_id: string
        }
        Update: {
          cost_center_id?: string | null
          created_at?: string
          date?: string
          id?: string
          item_id?: string
          notes?: string
          order_id?: string | null
          purchase_id?: string | null
          qty?: number
          reason?: string
          sale_id?: string | null
          unit_cost?: number | null
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "erp_stock_moves_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "erp_cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "erp_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "erp_v_stock"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "erp_stock_moves_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "erp_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "erp_v_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "erp_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "erp_v_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "erp_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "erp_v_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "erp_warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_warehouses: {
        Row: {
          active: boolean
          address: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          address?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
    }
    Views: {
      erp_v_accounts: {
        Row: {
          active: boolean | null
          balance: number | null
          iban: string | null
          id: string | null
          name: string | null
          opening_balance: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          balance?: never
          iban?: string | null
          id?: string | null
          name?: string | null
          opening_balance?: number | null
        }
        Update: {
          active?: boolean | null
          balance?: never
          iban?: string | null
          id?: string | null
          name?: string | null
          opening_balance?: number | null
        }
        Relationships: []
      }
      erp_v_ledger: {
        Row: {
          created_at: string | null
          credit: number | null
          date: string | null
          debit: number | null
          doc: string | null
          id: string | null
          kind: string | null
          party_id: string | null
          side: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      erp_v_orders: {
        Row: {
          cost_center_id: string | null
          cost_center_name: string | null
          created_at: string | null
          date: string | null
          delivery_address: string | null
          expected_date: string | null
          id: string | null
          net: number | null
          notes: string | null
          number: string | null
          sent_at: string | null
          sent_to: string | null
          status: string | null
          supplier_email: string | null
          supplier_id: string | null
          supplier_name: string | null
          total: number | null
          vat: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "erp_orders_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "erp_cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "erp_parties"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_v_payments: {
        Row: {
          account_id: string | null
          account_name: string | null
          amount: number | null
          cancelled: boolean | null
          created_at: string | null
          date: string | null
          direction: string | null
          documents: string | null
          id: string | null
          method: string | null
          party_id: string | null
          party_name: string | null
          receipt_file: string | null
          receipt_number: string | null
          receipt_status: string | null
          reference: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "erp_payments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "erp_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_payments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "erp_v_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_payments_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "erp_parties"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_v_purchases: {
        Row: {
          atcud: string | null
          cost_center_id: string | null
          cost_center_name: string | null
          created_at: string | null
          doc_type: string | null
          due_date: string | null
          file_path: string | null
          id: string | null
          issue_date: string | null
          net: number | null
          notes: string | null
          number: string | null
          number_key: string | null
          open_amount: number | null
          reverse_charge: boolean | null
          signed_net: number | null
          signed_total: number | null
          signed_vat: number | null
          source: string | null
          status: string | null
          suggested_cost_center: string | null
          supplier_id: string | null
          supplier_name: string | null
          supplier_nif: string | null
          total: number | null
          vat: number | null
          warnings: string[] | null
          withholding: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "erp_purchases_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "erp_cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_purchases_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "erp_parties"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_v_sales: {
        Row: {
          atcud: string | null
          cost_center_id: string | null
          cost_center_name: string | null
          created_at: string | null
          customer_id: string | null
          customer_name: string | null
          customer_nif: string | null
          doc_type: string | null
          due_date: string | null
          file_path: string | null
          id: string | null
          issue_date: string | null
          net: number | null
          notes: string | null
          number: string | null
          open_amount: number | null
          signed_net: number | null
          signed_total: number | null
          signed_vat: number | null
          source: string | null
          status: string | null
          total: number | null
          vat: number | null
          vat_exemption: string | null
          warehouse_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "erp_sales_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "erp_cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "erp_parties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_sales_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "erp_warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_v_stock: {
        Row: {
          cost_price: number | null
          item_id: string | null
          min_stock: number | null
          name: string | null
          qty: number | null
          sku: string | null
          unit: string | null
          warehouse_id: string | null
          warehouse_name: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "erp_stock_moves_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "erp_warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      erp_v_stock_moves: {
        Row: {
          cost_center_id: string | null
          created_at: string | null
          date: string | null
          doc: string | null
          id: string | null
          item_id: string | null
          item_name: string | null
          notes: string | null
          order_id: string | null
          purchase_id: string | null
          qty: number | null
          reason: string | null
          sale_id: string | null
          unit: string | null
          unit_cost: number | null
          warehouse_id: string | null
          warehouse_name: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "erp_stock_moves_cost_center_id_fkey"
            columns: ["cost_center_id"]
            isOneToOne: false
            referencedRelation: "erp_cost_centers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "erp_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "erp_v_stock"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "erp_stock_moves_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "erp_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "erp_v_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "erp_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "erp_v_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "erp_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "erp_v_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "erp_stock_moves_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "erp_warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      erp_assert_write: { Args: Record<PropertyKey, never>; Returns: undefined }
      erp_can_write: { Args: Record<PropertyKey, never>; Returns: boolean }
      erp_cancel_payment: { Args: { p_id: string }; Returns: undefined }
      erp_cancel_purchase: { Args: { p_id: string }; Returns: undefined }
      erp_cancel_sale: { Args: { p_id: string }; Returns: undefined }
      erp_claim_invite: { Args: { p_code: string }; Returns: string }
      erp_classify_purchase: {
        Args: { p_account?: string; p_cost_center: string; p_id: string }
        Returns: undefined
      }
      erp_doc_key: { Args: { p: string }; Returns: string }
      erp_find_party: {
        Args: { p_name: string; p_nif: string; p_role: string }
        Returns: string
      }
      erp_ingest_purchase: { Args: { p: Json }; Returns: Json }
      erp_ingest_receipt: { Args: { p: Json }; Returns: Json }
      erp_ingest_sale: { Args: { p: Json }; Returns: Json }
      erp_mark_receipt_issued: {
        Args: { p_file?: string; p_id: string; p_number: string }
        Returns: undefined
      }
      erp_mark_sale_issued: {
        Args: {
          p_atcud?: string
          p_date?: string
          p_file?: string
          p_id: string
          p_number: string
        }
        Returns: undefined
      }
      erp_move_stock: { Args: { p: Json }; Returns: undefined }
      erp_pay: {
        Args: {
          p_account: string
          p_allocations: Json
          p_amount: number
          p_date: string
          p_direction: string
          p_method: string
          p_party: string
          p_receipt: string
          p_reference: string
        }
        Returns: string
      }
      erp_purchase_open: { Args: { p_id: string }; Returns: number }
      erp_receive_order: {
        Args: { p_id: string; p_lines: Json; p_warehouse: string }
        Returns: undefined
      }
      erp_register_payment: { Args: { p: Json }; Returns: string }
      erp_reverse_stock: {
        Args: { p_purchase: string; p_sale: string }
        Returns: undefined
      }
      erp_role: { Args: Record<PropertyKey, never>; Returns: string }
      erp_sale_open: { Args: { p_id: string }; Returns: number }
      erp_save_order: { Args: { p: Json }; Returns: string }
      erp_save_purchase: { Args: { p: Json }; Returns: string }
      erp_save_sale: { Args: { p: Json }; Returns: string }
      erp_set_order_status: {
        Args: { p_id: string; p_sent_to?: string; p_status: string }
        Returns: undefined
      }
      erp_set_payment_account: {
        Args: { p_account: string; p_id: string }
        Returns: undefined
      }
      erp_settle_purchase: {
        Args: { p_account: string; p_id: string }
        Returns: undefined
      }
      erp_sign: { Args: { p_type: string }; Returns: number }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
