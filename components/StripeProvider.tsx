import React from 'react';
import { StripeProvider as StripeReactNativeProvider } from '@stripe/stripe-react-native';

interface StripeProviderProps {
  children: React.ReactNode;
}

export function StripeProvider({ children }: StripeProviderProps) {
  const publishableKey = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  
  if (!publishableKey || !publishableKey.startsWith('pk_')) {
    console.error('Invalid or missing EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY. Expected format: pk_test_... or pk_live_...');
    console.error('Current value:', publishableKey);
    return <>{children}</>;
  }

  return (
    <StripeReactNativeProvider
      publishableKey={publishableKey}
      merchantIdentifier="merchant.com.vibeiq.app"
      urlScheme="myapp"
    >
      {children}
    </StripeReactNativeProvider>
  );
}