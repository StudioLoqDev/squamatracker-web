# 🧱 BudgetBlocks

Site web et application de budget personnel, **sans connexion bancaire**.

- **Promesse** : « Combien puis-je encore dépenser jusqu'à ma prochaine paie ? »
- **Cible prioritaire** : les salariés qui ont une micro-entreprise à côté (espace Entreprise avec la part URSSAF).
- **Acquisition** : par le référencement (SEO et GEO), grâce à des guides qui répondent aux questions que les gens posent.

## Contenu

```
site/
  index.html                  page d'accueil (fonctionnalités, calculateur URSSAF, tarifs, FAQ)
  app/index.html              l'application (non indexée)
  guides/                     6 guides + page d'index
  confidentialite.html        politique de confidentialité (à compléter)
  mentions-legales.html       mentions légales (à compléter avant la mise en ligne)
  sitemap.xml, robots.txt     référencement Google
  llms.txt                    résumé du site pour les assistants IA (GEO)
  assets/                     styles, logo, mascotte Blocky, code de l'app
outils/generer_guides.py      génère les guides, le sitemap et llms.txt
```

## L'application

- **Disponible jusqu'à la prochaine rentrée d'argent** : revenus du mois − dépenses faites − factures à venir avant la paie (− URSSAF dans l'espace Entreprise).
- **Saisie rapide** : bouton +, dépenses fréquentes en un tap, opérations récurrentes ajoutées automatiquement chaque mois.
- **Pages** : budgets par bloc, projets d'épargne, échéances, calendrier, analyses sur 6 mois, objectif du mois, notifications.
- **Espace Entreprise** : part URSSAF à mettre de côté, date de la prochaine déclaration (mensuelle ou trimestrielle), suivi du plafond de chiffre d'affaires.
- **Version gratuite** : espace Personnel, 5 budgets, 2 projets.
- **Premium** : espaces Foyer et Entreprise, budgets et projets illimités. Le Premium est en **mode démo**, le paiement n'est pas branché.
- **Données** : enregistrées dans le navigateur (localStorage), avec export et import JSON.

## À faire avant la mise en ligne

1. **Nom de domaine** : remplacer `https://www.budgetblocks.fr` par le vrai domaine dans `outils/generer_guides.py`, `index.html`, `confidentialite.html` et `mentions-legales.html`, puis relancer `python3 outils/generer_guides.py`.
2. **Nom de marque** : vérifier que « BudgetBlocks » est libre (INPI, nom de domaine, stores).
3. **Mentions légales** : les compléter, puis compléter la partie paiement de la page Confidentialité.
4. **Taux URSSAF** : vérifier les taux et plafonds en vigueur sur autoentrepreneur.urssaf.fr (12,3 %, 21,2 % et 26,1 % sont des valeurs indicatives 2026).
5. **Hébergement** : un hébergeur de site statique comme Netlify, Vercel ou Cloudflare Pages suffit. Le dossier à publier est `site/`.

## Étape suivante : les comptes et le paiement

Pour encaisser des abonnements, il faudra :
- des **comptes utilisateurs** et une base de données (par exemple Supabase, hébergé dans l'Union européenne), pour retrouver ses données sur plusieurs appareils et partager l'espace Foyer ;
- un **paiement Stripe** (Checkout et portail client) relié au compte, actif quand la modification d'activité de la micro-entreprise est enregistrée. On peut tout développer avant, en mode test.

## Pour suivre le référencement

- Déclarer le site dans **Google Search Console** et y envoyer `sitemap.xml`.
- Regarder dans Search Console les vraies questions qui amènent des visiteurs, puis écrire un guide par question qui revient souvent. Ajouter chaque guide dans `outils/generer_guides.py`.
