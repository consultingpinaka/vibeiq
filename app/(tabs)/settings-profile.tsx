import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { User, Save, CreditCard as Edit, ArrowLeft } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { AuthService } from '@/services/auth';
import { User as UserType } from '@/types/user';

const relationshipStatuses = [
  { value: 'single', label: 'Single' },
  { value: 'dating', label: 'Dating' },
  { value: 'engaged', label: 'Engaged' },
  { value: 'married', label: 'Married' },
  { value: 'complicated', label: "It's Complicated" },
];

export default function SettingsProfileScreen() {
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<UserType | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const router = useRouter();
  
  const goHome = () => {
    router.push('/(tabs)');
  };
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    age: '',
    relationshipStatus: 'single' as UserType['relationshipStatus'],
    partnerName: '',
    relationshipDuration: '',
    additionalDetails: '',
  });

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const currentUser = await AuthService.getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
        setFormData({
          name: currentUser.name || '',
          email: currentUser.email || '',
          age: currentUser.age?.toString() || '',
          relationshipStatus: currentUser.relationshipStatus || 'single',
          partnerName: currentUser.partnerName || '',
          relationshipDuration: currentUser.relationshipDuration || '',
          additionalDetails: currentUser.additionalDetails || '',
        });
      } else {
        router.replace('/');
        return;
      }
    } catch (error) {
      console.error('Error loading user data:', error);
      router.replace('/');
      return;
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!formData.name.trim() || !formData.age.trim()) {
      Alert.alert('Error', 'Please fill in your name, email, and age');
      return;
    }

    if (!formData.email.trim()) {
      Alert.alert('Error', 'Please enter your email address');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }

    const age = parseInt(formData.age);
    if (isNaN(age) || age < 18 || age > 120) {
      Alert.alert('Error', 'Please enter a valid age between 18 and 120');
      return;
    }

    setIsSaving(true);
    try {
      if (!user) {
        Alert.alert('Error', 'No user data found');
        return;
      }

      const updatedUser: UserType = {
        ...user,
        email: formData.email.trim(),
        name: formData.name.trim(),
        age: age,
        relationshipStatus: formData.relationshipStatus,
        partnerName: formData.partnerName.trim() || undefined,
        relationshipDuration: formData.relationshipDuration.trim() || undefined,
        additionalDetails: formData.additionalDetails.trim() || undefined,
      };

      await AuthService.saveUser(updatedUser);
      setUser(updatedUser);
      setIsEditing(false);
      Alert.alert('Success', 'Profile updated successfully!');
    } catch (error) {
      Alert.alert('Error', 'Failed to save profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#8B5CF6" />
      </View>
    );
  }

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
          <View style={styles.avatarContainer}>
            <User size={32} color="#FFFFFF" />
          </View>
          <Text style={styles.headerTitle}>
            {user?.name || 'Complete Your Profile'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {user?.email || 'Tell us about yourself'}
          </Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Name *</Text>
            <TextInput
              style={styles.input}
              value={formData.name}
              onChangeText={(text) => setFormData(prev => ({ ...prev, name: text }))}
              placeholder="Enter your name"
              editable={isEditing}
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
              editable={isEditing}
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
              editable={isEditing}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Relationship Status</Text>
            <View style={styles.statusContainer}>
              {relationshipStatuses.map((status) => (
                <TouchableOpacity
                  key={status.value}
                  style={[
                    styles.statusButton,
                    formData.relationshipStatus === status.value && styles.statusButtonActive,
                    !isEditing && styles.statusButtonDisabled,
                  ]}
                  onPress={() => isEditing && setFormData(prev => ({ ...prev, relationshipStatus: status.value as UserType['relationshipStatus'] }))}
                  disabled={!isEditing}
                >
                  <Text style={[
                    styles.statusButtonText,
                    formData.relationshipStatus === status.value && styles.statusButtonTextActive,
                  ]}>
                    {status.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {(formData.relationshipStatus !== 'single') && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Partner's Name</Text>
              <TextInput
                style={styles.input}
                value={formData.partnerName}
                onChangeText={(text) => setFormData(prev => ({ ...prev, partnerName: text }))}
                placeholder="Enter your partner's name"
                editable={isEditing}
              />
            </View>
          )}

          {(formData.relationshipStatus !== 'single') && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Relationship Duration</Text>
              <TextInput
                style={styles.input}
                value={formData.relationshipDuration}
                onChangeText={(text) => setFormData(prev => ({ ...prev, relationshipDuration: text }))}
                placeholder="e.g., 2 years, 6 months"
                editable={isEditing}
              />
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Additional Details</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={formData.additionalDetails}
              onChangeText={(text) => setFormData(prev => ({ ...prev, additionalDetails: text }))}
              placeholder="Tell us more about your relationship situation, goals, or any specific concerns you would like analyzed"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              editable={isEditing}
            />
          </View>
        </View>

        <View style={styles.actions}>
          {isEditing ? (
            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleSave}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Save size={20} color="#FFFFFF" />
                  <Text style={styles.saveButtonText}>Save Profile</Text>
                </>
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.editButton}
              onPress={() => setIsEditing(true)}
            >
              <Edit size={20} color="#8B5CF6" />
              <Text style={styles.editButtonText}>Edit Profile</Text>
            </TouchableOpacity>
          )}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
    paddingTop: 16,
  },
  avatarContainer: {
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
  statusContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  statusButtonActive: {
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  statusButtonDisabled: {
    opacity: 0.6,
  },
  statusButtonText: {
    fontSize: 14,
    color: '#6B7280',
  },
  statusButtonTextActive: {
    color: '#FFFFFF',
  },
  actions: {
    paddingVertical: 24,
  },
  saveButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  editButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#8B5CF6',
  },
  editButtonText: {
    color: '#8B5CF6',
    fontSize: 16,
    fontWeight: '600',
  },
});