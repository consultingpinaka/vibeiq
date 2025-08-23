import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Heart, Mail, Lock, Eye, EyeOff, Phone } from 'lucide-react-native';
import { AuthService } from '@/services/auth';
import { supabase } from '@/lib/supabase';

export default function IndexScreen() {
  const insets = useSafeAreaInsets();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [showOtpInput, setShowOtpInput] = useState(false);
  const [pendingPhone, setPendingPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [emailFocused, setEmailFocused] = useState(false);
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [otpFocused, setOtpFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [confirmPasswordFocused, setConfirmPasswordFocused] = useState(false);
  const [usePhone, setUsePhone] = useState(false);
  
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const slideAnim = React.useRef(new Animated.Value(50)).current;
  const router = useRouter();

  useEffect(() => {
    checkAuthStatus();
  }, []);

  useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: false,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: false,
      }),
    ]).start();
  }, []);

  const checkAuthStatus = async () => {
    try {
      console.log('Checking authentication status...');
      
      // Get current session directly
      const { data: { session }, error } = await supabase.auth.getSession();
      console.log('Session check:', !!session, error ? `Error: ${error.message}` : 'No error');
      
      if (session && session.user) {
        const user = await AuthService.getCurrentUser();
        console.log('Current user:', user?.name, 'Onboarding completed:', user?.onboardingCompleted);
        
        if (user?.onboardingCompleted) {
          console.log('Redirecting to tabs');
          router.replace('/(tabs)');
        } else {
          console.log('Redirecting to onboarding');
          router.replace('/onboarding');
        }
      } else {
        console.log('User not authenticated, staying on signin screen');
      }
    } catch (error) {
      console.error('Auth check error:', error);
    } finally {
      console.log('Setting isCheckingAuth to false');
      setIsCheckingAuth(false);
    }
  };

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validatePhone = (phone: string): boolean => {
    // Basic phone validation - must start with + and have at least 10 digits
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    return phoneRegex.test(phone);
  };

  const validatePassword = (password: string): string | null => {
    if (password.length < 8) {
      return 'Password must be at least 8 characters long';
    }
    if (!/(?=.*[a-z])/.test(password)) {
      return 'Password must contain at least one lowercase letter';
    }
    if (!/(?=.*[A-Z])/.test(password)) {
      return 'Password must contain at least one uppercase letter';
    }
    if (!/(?=.*\d)/.test(password)) {
      return 'Password must contain at least one number';
    }
    return null;
  };

  const handleAuth = async () => {
    if (usePhone) {
      if (showOtpInput) {
        // Verify OTP
        if (!otpCode.trim()) {
          Alert.alert('Missing Information', 'Please enter the verification code');
          return;
        }

        if (otpCode.length !== 6) {
          Alert.alert('Invalid Code', 'Please enter the 6-digit verification code');
          return;
        }

        setIsLoading(true);
        try {
          const result = await AuthService.verifyOTP(pendingPhone, otpCode);
          
          if (result.success) {
            // Check if user has completed onboarding
            const user = await AuthService.getCurrentUser();
            if (user?.onboardingCompleted) {
              router.replace('/(tabs)');
            } else {
              router.replace('/onboarding');
            }
          } else {
            Alert.alert('Verification Failed', result.error || 'Invalid verification code');
          }
        } catch (error) {
          Alert.alert('Connection Error', 'Unable to verify code. Please check your internet connection and try again.');
        } finally {
          setIsLoading(false);
        }
        return;
      }

      // Send OTP
      if (!phone.trim()) {
        Alert.alert('Missing Information', 'Please enter your phone number');
        return;
      }

      if (!validatePhone(phone)) {
        Alert.alert('Invalid Phone', 'Please enter a valid phone number with country code (e.g., +1234567890)');
        return;
      }

      setIsLoading(true);
      try {
        let result;
        
        if (isSignUp) {
          // For phone signup when OTP signups are disabled, direct to email
          Alert.alert(
            'Phone Signup Not Available', 
            'Phone signup is currently disabled. Please use email signup to create your account.',
            [
              { text: 'Cancel', style: 'cancel' },
              { 
                text: 'Use Email', 
                onPress: () => {
                  setUsePhone(false);
                  setIsSignUp(true);
                }
              }
            ]
          );
          return;
        } else {
          result = await AuthService.signInWithPhone(phone, '');
        }
        
        if (result.success) {
          setPendingPhone(phone);
          setShowOtpInput(true);
          Alert.alert('Verification Code Sent', result.message || 'Please check your phone for the verification code');
        } else {
          Alert.alert(isSignUp ? 'Signup Failed' : 'Signin Failed', result.error || 'Failed to send verification code');
        }
      } catch (error) {
        Alert.alert('Connection Error', 'Unable to connect. Please check your internet connection and try again.');
      } finally {
        setIsLoading(false);
      }
    } else {
      // Email authentication
      if (!email.trim()) {
        Alert.alert('Missing Information', 'Please enter your email address');
        return;
      }

      if (!validateEmail(email)) {
        Alert.alert('Invalid Email', 'Please enter a valid email address');
        return;
      }

      if (!password.trim()) {
        Alert.alert('Missing Information', 'Please enter your password');
        return;
      }

      if (isSignUp) {
        const passwordError = validatePassword(password);
        if (passwordError) {
          Alert.alert('Invalid Password', passwordError);
          return;
        }

        if (password !== confirmPassword) {
          Alert.alert('Password Mismatch', 'Passwords do not match');
          return;
        }
      }

      setIsLoading(true);
      try {
        let result;
        
        if (isSignUp) {
          result = await AuthService.signUp(email, password);
          
          if (result.success) {
            Alert.alert('Check Your Email', 'Please check your email for a verification link to complete your signup');
          } else {
            Alert.alert('Signup Failed', result.error || 'Failed to create account');
          }
        } else {
          result = await AuthService.signIn(email, password);
          if (result.success) {
            // Check if user has completed onboarding
            const user = await AuthService.getCurrentUser();
            if (user?.onboardingCompleted) {
              router.replace('/(tabs)');
            } else {
              router.replace('/onboarding');
            }
          } else {
            Alert.alert('Signin Failed', result.error || 'Failed to sign in');
          }
        }
      } catch (error) {
        Alert.alert('Connection Error', 'Unable to connect. Please check your internet connection and try again.');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleResendOTP = async () => {
    if (!pendingPhone) {
      Alert.alert('Error', 'No phone number found. Please start over.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await AuthService.resendOTP(pendingPhone);
      if (result.success) {
        Alert.alert('Code Resent', 'A new verification code has been sent to your phone');
      } else {
        Alert.alert('Resend Failed', result.error || 'Failed to resend verification code');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to resend code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToPhone = () => {
    setShowOtpInput(false);
    setPendingPhone('');
    setOtpCode('');
  };

  const handleSwitchAuthMethod = () => {
    setUsePhone(!usePhone);
    setShowOtpInput(false);
    setPendingPhone('');
    setOtpCode('');
    setEmail('');
    setPhone('');
    setPassword('');
    setConfirmPassword('');
  };

  const handleSwitchMode = () => {
    setIsSignUp(!isSignUp);
    setShowOtpInput(false);
    setPendingPhone('');
    setOtpCode('');
    setPassword('');
    setConfirmPassword('');
  };

  const handleForgotPassword = async () => {
    if (usePhone) {
      Alert.alert('Password Reset', 'Password reset via phone is not available. Please contact support.');
      return;
    }

    if (!email.trim()) {
      Alert.alert('Email Required', 'Please enter your email address first');
      return;
    }

    if (!validateEmail(email)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address');
      return;
    }

    try {
      const result = await AuthService.resetPassword(email);
      if (result.success) {
        Alert.alert('Reset Email Sent', 'Please check your email for password reset instructions');
      } else {
        Alert.alert('Reset Failed', result.error || 'Failed to send reset email');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to send reset email. Please try again.');
    }
  };

  if (isCheckingAuth) {
    return (
      <LinearGradient colors={['#667eea', '#764ba2', '#f093fb']} style={styles.gradient}>
        <View style={styles.loadingContainer}>
          <Heart size={48} color="#FFFFFF" fill="#FFFFFF" />
          <ActivityIndicator size="large" color="#FFFFFF" style={{ marginTop: 24 }} />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </LinearGradient>
    );
  }

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView 
        style={styles.flex} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <LinearGradient colors={['#667eea', '#764ba2', '#f093fb']} style={styles.gradient}>
          <Animated.View 
            style={[
              styles.content,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
                paddingTop: insets.top + 20,
                paddingBottom: insets.bottom + 20,
              },
            ]}
          >
            <View style={styles.header}>
              <View style={styles.iconContainer}>
                <Heart size={48} color="#FFFFFF" fill="#FFFFFF" />
              </View>
              <Text style={styles.title}>VibeIQ</Text>
              <Text style={styles.subtitle}>
                {isSignUp ? 'Create your account to get started' : 'Welcome back! Sign in to continue'}
              </Text>
            </View>

            <View style={styles.authMethodToggle}>
              <TouchableOpacity
                style={[styles.methodButton, !usePhone && styles.methodButtonActive]}
                onPress={handleSwitchAuthMethod}
              >
                <Mail size={16} color={!usePhone ? '#FFFFFF' : '#8B5CF6'} />
                <Text style={[styles.methodButtonText, !usePhone && styles.methodButtonTextActive]}>
                  Email
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.methodButton, usePhone && styles.methodButtonActive]}
                onPress={handleSwitchAuthMethod}
              >
                <Phone size={16} color={usePhone ? '#FFFFFF' : '#8B5CF6'} />
                <Text style={[styles.methodButtonText, usePhone && styles.methodButtonTextActive]}>
                  Phone
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.form}>
              {showOtpInput ? (
                <>
                  <View style={styles.otpHeader}>
                    <Text style={styles.otpTitle}>Enter Verification Code</Text>
                    <Text style={styles.otpSubtitle}>
                      We sent a 6-digit code to {pendingPhone}
                    </Text>
                  </View>

                  <View style={[styles.inputContainer, otpFocused && styles.inputContainerFocused]}>
                    <Lock size={20} color={otpFocused ? '#8B5CF6' : '#9CA3AF'} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Enter 6-digit code"
                      placeholderTextColor="#9CA3AF"
                      value={otpCode}
                      onChangeText={setOtpCode}
                      keyboardType="numeric"
                      maxLength={6}
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!isLoading}
                      onFocus={() => setOtpFocused(true)}
                      onBlur={() => setOtpFocused(false)}
                    />
                  </View>

                  <View style={styles.otpActions}>
                    <TouchableOpacity style={styles.resendButton} onPress={handleResendOTP}>
                      <Text style={styles.resendButtonText}>Resend Code</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.backButton} onPress={handleBackToPhone}>
                      <Text style={styles.backButtonText}>Change Number</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : usePhone ? (
                <View style={[styles.inputContainer, phoneFocused && styles.inputContainerFocused]}>
                  <Phone size={20} color={phoneFocused ? '#8B5CF6' : '#9CA3AF'} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Phone number (+1234567890)"
                    placeholderTextColor="#9CA3AF"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isLoading}
                    onFocus={() => setPhoneFocused(true)}
                    onBlur={() => setPhoneFocused(false)}
                  />
                </View>
              ) : (
                <View style={[styles.inputContainer, emailFocused && styles.inputContainerFocused]}>
                  <Mail size={20} color={emailFocused ? '#8B5CF6' : '#9CA3AF'} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Email address"
                    placeholderTextColor="#9CA3AF"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isLoading}
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => setEmailFocused(false)}
                  />
                </View>
              )}

              {!usePhone && (
                <View style={[styles.inputContainer, passwordFocused && styles.inputContainerFocused]}>
                  <Lock size={20} color={passwordFocused ? '#8B5CF6' : '#9CA3AF'} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Password"
                    placeholderTextColor="#9CA3AF"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isLoading}
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => setPasswordFocused(false)}
                  />
                  <TouchableOpacity
                    style={styles.eyeIcon}
                    onPress={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff size={20} color="#9CA3AF" />
                    ) : (
                      <Eye size={20} color="#9CA3AF" />
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {isSignUp && !usePhone && (
                <View style={[styles.inputContainer, confirmPasswordFocused && styles.inputContainerFocused]}>
                  <Lock size={20} color={confirmPasswordFocused ? '#8B5CF6' : '#9CA3AF'} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Confirm password"
                    placeholderTextColor="#9CA3AF"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isLoading}
                    onFocus={() => setConfirmPasswordFocused(true)}
                    onBlur={() => setConfirmPasswordFocused(false)}
                  />
                  <TouchableOpacity
                    style={styles.eyeIcon}
                    onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={20} color="#9CA3AF" />
                    ) : (
                      <Eye size={20} color="#9CA3AF" />
                    )}
                  </TouchableOpacity>
                </View>
              )}

              <TouchableOpacity
                style={[styles.authButton, isLoading && styles.authButtonDisabled]}
                onPress={handleAuth}
                disabled={isLoading}
              >
                {isLoading ? (
                  <View style={styles.loadingButtonContent}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.authButtonText}>
                      {showOtpInput ? 'Verifying...' : isSignUp ? 'Sending Code...' : 'Sending Code...'}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.authButtonText}>
                    {showOtpInput ? 'Verify Code' : usePhone ? 'Send Verification Code' : isSignUp ? 'Create Account' : 'Sign In'}
                  </Text>
                )}
              </TouchableOpacity>

              {!isSignUp && !usePhone && !showOtpInput && (
                <TouchableOpacity style={styles.forgotPassword} onPress={handleForgotPassword}>
                  <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                </TouchableOpacity>
              )}

              {!showOtpInput && (
                <View style={styles.switchContainer}>
                  <Text style={styles.switchText}>
                    {isSignUp ? 'Already have an account?' : "Don't have an account?"}
                  </Text>
                  <TouchableOpacity onPress={handleSwitchMode}>
                    <Text style={styles.switchLink}>
                      {isSignUp ? 'Sign In' : 'Sign Up'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </Animated.View>
        </LinearGradient>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  gradient: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 32,
    maxWidth: 400,
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 12,
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: 16,
  },
  authMethodToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 4,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  methodButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  methodButtonActive: {
    backgroundColor: '#8B5CF6',
  },
  methodButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  methodButtonTextActive: {
    color: '#FFFFFF',
  },
  form: {
    width: '100%',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 16,
    paddingHorizontal: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  inputContainerFocused: {
    borderColor: '#8B5CF6',
    backgroundColor: '#FFFFFF',
    shadowColor: '#8B5CF6',
    shadowOpacity: 0.2,
  },
  inputIcon: {
    marginRight: 16,
  },
  input: {
    flex: 1,
    paddingVertical: 18,
    fontSize: 16,
    color: '#1F2937',
    fontWeight: '500',
  },
  eyeIcon: {
    padding: 8,
  },
  authButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 16,
    paddingVertical: 18,
    marginBottom: 24,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  authButtonDisabled: {
    opacity: 0.7,
  },
  authButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  loadingButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  forgotPassword: {
    alignItems: 'center',
    marginBottom: 24,
  },
  forgotPasswordText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 14,
    fontWeight: '500',
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  switchText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 14,
  },
  switchLink: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  otpHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  otpTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.95)',
    marginBottom: 8,
  },
  otpSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    lineHeight: 20,
  },
  otpActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  resendButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  resendButtonText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 14,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
  backButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  backButtonText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 14,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: 16,
    marginTop: 12,
  },
});