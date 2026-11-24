import { redirect } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { registrationComplete } from './registration';

// The managed parent owns authentication; this checks registration, not sessions.
export async function requireCompleteRegistration() {
  const { data: user, error: userError } = await supabase.auth.getUser();
  if (userError || !user.user) throw redirect({ to: '/auth' });
  const { data, error } = await supabase.from('profiles').select('*').eq('id', user.user.id).maybeSingle();
  if (error) throw new Error('Não foi possível conferir seu cadastro.');
  if (!registrationComplete(data)) throw redirect({ to: '/completar-cadastro' });
  if (data?.account_type !== 'owner') {
    const [{ data: admin, error: adminError }, { data: approved, error: approvalError }] = await Promise.all([
      supabase.rpc('has_role', { _user_id: user.user.id, _role: 'admin' }),
      supabase.rpc('is_approved_agent', { _user_id: user.user.id }),
    ]);
    if (adminError || approvalError) throw new Error('Não foi possível conferir a aprovação do CRECI.');
    if (!admin && !approved) throw redirect({ to: '/aguardando-creci' });
  }
}
