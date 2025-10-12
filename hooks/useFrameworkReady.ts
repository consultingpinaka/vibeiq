import { useEffect } from 'react';

export function useFrameworkReady() {
  useEffect(() => {
    // Native platforms don't need framework ready hook
  }, []);
}