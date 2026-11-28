# 🏗️ Cité Vivante — jeu mobile de construction de ville

Jeu de construction de ville isométrique pour **iOS et Android**. Le cœur du jeu est en HTML5 Canvas (JavaScript pur, sans dépendance), et l'application native est générée avec **Capacitor 7**.

## Contenu du jeu

- **Carte vivante** : rivière, lacs, forêts, plages, cycle jour/nuit avec fenêtres éclairées et lampadaires, pluie, nuages, oiseaux, voitures, bus, camionnettes et piétons animés, fumées, éoliennes qui tournent, grande roue, avions…
- **Routes** (tracé par glissement, ponts sur l'eau) et **zones R / C / I** avec demande dynamique.
- **Réseaux** : électricité, eau potable, égouts, déchets. Ils passent sous les routes, avec une capacité par réseau connecté. En cas de surcharge, des bâtiments sont coupés.
- **Énergie** : éolienne, charbon (polluant), solaire, nucléaire, fusion (premium).
- **Services** à rayon d'action : police, pompiers (incendies réels), clinique, hôpital, école, université, parcs, stade.
- **Habitants** : bonheur détaillé par foyer (raisons affichées), abandon des bâtiments, 3 niveaux d'évolution, chômage, pollution, valeur foncière, et « Le Fil », où les habitants s'expriment.
- **Économie** : impôts R/C/I réglables, entretien, tourisme, prêts bancaires, budget mensuel et graphiques.
- **Progression** : 10 paliers (Hameau → Mégapole), 23 missions, terrain à acheter par parcelles, cadeau quotidien, gains hors-ligne.
- **12 vues** : électricité, eau, égouts, déchets, pollution, valeur foncière, sécurité, incendie, santé, éducation, parcs.
- **Boutique** : 33 achats intégrés, voir [ACHATS.md](ACHATS.md). **Mode démo : aucun paiement n'est connecté.**
- Sauvegarde automatique, sons synthétisés, vibrations, compatible portrait/paysage et encoches iPhone.

## Tester dans un navigateur

```bash
cd mobile-game
npm run serve   # puis ouvrir http://localhost:8080
```

## Construire les applications

```bash
cd mobile-game
npm install
npx cap sync           # copie www/ dans les projets natifs
npm run android        # ouvre Android Studio → Build > Generate Signed Bundle (.aab)
npm run ios            # (sur Mac) ouvre Xcode → Product > Archive
```

Les projets natifs `android/` et `ios/` sont déjà générés (identifiant : `com.studioloq.citevivante`).

## Publier sur les stores officiels

| | Apple App Store | Google Play |
|---|---|---|
| Compte | Apple Developer Program (99 $/an) | Google Play Console (25 $ une fois) |
| Fichier | Archive Xcode → App Store Connect | Android App Bundle `.aab` signé |
| À préparer | Icône 1024 px, captures d'écran, politique de confidentialité, classification d'âge | Icône 512 px, bannière 1024×500, captures, politique de confidentialité, questionnaire de contenu |

Reste à faire avant publication : l'icône de l'application, l'écran de démarrage (`npx @capacitor/assets generate`), et les captures d'écran pour les stores.

## Brancher les vrais achats (plus tard)

1. Créez chaque produit de [ACHATS.md](ACHATS.md) avec **le même Product ID** dans App Store Connect et Google Play Console.
2. Installez un plugin d'achats, par exemple RevenueCat (`@revenuecat/purchases-capacitor`) ou `cordova-plugin-purchase`.
3. Dans `www/js/ui.js`, la fonction `buy()` simule l'achat. Remplacez la fenêtre de confirmation par l'appel au plugin, puis appelez `CV.grantPurchase(S, item)` une fois le paiement validé.
4. Ajoutez un bouton « Restaurer mes achats » (obligatoire chez Apple pour les non-consommables et les abonnements).

## Structure

```
www/index.html     interface
www/css/style.css  styles (mobile, safe areas)
www/js/data.js     bâtiments, missions, paliers, boutique
www/js/engine.js   simulation (réseaux, croissance, économie, bonheur, incendies, sauvegarde)
www/js/render.js   rendu isométrique animé
www/js/ui.js       outils, gestes tactiles, panneaux, boutique
www/js/main.js     boucle de jeu
```
