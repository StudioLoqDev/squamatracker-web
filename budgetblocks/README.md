# 🧱 BudgetBlocks

Site web et application de budget personnel, **sans connexion bancaire et sans compte**.

- **Promesse** : « Combien puis-je encore dépenser jusqu'à ma prochaine paie ? »
- **Cible prioritaire** : les salariés qui ont une micro-entreprise à côté (espace Entreprise avec la part URSSAF).
- **Acquisition** : par le référencement (SEO et GEO), grâce à des guides qui répondent aux questions que les gens posent.

## Contenu

```
netlify.toml                  configuration Netlify (construction, en-têtes de sécurité, cache)
site/
  index.html                  page d'accueil (fonctionnalités, calculateur URSSAF, tarifs, FAQ)
  app/                        l'application (non indexée) : index.html, manifest.webmanifest, sw.js (hors connexion)
  guides/                     6 guides + page d'index            ┐
  confidentialite.html        politique de confidentialité         │ générés par
  cgu.html                    conditions d'utilisation             │ outils/generer_guides.py
  mentions-legales.html       mentions légales                     │ (ne pas les modifier à la main)
  404.html                    page introuvable                     │
  sitemap.xml, robots.txt     référencement Google                 │
  llms.txt                    résumé du site pour les assistants IA┘
  assets/                     styles, scripts, polices, icônes, mascotte Blocky, three.js (3D)
outils/
  build.py                    prépare dist/ pour la mise en ligne et vérifie tout
  generer_guides.py           guides, pages légales, sitemap, llms.txt
  studio.html                 rendus de Blocky pour le motion design (voir kit-blocky/)
kit-blocky/                   modèle 3D et rendus de la mascotte
```

## Mettre en ligne sur Netlify

1. Sur Netlify : **Add new site → Import an existing project**, choisir ce dépôt GitHub.
2. Dans les réglages de construction, mettre **Base directory = `budgetblocks`**. Le reste (commande `python3 outils/build.py`, dossier publié `dist`) est lu dans `budgetblocks/netlify.toml`. Le `netlify.toml` à la racine du dépôt concerne un autre site, il n'est pas utilisé.
3. **Domaine** : ajouter le domaine dans *Domain management*. Le script de construction remplace automatiquement `https://www.budgetblocks.fr` par l'adresse principale du site (variable `URL` de Netlify). Pour forcer une adresse, définir la variable d'environnement `SITE_URL` (par exemple `https://www.mondomaine.fr`).
4. HTTPS est activé automatiquement par Netlify.

Pour tester en local : `python3 outils/build.py`, puis `python3 -m http.server -d dist 8000` et ouvrir http://localhost:8000.

### Ce que vérifie `outils/build.py`

Liens internes cassés, ancres introuvables, ressources externes (interdites par la politique de sécurité), scripts en ligne ou attributs `onclick` (bloqués), JSON-LD invalide. La construction échoue s'il y a une erreur. Les mentions `[À compléter` restantes sont signalées en avertissement.

## Sécurité

- **Politique de sécurité du contenu (CSP)** stricte : uniquement des scripts du site lui-même, aucun script en ligne, aucune ressource tierce, aucune intégration dans un cadre (anti-clickjacking).
- **HSTS**, `nosniff`, `Referrer-Policy`, `Permissions-Policy` (caméra, micro, géolocalisation, paiement désactivés).
- **Aucun tiers** : polices Figtree et Bricolage Grotesque et three.js hébergés sur le site. Aucun cookie, aucun traceur : pas de bandeau de consentement nécessaire.
- **Données importées** (fichier ou copier-coller) : reconstruites champ par champ (types, longueurs, formats), tout le texte est échappé à l'affichage. Un fichier piégé ne peut pas injecter de code (testé).

## L'application

- **Disponible jusqu'à la prochaine rentrée d'argent** : revenus du mois − dépenses faites − factures à venir avant la paie (− URSSAF dans l'espace Entreprise). À l'arrivée, l'assistant demande le solde actuel du compte pour que le chiffre soit juste même en milieu de mois.
- **Saisie rapide** : bouton +, dépenses fréquentes en un tap, opérations récurrentes ajoutées automatiquement chaque mois. Un tap sur une opération pour la modifier.
- **Annuler** : chaque suppression peut être annulée pendant quelques secondes.
- **Pages** : budgets par bloc, projets d'épargne, échéances, calendrier, analyses sur 6 mois, objectif du mois, notifications.
- **Espace Entreprise** : part URSSAF à mettre de côté, date de la prochaine déclaration (mensuelle ou trimestrielle), suivi du plafond de chiffre d'affaires (203 100 € vente, 83 600 € services pour 2026-2028).
- **Installable et hors connexion** (PWA) : icône sur l'écran d'accueil, raccourcis « Ajouter une dépense » et « Calendrier ».

### Protection des données (tout est stocké sur l'appareil)

- Rappel de sauvegarde tous les 30 jours, date de la dernière sauvegarde dans les paramètres. L'export reste **gratuit** : ce sont les données de l'utilisateur.
- Sur iPhone, Safari peut effacer les données d'un site non visité depuis 7 jours : l'app invite à l'ajouter à l'écran d'accueil (l'app installée n'est pas concernée) et demande au navigateur un stockage persistant.
- Si les données enregistrées sont illisibles, une copie intacte est gardée et téléchargeable.
- Si deux onglets sont ouverts, le second recharge les données au lieu de les écraser.
- En navigation privée (stockage impossible), un bandeau prévient et propose l'export.

## Le mode lancement (Premium offert)

Le paiement n'est pas encore branché. Pendant le lancement, **toutes les fonctions Premium sont offertes**, sans bouton « démo ». C'est réglé par une seule constante :

- `LANCEMENT = true` dans `site/assets/app.js` et dans `outils/generer_guides.py` ;
- la section **Tarifs** de `site/index.html` (repère `<!-- LANCEMENT -->`), la FAQ et les données structurées de la même page.

Quand Stripe sera prêt : passer `LANCEMENT` à `false` aux deux endroits, remettre les prix dans la section Tarifs, et brancher l'activation de `S.premium` sur le paiement. Promesse faite aux utilisateurs : ils seront prévenus à l'avance, rien ne sera prélevé automatiquement, aucune donnée ne sera bloquée : un espace Foyer ou Entreprise déjà utilisé reste accessible (`spaceOpen()` dans `app.js`), et au-delà des limites gratuites on ne peut simplement plus ajouter de budget ou de projet.

## À faire avant l'ouverture au public

1. **Mentions légales** : compléter les champs `[À compléter` dans `outils/generer_guides.py` (identité, SIREN, adresse, e-mail de contact, téléphone de l'hébergeur), puis relancer la construction. La construction les signale tant qu'il en reste.
2. **Nom de marque** : vérifier que « BudgetBlocks » est libre (INPI, nom de domaine).
3. **Taux URSSAF** : vérifier chaque année les taux (12,3 %, 21,2 %, 26,1 % en 2026) et les plafonds sur autoentrepreneur.urssaf.fr.
4. **Google Search Console** : déclarer le site et envoyer `sitemap.xml`.

## Étape suivante : les comptes et le paiement

Pour encaisser des abonnements, il faudra :
- un **paiement Stripe** (Checkout et portail client), actif quand la modification d'activité de la micro-entreprise est enregistrée ; on peut tout développer avant, en mode test ;
- des **conditions de vente** (droit de rétractation, médiateur de la consommation) et la partie paiement de la page Confidentialité ;
- plus tard, des **comptes** et une synchronisation chiffrée (par exemple Supabase, hébergé dans l'Union européenne) pour retrouver ses données sur plusieurs appareils et partager l'espace Foyer.

## Pour suivre le référencement

- Regarder dans Search Console les vraies questions qui amènent des visiteurs, puis écrire un guide par question qui revient souvent. Ajouter chaque guide dans `outils/generer_guides.py`.
- Mesure d'audience sans cookie possible plus tard (par exemple Netlify Analytics, côté serveur) : à mentionner alors dans la page Confidentialité.
