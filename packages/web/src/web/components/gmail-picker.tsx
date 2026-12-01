import { useEffect, useRef, useState } from "react";
import { Mail } from "lucide-react";
import { Button } from "./ui/button";
import { useGmail } from "../queries/integrations";
import { authClient } from "../lib/auth";

type Selection = NonNullable<ReturnType<typeof useGmail>["analyze"]["data"]>;
export function GmailPicker({ onAnalyzed, onClear }: { onAnalyzed: (data: Selection) => void; onClear: () => void }) {
  const { status, start, finish, list, analyze, disconnect } = useGmail();
  const { data } = authClient.useSession();
  const demo = data?.user.email.toLowerCase().endsWith("@opspilot.example");
  const [picked, setPicked] = useState("");
  const [notice, setNotice] = useState("");
  const complete = useRef(false);
  const finishFlow = finish.mutate;
  useEffect(() => {
    if (complete.current) return;
    const params = new URLSearchParams(location.search);
    const code = params.get("code"), state = params.get("state"), error = params.get("error");
    if (!code && !error) return;
    complete.current = true;
    window.history.replaceState(window.history.state, "", "/mailguard");
    if (code && state) finishFlow({ code, state }, { onSuccess: () => setNotice("Gmail connecté. Aucun message n’a été analysé.") });
    else setNotice("Connexion Gmail annulée ou refusée.");
  }, [finishFlow]);
  const error = finish.error ?? start.error ?? disconnect.error ?? analyze.error ?? list.error ?? status.error;
  const connected = (status.data?.connected || finish.isPending) && !disconnect.isPending;
  return <section className="cl-gmail" aria-labelledby="gmail-heading">
    <div><p className="cl-kicker"><Mail size={16} /> IMPORT À LA DEMANDE</p><h3 id="gmail-heading">Depuis Gmail</h3>
      <p>{demo ? "Indisponible pour les comptes de démonstration partagés. La saisie manuelle reste disponible." : "Choisissez le message à analyser. Aucun envoi, aucune modification et aucune analyse automatique."}</p></div>
    {!demo && (status.isPending ? <output>Vérification de la connexion…</output> : status.data?.configured === false ? <p>Le pilote OAuth Gmail n’est pas configuré. Vous pouvez coller le texte de votre email.</p> : connected ? <>
      <div className="cl-trust-actions"><Button type="button" variant="outline" disabled={list.isPending || finish.isPending || analyze.isPending} onClick={() => { setNotice(""); setPicked(""); list.mutate(); }}>{list.isPending ? "Chargement…" : "Afficher les 8 derniers objets"}</Button><Button type="button" variant="ghost" disabled={finish.isPending || analyze.isPending || list.isPending} onClick={() => disconnect.mutate(undefined, { onSuccess: (r) => { list.reset(); analyze.reset(); onClear(); setPicked(""); setNotice(r.revokedAtGoogle ? "Gmail déconnecté et accès révoqué chez Google." : "Gmail déconnecté ici. Vous pouvez vérifier la révocation dans votre compte Google."); } })}>Déconnecter Gmail</Button></div>
      {list.data?.length === 0 && <p>Aucun message dans la boîte de réception.</p>}
      {!!list.data?.length && <div className="cl-trust-actions"><label className="cl-trust-field">Message à analyser<select value={picked} onChange={(e) => setPicked(e.target.value)}><option value="">Sélectionnez un objet</option>{list.data.map((m) => <option key={m.id} value={m.id}>{m.subject || "(Sans objet)"}{m.date && /^\d+$/.test(m.date) ? ` · ${new Date(Number(m.date)).toLocaleDateString("fr-FR")}` : ""}</option>)}</select></label><Button type="button" disabled={!picked || analyze.isPending} onClick={() => analyze.mutate({ id: picked }, { onSuccess: onAnalyzed })}>{analyze.isPending ? "Analyse…" : "Analyser le message sélectionné"}</Button></div>}
    </> : <Button type="button" variant="outline" disabled={start.isPending || disconnect.isPending || Boolean(status.error)} onClick={() => start.mutate({ origin: location.origin }, { onSuccess: ({ url }) => location.assign(url) })}>{start.isPending ? "Ouverture de Google…" : "Connecter Gmail"}</Button>)}
    {notice && <output>{notice}</output>}{error && <p role="alert">{error.message}</p>}
  </section>;
}
