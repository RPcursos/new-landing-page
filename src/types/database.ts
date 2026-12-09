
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
            "account_security": {
                  Row: {
                    "created_at": string,"must_change_password": boolean,"temporary_credentials_expires_at": string | null,"updated_at": string,"user_id": string,"uses_internal_email": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"must_change_password"?: boolean,"temporary_credentials_expires_at"?: string | null,"updated_at"?: string,"user_id": string,"uses_internal_email"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"must_change_password"?: boolean,"temporary_credentials_expires_at"?: string | null,"updated_at"?: string,"user_id"?: string,"uses_internal_email"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": number,"metadata": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: never,"metadata"?: NonNullable<Json>
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: never,"metadata"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"image_url": string | null,"is_active": boolean,"name": string,"position": number,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name": string,"position"?: number,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"image_url"?: string | null,"is_active"?: boolean,"name"?: string,"position"?: number,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"certificates": {
                  Row: {
                    "certificate_snapshot": NonNullable<Json>,"course_id": string,"created_at": string,"enrollment_id": string,"exceptional_reason": string | null,"id": string,"is_exceptional": boolean,"issued_at": string,"issued_by": string | null,"replaces_certificate_id": string | null,"revocation_reason": string | null,"revoked_at": string | null,"revoked_by": string | null,"status": Database["public"]['Enums']["certificate_status"],"student_id": string,"verification_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "certificate_snapshot": NonNullable<Json>,"course_id": string,"created_at"?: string,"enrollment_id": string,"exceptional_reason"?: string | null,"id"?: string,"is_exceptional"?: boolean,"issued_at"?: string,"issued_by"?: string | null,"replaces_certificate_id"?: string | null,"revocation_reason"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"status"?: Database["public"]['Enums']["certificate_status"],"student_id": string,"verification_code": string
                  }
                  Update: {
                    "certificate_snapshot"?: NonNullable<Json>,"course_id"?: string,"created_at"?: string,"enrollment_id"?: string,"exceptional_reason"?: string | null,"id"?: string,"is_exceptional"?: boolean,"issued_at"?: string,"issued_by"?: string | null,"replaces_certificate_id"?: string | null,"revocation_reason"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"status"?: Database["public"]['Enums']["certificate_status"],"student_id"?: string,"verification_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "certificates_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "certificates_enrollment_id_fkey"
      columns: ["enrollment_id"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "certificates_replaces_certificate_id_fkey"
      columns: ["replaces_certificate_id"]
isOneToOne: false
      referencedRelation: "certificates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "certificates_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"course_modules": {
                  Row: {
                    "course_id": string,"created_at": string,"description": string | null,"id": string,"position": number,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"created_at"?: string,"description"?: string | null,"id"?: string,"position"?: number,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "course_id"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"position"?: number,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "course_modules_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    }
                  ]
                },"courses": {
                  Row: {
                    "category_id": string | null,"certificate_available": boolean,"certificate_price_cents": number | null,"certificate_release_mode": Database["public"]['Enums']["certificate_release_mode"],"commercial_conditions": string | null,"cover_image_url": string | null,"created_at": string,"description": string | null,"duration_label": string | null,"id": string,"instructor_bio": string | null,"instructor_name": string | null,"is_featured": boolean,"legacy_id": string | null,"legacy_source_url": string | null,"level": string | null,"market_relevance": string | null,"modality": Database["public"]['Enums']["course_modality"],"objectives": (string)[],"prerequisites": string | null,"price_cents": number | null,"pricing_type": Database["public"]['Enums']["pricing_type"],"published_at": string | null,"self_enrollment_enabled": boolean,"short_description": string | null,"slug": string,"status": Database["public"]['Enums']["course_status"],"target_audience": string | null,"title": string,"updated_at": string,"workload_hours": number | null,"workload_label": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: string | null,"certificate_available"?: boolean,"certificate_price_cents"?: number | null,"certificate_release_mode"?: Database["public"]['Enums']["certificate_release_mode"],"commercial_conditions"?: string | null,"cover_image_url"?: string | null,"created_at"?: string,"description"?: string | null,"duration_label"?: string | null,"id"?: string,"instructor_bio"?: string | null,"instructor_name"?: string | null,"is_featured"?: boolean,"legacy_id"?: string | null,"legacy_source_url"?: string | null,"level"?: string | null,"market_relevance"?: string | null,"modality"?: Database["public"]['Enums']["course_modality"],"objectives"?: (string)[],"prerequisites"?: string | null,"price_cents"?: number | null,"pricing_type"?: Database["public"]['Enums']["pricing_type"],"published_at"?: string | null,"self_enrollment_enabled"?: boolean,"short_description"?: string | null,"slug": string,"status"?: Database["public"]['Enums']["course_status"],"target_audience"?: string | null,"title": string,"updated_at"?: string,"workload_hours"?: number | null,"workload_label"?: string | null
                  }
                  Update: {
                    "category_id"?: string | null,"certificate_available"?: boolean,"certificate_price_cents"?: number | null,"certificate_release_mode"?: Database["public"]['Enums']["certificate_release_mode"],"commercial_conditions"?: string | null,"cover_image_url"?: string | null,"created_at"?: string,"description"?: string | null,"duration_label"?: string | null,"id"?: string,"instructor_bio"?: string | null,"instructor_name"?: string | null,"is_featured"?: boolean,"legacy_id"?: string | null,"legacy_source_url"?: string | null,"level"?: string | null,"market_relevance"?: string | null,"modality"?: Database["public"]['Enums']["course_modality"],"objectives"?: (string)[],"prerequisites"?: string | null,"price_cents"?: number | null,"pricing_type"?: Database["public"]['Enums']["pricing_type"],"published_at"?: string | null,"self_enrollment_enabled"?: boolean,"short_description"?: string | null,"slug"?: string,"status"?: Database["public"]['Enums']["course_status"],"target_audience"?: string | null,"title"?: string,"updated_at"?: string,"workload_hours"?: number | null,"workload_label"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "courses_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"enrollment_requests": {
                  Row: {
                    "amount_cents": number | null,"code": string,"course_id": string,"created_at": string,"decided_at": string | null,"decided_by": string | null,"decision_note": string | null,"enrollment_id": string | null,"id": string,"phone": string | null,"status": Database["public"]['Enums']["enrollment_request_status"],"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents"?: number | null,"code": string,"course_id": string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_note"?: string | null,"enrollment_id"?: string | null,"id"?: string,"phone"?: string | null,"status"?: Database["public"]['Enums']["enrollment_request_status"],"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "amount_cents"?: number | null,"code"?: string,"course_id"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_note"?: string | null,"enrollment_id"?: string | null,"id"?: string,"phone"?: string | null,"status"?: Database["public"]['Enums']["enrollment_request_status"],"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enrollment_requests_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollment_requests_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollment_requests_enrollment_id_fkey"
      columns: ["enrollment_id"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollment_requests_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"enrollments": {
                  Row: {
                    "commercial_confirmation": string | null,"completed_at": string | null,"completed_lessons": number,"course_id": string,"created_at": string,"created_by": string | null,"enrolled_at": string,"expires_at": string | null,"id": string,"last_accessed_at": string | null,"last_accessed_lesson_id": string | null,"progress_percent": number,"source": Database["public"]['Enums']["enrollment_source"],"status": Database["public"]['Enums']["enrollment_status"],"student_id": string,"total_required_lessons": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "commercial_confirmation"?: string | null,"completed_at"?: string | null,"completed_lessons"?: number,"course_id": string,"created_at"?: string,"created_by"?: string | null,"enrolled_at"?: string,"expires_at"?: string | null,"id"?: string,"last_accessed_at"?: string | null,"last_accessed_lesson_id"?: string | null,"progress_percent"?: number,"source"?: Database["public"]['Enums']["enrollment_source"],"status"?: Database["public"]['Enums']["enrollment_status"],"student_id": string,"total_required_lessons"?: number,"updated_at"?: string
                  }
                  Update: {
                    "commercial_confirmation"?: string | null,"completed_at"?: string | null,"completed_lessons"?: number,"course_id"?: string,"created_at"?: string,"created_by"?: string | null,"enrolled_at"?: string,"expires_at"?: string | null,"id"?: string,"last_accessed_at"?: string | null,"last_accessed_lesson_id"?: string | null,"progress_percent"?: number,"source"?: Database["public"]['Enums']["enrollment_source"],"status"?: Database["public"]['Enums']["enrollment_status"],"student_id"?: string,"total_required_lessons"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enrollments_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_last_accessed_lesson_id_fkey"
      columns: ["last_accessed_lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"faqs": {
                  Row: {
                    "answer": string,"course_id": string | null,"created_at": string,"id": string,"is_published": boolean,"position": number,"question": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer": string,"course_id"?: string | null,"created_at"?: string,"id"?: string,"is_published"?: boolean,"position"?: number,"question": string
                  }
                  Update: {
                    "answer"?: string,"course_id"?: string | null,"created_at"?: string,"id"?: string,"is_published"?: boolean,"position"?: number,"question"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "faqs_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    }
                  ]
                },"invitation_courses": {
                  Row: {
                    "course_id": string,"invitation_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"invitation_id": string
                  }
                  Update: {
                    "course_id"?: string,"invitation_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitation_courses_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitation_courses_invitation_id_fkey"
      columns: ["invitation_id"]
isOneToOne: false
      referencedRelation: "invitations"
      referencedColumns: ["id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "created_at": string,"created_by": string | null,"expires_at": string,"id": string,"revoked_at": string | null,"student_id": string,"token_hash": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at": string,"id"?: string,"revoked_at"?: string | null,"student_id": string,"token_hash": string,"used_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"revoked_at"?: string | null,"student_id"?: string,"token_hash"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"legal_documents": {
                  Row: {
                    "content": string,"created_by": string | null,"id": string,"is_current": boolean,"kind": Database["public"]['Enums']["legal_document_kind"],"published_at": string,"title": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_by"?: string | null,"id"?: string,"is_current"?: boolean,"kind": Database["public"]['Enums']["legal_document_kind"],"published_at"?: string,"title": string,"version": string
                  }
                  Update: {
                    "content"?: string,"created_by"?: string | null,"id"?: string,"is_current"?: boolean,"kind"?: Database["public"]['Enums']["legal_document_kind"],"published_at"?: string,"title"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"lesson_contents": {
                  Row: {
                    "body": string | null,"external_url": string | null,"lesson_id": string,"updated_at": string,"video_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"external_url"?: string | null,"lesson_id": string,"updated_at"?: string,"video_url"?: string | null
                  }
                  Update: {
                    "body"?: string | null,"external_url"?: string | null,"lesson_id"?: string,"updated_at"?: string,"video_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_contents_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: true
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_materials": {
                  Row: {
                    "course_id": string,"created_at": string,"external_url": string | null,"id": string,"lesson_id": string,"storage_path": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"created_at"?: string,"external_url"?: string | null,"id"?: string,"lesson_id": string,"storage_path"?: string | null,"title": string
                  }
                  Update: {
                    "course_id"?: string,"created_at"?: string,"external_url"?: string | null,"id"?: string,"lesson_id"?: string,"storage_path"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_materials_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lesson_materials_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lesson_progress": {
                  Row: {
                    "completed": boolean,"completed_at": string | null,"created_at": string,"enrollment_id": string,"id": string,"last_accessed_at": string | null,"lesson_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed"?: boolean,"completed_at"?: string | null,"created_at"?: string,"enrollment_id": string,"id"?: string,"last_accessed_at"?: string | null,"lesson_id": string
                  }
                  Update: {
                    "completed"?: boolean,"completed_at"?: string | null,"created_at"?: string,"enrollment_id"?: string,"id"?: string,"last_accessed_at"?: string | null,"lesson_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lesson_progress_enrollment_id_fkey"
      columns: ["enrollment_id"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lesson_progress_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    }
                  ]
                },"lessons": {
                  Row: {
                    "content_type": Database["public"]['Enums']["lesson_content_type"],"course_id": string,"created_at": string,"description": string | null,"duration_minutes": number | null,"id": string,"is_preview": boolean,"is_required": boolean,"module_id": string,"position": number,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content_type"?: Database["public"]['Enums']["lesson_content_type"],"course_id": string,"created_at"?: string,"description"?: string | null,"duration_minutes"?: number | null,"id"?: string,"is_preview"?: boolean,"is_required"?: boolean,"module_id": string,"position"?: number,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "content_type"?: Database["public"]['Enums']["lesson_content_type"],"course_id"?: string,"created_at"?: string,"description"?: string | null,"duration_minutes"?: number | null,"id"?: string,"is_preview"?: boolean,"is_required"?: boolean,"module_id"?: string,"position"?: number,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lessons_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lessons_module_id_fkey"
      columns: ["module_id"]
isOneToOne: false
      referencedRelation: "course_modules"
      referencedColumns: ["id"]
    }
                  ]
                },"privacy_requests": {
                  Row: {
                    "created_at": string,"id": string,"kind": Database["public"]['Enums']["privacy_request_kind"],"message": string,"resolution_note": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["privacy_request_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["privacy_request_kind"],"message": string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["privacy_request_status"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["privacy_request_kind"],"message"?: string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["privacy_request_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "privacy_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"full_name": string,"id": string,"last_seen_at": string | null,"phone": string | null,"privacy_version": string | null,"status": Database["public"]['Enums']["profile_status"],"terms_accepted_at": string | null,"terms_version": string | null,"updated_at": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"full_name": string,"id": string,"last_seen_at"?: string | null,"phone"?: string | null,"privacy_version"?: string | null,"status"?: Database["public"]['Enums']["profile_status"],"terms_accepted_at"?: string | null,"terms_version"?: string | null,"updated_at"?: string,"username": string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"full_name"?: string,"id"?: string,"last_seen_at"?: string | null,"phone"?: string | null,"privacy_version"?: string | null,"status"?: Database["public"]['Enums']["profile_status"],"terms_accepted_at"?: string | null,"terms_version"?: string | null,"updated_at"?: string,"username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"promotion_courses": {
                  Row: {
                    "course_id": string,"promotion_id": string,"promotional_price_cents": number,"target_type": Database["public"]['Enums']["promotion_target"]
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"promotion_id": string,"promotional_price_cents": number,"target_type": Database["public"]['Enums']["promotion_target"]
                  }
                  Update: {
                    "course_id"?: string,"promotion_id"?: string,"promotional_price_cents"?: number,"target_type"?: Database["public"]['Enums']["promotion_target"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "promotion_courses_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "promotion_courses_promotion_id_fkey"
      columns: ["promotion_id"]
isOneToOne: false
      referencedRelation: "promotions"
      referencedColumns: ["id"]
    }
                  ]
                },"promotions": {
                  Row: {
                    "banner_image_url": string | null,"combo_price_cents": number | null,"combo_quantity": number | null,"created_at": string,"description": string | null,"ends_at": string | null,"id": string,"is_active": boolean,"is_featured": boolean,"kind": Database["public"]['Enums']["promotion_kind"],"starts_at": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "banner_image_url"?: string | null,"combo_price_cents"?: number | null,"combo_quantity"?: number | null,"created_at"?: string,"description"?: string | null,"ends_at"?: string | null,"id"?: string,"is_active"?: boolean,"is_featured"?: boolean,"kind": Database["public"]['Enums']["promotion_kind"],"starts_at": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "banner_image_url"?: string | null,"combo_price_cents"?: number | null,"combo_quantity"?: number | null,"created_at"?: string,"description"?: string | null,"ends_at"?: string | null,"id"?: string,"is_active"?: boolean,"is_featured"?: boolean,"kind"?: Database["public"]['Enums']["promotion_kind"],"starts_at"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start"?: string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"site_settings": {
                  Row: {
                    "is_public": boolean,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "is_public"?: boolean,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "is_public"?: boolean,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"student_notes": {
                  Row: {
                    "author_id": string | null,"content": string,"created_at": string,"id": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"content": string,"created_at"?: string,"id"?: string,"student_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"content"?: string,"created_at"?: string,"id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_notes_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"testimonials": {
                  Row: {
                    "author_name": string,"author_role": string | null,"content": string,"course_id": string | null,"created_at": string,"id": string,"is_published": boolean,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "author_name": string,"author_role"?: string | null,"content": string,"course_id"?: string | null,"created_at"?: string,"id"?: string,"is_published"?: boolean,"position"?: number
                  }
                  Update: {
                    "author_name"?: string,"author_role"?: string | null,"content"?: string,"course_id"?: string | null,"created_at"?: string,"id"?: string,"is_published"?: boolean,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "testimonials_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_legal_terms":
{ Args: { "p_privacy_version": string,"p_terms_version": string }; Returns: undefined
                           },
"admin_approve_enrollment_request":
{ Args: { "p_note"?: string,"p_request_id": string }; Returns: string
                           },
"admin_dashboard_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_get_student_account":
{ Args: { "p_student_id": string }; Returns: {
              "email": string,"email_confirmed_at": string,"last_sign_in_at": string,"must_change_password": boolean,"providers": (string)[],"temporary_credentials_expires_at": string,"uses_internal_email": boolean
            }[]
                           },
"admin_issue_certificate":
{ Args: { "p_enrollment_id": string,"p_exceptional_reason"?: string }; Returns: string
                           },
"admin_list_enrollment_requests":
{ Args: { "p_status"?: Database["public"]['Enums']["enrollment_request_status"] }; Returns: {
              "amount_cents": number,"code": string,"course_id": string,"course_slug": string,"course_title": string,"created_at": string,"decided_at": string,"decided_by_name": string,"decision_note": string,"id": string,"phone": string,"status": Database["public"]['Enums']["enrollment_request_status"],"student_email": string,"student_id": string,"student_name": string
            }[]
                           },
"admin_list_students":
{ Args: { "p_limit"?: number,"p_offset"?: number,"p_search"?: string,"p_status"?: Database["public"]['Enums']["profile_status"] }; Returns: {
              "created_at": string,"email": string,"enrollments_count": number,"full_name": string,"id": string,"last_seen_at": string,"must_change_password": boolean,"phone": string,"status": Database["public"]['Enums']["profile_status"],"total_count": number,"username": string
            }[]
                           },
"admin_log":
{ Args: { "p_action": string,"p_entity_id": string,"p_entity_type": string,"p_metadata"?: Json }; Returns: undefined
                           },
"admin_pending_enrollment_requests":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"admin_reissue_certificate":
{ Args: { "p_certificate_id": string,"p_reason": string }; Returns: string
                           },
"admin_reject_enrollment_request":
{ Args: { "p_reason": string,"p_request_id": string }; Returns: undefined
                           },
"admin_revoke_certificate":
{ Args: { "p_certificate_id": string,"p_reason": string }; Returns: undefined
                           },
"admin_set_lesson_progress":
{ Args: { "p_completed": boolean,"p_enrollment_id": string,"p_lesson_id": string,"p_reason": string }; Returns: undefined
                           },
"can_view_course":
{ Args: { "p_course_id": string }; Returns: boolean
                           },
"cancel_enrollment_request":
{ Args: { "p_code": string }; Returns: undefined
                           },
"consume_invitation":
{ Args: { "p_token_hash": string }; Returns: string
                           },
"enroll_self":
{ Args: { "p_course_id": string }; Returns: string
                           },
"generate_request_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"generate_username":
{ Args: { "p_seed": string }; Returns: string
                           },
"generate_verification_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"has_course_access":
{ Args: { "p_course_id": string }; Returns: boolean
                           },
"hit_rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"is_active_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"issue_certificate_internal":
{ Args: { "p_actor": string,"p_enrollment_id": string,"p_exceptional_reason"?: string,"p_replaces"?: string }; Returns: string
                           },
"recompute_enrollment_progress":
{ Args: { "p_enrollment_id": string }; Returns: undefined
                           },
"request_enrollment":
{ Args: { "p_course_id": string,"p_phone": string }; Returns: string
                           },
"resolve_login_identifier":
{ Args: { "p_username": string }; Returns: {
              "email": string,"must_change_password": boolean,"status": Database["public"]['Enums']["profile_status"],"temporary_credentials_expires_at": string,"user_id": string
            }[]
                           },
"set_lesson_completion":
{ Args: { "p_completed": boolean,"p_lesson_id": string }; Returns: Json
                           },
"slugify":
{ Args: { "p_text": string }; Returns: string
                           },
"touch_lesson":
{ Args: { "p_lesson_id": string }; Returns: undefined
                           },
"validate_certificate":
{ Args: { "p_code": string }; Returns: {
              "completed_at": string,"course_title": string,"holder_name": string,"institution_name": string,"issued_at": string,"revoked_at": string,"status": string,"workload_hours": number,"workload_label": string
            }[]
                           },
"write_audit":
{ Args: { "p_action": string,"p_entity_id": string,"p_entity_type": string,"p_metadata"?: Json }; Returns: undefined
                           }
          }
          Enums: {
            "app_role": "admin"|"student","certificate_release_mode": "manual"|"automatic","certificate_status": "issued"|"revoked","course_modality": "online"|"presencial"|"hibrido","course_status": "draft"|"published"|"archived","enrollment_request_status": "pending"|"approved"|"rejected"|"cancelled","enrollment_source": "self"|"admin"|"invitation","enrollment_status": "active"|"completed"|"suspended"|"revoked"|"expired","legal_document_kind": "terms"|"privacy","lesson_content_type": "video"|"text"|"pdf"|"material"|"external_link","pricing_type": "free"|"paid"|"on_request","privacy_request_kind": "support"|"data_correction"|"account_deletion","privacy_request_status": "open"|"in_progress"|"resolved"|"rejected","profile_status": "active"|"inactive","promotion_kind": "course_price"|"certificate_price"|"certificate_combo","promotion_target": "course"|"certificate"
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
            "app_role": ["admin", "student"],"certificate_release_mode": ["manual", "automatic"],"certificate_status": ["issued", "revoked"],"course_modality": ["online", "presencial", "hibrido"],"course_status": ["draft", "published", "archived"],"enrollment_request_status": ["pending", "approved", "rejected", "cancelled"],"enrollment_source": ["self", "admin", "invitation"],"enrollment_status": ["active", "completed", "suspended", "revoked", "expired"],"legal_document_kind": ["terms", "privacy"],"lesson_content_type": ["video", "text", "pdf", "material", "external_link"],"pricing_type": ["free", "paid", "on_request"],"privacy_request_kind": ["support", "data_correction", "account_deletion"],"privacy_request_status": ["open", "in_progress", "resolved", "rejected"],"profile_status": ["active", "inactive"],"promotion_kind": ["course_price", "certificate_price", "certificate_combo"],"promotion_target": ["course", "certificate"]
          }
        }
} as const
