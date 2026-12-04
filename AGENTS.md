<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Structured property amenities and room/garage counts are persisted in properties through the existing atomic change RPC and shown read-only to authorized viewers; descriptions remain separate. Why: preserve searchable structured information, ownership restrictions and auditing.
- Access control lives in RLS (owner / authorized approved agent / admin via has_role & agent_has_access); UI queries the browser client directly. Why: one source of truth for permissions.
- Inventory owner filtering applies only to non-admin owners; administrators read the full RLS-visible inventory even when they also hold the owner role. Why: administrators must see properties linked to other owners without transferring ownership.
- Property photos are in a private bucket under `<owner_id>/<property_id>/...` and shown via signed URLs. Why: workspace blocks public buckets and agents must only see authorized properties.
- The first account ever created gets the admin role (handle_new_user trigger). Why: bootstraps the portfolio manager without manual SQL.
- Agent "network" visibility (owner contacts, other properties' cover photo) is exposed only via security-definer RPCs (agent_owner_contacts, agent_network_properties) gated by agent_connected_to_owner; full property access still requires an authorizations row. Why: agents must never read unauthorized property rows directly.
- Intermediation term text lives in app_terms (admin-editable) with code defaults in src/lib/terms.ts as fallback. Why: works before the admin saves any text.
- Property changes use an authenticated server function and service-only atomic RPC; owners manage their own properties, verified admins may edit information and seasonal calendars (not others' photos/deletion), and both are audited with the real actor. Why: allow administrative portfolio management without expanding agent rights or transferring ownership.
- Properties store segment membership in segments and independent sale/annual/seasonal prices; shared information, photos, calendars and authorization remain attached to one property. Legacy segment/base_price are synchronized compatibility mirrors; inventory and restricted network RPCs filter by membership. Why: support multiple activities without duplicating properties or expanding access.
- Internal notification delivery is a durable inbox insert, with per-authorization opt-out and recipient read acknowledgements; IP-bearing history is owner-only. Why: avoid exposing audit IPs or describing inbox persistence as email delivery.
- Calendar edits use the shared calendarDayChange helper and include the stored note in each day payload. Why: blocking dates or changing prices must not erase unrelated observations.
- The Cadastro owner directory combines RLS-visible profiles with admin-only directory contacts; demo contacts are not auth accounts. Why: show searchable examples without granting access or exposing unrelated owners to agents.
- Agent property Information uses the restricted owner-contact RPC; administrators and agents expand directory owners through the same RLS-protected property query grouped by membership. Why: administrators see the owner's portfolio while agents keep individually authorized access without private bank data.
- Granting/revoking agent authorizations goes through the setAgentAuthorizations server function (owner of each property or verified admin), which records acceptance time, edge IP and granter; agents read their own term evidence via the agent_authorization_terms RPC. Why: trustworthy term records without letting browsers write IPs.
- Owner-only accounts (owner role, not admin) use a left sidebar navigation in AppShell; admin and professional navigation stay separate. Why: each profile's layout is configured independently.
- Authorization term PDFs are generated client-side (jspdf) from RLS-visible data; the validation code derives from the authorization id. Why: no server storage needed until the validation page exists.

- Registration uses a shared schema and child registration guards without replacing the managed auth layout; SQL validates completion and gates application data through restrictive policies and permission helpers. Why: Google and email accounts must complete the same required fields without granting approval or elevated roles.
- CPF check digits are validated in the shared registration schema and SQL; CRECI approval uses an admin-only atomic review RPC with official-name evidence and identity-matching access checks. Why: client validation or an approval flag alone cannot prove valid identity or professional registration; official review is manual, never inferred from number format.
- The app MCP server (src/lib/mcp) is read-only and OAuth-protected; tools query with the caller's token so existing RLS decides visibility. Why: external assistants must never see more than the user sees, and writes stay on the audited server functions.
