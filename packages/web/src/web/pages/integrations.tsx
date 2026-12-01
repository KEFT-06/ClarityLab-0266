import { useState } from "react";
import { Code2, KeyRound, Copy, Check } from "lucide-react";
import { Button } from "../components/ui/button";
import { useApiKeys } from "../queries/integrations";
import { authClient } from "../lib/auth";

const options = [
  ["mailguard:analyze", "Analyser un email · MailGuard"],
  ["verity:analyze", "Analyser une affirmation · Verity"],
  ["stock:read", "Consulter l’inventaire · OpsPilot"],
  ["forecast:read", "Consulter les prévisions · OpsPilot"],
] as const;
type Scope = (typeof options)[number][0];
export default function Integrations() {
  const { list, create, revoke } = useApiKeys();
  const { data } = authClient.useSession();
  const demo = data?.user.email.toLowerCase().endsWith("@opspilot.example");
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<Scope[]>([]);
  const [copied, setCopied] = useState(false);
  const [target, setTarget] = useState("");
  const error = create.error ?? revoke.error ?? list.error;
  return <div className="cl-trust-page">
    <header className="cl-trust-heading"><p className="cl-kicker"><Code2 size={17} /> ESPACE DÉVELOPPEUR</p><h1>Clés API</h1><p>Connectez un client tiers aux ateliers. Chaque clé a ses propres permissions et expire après 90 jours.</p></header>
    <div className="cl-trust-grid">
      <section className="cl-trust-card"><h2><KeyRound size={20} /> Créer une clé</h2>
        {demo ? <p>La création est désactivée sur les comptes de démonstration partagés.</p> : <form onSubmit={(e) => { e.preventDefault(); setCopied(false); create.mutate({ name, scopes }, { onSuccess: () => { setName(""); setScopes([]); } }); }}>
          <label className="cl-trust-field">Nom de la clé<input aria-label="Nom de la clé" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={64} required placeholder="Ex. tableau de bord interne" /></label>
          <fieldset><legend>Autorisations</legend>{options.map(([scope, label]) => <label className="cl-trust-check" key={scope}><input aria-label={label} type="checkbox" checked={scopes.includes(scope)} onChange={(e) => setScopes(e.target.checked ? [...scopes, scope] : scopes.filter((s) => s !== scope))} />{label}</label>)}</fieldset>
          <p>Le stock et les prévisions nécessitent une appartenance Gestion. Aucune modification OpsPilot possible.</p>
          <Button disabled={!scopes.length || name.trim().length < 2 || create.isPending || Boolean(create.data)}>{create.isPending ? "Création…" : "Créer la clé"}</Button>
        </form>}
        {create.data && <div className="cl-secret"><strong>Copiez cette clé maintenant. Elle ne sera plus affichée.</strong><input readOnly value={create.data.key} aria-label="Secret de la clé" onFocus={(e) => e.target.select()} /><div className="cl-trust-actions"><Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(create.data!.key).then(() => setCopied(true)).catch(() => setCopied(false))}>{copied ? <Check /> : <Copy />}{copied ? "Copiée" : "Copier"}</Button><Button type="button" variant="ghost" onClick={() => create.reset()}>Masquer</Button></div></div>}
      </section>
      <section className="cl-trust-card"><h2>Vos clés</h2>{list.isPending && <output>Chargement des clés…</output>}{list.data?.length === 0 && <p>Aucune clé pour l’instant.</p>}
        {list.data?.map((k) => <article className="cl-key-row" key={k.id}><div><strong>{k.name}</strong><p><code>…{k.id.slice(-8)}</code> · {k.revokedAt ? "Révoquée" : k.expiresAt <= Date.now() ? "Expirée" : `Expire le ${new Date(k.expiresAt).toLocaleDateString("fr-FR")}`}</p><p>{k.scopes.join(" · ")}</p></div>{!k.revokedAt && k.expiresAt > Date.now() && <div>{target === k.id ? <div className="cl-trust-actions"><Button variant="destructive" disabled={revoke.isPending} onClick={() => revoke.mutate({ id: k.id }, { onSuccess: () => setTarget("") })}>Confirmer</Button><Button variant="ghost" onClick={() => setTarget("")}>Annuler</Button></div> : <Button variant="outline" onClick={() => setTarget(k.id)}>Révoquer</Button>}</div>}</article>)}
        {error && <p role="alert" className="cl-alert">{error.message}</p>}
      </section>
    </div>
    <section className="cl-trust-card"><h2>Brancher un client</h2><p>Utilisez HTTPS et gardez la clé côté serveur, hors du code et des journaux. Claude Desktop peut utiliser l’adaptateur MCP local fourni dans le code. Claude Web requiert un connecteur MCP distant, non fourni.</p>
      <pre>{`curl -X POST '${location.origin}/api/rpc/external/stock' \\\n  -H "Authorization: Bearer $CLARITY_API_KEY"`}</pre>
      <dl className="cl-api-table"><dt>stock</dt><dd>Aucun corps · stock:read</dd><dt>forecast</dt><dd><code>{'{"json":{"productId":"…"}}'}</code> · forecast:read</dd><dt>mailguard</dt><dd><code>{'{"json":{"subject":"…","body":"…"}}'}</code> · mailguard:analyze</dd><dt>verity</dt><dd><code>{'{"json":{"text":"…"}}'}</code> · verity:analyze</dd></dl>
      <p>Chemins sous <code>/api/rpc/external/</code>, méthode POST. Pour un corps JSON, ajoutez <code>Content-Type: application/json</code>. Quota partagé : 30 requêtes/minute par compte.</p>
    </section>
  </div>;
}
