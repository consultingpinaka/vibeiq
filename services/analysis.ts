import { supabase } from '@/lib/supabase';
import { Database } from '@/types/database';

type AnalysisRequest = Database['public']['Tables']['analysis_requests']['Row'];
type AnalysisRequestInsert = Database['public']['Tables']['analysis_requests']['Insert'];
type MessageScreenshot = Database['public']['Tables']['messages_screenshots']['Row'];
type MessageScreenshotInsert = Database['public']['Tables']['messages_screenshots']['Insert'];
type ApiResponse = Database['public']['Tables']['api_responses']['Row'];
type ApiResponseInsert = Database['public']['Tables']['api_responses']['Insert'];

export class AnalysisService {
  static async createAnalysisRequest(
    personId?: string,
    partnerName?: string,
    relationshipContext?: string,
    queryDetails?: any
  ): Promise<string | null> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error('No authenticated user');
      }

      const { data, error } = await supabase
        .from('analysis_requests')
        .insert({
          user_id: user.id,
          person_id: personId || null,
          partner_name: partnerName || null,
          relationship_context: relationshipContext || null,
          query_details: queryDetails || {},
          status: 'pending',
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      return data.id;
    } catch (error) {
      console.error('Create analysis request error:', error);
      return null;
    }
  }

  static async addMessage(
    analysisRequestId: string,
    content: string
  ): Promise<boolean> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error('No authenticated user');
      }

      const { error } = await supabase
        .from('messages_screenshots')
        .insert({
          analysis_request_id: analysisRequestId,
          user_id: user.id,
          type: 'message',
          content,
        });

      if (error) {
        throw error;
      }

      return true;
    } catch (error) {
      console.error('Add message error:', error);
      return false;
    }
  }

  static async addScreenshot(
    analysisRequestId: string,
    fileUrl: string,
    fileName?: string,
    fileSize?: number,
    metadata?: any
  ): Promise<boolean> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error('No authenticated user');
      }

      const { error } = await supabase
        .from('messages_screenshots')
        .insert({
          analysis_request_id: analysisRequestId,
          user_id: user.id,
          type: 'screenshot',
          file_url: fileUrl,
          file_name: fileName || null,
          file_size: fileSize || null,
          metadata: metadata || {},
        });

      if (error) {
        throw error;
      }

      return true;
    } catch (error) {
      console.error('Add screenshot error:', error);
      return false;
    }
  }

  static async saveApiResponse(
    analysisRequestId: string,
    personId: string,
    provider: string,
    model: string,
    responseData: any,
    analysisResult: any,
    tokenUsage?: {
      promptTokens?: number;
      completionTokens?: number;
      totalTokens?: number;
    },
    status: 'success' | 'error' | 'partial' = 'success',
    errorMessage?: string
  ): Promise<boolean> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error('No authenticated user');
      }

      const { error } = await supabase
        .from('api_responses')
        .insert({
          analysis_request_id: analysisRequestId,
          user_id: user.id,
          person_id: personId,
          provider,
          model,
          prompt_tokens: tokenUsage?.promptTokens || null,
          completion_tokens: tokenUsage?.completionTokens || null,
          total_tokens: tokenUsage?.totalTokens || null,
          response_data: responseData,
          analysis_result: analysisResult,
          status,
          error_message: errorMessage || null,
        });

      if (error) {
        throw error;
      }

      // Update analysis request status
      await supabase
        .from('analysis_requests')
        .update({ 
          status: status === 'success' ? 'completed' : 'failed' 
        })
        .eq('id', analysisRequestId);

      return true;
    } catch (error) {
      console.error('Save API response error:', error);
      return false;
    }
  }

  static async getAnalysisHistory(): Promise<AnalysisRequest[]> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error('No authenticated user');
      }

      const { data, error } = await supabase
        .from('person_analyses')
        .select(`
          *,
          persons!inner(
            name,
            relationship_type
          )
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return data || [];
    } catch (error) {
      console.error('Get analysis history error:', error);
      return [];
    }
  }

  static async getAnalysisDetails(analysisRequestId: string): Promise<{
    request: AnalysisRequest | null;
    messages: MessageScreenshot[];
    apiResponse: ApiResponse | null;
  }> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error('No authenticated user');
      }

      // Get analysis request
      const { data: request, error: requestError } = await supabase
        .from('analysis_requests')
        .select('*')
        .eq('id', analysisRequestId)
        .eq('user_id', user.id)
        .single();

      if (requestError) {
        throw requestError;
      }

      // Get messages and screenshots
      const { data: messages, error: messagesError } = await supabase
        .from('messages_screenshots')
        .select('*')
        .eq('analysis_request_id', analysisRequestId)
        .eq('user_id', user.id)
        .order('created_at', { ascending: true });

      if (messagesError) {
        throw messagesError;
      }

      // Get API response
      const { data: apiResponse, error: apiError } = await supabase
        .from('api_responses')
        .select('*')
        .eq('analysis_request_id', analysisRequestId)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      // API response might not exist yet, so don't throw error
      return {
        request,
        messages: messages || [],
        apiResponse: apiError ? null : apiResponse,
      };
    } catch (error) {
      console.error('Get analysis details error:', error);
      return {
        request: null,
        messages: [],
        apiResponse: null,
      };
    }
  }
}