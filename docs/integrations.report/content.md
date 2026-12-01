# ClarityLab — intégrations et confidentialité

## Clés API

Connectez-vous avec un compte vérifié, puis ouvrez **Mon compte → Clés API et intégrations**. Nommez une clé et choisissez uniquement les permissions nécessaires. Conservez le secret dans le coffre de votre client : il n’est affiché qu’à la création. Il expire après 90 jours. Une révocation coupe les prochains appels ; les comptes démo partagés ne peuvent pas créer de clés.

| Outil | Permission | Corps JSON oRPC |
|---|---|---|
| `external/stock` | `stock:read` | aucun |
| `external/forecast` | `forecast:read` | `{"json":{"productId":"ID_RETOURNÉ_PAR_STOCK"}}` |
| `external/mailguard` | `mailguard:analyze` | `{"json":{"subject":"Objet","body":"Texte d’au moins 10 caractères"}}` |
| `external/verity` | `verity:analyze` | `{"json":{"text":"Une affirmation à examiner"}}` |

```sh
curl -X POST "$CLARITY_API_URL/api/rpc/external/stock" \
  -H "Authorization: Bearer $CLARITY_API_KEY"
```

Au format de réponse oRPC, les résultats se trouvent dans `json`. Limites : 30 requêtes/minute par compte (quota partagé avec l’interface), 10 clés actives. `401` : clé absente, invalide, expirée ou révoquée ; `403` : permission ou accès entreprise insuffisant ; `404` : produit non visible ; `429` : quota atteint. ClearMatch reste un atelier local, sans endpoint public. L’API ne permet ni écriture de stock ni création ou approbation de commande.

### Claude Desktop et autres clients MCP locaux

Le code comprend `packages/web/scripts/clarity-mcp.ts`. Installez [Bun](https://bun.sh/), exécutez `bun install --frozen-lockfile` à la racine du dépôt, puis configurez un serveur MCP local par **stdio** dans Claude Desktop ou un autre client MCP local. Exemple de structure (le secret est à injecter localement, jamais dans une copie partagée) :

```json
{
  "mcpServers": {
    "claritylab": {
      "command": "/chemin/absolu/vers/bun",
      "args": ["/chemin/vers/le/projet/packages/web/scripts/clarity-mcp.ts"],
      "env": {
        "CLARITY_API_URL": "https://votre-site",
        "CLARITY_API_KEY": "<clé dédiée fournie localement>"
      }
    }
  }
}
```

Selon le client, privilégiez un coffre ou un lanceur local qui lit le secret. Pour le stock seul, ne cochez que `stock:read`. Les droits sont toujours vérifiés par l’API. Les réponses utilisées par votre client IA peuvent être transmises à son fournisseur : ne lui donnez que des données autorisées. [Documentation Claude Desktop](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop). L’adaptateur local n’est ni un connecteur du répertoire Anthropic ni un connecteur distant Claude Web, lequel exige un [serveur MCP distant compatible](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

## Assistant OpsPilot

Dans **Gestion → Assistant**, posez une question et, si utile, sélectionnez une référence stock. Par défaut, la recherche renvoie les passages et données de stock trouvés, sans appeler le modèle. Cochez **Autoriser la synthèse IA** pour envoyer la question et les extraits pertinents via la passerelle Runable. Le service ne reçoit aucun outil d’écriture. Le fil est temporaire, chaque question traitée séparément. Ouvrez les citations et vérifiez les faits ; l’assistant s’abstient si aucune source n’est trouvée ou si des clauses divergent. Si le modèle est indisponible, les sources restent consultables. La passerelle nécessite un plan Runable compatible.

## Gmail

Gmail est distinct de « Se connecter avec Google ». Pour l’activer, créez un **client OAuth de type Application Web** dans Google Cloud, activez l’API Gmail, ajoutez l’URI de redirection HTTPS exacte `https://votre-site/mailguard` et configurez l’écran de consentement avec les utilisateurs de test. Renseignez `GMAIL_CLIENT_ID` et `GMAIL_CLIENT_SECRET` dans l’environnement serveur, pas dans un fichier embarqué dans le navigateur.

Le scope `gmail.readonly` est [restreint par Google](https://developers.google.com/workspace/gmail/api/auth/scopes). L’activation publique peut nécessiter une [vérification Google et une évaluation de sécurité](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification). Dans MailGuard, afficher les objets est une action séparée ; le corps du message n’est demandé qu’après sélection et clic sur **Analyser le message sélectionné**. Ni envoi, ni modification, ni pièces jointes ouvertes. Seuls les corps texte brut sont pris en charge. Fonctionnalité pilote mono-instance : l’état OAuth et le jeton sont temporaires en mémoire, sans renouvellement. Si ce serveur redémarre, reconnectez Gmail. Le collage manuel reste disponible.

## Mesure d’audience et statut pilote

Par défaut, le script web Runable est bloqué. Après accord, seules les visites de l’accueil et de la page de confidentialité sans paramètres d’URL sont mesurées. Le choix est conservé 180 jours ; le pied de page permet de le changer. Cela n’efface pas les événements déjà envoyés et ne régit pas les applications mobiles ou les événements éventuels de l’hôte de prévisualisation. La page légale reste au stade pilote : identité de l’opérateur et processus d’exercice des droits non renseignés. Ne pas présenter ce site comme conforme ou prêt au lancement public.

Sur une base neuve, `bun run --cwd packages/web db:migrate` applique les cinq migrations. La base de prévisualisation historique a été créée par synchronisation de schéma sans journal de migration ; seule la migration additive de la table des clés y a été appliquée. Ne pas rejouer l’historique sur une telle base sans vérifier et baseliner son schéma.

## État de validation

La révocation et l’isolation des entreprises ont été testées sur une base synthétique ; l’adaptateur MCP a été testé sur stdio avec le SDK officiel, pas dans l’interface Claude Desktop. Les parcours Gmail et synthèse IA ont été testés avec des services simulés : ni boîte Gmail réelle ni passerelle IA réelle n’ont été utilisées. La recherche de sources sans transfert IA est testée dans Chrome.
