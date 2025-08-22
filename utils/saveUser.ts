import { supabase } from '@/lib/supabase';

export const saveUser = async (userData) => {
  const {
    data: { user },
    error: sessionError,
  } = await supabase.auth.getUser();

  if (sessionError || !user) {
    throw new Error('No authenticated user');
  }

  const { error } = await supabase.from('users').insert([
    {
      id: user.id, // assuming `id` is your PK and matches auth.uid()
      ...userData,
    },
  ]);

  if (error) throw error;
};