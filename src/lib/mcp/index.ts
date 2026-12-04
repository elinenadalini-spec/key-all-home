import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listProperties from "./tools/list-properties";
import getCalendar from "./tools/get-calendar";

const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "e-imovel",
  title: "e-imovel",
  version: "0.1.0",
  instructions: "Ferramentas do e-imóvel. Consulte os imóveis que você pode ver e o calendário de disponibilidade e diárias, respeitando as autorizações do app.",
  auth: auth.oauth.issuer({ issuer: `https://${projectRef}.supabase.co/auth/v1`, acceptedAudiences: "authenticated" }),
  tools: [listProperties, getCalendar],
});
