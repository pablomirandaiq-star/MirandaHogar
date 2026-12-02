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
  | "aprobado"
  | "rechazado"
  | "cancelado";
export type AppointmentStatus = "agendada" | "completada" | "cancelada";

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
      budget_items: {
        Row: {
          id: string;
          budget_id: string;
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
        ];
      };
      appointments: {
        Row: {
          id: string;
          budget_id: string;
          seller_id: string;
          title: string;
          client_name: string;
          address: string | null;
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
          title: string;
          client_name: string;
          address?: string | null;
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
          title?: string;
          client_name?: string;
          address?: string | null;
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
            isOneToOne: true;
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
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Budget = Database["public"]["Tables"]["budgets"]["Row"];
export type BudgetItem = Database["public"]["Tables"]["budget_items"]["Row"];
export type Appointment = Database["public"]["Tables"]["appointments"]["Row"];
export type BudgetMetric = Database["public"]["Functions"]["budget_metrics"]["Returns"][number];
