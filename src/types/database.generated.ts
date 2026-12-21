
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_events": {
                  Row: {
                    "created_at": string,"entity_id": string | null,"id": string,"kind": string,"occurred_at": string,"title": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"entity_id"?: string | null,"id"?: string,"kind": string,"occurred_at"?: string,"title": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"entity_id"?: string | null,"id"?: string,"kind"?: string,"occurred_at"?: string,"title"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_events_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "address": string,"company": string,"created_at": string,"email": string,"id": string,"name": string,"notes": string,"phone": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string,"company"?: string,"created_at"?: string,"email"?: string,"id"?: string,"name": string,"notes"?: string,"phone"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "address"?: string,"company"?: string,"created_at"?: string,"email"?: string,"id"?: string,"name"?: string,"notes"?: string,"phone"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clients_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount": number,"category": string,"created_at": string,"currency": string,"expense_date": string,"id": string,"name": string,"project_id": string | null,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category"?: string,"created_at"?: string,"currency"?: string,"expense_date"?: string,"id"?: string,"name": string,"project_id"?: string | null,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "amount"?: number,"category"?: string,"created_at"?: string,"currency"?: string,"expense_date"?: string,"id"?: string,"name"?: string,"project_id"?: string | null,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_project_same_workspace_fk"
      columns: ["workspace_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "expenses_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"invoice_items": {
                  Row: {
                    "created_at": string,"id": string,"invoice_id": string,"name": string,"position": number,"quantity": number,"rate": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"invoice_id": string,"name": string,"position"?: number,"quantity": number,"rate": number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"invoice_id"?: string,"name"?: string,"position"?: number,"quantity"?: number,"rate"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoice_items_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoice_documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoice_items_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "invoices"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "billing_client_address": string,"billing_client_company": string,"billing_client_email": string,"billing_client_name": string,"billing_client_phone": string,"client_id": string | null,"created_at": string,"currency": string,"discount_percentage": number,"due_date": string,"id": string,"issue_date": string,"notes": string,"number": string,"paid_on": string | null,"project_id": string | null,"status": string,"tax_percentage": number,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_client_address"?: string,"billing_client_company"?: string,"billing_client_email"?: string,"billing_client_name"?: string,"billing_client_phone"?: string,"client_id"?: string | null,"created_at"?: string,"currency"?: string,"discount_percentage"?: number,"due_date": string,"id"?: string,"issue_date"?: string,"notes"?: string,"number": string,"paid_on"?: string | null,"project_id"?: string | null,"status"?: string,"tax_percentage"?: number,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "billing_client_address"?: string,"billing_client_company"?: string,"billing_client_email"?: string,"billing_client_name"?: string,"billing_client_phone"?: string,"client_id"?: string | null,"created_at"?: string,"currency"?: string,"discount_percentage"?: number,"due_date"?: string,"id"?: string,"issue_date"?: string,"notes"?: string,"number"?: string,"paid_on"?: string | null,"project_id"?: string | null,"status"?: string,"tax_percentage"?: number,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_client_same_workspace_fk"
      columns: ["workspace_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "invoices_project_same_workspace_fk"
      columns: ["workspace_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "invoices_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "address": string,"business": string,"business_email": string,"created_at": string,"currency": string,"email": string,"id": string,"invoice_notes": string,"invoice_prefix": string,"name": string,"payment_terms_days": number,"phone": string,"title": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string,"business"?: string,"business_email"?: string,"created_at"?: string,"currency"?: string,"email"?: string,"id": string,"invoice_notes"?: string,"invoice_prefix"?: string,"name"?: string,"payment_terms_days"?: number,"phone"?: string,"title"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "address"?: string,"business"?: string,"business_email"?: string,"created_at"?: string,"currency"?: string,"email"?: string,"id"?: string,"invoice_notes"?: string,"invoice_prefix"?: string,"name"?: string,"payment_terms_days"?: number,"phone"?: string,"title"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_workspace_owner_fk"
      columns: ["workspace_id","id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id","owner_id"]
    }
                  ]
                },"project_milestones": {
                  Row: {
                    "completed": boolean,"created_at": string,"due_date": string | null,"id": string,"name": string,"position": number,"project_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed"?: boolean,"created_at"?: string,"due_date"?: string | null,"id"?: string,"name": string,"position"?: number,"project_id": string,"updated_at"?: string
                  }
                  Update: {
                    "completed"?: boolean,"created_at"?: string,"due_date"?: string | null,"id"?: string,"name"?: string,"position"?: number,"project_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_milestones_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "budget": number,"client_id": string | null,"created_at": string,"currency": string,"description": string,"due_date": string | null,"id": string,"name": string,"notes": string,"priority": string,"start_date": string,"status": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "budget"?: number,"client_id"?: string | null,"created_at"?: string,"currency"?: string,"description"?: string,"due_date"?: string | null,"id"?: string,"name": string,"notes"?: string,"priority"?: string,"start_date"?: string,"status"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "budget"?: number,"client_id"?: string | null,"created_at"?: string,"currency"?: string,"description"?: string,"due_date"?: string | null,"id"?: string,"name"?: string,"notes"?: string,"priority"?: string,"start_date"?: string,"status"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_client_same_workspace_fk"
      columns: ["workspace_id","client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "projects_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "created_at": string,"done": boolean,"due_date": string | null,"id": string,"name": string,"notes": string,"priority": string,"project_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"done"?: boolean,"due_date"?: string | null,"id"?: string,"name": string,"notes"?: string,"priority"?: string,"project_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"done"?: boolean,"due_date"?: string | null,"id"?: string,"name"?: string,"notes"?: string,"priority"?: string,"project_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"workspace_preferences": {
                  Row: {
                    "appearance": string,"created_at": string,"deadline_reminders": boolean,"invoice_reminders": boolean,"last_seen_activity_at": string | null,"payment_notifications": boolean,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appearance"?: string,"created_at"?: string,"deadline_reminders"?: boolean,"invoice_reminders"?: boolean,"last_seen_activity_at"?: string | null,"payment_notifications"?: boolean,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "appearance"?: string,"created_at"?: string,"deadline_reminders"?: boolean,"invoice_reminders"?: boolean,"last_seen_activity_at"?: string | null,"payment_notifications"?: boolean,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspace_preferences_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: true
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspaces": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"owner_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name"?: string,"owner_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"owner_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "invoice_documents": {
                  Row: {
                    "document": Json | null,"id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                           "document"?: never,"id"?: string | null,"workspace_id"?: string | null
                         }
                        Update: {
                           "document"?: never,"id"?: string | null,"workspace_id"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "invoices_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "ai_begin":
{ Args: { "p_conversation": string,"p_provider": string,"p_request": string,"p_source": string,"p_topic": string,"p_user": string,"p_workspace": string }; Returns: Json
                           },
"ai_complete":
{ Args: { "p_answer": string,"p_prompt": string,"p_request": string,"p_snapshot": Json,"p_user": string,"p_workspace": string }; Returns: Json
                           },
"ai_finish":
{ Args: { "p_answer": string,"p_prompt": string,"p_request": string,"p_user": string,"p_workspace": string }; Returns: Json
                           },
"ai_history":
{ Args: { "p_conversation": string,"p_workspace": string }; Returns: Json
                           },
"ai_intel":
{ Args: { "p_conversation": string,"p_request": string,"p_source": string,"p_tool": string,"p_user": string,"p_workspace": string }; Returns: Json
                           },
"ai_manage":
{ Args: { "p_action": string,"p_conversation": string,"p_title": string,"p_user": string,"p_workspace": string }; Returns: Json
                           },
"ai_overview":
{ Args: { "p_user": string,"p_workspace": string }; Returns: Json
                           },
"ai_reserve":
{ Args: { "p_conversation": string,"p_provider": string,"p_request": string,"p_topic": string,"p_user": string,"p_workspace": string }; Returns: Json
                           },
"ai_threads":
{ Args: { "p_before": number,"p_conversation": string,"p_offset": number,"p_query": string,"p_request": string,"p_workspace": string }; Returns: Json
                           },
"save_personal_invoice":
{ Args: { "p_document": Json,"p_previous": Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
