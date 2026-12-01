# OpsPilot AI — Guide de démarrage, architecture et évaluation

**OpsPilot AI fonctionne dans l’espace Gestion de ClarityLab, en démonstration uniquement.** Le parcours va d’une facture importée à un brouillon de réapprovisionnement explicable, puis à une commande de démonstration créée après validation. Les comptes sont partagés : ne chargez aucune donnée réelle ou confidentielle. Aucun fournisseur n’est contacté et aucun achat ni paiement n’est effectué.

## 1. Essayer la démo

Dans ClarityLab, ouvrez **Connexion**, puis utilisez `admin.a@opspilot.example` et `OpsPilot-Demo-2026!`. Ce compte ouvre Gestion directement. Les autres modules de ClarityLab sont accessibles depuis son tableau de bord.

| Entreprise fictive | Administrateur | Analyste | Lecteur |
|---|---|---|---|
| Douala Distribution | `admin.a@opspilot.example` | `analyst.a@opspilot.example` | `reader.a@opspilot.example` |
| Yaoundé Négoce | `admin.b@opspilot.example` | `analyst.b@opspilot.example` | `reader.b@opspilot.example` |

Le mot de passe est identique pour les six comptes. Pour vérifier la différence entre les deux entreprises, utilisez deux profils de navigateur distincts. Pour changer de compte dans le même profil, quittez Gestion via **Retour à ClarityLab**, puis déconnectez-vous.

1. Dans **Documents**, ouvrez `facture-duplicat-241.csv` pour voir le total incohérent et la provenance. Vous pouvez aussi importer une facture fictive et corriger ses champs ; chaque enregistrement crée une version.
2. Dans **Assistant**, recherchez `Atlas délai`, puis ouvrez la source. Essayez `cours bitcoin` pour vérifier l’abstention.
3. Dans **Prévisions**, choisissez **A-001**. Vérifiez les 14 jours, les MAE/WAPE et le risque daté. Dans **Anomalies**, ouvrez par exemple un écart de réception (42 attendues, 36 reçues).
4. Dans **Assistant**, gardez la demande proposée et choisissez **A-001** ou tous les produits. Ouvrez le brouillon et contrôlez le stock SQL, la demande prévue, les conditions et les citations. Modifiez une quantité pour créer la v2. Sans cocher « J’approuve… » sur la version affichée, aucune commande ne peut être créée. Après confirmation par un administrateur, une référence de commande **démo** apparaît dans Réapprovisionnement et l’action est inscrite au journal.

## 2. Démarrer localement

Prérequis vérifiés : Linux, Node.js (26 dans le bac à sable), Bun (1.4.4 ici), `pdftotext` et `prlimit`. Sur Debian/Ubuntu : `sudo apt-get install poppler-utils util-linux`. Aucune clé de LLM ni compte Turso n’est nécessaire en local.

Dans une **copie locale propre**, sans `.env` ni base gérée, exécutez depuis la racine :

```bash
bun install --frozen-lockfile
cp docs/env.example.txt .env
secret=$(bun --print 'crypto.randomUUID() + crypto.randomUUID()')
db="$PWD/opspilot.db"
sed -i "s|^BETTER_AUTH_SECRET=.*|BETTER_AUTH_SECRET=$secret|; s|^DATABASE_URL=.*|DATABASE_URL=file:$db|" .env
unset secret db
(cd packages/web && bun run db:migrate && \
  OPSPILOT_ALLOW_DEMO_SEED=1 bun --env-file=../../.env scripts/seed-gestion.ts)
bun run dev
```

Ouvrez `http://localhost:4200/connexion`. Le port est défini par la configuration de l’application. Le seul fichier d’environnement actif est `.env` ; `docs/env.example.txt` est l’exemple sans secrets. N’écrasez pas un `.env` Runable existant. Utilisez une URL SQLite **absolue** (Drizzle CLI et Vite peuvent démarrer de répertoires différents). Les valeurs du courtier en `.invalid` laissent l’accès email des comptes générés opérationnel mais ne configurent ni Google, ni l’envoi de vérification/réinitialisation pour les autres comptes.

Les quatre migrations sont versionnées dans `packages/web/drizzle/`. Le seed nécessite un consentement explicite (`OPSPILOT_ALLOW_DEMO_SEED=1`), est réexécutable, et ne réinitialise pas les modifications ni les commandes. Ne l’activez jamais en production. Pour repartir de zéro, démarrez avec une **nouvelle** base de démonstration. Graine `20261118` : 25 produits et 4 fournisseurs par entreprise, 27 450 observations au total (ventes quotidiennes du 1er mai 2025 au 31 octobre 2026), stocks initiaux au 1er novembre 2026, six pics étiquetés, deux écarts de réception et des factures/contrats synthétiques.

## 3. Architecture et permissions

| Couche | Implémentation |
|---|---|
| Interface | React, Vite, Wouter et TanStack Query ; `packages/web/src/web/pages/gestion*.tsx` et `web/queries/gestion*.ts`. |
| API | Hono + procédures typées oRPC, schémas Zod ; `packages/web/src/api/routes/gestion*.ts`. |
| Identité | Better Auth existant. Session vérifiée → adhésion serveur → entreprise et rôle. Aucun `tenant_id` fourni par le client. |
| Métier | `api/services/gestion*.ts` ; calculs purs séparés de la persistance, montants exacts en centièmes entiers. |
| Données | Drizzle + SQLite/libSQL (Turso géré ou fichier local) ; filtres d’entreprise côté serveur pour les lignes, l’audit, les fichiers, les passages et les propositions. Une seule adhésion Gestion par utilisateur. |
| Documents | Original privé en base, empreinte SHA-256, passages et versions. Téléchargement par RPC authentifiée, pas d’URL publique. |
| Approbation | Contrôle du rôle et de `id + version + confirm:true`, mise à jour conditionnelle et insertion de la commande/audit dans la même transaction. Contrainte SQL d’unicité par entreprise/proposition. Le rejeu de la version approuvée renvoie la référence existante. |

Les trois rôles peuvent lire, chercher et consulter le journal de leur entreprise. Analystes et administrateurs peuvent importer/corriger, qualifier une alerte et créer/modifier un brouillon. Seuls les administrateurs approuvent une version ou modifient la devise d’affichage (XAF, EUR, USD ; pas de conversion).

### API

Procédures `POST /api/rpc/<groupe>/<procédure>`, session vérifiée (cookie ou `Authorization: Bearer …`), enveloppe JSON oRPC `{"json":{…}}`. Le client React utilise les types exportés par le routeur. Les entrées avec paramètres rejettent les clés inconnues.

| Groupe | Procédures et entrées clés |
|---|---|
| `gestion` | `overview`, `inventory`, `audit` : pas de paramètre. `product` : `id`. `currency` : `currency`. |
| `gestionDocuments` | `list`. `detail`, `original` : `id`. `import` : `name`, `bytes` base64, `synthetic:true`. `correct` : `id`, `version`, `invoice`. `search` : `query`. |
| `gestionAnalysis` | `forecast` : `id` produit. `alerts`. `review` : `id` alerte et `status` (`new`, `reviewing`, `resolved`, `false_positive`). |
| `gestionReorder` | `list`. `draft` : `command` et `productId` facultatif. `edit` : `id`, `version`, `productId`, `supplierId`, `quantity`, `unitPrice` décimal texte ou `null`. `approve` : `id`, `version`, `confirm:true`. |

Erreurs typiques : 401 sans session, 403 sans rôle, 404 hors entreprise, 409 sur version périmée et 429 si le quota partagé de 30 RPC/minute par compte est dépassé.

### Traitements et calculs

- **Documents.** 240 Ko/fichier, 100 documents par entreprise et 200 extraits par document. Le CSV facture attend `numero,fournisseur,date,devise,article,quantite,prix_unitaire,taxe_ligne,total` (même total répété pour toutes les lignes). PDF texte : extraction limitée aux 20 premières pages avec Poppler et plafonds temps/ressources ; champs structurés si les lignes portent exactement `FACTURE:`, `FOURNISSEUR:`, `DATE:`, `DEVISE:`, `TOTAL:` et `ARTICLE: Libellé | quantité | prix unitaire | taxe`. PDF libre indexé et corrigeable si le texte est récupérable ; PDF scanné et PNG/JPEG à saisir manuellement. Les images sont contrôlées par structure/signature, pas décodées. Le total est `Σ(quantité × prix unitaire + taxe de ligne)`.
- **Recherche.** Classement sur mots normalisés, recouvrement minimal de 60 % (au moins un mot), jusqu’à 5 résultats filtrés à la source. Les citations ouvrent le document ; les pages viennent uniquement du PDF. Pour les `contrat-*.csv` tabulaires, le système signale des valeurs différentes sur une même clause parmi les citations trouvées, sans arbitrage. Les autres contradictions ne sont pas détectées systématiquement. Texte documentaire affiché comme donnée, jamais comme instruction.
- **Prévision.** Baseline naïve hebdomadaire et Ridge (`ridge-recursive-v1`). Lags 1/7/28, moyennes 7/28 et calendrier ; césures chronologiques 70/15/15. Fenêtres de 14 jours et origine glissante ; choix de λ et du modèle sur la MAE de validation, puis mesures sur le test pour les deux méthodes. WAPE = somme des erreurs absolues / somme des ventes absolues (indéfini si le dénominateur vaut zéro). Réentraînement final sur l’historique. Minimum 150 jours consécutifs ; pas d’intervalle fiable. L’horizon de la démo est **du 1er au 14 novembre 2026**, non les 14 jours à venir depuis aujourd’hui.
- **Risque et proposition.** Le premier jour où la demande cumulée dépasse le stock est le jour de rupture estimé. La couverture du délai utilise la demande cumulée pendant le délai, dans la limite de l’horizon. Si le besoin net (`max(0, plafond(demande14 − stock))`) est positif, la quantité proposée est le plus grand de ce besoin et du minimum fournisseur. Ni réservations, ni réceptions futures, ni stock de sécurité. Sous-total indicatif hors taxes et frais ; une correction de fournisseur ne réutilise pas ses anciennes citations. La commande démo ne modifie pas le stock.
- **Anomalies.** Même fournisseur et numéro, total arithmétique, variation de prix d’au moins 30 % à fournisseur/article/devise identiques, ventes hautes ou basses par rapport aux quatre semaines précédentes au même jour, écart quantité reçue/attendue. Une alerte n’est **pas** une preuve de fraude.
- **Orchestration.** Scénario déterministe reconnu par mots-clés, périmètre choisi et horizon fixe. Six outils prévus, appelables uniquement par le code du scénario : `get_inventory`, `get_sales_forecast`, `get_supplier_terms`, `search_documents`, `calculate_reorder`, `create_reorder_draft`. Aucun outil d’approbation ou de commande dans l’assistant. Le journal conserve notamment versions, statuts, latences d’import/recherche/proposition, nombres d’appels et durées d’outils pour les propositions terminées. Il ne contient pas de prompts, de documents intégraux, de tokens ou de coûts LLM. Pas de collecte centralisée des erreurs ou de supervision de production.

## 4. Tests et résultats mesurés

Depuis la racine après installation :

```bash
bash tests/gestion-local.sh
bun run lint
bun run typecheck
bun run build
```

Le script migre une SQLite jetable, applique deux fois le seed, exécute les tests et évalue les données. Le fichier `.github/workflows/opspilot.yml` définit les mêmes contrôles sur GitHub Actions ; il a été fourni mais non exécuté sur GitHub ici.

Parcours navigateur, **uniquement sur une base démo jetable** (ajoute un document et une proposition approuvée) :

```bash
python -m pip install playwright
python -m playwright install chromium
python tests/gestion-e2e.py
# Ou sur un Chrome déjà installé :
OPSPILOT_CHROME=/usr/bin/google-chrome python tests/gestion-e2e.py
```

`OPSPILOT_BASE_URL` et `OPSPILOT_SCREENSHOTS` sont facultatifs. Le Chrome réel a vérifié connexion, mobile 390 px, inventaire SQL, import et correction, citation/abstention, prévisions, anomalies et passage de brouillon v1 à commande démo v2. La suite locale a réussi **42 tests, 240 assertions**. Elle vérifie notamment toutes les procédures Gestion sans session (401), l’isolation entre entreprises malgré des identifiants modifiés, un PDF réellement extrait et cité à la page 1, une instruction dans ce PDF qui ne crée aucune commande, et une unique insertion SQL après approbation/rejeu.

### Évaluation reproductible sur le jeu synthétique

Métriques produites par `packages/web/scripts/evaluate-gestion.ts` et `gestion-eval-fixtures.ts`. Les résultats de recherche portent sur **huit questions distinctes exécutées sur chacune des deux entreprises**, pas sur un corpus externe : **10/10** citations attendues retrouvées et **6/6** abstentions correctes. Latence observée 1–6 ms sur ce petit jeu et en SQLite locale, incluant l’écriture d’audit ; ce n’est pas une mesure de charge.

| Produit repère | Test Ridge : MAE / WAPE | Test naïf : MAE / WAPE | Jours testés |
|---|---:|---:|---:|
| A-001 | 1,37 u. / 36,2 % | 1,64 u. / 43,4 % | 70 |
| B-001 | 1,50 u. / 41,0 % | 1,79 u. / 48,6 % | 70 |

Sur ces deux produits, Ridge réduit l’erreur mesurée sans éliminer une incertitude importante. Le seuil de rupture d’A-001 est franchi le 3 novembre pour un stock initial de 8 unités et une demande prévue de 39,30 unités sur 14 jours : besoin de 32 unités avant ajustement manuel. Cela illustre le calcul, pas la qualité sur une entreprise réelle.

| Alertes de ventes | Signalements | Anomalies injectées retrouvées | Précision / rappel sur étiquettes |
|---|---:|---:|---:|
| Douala | 10 | 2/3 | 20 % / 66,7 % |
| Yaoundé | 12 | 2/3 | 16,7 % / 66,7 % |

Les valeurs non étiquetées ne sont pas des anomalies confirmées ; ces faibles précisions sur les seules injections justifient le tri humain. Les autres règles sont vérifiées par fixtures, pas par une mesure de performance terrain.

## 5. Écarts et limites

- **Effectif :** permissions et données SQL, extraction structurée CSV/PDF gabarit, PDF texte avec citations, versions de correction, prévisions et référence comparée, règles d’alerte, brouillons, approbation transactionnelle, commande démo et audit.
- **Désactivé ou indisponible :** génération avancée, OCR et connecteurs externes ; les recherches et les calculs fonctionnent hors LLM. Aucun email n’est envoyé aux comptes démo. Google et l’envoi d’emails pour les comptes ordinaires ne font pas partie de la validation Gestion.
- **Non implémenté :** fournisseur de LLM connecté et abstraction multi-fournisseur, pgvector/recherche hybride, détection sémantique des contradictions, PostgreSQL, stockage S3, worker durable, historique conversationnel, exports métier, commandes réelles et modèle ML de fraude. Le téléchargement de l’original, lui, est isolé par entreprise. Docker Compose n’a pas été fourni : Docker n’est pas disponible dans l’environnement de vérification ; le démarrage Bun/SQLite est l’alternative locale.
- **Avant tout usage réel :** retirer les comptes partagés, isoler traitement et stockage des fichiers au niveau infrastructure, mettre en place tests de charge/sécurité, sauvegardes, politiques de rétention, revue des dépendances et évaluer sur des données terrain. Ce prototype n’est pas homologué pour la production.
