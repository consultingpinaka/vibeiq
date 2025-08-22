import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Clock, TrendingUp, Heart, Calendar, ChartBar as BarChart3, ArrowLeft, ChartBar as BarChart, RefreshCw } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { AnalysisService } from '@/services/analysis';
import { AuthService } from '@/services/auth';
import type { Database } from '@/types/database';
import { RefundService } from '@/services/refund';
import { StripeRefundSyncService } from '@/services/stripe-refund-sync';
import { supabase } from '@/lib/supabase';

type PersonAnalysisWithRefund = Database['public']['Tables']['person_analyses']['Row'] & {
  persons?: {
    name: string;
    relationship_type: string;
  };
  isRefunded: boolean;
  refundProcessing: boolean;
};

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [analysisHistory, setAnalysisHistory] = useState<PersonAnalysisWithRefund[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const goHome = () => {
    router.push('/(tabs)');
  };

  useEffect(() => {
    loadAnalysisHistory();
  }, []);

  const loadAnalysisHistory = async () => {
    try {
      // Try to sync refund status with Stripe, but don't fail if it doesn't work
      try {
        await StripeRefundSyncService.syncRefundStatus();
      } catch (syncError) {
        console.log('Refund sync failed, continuing without sync:', syncError);
      }
      
      // Check if user is authenticated before loading history
      const currentUser = await AuthService.getCurrentUser();
      if (!currentUser) {
        console.log('No authenticated user found');
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get analysis history with person details
      const { data: analyses, error: analysisError } = await supabase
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

      if (analysisError) {
        console.error('Error loading analysis history:', analysisError);
        return;
      }

      // Map analysis history with refund status from database column
      const analysisWithRefundStatus = (analyses || []).map(analysis => ({
        ...analysis,
        isRefunded: analysis.refunded === true,
        refundProcessing: false,
      }));

      setAnalysisHistory(analysisWithRefundStatus);
    } catch (error) {
      console.error('Error loading analysis history:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return '#10B981';
      case 'success': return '#10B981';
      case 'processing': return '#F59E0B';
      case 'failed': return '#EF4444';
      case 'error': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'completed': return 'Completed';
      case 'success': return 'Completed';
      case 'processing': return 'Processing';
      case 'failed': return 'Failed';
      case 'error': return 'Failed';
      case 'pending': return 'Pending';
      default: return 'Unknown';
    }
  };

  const processRefund = async (analysisId: string) => {
    // Find the analysis
    const analysis = analysisHistory.find(a => a.id === analysisId);
    if (!analysis) return;

    // Check if already refunded
    if (analysis.isRefunded) {
      Alert.alert('Already Refunded', 'This analysis has already been refunded.');
      return;
    }

    Alert.alert(
      'Confirm Refund',
      `Are you sure you want to request a refund for the analysis with ${analysis.persons?.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Yes, Refund', style: 'destructive', onPress: () => executeRefund(analysisId) }
      ]
    );
  };

  const executeRefund = async (analysisId: string) => {
    const analysis = analysisHistory.find(a => a.id === analysisId);
    if (!analysis) return;

    // Set processing state for this specific analysis
    setAnalysisHistory(prev => 
      prev.map(a => 
        a.id === analysisId 
          ? { ...a, refundProcessing: true }
          : a
      )
    );

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'User not authenticated.');
        setAnalysisHistory(prev => 
          prev.map(a => 
            a.id === analysisId 
              ? { ...a, refundProcessing: false }
              : a
          )
        );
        return;
      }

      // Get the specific payment for this analysis based on date proximity
      const analysisDate = new Date(analysis.created_at || '');
      const startDate = new Date(analysisDate.getTime() - 24 * 60 * 60 * 1000); // 24 hours before
      const endDate = new Date(analysisDate.getTime() + 24 * 60 * 60 * 1000); // 24 hours after

      const { data: orders, error: ordersError } = await supabase
        .from('stripe_user_orders')
        .select('*')
        .eq('order_status', 'completed')
        .gte('order_date', startDate.toISOString())
        .lte('order_date', endDate.toISOString())
        .order('order_date', { ascending: false })
        .limit(1);

      if (ordersError || !orders || orders.length === 0) {
        Alert.alert('Error', `No matching payment found for this analysis. Please contact support with analysis ID: ${analysisId}`);
        setAnalysisHistory(prev => 
          prev.map(a => 
            a.id === analysisId 
              ? { ...a, refundProcessing: false }
              : a
          )
        );
        return;
      }
      
      const matchingOrder = orders[0];

      const result = await RefundService.processRefund({
        customerId: matchingOrder.customer_id,
        paymentIntentId: matchingOrder.payment_intent_id,
        amount: matchingOrder.amount_total,
        reason: `Analysis ${analysisId} - ${analysis.status === 'processing' ? 'Processing delayed' : 'Analysis failed'} - user requested refund`,
      });

      if (result.success) {
        // Update the analysis status in the database immediately
        const { error: updateError } = await supabase
          .from('person_analyses')
          .update({ 
            refunded: true,
            refunded_at: new Date().toISOString(),
            refund_reason: `${analysis.status === 'processing' ? 'Processing delayed' : 'Analysis failed'} - user requested refund`,
          })
          .eq('id', analysisId)
          .eq('user_id', user.id);

        if (updateError) {
          console.error('Error updating analysis status:', updateError);
          Alert.alert('Warning', 'Refund processed but failed to update status. Please refresh the page.');
        }

        // Update local state immediately
        setAnalysisHistory(prev => 
          prev.map(a => 
            a.id === analysisId 
              ? { 
                  ...a, 
                  isRefunded: true, 
                  refundProcessing: false,
                  refunded: true,
                  refunded_at: new Date().toISOString(),
                }
              : a
          )
        );

        Alert.alert(
          'Refund Processed',
          'Your refund has been processed successfully. It may take 5-10 business days to appear in your account.',
          [
            {
              text: 'OK',
              onPress: () => {
                loadAnalysisHistory();
              },
            },
          ]
        );
      } else {
        Alert.alert('Refund Failed', result.error || 'Failed to process refund. Please contact support.');
        // Reset processing state on error
        setAnalysisHistory(prev => 
          prev.map(a => 
            a.id === analysisId 
              ? { ...a, refundProcessing: false }
              : a
          )
        );
      }
    } catch (error) {
      console.error('Refund error:', error);
      Alert.alert('Error', `Failed to process refund: ${error.message}. Please try again or contact support.`);
      
      // Reset processing state on error
      setAnalysisHistory(prev => 
        prev.map(a => 
          a.id === analysisId 
            ? { ...a, refundProcessing: false }
            : a
        )
      );
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { paddingTop: 0 }]} edges={['left', 'right', 'bottom']}>
        <LinearGradient colors={['#667eea', '#764ba2']} style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <TouchableOpacity style={styles.backButton} onPress={goHome}>
            <ArrowLeft size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Analysis History</Text>
          <View style={{ marginTop: 4 }}>
            <Text style={styles.headerSubtitle}>Your relationship analyses will appear here once you start using the analyze feature.</Text>
            <Text style={styles.headerSubtitle}>Track your relationship journey over time.</Text>
          </View>
        </LinearGradient>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>Loading your analysis history...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { paddingTop: 0 }]} edges={['left', 'right', 'bottom']}>
      <LinearGradient colors={['#667eea', '#764ba2']} style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <TouchableOpacity style={styles.backButton} onPress={goHome}>
          <ArrowLeft size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <View style={styles.iconContainer}>
            <BarChart size={32} color="#FFFFFF" />
          </View>
          <Text style={styles.headerTitle}>Analysis History</Text>
          <Text style={styles.headerSubtitle}>
            Track your relationship insights over time
          </Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {analysisHistory.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
              <Clock size={48} color="#8B5CF6" />
            </View>
            <Text style={styles.emptyTitle}>No Analysis History Yet</Text>
            <Text style={styles.emptyDescription}>
              Your relationship analyses will appear here once you start using the analyze feature.
              Each analysis helps you track your relationship progress over time.
            </Text>

            <View style={styles.featureList}>
              <View style={styles.featureItem}>
                <TrendingUp size={20} color="#8B5CF6" />
                <Text style={styles.featureText}>Track progress over time</Text>
              </View>
              <View style={styles.featureItem}>
                <Heart size={20} color="#8B5CF6" />
                <Text style={styles.featureText}>Compare relationship scores</Text>
              </View>
              <View style={styles.featureItem}>
                <Clock size={20} color="#8B5CF6" />
                <Text style={styles.featureText}>View past recommendations</Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.historyList}>
            {analysisHistory.map((analysis) => {
              // Use status directly from person_analyses
              const analysisStatus = analysis.status || 'pending';
              
              const handleCardPress = () => {
                router.push({
                  pathname: '/analysis-results',
                  params: { 
                    analysisId: analysis.id,
                    personName: analysis.persons?.name || 'Unknown Person'
                  }
                });
              };
              
              return (
                <View key={analysis.id} style={styles.historyCard}>
                  <TouchableOpacity 
                    style={styles.cardContent} 
                    onPress={analysisStatus === 'failed' ? undefined : handleCardPress}
                    disabled={analysisStatus === 'failed'}
                  >
                    <View style={styles.cardHeader}>
                      <View style={styles.cardTitleContainer}>
                        <BarChart3 size={20} color="#8B5CF6" />
                        <Text style={styles.cardTitle}>
                          Analysis with {analysis.persons?.name || 'Unknown Person'}
                        </Text>
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: getStatusColor(analysisStatus) }]}>
                        <Text style={styles.statusText}>{getStatusText(analysisStatus)}</Text>
                      </View>
                    </View>

                    <View style={styles.cardDetails}>
                      <View style={styles.cardRow}>
                        <Calendar size={16} color="#6B7280" />
                        <Text style={styles.cardDate}>{formatDate(analysis.created_at || new Date().toISOString())}</Text>
                      </View>

                      <Text style={styles.relationshipType}>
                        {analysis.persons?.relationship_type?.replace('_', ' ') || 'Unknown relationship'}
                      </Text>

                      {analysis.analysis_result && (
                        <View style={styles.scoreContainer}>
                          <View style={styles.scoreItem}>
                            <Text style={styles.scoreLabel}>Overall Score</Text>
                            <Text style={styles.scoreValue}>{analysis.analysis_result.overallScore || 0}/100</Text>
                          </View>
                          <View style={styles.scoreItem}>
                            <Text style={styles.scoreLabel}>Success Rate</Text>
                            <Text style={styles.scoreValue}>{analysis.analysis_result.probability || 0}%</Text>
                          </View>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                  
                  {(analysisStatus === 'processing' || analysisStatus === 'failed') && (
                    <View style={styles.refundSection}>
                      <Text style={styles.refundText}>
                        {analysis.isRefunded
                          ? 'Refund has been processed. It may take 5-10 business days to appear in your account.'
                          : analysisStatus === 'processing' 
                            ? 'Analysis is taking longer than expected. You can request a refund if needed.'
                            : 'Analysis failed due to technical issues. Click below to process your refund.'
                        }
                      </Text>
                      {!analysis.isRefunded && (
                        <TouchableOpacity
                          style={[
                            styles.refundButton, 
                            (analysis.refundProcessing || analysis.isRefunded) && styles.refundButtonDisabled
                          ]}
                          onPress={() => processRefund(analysis.id)}
                          disabled={analysis.refundProcessing || analysis.isRefunded}
                        >
                          {analysis.refundProcessing ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <>
                              <RefreshCw size={16} color="#FFFFFF" />
                              <Text style={styles.refundButtonText}>
                                {analysisStatus === 'processing' ? 'Request Refund' : 'Process Refund'}
                              </Text>
                            </>
                          )}
                        </TouchableOpacity>
                      )}
                      {analysis.isRefunded && (
                        <View style={styles.refundedBadge}>
                          <Text style={styles.refundedText}>✓ Refund Processed</Text>
                        </View>
                      )}
                    </View>
                  )}
                  
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    paddingBottom: 8,
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    top: 40,
    left: 24,
    zIndex: 1,
    padding: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: 20,
  },
  headerContent: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 2,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 16,
  },
  emptyState: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    marginTop: -16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    boxShadow: '0px 2px 8px rgba(0,0,0,0.1)',
  },
  emptyIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 12,
    textAlign: 'center',
  },
  emptyDescription: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  featureList: {
    width: '100%',
    gap: 16,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
  },
  featureText: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '500',
  },
  historyList: {
    marginTop: 8,
    gap: 16,
    paddingBottom: 24,
  },
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    boxShadow: '0px 2px 8px rgba(0,0,0,0.1)',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  cardTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  cardContent: {
    flex: 1,
  },
  cardDetails: {
    gap: 12,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardDate: {
    fontSize: 14,
    color: '#6B7280',
  },
  cardContext: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 20,
  },
  scoreContainer: {
    flexDirection: 'row',
    gap: 24,
    marginTop: 8,
  },
  scoreItem: {
    alignItems: 'center',
  },
  scoreLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  scoreValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#8B5CF6',
  },
  relationshipType: {
    fontSize: 12,
    color: '#6B7280',
    textTransform: 'capitalize',
    marginTop: 2,
  },
  refundSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    alignItems: 'center',
  },
  refundText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 20,
  },
  refundButton: {
    backgroundColor: '#EF4444',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  refundButtonDisabled: {
    opacity: 0.6,
  },
  refundButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  refundedBadge: {
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  refundedText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});