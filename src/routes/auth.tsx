import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { RegistrationFields, RegistrationField, registrationFormData } from '@/components/RegistrationFields';
import { registrationComplete, registrationSchema, type AccountType } from '@/lib/registration';
import { useMe } from '@/lib/me';
import { oauthReturnPath } from '@/lib/oauth-return-path';
import beach from '@/assets/auth-beach.jpg';
import logoIcon from '@/assets/e-imovel-icone.png.asset.json';

export const Route = createFileRoute('/auth')({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): { cadastro?: boolean; next?: string } => ({
    ...(s['cadastro'] === true || s['cadastro'] === 'true' ? { cadastro: true } : {}),
    ...(typeof s['next'] === 'string' && oauthReturnPath(s['next']) !== '/' ? { next: oauthReturnPath(s['next']) } : {}),
  }),
  head: () => ({ meta: [
    { title: 'Entrar ou criar conta — e-imóvel' },
    { name: 'description', content: 'Crie seu cadastro de proprietário, corretor ou imobiliária no e-imóvel, com e-mail ou Google.' },
    { property: 'og:title', content: 'Entrar ou criar conta — e-imóvel' },
    { property: 'og:description', content: 'Cadastro de proprietários, corretores e imobiliárias com dados obrigatórios por perfil.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { cadastro, next } = Route.useSearch();
  const goNext = () => { if (next) { window.location.href = next; return true; } return false; };
  const back = (path: string) => window.location.origin + (next ? `/auth?next=${encodeURIComponent(next)}` : path);
  const { data: me } = useMe();
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState<AccountType>('owner');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (me) { if (registrationComplete(me.profile) && goNext()) return; void navigate({ to: registrationComplete(me.profile) ? '/painel' : '/completar-cadastro', replace: true }); }
  }, [me, navigate]); // eslint-disable-line react-hooks/exhaustive-deps

  async function signIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLoading(true); setError('');
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email: String(f.get('email')).trim(), password: String(f.get('password')) });
      if (authError) throw new Error('E-mail ou senha incorretos.');
      if (goNext()) return;
      await navigate({ to: '/painel' });
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível entrar.'); }
    finally { setLoading(false); }
  }
  async function signUp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError('');
    const form = e.currentTarget;
    const parsed = registrationSchema.safeParse(registrationFormData(form, type));
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Confira os dados obrigatórios.'); return; }
    const f = new FormData(form);
    setLoading(true);
    try {
      const { data, error: authError } = await supabase.auth.signUp({ email: parsed.data.email, password: String(f.get('password')), options: {
        emailRedirectTo: back('/auth'),
        data: { ...parsed.data, full_name: type === 'agency' ? parsed.data.company_name : parsed.data.full_name },
      } });
      if (authError) throw authError;
      if (data.session) await navigate({ to: '/painel' });
      else setSent(true);
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível criar a conta.'); }
    finally { setLoading(false); }
  }
  async function google() {
    setLoading(true); setError('');
    try {
      sessionStorage.setItem('registration-account-type', type);
      const result = await lovable.auth.signInWithOAuth('google', { redirect_uri: back('/auth'), extraParams: { prompt: 'select_account' } });
      if (result.error) throw result.error;
      if (result.redirected) return;
      await navigate({ to: '/painel' });
    } catch { setError('Não foi possível entrar pelo Google. Tente novamente.'); }
    finally { setLoading(false); }
  }
  return <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
    <img src={beach} alt="Praia com areia e mar" width={1920} height={1280} className="absolute inset-0 h-full w-full object-cover" />
    <div className="absolute inset-0 bg-veil" />
    <div className="relative w-full max-w-md rounded-lg bg-card p-6 shadow-soft sm:p-8">
      <Link to="/" className="flex items-center gap-3"><img src={logoIcon.url} alt="" width={738} height={716} className="h-10 w-10 shrink-0" /><span className="text-2xl font-bold text-foreground">e-imóvel</span></Link>
      <h1 className="mt-4 text-lg font-semibold">Entre ou crie sua conta</h1>
      {sent ? <div className="mt-6 space-y-2"><h2 className="text-2xl font-semibold">Confira seu e-mail</h2><p className="text-sm text-muted-foreground">Enviamos um link de confirmação. {type !== 'owner' && 'Seu CRECI será conferido pelo administrador antes de liberar o acesso aos imóveis.'}</p></div> : <>
        <Tabs defaultValue={cadastro ? 'up' : 'in'} className="mt-6" onValueChange={() => setError('')}>
          <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="in">Entrar</TabsTrigger><TabsTrigger value="up">Criar conta</TabsTrigger></TabsList>
          <TabsContent value="in"><form onSubmit={signIn} className="mt-4 space-y-4"><RegistrationField name="email" label="E-mail" type="email" /><RegistrationField name="password" label="Senha" type="password" /><Button className="w-full" disabled={loading}>Entrar</Button></form></TabsContent>
          <TabsContent value="up"><form onSubmit={signUp} className="mt-4 space-y-4"><RegistrationFields type={type} onType={setType} /><RegistrationField name="password" label="Senha (mín. 6)" type="password" /><Button className="w-full" disabled={loading}>Criar conta</Button></form></TabsContent>
        </Tabs>
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />ou<span className="h-px flex-1 bg-border" /></div>
        <Button type="button" variant="outline" className="google-signin w-full" disabled={loading} onClick={google}>
          <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
          Continuar com Google
        </Button>
      </>}
    </div>
  </div>;
}
