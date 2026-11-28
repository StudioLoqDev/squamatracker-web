'use strict';
/* =========================================================
   CITÉ VIVANTE — Données du jeu (bâtiments, missions, boutique)
   ========================================================= */
window.CV = window.CV || {};

CV.N = 48;            // taille de la carte (tuiles)
CV.CHUNK = 8;         // taille d'une parcelle de terrain achetable
CV.MONTH_DAYS = 30;
CV.MONTHS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];

// Zones : 1 = Résidentiel, 2 = Commercial, 3 = Industriel
CV.ZONES = {
  1: { key: 'R', name: 'Résidentiel', color: '#5cc85c', light: 'rgba(92,200,92,0.35)' },
  2: { key: 'C', name: 'Commercial', color: '#4aa3ff', light: 'rgba(74,163,255,0.35)' },
  3: { key: 'I', name: 'Industriel', color: '#f2b233', light: 'rgba(242,178,51,0.35)' }
};

// Statistiques des bâtiments qui poussent sur les zones, par niveau (1..3)
CV.ZONE_STATS = {
  1: { pop: [0, 5, 18, 60], jobs: [0, 0, 0, 0], power: [0, 1, 2, 6], water: [0, 1, 2, 5], garbage: [0, 1, 2, 5], pollution: [0, 0, 0, 0] },
  2: { pop: [0, 0, 0, 0], jobs: [0, 4, 10, 30], power: [0, 2, 4, 9], water: [0, 1, 2, 4], garbage: [0, 1, 2, 4], pollution: [0, 0, 1, 2] },
  3: { pop: [0, 0, 0, 0], jobs: [0, 8, 16, 32], power: [0, 3, 6, 10], water: [0, 2, 3, 5], garbage: [0, 2, 3, 4], pollution: [0, 12, 16, 6] }
};

CV.CATEGORIES = [
  { id: 'route', name: 'Routes', icon: '🛣️' },
  { id: 'zones', name: 'Zones', icon: '🏘️' },
  { id: 'energie', name: 'Électricité', icon: '⚡' },
  { id: 'eau', name: 'Eau', icon: '💧' },
  { id: 'egouts', name: 'Égouts', icon: '🚽' },
  { id: 'dechets', name: 'Déchets', icon: '🗑️' },
  { id: 'services', name: 'Services', icon: '🚓' },
  { id: 'parcs', name: 'Parcs', icon: '🌳' },
  { id: 'premium', name: 'Prestige', icon: '👑' }
];

/*
  Définition des bâtiments :
  size: [w,h]   cost: prix §   maint: entretien / mois
  power: >0 produit, <0 consomme (MW)   water / sewage / garbage: idem
  cov: { police, fire, health, edu, park, fun } couverture (rayon = r)
  pollution: [quantité, rayon]   unlock: population requise
  needsWater: doit toucher un plan d'eau   iap: id du produit premium nécessaire
*/
CV.BUILDINGS = {
  road: { cat: 'route', name: 'Route', icon: '🛣️', size: [1, 1], cost: 10, maint: 0.4, desc: 'Relie les bâtiments. Les réseaux électriques, d\'eau et d\'égouts passent sous les routes.', drag: 'line' },
  zoneR: { cat: 'zones', name: 'Résidentiel', icon: '🏠', size: [1, 1], cost: 5, zone: 1, desc: 'Les habitants s\'installent ici. Besoin : route, électricité, eau.', drag: 'rect' },
  zoneC: { cat: 'zones', name: 'Commercial', icon: '🏬', size: [1, 1], cost: 5, zone: 2, desc: 'Magasins et bureaux. Créent des emplois.', drag: 'rect' },
  zoneI: { cat: 'zones', name: 'Industriel', icon: '🏭', size: [1, 1], cost: 5, zone: 3, desc: 'Usines : beaucoup d\'emplois mais polluent.', drag: 'rect' },
  dezone: { cat: 'zones', name: 'Dézoner', icon: '🚫', size: [1, 1], cost: 0, zone: 0, desc: 'Retire le zonage des parcelles vides.', drag: 'rect' },

  wind: { cat: 'energie', name: 'Éolienne', icon: '🌬️', size: [1, 1], cost: 500, maint: 15, power: 12, water: 0, desc: 'Énergie propre, petite production.', build: 2 },
  coal: { cat: 'energie', name: 'Centrale à charbon', icon: '🏭', size: [3, 3], cost: 6000, maint: 150, power: 200, water: -4, pollution: [55, 8], desc: 'Grosse production mais très polluante.', build: 6 },
  solar: { cat: 'energie', name: 'Parc solaire', icon: '☀️', size: [2, 2], cost: 3000, maint: 40, power: 50, unlock: 150, desc: 'Énergie propre et silencieuse.', build: 4 },
  nuclear: { cat: 'energie', name: 'Centrale nucléaire', icon: '☢️', size: [3, 3], cost: 40000, maint: 900, power: 800, water: -20, unlock: 5000, desc: 'Production énorme, aucune pollution de l\'air.', build: 12 },
  fusion: { cat: 'premium', name: 'Réacteur à fusion', icon: '🔆', size: [3, 3], cost: 0, maint: 200, power: 2500, iap: 'bld_fusion', desc: 'Énergie quasi illimitée et propre. Exclusif.', build: 3 },

  watertower: { cat: 'eau', name: 'Château d\'eau', icon: '🗼', size: [1, 1], cost: 700, maint: 15, water: 20, power: -1, desc: 'Petite réserve d\'eau, se pose partout.', build: 2 },
  pump: { cat: 'eau', name: 'Station de pompage', icon: '💧', size: [2, 2], cost: 3000, maint: 60, water: 120, power: -4, needsWater: true, desc: 'Pompe l\'eau d\'un lac. Doit toucher l\'eau.', build: 4 },
  waterplant: { cat: 'eau', name: 'Usine de traitement d\'eau', icon: '🚰', size: [3, 3], cost: 15000, maint: 300, water: 500, power: -10, unlock: 1500, desc: 'Grande capacité d\'eau potable.', build: 8 },

  outlet: { cat: 'egouts', name: 'Déversoir', icon: '🚿', size: [1, 1], cost: 800, maint: 10, sewage: 80, pollution: [30, 5], needsWater: true, desc: 'Rejette les eaux usées dans un lac. Pollue ! Doit toucher l\'eau.', build: 2 },
  sewage: { cat: 'egouts', name: 'Station d\'épuration', icon: '♻️', size: [2, 2], cost: 6000, maint: 100, sewage: 160, power: -6, unlock: 150, desc: 'Traite les eaux usées proprement.', build: 5 },
  sewagebig: { cat: 'egouts', name: 'Grande station d\'épuration', icon: '🌀', size: [3, 3], cost: 20000, maint: 300, sewage: 650, power: -15, unlock: 3000, desc: 'Traitement à grande échelle.', build: 9 },

  landfill: { cat: 'dechets', name: 'Décharge', icon: '🗑️', size: [2, 2], cost: 1500, maint: 40, garbage: 70, pollution: [25, 5], desc: 'Stocke les déchets. Pollue un peu.', build: 3 },
  incinerator: { cat: 'dechets', name: 'Incinérateur', icon: '🔥', size: [2, 2], cost: 9000, maint: 150, garbage: 170, power: 25, pollution: [20, 5], unlock: 600, desc: 'Brûle les déchets et produit 25 MW.', build: 6 },
  recycling: { cat: 'dechets', name: 'Centre de recyclage', icon: '♻️', size: [2, 2], cost: 12000, maint: 120, garbage: 220, power: -5, unlock: 1500, desc: 'Recycle sans polluer et rapporte 300 § / mois.', income: 300, build: 6 },

  police: { cat: 'services', name: 'Commissariat', icon: '🚓', size: [2, 2], cost: 4000, maint: 100, power: -3, water: -2, cov: { police: 1 }, r: 10, unlock: 150, jobs: 12, desc: 'Réduit la criminalité dans son rayon.', build: 4 },
  fire: { cat: 'services', name: 'Caserne de pompiers', icon: '🚒', size: [2, 2], cost: 4000, maint: 100, power: -3, water: -3, cov: { fire: 1 }, r: 10, unlock: 150, jobs: 12, desc: 'Protège contre les incendies.', build: 4 },
  clinic: { cat: 'services', name: 'Clinique', icon: '🏥', size: [2, 2], cost: 3500, maint: 90, power: -3, water: -2, cov: { health: 1 }, r: 9, unlock: 150, jobs: 10, desc: 'Soins de proximité.', build: 4 },
  hospital: { cat: 'services', name: 'Hôpital', icon: '🏨', size: [3, 3], cost: 14000, maint: 300, power: -8, water: -6, cov: { health: 1 }, r: 18, unlock: 1500, jobs: 40, desc: 'Grande couverture santé.', build: 8 },
  school: { cat: 'services', name: 'École', icon: '🏫', size: [2, 2], cost: 4500, maint: 110, power: -3, water: -2, cov: { edu: 1 }, r: 10, unlock: 150, jobs: 14, desc: 'Nécessaire pour les quartiers de niveau 3.', build: 5 },
  university: { cat: 'services', name: 'Université', icon: '🎓', size: [3, 3], cost: 20000, maint: 400, power: -10, water: -5, cov: { edu: 1 }, r: 20, unlock: 3000, jobs: 45, desc: 'Grande couverture éducation, attire la haute technologie.', build: 9 },

  park: { cat: 'parcs', name: 'Petit parc', icon: '🌳', size: [1, 1], cost: 300, maint: 5, cov: { park: 1 }, r: 4, desc: 'Augmente le bonheur et la valeur foncière.', build: 1 },
  plaza: { cat: 'parcs', name: 'Place fontaine', icon: '⛲', size: [1, 1], cost: 600, maint: 8, cov: { park: 1 }, r: 4, water: -1, desc: 'Une jolie place avec fontaine.', build: 1 },
  bigpark: { cat: 'parcs', name: 'Grand parc', icon: '🏞️', size: [2, 2], cost: 1800, maint: 25, cov: { park: 1 }, r: 7, unlock: 600, desc: 'Grand espace vert avec étang.', build: 3 },
  playground: { cat: 'parcs', name: 'Aire de jeux', icon: '🛝', size: [1, 1], cost: 450, maint: 6, cov: { park: 1, fun: 0.5 }, r: 4, unlock: 150, desc: 'Les familles adorent.', build: 1 },
  stadium: { cat: 'parcs', name: 'Stade municipal', icon: '🏟️', size: [4, 4], cost: 30000, maint: 300, power: -12, water: -6, cov: { fun: 1, park: 0.5 }, r: 26, unlock: 8000, jobs: 30, desc: 'Énorme bonus de bonheur.', build: 10 },

  wheel: { cat: 'premium', name: 'Grande roue', icon: '🎡', size: [2, 2], cost: 0, maint: 20, power: -3, cov: { fun: 1, park: 1 }, r: 12, iap: 'bld_wheel', jobs: 8, desc: 'Attraction emblématique : +bonheur, +tourisme.', build: 2, tourism: 40 },
  tower: { cat: 'premium', name: 'Tour Panoramique', icon: '🗼', size: [2, 2], cost: 0, maint: 30, power: -5, cov: { fun: 1 }, r: 16, iap: 'bld_tower', jobs: 15, desc: 'Une tour vertigineuse visible de partout.', build: 2, tourism: 60 },
  casino: { cat: 'premium', name: 'Casino Royal', icon: '🎰', size: [2, 2], cost: 0, maint: 40, power: -6, iap: 'bld_casino', jobs: 30, income: 1500, desc: 'Rapporte 1 500 § par mois.', build: 2, tourism: 50 },
  arena: { cat: 'premium', name: 'Stade Olympique', icon: '🏟️', size: [4, 4], cost: 0, maint: 100, power: -10, cov: { fun: 1, park: 0.6 }, r: 30, iap: 'bld_arena', jobs: 40, desc: 'Bonheur immense dans un très grand rayon.', build: 3, tourism: 120 },
  airport: { cat: 'premium', name: 'Aéroport International', icon: '✈️', size: [4, 4], cost: 0, maint: 150, power: -15, water: -5, iap: 'bld_airport', jobs: 80, income: 2500, desc: '+2 500 § / mois et un afflux de touristes.', build: 3, tourism: 200 },
  garden: { cat: 'premium', name: 'Jardin Botanique', icon: '🌺', size: [3, 3], cost: 0, maint: 30, water: -3, cov: { park: 1, health: 0.5 }, r: 14, iap: 'bld_garden', jobs: 10, desc: 'Serres tropicales : nature, santé et bonheur.', build: 2, tourism: 50 },
  arch: { cat: 'premium', name: 'Arc Monumental', icon: '🏛️', size: [2, 2], cost: 0, maint: 10, cov: { fun: 1, park: 0.5 }, r: 18, iap: 'bld_arch', desc: 'Monument historique : +valeur foncière.', build: 2, tourism: 70 },
  goldwind: { cat: 'premium', name: 'Éolienne dorée', icon: '🌟', size: [1, 1], cost: 0, maint: 0, power: 60, iap: 'pack_starter', desc: 'Éolienne exclusive : 60 MW, zéro entretien.', build: 1 }
};

// Ordre d'affichage par catégorie
CV.BUILD_ORDER = Object.keys(CV.BUILDINGS);

// Paliers de population
CV.MILESTONES = [
  { pop: 0, name: 'Hameau', reward: 0, gems: 0 },
  { pop: 50, name: 'Lieu-dit', reward: 2000, gems: 5 },
  { pop: 150, name: 'Village', reward: 4000, gems: 10 },
  { pop: 600, name: 'Bourg', reward: 8000, gems: 15 },
  { pop: 1500, name: 'Petite ville', reward: 15000, gems: 25 },
  { pop: 3000, name: 'Ville', reward: 25000, gems: 30 },
  { pop: 5000, name: 'Grande ville', reward: 40000, gems: 40 },
  { pop: 8000, name: 'Agglomération', reward: 60000, gems: 60 },
  { pop: 15000, name: 'Métropole', reward: 100000, gems: 100 },
  { pop: 40000, name: 'Mégapole', reward: 250000, gems: 250 }
];

/* Missions : check(s) renvoie vrai quand c'est accompli */
CV.MISSIONS = [
  { id: 'm1', text: 'Construire 10 tronçons de route', reward: 1000, check: s => s.count.road >= 10 },
  { id: 'm2', text: 'Zoner 8 parcelles résidentielles', reward: 1000, check: s => s.count.zone1 >= 8 },
  { id: 'm3', text: 'Construire une source d\'électricité', reward: 1500, check: s => s.supply.power > 0 },
  { id: 'm4', text: 'Construire un château d\'eau ou une pompe', reward: 1500, check: s => s.supply.water > 0 },
  { id: 'm5', text: 'Gérer les eaux usées (déversoir ou station)', reward: 1500, check: s => s.supply.sewage > 0 },
  { id: 'm6', text: 'Atteindre 50 habitants', reward: 1000, gems: 10, check: s => s.pop >= 50 },
  { id: 'm7', text: 'Zoner 4 parcelles commerciales et 4 industrielles', reward: 1500, check: s => s.count.zone2 >= 4 && s.count.zone3 >= 4 },
  { id: 'm8', text: 'Construire une décharge', reward: 1000, check: s => s.supply.garbage > 0 },
  { id: 'm9', text: 'Atteindre 150 habitants', reward: 2000, gems: 10, check: s => s.pop >= 150 },
  { id: 'm10', text: 'Construire un parc ou une place', reward: 600, check: s => (s.count.b_park || 0) + (s.count.b_plaza || 0) + (s.count.b_bigpark || 0) > 0 },
  { id: 'm11', text: 'Construire un commissariat et une caserne', reward: 3000, check: s => s.count.b_police > 0 && s.count.b_fire > 0 },
  { id: 'm12', text: 'Construire une école', reward: 2000, check: s => s.count.b_school > 0 },
  { id: 'm13', text: 'Atteindre 600 habitants', reward: 3000, gems: 20, check: s => s.pop >= 600 },
  { id: 'm14', text: 'Bonheur ≥ 70 % avec 300 habitants ou plus', reward: 5000, check: s => s.pop >= 300 && s.happiness >= 70 },
  { id: 'm15', text: 'Acheter une extension de terrain', reward: 2000, gems: 15, check: s => s.chunksBought >= 1 },
  { id: 'm16', text: 'Avoir un budget positif 3 mois de suite', reward: 5000, check: s => s.positiveStreak >= 3 },
  { id: 'm17', text: 'Atteindre 1 500 habitants', reward: 10000, gems: 30, check: s => s.pop >= 1500 },
  { id: 'm18', text: 'Construire un hôpital', reward: 5000, check: s => s.count.b_hospital > 0 },
  { id: 'm19', text: 'Avoir 20 bâtiments de niveau 3', reward: 8000, gems: 20, check: s => s.level3 >= 20 },
  { id: 'm20', text: 'Atteindre 5 000 habitants', reward: 20000, gems: 50, check: s => s.pop >= 5000 },
  { id: 'm21', text: 'Produire 500 MW sans charbon', reward: 15000, gems: 40, check: s => s.cleanPower >= 500 },
  { id: 'm22', text: 'Atteindre 15 000 habitants', reward: 50000, gems: 100, check: s => s.pop >= 15000 },
  { id: 'm23', text: 'Atteindre 40 000 habitants', reward: 150000, gems: 200, check: s => s.pop >= 40000 }
];

/* =========================================================
   BOUTIQUE — 32 achats intégrés (prix FICTIFS, rien n'est connecté)
   L'identifiant `id` servira de product ID App Store / Google Play.
   grant: ce que l'achat donne en jeu.
   ========================================================= */
CV.SHOP = [
  // --- Offres spéciales ---
  { id: 'pack_starter', tab: 'offres', name: 'Pack de démarrage', icon: '🚀', price: 2.99, once: true, badge: '-80 %', tag: 'Meilleure offre',
    desc: '300 💎 + 100 000 § + Éolienne dorée (60 MW sans entretien).', grant: { gems: 300, money: 100000, unlock: ['goldwind'] } },
  { id: 'pack_builder', tab: 'offres', name: 'Pack Bâtisseur', icon: '👷', price: 7.99, once: true, badge: '-60 %',
    desc: '+2 équipes de construction permanentes, 600 💎 et 150 000 §.', grant: { gems: 600, money: 150000, crews: 2 } },
  { id: 'pack_eco', tab: 'offres', name: 'Pack Écologie', icon: '🌱', price: 9.99, once: true,
    desc: 'Débloque le Jardin Botanique + 800 💎 + toute la pollution actuelle est nettoyée.', grant: { gems: 800, unlock: ['garden'], cleanPollution: true } },
  { id: 'pack_mayor', tab: 'offres', name: 'Pack du Maire', icon: '🎩', price: 14.99, once: true, badge: 'Populaire',
    desc: 'Arc Monumental + Grande roue + 1 500 💎 + 300 000 §.', grant: { gems: 1500, money: 300000, unlock: ['arch', 'wheel'] } },
  { id: 'pack_legend', tab: 'offres', name: 'Pack Légendaire', icon: '🏆', price: 29.99, once: true, badge: 'Valeur x10',
    desc: 'Aéroport + Stade Olympique + Réacteur à fusion + 3 000 💎 + 1 M §.', grant: { gems: 3000, money: 1000000, unlock: ['airport', 'arena', 'fusion'] } },
  { id: 'pack_weekend', tab: 'offres', name: 'Coffre du week-end', icon: '🎁', price: 4.99, once: false,
    desc: '450 💎 + 80 000 § + 7 jours de revenus x2.', grant: { gems: 450, money: 80000, doubleDays: 7 } },

  // --- Diamants ---
  { id: 'gems_80', tab: 'gemmes', name: 'Poignée de diamants', icon: '💎', price: 0.99, desc: '80 diamants', grant: { gems: 80 } },
  { id: 'gems_500', tab: 'gemmes', name: 'Bourse de diamants', icon: '💎', price: 4.99, badge: '+25 %', desc: '500 diamants', grant: { gems: 500 } },
  { id: 'gems_1200', tab: 'gemmes', name: 'Coffret de diamants', icon: '💎', price: 9.99, badge: '+50 %', desc: '1 200 diamants', grant: { gems: 1200 } },
  { id: 'gems_2600', tab: 'gemmes', name: 'Malle de diamants', icon: '💎', price: 19.99, badge: '+63 %', tag: 'Populaire', desc: '2 600 diamants', grant: { gems: 2600 } },
  { id: 'gems_7000', tab: 'gemmes', name: 'Montagne de diamants', icon: '💎', price: 49.99, badge: '+75 %', desc: '7 000 diamants', grant: { gems: 7000 } },
  { id: 'gems_15000', tab: 'gemmes', name: 'Trésor de diamants', icon: '💎', price: 99.99, badge: '+88 %', tag: 'Meilleure valeur', desc: '15 000 diamants', grant: { gems: 15000 } },

  // --- Argent ---
  { id: 'cash_50k', tab: 'argent', name: 'Valise de billets', icon: '💵', price: 1.99, desc: '50 000 §', grant: { money: 50000 } },
  { id: 'cash_150k', tab: 'argent', name: 'Mallette du trésorier', icon: '💰', price: 4.99, badge: '+20 %', desc: '150 000 §', grant: { money: 150000 } },
  { id: 'cash_400k', tab: 'argent', name: 'Coffre-fort', icon: '🏦', price: 9.99, badge: '+60 %', desc: '400 000 §', grant: { money: 400000 } },
  { id: 'cash_1200k', tab: 'argent', name: 'Réserve municipale', icon: '🏛️', price: 24.99, badge: '+90 %', desc: '1 200 000 §', grant: { money: 1200000 } },
  { id: 'cash_3m', tab: 'argent', name: 'Banque centrale', icon: '👑', price: 49.99, badge: '+140 %', desc: '3 000 000 §', grant: { money: 3000000 } },

  // --- Bâtiments exclusifs ---
  { id: 'bld_wheel', tab: 'batiments', name: 'Grande roue', icon: '🎡', price: 2.99, once: true, desc: 'Attraction animée : bonheur rayon 12 et tourisme.', grant: { unlock: ['wheel'] } },
  { id: 'bld_tower', tab: 'batiments', name: 'Tour Panoramique', icon: '🗼', price: 3.99, once: true, desc: 'Gratte-ciel emblématique : bonheur rayon 16.', grant: { unlock: ['tower'] } },
  { id: 'bld_casino', tab: 'batiments', name: 'Casino Royal', icon: '🎰', price: 3.99, once: true, desc: 'Rapporte 1 500 § chaque mois.', grant: { unlock: ['casino'] } },
  { id: 'bld_garden', tab: 'batiments', name: 'Jardin Botanique', icon: '🌺', price: 2.99, once: true, desc: 'Parc + santé dans un rayon de 14.', grant: { unlock: ['garden'] } },
  { id: 'bld_arch', tab: 'batiments', name: 'Arc Monumental', icon: '🏛️', price: 3.99, once: true, desc: 'Monument : bonheur et valeur foncière rayon 18.', grant: { unlock: ['arch'] } },
  { id: 'bld_arena', tab: 'batiments', name: 'Stade Olympique', icon: '🏟️', price: 4.99, once: true, desc: 'Bonheur géant rayon 30.', grant: { unlock: ['arena'] } },
  { id: 'bld_airport', tab: 'batiments', name: 'Aéroport International', icon: '✈️', price: 7.99, once: true, desc: '+2 500 § / mois, avions animés.', grant: { unlock: ['airport'] } },
  { id: 'bld_fusion', tab: 'batiments', name: 'Réacteur à fusion', icon: '🔆', price: 6.99, once: true, desc: '2 500 MW propres. Fini les pannes.', grant: { unlock: ['fusion'] } },

  // --- Boosts & confort ---
  { id: 'boost_speed', tab: 'boosts', name: 'Vitesse x5', icon: '⏩', price: 2.99, once: true, desc: 'Débloque la vitesse de jeu x5 pour toujours.', grant: { flag: 'speed5' } },
  { id: 'boost_crew', tab: 'boosts', name: 'Équipe de construction', icon: '🚧', price: 1.99, desc: '+1 chantier simultané (permanent, cumulable x3).', max: 3, grant: { crews: 1 } },
  { id: 'boost_instant', tab: 'boosts', name: 'Construction instantanée', icon: '⚡', price: 4.99, once: true, desc: 'Tous vos chantiers se terminent immédiatement, pour toujours.', grant: { flag: 'instant' } },
  { id: 'boost_double', tab: 'boosts', name: 'Revenus x2 (30 jours)', icon: '📈', price: 3.99, desc: 'Double les impôts perçus pendant 30 jours de jeu.', grant: { doubleDays: 30 } },
  { id: 'boost_land', tab: 'boosts', name: 'Grand terrain', icon: '🗺️', price: 4.99, once: true, desc: 'Débloque immédiatement toute la carte.', grant: { unlockAllLand: true } },
  { id: 'boost_offline', tab: 'boosts', name: 'Gestionnaire absent', icon: '🕰️', price: 2.99, once: true, desc: 'Gains hors-ligne jusqu\'à 12 h au lieu de 2 h.', grant: { flag: 'offline12' } },

  // --- Abonnements ---
  { id: 'sub_vip', tab: 'abonnements', name: 'Pass VIP', icon: '⭐', price: 4.99, period: '/ mois', tag: 'Recommandé',
    desc: '+15 % d\'impôts, 50 💎 par jour, vitesse x5, 1 chantier en plus. Résiliable à tout moment.', grant: { flag: 'vip', vipDays: 30 } },
  { id: 'sub_season', tab: 'abonnements', name: 'Pass de saison', icon: '🎫', price: 9.99, period: '/ saison', desc: 'Toutes les récompenses de missions doublées + 1 500 💎 immédiats.', grant: { flag: 'season', gems: 1500 } }
];

CV.SHOP_TABS = [
  { id: 'offres', name: 'Offres' },
  { id: 'gemmes', name: 'Diamants' },
  { id: 'argent', name: 'Argent' },
  { id: 'batiments', name: 'Bâtiments' },
  { id: 'boosts', name: 'Boosts' },
  { id: 'abonnements', name: 'VIP' }
];

// Échange de diamants contre de l'argent en jeu
CV.EXCHANGE = [
  { gems: 20, money: 10000 },
  { gems: 90, money: 50000 },
  { gems: 160, money: 100000 }
];

CV.FIRSTNAMES = ['Léa', 'Hugo', 'Emma', 'Louis', 'Chloé', 'Gabriel', 'Inès', 'Arthur', 'Jade', 'Jules', 'Manon', 'Adam', 'Lina', 'Raphaël', 'Zoé', 'Nathan', 'Camille', 'Tom', 'Sarah', 'Noah', 'Alice', 'Ethan', 'Rose', 'Sacha', 'Anna', 'Théo', 'Mila', 'Paul', 'Léna', 'Nolan', 'Yasmine', 'Malik', 'Clara', 'Enzo', 'Lucie', 'Karim'];
CV.LASTNAMES = ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Simon', 'Laurent', 'Lefebvre', 'Michel', 'Garcia', 'David', 'Bertrand', 'Roux', 'Vincent', 'Fournier', 'Morel', 'Girard', 'André', 'Mercier', 'Blanc', 'Benali', 'Nguyen', 'Diallo', 'Rossi', 'Lopez'];
CV.SHOPNAMES = ['Boulangerie', 'Épicerie', 'Café', 'Pharmacie', 'Librairie', 'Fleuriste', 'Bistrot', 'Supérette', 'Pressing', 'Bureau', 'Agence', 'Galerie', 'Boutique', 'Banque', 'Cinéma', 'Centre commercial'];
CV.FACTORYNAMES = ['Atelier', 'Scierie', 'Usine textile', 'Entrepôt', 'Fonderie', 'Imprimerie', 'Laboratoire', 'Usine électronique', 'Centre logistique', 'Usine robotique'];
