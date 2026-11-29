# 🟪 Kit Blocky — mascotte de BudgetBlocks

Tout ce qu'il faut pour animer Blocky en motion design.

## Contenu

| Fichier | Usage |
|---|---|
| `blocky.glb` | Modèle 3D complet, à ouvrir dans Blender, Cinema 4D, Spline, Unity ou After Effects avec un plug-in 3D |
| `poses/blocky-*.png` | 7 poses en 1024 px, fond transparent |
| `blocky-scene.png` | Blocky sur sa pile de blocs, avec les pièces d'or |
| `logo-3d.png` | Le logo en 3D (trois blocs), fond transparent |
| `blocky-salut-transparent.webm` | Animation « salut » de 3 s, fond transparent (VP9 avec couche alpha) |
| `blocky-salut.mp4` | La même animation sur fond lavande, pour l'aperçu |

Le kit complet (poses en 2048 px, séquence PNG de l'animation, GIF) est livré à part, dans un zip.

## Les 7 poses

`neutre` · `salut` (agite la main) · `content` (yeux plissés, bouche ouverte) · `clin` (clin d'œil) · `surpris` · `celebre` (bras levés) · `montre` (pointe vers la droite : idéal pour présenter un prix ou un bouton)

## Structure du modèle 3D

Chaque partie est un objet nommé. Les pivots des bras et des jambes sont placés aux articulations : il suffit d'animer leur rotation.

```
Blocky
└─ Rig                     ← sauts, écrasement / étirement (scale Y)
   ├─ Corps                ← cube arrondi (1 × 1 × 1)
   ├─ Visage
   │  ├─ OeilGauche / OeilDroit        ← yeux ouverts (scale Y à 0,1 = clignement)
   │  ├─ OeilHeureuxGauche / Droit     ← yeux plissés « ^ ^ »
   │  ├─ Sourire / BoucheOuverte / BoucheO
   │  └─ JoueGauche / JoueDroite
   ├─ BrasGauche / BrasDroit           ← pivot à l'épaule (rotation Z)
   └─ JambeGauche / JambeDroite        ← pivot à la hanche
```

Toutes les expressions sont dans le fichier : affichez ou masquez `Sourire`, `BoucheOuverte`, `BoucheO`, les yeux ouverts et les yeux plissés selon l'émotion voulue.

## Palette

| Couleur | Hex |
|---|---|
| Violet Blocky (corps) | `#7D5CFF` |
| Violet foncé (bras, jambes) | `#6646EE` |
| Encre (yeux, bouche) | `#211654` |
| Joues | `#FF7FAE` |
| Bloc vert | `#1FD26E` |
| Bloc jaune | `#FFC21C` |
| Bloc rose | `#FF6FA6` |
| Bloc bleu | `#45AAFF` |
| Bloc lilas | `#A98CFF` |
| Or des pièces | `#F6C445` |
| Fond lavande | `#F4F1FF` |

## Conseils d'animation

- **Rebond** : avant un saut, écrasez le corps (scale Y 0,88, X/Z 1,07), puis étirez-le en l'air (scale Y 1,08) et écrasez-le de nouveau à l'atterrissage.
- **Respiration au repos** : une légère oscillation de scale Y (±2 %) toutes les 3 secondes.
- **Clignement** : scale Y des yeux à 0,1 pendant 4 images, toutes les 3 à 6 secondes.
- **Salut** : bras droit à environ 145° (rotation Z), avec une oscillation de ±18°.

## Regénérer les rendus

Les rendus sont produits par `outils/studio.html`, à partir du même code 3D que le site (`site/assets/blocky3d.js`). Ouvrez le studio via un petit serveur local (par exemple `python3 -m http.server`, lancé depuis le dossier `budgetblocks`) pour voir les poses et les modifier.
