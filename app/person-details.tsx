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
import { useRouter } from 'expo-router';
import { Users, ArrowRight, ArrowLeft, ChevronDown, Plus, History } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

const relationshipTypes = [
  { value: 'romantic', label: 'Romantic' },
  { value: 'work_colleague', label: 'Work Colleague' },
  { value: 'friendship', label: 'Friendship' },
  { value: 'other', label: 'Other' },
];

export default function PersonDetailsScreen() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'select' | 'new'>('select');
  const [previousPersons, setPreviousPersons] = useState<any[]>([]);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingPersons, setIsLoadingPersons] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    age: '',
    relationshipType: 'romantic' as 'romantic' | 'work_colleague' | 'friendship' | 'other',
    moreAboutPerson: '',
  });
  
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();

  const goHome = () => {
    router.push('/(tabs)');
  };

  useEffect(() => {
    loadPreviousPersons();
  }, []);

  const loadPreviousPersons = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: persons, error } = await supabase
        .from('persons')
        .select('*')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(5);

      if (error) {
        console.error('Error loading persons:', error);
        return;
      }

      setPreviousPersons(persons || []);
      
      // If no previous persons, switch to new mode
      if (!persons || persons.length === 0) {
        setMode('new');
      }
    } catch (error) {
      console.error('Error loading previous persons:', error);
    } finally {
      setIsLoadingPersons(false);
    }
  };

  const handlePersonSelect = (personId: string) => {
    const person = previousPersons.find(p => p.id === personId);
    if (person) {
      setSelectedPersonId(personId);
      setSearchQuery(person.name);
      setFormData({
        name: person.name,
        age: person.age.toString(),
        relationshipType: person.relationship_type,
        moreAboutPerson: person.more_about_person || '',
      });
    }
    setShowDropdown(false);
  };

  const filteredPersons = previousPersons.filter(person =>
    person.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const validateForm = (): string | null => {
    if (mode === 'select' && !selectedPersonId) {
      return 'Please select a person from the list';
    }
    if (!formData.name.trim()) return 'Please enter the person\'s name';
    if (!formData.age.trim()) return 'Please enter the person\'s age';
    
    const age = parseInt(formData.age);
    if (isNaN(age) || age < 1 || age > 120) {
      return 'Please enter a valid age between 1 and 120';
    }
    
    return null;
  };

  const handleNext = async () => {
    const validationError = validateForm();
    if (validationError) {
      Alert.alert('Validation Error', validationError);
      return;
    }

    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'No authenticated user found');
        return;
      }

      let personId: string;

      if (mode === 'select' && selectedPersonId) {
        // Use existing person
        personId = selectedPersonId;
        
        // Update person details if they were modified
        const selectedPerson = previousPersons.find(p => p.id === selectedPersonId);
        const hasChanges = selectedPerson && (
          selectedPerson.name !== formData.name.trim() ||
          selectedPerson.age !== parseInt(formData.age) ||
          selectedPerson.relationship_type !== formData.relationshipType ||
          (selectedPerson.more_about_person || '') !== (formData.moreAboutPerson.trim() || '')
        );

        if (hasChanges) {
          const { error: updateError } = await supabase
            .from('persons')
            .update({
              name: formData.name.trim(),
              age: parseInt(formData.age),
              relationship_type: formData.relationshipType,
              more_about_person: formData.moreAboutPerson.trim() || null,
              updated_at: new Date().toISOString(),
            })
            .eq('id', selectedPersonId);

          if (updateError) {
            throw updateError;
          }
        }
      } else {
        // Create new person
        const { data: person, error } = await supabase
          .from('persons')
          .insert({
            user_id: user.id,
            name: formData.name.trim(),
            age: parseInt(formData.age),
            relationship_type: formData.relationshipType,
            more_about_person: formData.moreAboutPerson.trim() || null,
          })
          .select()
          .single();

        if (error) {
          throw error;
        }

        personId = person.id;
      }

      // Navigate to analysis screen with person ID
      router.push({
        pathname: '/analysis-upload',
        params: { personId }
      });
    } catch (error) {
      console.error('Person save error:', error);
      Alert.alert('Error', 'Failed to save person details. Please try again.');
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
            <Users size={32} color="#FFFFFF" />
          </View>
          <Text style={styles.headerTitle}>Person Details</Text>
          <Text style={styles.headerSubtitle}>
            Tell us about the person you want to analyze
          </Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.form}>
          {isLoadingPersons ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#8B5CF6" />
              <Text style={styles.loadingText}>Loading your previous analyses...</Text>
            </View>
          ) : (
            <>
              {previousPersons.length > 0 && (
                <View style={styles.modeSelector}>
                  <TouchableOpacity
                    style={[styles.modeButton, mode === 'select' && styles.modeButtonActive]}
                    onPress={() => setMode('select')}
                  >
                    <History size={16} color={mode === 'select' ? '#FFFFFF' : '#8B5CF6'} />
                    <Text style={[styles.modeButtonText, mode === 'select' && styles.modeButtonTextActive]}>
                      Continue Analysis
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modeButton, mode === 'new' && styles.modeButtonActive]}
                    onPress={() => {
                      setMode('new');
                      setSelectedPersonId(null);
                      setFormData({
                        name: '',
                        age: '',
                        relationshipType: 'romantic',
                        moreAboutPerson: '',
                      });
                    }}
                  >
                    <Plus size={16} color={mode === 'new' ? '#FFFFFF' : '#8B5CF6'} />
                    <Text style={[styles.modeButtonText, mode === 'new' && styles.modeButtonTextActive]}>
                      New Person
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {mode === 'select' && previousPersons.length > 0 && (
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Select Person *</Text>
                  <View style={[styles.searchContainer, { zIndex: showDropdown ? 1000 : 1 }]}>
                    <TextInput
                      style={styles.searchInput}
                      value={searchQuery}
                      onChangeText={(text) => {
                        setSearchQuery(text);
                        setShowDropdown(text.length > 0 || previousPersons.length > 0);
                        // Clear selection if user types something different
                        if (selectedPersonId && text !== previousPersons.find(p => p.id === selectedPersonId)?.name) {
                          setSelectedPersonId(null);
                        }
                      }}
                      placeholder="Type or select a person from previous analyses"
                      onFocus={() => setShowDropdown(true)}
                      onBlur={() => {
                        // Delay hiding dropdown to allow for item selection
                        setTimeout(() => setShowDropdown(false), 200);
                      }}
                    />
                    <TouchableOpacity
                      style={styles.dropdownToggle}
                      onPress={() => setShowDropdown(!showDropdown)}
                    >
                      <ChevronDown size={20} color="#6B7280" />
                    </TouchableOpacity>
                    
                    {showDropdown && filteredPersons.length > 0 && (
                      <View style={styles.dropdown}>
                        {filteredPersons.map((person) => (
                          <TouchableOpacity
                            key={person.id}
                            style={styles.dropdownItem}
                            onPress={() => handlePersonSelect(person.id)}
                          >
                            <View style={styles.personInfo}>
                              <Text style={styles.personName}>{person.name}</Text>
                              <Text style={styles.personDetails}>
                                {person.age} years • {person.relationship_type.replace('_', ' ')}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  
                    {showDropdown && searchQuery.length > 0 && filteredPersons.length === 0 && (
                      <View style={styles.dropdown}>
                        <View style={styles.noResultsItem}>
                          <Text style={styles.noResultsText}>No matching persons found</Text>
                          <Text style={styles.noResultsSubtext}>Continue typing to create a new person</Text>
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              )}
            </>
          )}

          {/* Only show name field in 'new' mode or if a person is selected in 'select' mode */}
          {(mode === 'new' || (mode === 'select' && selectedPersonId)) && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Name *</Text>
              <TextInput
                style={styles.input}
                value={mode === 'select' ? searchQuery : formData.name}
                onChangeText={(text) => {
                  if (mode === 'select') {
                    setSearchQuery(text);
                    setSelectedPersonId(null);
                  } else {
                    setFormData(prev => ({ ...prev, name: text }));
                  }
                }}
                placeholder="Enter the person's name"
               placeholderTextColor="#6B7280"
              />
            </View>
          )}

          {/* Only show other fields if in 'new' mode or if a person is selected in 'select' mode */}
          {(mode === 'new' || (mode === 'select' && selectedPersonId)) && (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Age *</Text>
                <TextInput
                  style={styles.input}
                  value={formData.age}
                  onChangeText={(text) => setFormData(prev => ({ ...prev, age: text }))}
                  placeholder="Enter the person's age"
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Type of Relationship *</Text>
                <View style={styles.optionsContainer}>
                  {relationshipTypes.map((type) => (
                    <TouchableOpacity
                      key={type.value}
                      style={[
                        styles.optionButton,
                        formData.relationshipType === type.value && styles.optionButtonActive,
                      ]}
                      onPress={() => {
                        setFormData(prev => ({ ...prev, relationshipType: type.value as any }));
                      }}
                    >
                      <Text style={[
                        styles.optionButtonText,
                        formData.relationshipType === type.value && styles.optionButtonTextActive,
                      ]}>
                        {type.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>More About the Person</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={formData.moreAboutPerson}
                  onChangeText={(text) => setFormData(prev => ({ ...prev, moreAboutPerson: text }))}
                  placeholder="Describe their personality, your relationship history, any specific situations you'd like analyzed, etc."
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
              </View>
            </>
          )}

          {/* Only show next button if in 'new' mode or if a person is selected in 'select' mode */}
          {(mode === 'new' || (mode === 'select' && selectedPersonId)) && (
            <TouchableOpacity
              style={[styles.nextButton, isSaving && styles.nextButtonDisabled]}
              onPress={handleNext}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.nextButtonText}>
                    {mode === 'select' && selectedPersonId 
                      ? 'Continue Analysis' 
                      : 'Next: Upload Chat Data'
                    }
                  </Text>
                  <ArrowRight size={20} color="#FFFFFF" />
                </>
              )}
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
    fontSize: 14,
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
  nextButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  nextButtonDisabled: {
    opacity: 0.6,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#6B7280',
  },
  modeSelector: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 4,
    marginBottom: 24,
    gap: 4,
  },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
  },
  modeButtonActive: {
    backgroundColor: '#8B5CF6',
  },
  modeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  modeButtonTextActive: {
    color: '#FFFFFF',
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#F9FAFB',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
    position: 'relative',
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#374151',
  },
  dropdownToggle: {
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  dropdownButtonText: {
    fontSize: 16,
    color: '#374151',
    flex: 1,
  },
  dropdownPlaceholder: {
    color: '#9CA3AF',
  },
  dropdown: {
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    maxHeight: 250,
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    zIndex: 1000,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    boxShadow: '0px 2px 8px rgba(0,0,0,0.1)',
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  noResultsItem: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  noResultsText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  noResultsSubtext: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },
  personInfo: {
    flex: 1,
  },
  personName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 2,
  },
  personDetails: {
    fontSize: 12,
    color: '#6B7280',
    textTransform: 'capitalize',
  },
  optionButtonDisabled: {
    opacity: 0.5,
  },
  optionButtonTextDisabled: {
    color: '#9CA3AF',
  },
});