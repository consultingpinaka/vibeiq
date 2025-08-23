import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  Animated,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Heart, Mail, UserPlus, LogIn, Lock, Eye, EyeOff, Sparkles } from 'lucide-react-native';
import { Phone } from 'lucide-react-native';
import { AuthService } from '@/services/auth';

const { width } = Dimensions.get('window');

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isSignupMode, setIsSignupMode] = useState(false);
  const [loginMethod, setLoginMethod] = useState<'email' | 'phone'>('email');
  const [phone, setPhone] = useState('');
  const [showOTPVerification, setShowOTPVerification] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [verificationPhone, setVerificationPhone] = useState('');
  const [emailFocused, setEmailFocused] = useState(false);
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [otpFocused, setOtpFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [confirmPasswordFocused, setConfirmPasswordFocused] = useState(false);
  const [showEmailConfirmation, setShowEmailConfirmation] = useState(false);
  const [signupEmail, setSignupEmail] = useState('');
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [showResetConfirmation, setShowResetConfirmation] = useState(false);
  
  const mounted = useRef(true);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    checkAuthStatus();
    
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
    
    return () => {
      mounted.current = false;
    };
  }, []);

  const checkAuthStatus = async () => {
    try {
      // Force logout to show login page
      await AuthService.logout();
    } catch (error) {
      console.error('Auth check error:', error);
      // Stay on login screen on any auth error
    } finally {
      if (mounted.current) {
        setIsCheckingAuth(false);
      }
    }
  };

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validatePhone = (phone: string): boolean => {
    // Basic phone validation - adjust regex based on your requirements
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    return phoneRegex.test(phone);
  };

  const formatPhoneNumber = (phone: string): string => {
    // Remove all non-digit characters except +
    let cleaned = phone.replace(/[^\d+]/g, '');
    
    // Ensure it starts with +
    if (!cleaned.startsWith('+')) {
      cleaned = '+' + cleaned;
    }
    
    return cleaned;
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
    if (loginMethod === 'email') {
      if (!email.trim()) {
        Alert.alert('Missing Information', 'Please enter your email address');
        return;
      }

      if (!validateEmail(email.trim())) {
        Alert.alert('Invalid Email', 'Please enter a valid email address');
        return;
      }
    } else {
      if (!phone.trim()) {
        Alert.alert('Missing Information', 'Please enter your phone number');
        return;
      }

      const formattedPhone = formatPhoneNumber(phone.trim());
      if (!validatePhone(formattedPhone)) {
        Alert.alert('Invalid Phone', 'Please enter a valid phone number with country code (e.g., +1234567890)');
        return;
      }
    }

    // Only validate password for email authentication
    if (loginMethod === 'email') {
      if (!password.trim()) {
        Alert.alert('Missing Information', 'Please enter your password');
        return;
      }

      if (isSignupMode) {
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
    }

    if (mounted.current) {
      setIsLoading(true);
    }
    
    try {
      let result;
      if (isSignupMode) {
        if (loginMethod === 'email') {
          result = await AuthService.signUp(email.trim().toLowerCase(), password);
        } else {
          const formattedPhone = formatPhoneNumber(phone.trim());
          result = await AuthService.signUpWithPhone(formattedPhone, password);
          
          if (mounted.current && result.success) {
            setVerificationPhone(formattedPhone);
            setShowOTPVerification(true);
            return;
          }
        }
        
        if (mounted.current && result.success) {
          if (result.message) {
            Alert.alert('Account Status', result.message);
          }
          
          if (loginMethod === 'email') {
            setSignupEmail(email.trim().toLowerCase());
            if (mounted.current) {
              setShowEmailConfirmation(true);
            }
          }
          return;
        }
      } else {
        if (loginMethod === 'email') {
          result = await AuthService.signIn(email.trim().toLowerCase(), password);
        } else {
          const formattedPhone = formatPhoneNumber(phone.trim());
          result = await AuthService.signInWithPhone(formattedPhone, '');
          
          if (mounted.current && result.success) {
            setVerificationPhone(formattedPhone);
            setShowOTPVerification(true);
            return;
          }
        }
        
        if (mounted.current && result.success) {
          // Check if user has completed onboarding
          const currentUser = await AuthService.getCurrentUser();
          if (currentUser && currentUser.onboardingCompleted) {
            if (mounted.current) {
              router.replace('/(tabs)');
            }
          } else if (currentUser && !currentUser.onboardingCompleted) {
            if (mounted.current) {
              router.replace('/onboarding');
            }
          }
          // If currentUser is null, stay on login screen
          return;
        }
      }

      if (mounted.current && !result.success) {
        let errorMessage = result.error || `${isSignupMode ? 'Account creation' : 'Authentication'} failed. Please try again.`;
        
        // Handle specific error cases
        if (isSignupMode && result.error?.includes('already registered')) {
          errorMessage = 'Already Signed up - Please Sign-in';
        } else if (!isSignupMode && (result.error?.includes('Invalid login credentials') || result.error?.includes('Email not confirmed') || result.error?.includes('Phone not confirmed') || result.error?.includes('User not found'))) {
          errorMessage = loginMethod === 'email' ? "User Doesn't exist - Please Signup" : "Phone number not registered - Please Signup";
        }
        
        Alert.alert(
          isSignupMode ? 'Signup Failed' : 'Login Failed', 
          errorMessage
        );
      }
    } catch (error) {
      if (mounted.current) {
        Alert.alert('Connection Error', `Unable to ${isSignupMode ? 'create account' : 'sign in'}. Please check your internet connection and try again.`);
      }
    } finally {
      if (mounted.current) {
        setIsLoading(false);
      }
    }
  };

  const handleOTPVerification = async () => {
    if (!otpCode.trim()) {
      Alert.alert('Missing Information', 'Please enter the verification code');
      return;
    }

    if (otpCode.trim().length !== 6) {
      Alert.alert('Invalid Code', 'Please enter the 6-digit verification code');
      return;
    }

    setIsLoading(true);
    try {
      const result = await AuthService.verifyOTP(verificationPhone, otpCode.trim());
      
      if (result.success && mounted.current) {
        // Check if user has completed onboarding
        const currentUser = await AuthService.getCurrentUser();
        if (currentUser && currentUser.onboardingCompleted) {
          if (mounted.current) {
            router.replace('/(tabs)');
          }
        } else if (currentUser && !currentUser.onboardingCompleted) {
          if (mounted.current) {
            router.replace('/onboarding');
          }
        }
        // If currentUser is null, stay on login screen
        return;
      } else {
        Alert.alert('Verification Failed', result.error || 'Invalid verification code. Please try again.');
      }
    } catch (error) {
      Alert.alert('Connection Error', 'Unable to verify code. Please check your internet connection and try again.');
    } finally {
      if (mounted.current) {
        setIsLoading(false);
      }
    }
  };

  const handleResendOTP = async () => {
    setIsLoading(true);
    try {
      const result = await AuthService.signInWithPhone(verificationPhone, '');
      
      if (result.success) {
        Alert.alert('Code Sent', 'A new verification code has been sent to your phone.');
      } else {
        Alert.alert('Resend Failed', result.error || 'Failed to resend verification code. Please try again.');
      }
    } catch (error) {
      Alert.alert('Connection Error', 'Unable to resend code. Please check your internet connection and try again.');
    } finally {
      if (mounted.current) {
        setIsLoading(false);
      }
    }
  };

  const handlePasswordReset = async () => {
    if (!resetEmail.trim()) {
      Alert.alert('Missing Information', 'Please enter your email address');
      return;
    }

    if (!validateEmail(resetEmail.trim())) {
      Alert.alert('Invalid Email', 'Please enter a valid email address');
      return;
    }

    setIsLoading(true);
    try {
      const result = await AuthService.resetPassword(resetEmail.trim().toLowerCase());
      
      if (result.success && mounted.current) {
        setShowResetConfirmation(true);
      } else {
        Alert.alert('Reset Failed', result.error || 'Failed to send reset email. Please try again.');
      }
    } catch (error) {
      Alert.alert('Connection Error', 'Unable to send reset email. Please check your internet connection and try again.');
    } finally {
      if (mounted.current) {
        setIsLoading(false);
      }
    }
  };

  const toggleMode = () => {
    setIsSignupMode(!isSignupMode);
    setPassword('');
    setConfirmPassword('');
    setPhone('');
    setOtpCode('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setShowOTPVerification(false);
  };

  const getPasswordStrength = (password: string): { strength: number; color: string; text: string } => {
    let strength = 0;
    if (password.length >= 8) strength += 25;
    if (/(?=.*[a-z])/.test(password)) strength += 25;
    if (/(?=.*[A-Z])/.test(password)) strength += 25;
    if (/(?=.*\d)/.test(password)) strength += 25;
    
    if (strength <= 25) return { strength, color: '#EF4444', text: 'Weak' };
    if (strength <= 50) return { strength, color: '#F59E0B', text: 'Fair' };
    if (strength <= 75) return { strength, color: '#10B981', text: 'Good' };
    return { strength, color: '#059669', text: 'Strong' };
  };

  if (isCheckingAuth) {
    return (
      <LinearGradient colors={['#667eea', '#764ba2', '#f093fb']} style={styles.loadingContainer}>
        <View style={styles.loadingContent}>
          <Heart size={48} color="#FFFFFF" fill="#FFFFFF" />
          <ActivityIndicator size="large" color="#FFFFFF" style={{ marginTop: 24 }} />
          <Text style={styles.loadingText}>Checking authentication...</Text>
          
          {loginMethod === 'phone' && (
            <Text style={styles.smsNotice}>
              Having SMS issues? Try{' '}
              <Text 
                style={styles.switchLink} 
                onPress={() => setLoginMethod('email')}
              >
                email login
              </Text>
            </Text>
          )}
          
          {loginMethod === 'phone' && (
            <Text style={styles.smsNotice}>
              Having SMS issues? Try{' '}
              <Text 
                style={styles.switchLink} 
                onPress={() => setLoginMethod('email')}
              >
                email signup
              </Text>
            </Text>
          )}
        </View>
      </LinearGradient>
    );
  }

  const passwordStrength = getPasswordStrength(password);

  if (showOTPVerification) {
    return (
      <LinearGradient colors={['#667eea', '#764ba2', '#f093fb']} style={styles.gradient}>
        <Animated.View 
          style={[
            styles.content,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <View style={styles.confirmationContainer}>
            <View style={styles.confirmationIconContainer}>
              <Phone size={48} color="#FFFFFF" />
              <View style={styles.checkmarkContainer}>
                <Text style={styles.checkmark}>📱</Text>
              </View>
            </View>
            
            <Text style={styles.confirmationTitle}>Verify Your Phone</Text>
            <Text style={styles.confirmationSubtitle}>
              Enter the 6-digit verification code sent to:
            </Text>
            <Text style={styles.confirmationEmail}>{verificationPhone}</Text>
            
            <View style={[styles.inputContainer, otpFocused && styles.inputContainerFocused]}>
              <Phone size={20} color={otpFocused ? '#8B5CF6' : '#9CA3AF'} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Enter 6-digit code"
                placeholderTextColor="#9CA3AF"
                value={otpCode}
                onChangeText={setOtpCode}
                keyboardType="number-pad"
                maxLength={6}
                editable={!isLoading}
                onFocus={() => setOtpFocused(true)}
                onBlur={() => setOtpFocused(false)}
              />
            </View>
            
            <TouchableOpacity
              style={[styles.authButton, isLoading && styles.authButtonDisabled]}
              onPress={handleOTPVerification}
              disabled={isLoading}
            >
              {isLoading ? (
                <View style={styles.loadingButtonContent}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.authButtonText}>Verifying...</Text>
                </View>
              ) : (
                <View style={styles.buttonContent}>
                  <Phone size={20} color="#FFFFFF" />
                  <Text style={styles.authButtonText}>Verify Code</Text>
                </View>
              )}
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.resendButton}
              onPress={handleResendOTP}
              disabled={isLoading}
            >
              <Text style={styles.resendButtonText}>Resend Code</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.backToLoginButton}
              onPress={() => {
                setShowOTPVerification(false);
                setIsSignupMode(false);
                setPhone('');
                setOtpCode('');
                setPassword('');
                setConfirmPassword('');
              }}
            >
              <LogIn size={20} color="#FFFFFF" />
              <Text style={styles.backToLoginText}>Back to Sign In</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </LinearGradient>
    );
  }

  if (showEmailConfirmation) {
    return (
      <LinearGradient colors={['#667eea', '#764ba2', '#f093fb']} style={styles.gradient}>
        <Animated.View 
          style={[
            styles.content,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <View style={styles.confirmationContainer}>
            <View style={styles.confirmationIconContainer}>
              <Mail size={48} color="#FFFFFF" />
              <View style={styles.checkmarkContainer}>
                <Text style={styles.checkmark}>✓</Text>
              </View>
            </View>
            
            <Text style={styles.confirmationTitle}>Check Your Email</Text>
            <Text style={styles.confirmationSubtitle}>
              Please verify your email address to complete your account setup.
            </Text>
            <Text style={styles.confirmationSubtitle}>
              We've sent a verification link to:
            </Text>
            <Text style={styles.confirmationEmail}>{signupEmail}</Text>
            
            <View style={styles.confirmationSteps}>
              <View style={styles.stepItem}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>1</Text>
                </View>
                <Text style={styles.stepText}>Check your email inbox (including spam folder)</Text>
              </View>
              <View style={styles.stepItem}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>2</Text>
                </View>
                <Text style={styles.stepText}>Click the verification link in the email</Text>
              </View>
              <View style={styles.stepItem}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>3</Text>
                </View>
                <Text style={styles.stepText}>Return here and sign in with your credentials</Text>
              </View>
            </View>
            
            <TouchableOpacity
              style={styles.backToLoginButton}
              onPress={() => {
                setShowEmailConfirmation(false);
                setIsSignupMode(false);
                setEmail('');
                setPassword('');
                setConfirmPassword('');
              }}
            >
              <LogIn size={20} color="#FFFFFF" />
              <Text style={styles.backToLoginText}>Back to Sign In</Text>
            </TouchableOpacity>
            
            <View style={styles.helpContainer}>
              <Text style={styles.helpText}>
                Didn't receive the verification email? Check your spam folder or try signing up again.
              </Text>
            </View>
          </View>
        </Animated.View>
      </LinearGradient>
    );
  }

  if (showPasswordReset) {
    if (showResetConfirmation) {
      return (
        <LinearGradient colors={['#667eea', '#764ba2', '#f093fb']} style={styles.gradient}>
          <Animated.View 
            style={[
              styles.content,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <View style={styles.confirmationContainer}>
              <View style={styles.confirmationIconContainer}>
                <Mail size={48} color="#FFFFFF" />
                <View style={styles.checkmarkContainer}>
                  <Text style={styles.checkmark}>✓</Text>
                </View>
              </View>
              
              <Text style={styles.confirmationTitle}>Check Your Email</Text>
              <Text style={styles.confirmationSubtitle}>
                We've sent a password reset link to:
              </Text>
              <Text style={styles.confirmationEmail}>{resetEmail}</Text>
              
              <View style={styles.confirmationSteps}>
                <View style={styles.stepItem}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>1</Text>
                  </View>
                  <Text style={styles.stepText}>Check your email inbox (including spam folder)</Text>
                </View>
                <View style={styles.stepItem}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>2</Text>
                  </View>
                  <Text style={styles.stepText}>Click the password reset link in the email</Text>
                </View>
                <View style={styles.stepItem}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>3</Text>
                  </View>
                  <Text style={styles.stepText}>Create your new password</Text>
                </View>
              </View>
              
              <TouchableOpacity
                style={styles.backToLoginButton}
                onPress={() => {
                  setShowPasswordReset(false);
                  setShowResetConfirmation(false);
                  setResetEmail('');
                }}
              >
                <LogIn size={20} color="#FFFFFF" />
                <Text style={styles.backToLoginText}>Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </LinearGradient>
      );
    }

    return (
      <LinearGradient colors={['#667eea', '#764ba2', '#f093fb']} style={styles.gradient}>
        <Animated.View 
          style={[
            styles.content,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <View style={styles.resetContainer}>
            <View style={styles.resetIconContainer}>
              <Lock size={48} color="#FFFFFF" />
            </View>
            
            <Text style={styles.resetTitle}>Reset Password</Text>
            <Text style={styles.resetSubtitle}>
              Enter your email address and we'll send you a link to reset your password.
            </Text>
            
            <View style={[styles.inputContainer, emailFocused && styles.inputContainerFocused]}>
              <Mail size={20} color={emailFocused ? '#8B5CF6' : '#9CA3AF'} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Enter your email address"
                placeholderTextColor="#9CA3AF"
                value={resetEmail}
                onChangeText={setResetEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
                onFocus={() => setEmailFocused(true)}
                onBlur={() => setEmailFocused(false)}
              />
            </View>
            
            <TouchableOpacity
              style={[styles.authButton, isLoading && styles.authButtonDisabled]}
              onPress={handlePasswordReset}
              disabled={isLoading}
            >
              {isLoading ? (
                <View style={styles.loadingButtonContent}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.authButtonText}>Sending Reset Email...</Text>
                </View>
              ) : (
                <View style={styles.buttonContent}>
                  <Mail size={20} color="#FFFFFF" />
                  <Text style={styles.authButtonText}>Send Reset Email</Text>
                </View>
              )}
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.backToLoginLink}
              onPress={() => {
                setShowPasswordReset(false);
                setResetEmail('');
              }}
              disabled={isLoading}
            >
              <Text style={styles.backToLoginLinkText}>Back to Sign In</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </LinearGradient>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <LinearGradient
        colors={['#667eea', '#764ba2', '#f093fb']}
        style={[styles.gradient, { paddingTop: insets.top }]}
      >
        <Animated.View 
          style={[
            styles.content,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <Heart size={48} color="#FFFFFF" fill="#FFFFFF" />
              <View style={styles.sparkleContainer}>
                <Sparkles size={20} color="#FFFFFF" style={styles.sparkle1} />
                <Sparkles size={16} color="#FFFFFF" style={styles.sparkle2} />
              </View>
            </View>
            <Text style={styles.title}>VibeIQ</Text>
            <Text style={styles.subtitle}>
              {isSignupMode 
                ? 'Join thousands discovering deeper connections through AI-powered relationship insights'
                : 'Welcome back! Ready to gain new insights into your relationships?'
              }
            </Text>
          </View>

          <View style={styles.form}>
            <View style={styles.modeToggle}>
              <TouchableOpacity
                style={[styles.modeButton, !isSignupMode && styles.modeButtonActive]}
                onPress={() => !isSignupMode || toggleMode()}
                disabled={isLoading}
              >
                <LogIn size={16} color={!isSignupMode ? '#FFFFFF' : '#8B5CF6'} />
                <Text style={[styles.modeButtonText, !isSignupMode && styles.modeButtonTextActive]}>
                  Sign In
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeButton, isSignupMode && styles.modeButtonActive]}
                onPress={() => isSignupMode || toggleMode()}
                disabled={isLoading}
              >
                <UserPlus size={16} color={isSignupMode ? '#FFFFFF' : '#8B5CF6'} />
                <Text style={[styles.modeButtonText, isSignupMode && styles.modeButtonTextActive]}>
                  Sign Up
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.loginMethodToggle}>
              <TouchableOpacity
                style={[styles.methodButton, loginMethod === 'email' && styles.methodButtonActive]}
                onPress={() => setLoginMethod('email')}
                disabled={isLoading}
              >
                <Mail size={14} color={loginMethod === 'email' ? '#FFFFFF' : '#8B5CF6'} />
                <Text style={[styles.methodButtonText, loginMethod === 'email' && styles.methodButtonTextActive]}>
                  Email
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.methodButton, loginMethod === 'phone' && styles.methodButtonActive]}
                onPress={() => setLoginMethod('phone')}
                disabled={isLoading}
              >
                <Phone size={14} color={loginMethod === 'phone' ? '#FFFFFF' : '#8B5CF6'} />
                <Text style={[styles.methodButtonText, loginMethod === 'phone' && styles.methodButtonTextActive]}>
                  Phone
                </Text>
              </TouchableOpacity>
            </View>

            {loginMethod === 'email' ? (
            <View style={[styles.inputContainer, emailFocused && styles.inputContainerFocused]}>
              <Mail size={20} color={emailFocused ? '#8B5CF6' : '#9CA3AF'} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Enter your email address"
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
            ) : (
              <View style={[styles.inputContainer, phoneFocused && styles.inputContainerFocused]}>
                <Phone size={20} color={phoneFocused ? '#8B5CF6' : '#9CA3AF'} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter phone number (+1234567890)"
                  placeholderTextColor="#9CA3AF"
                  value={phone}
                  onChangeText={(text) => setPhone(formatPhoneNumber(text))}
                  keyboardType="phone-pad"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isLoading}
                  onFocus={() => setPhoneFocused(true)}
                  onBlur={() => setPhoneFocused(false)}
                />
              </View>
            )}

            {/* Only show password fields for email authentication */}
            {loginMethod === 'email' && (
              <>
                <View style={[styles.inputContainer, passwordFocused && styles.inputContainerFocused]}>
                  <Lock size={20} color={passwordFocused ? '#8B5CF6' : '#9CA3AF'} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder={isSignupMode ? "Create a password" : "Enter your password"}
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
              </>
            )}

            {loginMethod === 'phone' && (
              <View style={styles.phoneAuthInfo}>
                <Text style={styles.phoneAuthText}>
                  📱 We'll send you a verification code via SMS
                </Text>
              </View>
            )}

            {isSignupMode && loginMethod === 'email' && password.length > 0 && (
              <View style={styles.passwordStrengthContainer}>
                <View style={styles.passwordStrengthHeader}>
                  <Text style={styles.passwordStrengthLabel}>Password Strength</Text>
                  <Text style={[styles.passwordStrengthText, { color: passwordStrength.color }]}>
                    {passwordStrength.text}
                  </Text>
                </View>
                <View style={styles.passwordStrengthBar}>
                  <View 
                    style={[
                      styles.passwordStrengthFill, 
                      { 
                        width: `${passwordStrength.strength}%`,
                        backgroundColor: passwordStrength.color 
                      }
                    ]} 
                  />
                </View>
              </View>
            )}

            {isSignupMode && loginMethod === 'email' && (
              <View style={[styles.inputContainer, confirmPasswordFocused && styles.inputContainerFocused]}>
                <Lock size={20} color={confirmPasswordFocused ? '#8B5CF6' : '#9CA3AF'} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Confirm your password"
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

            {isSignupMode && loginMethod === 'email' && (
              <View style={styles.passwordRequirements}>
                <Text style={styles.requirementsTitle}>Password Requirements:</Text>
                <View style={styles.requirementsList}>
                  <Text style={[
                    styles.requirementText,
                    password.length >= 8 && styles.requirementMet
                  ]}>
                    ✓ At least 8 characters
                  </Text>
                  <Text style={[
                    styles.requirementText,
                    /(?=.*[a-z])/.test(password) && styles.requirementMet
                  ]}>
                    ✓ One lowercase letter
                  </Text>
                  <Text style={[
                    styles.requirementText,
                    /(?=.*[A-Z])/.test(password) && styles.requirementMet
                  ]}>
                    ✓ One uppercase letter
                  </Text>
                  <Text style={[
                    styles.requirementText,
                    /(?=.*\d)/.test(password) && styles.requirementMet
                  ]}>
                    ✓ One number
                  </Text>
                </View>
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
                    {loginMethod === 'phone' 
                      ? (isSignupMode ? 'Sending Verification...' : 'Sending Code...')
                      : (isSignupMode ? 'Creating Account...' : 'Signing In...')
                    }
                  </Text>
                </View>
              ) : (
                <View style={styles.buttonContent}>
                  {loginMethod === 'phone' ? (
                    <Phone size={20} color="#FFFFFF" />
                  ) : isSignupMode ? (
                    <UserPlus size={20} color="#FFFFFF" />
                  ) : (
                    <LogIn size={20} color="#FFFFFF" />
                  )}
                  <Text style={styles.authButtonText}>
                    {loginMethod === 'phone' 
                      ? (isSignupMode ? 'Send Verification Code' : 'Send Login Code')
                      : (isSignupMode ? 'Create Account' : 'Sign In')
                    }
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {loginMethod === 'phone' && !isSignupMode && (
              <View style={styles.phoneHintContainer}>
                <Text style={styles.phoneHint}>
                  📱 We'll send you a verification code to sign in
                </Text>
              </View>
            )}

            {loginMethod === 'phone' && isSignupMode && (
              <View style={styles.phoneHintContainer}>
                <Text style={styles.phoneHint}>
                  📱 Include country code (e.g., +1 for US, +44 for UK). We'll send a verification code.{'\n'}
                  Note: SMS service must be configured in Supabase dashboard
                </Text>
              </View>
            )}

            <View style={styles.switchModeContainer}>
              <Text style={styles.switchModeText}>
                {isSignupMode ? 'Already have an account?' : "Don't have an account?"}
              </Text>
              <TouchableOpacity onPress={toggleMode} disabled={isLoading}>
                <Text style={styles.switchModeLink}>
                  {isSignupMode ? 'Sign in here' : 'Sign up here'}
                </Text>
              </TouchableOpacity>
            </View>

            {!isSignupMode && loginMethod === 'email' && (
              <View style={styles.forgotPasswordContainer}>
                <TouchableOpacity 
                  onPress={() => setShowPasswordReset(true)} 
                  disabled={isLoading}
                >
                  <Text style={styles.forgotPasswordLink}>Forgot your password?</Text>
                </TouchableOpacity>
              </View>
            )}

            {loginMethod === 'phone' && (
              <View style={styles.phoneInfoContainer}>
                <Text style={styles.phoneInfoText}>
                  {isSignupMode 
                    ? 'Phone authentication uses SMS verification codes instead of passwords.'
                    : 'We\'ll send a verification code to your phone number.'
                  }
                </Text>
              </View>
            )}

            <View style={styles.featuresContainer}>
              <Text style={styles.featuresTitle}>
                {isSignupMode ? 'What you\'ll get:' : 'Welcome back to:'}
              </Text>
              <View style={styles.featuresList}>
                <View style={styles.featureItem}>
                  <View style={styles.featureDot} />
                  <Text style={styles.featureText}>AI-powered relationship analysis</Text>
                </View>
                <View style={styles.featureItem}>
                  <View style={styles.featureDot} />
                  <Text style={styles.featureText}>Personalized insights and recommendations</Text>
                </View>
                <View style={styles.featureItem}>
                  <View style={styles.featureDot} />
                  <Text style={styles.featureText}>Track your relationship progress over time</Text>
                </View>
              </View>
            </View>

            <View style={styles.disclaimerContainer}>
              <Text style={styles.disclaimer}>
                By continuing, you agree to our Terms of Service and Privacy Policy. 
                Your data is encrypted and secure.
              </Text>
            </View>
          </View>
        </Animated.View>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContent: {
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: 12,
    fontWeight: '500',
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
    position: 'relative',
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
  sparkleContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  sparkle1: {
    position: 'absolute',
    top: 10,
    right: 15,
  },
  sparkle2: {
    position: 'absolute',
    bottom: 15,
    left: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: 16,
  },
  form: {
    width: '100%',
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 16,
    padding: 6,
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    transition: 'all 0.2s ease',
  },
  modeButtonActive: {
    backgroundColor: '#8B5CF6',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  modeButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
  },
  modeButtonTextActive: {
    color: '#FFFFFF',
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
  passwordStrengthContainer: {
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  passwordStrengthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  passwordStrengthLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '500',
  },
  passwordStrengthText: {
    fontSize: 12,
    fontWeight: '600',
  },
  passwordStrengthBar: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  passwordStrengthFill: {
    height: '100%',
    borderRadius: 2,
    transition: 'width 0.3s ease',
  },
  passwordRequirements: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  requirementsTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 8,
  },
  requirementsList: {
    gap: 4,
  },
  requirementText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    fontWeight: '500',
  },
  requirementMet: {
    color: '#10B981',
    fontWeight: '600',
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
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  authButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  switchModeContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
    gap: 6,
  },
  switchModeText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '500',
  },
  switchModeLink: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  loginMethodToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
    gap: 4,
  },
  methodButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  methodButtonActive: {
    backgroundColor: '#8B5CF6',
  },
  methodButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
  },
  methodButtonTextActive: {
    color: '#FFFFFF',
  },
  phoneAuthInfo: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  phoneAuthText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    fontWeight: '500',
  },
  phoneHintContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  phoneHint: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    fontWeight: '500',
  },
  phoneInfoContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  phoneInfoText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    fontWeight: '500',
    lineHeight: 16,
  },
  resendButton: {
    marginTop: 16,
    marginBottom: 8,
  },
  resendButtonText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '600',
    textDecorationLine: 'underline',
    textAlign: 'center',
  },
  featuresContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  featuresTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
    textAlign: 'center',
  },
  featuresList: {
    gap: 8,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featureDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  featureText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
    flex: 1,
  },
  disclaimerContainer: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  disclaimer: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
    lineHeight: 18,
    fontWeight: '400',
  },
  confirmationContainer: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  confirmationIconContainer: {
    position: 'relative',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  checkmarkContainer: {
    position: 'absolute',
    bottom: -5,
    right: -5,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#10B981',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  checkmark: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  confirmationTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  confirmationSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    marginBottom: 8,
  },
  confirmationEmail: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 32,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  confirmationSteps: {
    width: '100%',
    marginBottom: 32,
    gap: 16,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#8B5CF6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  stepNumberText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  stepText: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
    flex: 1,
  },
  backToLoginButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 24,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
    width: '100%',
  },
  backToLoginText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  helpContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  helpText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    lineHeight: 20,
  },
  resetContainer: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  resetIconContainer: {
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
  resetTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  resetSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
    paddingHorizontal: 16,
  },
  forgotPasswordContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  forgotPasswordLink: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  backToLoginLink: {
    marginTop: 24,
  },
  backToLoginLinkText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
  smsNotice: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 8,
  },
});