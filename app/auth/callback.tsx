import { useEffect } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import { Heart } from 'lucide-react-native';

export default function AuthCallback() {
  const router = useRouter();
  const params = useLocalSearchParams();

  useEffect(() => {
    const handleConfirmation = async () => {
      try {
        const { access_token, refresh_token } = params;

        if (access_token && refresh_token) {
          // Complete sign-in with Supabase
          const { error } = await supabase.auth.setSession({ 
            access_token: access_token as string, 
            refresh_token: refresh_token as string 
          });

          if (error) {
            console.error('Session error:', error);
            router.replace('/');
            return;
          }

          // Check if user has completed onboarding
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const { data: profile } = await supabase
              .from('users')
              .select('onboarding_completed')
              .eq('id', user.id)
              .single();

            if (profile?.onboarding_completed) {
              router.replace('/(tabs)');
            } else {
              router.replace('/onboarding');
            }
          } else {
            router.replace('/');
          }
        } else {
          // No tokens found, redirect to login
          router.replace('/');
        }
      } catch (error) {
        console.error('Auth callback error:', error);
        router.replace('/');
      }
    };

    handleConfirmation();
  }, [params]);

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={['#667eea', '#764ba2']} style={styles.gradient}>
        <View style={styles.content}>
          <Heart size={48} color="#FFFFFF" fill="#FFFFFF" />
          <ActivityIndicator size="large" color="#FFFFFF" style={{ marginTop: 24 }} />
          <Text style={styles.text}>Confirming your email...</Text>
        </View>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  text: {
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: 12,
    fontWeight: '500',
  },
});