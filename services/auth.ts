import { supabase } from '@/lib/supabase';
import { User } from '@/types/user';

export class AuthService {
  static async signUpWithPhone(phone: string, password: string): Promise<{ success: boolean; error?: string; message?: string }> {
    try {
      // Validate phone number format
      if (!phone.startsWith('+')) {
        return { success: false, error: 'Phone number must include country code (e.g., +1234567890)' };
      }

      console.log('Attempting phone signup with:', phone);
      
      // Sign up with phone using OTP
      const { data: otpData, error: otpError } = await supabase.auth.signInWithOtp({
        phone,
        options: {
          shouldCreateUser: false,
        },
      });

      if (otpError) {
        console.error('OTP signup error:', otpError);
        
        // Handle specific error cases
        if (otpError.message.includes('Signups not allowed for otp')) {
          return { success: false, error: 'Phone signup is not enabled. Please use email signup or contact support.' };
        }
        if (otpError.message.includes('SMS provider')) {
          return { success: false, error: 'SMS service is not configured. Please contact support or try email signup.' };
        }
        if (otpError.message.includes('sms_send_failed') || otpError.message.includes('The requested resource')) {
          return { success: false, error: 'SMS service configuration error. Please use email signup or contact support.' };
        }
        if (otpError.message.includes('rate limit')) {
          return { success: false, error: 'Too many SMS requests. Please wait a few minutes before trying again.' };
        }
        if (otpError.message.includes('invalid phone')) {
          return { success: false, error: 'Invalid phone number format. Please include country code (e.g., +1234567890)' };
        }
        if (otpError.message.includes('User not found')) {
          return { success: false, error: 'Phone number not registered. Please use email signup to create an account first.' };
        }
        
        return { success: false, error: otpError.message };
      }

      console.log('OTP signup initiated for:', phone);
      return { 
        success: true, 
        message: 'Verification code sent to your phone. Please check your SMS messages and enter the 6-digit code.' 
      };
    } catch (error) {
      console.error('Phone signup error:', error);
      return { success: false, error: 'An unexpected error occurred' };
    }
  }

  static async signUpWithPhoneAndPassword(phone: string, password: string): Promise<{ success: boolean; error?: string; message?: string }> {
    try {
      const { data, error } = await supabase.auth.signUp({
        phone,
        password,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data.user) {
        // Create user profile in our users table
        try {
          const { data: profileData, error: profileError } = await supabase
            .from('users')
            .insert([{ 
              id: data.user.id,
              email: data.user.phone || `${data.user.phone}@phone.local`,
            }]);

          if (profileError) {
            if (profileError.code === '23505') {
              return { success: false, error: 'Phone number already registered. Please sign in!' };
            } else {
              console.error('Insert error:', profileError);
              return { success: false, error: 'Something went wrong. Please try again later.' };
            }
          }
          
          return { 
            success: true, 
            message: 'Please check your phone for the verification code and enter it to complete signup.' 
          };
        } catch (e) {
          console.error('Unexpected error:', e);
          return { success: false, error: 'Unexpected error occurred. Please check your internet connection.' };
        }
      }
      
      return { success: false, error: 'User creation failed' };
    } catch (error) {
      console.error('Phone signup error:', error);
      return { success: false, error: 'An unexpected error occurred' };
    }
  }

  static async signInWithPhone(phone: string, password: string): Promise<{ success: boolean; error?: string }> {
    try {
      // Validate phone number format
      if (!phone.startsWith('+')) {
        return { success: false, error: 'Phone number must include country code (e.g., +1234567890)' };
      }

      console.log('Attempting phone signin with:', phone);
      
      // For phone sign-in, use OTP method
      const { data, error } = await supabase.auth.signInWithOtp({
        phone,
        options: {
          shouldCreateUser: false,
        },
      });

      if (error) {
        console.error('Phone signin error:', error);
        
        // Handle specific error cases
        if (error.message.includes('SMS provider')) {
          return { success: false, error: 'SMS service is not configured. Please contact support or try email signin.' };
        }
        if (error.message.includes('sms_send_failed') || error.message.includes('The requested resource')) {
          return { success: false, error: 'SMS service configuration error. Please use email signin or contact support.' };
        }
        if (error.message.includes('rate limit')) {
          return { success: false, error: 'Too many SMS requests. Please wait a few minutes before trying again.' };
        }
        if (error.message.includes('User not found')) {
          return { success: false, error: 'Phone number not registered. Please sign up first.' };
        }
        
        return { success: false, error: error.message };
      }

      console.log('OTP signin initiated for:', phone);
      return { 
        success: true,
        message: 'Verification code sent to your phone. Please check your SMS messages and enter the 6-digit code.'
      };
    } catch (error) {
      console.error('Phone signin error:', error);
      return { success: false, error: 'An unexpected error occurred' };
    }
  }

  static async signInWithPhoneAndPassword(phone: string, password: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        phone,
        password,
      });

      if (error) {
        if (error.message.includes('Phone not confirmed')) {
          return { success: false, error: "Please verify your phone number before signing in. Check your SMS for the verification code." };
        } else if (error.message.includes('Invalid login credentials') || 
                   error.message.includes('User not found')) {
          return { success: false, error: "Phone number not registered - Please signup" };
        }
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error) {
      console.error('Phone signin error:', error);
      return { success: false, error: 'An unexpected error occurred' };
    }
  }

  static async verifyOTP(phone: string, token: string): Promise<{ success: boolean; error?: string }> {
    try {
      console.log('Verifying OTP for phone:', phone, 'with token:', token);
      
      const { data, error } = await supabase.auth.verifyOtp({
        phone,
        token,
        type: 'sms',
      });

      if (error) {
        return { success: false, error: error.message };
      }

      console.log('OTP verification successful');
      
      // After successful OTP verification, create or update user profile
      if (data.user) {
        try {
          // Check if user profile exists
          const { data: existingProfile, error: profileError } = await supabase
            .from('users')
            .select('id')
            .eq('id', data.user.id)
            .maybeSingle();

          if (profileError && profileError.code !== 'PGRST116') {
            console.error('Error checking existing profile:', profileError);
          }

          if (!existingProfile) {
            // Create new user profile
            const { error: insertError } = await supabase
              .from('users')
              .insert([{
                id: data.user.id,
                email: data.user.email || phone,
                contact_number: phone,
              }]);

            if (insertError) {
              console.error('Error creating user profile:', insertError);
              // Don't fail the authentication, just log the error
            } else {
              console.log('User profile created successfully');
            }
          } else {
            // Update existing profile with phone number if not set
            const { error: updateError } = await supabase
              .from('users')
              .update({ contact_number: phone })
              .eq('id', data.user.id)
              .is('contact_number', null);

            if (updateError) {
              console.error('Error updating user profile with phone:', updateError);
            }
          }
        } catch (profileError) {
          console.error('Profile management error:', profileError);
          // Don't fail authentication for profile errors
        }
      }

      return { success: true };
    } catch (error) {
      console.error('OTP verification error:', error);
      return { success: false, error: 'An unexpected error occurred' };
    }
  }

  static async resendOTP(phone: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.auth.signInWithOtp({
        phone,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error) {
      console.error('Resend OTP error:', error);
      return { success: false, error: 'An unexpected error occurred' };
    }
  }

  static async signUp(email: string, password: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: 'https://jxl21lp8303vlyv.boltexpo.dev/auth/callback'
        }
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data.user) {
        // Create user profile in our users table
        try {
          const { data: profileData, error: profileError } = await supabase
            .from('users')
            .insert([{ 
              id: data.user.id,
              email: data.user.email!,
            }]);

          if (profileError) {
            if (profileError.code === '23505') {
              // Profile already exists, show alert and return error
              alert('Profile already exist. Please Signin!');
              return { success: false, error: 'Profile already exist. Please Signin!' };
            } else {
              console.error('Insert error:', profileError);
              alert('Something went wrong. Please try again later.');
              return { success: false, error: 'Something went wrong. Please try again later.' };
            }
          }
          
          // Profile creation successful
          console.log('User saved successfully:', profileData);
          return { success: true };
        } catch (e) {
          console.error('Unexpected error:', e);
          return { success: false, error: 'Unexpected error occurred. Please check your internet connection.' };
        }

      }
      
      // If no user was created, return error
      return { success: false, error: 'User creation failed' };
    } catch (error) {
      console.error('Signup error:', error);
      // Check if it's a user already exists error
      if (error?.message && error.message.includes('already registered')) {
        return { success: false, error: 'Profile already exist. Please Signin!' };
      }
      return { success: false, error: 'An unexpected error occurred' };
    }
  }

  static async signIn(email: string, password?: string): Promise<{ success: boolean; error?: string }> {
    try {
      if (password) {
        // Sign in with email and password
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          // Check if it's a user not found or invalid credentials error
          if (error.message.includes('Email not confirmed')) {
            return { success: false, error: "Please verify your email address before signing in. Check your inbox for the verification link." };
          } else if (error.message.includes('Invalid login credentials') || 
                     error.message.includes('User not found')) {
            return { success: false, error: "User Doesn't exist - Please Signup" };
          }
          return { success: false, error: error.message };
        }

        return { success: true };
      } else {
        // For backward compatibility with email-only login
        // In production, you might want to remove this or implement magic links
        const { data, error } = await supabase.auth.signInWithOtp({
          email,
          options: {
            shouldCreateUser: true,
          },
        });

        if (error) {
          return { success: false, error: error.message };
        }

        return { success: true };
      }
    } catch (error) {
      console.error('Signin error:', error);
      return { success: false, error: 'An unexpected error occurred' };
    }
  }

  static async logout(): Promise<void> {
    try {
      console.log('Starting logout process...');
      
      // Sign out from Supabase
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('Supabase signOut error:', error);
        throw error;
      }
      console.log('Supabase signOut completed');
      
      // Clear any stored data after successful logout
      try {
        const AsyncStorage = await import('@react-native-async-storage/async-storage');
        await AsyncStorage.default.multiRemove([
          'pendingAnalysis',
          'fetchPreviousAnalysis'
        ]);
        console.log('AsyncStorage cleared');
      } catch (storageError) {
        console.error('Error clearing AsyncStorage:', storageError);
      }
    } catch (error) {
      console.error('Logout error:', error);
      throw error;
    }
  }

  static async resetPassword(email: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: 'myapp://reset-password',
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error) {
      console.error('Password reset error:', error);
      return { success: false, error: 'An unexpected error occurred' };
    }
  }

  static async updatePassword(newPassword: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error) {
      console.error('Password update error:', error);
      return { success: false, error: 'An unexpected error occurred' };
    }
  }

  static async isAuthenticated(): Promise<boolean> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      return !!session;
    } catch (error) {
      console.error('Auth check error:', error);
      return false;
    }
  }

  static async getCurrentUser(): Promise<User | null> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) return null;

      const { data: profile, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (error || !profile) {
        if (error) {
          console.error('Profile fetch error:', error);
        } else {
          console.error('Profile not found for authenticated user:', user.id);
          
          // Automatically create profile for authenticated user
          try {
            const { data: newProfile, error: insertError } = await supabase
              .from('users')
              .insert([{ 
                id: user.id,
                email: user.email || user.phone || '',
                contact_number: user.phone || null,
              }])
              .select()
              .single();

            if (insertError) {
              console.error('Failed to create user profile:', insertError);
              return null;
            }

            // Return the newly created profile
            return {
              id: newProfile.id,
              email: newProfile.email,
              name: newProfile.name || '',
              age: newProfile.age || 0,
              dateOfBirth: newProfile.date_of_birth ? new Date(newProfile.date_of_birth) : new Date(),
              sex: newProfile.sex || 'male',
              currentJob: newProfile.current_job || '',
              location: newProfile.location || '',
              nativeCountry: newProfile.native_country || '',
              hobbies: newProfile.hobbies || undefined,
              moreAboutYou: newProfile.more_about_you || undefined,
              onboardingCompleted: newProfile.onboarding_completed || false,
              relationshipStatus: newProfile.relationship_status || 'single',
              partnerName: newProfile.partner_name || undefined,
              relationshipDuration: newProfile.relationship_duration || undefined,
              additionalDetails: newProfile.additional_details || undefined,
              createdAt: new Date(newProfile.created_at || Date.now()),
            };
          } catch (createError) {
            console.error('Error creating user profile:', createError);
            return null;
          }
        }
        return null;
      }

      return {
        id: profile.id,
        email: profile.email,
        name: profile.name || '',
        age: profile.age || 0,
        dateOfBirth: profile.date_of_birth ? new Date(profile.date_of_birth) : new Date(),
        sex: profile.sex || 'male',
        currentJob: profile.current_job || '',
        location: profile.location || '',
        nativeCountry: profile.native_country || '',
        hobbies: profile.hobbies || undefined,
        moreAboutYou: profile.more_about_you || undefined,
        onboardingCompleted: profile.onboarding_completed || false,
        relationshipStatus: profile.relationship_status || 'single',
        partnerName: profile.partner_name || undefined,
        relationshipDuration: profile.relationship_duration || undefined,
        additionalDetails: profile.additional_details || undefined,
        createdAt: new Date(profile.created_at || Date.now()),
      };
    } catch (error) {
      console.error('Get user error:', error);
      return null;
    }
  }

  static async saveUser(user: User): Promise<void> {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      
      if (!authUser) {
        throw new Error('No authenticated user');
      }

      const { error } = await supabase
        .from('users')
        .upsert({
          id: authUser.id,
          email: user.email,
          contact_number: user.contactNumber || null,
          name: user.name,
          age: user.age,
          date_of_birth: user.dateOfBirth?.toISOString().split('T')[0] || null,
          sex: user.sex,
          current_job: user.currentJob,
          location: user.location,
          native_country: user.nativeCountry,
          hobbies: user.hobbies || null,
          more_about_you: user.moreAboutYou || null,
          onboarding_completed: user.onboardingCompleted,
          relationship_status: user.relationshipStatus,
          partner_name: user.partnerName || null,
          relationship_duration: user.relationshipDuration || null,
          additional_details: user.additionalDetails || null,
        });

      if (error) {
        throw error;
      }
    } catch (error) {
      console.error('Save user error:', error);
      throw error;
    }
  }

  // Legacy method for backward compatibility
  static async login(email: string): Promise<boolean> {
    const result = await this.signIn(email);
    return result.success;
  }
}