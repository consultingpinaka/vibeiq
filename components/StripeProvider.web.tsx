import React from 'react';

interface StripeProviderProps {
  children: React.ReactNode;
}

export function StripeProvider({ children }: StripeProviderProps) {
  // Web platform doesn't need Stripe React Native provider
  return <>{children}</>;
}