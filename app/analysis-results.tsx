import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ChartBar as BarChart3, Chrome as Home, Share, ArrowLeft } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

export default function AnalysisResultsScreen() {
  const insets = useSafeAreaInsets();
  const { analysisId, personName } = useLocalSearchParams<{ analysisId: string; personName: string }>();
  const [analysis, setAnalysis] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  const goBack = () => {
    router.push('/(tabs)');
  };

  useEffect(() => {
    loadAnalysisResults();
  }, []);

  const loadAnalysisResults = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('person_analyses')
        .select('*')
        .eq('id', analysisId)
        .eq('user_id', user.id)
        .single();

      if (error) {
        throw error;
      }

      setAnalysis(data);
    } catch (error) {
      console.error('Load analysis error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const goHome = () => {
    router.push('/(tabs)');
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { paddingTop: 0 }]} edges={['left', 'right', 'bottom']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>Loading analysis results...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!analysis || !analysis.analysis_result) {
    return (
      <SafeAreaView style={[styles.container, { paddingTop: 0 }]} edges={['left', 'right', 'bottom']}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Analysis results not found</Text>
          <TouchableOpacity style={styles.homeButton} onPress={goHome}>
            <Home size={20} color="#FFFFFF" />
            <Text style={styles.homeButtonText}>Go Home</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const result = analysis.analysis_result;

  return (
    <SafeAreaView style={[styles.container, { paddingTop: 0 }]} edges={['left', 'right', 'bottom']}>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={['#667eea', '#764ba2']} style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <TouchableOpacity style={styles.backButton} onPress={goBack}>
            <ArrowLeft size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <BarChart3 size={32} color="#FFFFFF" />
            <Text style={styles.headerTitle}>Analysis Results</Text>
            <Text style={styles.headerSubtitle}>
              Analysis with {personName}
            </Text>
          </View>
        </LinearGradient>

        <View style={styles.resultsContent}>
          <View style={styles.scoreCard}>
            <Text style={styles.scoreLabel}>Overall Relationship Score</Text>
            <Text style={styles.scoreValue}>{result.overallScore || 0}/100</Text>
          </View>

          {result.individualPersonalityAnalysis && (
            <View style={styles.analysisSection}>
              <Text style={styles.sectionTitle}>Individual Personality Analysis</Text>
              <View style={styles.personalityContent}>
                <View style={styles.personalityItem}>
                  <Text style={styles.personalityLabel}>Communication Style:</Text>
                  <Text style={styles.personalityValue}>{result.individualPersonalityAnalysis.communicationStyle}</Text>
                </View>
                <View style={styles.personalityItem}>
                  <Text style={styles.personalityLabel}>Emotional Intelligence:</Text>
                  <Text style={styles.personalityValue}>{result.individualPersonalityAnalysis.emotionalIntelligence}/100</Text>
                </View>
                <View style={styles.personalityItem}>
                  <Text style={styles.personalityLabel}>Attachment Style:</Text>
                  <Text style={styles.personalityValue}>{result.individualPersonalityAnalysis.attachmentStyle}</Text>
                </View>
                {result.individualPersonalityAnalysis.personalityTraits && (
                  <View style={styles.personalityTraits}>
                    <Text style={styles.personalityLabel}>Key Traits:</Text>
                    {result.individualPersonalityAnalysis.personalityTraits.map((trait: string, index: number) => (
                      <Text key={index} style={styles.traitText}>• {trait}</Text>
                    ))}
                  </View>
                )}
              </View>
            </View>
          )}

          {result.interestAnalysis && (
            <View style={styles.analysisSection}>
              <Text style={styles.sectionTitle}>Interest Analysis</Text>
              <View style={styles.interestContent}>
                <View style={styles.interestCategory}>
                  <Text style={styles.interestCategoryTitle}>Signs of Interest</Text>
                  {result.interestAnalysis.signsOfInterest?.map((sign: string, index: number) => (
                    <View key={index} style={styles.interestItem}>
                      <View style={[styles.interestDot, { backgroundColor: '#10B981' }]} />
                      <Text style={styles.interestText}>{sign}</Text>
                    </View>
                  ))}
                </View>
                <View style={styles.interestCategory}>
                  <Text style={styles.interestCategoryTitle}>Signs of Limitations/Neutrality</Text>
                  {result.interestAnalysis.signsOfLimitations?.map((limitation: string, index: number) => (
                    <View key={index} style={styles.interestItem}>
                      <View style={[styles.interestDot, { backgroundColor: '#F59E0B' }]} />
                      <Text style={styles.interestText}>{limitation}</Text>
                    </View>
                  ))}
                  {result.interestAnalysis.neutralityIndicators?.map((indicator: string, index: number) => (
                    <View key={index} style={styles.interestItem}>
                      <View style={[styles.interestDot, { backgroundColor: '#6B7280' }]} />
                      <Text style={styles.interestText}>{indicator}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          )}

          {result.probabilityOfRomanticRelationship && (
            <View style={styles.analysisSection}>
              <Text style={styles.sectionTitle}>Probability of Romantic Relationship</Text>
              <View style={styles.probabilityContent}>
                <View style={styles.probabilityHeader}>
                  <Text style={styles.probabilityScore}>{result.probabilityOfRomanticRelationship.probabilityEstimate}%</Text>
                  <Text style={styles.probabilityTimeline}>{result.probabilityOfRomanticRelationship.timelineAssessment}</Text>
                </View>
                
                <View style={styles.probabilityFactors}>
                  <View style={styles.factorCategory}>
                    <Text style={styles.factorTitle}>Key Factors Favoring Romance</Text>
                    {result.probabilityOfRomanticRelationship.keyFactorsFavoringRomance?.map((factor: string, index: number) => (
                      <View key={index} style={styles.factorItem}>
                        <View style={[styles.factorDot, { backgroundColor: '#10B981' }]} />
                        <Text style={styles.factorText}>{factor}</Text>
                      </View>
                    ))}
                  </View>
                  
                  <View style={styles.factorCategory}>
                    <Text style={styles.factorTitle}>Factors Cautioning</Text>
                    {result.probabilityOfRomanticRelationship.factorsCautioning?.map((caution: string, index: number) => (
                      <View key={index} style={styles.factorItem}>
                        <View style={[styles.factorDot, { backgroundColor: '#EF4444' }]} />
                        <Text style={styles.factorText}>{caution}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            </View>
          )}

          {result.finalTips && (
            <View style={styles.analysisSection}>
              <Text style={styles.sectionTitle}>Final Tips</Text>
              <View style={styles.tipsContent}>
                {result.finalTips.strengths && (
                  <View style={styles.tipCategory}>
                    <Text style={styles.tipCategoryTitle}>Strengths</Text>
                    {result.finalTips.strengths.map((strength: string, index: number) => (
                      <View key={index} style={styles.tipItem}>
                        <View style={[styles.strengthDot]} />
                        <Text style={styles.tipText}>{strength}</Text>
                      </View>
                    ))}
                  </View>
                )}
                
                {result.finalTips.areasOfConcern && (
                  <View style={styles.tipCategory}>
                    <Text style={styles.tipCategoryTitle}>Areas of Concern</Text>
                    {result.finalTips.areasOfConcern.map((concern: string, index: number) => (
                      <View key={index} style={styles.tipItem}>
                        <View style={[styles.concernDot]} />
                        <Text style={styles.tipText}>{concern}</Text>
                      </View>
                    ))}
                  </View>
                )}
                
                {result.finalTips.immediateActions && (
                  <View style={styles.tipCategory}>
                    <Text style={styles.tipCategoryTitle}>Immediate Actions</Text>
                    {result.finalTips.immediateActions.map((action: string, index: number) => (
                      <View key={index} style={styles.tipItem}>
                        <Text style={styles.tipNumber}>{index + 1}</Text>
                        <Text style={styles.tipText}>{action}</Text>
                      </View>
                    ))}
                  </View>
                )}
                
                {result.finalTips.communicationAdvice && (
                  <View style={styles.tipCategory}>
                    <Text style={styles.tipCategoryTitle}>Communication Advice</Text>
                    {result.finalTips.communicationAdvice.map((advice: string, index: number) => (
                      <View key={index} style={styles.tipItem}>
                        <Text style={styles.tipNumber}>{index + 1}</Text>
                        <Text style={styles.tipText}>{advice}</Text>
                      </View>
                    ))}
                  </View>
                )}
                
                {result.finalTips.thingsToAvoid && (
                  <View style={styles.tipCategory}>
                    <Text style={styles.tipCategoryTitle}>Things to Avoid</Text>
                    {result.finalTips.thingsToAvoid.map((avoid: string, index: number) => (
                      <View key={index} style={styles.tipItem}>
                        <View style={[styles.avoidDot]} />
                        <Text style={styles.tipText}>{avoid}</Text>
                      </View>
                    ))}
                  </View>
                )}
                
                {result.finalTips.longTermStrategy && (
                  <View style={styles.tipCategory}>
                    <Text style={styles.tipCategoryTitle}>Long-term Strategy</Text>
                    <Text style={styles.strategyText}>{result.finalTips.longTermStrategy}</Text>
                  </View>
                )}
              </View>
            </View>
          )}

          <TouchableOpacity style={styles.homeButton} onPress={goHome}>
            <Home size={20} color="#FFFFFF" />
            <Text style={styles.homeButtonText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  errorText: {
    fontSize: 18,
    color: '#EF4444',
    marginBottom: 24,
    textAlign: 'center',
  },
  content: {
    flex: 1,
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
  header: {
    paddingBottom: 12,
  },
  headerContent: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 16,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
  },
  resultsContent: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  scoreCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    boxShadow: '0px 2px 8px rgba(0,0,0,0.1)',
    marginBottom: 24,
  },
  scoreLabel: {
    fontSize: 16,
    color: '#6B7280',
    marginBottom: 8,
  },
  scoreValue: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#8B5CF6',
    marginBottom: 8,
  },
  probabilityText: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '500',
  },
  analysisSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    boxShadow: '0px 1px 4px rgba(0,0,0,0.05)',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  analysisText: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
  },
  personalityContent: {
    gap: 12,
  },
  personalityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  personalityLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    minWidth: 120,
  },
  personalityValue: {
    fontSize: 14,
    color: '#374151',
    flex: 1,
  },
  personalityTraits: {
    marginTop: 8,
  },
  traitText: {
    fontSize: 14,
    color: '#4B5563',
    marginLeft: 128,
    marginBottom: 4,
  },
  interestContent: {
    gap: 16,
  },
  interestCategory: {
    gap: 8,
  },
  interestCategoryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  interestItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 6,
  },
  interestDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  interestText: {
    fontSize: 14,
    color: '#4B5563',
    flex: 1,
  },
  probabilityContent: {
    gap: 16,
  },
  probabilityHeader: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
  },
  probabilityScore: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#8B5CF6',
    marginBottom: 4,
  },
  probabilityTimeline: {
    fontSize: 14,
    color: '#6B7280',
    textTransform: 'capitalize',
  },
  probabilityFactors: {
    gap: 16,
  },
  factorCategory: {
    gap: 8,
  },
  factorTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  factorItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 6,
  },
  factorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  factorText: {
    fontSize: 14,
    color: '#4B5563',
    flex: 1,
  },
  tipsContent: {
    gap: 16,
  },
  tipCategory: {
    gap: 8,
  },
  tipCategoryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 8,
  },
  tipNumber: {
    backgroundColor: '#8B5CF6',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    width: 20,
    height: 20,
    borderRadius: 10,
    textAlign: 'center',
    lineHeight: 20,
  },
  tipText: {
    fontSize: 14,
    color: '#4B5563',
    flex: 1,
    lineHeight: 20,
  },
  avoidDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  strengthDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  concernDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F59E0B',
  },
  strategyText: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 20,
    fontStyle: 'italic',
  },
  listItem: {
    marginBottom: 8,
  },
  listItemText: {
    fontSize: 15,
    color: '#4B5563',
    lineHeight: 22,
  },
  actionItem: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'flex-start',
  },
  actionNumber: {
    backgroundColor: '#8B5CF6',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    width: 24,
    height: 24,
    borderRadius: 12,
    textAlign: 'center',
    lineHeight: 24,
    marginRight: 12,
  },
  actionText: {
    flex: 1,
    fontSize: 15,
    color: '#374151',
    lineHeight: 22,
  },
  homeButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  homeButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});