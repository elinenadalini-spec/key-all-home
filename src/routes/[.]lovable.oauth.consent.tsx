import { createFileRoute, redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type OAuthResult = { data: { redirect_url?: string; redirect_to?: string; client?: { name?: string; redirect_uri?: string } } | null; error: { message: string } | null };
type OAuthApi = {
  getAuthorizationDetails: (id: string) => Promise<OAuthResult>;
  approveAuthorization: (id: string) => Promise<OAuthResult>;
  denyAuthorization: (id: string) => Promise<OAuthResult>;
};
const oauth = () => (supabase.auth as unknown as { oauth: OAuthApi }).oauth;

export const Route = createFileRoute("/.lovable/oauth/consent")({
  staticData: { sitemap: false },
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({ authorization_id: typeof s["authorization_id"] === "string" ? s["authorization_id"] : "" }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error("Pedido de autorização inválido.");
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/auth", search: { next: location.pathname + location.searchStr } });
  },
  loader: async ({ location }) => {
    const id = new URLSearchParams(location.search).get("authorization_id")!;
    const { data, error } = await oauth().getAuthorizationDetails(id);
    if (error) throw new Error("Este pedido expirou ou não é válido.");
    const immediate = data?.redirect_url ?? data?.redirect_to;
    if (immediate && !data?.client) throw redirect({ href: immediate });
    const { data: u } = await supabase.auth.getUser();
    return { client: data?.client?.name ?? "Um aplicativo", uri: data?.client?.redirect_uri ?? "", email: u.user?.email ?? "" };
  },
  component: Consent,
  errorComponent: ({ error }: ErrorComponentProps) => <main className="mx-auto max-w-md p-8"><h1 className="text-xl font-bold">Não foi possível abrir este pedido</h1><p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : "Tente conectar novamente."}</p></main>,
});

function Consent() {
  const d = Route.useLoaderData() ?? { client: "Um aplicativo", uri: "", email: "" };
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function decide(approve: boolean) {
    setBusy(true); setError("");
    const { data, error } = approve ? await oauth().approveAuthorization(authorization_id) : await oauth().denyAuthorization(authorization_id);
    const target = data?.redirect_url ?? data?.redirect_to;
    if (error || !target) { setBusy(false); setError("Não foi possível concluir. Tente novamente."); return; }
    window.location.href = target;
  }
  return <main className="flex min-h-screen items-center justify-center p-4">
    <div className="w-full max-w-md space-y-4 rounded-lg border bg-card p-6 shadow-soft">
      <h1 className="text-xl font-bold">Conectar {d.client} ao e-imóvel</h1>
      <p className="text-sm">Isso permite que {d.client} use o e-imóvel como você{d.email ? <> (<b>{d.email}</b>)</> : null}.</p>
      {d.uri && <p className="break-all text-xs text-muted-foreground">Destino: {d.uri}</p>}
      <ul className="list-disc pl-5 text-sm"><li>Compartilhar seu perfil básico e e-mail</li><li>Consultar imóveis e calendários que você já pode ver</li></ul>
      <p className="text-xs text-muted-foreground">Isso não ignora as permissões e autorizações do app.</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2"><Button disabled={busy} onClick={() => decide(true)}>Permitir</Button><Button variant="outline" disabled={busy} onClick={() => decide(false)}>Cancelar conexão</Button></div>
    </div>
  </main>;
}
