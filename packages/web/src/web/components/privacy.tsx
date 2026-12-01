import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { ShieldCheck, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "./ui/button";

const key = "clarity-privacy-v1";
const retention = 180 * 86_400_000;
function preference(): boolean | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const { allowed, time } = JSON.parse(raw);
    return typeof allowed === "boolean" && typeof time === "number" && Date.now() - time < retention && time <= Date.now() ? allowed : null;
  } catch { return null; }
}
let started = false;
let lastPath = "";
const publicPage = () => ["/", "/confidentialite"].includes(location.pathname) && !location.search && !location.hash;
function reportPublicPage() {
  const stats = (window as Window & { stonks?: { view: (path: string) => void } }).stonks;
  if (!stats || !publicPage() || preference() !== true || lastPath === location.pathname) return;
  lastPath = location.pathname;
  stats.view(lastPath);
}
function activate() {
  if (!publicPage()) { lastPath = ""; return; }
  if (started) { reportPublicPage(); return; }
  const inert = document.querySelector<HTMLScriptElement>('script[data-consent-src="/runable.js"]');
  if (!inert) return;
  const active = document.createElement("script");
  active.src = "/runable.js";
  for (const { name, value } of Array.from(inert.attributes)) if (name.startsWith("data-") && name !== "data-consent-src") active.setAttribute(name, value);
  active.setAttribute("data-autocollect", "false");
  active.addEventListener("load", reportPublicPage, { once: true });
  started = true;
  inert.after(active);
}
export function PrivacyLink() {
  return <button type="button" className="cl-privacy-link" onClick={() => window.dispatchEvent(new Event("clarity-privacy"))}>Préférences de confidentialité</button>;
}
export function PrivacyControls() {
  const [path] = useLocation();
  const [choice, setChoice] = useState(preference);
  const [opened, open] = useState(false);
  const [draft, setDraft] = useState(false);
  const [storageBlocked, setStorageBlocked] = useState(false);
  useEffect(() => {
    if (choice === true) activate();
  }, [choice, path]);
  useEffect(() => {
    function show() { setDraft(choice === true); open(true); }
    function sync(event: StorageEvent) {
      if (event.key !== key && event.key !== null) return;
      const next = preference();
      if (next !== true && started) window.location.reload();
      else setChoice(next);
    }
    window.addEventListener("clarity-privacy", show);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener("clarity-privacy", show); window.removeEventListener("storage", sync); };
  }, [choice]);
  function save(allowed: boolean) {
    try { localStorage.setItem(key, JSON.stringify({ allowed, time: Date.now() })); }
    catch { setStorageBlocked(true); setChoice(false); open(false); return; }
    setChoice(allowed);
    open(false);
    if (!allowed && started) window.location.reload();
  }
  return <>
    {(choice === null || storageBlocked) && !opened && <section className="cl-consent" aria-labelledby="consent-title">
      <div><h2 id="consent-title"><ShieldCheck size={20} /> Vos choix de confidentialité</h2>
        <p>{storageBlocked ? "Le navigateur ne conserve pas votre choix. La mesure reste désactivée." : "Les fonctions essentielles restent actives. La mesure d’audience est facultative."} <Link href="/confidentialite">En savoir plus</Link></p></div>
      {!storageBlocked && <div className="cl-consent-actions">
        <Button variant="ghost" onClick={() => { setDraft(false); open(true); }}>Personnaliser</Button>
        <Button variant="outline" onClick={() => save(false)}>Tout refuser</Button>
        <Button variant="outline" onClick={() => save(true)}>Tout accepter</Button>
      </div>}
    </section>}
    <Dialog.Root open={opened} onOpenChange={open}>
      <Dialog.Portal><Dialog.Overlay className="cl-overlay" />
        <Dialog.Content className="cl-dialog cl-privacy-dialog">
          <Dialog.Title>Préférences de confidentialité</Dialog.Title>
          <Dialog.Description>Votre choix est conservé sur cet appareil pendant 180 jours.</Dialog.Description>
          <Dialog.Close className="cl-dialog-close" aria-label="Fermer"><X size={20} /></Dialog.Close>
          <div className="cl-privacy-row"><strong>Fonctions essentielles</strong><p>Connexion, sécurité et mémorisation des préférences. Toujours actives.</p></div>
          <label className="cl-privacy-row"><input aria-label="Mesure d’audience Runable" type="checkbox" checked={draft} onChange={(e) => setDraft(e.target.checked)} /> <strong>Mesure d’audience Runable</strong><p>Autorise l’envoi de données de navigation au service de mesure. Vous pouvez retirer votre accord ici.</p></label>
          <div className="cl-consent-actions"><Button variant="outline" onClick={() => save(false)}>Tout refuser</Button><Button onClick={() => save(draft)}>Enregistrer mes choix</Button></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </>;
}
