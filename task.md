 # Trois projets ML — suivi
 ## Décisions
 Trois modules approuvés dans la même application après refus plateforme de créer une deuxième app dans ce chat : MailGuard `/`, ClearMatch `/clearmatch`, Fake News à venir. Interface française, données anglaises. Usage réel visé, validation terrain obligatoire. Référence sombre/violette. Aucun dépôt GitHub ni ticket Jira créé : cibles non fournies.
 ## Projet 01 MailGuard
 - [x] Baseline entraînée sur SpamAssassin, corps texte et objet, déduplication exacte avant split.
 - [x] Artefact JSON serveur ; inférence TypeScript sans pickle ni exécution externe.
 - [x] Analyse unitaire, CSV limité, explications, fiche de performances et limites.
- [x] Validation Chrome : analyse spam, fiche modèle, lot CSV et mobile sans débordement. Aucun pageerror observé. 4 tests unitaires passent ; build, typecheck et lint passent. Avertissements de build sur le template et taille de bundle subsistent.
 - [ ] Comparer une régression logistique ; vérifier calibration et parité Python/TypeScript sur jeu de référence.
 - [ ] Corpus récent représentatif, split par source/temps, revue de licence, validation terrain.
 - [ ] Durcissement production : rate limiting / quotas distribués, limite de corps HTTP, revue de confidentialité des analytics plateforme, audit dépendances et secrets, monitoring sans contenu privé.
 ## Projet 02 Déduplication
 - [x] ClearMatch : régression logistique entraînée sur FEBRL1 synthétique ; split par entité, 800 contacts train / 200 test. Rappel pipeline 95 %, précision candidats 100 % sur ce benchmark uniquement.
 - [x] Import CSV, mapping, revue manuelle côte à côte, décisions réversibles, détection des conflits, copie CSV et journal local. Aucun retrait implicite, aucune fusion des valeurs.
 - [x] 20 fixtures de parité Python / TypeScript. Suite totale : 14 tests passent, 66 assertions. Build, lint et typecheck passent ; avertissements template / bundle conservés.
 - [x] Chrome : démo 8 contacts, 4 suggestions, zéro retrait initial, validation puis annulation d’un retrait, export 7 contacts avec colonne company préservée, fiche modèle. Aucun pageerror ; import et revue à 390 px sans débordement. MailGuard accessible.
 - [ ] Licence commerciale du dataset et validation contacts réels ; calibration, quotas et limites HTTP de production, audit de sécurité complet non effectué.
 ## Projet 03 Fake News
 - [x] Verity `/fake-news` : modèle TF-IDF / régression logistique sur LIAR, 6 476 textes train, 792 validation, 799 test. Labels intermédiaires exclus, doublons normalisés retirés entre splits. Sources originales téléchargées depuis UCSB avec README : licence recherche uniquement.
 - [x] Exactitude test 64,2 % contre 57,4 % baseline majoritaire ; F1 classe fausse 53,0 %. Risques : 298 locuteurs partagés et corpus politique ancien. Aucune prétention de vérification factuelle ou de probabilité de vérité.
 - [x] Analyse unitaire, abstention vocabulaire / longueur / score, contributions lexicales, lot CSV 2–50, exports JSON/CSV, fiche modèle et checklist indépendante. Aucun stockage des textes.
 - [x] 20 fixtures sklearn / TS ; 18 tests totaux, 95 assertions. Build, lint et typecheck passent. Avertissements template et taille bundle subsistent.
 - [x] Chrome : exemple analysé, abstention sur vocabulaire inconnu, export JSON vérifié, lot de 2 affirmations et CSV exporté, fichier invalide rejeté, fiche à 64,2 %. Mobile 390 px sans débordement en analyse et modèle, aucun pageerror. Régressions ClearMatch (4 paires démo) et MailGuard (spam probable) passent.
 - [ ] Corpus autorisant usage commercial, évaluation récente et par source / locuteur, calibration et validation terrain avant usage réel.
 ## Prochain jalon
 Suite des trois modules pilotes terminée et vérifiée, prête à être livrée. Ne pas qualifier ces modèles de prêts pour la production ; LIAR interdit l’usage hors recherche. Travaux futurs : corpus/licences adaptés à l’usage réel, validation et durcissement production.
## ClarityLab — comptes et refonte
- Direction approuvée : accueil public, comptes email vérifié / Google géré, outils et API privés, dashboard, shadcn/Radix.
- Secrets email enregistrés, validation fournisseur restant à faire.
- Audit : Better Auth mis à niveau 1.7.26 et oRPC 1.16.4 pour corriger alertes directes. Audit complet restant à revoir.
- FEVER téléchargé : attribution / partage à l'identique requis, entraînement restant à faire. LIAR ne doit pas être proposé commercialement.
- Blocages lancement : identité/contact opérateur inconnus, licence FEBRL à vérifier, validation terrain, confidentialité analytics, sécurité finale.

### Jalon livré — comptes / accueil
- Better Auth 1.7.26 et oRPC 1.16.4 : plus d'alertes directes dans bun audit. D'autres dépendances du monorepo restent signalées (4 critical, 95 high, 97 moderate, 23 low advisories ; pas une mesure de vulnérabilités exploitables).
- Auth schema créé et db:push appliqué. Email vérifié requis, reset, Google géré configuré. Tests email et Google de bout en bout non faits.
- Outils privés : RPC anonyme 401, origine non autorisée 403, limite corps HTTP 2.2MB. Quotas utilisateurs et revue cookies/CSP restant à faire.
- Accueil, dashboard, connexion, inscription, reset, pages légales et navigation compte responsive. Chrome desktop / 390px sans pageerrors ni débordement accueil/inscription. Dashboard anonyme redirige connexion.
- Verity suspendu côté UI ET API jusqu'à FEVER entraîné / évalué ; modèle LIAR ne sert plus de résultat utilisateur. Réentraînement non terminé.
- lint/typecheck/build passent, tests existants 18/95 assertions passent. Bundle volumineux et avertissements template restent.
- Ne pas annoncer prêt production : opérateur légal, licences, test flux compte réel, quotas, dépendances, analytics et validation modèles non résolus.

## Refonte premium lumineuse
- Identité choisie : blanc cassé, graphite, bleu profond. Accueil reconstruit avec aperçu explicitement illustratif, ateliers/statuts, méthode, FAQ Radix, CTA. Aucun témoignage/chiffre fictif.
- Auth, dashboard et anciens ateliers migrés vers palette claire ; navigation active, focus, responsive. Chargement différé MailGuard/ClearMatch.
- Chrome : accueil/connexion/inscription/confidentialité à 390/768/1440px sans overflow ni pageerror ; FAQ ouvrable.
- Quota partagé SQLite : 30 requêtes/minute/compte. 31e bloquée et fenêtre suivante autorisée lors d'un test DB synthétique, données de test nettoyées.
- Test UI privé par session synthétique avait redirigé : correction ajout de bearer email aux appels du client auth ; retest privé nécessaire. Ne pas prétendre validation privée complète.
- Build/typecheck/lint et 18 tests modèles existants passent. Blocages production précédents inchangés ; infos légales différées par utilisateur. Verity reste suspendu.

## Préparation technique — 24 novembre
- FEVER entraîné (train102081 / test6568), TF-IDF18000 + LR équilibrée. Test71.9% vs majorité50.1%. Acceptés55.1%, précision globale de ce sous-ensemble78.2%. Garde-fous inclus, aucune vérification factuelle, aucune calibration.
- Verity réactivé UI/API avec fiche nouvelle, contributions, abstention, export JSON, attribution et artefact public CC BY-SA3.0. Labels UI SUPPORTS/REFUTES ; codes internes hérités non affichés comme vérité. Révision juridique requise.
- Tests comptes réels en DB temporaire + handler auth : password login200, token émis, faux token null, signout200 puis token invalide ; signup200, non-vérifié403, verification302, login vérifié200 ; reset demandé200/appliqué200. Mail Resend remplacé par capture en mémoire uniquement pendant test : pas de validation livraison email. Derniers essais anciens/nouveaux mots de passe bloqués429 (limite auth), non confirmés.
- Chrome privé : dashboard, MailGuard, ClearMatch, Verity chargés avec session temporaire valide ; pas overflow desktop, Verity mobile sans overflow ; analyse Verity score28, fiche71.9 visible, dialog mobile et logout fonctionnent, aucun pageerror. Compte de test supprimé.
- Hono4.13.21, Zod4.6.7, correctifs tar/shell-quote/tinypool et six transitives. Audit actuel : 0critical,75high,57moderate,19low advisories sur monorepo. Restantes parfois outils mobile/desktop/dev, examen exposition non terminé. Pas de certification sécurité.
- Secrets connus : zéro présence détectée dans source/public/dist. Tests18/95assertions passent ; lint/typecheck/build passent. En-têtes origine403 / API anonyme401 vérifiés.
- BLOQUANT découvert : API Resend200 mais domaine expéditeur configuré non trouvé vérifié. Livraison et flux Google avec compte utilisateur non testés. Blocages légaux/licences FEBRL/analytics/validation terrain inchangés. Ne pas qualifier prêt production.

## OpsPilot AI — Gestion dans ClarityLab
- Étapes A–D : authentification existante et entreprise dérivée côté serveur, six rôles/comptes synthétiques, 50 produits, 27 450 ventes, documents et provenance, prévisions et règles, approbation transactionnelle versionnée pour commandes de démonstration uniquement.
- Étape E : quatre migrations et deux seeds réussis sur fichier SQLite neuf ; 42 tests/240 assertions, Chrome desktop/mobile jusqu’à approbation v2, évaluation documentaire 16/16. CI GitHub définie, pas exécutée sur GitHub.
- Documentation : `docs/opspilot.report/content.md`, modèle d’environnement `docs/env.example.txt`. OCR, LLM connecté, recherche hybride, worker et stockage objet non implémentés. Pas de données réelles ni usage production.

## Confiance, intégrations et assistant
- Chantiers : consentement réseau, API utilisateur en lecture seule OpsPilot, assistant à sources contrôlées, import Gmail à la demande. Claude natif = MCP, distinct de l’API HTTP.
- Vérification : Chrome intercepte l’événement d’audience après accord et aucun après refus ou retrait ; 14 routes privées renvoient 401 sans session. Lint, typecheck, build et 47 tests (318 assertions) réussis. Passerelle v3 vérifiée en simulation, sans inférence réelle. Claude Desktop non testé dans son interface ; protocole stdio testé avec le SDK officiel.
- Gmail simulé : PKCE, état unique, métadonnées avant sélection, un seul corps à analyser. Client OAuth Gmail à configurer avant test réel. Confidentialité au stade pilote (opérateur et processus de droits non renseignés).

## Identité ClarityLab — ivoire, encre et laiton
- Accueil éditorial, monogramme et logo SVG, planche optique, quatre portraits fictifs identifiés, animations désactivables via le réglage système. Nouvelle charte appliquée aux écrans publics et privés sans modification des API ni des outils.
- Chrome : 11 pages publiques et privées de 320 à 1440 px, FAQ au clavier, portraits et SVG chargés, mouvement réduit. Régression consentement, navigation et assistant à deux sources. 47 tests applicatifs ; 14 opérations d’intégration renvoient 401 sans session.
