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
      alloggiati_comuni: {
        Row: {
          codice: string
          created_at: string
          nome: string
          provincia: string
        }
        ComputedFields: never
        Insert: {
          codice: string
          created_at?: string
          nome: string
          provincia: string
        }
        Update: {
          codice?: string
          created_at?: string
          nome?: string
          provincia?: string
        }
        Relationships: []
      }
      alloggiati_exports: {
        Row: {
          created_at: string
          created_by: string | null
          error_detail: string | null
          export_date: string
          file_content: string | null
          guest_count: number
          id: string
          notes: string | null
          reservation_id: string | null
          response_xml: string | null
          sent_by: string | null
          success: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          error_detail?: string | null
          export_date?: string
          file_content?: string | null
          guest_count?: number
          id?: string
          notes?: string | null
          reservation_id?: string | null
          response_xml?: string | null
          sent_by?: string | null
          success?: boolean | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          error_detail?: string | null
          export_date?: string
          file_content?: string | null
          guest_count?: number
          id?: string
          notes?: string | null
          reservation_id?: string | null
          response_xml?: string | null
          sent_by?: string | null
          success?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "alloggiati_exports_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      alloggiati_stati: {
        Row: {
          codice: string
          created_at: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          codice: string
          created_at?: string
          nome: string
        }
        Update: {
          codice?: string
          created_at?: string
          nome?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      guests: {
        Row: {
          birth_country: string | null
          birth_date: string | null
          birth_place: string | null
          birth_province: string | null
          citizenship: string | null
          created_at: string
          document_back_url: string | null
          document_front_url: string | null
          document_issue_country: string | null
          document_issue_place: string | null
          document_number: string | null
          document_type: string | null
          email: string | null
          first_name: string
          gender: string | null
          id: string
          last_name: string
          notes: string | null
          phone: string | null
          residence_city: string | null
          residence_country: string | null
          residence_province: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          birth_country?: string | null
          birth_date?: string | null
          birth_place?: string | null
          birth_province?: string | null
          citizenship?: string | null
          created_at?: string
          document_back_url?: string | null
          document_front_url?: string | null
          document_issue_country?: string | null
          document_issue_place?: string | null
          document_number?: string | null
          document_type?: string | null
          email?: string | null
          first_name: string
          gender?: string | null
          id?: string
          last_name: string
          notes?: string | null
          phone?: string | null
          residence_city?: string | null
          residence_country?: string | null
          residence_province?: string | null
          updated_at?: string
        }
        Update: {
          birth_country?: string | null
          birth_date?: string | null
          birth_place?: string | null
          birth_province?: string | null
          citizenship?: string | null
          created_at?: string
          document_back_url?: string | null
          document_front_url?: string | null
          document_issue_country?: string | null
          document_issue_place?: string | null
          document_number?: string | null
          document_type?: string | null
          email?: string | null
          first_name?: string
          gender?: string | null
          id?: string
          last_name?: string
          notes?: string | null
          phone?: string | null
          residence_city?: string | null
          residence_country?: string | null
          residence_province?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      housekeeping_tasks: {
        Row: {
          assignee: string | null
          completed_at: string | null
          created_at: string
          id: string
          notes: string | null
          reservation_id: string | null
          room_id: string
          status: string
          task_date: string
          task_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          reservation_id?: string | null
          room_id: string
          status?: string
          task_date?: string
          task_type?: string
          updated_at?: string
        }
        Update: {
          assignee?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          reservation_id?: string | null
          room_id?: string
          status?: string
          task_date?: string
          task_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "housekeeping_tasks_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "housekeeping_tasks_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      ical_blocks: {
        Row: {
          check_in: string
          check_out: string
          created_at: string
          description: string | null
          external_uid: string
          feed_id: string
          id: string
          last_seen_at: string
          raw: string | null
          room_id: string
          summary: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          check_in: string
          check_out: string
          created_at?: string
          description?: string | null
          external_uid: string
          feed_id: string
          id?: string
          last_seen_at?: string
          raw?: string | null
          room_id: string
          summary?: string | null
          updated_at?: string
        }
        Update: {
          check_in?: string
          check_out?: string
          created_at?: string
          description?: string | null
          external_uid?: string
          feed_id?: string
          id?: string
          last_seen_at?: string
          raw?: string | null
          room_id?: string
          summary?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ical_blocks_feed_id_fkey"
            columns: ["feed_id"]
            isOneToOne: false
            referencedRelation: "ical_feeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ical_blocks_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      ical_feeds: {
        Row: {
          active: boolean
          created_at: string
          events_count: number
          id: string
          last_error: string | null
          last_status: string | null
          last_sync_at: string | null
          provider: string
          room_id: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          events_count?: number
          id?: string
          last_error?: string | null
          last_status?: string | null
          last_sync_at?: string | null
          provider: string
          room_id: string
          updated_at?: string
          url: string
        }
        Update: {
          active?: boolean
          created_at?: string
          events_count?: number
          id?: string
          last_error?: string | null
          last_status?: string | null
          last_sync_at?: string | null
          provider?: string
          room_id?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "ical_feeds_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      ical_sync_log: {
        Row: {
          conflicts_detected: number | null
          created_at: string
          events_added: number | null
          events_removed: number | null
          events_updated: number | null
          feed_id: string | null
          id: string
          message: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          conflicts_detected?: number | null
          created_at?: string
          events_added?: number | null
          events_removed?: number | null
          events_updated?: number | null
          feed_id?: string | null
          id?: string
          message?: string | null
          status: string
        }
        Update: {
          conflicts_detected?: number | null
          created_at?: string
          events_added?: number | null
          events_removed?: number | null
          events_updated?: number | null
          feed_id?: string | null
          id?: string
          message?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ical_sync_log_feed_id_fkey"
            columns: ["feed_id"]
            isOneToOne: false
            referencedRelation: "ical_feeds"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          method: string
          notes: string | null
          paid_at: string
          reservation_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          method?: string
          notes?: string | null
          paid_at?: string
          reservation_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          method?: string
          notes?: string | null
          paid_at?: string
          reservation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          role?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      property: {
        Row: {
          address: string | null
          alloggiati_struttura_id: string | null
          alloggiati_user: string | null
          cir_code: string | null
          city: string | null
          country: string | null
          created_at: string
          email: string | null
          fiscal_code: string | null
          id: string
          istat_code: string | null
          logo_document_url: string | null
          logo_url: string | null
          name: string
          phone: string | null
          postal_code: string | null
          province: string | null
          updated_at: string
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          alloggiati_struttura_id?: string | null
          alloggiati_user?: string | null
          cir_code?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          fiscal_code?: string | null
          id?: string
          istat_code?: string | null
          logo_document_url?: string | null
          logo_url?: string | null
          name: string
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          updated_at?: string
          vat_number?: string | null
        }
        Update: {
          address?: string | null
          alloggiati_struttura_id?: string | null
          alloggiati_user?: string | null
          cir_code?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          fiscal_code?: string | null
          id?: string
          istat_code?: string | null
          logo_document_url?: string | null
          logo_url?: string | null
          name?: string
          phone?: string | null
          postal_code?: string | null
          province?: string | null
          updated_at?: string
          vat_number?: string | null
        }
        Relationships: []
      }
      quotes: {
        Row: {
          adults: number
          check_in: string
          check_out: string
          children: number
          code: string
          converted_reservation_id: string | null
          created_at: string
          created_by: string | null
          discount: number
          guest_email: string | null
          guest_name: string
          guest_nationality: string | null
          guest_phone: string | null
          id: string
          language: string
          nights: number
          notes: string | null
          rate_per_night: number
          room_id: string | null
          sent_at: string | null
          status: string
          total_amount: number
          tourist_tax: number
          updated_at: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          adults?: number
          check_in: string
          check_out: string
          children?: number
          code: string
          converted_reservation_id?: string | null
          created_at?: string
          created_by?: string | null
          discount?: number
          guest_email?: string | null
          guest_name: string
          guest_nationality?: string | null
          guest_phone?: string | null
          id?: string
          language?: string
          nights?: number
          notes?: string | null
          rate_per_night?: number
          room_id?: string | null
          sent_at?: string | null
          status?: string
          total_amount?: number
          tourist_tax?: number
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          adults?: number
          check_in?: string
          check_out?: string
          children?: number
          code?: string
          converted_reservation_id?: string | null
          created_at?: string
          created_by?: string | null
          discount?: number
          guest_email?: string | null
          guest_name?: string
          guest_nationality?: string | null
          guest_phone?: string | null
          id?: string
          language?: string
          nights?: number
          notes?: string | null
          rate_per_night?: number
          room_id?: string | null
          sent_at?: string | null
          status?: string
          total_amount?: number
          tourist_tax?: number
          updated_at?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_converted_reservation_id_fkey"
            columns: ["converted_reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_plans: {
        Row: {
          created_at: string
          end_date: string
          guest_count_discounts: Json | null
          guest_count_pricing: Json | null
          guest_count_pricing_enabled: boolean | null
          guest_pricing: Json | null
          id: string
          min_stay: number | null
          name: string
          price: number
          room_id: string | null
          start_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          guest_count_discounts?: Json | null
          guest_count_pricing?: Json | null
          guest_count_pricing_enabled?: boolean | null
          guest_pricing?: Json | null
          id?: string
          min_stay?: number | null
          name: string
          price: number
          room_id?: string | null
          start_date: string
        }
        Update: {
          created_at?: string
          end_date?: string
          guest_count_discounts?: Json | null
          guest_count_pricing?: Json | null
          guest_count_pricing_enabled?: boolean | null
          guest_pricing?: Json | null
          id?: string
          min_stay?: number | null
          name?: string
          price?: number
          room_id?: string | null
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "rate_plans_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_guests: {
        Row: {
          alloggiati_sent: boolean
          alloggiati_sent_at: string | null
          arrived_at: string | null
          bed_occupant: boolean
          created_at: string
          guest_id: string
          guest_type: string
          id: string
          nights: number | null
          reservation_id: string
        }
        ComputedFields: never
        Insert: {
          alloggiati_sent?: boolean
          alloggiati_sent_at?: string | null
          arrived_at?: string | null
          bed_occupant?: boolean
          created_at?: string
          guest_id: string
          guest_type?: string
          id?: string
          nights?: number | null
          reservation_id: string
        }
        Update: {
          alloggiati_sent?: boolean
          alloggiati_sent_at?: string | null
          arrived_at?: string | null
          bed_occupant?: boolean
          created_at?: string
          guest_id?: string
          guest_type?: string
          id?: string
          nights?: number | null
          reservation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservation_guests_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_guests_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          adults: number
          alloggiati_sent_at: string | null
          channel: string
          channel_reference: string | null
          check_in: string
          check_out: string
          children: number
          code: string
          commission: number
          created_at: string
          id: string
          internal_notes: string | null
          language: string
          notes: string | null
          paid_amount: number
          primary_guest_id: string | null
          room_id: string
          status: string
          total_amount: number
          tourist_tax: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adults?: number
          alloggiati_sent_at?: string | null
          channel?: string
          channel_reference?: string | null
          check_in: string
          check_out: string
          children?: number
          code?: string
          commission?: number
          created_at?: string
          id?: string
          internal_notes?: string | null
          language?: string
          notes?: string | null
          paid_amount?: number
          primary_guest_id?: string | null
          room_id: string
          status?: string
          total_amount?: number
          tourist_tax?: number
          updated_at?: string
        }
        Update: {
          adults?: number
          alloggiati_sent_at?: string | null
          channel?: string
          channel_reference?: string | null
          check_in?: string
          check_out?: string
          children?: number
          code?: string
          commission?: number
          created_at?: string
          id?: string
          internal_notes?: string | null
          language?: string
          notes?: string | null
          paid_amount?: number
          primary_guest_id?: string | null
          room_id?: string
          status?: string
          total_amount?: number
          tourist_tax?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_primary_guest_id_fkey"
            columns: ["primary_guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          active: boolean
          base_price: number
          color: string | null
          created_at: string
          description: string | null
          ical_export_token: string | null
          id: string
          max_occupancy: number
          name: string
          property_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          base_price?: number
          color?: string | null
          created_at?: string
          description?: string | null
          ical_export_token?: string | null
          id?: string
          max_occupancy?: number
          name: string
          property_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          base_price?: number
          color?: string | null
          created_at?: string
          description?: string | null
          ical_export_token?: string | null
          id?: string
          max_occupancy?: number
          name?: string
          property_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "property"
            referencedColumns: ["id"]
          },
        ]
      }
      tourist_tax_config: {
        Row: {
          active: boolean
          amount_per_person: number
          created_at: string
          exempt_under_age: number
          id: string
          max_nights: number
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount_per_person?: number
          created_at?: string
          exempt_under_age?: number
          id?: string
          max_nights?: number
          notes?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount_per_person?: number
          created_at?: string
          exempt_under_age?: number
          id?: string
          max_nights?: number
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cleanup_expired_guests: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "staff"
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
      app_role: ["admin", "staff"],
    },
  },
} as const
