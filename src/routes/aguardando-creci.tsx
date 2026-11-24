import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { registrationComplete } from '@/lib/registration';
import { Button } from '@/components/ui/button';
import { useMe } from '@/lib/me';

export const Route = createFileRoute('/aguardando-creci')({
  ssr: false,
  staticData: { sitemap: false },
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: '/auth' });
    const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
    if (error) throw new Error('Não foi possível conferir seu cadastro.');
    if (!registrationComplete(profile)) throw redirect({ to: '/completar-cadastro' });
    const [{ data: admin }, { data: approved }] = await Promise.all([supabase.rpc('has_role', { _user_id: data.user.id, _role: 'admin' }), supabase.rpc('is_approved_agent', { _user_id: data.user.id })]);
    if (profile.account_type === 'owner' || admin || approved) throw redirect({ to: '/painel' });
  },
  head: () => ({ meta: [
    { title: 'Conferência do CRECI — e-imóvel' },
    { name: 'description', content: 'Acompanhe a conferência do registro profissional no CRECI-SC.' },
    { property: 'og:title', content: 'Conferência do CRECI — e-imóvel' },
    { property: 'og:description', content: 'Liberação após conferência do nome e registro ativo no CRECI-SC.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  component: Waiting,
});
function Waiting() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await supabase.auth.signOut(); qc.clear(); await navigate({ to: '/auth', replace: true });
  }
  return <main className="mx-auto min-h-screen max-w-lg space-y-5 px-5 py-12">
    <Link to="/" className="text-2xl font-bold">e-imóvel</Link>
    <h1 className="text-3xl font-bold">{me?.profile?.creci_status === 'rejected' ? 'CRECI não aprovado' : 'CRECI aguardando conferência'}</h1>
    <p className="text-muted-foreground">O administrador precisa confirmar que seu CRECI-SC está ativo e vinculado ao seu nome ou razão social. As demais telas permanecem bloqueadas até a confirmação.</p>
    <div className="flex flex-wrap gap-3">
      <Button asChild variant="outline"><Link to="/completar-cadastro">Conferir meus dados</Link></Button>
      <Button onClick={() => void navigate({ to: '/painel' })}>Verificar liberação</Button>
      <Button variant="ghost" onClick={signOut}>Sair</Button>
    </div>
  </main>;
}