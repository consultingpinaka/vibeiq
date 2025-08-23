export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          name: string | null;
          age: number | null;
          relationship_status: 'single' | 'dating' | 'engaged' | 'married' | 'complicated' | null;
          partner_name: string | null;
          relationship_duration: string | null;
          additional_details: string | null;
          date_of_birth: string | null;
          sex: 'male' | 'female' | 'other' | null;
          current_job: string | null;
          location: string | null;
          native_country: string | null;
          hobbies: string | null;
          more_about_you: string | null;
          onboarding_completed: boolean | null;
          contact_number: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          email: string;
          name?: string | null;
          age?: number | null;
          relationship_status?: 'single' | 'dating' | 'engaged' | 'married' | 'complicated' | null;
          partner_name?: string | null;
          relationship_duration?: string | null;
          additional_details?: string | null;
          date_of_birth?: string | null;
          sex?: 'male' | 'female' | 'other' | null;
          current_job?: string | null;
          location?: string | null;
          native_country?: string | null;
          hobbies?: string | null;
          more_about_you?: string | null;
          onboarding_completed?: boolean | null;
          contact_number?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          email?: string;
          name?: string | null;
          age?: number | null;
          relationship_status?: 'single' | 'dating' | 'engaged' | 'married' | 'complicated' | null;
          partner_name?: string | null;
          relationship_duration?: string | null;
          additional_details?: string | null;
          date_of_birth?: string | null;
          sex?: 'male' | 'female' | 'other' | null;
          current_job?: string | null;
          location?: string | null;
          native_country?: string | null;
          hobbies?: string | null;
          more_about_you?: string | null;
          onboarding_completed?: boolean | null;
          contact_number?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
      };
      analysis_requests: {
        Row: {
          id: string;
          user_id: string;
          partner_name: string | null;
          relationship_context: string | null;
          query_details: any | null;
          status: 'pending' | 'processing' | 'completed' | 'failed' | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          partner_name?: string | null;
          relationship_context?: string | null;
          query_details?: any | null;
          status?: 'pending' | 'processing' | 'completed' | 'failed' | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          partner_name?: string | null;
          relationship_context?: string | null;
          query_details?: any | null;
          status?: 'pending' | 'processing' | 'completed' | 'failed' | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
      };
      messages_screenshots: {
        Row: {
          id: string;
          analysis_request_id: string;
          user_id: string;
          type: 'message' | 'screenshot';
          content: string | null;
          file_url: string | null;
          file_name: string | null;
          file_size: number | null;
          metadata: any | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          analysis_request_id: string;
          user_id: string;
          type: 'message' | 'screenshot';
          content?: string | null;
          file_url?: string | null;
          file_name?: string | null;
          file_size?: number | null;
          metadata?: any | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          analysis_request_id?: string;
          user_id?: string;
          type?: 'message' | 'screenshot';
          content?: string | null;
          file_url?: string | null;
          file_name?: string | null;
          file_size?: number | null;
          metadata?: any | null;
          created_at?: string | null;
        };
      };
      api_responses: {
        Row: {
          id: string;
          analysis_request_id: string;
          user_id: string;
          provider: string;
          model: string;
          prompt_tokens: number | null;
          completion_tokens: number | null;
          total_tokens: number | null;
          response_data: any | null;
          analysis_result: any | null;
          status: 'success' | 'error' | 'partial' | null;
          error_message: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          analysis_request_id: string;
          user_id: string;
          provider?: string;
          model?: string;
          prompt_tokens?: number | null;
          completion_tokens?: number | null;
          total_tokens?: number | null;
          response_data?: any | null;
          analysis_result?: any | null;
          status?: 'success' | 'error' | 'partial' | null;
          error_message?: string | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          analysis_request_id?: string;
          user_id?: string;
          provider?: string;
          model?: string;
          prompt_tokens?: number | null;
          completion_tokens?: number | null;
          total_tokens?: number | null;
          response_data?: any | null;
          analysis_result?: any | null;
          status?: 'success' | 'error' | 'partial' | null;
          error_message?: string | null;
          created_at?: string | null;
        };
      };
      persons: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          age: number;
          relationship_type: 'romantic' | 'work_colleague' | 'friendship' | 'other';
          more_about_person: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          age: number;
          relationship_type: 'romantic' | 'work_colleague' | 'friendship' | 'other';
          more_about_person?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          age?: number;
          relationship_type?: 'romantic' | 'work_colleague' | 'friendship' | 'other';
          more_about_person?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
      };
      person_analyses: {
        Row: {
          id: string;
          user_id: string;
          person_id: string;
          analysis_request_id: string | null;
          chat_screenshots: any | null;
          chat_text_file_url: string | null;
          additional_details: string | null;
          analysis_result: any | null;
          status: 'pending' | 'processing' | 'completed' | 'failed' | null;
          refunded: boolean;
          refunded_at: string | null;
          refund_reason: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          person_id: string;
          analysis_request_id?: string | null;
          chat_screenshots?: any | null;
          chat_text_file_url?: string | null;
          additional_details?: string | null;
          analysis_result?: any | null;
          status?: 'pending' | 'processing' | 'completed' | 'failed' | null;
          refunded?: boolean;
          refunded_at?: string | null;
          refund_reason?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          person_id?: string;
          analysis_request_id?: string | null;
          chat_screenshots?: any | null;
          chat_text_file_url?: string | null;
          additional_details?: string | null;
          analysis_result?: any | null;
          status?: 'pending' | 'processing' | 'completed' | 'failed' | null;
          refunded?: boolean;
          refunded_at?: string | null;
          refund_reason?: string | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
      };
      documents: {
        Row: {
          id: string;
          user_id: string;
          analysis_request_id: string | null;
          person_id: string | null;
          file_name: string;
          file_size: number | null;
          mime_type: string | null;
          content: string | null;
          file_url: string | null;
          metadata: any | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          analysis_request_id?: string | null;
          person_id?: string | null;
          file_name: string;
          file_size?: number | null;
          mime_type?: string | null;
          content?: string | null;
          file_url?: string | null;
          metadata?: any | null;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          analysis_request_id?: string | null;
          person_id?: string | null;
          file_name?: string;
          file_size?: number | null;
          mime_type?: string | null;
          content?: string | null;
          file_url?: string | null;
          metadata?: any | null;
          created_at?: string | null;
        };
      };
    };
  };
}