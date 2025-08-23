import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Camera, MessageSquare, Send, X, Plus, ArrowLeft } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { AuthService } from '@/services/auth';
import { OpenAIService } from '@/services/openai';
import { AnalysisResult } from '@/types/user';

export default function AnalyzeScreen() {
  const router = useRouter();
  const [messages, setMessages] = useState<string[]>(['']);
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);

  const goHome = () => {
    router.push('/(tabs)');
  };

  const addMessageField = () => {
    setMessages([...messages, '']);
  };

  const updateMessage = (index: number, text: string) => {
    const newMessages = [...messages];
    newMessages[index] = text;
    setMessages(newMessages);
  };

  const removeMessage = (index: number) => {
    if (messages.length > 1) {
      const newMessages = messages.filter((_, i) => i !== index);
      setMessages(newMessages);
    }
  };

  const pickImage = async () => {
    try {
      // Request both media library and camera permissions
      const [mediaLibraryPermission, cameraPermission] = await Promise.all([
        ImagePicker.requestMediaLibraryPermissionsAsync(),
        ImagePicker.requestCameraPermissionsAsync()
      ]);
    
      if (mediaLibraryPermission.status !== 'granted') {
        Alert.alert(
          'Permission Required', 
          'VibeIQ needs access to your photo library to upload screenshots. Please enable photo library access in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => ImagePicker.requestMediaLibraryPermissionsAsync() }
          ]
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [9, 16],
        quality: 0.8,
        allowsMultipleSelection: false,
        exif: false,
        base64: false,
      });

      if (!result.canceled && result.assets[0]) {
        console.log('Screenshot selected:', result.assets[0].uri);
        setScreenshots([...screenshots, result.assets[0].uri]);
      }
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert(
        'Upload Error', 
        'Failed to select image. Please check your permissions and try again.',
        [
          { text: 'OK' },
          { text: 'Check Permissions', onPress: () => ImagePicker.requestMediaLibraryPermissionsAsync() }
        ]
      );
    }
  };

  const removeScreenshot = (index: number) => {
    const newScreenshots = screenshots.filter((_, i) => i !== index);
    setScreenshots(newScreenshots);
  };

  const handleAnalyze = async () => {
    const filteredMessages = messages.filter(msg => msg.trim().length > 0);
    
    if (filteredMessages.length === 0 && screenshots.length === 0) {
      Alert.alert('No Content', 'Please add some messages or screenshots to analyze.');
      return;
    }

    try {
      setIsAnalyzing(true);
      const user = await AuthService.getCurrentUser();
      
      if (!user) {
        Alert.alert('Error', 'Please complete your profile first.');
        return;
      }

      const result = await OpenAIService.analyzeRelationship(
        'temp-person-id', // This would need to be updated to use actual person ID
        filteredMessages,
        screenshots,
        {
          name: user.name,
          age: user.age,
          relationshipStatus: user.relationshipStatus,
          relationshipDuration: user.relationshipDuration,
          additionalDetails: user.additionalDetails,
        }
      );

      setAnalysisResult(result);
    } catch (error) {
      Alert.alert('Error', 'Failed to analyze your relationship data. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const startNewAnalysis = () => {
    setAnalysisResult(null);
    setMessages(['']);
    setScreenshots([]);
  };

  if (analysisResult) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView style={styles.resultsContainer} showsVerticalScrollIndicator={false}>
          <LinearGradient
            colors={['#667eea', '#764ba2']}
            style={styles.resultsHeader}
          >
            <TouchableOpacity style={styles.backButton} onPress={goHome}>
              <ArrowLeft size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.resultsTitle}>Analysis Results</Text>
            <Text style={styles.resultsSubtitle}>
              Generated on {analysisResult.createdAt.toLocaleDateString()}
            </Text>
          </LinearGradient>
          <View style={styles.resultsContent}>
            <View style={styles.scoreCard}>
              <Text style={styles.scoreLabel}>Overall Relationship Score</Text>
              <Text style={styles.scoreValue}>{analysisResult.overallScore}/100</Text>
              <Text style={styles.probabilityText}>
                Success Probability: {analysisResult.probability}%
              </Text>
            </View>
            <View style={styles.analysisSection}>
              <Text style={styles.sectionTitle}>Detailed Analysis</Text>
              <Text style={styles.analysisText}>{analysisResult.detailedAnalysis}</Text>
            </View>
            
            {analysisResult.individualPersonalityAnalysis && (
              <View style={styles.analysisSection}>
                <Text style={styles.sectionTitle}>Individual Personality Analysis</Text>
                <View style={styles.personalityContent}>
                  <View style={styles.personalityItem}>
                    <Text style={styles.personalityLabel}>Communication Style:</Text>
                    <Text style={styles.personalityValue}>{analysisResult.individualPersonalityAnalysis.communicationStyle}</Text>
                  </View>
                  <View style={styles.personalityItem}>
                    <Text style={styles.personalityLabel}>Emotional Intelligence:</Text>
                    <Text style={styles.personalityValue}>{analysisResult.individualPersonalityAnalysis.emotionalIntelligence}/100</Text>
                  </View>
                  <View style={styles.personalityItem}>
                    <Text style={styles.personalityLabel}>Attachment Style:</Text>
                    <Text style={styles.personalityValue}>{analysisResult.individualPersonalityAnalysis.attachmentStyle}</Text>
                  </View>
                </View>
              </View>
            )}

            {analysisResult.interestAnalysis && (
              <View style={styles.analysisSection}>
                <Text style={styles.sectionTitle}>Interest Analysis</Text>
                <View style={styles.interestContent}>
                  <View style={styles.interestCategory}>
                    <Text style={styles.interestCategoryTitle}>Signs of Interest</Text>
                    {analysisResult.interestAnalysis.signsOfInterest?.map((sign: string, index: number) => (
                      <View key={index} style={styles.interestItem}>
                        <View style={[styles.interestDot, { backgroundColor: '#10B981' }]} />
                        <Text style={styles.interestText}>{sign}</Text>
                      </View>
                    ))}
                  </View>
                  <View style={styles.interestCategory}>
                    <Text style={styles.interestCategoryTitle}>Signs of Limitations/Neutrality</Text>
                    {analysisResult.interestAnalysis.signsOfLimitations?.map((limitation: string, index: number) => (
                      <View key={index} style={styles.interestItem}>
                        <View style={[styles.interestDot, { backgroundColor: '#F59E0B' }]} />
                        <Text style={styles.interestText}>{limitation}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            )}

            {analysisResult.probabilityOfRomanticRelationship && (
              <View style={styles.analysisSection}>
                <Text style={styles.sectionTitle}>Probability of Romantic Relationship</Text>
                <View style={styles.probabilityContent}>
                  <View style={styles.probabilityHeader}>
                    <Text style={styles.probabilityScore}>{analysisResult.probabilityOfRomanticRelationship.probabilityEstimate}%</Text>
                    <Text style={styles.probabilityTimeline}>{analysisResult.probabilityOfRomanticRelationship.timelineAssessment}</Text>
                  </View>
                  
                  <View style={styles.probabilityFactors}>
                    <View style={styles.factorCategory}>
                      <Text style={styles.factorTitle}>Key Factors Favoring Romance</Text>
                      {analysisResult.probabilityOfRomanticRelationship.keyFactorsFavoringRomance?.map((factor: string, index: number) => (
                        <View key={index} style={styles.factorItem}>
                          <View style={[styles.factorDot, { backgroundColor: '#10B981' }]} />
                          <Text style={styles.factorText}>{factor}</Text>
                        </View>
                      ))}
                    </View>
                    
                    <View style={styles.factorCategory}>
                      <Text style={styles.factorTitle}>Factors Cautioning</Text>
                      {analysisResult.probabilityOfRomanticRelationship.factorsCautioning?.map((caution: string, index: number) => (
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

            <View style={styles.analysisSection}>
              <Text style={styles.sectionTitle}>Strengths</Text>
              {analysisResult.strengths.map((strength, index) => (
                <View key={index} style={styles.listItem}>
                  <Text style={styles.listItemText}>{strength}</Text>
                </View>
              ))}
            </View>
            <View style={styles.analysisSection}>
              <Text style={styles.sectionTitle}>Areas of Concern</Text>
              {analysisResult.concerns.map((concern, index) => (
                <View key={index} style={styles.listItem}>
                  <Text style={styles.listItemText}>{concern}</Text>
                </View>
              ))}
            </View>
            <View style={styles.analysisSection}>
              <Text style={styles.sectionTitle}>Suggested Steps</Text>
              {analysisResult.suggestiveSteps.map((step, index) => (
                <View key={index} style={styles.actionItem}>
                  <Text style={styles.actionNumber}>{index + 1}</Text>
                  <Text style={styles.actionText}>{step}</Text>
                </View>
              ))}
            </View>
            <View style={styles.analysisSection}>
              <Text style={styles.sectionTitle}>Improvement Actions</Text>
              {analysisResult.improvementActions.map((action, index) => (
                <View key={index} style={styles.actionItem}>
                  <Text style={styles.actionNumber}>{index + 1}</Text>
                  <Text style={styles.actionText}>{action}</Text>
                </View>
              ))}
            </View>
            
            {analysisResult.finalTips && (
              <View style={styles.analysisSection}>
                <Text style={styles.sectionTitle}>Final Tips</Text>
                <View style={styles.tipsContent}>
                  {analysisResult.finalTips.strengths && (
                    <View style={styles.tipCategory}>
                      <Text style={styles.tipCategoryTitle}>Strengths</Text>
                      {analysisResult.finalTips.strengths.map((strength: string, index: number) => (
                        <View key={index} style={styles.tipItem}>
                          <View style={[styles.strengthDot]} />
                          <Text style={styles.tipText}>{strength}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                  
                  {analysisResult.finalTips.areasOfConcern && (
                    <View style={styles.tipCategory}>
                      <Text style={styles.tipCategoryTitle}>Areas of Concern</Text>
                      {analysisResult.finalTips.areasOfConcern.map((concern: string, index: number) => (
                        <View key={index} style={styles.tipItem}>
                          <View style={[styles.concernDot]} />
                          <Text style={styles.tipText}>{concern}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                  
                  {analysisResult.finalTips.immediateActions && (
                    <View style={styles.tipCategory}>
                      <Text style={styles.tipCategoryTitle}>Immediate Actions</Text>
                      {analysisResult.finalTips.immediateActions.map((action: string, index: number) => (
                        <View key={index} style={styles.tipItem}>
                          <Text style={styles.tipNumber}>{index + 1}</Text>
                          <Text style={styles.tipText}>{action}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                  
                  {analysisResult.finalTips.communicationAdvice && (
                    <View style={styles.tipCategory}>
                      <Text style={styles.tipCategoryTitle}>Communication Advice</Text>
                      {analysisResult.finalTips.communicationAdvice.map((advice: string, index: number) => (
                        <View key={index} style={styles.tipItem}>
                          <Text style={styles.tipNumber}>{index + 1}</Text>
                          <Text style={styles.tipText}>{advice}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                  
                  {analysisResult.finalTips.longTermStrategy && (
                    <View style={styles.tipCategory}>
                      <Text style={styles.tipCategoryTitle}>Long-term Strategy</Text>
                      <Text style={styles.strategyText}>{analysisResult.finalTips.longTermStrategy}</Text>
                    </View>
                  )}
                </View>
              </View>
            )}
            
            <TouchableOpacity style={styles.newAnalysisButton} onPress={startNewAnalysis}>
              <Text style={styles.newAnalysisButtonText}>Start New Analysis</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.header}
      >
        <TouchableOpacity style={styles.backButton} onPress={goHome}>
          <ArrowLeft size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Relationship Analysis</Text>
        <Text style={styles.headerSubtitle}>
          Share your messages and conversations for insights
        </Text>
      </LinearGradient>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.form}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <MessageSquare size={20} color="#8B5CF6" />
              <Text style={styles.sectionTitle}>Messages & Conversations</Text>
            </View>
            {messages.map((message, index) => (
              <View key={index} style={styles.messageContainer}>
                <TextInput
                  style={styles.messageInput}
                  value={message}
                  onChangeText={(text) => updateMessage(index, text)}
                  placeholder="Paste your conversation or describe a situation"
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
                {messages.length > 1 && (
                  <TouchableOpacity
                    style={styles.removeButton}
                    onPress={() => removeMessage(index)}
                  >
                    <X size={16} color="#EF4444" />
                  </TouchableOpacity>
                )}
              </View>
            ))}
            <TouchableOpacity style={styles.addButton} onPress={addMessageField}>
              <Plus size={16} color="#8B5CF6" />
              <Text style={styles.addButtonText}>Add Another Message</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Camera size={20} color="#8B5CF6" />
              <Text style={styles.sectionTitle}>Screenshots</Text>
            </View>
            <Text style={styles.sectionDescription}>
              Upload screenshots of your conversations for better analysis
            </Text>
            <TouchableOpacity style={styles.uploadButton} onPress={pickImage}>
              <Camera size={24} color="#8B5CF6" />
              <Text style={styles.uploadButtonText}>Upload Screenshot</Text>
            </TouchableOpacity>
            {screenshots.length > 0 && (
              <View style={styles.screenshotGrid}>
                {screenshots.map((screenshot, index) => (
                  <View key={index} style={styles.screenshotContainer}>
                    <Image source={{ uri: screenshot }} style={styles.screenshot} />
                    <TouchableOpacity
                      style={styles.removeScreenshotButton}
                      onPress={() => removeScreenshot(index)}
                    >
                      <X size={12} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>
          <TouchableOpacity
            style={[styles.analyzeButton, isAnalyzing && styles.analyzeButtonDisabled]}
            onPress={handleAnalyze}
            disabled={isAnalyzing}
          >
            {isAnalyzing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Send size={20} color="#FFFFFF" />
                <Text style={styles.analyzeButtonText}>Analyze Relationship</Text>
              </>
            )}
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
  header: {
    paddingHorizontal: 24,
    paddingBottom: 12,
    paddingTop: 16,
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    top: 16,
    left: 24,
    zIndex: 1,
    padding: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  form: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    marginTop: -16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    boxShadow: '0px 2px 8px rgba(0,0,0,0.1)',
  },
  section: {
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
  },
  sectionDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  messageContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  messageInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    backgroundColor: '#F9FAFB',
    height: 100,
  },
  removeButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#8B5CF6',
    borderRadius: 12,
    borderStyle: 'dashed',
  },
  addButtonText: {
    color: '#8B5CF6',
    fontSize: 14,
    fontWeight: '500',
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderWidth: 2,
    borderColor: '#8B5CF6',
    borderRadius: 12,
    borderStyle: 'dashed',
    backgroundColor: '#F8FAFC',
  },
  uploadButtonText: {
    color: '#8B5CF6',
    fontSize: 16,
    fontWeight: '500',
  },
  screenshotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 16,
  },
  screenshotContainer: {
    position: 'relative',
  },
  screenshot: {
    width: 80,
    height: 80,
    borderRadius: 8,
  },
  removeScreenshotButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  analyzeButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  analyzeButtonDisabled: {
    opacity: 0.6,
  },
  analyzeButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  resultsContainer: {
    flex: 1,
  },
  resultsHeader: {
    paddingHorizontal: 24,
    paddingBottom: 32,
    paddingTop: 16,
    alignItems: 'center',
  },
  resultsTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  resultsSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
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
    marginTop: -16,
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
  strategyText: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 20,
    fontStyle: 'italic',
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
  analysisText: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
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
  newAnalysisButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  newAnalysisButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});