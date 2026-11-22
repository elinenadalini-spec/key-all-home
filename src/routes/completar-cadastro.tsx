import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useMe } from '@/lib/me';
import { registrationComplete, registrationSchema, accountTypes, type AccountType } from '@/lib/registration';
import { RegistrationFields, registrationFormData } from '@/components/RegistrationFields';
import { Button } from '@/components/ui/button';
import logo from '@/assets/e-imovel-icone.png.asset.json';

export const Route = createFileRoute('/completar-cadastro')({
  ssr: false,
  staticData: { sitemap: false },
  beforeLoad: async () => { const { data } = await supabase.auth.getUser(); if (!data.user) throw redirect({ to: '/auth' }); },
  head: () => ({ meta: [
    { title: 'Complete seu cadastro — e-imóvel' },
    { name: 'description', content: 'Informe os dados obrigatórios de proprietário, corretor ou imobiliária para concluir seu cadastro no e-imóvel.' },
    { property: 'og:title', content: 'Complete seu cadastro — e-imóvel' },
    { property: 'og:description', content: 'Conclua seu cadastro com CPF ou CNPJ e registro profissional quando necessário.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  component: CompleteRegistration,
});
function CompleteRegistration() {
  const { data: me, isPending } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [type, setType] = useState<AccountType>('owner');
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!me) return;
    const stored = sessionStorage.getItem('registration-account-type');
    setType(me.profile?.account_type ?? 'owner');
    if (stored && accountTypes.includes(stored as AccountType) && !registrationComplete(me.profile)) setType(stored as AccountType);
    setReady(true);
  }, [me]);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!me || saving) return;
    const parsed = registrationSchema.safeParse(registrationFormData(e.currentTarget, type));
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Confira os dados obrigatórios.'); return; }
    setSaving(true); setError('');
    try {
      const v = parsed.data;
      const { error: saveError } = await supabase.rpc('complete_registration', { _type: v.account_type, _name: v.full_name, _company: v.company_name, _document: v.document, _creci: v.creci });
      if (saveError) throw saveError;
      const { data: profile, error: readError } = await supabase.from('profiles').select('*').eq('id', me.user.id).single();
      if (readError || !registrationComplete(profile)) throw new Error('Não foi possível concluir seu cadastro.');
      sessionStorage.removeItem('registration-account-type');
      await qc.invalidateQueries({ queryKey: ['me'] });
      await navigate({ to: '/painel', replace: true });
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível salvar. Confira os dados e tente novamente.'); }
    finally { setSaving(false); }
  }
  async function signOut() {
    await qc.cancelQueries(); qc.clear(); await supabase.auth.signOut(); await navigate({ to: '/auth', replace: true });
  }
  return <main className="min-h-screen bg-background px-4 py-10">
    <div className="mx-auto max-w-md">
      <Link to="/" className="flex items-center gap-3"><img src={logo.url} alt="" width={738} height={716} className="h-10 w-10" /><span className="text-2xl font-bold">e-imóvel</span></Link>
      <h1 className="mt-8 text-3xl font-bold">Complete seu cadastro</h1>
      {isPending || !ready ? <p className="mt-5 text-muted-foreground">Carregando cadastro…</p> : <form onSubmit={save} className="mt-6 space-y-4">
        <RegistrationFields type={type} onType={setType} lockedType={registrationComplete(me?.profile ?? null)} email={me?.user.email ?? ''} values={{ full_name: me?.profile?.full_name ?? '', company_name: me?.profile?.company_name ?? '', document: me?.profile?.document ?? '', creci: me?.profile?.creci ?? '' }} />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {type !== 'owner' && <p className="text-sm text-muted-foreground">O CRECI será analisado pelo administrador antes de liberar o acesso aos imóveis.</p>}
        <Button className="w-full" disabled={saving}>{saving ? 'Salvando…' : 'Salvar e continuar'}</Button>
      </form>}
      <Button type="button" variant="ghost" className="mt-4" onClick={signOut}>Sair</Button>
    </div>
  </main>;
}
