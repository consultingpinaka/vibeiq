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
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { User, Calendar, Briefcase, MapPin, Globe, Heart, Save, ArrowLeft } from 'lucide-react-native';
import { AuthService } from '@/services/auth';

const sexOptions = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
];

const relationshipStatuses = [
  { value: 'single', label: 'Single' },
  { value: 'dating', label: 'Dating' },
  { value: 'engaged', label: 'Engaged' },
  { value: 'married', label: 'Married' },
  { value: 'complicated', label: "It's Complicated" },
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    age: '',
    sex: 'male' as 'male' | 'female' | 'other',
    relationshipStatus: 'single' as 'single' | 'dating' | 'engaged' | 'married' | 'complicated',
    currentJob: '',
    location: '',
    nativeCountry: '',
    hobbies: '',
    moreAboutYou: '',
  });
  
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();

  const goHome = () => {
    router.push('/(tabs)');
  };

  const validateForm = (): string | null => {
    if (!formData.name.trim()) return 'Please enter your full name';
    if (!formData.email.trim()) return 'Please enter your email address';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      return 'Please enter a valid email address';
    }
    if (!formData.age.trim()) return 'Please enter your age';
    if (!formData.currentJob.trim()) return 'Please enter your current job';
    if (!formData.location.trim()) return 'Please enter your location';
    if (!formData.nativeCountry.trim()) return 'Please enter your native country';
    
    const age = parseInt(formData.age);
    if (isNaN(age)) return 'Please enter a valid age';
    if (age < 18) return 'You must be at least 18 years old';
    if (age > 120) return 'Please enter a valid age';
    
    return null;
  };

  const handleSave = async () => {
    const validationError = validateForm();
    if (validationError) {
      Alert.alert('Validation Error', validationError);
      return;
    }

    setIsSaving(true);
    try {
      const currentUser = await AuthService.getCurrentUser();
      if (!currentUser) {
        Alert.alert('Error', 'No authenticated user found');
        return;
      }

      const age = parseInt(formData.age);
      
      const updatedUser = {
        ...currentUser,
        email: formData.email.trim(),
        name: formData.name.trim(),
        age,
        dateOfBirth: new Date(), // Default date
        sex: formData.sex,
        currentJob: formData.currentJob.trim(),
        location: formData.location.trim(),
        nativeCountry: formData.nativeCountry.trim(),
        hobbies: formData.hobbies.trim() || undefined,
        moreAboutYou: formData.moreAboutYou.trim() || undefined,
        relationshipStatus: formData.relationshipStatus,
        onboardingCompleted: true,
      };

      await AuthService.saveUser(updatedUser);
      router.replace('/(tabs)');
    } catch (error) {
      console.error('Onboarding save error:', error);
      Alert.alert('Error', 'Failed to save your information. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      <SafeAreaView style={[styles.flex, { paddingTop: 0 }]} edges={['left', 'right', 'bottom']}>
      <LinearGradient colors={['#667eea', '#764ba2']} style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <TouchableOpacity style={styles.backButton} onPress={goHome}>
          <ArrowLeft size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <View style={styles.iconContainer}>
            <User size={32} color="#FFFFFF" fill="#FFFFFF" />
          </View>
          <Text style={styles.headerTitle}>Tell Us About Yourself</Text>
          <Text style={styles.headerSubtitle}>
            Complete your profile to get personalized insights
          </Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              style={styles.input}
              value={formData.name}
              onChangeText={(text) => setFormData(prev => ({ ...prev, name: text }))}
              placeholder="Enter your full name"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email Address *</Text>
            <TextInput
              style={styles.input}
              value={formData.email}
              onChangeText={(text) => setFormData(prev => ({ ...prev, email: text }))}
              placeholder="Enter your email address"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Age *</Text>
            <TextInput
              style={styles.input}
              value={formData.age}
              onChangeText={(text) => setFormData(prev => ({ ...prev, age: text }))}
              placeholder="Enter your age"
              keyboardType="numeric"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Sex *</Text>
            <View style={styles.optionsContainer}>
              {sexOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.optionButton,
                    formData.sex === option.value && styles.optionButtonActive,
                  ]}
                  onPress={() => setFormData(prev => ({ ...prev, sex: option.value as any }))}
                >
                  <Text style={[
                    styles.optionButtonText,
                    formData.sex === option.value && styles.optionButtonTextActive,
                  ]}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Current Relationship Status *</Text>
            <View style={styles.optionsContainer}>
              {relationshipStatuses.map((status) => (
                <TouchableOpacity
                  key={status.value}
                  style={[
                    styles.optionButton,
                    formData.relationshipStatus === status.value && styles.optionButtonActive,
                  ]}
                  onPress={() => setFormData(prev => ({ ...prev, relationshipStatus: status.value as any }))}
                >
                  <Text style={[
                    styles.optionButtonText,
                    formData.relationshipStatus === status.value && styles.optionButtonTextActive,
                  ]}>
                    {status.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Current Job *</Text>
            <TextInput
              style={styles.input}
              value={formData.currentJob}
              onChangeText={(text) => setFormData(prev => ({ ...prev, currentJob: text }))}
              placeholder="e.g., Software Engineer, Teacher, Student"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Location *</Text>
            <TextInput
              style={styles.input}
              value={formData.location}
              onChangeText={(text) => setFormData(prev => ({ ...prev, location: text }))}
              placeholder="e.g., New York, NY"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Native Country *</Text>
            <TextInput
              style={styles.input}
              value={formData.nativeCountry}
              onChangeText={(text) => setFormData(prev => ({ ...prev, nativeCountry: text }))}
              placeholder="e.g., United States, India, United Kingdom"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Hobbies</Text>
            <TextInput
              style={styles.input}
              value={formData.hobbies}
              onChangeText={(text) => setFormData(prev => ({ ...prev, hobbies: text }))}
              placeholder="e.g., Reading, Hiking, Photography"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>More About You</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={formData.moreAboutYou}
              onChangeText={(text) => setFormData(prev => ({ ...prev, moreAboutYou: text }))}
              placeholder="Tell us more about yourself, your interests, goals, or anything else you'd like to share"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          <TouchableOpacity
            style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Save size={20} color="#FFFFFF" />
                <Text style={styles.saveButtonText}>Complete Profile</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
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
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    backgroundColor: '#F9FAFB',
  },
  textArea: {
    height: 100,
  },
  dateInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#F9FAFB',
    gap: 12,
  },
  dateText: {
    fontSize: 16,
    color: '#374151',
  },
  optionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  optionButtonActive: {
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  optionButtonText: {
    fontSize: 14,
    color: '#6B7280',
  },
  optionButtonTextActive: {
    color: '#FFFFFF',
  },
  saveButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});