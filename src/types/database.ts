export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "vendedor" | "administrador";
export type BudgetStatus =
  | "borrador"
  | "pendiente"
  | "entrevista"
  | "aprobado"
  | "rechazado"
  | "cancelado";
export type AppointmentStatus = "agendada" | "completada" | "cancelada";
export type AppointmentKind = "entrevista" | "instalacion";
export type ShareChannel = "whatsapp" | "whatsapp_business" | "otro";
export type VirginLandConnection = "con_conexion" | "sin_conexion";
export type EffluentScope = "solo_inodoros" | "todos_los_efluentes";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          full_name: string;
          role: UserRole;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username: string;
          full_name: string;
          role?: UserRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string;
          full_name?: string;
          role?: UserRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      budgets: {
        Row: {
          id: string;
          number: number;
          seller_id: string;
          client_name: string;
          client_phone: string | null;
          client_email: string | null;
          client_address: string | null;
          client_cross_streets: string | null;
          client_maps_url: string | null;
          client_zone: string | null;
          people_count: number | null;
          is_virgin_land: boolean | null;
          virgin_land_connection: VirginLandConnection | null;
          has_cesspool: boolean | null;
          effluent_scope: EffluentScope | null;
          has_housing: boolean | null;
          housing_connection: VirginLandConnection | null;
          additional_cost: number;
          additional_cost_notes: string | null;
          title: string;
          description: string | null;
          status: BudgetStatus;
          discount: number;
          total: number;
          notes: string | null;
          valid_until: string | null;
          approved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          number?: number;
          seller_id: string;
          client_name: string;
          client_phone?: string | null;
          client_email?: string | null;
          client_address?: string | null;
          client_cross_streets?: string | null;
          client_maps_url?: string | null;
          client_zone?: string | null;
          people_count?: number | null;
          is_virgin_land?: boolean | null;
          virgin_land_connection?: VirginLandConnection | null;
          has_cesspool?: boolean | null;
          effluent_scope?: EffluentScope | null;
          has_housing?: boolean | null;
          housing_connection?: VirginLandConnection | null;
          additional_cost?: number;
          additional_cost_notes?: string | null;
          title: string;
          description?: string | null;
          status?: BudgetStatus;
          discount?: number;
          total?: number;
          notes?: string | null;
          valid_until?: string | null;
          approved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          number?: number;
          seller_id?: string;
          client_name?: string;
          client_phone?: string | null;
          client_email?: string | null;
          client_address?: string | null;
          client_cross_streets?: string | null;
          client_maps_url?: string | null;
          client_zone?: string | null;
          people_count?: number | null;
          is_virgin_land?: boolean | null;
          virgin_land_connection?: VirginLandConnection | null;
          has_cesspool?: boolean | null;
          effluent_scope?: EffluentScope | null;
          has_housing?: boolean | null;
          housing_connection?: VirginLandConnection | null;
          additional_cost?: number;
          additional_cost_notes?: string | null;
          title?: string;
          description?: string | null;
          status?: BudgetStatus;
          discount?: number;
          total?: number;
          notes?: string | null;
          valid_until?: string | null;
          approved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budgets_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          id: string;
          name: string;
          sku: string | null;
          description: string | null;
          unit: string;
          sale_price: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          sku?: string | null;
          description?: string | null;
          unit?: string;
          sale_price: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          sku?: string | null;
          description?: string | null;
          unit?: string;
          sale_price?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      product_costs: {
        Row: {
          product_id: string;
          cost_price: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          product_id: string;
          cost_price: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          product_id?: string;
          cost_price?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_costs_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: true;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      budget_items: {
        Row: {
          id: string;
          budget_id: string;
          product_id: string | null;
          description: string;
          quantity: number;
          unit_price: number;
          subtotal: number;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          budget_id: string;
          product_id?: string | null;
          description: string;
          quantity: number;
          unit_price: number;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          budget_id?: string;
          product_id?: string | null;
          description?: string;
          quantity?: number;
          unit_price?: number;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budget_items_budget_id_fkey";
            columns: ["budget_id"];
            isOneToOne: false;
            referencedRelation: "budgets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "budget_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      budget_item_costs: {
        Row: {
          item_id: string;
          unit_cost: number;
          created_at: string;
        };
        Insert: {
          item_id: string;
          unit_cost: number;
          created_at?: string;
        };
        Update: {
          item_id?: string;
          unit_cost?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budget_item_costs_item_id_fkey";
            columns: ["item_id"];
            isOneToOne: true;
            referencedRelation: "budget_items";
            referencedColumns: ["id"];
          },
        ];
      };
      budget_shares: {
        Row: {
          id: string;
          budget_id: string;
          shared_by: string;
          channel: ShareChannel;
          phone: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          budget_id: string;
          shared_by: string;
          channel: ShareChannel;
          phone?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          budget_id?: string;
          shared_by?: string;
          channel?: ShareChannel;
          phone?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budget_shares_budget_id_fkey";
            columns: ["budget_id"];
            isOneToOne: false;
            referencedRelation: "budgets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "budget_shares_shared_by_fkey";
            columns: ["shared_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      appointments: {
        Row: {
          id: string;
          budget_id: string;
          seller_id: string;
          kind: AppointmentKind;
          title: string;
          client_name: string;
          client_phone: string | null;
          address: string | null;
          cross_streets: string | null;
          maps_url: string | null;
          starts_at: string;
          ends_at: string;
          status: AppointmentStatus;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          budget_id: string;
          seller_id: string;
          kind?: AppointmentKind;
          title: string;
          client_name: string;
          client_phone?: string | null;
          address?: string | null;
          cross_streets?: string | null;
          maps_url?: string | null;
          starts_at: string;
          ends_at: string;
          status?: AppointmentStatus;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          budget_id?: string;
          seller_id?: string;
          kind?: AppointmentKind;
          title?: string;
          client_name?: string;
          client_phone?: string | null;
          address?: string | null;
          cross_streets?: string | null;
          maps_url?: string | null;
          starts_at?: string;
          ends_at?: string;
          status?: AppointmentStatus;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "appointments_budget_id_fkey";
            columns: ["budget_id"];
            isOneToOne: false;
            referencedRelation: "budgets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      approve_budget: {
        Args: {
          p_budget_id: string;
          p_starts_at: string;
          p_ends_at: string;
          p_notes?: string | null;
          p_client_name?: string | null;
          p_client_phone?: string | null;
          p_address?: string | null;
          p_cross_streets?: string | null;
          p_maps_url?: string | null;
        };
        Returns: Database["public"]["Tables"]["appointments"]["Row"];
      };
      schedule_interview: {
        Args: {
          p_budget_id: string;
          p_starts_at: string;
          p_ends_at: string;
          p_notes?: string | null;
          p_client_name?: string | null;
          p_client_phone?: string | null;
          p_address?: string | null;
          p_cross_streets?: string | null;
          p_maps_url?: string | null;
        };
        Returns: Database["public"]["Tables"]["appointments"]["Row"];
      };
      budget_metrics: {
        Args: {
          p_from?: string | null;
          p_to?: string | null;
          p_seller_id?: string | null;
        };
        Returns: {
          seller_id: string;
          seller_name: string;
          total_count: number;
          borrador_count: number;
          pendiente_count: number;
          aprobado_count: number;
          rechazado_count: number;
          cancelado_count: number;
          conversion_rate: number;
          total_amount: number;
          aprobado_amount: number;
          citas_agendadas: number;
        }[];
      };
      current_role: {
        Args: Record<string, never>;
        Returns: UserRole;
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      recalculate_budget_total: {
        Args: { p_budget_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      user_role: UserRole;
      budget_status: BudgetStatus;
      appointment_status: AppointmentStatus;
      appointment_kind: AppointmentKind;
      share_channel: ShareChannel;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Budget = Database["public"]["Tables"]["budgets"]["Row"];
export type BudgetItem = Database["public"]["Tables"]["budget_items"]["Row"];
export type BudgetItemCost =
  Database["public"]["Tables"]["budget_item_costs"]["Row"];
export type Product = Database["public"]["Tables"]["products"]["Row"];
export type ProductCost = Database["public"]["Tables"]["product_costs"]["Row"];
export type Appointment = Database["public"]["Tables"]["appointments"]["Row"];
export type BudgetShare = Database["public"]["Tables"]["budget_shares"]["Row"];
export type BudgetMetric = Database["public"]["Functions"]["budget_metrics"]["Returns"][number];

export type ProductCatalogItem = Product & {
  cost_price?: number | null;
};

export type AppointmentWithClientPhone = Appointment & {
  client_zone: string | null;
  people_count: number | null;
  is_virgin_land: boolean | null;
  virgin_land_connection: VirginLandConnection | null;
  has_cesspool: boolean | null;
  effluent_scope: EffluentScope | null;
  has_housing: boolean | null;
  housing_connection: VirginLandConnection | null;
};

