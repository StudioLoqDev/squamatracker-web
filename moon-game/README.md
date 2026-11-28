# 🌑 Poussière de Lune

Jeu mobile en **vraie 3D à la première personne** pour **iOS et Android**. Le but : nettoyer **toute** la Lune de sa poussière. On commence avec une cuillère à café, et on finit avec un canon orbital.

Moteur : Three.js (WebGL, avec halo lumineux, ombres et lumières dynamiques). L'application native est générée avec Capacitor 7.

## Le jeu

- **Une petite Lune ronde** de 200 m de rayon, avec ses cratères, sa courbure visible et un horizon proche. On y marche avec de petits bonds en gravité lunaire réelle (1,62 m/s²).
- **Toute la surface est couverte de poussière**, enregistrée sur 6 cartes de 512×512 (environ 66 tonnes au total). Chaque geste en retire réellement.
- **Une fresque lumineuse cachée sous la poussière** : cercles d'or et de cyan, et lignes qui convergent toutes vers la face cachée.
- **Un ciel réaliste** :
  - Voie lactée, étoiles qui ne scintillent pas (pas d'atmosphère), Soleil, Vénus, Mars, Jupiter et Saturne avec ses anneaux.
  - La **Terre reste fixe dans le ciel** (rotation synchrone), avec ses phases, ses nuages, l'éclat des océans et les lumières des villes la nuit.
  - Elle est invisible depuis la face cachée.
- **Un vrai cycle jour/nuit lunaire**, accéléré : 1 jour lunaire = 24 min.
  - L'heure solaire est locale : il fait jour d'un côté de la Lune et nuit de l'autre.
  - La nuit, on allume la lampe frontale et le clair de Terre éclaire le sol.
  - Les robots solaires s'arrêtent la nuit, sauf avec les batteries.
- **11 outils** : cuillère à café, cuillère à soupe, louche, pelle de plage, balayette, balai, aspirateur à main, aspirateur dorsal, rover balayeur, moissonneuse à régolithe, aéroglisseur à plasma. S'y ajoutent le **canon orbital** et les **satellites balayeurs**.
- **7 sacs**, de la poche de combinaison au méga-conteneur, puis le téléporteur de poussière.
- **12 autorisations** auprès du Bureau Lunaire des Autorisations (et de Gérard) : 5 secteurs à débloquer, tubes, robotique, appareils électriques, permis de conduire lunaire, drones, vol, exploitation orbitale.
- **7 bases à découvrir**, chacune signalée par une colonne de lumière : Alpha (marché), Bêta (robotique), Gamma (garage), Delta (observatoire), Epsilon (recherche), Zêta (port orbital) et le Sanctuaire.
- **Des tubes à tapis roulant** : ils relient les bases et les silos au marché, avec des capsules de poussière visibles qui circulent. Ils servent aussi au voyage express.
- **Des robots balayeurs et des drones** qui nettoient seuls autour de leur base, avec 5 améliorations.
- **La survie** : oxygène, évanouissement, stations d'O₂, jetpack.
- **L'histoire** : 12 fragments de mémoire racontent celle des Veilleurs. Il y a 40 missions et 5 personnages.
- **La fin** : une cinématique où la Lune s'éveille, vue depuis la Terre, avec musique, textes et statistiques. On peut ensuite continuer à explorer la Lune éveillée.
- **Le confort** : boussole, carte orbitale en 3D, télescope, journal, statistiques, sauvegarde automatique (IndexedDB), réglages (qualité, sensibilité, champ de vision, sons, musique).

**Contrôles**
- **Mobile** : joystick à gauche, glisser à droite pour regarder, et les boutons Nettoyer et Sauter.
- **Ordinateur** : ZQSD ou WASD pour marcher, la souris pour regarder, clic maintenu pour nettoyer, Espace pour sauter, E pour interagir, M pour la carte, I pour l'inventaire, T pour le télescope.

## Lancer en local

```bash
cd moon-game
npm run serve        # puis ouvrir http://localhost:8080
```

## Construire les applications

```bash
cd moon-game
npm install
npx cap sync
npm run android      # Android Studio → Build > Generate Signed Bundle (.aab)
npm run ios          # sur Mac : Xcode → Product > Archive
```

Les projets `android/` et `ios/` sont déjà générés (identifiant : `com.studioloq.poussieredelune`). Three.js est embarqué dans `www/lib/`, donc le jeu fonctionne hors connexion.

## Publier sur les stores

- Comptes nécessaires : Apple Developer Program (99 $/an) et Google Play Console (25 $ une fois).
- À préparer : icône (1024 px pour Apple, 512 px pour Google), écran de démarrage (`npx @capacitor/assets generate`), captures d'écran, politique de confidentialité, classification d'âge.
- C'est un jeu 3D : testez sur un téléphone d'entrée de gamme et ajustez la qualité par défaut si besoin (menu ☰ → Qualité graphique).

## Structure

```
www/js/config.js   outils, sacs, autorisations, bases, robots, missions, fragments
www/js/moon.js     relief, cartes de poussière, brosse, shader de la fresque
www/js/sky.js      Voie lactée, étoiles, Soleil, Terre, planètes, lumières, jour/nuit
www/js/world.js    bases, silos, tubes, robots, drones, fragments, traces de pas, particules
www/js/player.js   déplacement sur la sphère, visée, outil tenu en main
www/js/game.js     économie, réseau de tubes, achats, missions, sauvegarde
www/js/ui.js       HUD, contrôles, boutiques, dialogues, carte
www/js/audio.js    sons et musique synthétisés
www/js/main.js     boucle de jeu, carte orbitale, canon, cinématique de fin
```
