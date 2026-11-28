// =========================================================
//  POUSSIÈRE DE LUNE — données du jeu
// =========================================================
export const R = 200;                 // rayon de la Lune (m)
export const DUST_RES = 512;          // résolution de la carte de poussière par face
export const G_PER_UNIT = 0.2;        // grammes par unité de poussière
export const LUNAR_DAY = 24 * 60;     // durée d'un jour lunaire complet (s réelles)
export const GRAVITY = 1.62;          // gravité lunaire réelle (m/s²)
export const EYE = 1.7;
export const FINAL_PCT = 0.98;        // part de la Lune à nettoyer pour activer le Cœur

const n = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
export const EARTH_DIR = n(1, 0.08, 0.02);

// Faces du cube-sphère = secteurs de la Lune
// 0:+X 1:-X 2:+Y 3:-Y 4:+Z 5:-Z
export const FACES = [
  { N: [1, 0, 0], U: [0, 0, -1], V: [0, 1, 0] },
  { N: [-1, 0, 0], U: [0, 0, 1], V: [0, 1, 0] },
  { N: [0, 1, 0], U: [1, 0, 0], V: [0, 0, -1] },
  { N: [0, -1, 0], U: [1, 0, 0], V: [0, 0, 1] },
  { N: [0, 0, 1], U: [1, 0, 0], V: [0, 1, 0] },
  { N: [0, 0, -1], U: [-1, 0, 0], V: [0, 1, 0] }
];
export const SECTORS = [
  { face: 0, name: 'Mer de la Tranquillité', permit: null, color: '#7fd8ff' },
  { face: 4, name: 'Océan des Tempêtes', permit: 'sec_tempetes', color: '#8affc1' },
  { face: 5, name: 'Mer des Crises', permit: 'sec_crises', color: '#ffd36e' },
  { face: 2, name: 'Mer du Froid (pôle Nord)', permit: 'sec_froid', color: '#b9c8ff' },
  { face: 3, name: 'Bassin Aitken (pôle Sud)', permit: 'sec_aitken', color: '#ff9ec7' },
  { face: 1, name: 'Face cachée', permit: 'sec_cachee', color: '#c79bff' }
];
export const SECTOR_OF_FACE = {};
SECTORS.forEach((s, i) => SECTOR_OF_FACE[s.face] = i);

// ---------- outils ----------
// r: rayon (m), depth: unités retirées par passage, rate: passages / s, reach: portée,
// speed: multiplicateur de vitesse, vehicle: outil-véhicule (brosse devant soi)
export const TOOLS = [
  { id: 'teaspoon', name: 'Cuillère à café', icon: '🥄', r: 0.22, depth: 30, rate: 2, reach: 2.4, price: 0, desc: 'Le début d\'une très, très longue aventure.' },
  { id: 'tablespoon', name: 'Cuillère à soupe', icon: '🥄', r: 0.32, depth: 45, rate: 2.2, reach: 2.5, price: 150, desc: 'Deux fois plus de poussière par cuillerée.' },
  { id: 'ladle', name: 'Louche', icon: '🍲', r: 0.42, depth: 70, rate: 2.2, reach: 2.7, price: 900, desc: 'L\'outil préféré des grands chefs du régolithe.' },
  { id: 'shovel', name: 'Pelle de plage', icon: '🏖️', r: 0.55, depth: 110, rate: 2, reach: 2.9, price: 4000, desc: 'Rouge, en plastique, redoutable.' },
  { id: 'handbrush', name: 'Balayette', icon: '🧹', r: 0.75, depth: 110, rate: 4, reach: 2.9, price: 15000, desc: 'On balaie en marchant : idéal pour les grandes surfaces.' },
  { id: 'broom', name: 'Balai', icon: '🧹', r: 1.1, depth: 150, rate: 4, reach: 3.3, price: 50000, desc: 'Le grand classique, version spatiale.' },
  { id: 'handvac', name: 'Aspirateur à main', icon: '🔋', r: 1.1, depth: 255, rate: 5, reach: 3.3, price: 160000, permit: 'lic_elec', desc: 'Aspire tout d\'un seul passage.' },
  { id: 'backvac', name: 'Aspirateur dorsal', icon: '🎒', r: 1.6, depth: 255, rate: 6, reach: 3.6, price: 500000, permit: 'lic_elec', desc: 'Moteur turbo sur le dos, tuyau XXL.' },
  { id: 'rover', name: 'Rover balayeur', icon: '🚙', r: 2.6, depth: 255, rate: 8, speed: 2.6, vehicle: true, front: 3.4, price: 2000000, permit: 'lic_drive', shop: 'gamma', desc: 'Un véhicule avec des brosses rotatives à l\'avant.' },
  { id: 'harvester', name: 'Moissonneuse à régolithe', icon: '🚜', r: 4, depth: 255, rate: 10, speed: 3.2, vehicle: true, front: 4.6, price: 8000000, permit: 'lic_drive', shop: 'gamma', desc: 'Une moissonneuse géante qui avale tout.' },
  { id: 'plasma', name: 'Aéroglisseur à plasma', icon: '🛸', r: 6.5, depth: 255, rate: 12, speed: 4.4, vehicle: true, hover: true, front: 6.5, price: 30000000, permit: 'lic_vol', shop: 'epsilon', desc: 'Il flotte au-dessus du sol et vaporise la poussière.' }
];

// ---------- sacs ----------
export const BAGS = [
  { name: 'Poche de combinaison', icon: '👝', cap: 150, price: 0 },
  { name: 'Seau', icon: '🪣', cap: 600, price: 100 },
  { name: 'Sac à dos', icon: '🎒', cap: 2500, price: 1500 },
  { name: 'Bidon dorsal', icon: '🛢️', cap: 10000, price: 12000 },
  { name: 'Mini-benne', icon: '🗑️', cap: 40000, price: 90000 },
  { name: 'Conteneur', icon: '📦', cap: 160000, price: 600000 },
  { name: 'Méga-conteneur', icon: '🏗️', cap: 700000, price: 4000000 }
];

// ---------- autorisations (Bureau Lunaire des Autorisations) ----------
export const PERMITS = {
  sec_tempetes: { name: 'Secteur Océan des Tempêtes', icon: '🗺️', price: 2500, form: 'B-12', desc: 'Autorise le nettoyage de l\'Océan des Tempêtes.' },
  lic_tube: { name: 'Licence de transport par tube', icon: '🧪', price: 6000, form: 'T-7', desc: 'Autorise la construction de tubes à tapis roulant.' },
  lic_robot: { name: 'Permis de robotique', icon: '🤖', price: 15000, form: 'R-2D', desc: 'Autorise l\'utilisation de robots nettoyeurs.' },
  sec_crises: { name: 'Secteur Mer des Crises', icon: '🗺️', price: 40000, form: 'B-27', desc: 'Autorise le nettoyage de la Mer des Crises.' },
  lic_elec: { name: 'Licence d\'appareils électriques', icon: '⚡', price: 40000, form: 'E-220', desc: 'Obligatoire pour les aspirateurs.' },
  sec_froid: { name: 'Secteur Mer du Froid', icon: '🗺️', price: 300000, form: 'B-55', desc: 'Autorise le nettoyage du pôle Nord.' },
  lic_drive: { name: 'Permis de conduire lunaire', icon: '🪪', price: 350000, form: 'C-1', desc: 'Autorise la conduite de véhicules (rover, moissonneuse).' },
  lic_drone: { name: 'Licence de drones', icon: '🚁', price: 900000, form: 'D-3', desc: 'Autorise les drones nettoyeurs.' },
  sec_aitken: { name: 'Secteur Bassin Aitken', icon: '🗺️', price: 2500000, form: 'B-89', desc: 'Autorise le nettoyage du pôle Sud.' },
  lic_vol: { name: 'Licence de vol', icon: '🛩️', price: 4000000, form: 'V-12', desc: 'Autorise le vol (aéroglisseur, jetpack avancé).' },
  sec_cachee: { name: 'Secteur Face cachée', icon: '🗺️', price: 15000000, form: 'B-∞', desc: 'Autorise le nettoyage de la face cachée.' },
  lic_orbit: { name: 'Autorisation d\'exploitation orbitale', icon: '🛰️', price: 25000000, form: 'O-1', desc: 'Autorise les tirs de nettoyage depuis l\'orbite.' }
};
export const PERMIT_ORDER = Object.keys(PERMITS);

// ---------- bases ----------
// shop : catégories vendues sur place
export const BASES = [
  { id: 'alpha', name: 'Base Alpha', dir: n(1, 0.75, 0.6), color: '#7fd8ff', market: true, shop: ['tools', 'bags', 'gear', 'refine', 'permits'],
    desc: 'Le quartier général. Marché de la poussière, outils et Bureau des Autorisations.' },
  { id: 'beta', name: 'Base Bêta — Atelier robotique', dir: n(0.45, 0.25, 1), color: '#8affc1', shop: ['robots'],
    desc: 'L\'atelier de R0-B1. Robots nettoyeurs, drones et améliorations.' },
  { id: 'gamma', name: 'Base Gamma — Garage lunaire', dir: n(0.55, -0.35, -1), color: '#ffd36e', shop: ['vehicles'],
    desc: 'Rovers, moissonneuses et tout ce qui roule.' },
  { id: 'delta', name: 'Base Delta — Observatoire', dir: n(0.25, 1, 0.35), color: '#b9c8ff', shop: ['observ'],
    desc: 'Le Pr. Lumen observe le ciel… et le sol. Radars et télescope.' },
  { id: 'epsilon', name: 'Base Epsilon — Centre de recherche', dir: n(0.3, -1, -0.25), color: '#ff9ec7', shop: ['research'],
    desc: 'Technologies avancées : plasma, téléportation de poussière.' },
  { id: 'zeta', name: 'Base Zêta — Port orbital', dir: n(-1, 0.45, 0.5), color: '#c79bff', shop: ['orbital'],
    desc: 'Une rampe de lancement et une station en orbite.' },
  { id: 'sanct', name: 'Le Sanctuaire', dir: n(-1, -0.05, -0.12), color: '#ffe9a8', sanctuary: true, shop: [],
    desc: 'Une structure qui n\'a pas été construite par des humains.' }
];

// ---------- équipement (Base Alpha) ----------
export const GEAR = [
  { id: 'o2_1', track: 'o2', name: 'Réservoir d\'O₂ moyen', icon: '🫧', price: 600, value: 300, desc: 'Oxygène : 5 min.' },
  { id: 'o2_2', track: 'o2', name: 'Double réservoir d\'O₂', icon: '🫧', price: 6000, value: 600, desc: 'Oxygène : 10 min.' },
  { id: 'o2_3', track: 'o2', name: 'Réservoir haute pression', icon: '🫧', price: 50000, value: 1200, desc: 'Oxygène : 20 min.' },
  { id: 'o2_4', track: 'o2', name: 'Recycleur d\'air', icon: '♻️', price: 450000, value: 1e9, desc: 'Oxygène illimité.' },
  { id: 'boots_1', track: 'speed', name: 'Bottes de marche', icon: '🥾', price: 800, value: 4, desc: 'Vitesse : 4 m/s.' },
  { id: 'boots_2', track: 'speed', name: 'Bottes de course', icon: '👟', price: 9000, value: 5.2, desc: 'Vitesse : 5,2 m/s.' },
  { id: 'boots_3', track: 'speed', name: 'Bottes à propulsion', icon: '🚀', price: 120000, value: 7, desc: 'Vitesse : 7 m/s.' },
  { id: 'jump_1', track: 'jump', name: 'Bottes à ressort', icon: '🦘', price: 2500, value: 4.2, desc: 'Sauts beaucoup plus hauts.' },
  { id: 'jet_1', track: 'jet', name: 'Jetpack', icon: '🎇', price: 70000, value: 6, desc: 'Maintiens « Sauter » en l\'air pour voler (6 s).' },
  { id: 'jet_2', track: 'jet', name: 'Jetpack longue durée', icon: '🎆', price: 2000000, value: 25, permit: 'lic_vol', desc: 'Vol de 25 s : voyez toute la Lune d\'en haut.' },
  { id: 'lamp_1', track: 'lamp', name: 'Phare frontal puissant', icon: '🔦', price: 1200, value: 2, desc: 'Lampe deux fois plus puissante pour la nuit.' },
  { id: 'silo', track: 'item', name: 'Silo collecteur (à poser)', icon: '🛢️', price: 8000, repeat: true, desc: 'Point de dépôt avec station d\'O₂. Reliez-le à un tube.' }
];
export const REFINE = { base: 1, mult: 1.4, prices: [500, 3000, 15000, 60000, 250000, 1000000, 4000000, 15000000, 50000000] };

// ---------- robots (Base Bêta) ----------
export const ROBOTS = {
  robot: { name: 'Robot balayeur', icon: '🤖', price: 12000, growth: 1.16, permit: 'lic_robot', r: 0.5, depth: 45, rate: 1.2, speed: 0.8, cap: 1500, range: 20,
    desc: 'Nettoie tout seul autour de son point d\'attache et y vide sa poussière.' },
  drone: { name: 'Drone nettoyeur', icon: '🚁', price: 400000, growth: 1.14, permit: 'lic_drone', r: 1.4, depth: 150, rate: 1.5, speed: 3, cap: 8000, range: 70,
    desc: 'Vole et aspire dans un grand rayon autour de sa base.' }
};
export const ROBOT_UPGRADES = [
  { id: 'rb_battery', name: 'Batteries nocturnes', icon: '🔋', price: 80000, permit: 'lic_robot', desc: 'Les robots et drones travaillent aussi la nuit.' },
  { id: 'rb_fast', name: 'Moteurs rapides', icon: '⚙️', price: 150000, permit: 'lic_robot', desc: 'Robots 60 % plus rapides.' },
  { id: 'rb_mk2', name: 'Robots Mk II', icon: '🦾', price: 700000, permit: 'lic_robot', desc: 'Brosses 70 % plus larges, capacité x3.' },
  { id: 'rb_ai', name: 'IA de nettoyage', icon: '🧠', price: 3000000, permit: 'lic_robot', desc: 'Les robots repèrent les zones les plus sales.' },
  { id: 'dr_mk2', name: 'Drones Mk II', icon: '🛰️', price: 12000000, permit: 'lic_drone', desc: 'Rayon des drones +60 %, portée doublée.' }
];

// ---------- observatoire / recherche / orbital ----------
export const SPECIALS = {
  observ: [
    { id: 'radar_base', name: 'Radar de bases', icon: '📡', price: 20000, desc: 'Affiche toutes les bases sur la boussole.' },
    { id: 'radar_frag', name: 'Détecteur de fragments', icon: '💠', price: 150000, desc: 'Affiche les fragments de mémoire sur la boussole et la carte.' },
    { id: 'telescope', name: 'Accès au télescope', icon: '🔭', price: 30000, desc: 'Zoom puissant sur les planètes depuis n\'importe où.' },
    { id: 'dustmap', name: 'Carte de densité', icon: '🗺️', price: 250000, desc: 'La carte orbitale montre la poussière restante en couleur.' }
  ],
  research: [
    { id: 'teleport', name: 'Téléporteur de poussière', icon: '🌀', price: 25000000, desc: 'Votre sac est vendu en continu, où que vous soyez. Plus jamais plein.' },
    { id: 'price_boost', name: 'Poussière certifiée « pure »', icon: '🏷️', price: 6000000, desc: 'Prix de vente +50 %.' },
    { id: 'magnet', name: 'Brosse magnétique', icon: '🧲', price: 1500000, desc: 'Rayon de tous vos outils +25 %.' }
  ],
  orbital: [
    { id: 'cannon', name: 'Canon orbital de nettoyage', icon: '🛰️', price: 120000000, permit: 'lic_orbit', desc: 'Depuis la carte orbitale, touchez la Lune pour nettoyer 20 m d\'un coup.' },
    { id: 'cannon2', name: 'Canon orbital Mk II', icon: '☄️', price: 600000000, permit: 'lic_orbit', desc: 'Tirs deux fois plus larges et plus rapides.' },
    { id: 'autosat', name: 'Satellites balayeurs', icon: '🛰️', price: 900000000, permit: 'lic_orbit', desc: 'Trois satellites tirent automatiquement sur les zones sales.' }
  ]
};
export const VEHICLE_SHOP = { gamma: ['rover', 'harvester'], epsilon: ['plasma'] };

// ---------- fragments de mémoire (histoire) ----------
export const FRAGMENTS = [
  { dir: n(1, 0.66, 0.47), title: 'Fragment I — Le Sommeil', text: 'Si tu lis ceci, c\'est que tu as gratté. Nous sommes les Veilleurs. Nous avons gravé ce monde comme on écrit une lettre, puis nous l\'avons recouvert de poussière pour qu\'il dorme.' },
  { dir: n(0.9, -0.2, 0.55), title: 'Fragment II — La Patience', text: 'Nous avons choisi la poussière parce que seule la patience pouvait l\'enlever. Ni la force, ni la guerre : il faut un soin minuscule, répété des millions de fois.' },
  { dir: n(0.2, 0.3, 1), title: 'Fragment III — Le Miroir', text: 'Sous tes pieds, la pierre est un miroir. Un jour, elle renverra vers ta planète bleue une lumière qu\'elle n\'a jamais vue.' },
  { dir: n(-0.2, -0.4, 1), title: 'Fragment IV — Les Lignes', text: 'Chaque ligne d\'or est un chemin de lumière. Elles se rejoignent toutes en un seul point, de l\'autre côté, là où ta planète ne regarde jamais.' },
  { dir: n(0.6, 0.1, -1), title: 'Fragment V — Les Bâtisseurs', text: 'Nous étions nombreux, puis nous avons été peu, puis nous n\'avons plus été que ce message. Ne sois pas triste. Une lettre n\'a pas besoin de son auteur pour être lue.' },
  { dir: n(-0.3, 0.2, -1), title: 'Fragment VI — La Terre', text: 'Nous avons vu ta planète naître. D\'abord en feu, puis bleue. Nous avons placé ce monde à côté d\'elle comme on pose une veilleuse près d\'un berceau.' },
  { dir: n(0.4, 1, -0.4), title: 'Fragment VII — Le Froid', text: 'Au pôle, la nuit dure longtemps. Nous y avons caché le chant le plus doux, pour celui qui aurait le courage d\'y travailler dans le noir.' },
  { dir: n(-0.5, 1, 0.3), title: 'Fragment VIII — Les Étoiles', text: 'Regarde les étoiles : elles ne scintillent pas ici. Il n\'y a pas d\'air pour les faire trembler. Ce que tu vois est vrai, net, immobile. Comme une promesse.' },
  { dir: n(0.5, -1, 0.4), title: 'Fragment IX — La Blessure', text: 'Le grand bassin du Sud est la trace d\'une chute très ancienne. Nous n\'avons pas réparé la blessure. Nous l\'avons gravée, pour qu\'elle devienne belle.' },
  { dir: n(-0.4, -1, -0.5), title: 'Fragment X — Le Temps', text: 'Un jour ici dure presque trente des tiens. Nous avons appris à ne pas compter les jours, mais les gestes.' },
  { dir: n(-1, 0.6, -0.4), title: 'Fragment XI — La Face cachée', text: 'Ta planète ne voit jamais ce côté. C\'est pour cela que nous y avons mis le Cœur : on garde toujours le plus précieux là où personne ne regarde.' },
  { dir: n(-1, -0.6, 0.6), title: 'Fragment XII — L\'Éveil', text: 'Quand la pierre sera presque entièrement nue, va au Sanctuaire. Pose ta main. Le monde se souviendra de qui il était… et ta planète le verra.' }
];

// ---------- missions ----------
// who : 'celeste' | 'gerard' | 'robot' | 'lumen' | 'voice'
export const CAST = {
  celeste: { name: 'Directrice Céleste', role: 'Contrôle Terre', icon: '👩‍🚀' },
  gerard: { name: 'Gérard', role: 'Bureau Lunaire des Autorisations', icon: '🧑‍💼' },
  robot: { name: 'R0-B1', role: 'Atelier robotique', icon: '🤖' },
  lumen: { name: 'Pr. Lumen', role: 'Observatoire', icon: '🔭' },
  voice: { name: '???', role: 'Une voix dans la pierre', icon: '✨' }
};
export const MISSIONS = [
  { id: 'm_first', text: 'Ramasse 30 g de poussière avec ta cuillère', reward: 0, who: 'celeste',
    say: 'Bienvenue sur la Lune ! Sur Terre, tout le monde trouve qu\'elle est devenue terne. Ta mission : la nettoyer. Entièrement. Le budget est… serré. Voici une cuillère à café. Maintiens « Nettoyer » en visant le sol.',
    check: s => s.stats.collected >= 30 },
  { id: 'm_sell', text: 'Vide ton sac dans la trémie de la Base Alpha', reward: 50, who: 'celeste',
    say: 'Parfait ! La poussière de Lune se vend très bien sur Terre (les collectionneurs adorent). Va la déposer dans la trémie lumineuse de la Base Alpha.',
    check: s => s.stats.sold > 0 },
  { id: 'm_spoon', text: 'Achète la cuillère à soupe', reward: 100, who: 'celeste',
    say: 'À ce rythme, il te faudra 40 000 ans. Améliorons ça : la boutique de la Base Alpha vend une cuillère à soupe.',
    check: s => s.tool >= 1 },
  { id: 'm_bucket', text: 'Achète un seau pour transporter plus', reward: 100, who: 'celeste', say: 'Ta poche se remplit vite. Un seau t\'évitera des allers-retours.',
    check: s => s.bag >= 1 },
  { id: 'm_glow', text: 'Nettoie 0,005 % de la Lune', reward: 300, who: 'celeste', say: 'Continue de nettoyer autour de la base. Tes premiers 0,005 %… c\'est un début !',
    check: s => s.progress >= 0.00005 },
  { id: 'm_frag1', text: 'Trouve ce qui brille sous la poussière près de la base', reward: 500, who: 'celeste',
    say: 'Attends… les capteurs détectent des lignes lumineuses sous la poussière que tu as enlevée. Et un objet cristallin tout près de la base. Va voir !',
    check: s => s.fragCount >= 1 },
  { id: 'm_ladle', text: 'Achète la louche', reward: 300, who: 'celeste', say: 'Ces lignes dorées sont partout sous la poussière. Il faut en voir plus. Passe à la louche !',
    check: s => s.tool >= 2 },
  { id: 'm_refine', text: 'Améliore le raffinage (niveau 1)', reward: 500, who: 'celeste', say: 'Astuce : la raffinerie de la Base Alpha augmente le prix de chaque gramme vendu.',
    check: s => s.refine >= 1 },
  { id: 'm_permit1', text: 'Obtiens l\'autorisation : Océan des Tempêtes', reward: 1000, who: 'gerard',
    say: 'Bonjour. Gérard, Bureau Lunaire des Autorisations. Je constate que vous nettoyez. Pour nettoyer AILLEURS que la Mer de la Tranquillité, il vous faut le formulaire B-12. En trois exemplaires. Ou 2 500 crédits.',
    check: s => !!s.permits.sec_tempetes },
  { id: 'm_beta', text: 'Découvre la Base Bêta dans l\'Océan des Tempêtes', reward: 1500, who: 'celeste',
    say: 'Une ancienne base robotique se trouve dans l\'Océan des Tempêtes. Suis la colonne de lumière verte sur l\'horizon. Surveille ton oxygène !',
    check: s => s.discovered.beta },
  { id: 'm_shovel', text: 'Achète la pelle de plage', reward: 1500, who: 'celeste', say: 'Oui, une pelle de plage. On l\'a trouvée dans un placard. Elle est très efficace.',
    check: s => s.tool >= 3 },
  { id: 'm_tube', text: 'Relie la Base Bêta à la Base Alpha par un tube', reward: 3000, who: 'gerard',
    say: 'Pour vendre depuis une autre base, il faut relier les bases par un tube à tapis roulant. Licence T-7 obligatoire, évidemment. Ensuite, approchez-vous d\'une base et touchez « Tube ».',
    check: s => s.connected.beta },
  { id: 'm_robot', text: 'Obtiens le permis de robotique et déploie un robot', reward: 4000, who: 'robot',
    say: 'BIP. Je suis R0-B1. Mes cousins balayeurs dorment ici depuis longtemps. Achetez-en un, déployez-le près d\'une base : il nettoiera et videra sa poussière tout seul. BIP.',
    check: s => s.robotsDeployed >= 1 },
  { id: 'm_brush', text: 'Achète la balayette', reward: 4000, who: 'celeste', say: 'Avec une balayette, tu nettoies en marchant. Beaucoup plus efficace sur les grandes surfaces.',
    check: s => s.tool >= 4 },
  { id: 'm_robots3', text: 'Fais travailler 3 robots', reward: 8000, who: 'robot', say: 'Un robot seul s\'ennuie. Trois robots… c\'est une équipe. BIP BIP.',
    check: s => s.robotsDeployed >= 3 },
  { id: 'm_night', text: 'Travaille dehors pendant la nuit lunaire (1 min)', reward: 8000, who: 'celeste',
    say: 'La nuit lunaire arrive. Ici, elle dure aussi longtemps que le jour. Allume ta lampe… et regarde la Terre : quand il fait nuit chez toi, elle est pleine et éclaire le sol en bleu.',
    check: s => s.stats.nightTime >= 60 },
  { id: 'm_silo', text: 'Pose un silo collecteur', reward: 6000, who: 'celeste', say: 'Un silo te sert de point de dépôt et de station d\'oxygène loin des bases. Relie-le avec un tube pour vendre.',
    check: s => s.siloCount >= 1 },
  { id: 'm_broom', text: 'Achète le balai', reward: 15000, who: 'celeste', say: 'Le balai. L\'outil des héros. Et des concierges.',
    check: s => s.tool >= 5 },
  { id: 'm_crises', text: 'Obtiens l\'autorisation : Mer des Crises', reward: 20000, who: 'gerard', say: 'La Mer des Crises porte bien son nom. Formulaire B-27. Tamponné. Contresigné.',
    check: s => !!s.permits.sec_crises },
  { id: 'm_gamma', text: 'Découvre la Base Gamma (Garage lunaire)', reward: 25000, who: 'celeste', say: 'Le garage se trouve dans la Mer des Crises. Colonne de lumière jaune.',
    check: s => s.discovered.gamma },
  { id: 'm_pct1', text: 'Nettoie 0,5 % de la Lune', reward: 40000, who: 'lumen',
    say: 'Pr. Lumen, Observatoire. J\'ai étudié vos photos. Ces lignes forment des cercles concentriques… comme une carte. Continuez !',
    check: s => s.progress >= 0.005 },
  { id: 'm_vac', text: 'Achète l\'aspirateur à main', reward: 60000, who: 'gerard', say: 'Appareil électrique détecté. Licence E-220 requise. Je ne fais que mon travail.',
    check: s => s.tool >= 6 },
  { id: 'm_frag4', text: 'Trouve 4 fragments de mémoire', reward: 80000, who: 'voice', say: '…tu… gratte… encore…',
    check: s => s.fragCount >= 4 },
  { id: 'm_delta', text: 'Découvre l\'Observatoire au pôle Nord', reward: 100000, who: 'lumen', say: 'Venez me voir au pôle Nord ! J\'ai un télescope et des radars qui vous aideront.',
    check: s => s.discovered.delta },
  { id: 'm_robots10', text: 'Fais travailler 10 robots ou drones', reward: 150000, who: 'robot', say: 'DIX. Mon cœur électronique déborde de fierté. BIP.',
    check: s => s.robotsDeployed >= 10 },
  { id: 'm_rover', text: 'Passe le permis et achète le rover balayeur', reward: 300000, who: 'gerard', say: 'Permis de conduire lunaire. Épreuve théorique : aucune. Épreuve pratique : aucune. Frais de dossier : 350 000.',
    check: s => s.tool >= 8 },
  { id: 'm_pct5', text: 'Nettoie 3 % de la Lune', reward: 500000, who: 'lumen', say: 'Toutes les lignes convergent vers la face cachée. Il y a quelque chose là-bas.',
    check: s => s.progress >= 0.03 },
  { id: 'm_eps', text: 'Découvre le Centre de recherche au pôle Sud', reward: 600000, who: 'celeste', say: 'Le Centre de recherche du pôle Sud travaille sur une technologie de plasma. Va voir.',
    check: s => s.discovered.epsilon },
  { id: 'm_jet', text: 'Achète un jetpack et vole', reward: 300000, who: 'celeste', say: 'Avec un jetpack, tu verras la courbure de la Lune d\'en haut. C\'est magnifique.',
    check: s => s.gear.jet >= 1 },
  { id: 'm_harv', text: 'Achète la moissonneuse à régolithe', reward: 2000000, who: 'celeste', say: 'Une moissonneuse. Pour la Lune. Sur Terre, ils n\'en reviennent pas.',
    check: s => s.tool >= 9 },
  { id: 'm_cachee', text: 'Obtiens l\'autorisation : Face cachée', reward: 3000000, who: 'gerard', say: 'La face cachée. Formulaire B-∞. Je dois avouer que je ne l\'avais jamais vu tamponné.',
    check: s => !!s.permits.sec_cachee },
  { id: 'm_sanct', text: 'Découvre le Sanctuaire sur la face cachée', reward: 5000000, who: 'voice', say: '…viens… là où ta planète ne regarde jamais…',
    check: s => s.discovered.sanct },
  { id: 'm_frag8', text: 'Trouve 8 fragments de mémoire', reward: 6000000, who: 'voice', say: 'Tu comprends maintenant. Continue.',
    check: s => s.fragCount >= 8 },
  { id: 'm_plasma', text: 'Achète l\'aéroglisseur à plasma', reward: 10000000, who: 'celeste', say: 'Le Centre de recherche a fini son prototype. Il vole. Il vaporise. Il est à toi.',
    check: s => s.tool >= 10 },
  { id: 'm_pct25', text: 'Nettoie 25 % de la Lune', reward: 30000000, who: 'celeste', say: 'Sur Terre, les gens remarquent que la Lune brille plus fort. Les journaux parlent de toi !',
    check: s => s.progress >= 0.25 },
  { id: 'm_zeta', text: 'Découvre le Port orbital (Base Zêta)', reward: 20000000, who: 'celeste', say: 'Le Port orbital peut tirer depuis l\'espace. Il est sur la face cachée.',
    check: s => s.discovered.zeta },
  { id: 'm_cannon', text: 'Achète le canon orbital de nettoyage', reward: 60000000, who: 'gerard', say: 'Autorisation O-1. Je… je vais m\'asseoir.',
    check: s => !!s.specials.cannon },
  { id: 'm_frag12', text: 'Trouve les 12 fragments de mémoire', reward: 100000000, who: 'voice', say: 'Tout est dit. Il ne reste que le geste.',
    check: s => s.fragCount >= 12 },
  { id: 'm_pct60', text: 'Nettoie 60 % de la Lune', reward: 150000000, who: 'lumen', say: 'La Lune est désormais visible en plein jour depuis la Terre, comme un bijou.',
    check: s => s.progress >= 0.6 },
  { id: 'm_pct98', text: 'Nettoie 98 % de la Lune', reward: 0, who: 'voice', say: 'Presque… presque…',
    check: s => s.progress >= FINAL_PCT },
  { id: 'm_heart', text: 'Va au Sanctuaire et active le Cœur de la Lune', reward: 0, who: 'voice', say: 'Viens. Pose ta main.',
    check: s => s.ended }
];

export const fmt = v => {
  const a = Math.abs(v);
  let s;
  if (a >= 1e12) s = (a / 1e12).toFixed(2) + ' T';
  else if (a >= 1e9) s = (a / 1e9).toFixed(2) + ' Md';
  else if (a >= 1e6) s = (a / 1e6).toFixed(2) + ' M';
  else s = Math.floor(a).toLocaleString('fr-FR');
  return (v < 0 ? '-' : '') + s.replace('.', ',');
};
export const fmtG = g => g >= 1e6 ? (g / 1e6).toFixed(2).replace('.', ',') + ' t' : g >= 1000 ? (g / 1000).toFixed(g >= 1e5 ? 0 : 1).replace('.', ',') + ' kg' : Math.floor(g) + ' g';
