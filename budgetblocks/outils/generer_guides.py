#!/usr/bin/env python3
"""Génère les pages « guides » de BudgetBlocks (SEO + GEO).

Chaque guide : réponse courte en tête (pour Google et les assistants IA),
titres en forme de questions, FAQ, données structurées (Article, FAQPage, fil d'Ariane).
Usage : python3 outils/generer_guides.py  (depuis le dossier budgetblocks/)
"""
import json, html, os

SITE = "https://www.budgetblocks.fr"   # ← remplacez par votre vrai nom de domaine
UPDATED = "2026-11-29"
UPDATED_FR = "29 novembre 2026"
OUT = os.path.join(os.path.dirname(__file__), "..", "site", "guides")

GUIDES = [
  {
    "slug": "comment-gerer-son-argent-facilement",
    "chip": "Budget",
    "title": "Comment gérer facilement son argent ? La méthode en 5 étapes",
    "h1": "Comment gérer facilement son argent ?",
    "desc": "La méthode simple en 5 étapes pour gérer son argent sans stress : revenus, charges fixes, reste à vivre, budgets par catégorie et suivi en 2 minutes par jour.",
    "card": "La méthode en 5 étapes, même si vous n'avez jamais fait de budget.",
    "tldr": "Pour gérer facilement son argent : notez ce qui rentre, listez vos charges fixes, calculez votre reste à vivre, découpez-le en quelques budgets (courses, transports, loisirs…), mettez de côté le jour de la paie, puis suivez vos dépenses 2 minutes par jour.",
    "body": """
<h2>Étape 1 : savoir exactement ce qui rentre chaque mois</h2>
<p>Notez tous vos revenus <b>nets</b> : salaire, primes régulières, aides (CAF, prime d'activité), pension, revenus d'une activité à côté. Si un revenu varie, prenez la moyenne des trois derniers mois, ou mieux, le mois le plus bas : vous serez couvert les mauvais mois.</p>

<h2>Étape 2 : lister ses charges fixes</h2>
<p>Les charges fixes sont les dépenses qui reviennent chaque mois, à peu près au même montant : loyer ou crédit, électricité et gaz, eau, assurances, téléphone et internet, abonnements, transports, crédits à la consommation.</p>
<p>L'astuce la plus efficace : <b>reprenez vos relevés bancaires des trois derniers mois</b> et surlignez chaque prélèvement. On découvre presque toujours un ou deux abonnements oubliés.</p>

<h2>Étape 3 : calculer son reste à vivre</h2>
<p>Le reste à vivre est ce qui reste une fois les charges fixes payées :</p>
<p><b>Reste à vivre = revenus nets − charges fixes</b></p>
<p>C'est avec cette somme que vous payez les courses, l'essence, les sorties, les imprévus… et l'épargne. Si elle est très faible, le problème ne vient pas de vos petites dépenses mais d'une charge fixe trop lourde : c'est là qu'il faut agir en premier (renégocier une assurance, changer de forfait, résilier un abonnement).</p>

<h2>Étape 4 : découper le reste à vivre en quelques budgets</h2>
<p>Inutile de créer trente catégories. Quatre à six suffisent : courses, transports, santé, loisirs, cadeaux, divers. Donnez à chacune un plafond mensuel. C'est le principe des enveloppes : quand une enveloppe est vide, on attend le mois suivant ou on prend dans une autre, consciemment.</p>
<div class="tablewrap"><table>
<tr><th>Exemple pour 2 000 € de revenus</th><th>Montant</th></tr>
<tr><td>Charges fixes (loyer, factures, assurances)</td><td>1 100 €</td></tr>
<tr><td>Courses</td><td>350 €</td></tr>
<tr><td>Transports</td><td>120 €</td></tr>
<tr><td>Loisirs et sorties</td><td>130 €</td></tr>
<tr><td>Imprévus et divers</td><td>100 €</td></tr>
<tr><td>Épargne</td><td>200 €</td></tr>
</table></div>

<h2>Étape 5 : se payer en premier</h2>
<p>N'attendez pas la fin du mois pour épargner : il ne reste jamais rien. Programmez un virement automatique vers votre épargne <b>le jour où votre salaire arrive</b>. Même 30 € par mois changent les habitudes. Voir aussi notre guide <a href="comment-bien-epargner.html">pour bien épargner chaque mois</a>.</p>

<h2>Et ensuite : suivre en 2 minutes par jour</h2>
<p>Le suivi n'a pas besoin d'être parfait. Notez chaque dépense quand elle arrive, ou chaque soir. Une fois par semaine, regardez vos budgets : lequel se remplit trop vite ? La seule question qui compte au quotidien est : <b>combien puis-je encore dépenser jusqu'à ma prochaine paie ?</b></p>

<h2>Les erreurs qui font tout rater</h2>
<ul>
<li><b>Oublier les dépenses annuelles</b> (assurance habitation, taxe foncière, cadeaux de Noël). Divisez-les par 12 et mettez-les de côté chaque mois.</li>
<li><b>Des budgets trop serrés</b> : un budget intenable est abandonné au bout de deux semaines. Partez de vos vraies dépenses, puis réduisez petit à petit.</li>
<li><b>Vouloir tout noter au centime</b> : arrondir à l'euro suffit largement.</li>
</ul>
""",
    "faq": [
      ("Combien de temps faut-il pour gérer son budget ?", "Une heure pour tout mettre en place (revenus, charges fixes, budgets), puis environ 2 minutes par jour pour noter ses dépenses et 10 minutes par semaine pour faire le point."),
      ("Faut-il une application pour gérer son argent ?", "Non, un carnet ou un tableur suffisent. Une application fait simplement les calculs à votre place, notamment le reste à dépenser avant la prochaine paie, et ajoute automatiquement les dépenses qui reviennent chaque mois."),
      ("Que faire si je suis à découvert chaque mois ?", "Commencez par les charges fixes : ce sont elles qui pèsent le plus. Listez-les, renégociez ou résiliez ce qui peut l'être, puis fixez des budgets réalistes pour le reste. Si la situation est durable, la Banque de France et les associations comme Crésus peuvent vous accompagner gratuitement.")
    ]
  },
  {
    "slug": "comment-bien-epargner",
    "chip": "Épargne",
    "title": "Comment bien épargner chaque mois, même avec un petit salaire",
    "h1": "Comment bien épargner chaque mois ?",
    "desc": "Épargner chaque mois, même avec un petit salaire : se payer en premier, commencer petit, constituer un fonds d'urgence et choisir un livret disponible et sans impôt.",
    "card": "Même avec un petit salaire : la technique qui marche vraiment.",
    "tldr": "Pour bien épargner, épargnez au début du mois et non à la fin : programmez un virement automatique le jour de la paie. Commencez petit (même 20 € à 50 €), constituez d'abord un fonds d'urgence de 3 à 6 mois de dépenses essentielles, sur un livret disponible à tout moment comme le Livret A ou le LDDS.",
    "body": """
<h2>Pourquoi on n'arrive pas à épargner</h2>
<p>La plupart des gens épargnent « ce qui reste à la fin du mois ». Le problème : il ne reste presque jamais rien. Les dépenses s'adaptent naturellement à l'argent disponible sur le compte.</p>

<h2>La règle d'or : se payer en premier</h2>
<p>Inversez l'ordre : <b>l'épargne passe en premier</b>, le jour où le salaire arrive, par un virement automatique. Vous vivez ensuite avec ce qui reste. C'est la technique la plus efficace, parce qu'elle ne demande aucune volonté une fois en place.</p>

<h2>Combien épargner par mois ?</h2>
<p>Un repère courant est d'épargner <b>10 % à 20 % de ses revenus</b> (c'est le « 20 » de la <a href="methode-50-30-20.html">règle 50/30/20</a>). Avec un petit salaire, ce n'est pas toujours possible, et ce n'est pas grave : <b>la régularité compte plus que le montant</b>. Commencez par 20 € ou 50 € par mois, puis augmentez à chaque hausse de salaire ou fin de crédit.</p>
<div class="tablewrap"><table>
<tr><th>Épargne mensuelle</th><th>Au bout d'1 an</th><th>Au bout de 3 ans</th></tr>
<tr><td>30 €</td><td>360 €</td><td>1 080 €</td></tr>
<tr><td>50 €</td><td>600 €</td><td>1 800 €</td></tr>
<tr><td>100 €</td><td>1 200 €</td><td>3 600 €</td></tr>
<tr><td>200 €</td><td>2 400 €</td><td>7 200 €</td></tr>
</table></div>
<p style="font-size:14px;color:#7a74a0">Montants hors intérêts.</p>

<h2>Par quoi commencer : le fonds d'urgence</h2>
<p>Avant tout projet, constituez une réserve pour les imprévus : panne de voiture, frais de santé, perte d'emploi. Le repère habituel est <b>3 à 6 mois de dépenses essentielles</b>. Tout est expliqué dans notre guide <a href="fonds-d-urgence-combien.html">sur le fonds d'urgence</a>.</p>

<h2>Où placer son épargne de précaution ?</h2>
<p>L'épargne d'urgence doit être <b>disponible à tout moment et sans risque</b>. En France, les livrets réglementés sont faits pour ça :</p>
<ul>
<li><b>Livret A</b> : plafond de 22 950 €, intérêts exonérés d'impôt et de prélèvements sociaux, argent disponible à tout moment.</li>
<li><b>LDDS</b> (Livret de développement durable et solidaire) : plafond de 12 000 €, mêmes avantages.</li>
<li><b>LEP</b> (Livret d'épargne populaire) : réservé aux revenus modestes, il offre généralement un meilleur taux. Vérifiez si vous y avez droit auprès de votre banque.</li>
</ul>
<p>Leurs taux sont fixés par l'État et changent régulièrement : consultez le taux en vigueur sur le site de la Banque de France ou de votre banque.</p>

<h2>5 astuces pour épargner sans s'en rendre compte</h2>
<ul>
<li><b>Épargnez les augmentations</b> : quand votre salaire augmente, virez la différence vers l'épargne avant de vous y habituer.</li>
<li><b>Faites la chasse aux abonnements</b> : ceux que vous n'utilisez plus deviennent de l'épargne.</li>
<li><b>Donnez un nom à chaque objectif</b> : « Vacances d'été » motive plus qu'« épargne ».</li>
<li><b>Fixez un objectif du mois</b> : par exemple dépenser 10 % de moins en loisirs, et épargner la différence.</li>
<li><b>Gardez l'épargne sur un compte séparé</b>, pour ne pas la voir en consultant votre compte courant.</li>
</ul>
""",
    "faq": [
      ("Combien faut-il épargner par mois ?", "Un repère courant est 10 % à 20 % des revenus nets. Avec un petit budget, commencez par une petite somme régulière, même 20 €, et augmentez-la progressivement."),
      ("Où mettre son épargne de précaution ?", "Sur un placement sans risque et disponible à tout moment, comme le Livret A (plafond 22 950 €) ou le LDDS (plafond 12 000 €), dont les intérêts sont exonérés d'impôt. Le LEP est souvent plus intéressant si vos revenus vous y donnent droit."),
      ("Vaut-il mieux épargner ou rembourser ses dettes ?", "Constituez d'abord un petit coussin pour les imprévus, puis remboursez en priorité les crédits les plus chers (crédits renouvelables, découvert), dont le coût dépasse ce que rapporte un livret.")
    ]
  },
  {
    "slug": "methode-50-30-20",
    "chip": "Budget",
    "title": "La règle 50/30/20 : comment l'appliquer à votre budget",
    "h1": "La règle 50/30/20 : comment l'appliquer ?",
    "desc": "La règle 50/30/20 répartit vos revenus nets : 50 % pour les besoins, 30 % pour les envies, 20 % pour l'épargne. Exemple chiffré, limites et comment l'adapter.",
    "card": "50 % de besoins, 30 % d'envies, 20 % d'épargne : exemple et limites.",
    "tldr": "La règle 50/30/20 consiste à répartir ses revenus nets en trois parts : 50 % pour les besoins (logement, factures, courses), 30 % pour les envies (loisirs, sorties, shopping) et 20 % pour l'épargne ou le remboursement de dettes. Avec 2 000 € nets : 1 000 € de besoins, 600 € d'envies et 400 € d'épargne.",
    "body": """
<h2>D'où vient la règle 50/30/20 ?</h2>
<p>Elle a été popularisée par Elizabeth Warren et sa fille Amelia Warren Tyagi dans leur livre <i>All Your Worth</i> (2005). Son succès vient de sa simplicité : trois catégories seulement, faciles à retenir.</p>

<h2>Les trois parts en détail</h2>
<ul>
<li><b>50 % pour les besoins</b> : ce que vous devez payer quoi qu'il arrive. Loyer ou crédit immobilier, énergie, assurances, courses de base, transport pour aller travailler, téléphone.</li>
<li><b>30 % pour les envies</b> : ce qui rend la vie agréable mais reste optionnel. Restaurants, sorties, vêtements de mode, voyages, abonnements de loisirs.</li>
<li><b>20 % pour l'épargne</b> : fonds d'urgence, projets, et remboursement anticipé des dettes chères.</li>
</ul>

<h2>Exemple chiffré</h2>
<div class="tablewrap"><table>
<tr><th>Revenus nets</th><th>Besoins (50 %)</th><th>Envies (30 %)</th><th>Épargne (20 %)</th></tr>
<tr><td>1 500 €</td><td>750 €</td><td>450 €</td><td>300 €</td></tr>
<tr><td>2 000 €</td><td>1 000 €</td><td>600 €</td><td>400 €</td></tr>
<tr><td>2 500 €</td><td>1 250 €</td><td>750 €</td><td>500 €</td></tr>
<tr><td>3 000 €</td><td>1 500 €</td><td>900 €</td><td>600 €</td></tr>
</table></div>

<h2>Les limites de la règle</h2>
<p>Dans les grandes villes, le loyer seul peut dépasser la moitié d'un salaire. Dans ce cas, la règle n'est pas « fausse » : elle doit être adaptée. Deux variantes fréquentes :</p>
<ul>
<li><b>60/30/10</b> quand le logement est cher.</li>
<li><b>70/20/10</b> avec de petits revenus : on garde une petite part d'épargne pour conserver l'habitude.</li>
</ul>
<p>L'important n'est pas de respecter les pourcentages au point près, mais de <b>garder une part d'épargne, même petite</b>, et de savoir où va le reste.</p>

<h2>Comment l'appliquer concrètement</h2>
<ol>
<li>Calculez vos revenus nets du mois.</li>
<li>Additionnez vos besoins : si vous dépassez 50 %, c'est là qu'il faut chercher des économies (assurance, énergie, forfait).</li>
<li>Programmez les 20 % d'épargne en virement automatique le jour de la paie.</li>
<li>Répartissez les 30 % d'envies en quelques budgets : sorties, shopping, loisirs.</li>
</ol>
<p>Dans BudgetBlocks, créez un bloc par catégorie et un projet d'épargne : le grand chiffre vert vous indique ensuite ce qu'il vous reste vraiment.</p>
""",
    "faq": [
      ("La règle 50/30/20 se calcule-t-elle sur le brut ou le net ?", "Sur les revenus nets, c'est-à-dire l'argent réellement versé sur votre compte, après impôt à la source."),
      ("Que faire si mes besoins dépassent 50 % de mes revenus ?", "Adaptez la règle, par exemple en 60/30/10 ou 70/20/10, et cherchez à réduire les charges fixes les plus lourdes. L'essentiel est de garder une part d'épargne, même petite."),
      ("Le remboursement d'un crédit compte-t-il dans les 50 % ?", "Les mensualités obligatoires (crédit immobilier, crédit auto) font partie des besoins. Les remboursements anticipés, en plus des mensualités, comptent dans les 20 %.")
    ]
  },
  {
    "slug": "micro-entreprise-combien-mettre-de-cote-urssaf",
    "chip": "Micro-entreprise",
    "title": "Micro-entreprise : combien mettre de côté pour l'URSSAF ?",
    "h1": "Micro-entreprise : combien mettre de côté pour l'URSSAF ?",
    "desc": "Combien mettre de côté pour l'URSSAF en micro-entreprise : taux de cotisations par activité, exemple chiffré, calendrier des déclarations et méthode pour ne jamais être pris de court.",
    "card": "Les taux, le calcul et l'astuce pour ne jamais être pris de court.",
    "tldr": "En micro-entreprise, mettez de côté un pourcentage de chaque encaissement, dès qu'il arrive : environ 12,3 % pour la vente de marchandises, 21,2 % pour les prestations de services commerciales ou artisanales, et 26,1 % pour les professions libérales non réglementées (taux indicatifs 2026). Ajoutez l'impôt si vous avez choisi le versement libératoire.",
    "body": """
<h2>Le principe : un pourcentage de ce que vous encaissez</h2>
<p>En micro-entreprise, les cotisations sociales sont calculées sur le <b>chiffre d'affaires encaissé</b>, pas sur le bénéfice. Pas de charges ? Pas de cotisations. Mais chaque euro encaissé en contient une part qui appartient déjà à l'URSSAF. La bonne méthode : <b>mettre cette part de côté immédiatement</b>, sur un compte séparé.</p>

<h2>Les taux de cotisations par activité</h2>
<div class="tablewrap"><table>
<tr><th>Activité</th><th>Cotisations sociales</th><th>Versement libératoire (option)</th></tr>
<tr><td>Vente de marchandises</td><td>12,3 %</td><td>1 %</td></tr>
<tr><td>Prestations de services commerciales ou artisanales (BIC)</td><td>21,2 %</td><td>1,7 %</td></tr>
<tr><td>Professions libérales non réglementées (BNC)</td><td>26,1 %</td><td>2,2 %</td></tr>
</table></div>
<div class="note">⚠️ Taux indicatifs en vigueur début 2026 à notre connaissance. Le taux des professions libérales a augmenté chaque année depuis 2024. S'y ajoute une petite contribution à la formation professionnelle (de 0,1 % à 0,3 % selon l'activité). Si vous bénéficiez de l'ACRE, vos taux sont réduits la première année. Vérifiez toujours votre taux exact sur <b>autoentrepreneur.urssaf.fr</b>.</div>

<h2>Exemple chiffré</h2>
<p>Vous faites des prestations de services (21,2 %) et encaissez une facture de 1 000 € :</p>
<ul>
<li>Cotisations sociales : 1 000 × 21,2 % = <b>212 €</b></li>
<li>Avec le versement libératoire de l'impôt : + 1 000 × 1,7 % = 17 €, soit <b>229 €</b> au total</li>
<li>Ce que vous pouvez réellement utiliser : environ <b>770 €</b></li>
</ul>
<p>Beaucoup de micro-entrepreneurs arrondissent à <b>25 % pour les services</b> et <b>15 % pour la vente</b> : on n'est jamais pris de court, et le surplus éventuel devient de l'épargne.</p>

<h2>Quand déclarer et payer ?</h2>
<p>Vous déclarez votre chiffre d'affaires chaque mois ou chaque trimestre, selon l'option choisie, sur autoentrepreneur.urssaf.fr. Les cotisations sont prélevées au moment de la déclaration.</p>
<div class="tablewrap"><table>
<tr><th>Déclaration trimestrielle</th><th>Date limite</th></tr>
<tr><td>Janvier à mars</td><td>30 avril</td></tr>
<tr><td>Avril à juin</td><td>31 juillet</td></tr>
<tr><td>Juillet à septembre</td><td>31 octobre</td></tr>
<tr><td>Octobre à décembre</td><td>31 janvier</td></tr>
</table></div>
<p>En déclaration mensuelle, vous avez jusqu'à la fin du mois suivant. <b>Même sans chiffre d'affaires, il faut déclarer « 0 »</b>, sinon des pénalités peuvent s'appliquer.</p>

<h2>Surveiller ses plafonds</h2>
<p>La micro-entreprise a des plafonds de chiffre d'affaires annuel : 203 100 € pour la vente et 83 600 € pour les services sur la période 2026-2028 (contre 188 700 € et 77 700 € de 2023 à 2025). Ils sont révisés tous les trois ans, vérifiez le montant en vigueur. La franchise de TVA a ses propres seuils, plus bas : renseignez-vous sur impots.gouv.fr.</p>

<h2>La méthode BudgetBlocks</h2>
<p>Dans l'espace Entreprise, indiquez votre activité : à chaque encaissement saisi, BudgetBlocks calcule la part à mettre de côté, la retire de votre disponible, vous rappelle la prochaine date de déclaration et vous prévient quand vous approchez du plafond.</p>
""",
    "faq": [
      ("Quel pourcentage mettre de côté en micro-entreprise ?", "Environ 12,3 % pour la vente de marchandises, 21,2 % pour les prestations de services commerciales ou artisanales et 26,1 % pour les professions libérales non réglementées (taux indicatifs 2026), plus l'impôt si vous avez choisi le versement libératoire. Par prudence, beaucoup mettent 25 % de côté pour les services."),
      ("Les cotisations URSSAF sont-elles calculées sur le bénéfice ?", "Non. En micro-entreprise, elles sont calculées sur le chiffre d'affaires encaissé, sans déduction des frais."),
      ("Faut-il déclarer si on n'a rien encaissé ?", "Oui. Il faut déclarer un chiffre d'affaires de 0 € à chaque échéance, sinon l'URSSAF peut appliquer des pénalités.")
    ]
  },
  {
    "slug": "fonds-d-urgence-combien",
    "chip": "Épargne",
    "title": "Fonds d'urgence : combien d'argent garder de côté ?",
    "h1": "Fonds d'urgence : combien garder de côté ?",
    "desc": "Combien mettre dans son fonds d'urgence : 3 à 6 mois de dépenses essentielles (6 à 12 mois pour les indépendants), comment le calculer, où le placer et quand l'utiliser.",
    "card": "3 à 6 mois de dépenses essentielles : comment le calculer et le construire.",
    "tldr": "Un fonds d'urgence représente en général 3 à 6 mois de dépenses essentielles (logement, factures, courses, transport), et plutôt 6 à 12 mois pour les indépendants ou les revenus irréguliers. Il se place sur un livret disponible à tout moment, comme le Livret A.",
    "body": """
<h2>À quoi sert un fonds d'urgence ?</h2>
<p>C'est une réserve pour les coups durs : panne de voiture, réparation imprévue, frais médicaux, perte d'emploi, baisse d'activité. Sans elle, le moindre imprévu se transforme en découvert ou en crédit, qui coûtent cher.</p>

<h2>Comment calculer le bon montant</h2>
<p>Partez de vos <b>dépenses essentielles</b> mensuelles, pas de votre salaire : loyer ou crédit, énergie, assurances, courses, transport, téléphone. Puis multipliez :</p>
<div class="tablewrap"><table>
<tr><th>Situation</th><th>Repère</th><th>Exemple (1 400 € de dépenses essentielles)</th></tr>
<tr><td>Salarié en CDI, revenus stables</td><td>3 mois</td><td>4 200 €</td></tr>
<tr><td>Famille, un seul revenu, CDD</td><td>6 mois</td><td>8 400 €</td></tr>
<tr><td>Indépendant, revenus irréguliers</td><td>6 à 12 mois</td><td>8 400 € à 16 800 €</td></tr>
</table></div>

<h2>Comment le constituer sans se priver</h2>
<ul>
<li><b>Visez une première marche</b> : 500 € ou 1 000 € couvrent déjà la plupart des petits imprévus.</li>
<li><b>Automatisez</b> : un virement le jour de la paie, même modeste.</li>
<li><b>Ajoutez les rentrées exceptionnelles</b> : prime, remboursement d'impôt, cadeau d'argent.</li>
</ul>
<p>Avec 100 € par mois, une réserve de 3 000 € est atteinte en deux ans et demi. Créez un projet « Fonds d'urgence » dans BudgetBlocks pour suivre votre progression.</p>

<h2>Où placer son fonds d'urgence ?</h2>
<p>Il doit être <b>disponible immédiatement et sans risque de perte</b>. Les livrets réglementés (Livret A, LDDS, et LEP si vos revenus y donnent droit) sont adaptés. Évitez les placements bloqués ou risqués (bourse, assurance-vie récente) pour cet argent-là.</p>

<h2>Quand l'utiliser… et quand ne pas l'utiliser</h2>
<p>Oui pour une vraie urgence : santé, voiture indispensable pour travailler, perte de revenus. Non pour les soldes, les vacances ou un nouveau téléphone : ce sont des projets, qui ont leur propre épargne. Après l'avoir utilisé, reconstituez-le en priorité.</p>
""",
    "faq": [
      ("Combien faut-il dans un fonds d'urgence ?", "En général 3 à 6 mois de dépenses essentielles, et 6 à 12 mois pour les indépendants ou les personnes aux revenus irréguliers."),
      ("Le fonds d'urgence se calcule-t-il sur le salaire ou les dépenses ?", "Sur les dépenses essentielles (logement, factures, courses, transport), car c'est ce qu'il faut pouvoir continuer à payer en cas de coup dur."),
      ("Où placer son épargne de précaution ?", "Sur un placement disponible à tout moment et sans risque, comme le Livret A, le LDDS ou le LEP si vous y avez droit.")
    ]
  },
  {
    "slug": "salarie-et-micro-entrepreneur-separer-budget",
    "chip": "Micro-entreprise",
    "title": "Salarié et micro-entrepreneur : comment séparer son budget perso et pro",
    "h1": "Salarié et micro-entrepreneur : comment séparer perso et pro ?",
    "desc": "Cumuler un emploi salarié et une micro-entreprise : compte séparé, cotisations à provisionner, rémunération fixe, déclarations et impôts. La méthode simple pour ne pas tout mélanger.",
    "card": "Compte séparé, cotisations, rémunération : la méthode pour ne pas tout mélanger.",
    "tldr": "Quand on est salarié et micro-entrepreneur, il faut séparer les deux budgets : un compte dédié à l'activité, la part URSSAF mise de côté à chaque encaissement, les frais pro payés depuis ce compte, et un virement fixe vers le compte perso pour se « payer ».",
    "body": """
<h2>Le cumul est-il autorisé ?</h2>
<p>Oui, on peut être salarié et micro-entrepreneur en même temps. Deux précautions : vérifiez que votre contrat de travail ne contient pas de <b>clause d'exclusivité</b>, et ne faites pas concurrence à votre employeur (obligation de loyauté).</p>

<h2>Pourquoi séparer les deux budgets</h2>
<p>Le piège classique : l'argent de l'activité arrive sur le compte perso, se mélange au salaire et se dépense. Au moment de la déclaration, la part de l'URSSAF a disparu. Séparer, c'est savoir à tout moment ce qui vous appartient vraiment.</p>

<h2>1. Un compte bancaire dédié</h2>
<p>Un compte séparé (un simple compte courant suffit) devient <b>obligatoire</b> si votre chiffre d'affaires dépasse 10 000 € pendant deux années civiles consécutives. Même avant, c'est la meilleure habitude à prendre.</p>

<h2>2. Trois « poches » pour chaque encaissement</h2>
<div class="tablewrap"><table>
<tr><th>Poche</th><th>Rôle</th><th>Repère</th></tr>
<tr><td>URSSAF et impôt</td><td>Ne pas y toucher avant la déclaration</td><td>12 % à 28 % selon l'activité</td></tr>
<tr><td>Frais professionnels</td><td>Matériel, logiciels, hébergement…</td><td>Selon vos besoins</td></tr>
<tr><td>Votre rémunération</td><td>Ce que vous pouvez vous verser</td><td>Le reste</td></tr>
</table></div>
<p>Les taux par activité sont détaillés dans notre guide <a href="micro-entreprise-combien-mettre-de-cote-urssaf.html">combien mettre de côté pour l'URSSAF</a>.</p>

<h2>3. Se verser une somme fixe</h2>
<p>Plutôt que de transférer l'argent au fil des encaissements, versez-vous un <b>montant fixe chaque mois</b> vers votre compte perso, inférieur à ce que vous gagnez en moyenne. Les bons mois alimentent une réserve qui couvre les mois creux.</p>

<h2>4. Ne pas oublier l'impôt sur le revenu</h2>
<p>Sans versement libératoire, le chiffre d'affaires de la micro-entreprise (après un abattement forfaitaire) s'ajoute à votre salaire dans la déclaration de revenus du foyer, ce qui peut augmenter votre taux d'imposition. Pensez-y dans votre poche « URSSAF et impôt ». Le versement libératoire, qui permet de payer l'impôt au fil des encaissements, est soumis à une condition de revenu fiscal de référence.</p>

<h2>5. Déclarer, même à zéro</h2>
<p>Chaque mois ou chaque trimestre, déclarez votre chiffre d'affaires sur autoentrepreneur.urssaf.fr, <b>même s'il est nul</b>.</p>

<h2>La méthode BudgetBlocks</h2>
<p>BudgetBlocks a été pensé pour ce cas : un espace Personnel pour le salaire, un espace Entreprise pour l'activité. Chaque encaissement pro calcule automatiquement la part URSSAF à mettre de côté, et vous rappelle la date de la prochaine déclaration.</p>
""",
    "faq": [
      ("Peut-on être salarié et micro-entrepreneur en même temps ?", "Oui, à condition que le contrat de travail ne contienne pas de clause d'exclusivité et de ne pas faire concurrence à son employeur."),
      ("Un compte bancaire séparé est-il obligatoire en micro-entreprise ?", "Il devient obligatoire quand le chiffre d'affaires dépasse 10 000 € pendant deux années civiles consécutives. Il est recommandé dès le départ."),
      ("Comment le revenu de la micro-entreprise est-il imposé quand on est salarié ?", "Sans versement libératoire, le chiffre d'affaires après abattement forfaitaire s'ajoute aux salaires dans la déclaration de revenus du foyer et est imposé au barème progressif.")
    ]
  }
]


# Pendant le lancement, toutes les fonctions Premium sont offertes (même réglage que LANCEMENT dans site/assets/app.js).
LANCEMENT = True
OG_ALT = "Blocky, la mascotte violette de BudgetBlocks, sur une pile de blocs, et la question : il vous reste combien jusqu'à la paie ?"

# {r} = chemin vers la racine du site (« ../ » pour les guides, « » à la racine, « / » pour la page 404)
HEAD = """<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title} | BudgetBlocks</title>
<meta name="description" content="{desc}">
{meta}<meta property="og:type" content="{ogtype}">
<meta property="og:site_name" content="BudgetBlocks">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{site}/assets/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{og_alt}">
<meta property="og:locale" content="fr_FR">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#24176a">
<link rel="icon" href="{r}assets/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="{r}assets/apple-touch-icon.png">
<link rel="preload" href="{r}assets/fonts/figtree-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="{r}assets/fonts/bricolage-grotesque-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{r}assets/fonts/fonts.css">
<link rel="stylesheet" href="{r}assets/site.css">
{ld}</head>
<body>
<a class="skip" href="#contenu">Aller au contenu</a>
<header class="nav"><div class="wrap">
  <a class="logo" href="{home}"><img src="{r}assets/logo-3d.webp" alt="" width="42" height="42">BudgetBlocks</a>
  <nav class="links" aria-label="Navigation principale"><a href="{home}#comment">Comment ça marche</a><a href="{home}#tarifs">Tarifs</a><a href="{r}guides/">Guides</a><a class="btn pri" href="{r}app/">Ouvrir l'app</a></nav>
</div></header>
"""
FOOT = """<footer><div class="wrap">
  <div class="wordmark">BudgetBlocks</div>
  <div class="row"><span>Gérez, prévoyez, respirez.</span><span><a href="{r}app/">L'app</a><a href="{r}guides/">Guides</a><a href="{r}confidentialite.html">Confidentialité</a><a href="{r}cgu.html">Conditions d'utilisation</a><a href="{r}mentions-legales.html">Mentions légales</a></span></div>
</div></footer>
</body>
</html>
"""
CTA = """<div class="app-cta"><img src="../assets/blocky/salut.webp" alt="" width="96" height="96" loading="lazy"><div><p>Combien pouvez-vous encore dépenser jusqu'à votre prochaine paie ? BudgetBlocks vous le dit, sans jamais accéder à votre banque.</p><a class="btn pri" href="../app/">Essayer gratuitement</a></div></div>"""

def esc(s): return html.escape(s, quote=True)

def head(title, desc, r, url=None, ogtype="website", ld=None, noindex=False):
    meta = ""
    if noindex: meta += '<meta name="robots" content="noindex">\n'
    if url: meta += f'<link rel="canonical" href="{url}">\n<meta property="og:url" content="{url}">\n'
    ld_tag = f'<script type="application/ld+json">{ld}</script>\n' if ld else ""
    home = "/" if r == "/" else (r or "./")
    return HEAD.format(title=esc(title), desc=esc(desc), meta=meta, ogtype=ogtype, site=SITE, og_alt=esc(OG_ALT), r=r, home=home, ld=ld_tag)

def foot(r): return FOOT.format(r=r)

def ld_for(g, url):
    return json.dumps({"@context": "https://schema.org", "@graph": [
        {"@type": "Article", "headline": g["title"], "description": g["desc"], "inLanguage": "fr-FR",
         "datePublished": UPDATED, "dateModified": UPDATED, "mainEntityOfPage": url, "image": SITE + "/assets/og.jpg",
         "author": {"@type": "Organization", "name": "BudgetBlocks", "url": SITE + "/"},
         "publisher": {"@type": "Organization", "name": "BudgetBlocks", "logo": {"@type": "ImageObject", "url": SITE + "/assets/icons/icon-512.png"}}},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in g["faq"]]},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Accueil", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": "Guides", "item": SITE + "/guides/"},
            {"@type": "ListItem", "position": 3, "name": g["h1"], "item": url}]}
    ]}, ensure_ascii=False).replace("</", "<\\/")

TODO = '<span class="todo">[À compléter : {}]</span>'

PRIX = ("Pendant le lancement, toutes les fonctions Premium sont offertes. Aucun paiement n'est demandé et aucun moyen de paiement n'est enregistré. "
        "Si Premium devient payant, ce sera annoncé à l'avance dans l'application, la version gratuite restera disponible et aucune donnée ne sera bloquée ni supprimée."
        if LANCEMENT else "Premium est proposé au prix affiché sur la page Tarifs, sans engagement.")

PAGES = [
  {"file": "mentions-legales.html", "title": "Mentions légales", "desc": "Mentions légales du site BudgetBlocks : éditeur, hébergement, propriété intellectuelle.",
   "body": f"""
<h1>Mentions légales</h1>
<div class="meta">Mis à jour le {UPDATED_FR}</div>
<h2>Éditeur du site</h2>
<p>{TODO.format("prénom et nom")}, entrepreneur individuel (micro-entreprise){", " + TODO.format("nom commercial")}<br>
SIREN : {TODO.format("numéro SIREN")}<br>
Adresse : {TODO.format("adresse de l'entreprise ou de domiciliation")}<br>
Contact : {TODO.format("adresse e-mail de contact")}</p>
<h2>Directeur de la publication</h2>
<p>{TODO.format("prénom et nom")}</p>
<h2>Hébergement</h2>
<p>Netlify, Inc., 101 2nd Street, Suite 575, San Francisco, CA 94105, États-Unis. Site : netlify.com. {TODO.format("vérifier l'adresse et ajouter le téléphone de l'hébergeur")}</p>
<h2>Propriété intellectuelle</h2>
<p>Les textes, illustrations, logos et la mascotte Blocky sont la propriété de l'éditeur. Toute reproduction sans autorisation est interdite. Les polices Figtree et Bricolage Grotesque sont distribuées sous licence SIL Open Font License, la bibliothèque 3D three.js sous licence MIT.</p>
<h2>Avertissement</h2>
<p>Les guides publiés sur ce site sont fournis à titre d'information générale et ne constituent pas un conseil financier, fiscal ou juridique personnalisé.</p>
"""},
  {"file": "confidentialite.html", "title": "Confidentialité", "desc": "Politique de confidentialité de BudgetBlocks : aucune connexion bancaire, aucun cookie, aucun traceur, vos données restent sur votre appareil.",
   "body": f"""
<h1>Confidentialité</h1>
<div class="meta">Mis à jour le {UPDATED_FR}</div>
<div class="tldr"><b>En bref</b>BudgetBlocks ne vous demande jamais vos identifiants bancaires et ne se connecte à aucune banque. Ce que vous saisissez dans l'application reste dans le navigateur de votre appareil : nous ne le recevons pas et ne pouvons pas le lire. Aucun cookie, aucun traceur, aucune publicité.</div>
<h2>Qui est responsable ?</h2>
<p>L'éditeur du site, présenté dans les <a href="mentions-legales.html">mentions légales</a>.</p>
<h2>Quelles données saisissez-vous ?</h2>
<p>Uniquement ce que vous tapez vous-même : votre prénom, vos revenus, vos dépenses, vos budgets, vos projets et les réglages de l'espace Entreprise. Vous n'avez pas de compte à créer : nous ne connaissons ni votre nom, ni votre adresse e-mail.</p>
<h2>Où sont-elles stockées ?</h2>
<p>Dans le stockage local de votre navigateur, sur votre appareil. Elles ne sont jamais envoyées sur nos serveurs. Conséquence : si vous videz les données de votre navigateur, utilisez la navigation privée ou changez d'appareil, nous ne pouvons pas les récupérer. Utilisez l'export dans les paramètres de l'application pour garder une copie.</p>
<p>Sur iPhone et iPad, Safari peut effacer les données d'un site que vous n'avez pas ouvert depuis 7 jours. Pour l'éviter, ajoutez BudgetBlocks à votre écran d'accueil : l'application installée n'est pas concernée.</p>
<h2>Accès bancaire</h2>
<p>Aucun. BudgetBlocks ne lit pas vos comptes, ne demande pas vos identifiants et n'utilise aucun service d'agrégation bancaire.</p>
<h2>Cookies, mesure d'audience et publicité</h2>
<p>Le site n'utilise aucun cookie, aucun outil de mesure d'audience et aucune publicité. C'est pour cela qu'aucun bandeau de consentement ne s'affiche. Les polices de caractères et toutes les ressources sont servies depuis notre propre site : votre navigateur n'appelle aucun service tiers (ni Google, ni réseau social).</p>
<h2>Hébergement et journaux techniques</h2>
<p>Le site est hébergé par Netlify. Comme tout hébergeur, Netlify enregistre des journaux techniques (adresse IP, date, page demandée, type de navigateur) pour assurer la sécurité et le bon fonctionnement du service. Netlify étant une société américaine, ces journaux peuvent être traités aux États-Unis, dans les conditions décrites dans sa politique de confidentialité.</p>
<h2>Application installable et hors connexion</h2>
<p>L'application enregistre une copie de ses propres fichiers (pages, styles, images) sur votre appareil pour fonctionner sans connexion. Cette copie ne contient aucune donnée personnelle.</p>
<h2>Paiement</h2>
<p>{"Pendant le lancement, Premium est offert : aucun paiement n'est collecté et aucune donnée de paiement n'est traitée." if LANCEMENT else ""} {TODO.format("lors de l'ouverture des paiements, indiquer le prestataire (par exemple Stripe), les données transmises et leur durée de conservation")}</p>
<h2>Vos droits</h2>
<p>Vos données étant uniquement sur votre appareil, vous en gardez le contrôle total : vous pouvez les exporter ou les effacer à tout moment depuis les paramètres de l'application. Pour toute question : {TODO.format("adresse e-mail de contact")}. Vous pouvez aussi adresser une réclamation à la CNIL (cnil.fr).</p>
"""},
  {"file": "cgu.html", "title": "Conditions d'utilisation", "desc": "Conditions générales d'utilisation de BudgetBlocks, l'application de budget sans connexion bancaire.",
   "body": f"""
<h1>Conditions d'utilisation</h1>
<div class="meta">Mis à jour le {UPDATED_FR}</div>
<div class="tldr"><b>En bref</b>BudgetBlocks est un outil pour vous aider à suivre votre budget. Il ne remplace pas un conseiller. Vos données restent sur votre appareil : pensez à les sauvegarder.</div>
<h2>1. Le service</h2>
<p>BudgetBlocks est une application web d'aide à la gestion du budget personnel et de la micro-entreprise. Elle s'utilise sans compte, dans le navigateur ou installée sur l'écran d'accueil. Elle ne se connecte à aucune banque. L'éditeur est présenté dans les <a href="mentions-legales.html">mentions légales</a>.</p>
<h2>2. Prix</h2>
<p>La version gratuite est gratuite, sans limite de durée. {PRIX}</p>
<h2>3. Vos données et leurs sauvegardes</h2>
<p>Les données que vous saisissez sont enregistrées uniquement sur votre appareil, dans votre navigateur. L'éditeur n'y a pas accès et ne peut pas les restaurer. Il vous appartient de les sauvegarder avec l'export disponible dans les paramètres, en particulier avant de changer d'appareil ou d'effacer les données de votre navigateur.</p>
<h2>4. Des calculs indicatifs</h2>
<p>Les montants affichés (disponible, échéances, cotisations URSSAF, plafonds) sont calculés à partir de ce que vous saisissez. Les taux et plafonds de la micro-entreprise sont donnés à titre indicatif et peuvent évoluer. Ils ne constituent pas un conseil financier, fiscal ou juridique : vérifiez votre situation sur autoentrepreneur.urssaf.fr et impots.gouv.fr. Vous restez seul responsable de vos déclarations et de vos décisions.</p>
<h2>5. Disponibilité et évolutions</h2>
<p>L'éditeur fait son possible pour que le service soit accessible et fonctionne correctement, sans pouvoir le garantir en permanence. Le service peut évoluer pour être amélioré.</p>
<h2>6. Responsabilité</h2>
<p>Dans les limites prévues par la loi, l'éditeur ne peut être tenu responsable des décisions prises à partir des calculs de l'application, ni de la perte de données stockées sur votre appareil.</p>
<h2>7. Propriété intellectuelle</h2>
<p>La marque BudgetBlocks, la mascotte Blocky, les textes et les illustrations appartiennent à l'éditeur.</p>
<h2>8. Droit applicable</h2>
<p>Ces conditions sont soumises au droit français. En cas de litige, une solution amiable sera recherchée en priorité. {TODO.format("lors de l'ouverture des paiements, ajouter les conditions de vente, le droit de rétractation et le médiateur de la consommation")}</p>
"""},
]

ERR404 = """<main class="wrap notfound" id="contenu">
<img src="/assets/blocky/surpris.webp" alt="Blocky, surpris" width="220" height="220">
<h1>Oups, ce bloc n'existe pas.</h1>
<p>La page que vous cherchez a été déplacée ou n'a jamais existé. Blocky est aussi surpris que vous.</p>
<div class="cta-row"><a class="btn pri" href="/">Retour à l'accueil</a><a class="btn ghost" href="/guides/">Lire les guides</a><a class="btn ghost" href="/app/">Ouvrir l'app</a></div>
</main>
"""

def write(path, page):
    with open(path, "w", encoding="utf-8") as f: f.write(page)

def build():
    os.makedirs(OUT, exist_ok=True)
    root = os.path.join(OUT, "..")
    for g in GUIDES:
        url = f"{SITE}/guides/{g['slug']}.html"
        others = [o for o in GUIDES if o is not g][:3]
        page = head(g["title"], g["desc"], "../", url, "article", ld_for(g, url))
        page += '<main class="wrap" id="contenu"><article class="article">\n'
        page += f'<div class="breadcrumb"><a href="../">Accueil</a> › <a href="./">Guides</a> › {esc(g["chip"])}</div>\n'
        page += f'<h1>{esc(g["h1"])}</h1>\n<div class="meta">Mis à jour le {UPDATED_FR} · Lecture : 4 min</div>\n'
        page += f'<div class="tldr"><b>En bref</b>{esc(g["tldr"])}</div>\n'
        page += g["body"]
        page += CTA
        page += '<h2>Questions fréquentes</h2>\n' + ''.join(f'<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>\n' for q, a in g["faq"])
        page += '<p class="note">Ces informations sont générales et ne remplacent pas un conseil personnalisé. Les taux et plafonds évoluent : vérifiez-les auprès des sources officielles (urssaf.fr, impots.gouv.fr, service-public.fr).</p>\n'
        page += '<h2>À lire aussi</h2><div class="grid3">' + ''.join(f'<a class="guide-card" href="{o["slug"]}.html"><span class="chip">{esc(o["chip"])}</span><span class="q">{esc(o["h1"])}</span><span class="more">Lire →</span></a>' for o in others) + '</div>\n'
        page += '</article></main>\n' + foot("../")
        write(os.path.join(OUT, g["slug"] + ".html"), page)
    # page d'index des guides
    url = SITE + "/guides/"
    ld = json.dumps({"@context": "https://schema.org", "@type": "CollectionPage", "name": "Guides BudgetBlocks", "url": url, "inLanguage": "fr-FR",
                     "hasPart": [{"@type": "Article", "headline": g["title"], "url": f"{SITE}/guides/{g['slug']}.html"} for g in GUIDES]}, ensure_ascii=False)
    page = head("Guides pour gérer son argent et épargner", "Des guides clairs pour gérer son argent facilement, bien épargner, appliquer la règle 50/30/20, constituer un fonds d'urgence et gérer une micro-entreprise.", "../", url, "website", ld)
    page += '<main class="wrap" id="contenu"><section><span class="eyebrow">Guides</span><h1 class="sec-title guides-title">Gérer son argent, simplement</h1><p class="sec-lead">Des réponses directes aux questions que tout le monde se pose sur le budget, l\'épargne et la micro-entreprise.</p><div class="grid3">'
    page += ''.join(f'<a class="guide-card" href="{g["slug"]}.html"><span class="chip">{esc(g["chip"])}</span><span class="q">{esc(g["h1"])}</span><span class="d">{esc(g["card"])}</span><span class="more">Lire →</span></a>' for g in GUIDES)
    page += '</div></section></main>\n' + foot("../")
    write(os.path.join(OUT, "index.html"), page)
    # pages légales
    for pg in PAGES:
        page = head(pg["title"], pg["desc"], "", f"{SITE}/{pg['file']}")
        page += '<main class="wrap" id="contenu"><article class="article">\n' + pg["body"] + '</article></main>\n' + foot("")
        write(os.path.join(root, pg["file"]), page)
    # page 404 (servie à n'importe quelle profondeur : chemins absolus)
    write(os.path.join(root, "404.html"), head("Page introuvable", "Cette page n'existe pas ou a été déplacée.", "/", noindex=True) + ERR404 + foot("/"))
    # sitemap + robots + llms.txt
    urls = [SITE + "/", SITE + "/guides/"] + [f"{SITE}/guides/{g['slug']}.html" for g in GUIDES] + [f"{SITE}/{pg['file']}" for pg in PAGES]
    write(os.path.join(root, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{u}</loc><lastmod>{UPDATED}</lastmod></url>\n' for u in urls) + '</urlset>\n')
    write(os.path.join(root, "robots.txt"), f"User-agent: *\nAllow: /\nDisallow: /app/\n\nSitemap: {SITE}/sitemap.xml\n")
    prix = "gratuit ; pendant le lancement, toutes les fonctions Premium (espaces Foyer et Entreprise, budgets et projets illimités) sont offertes" if LANCEMENT else "version gratuite et Premium à 3,99 € par mois ou 34,99 € par an"
    llms = "# BudgetBlocks\n\n> Application web française de budget personnel, sans connexion bancaire et sans compte. Elle indique combien on peut encore dépenser jusqu'à la prochaine paie, gère des budgets par catégorie, des projets d'épargne, les échéances, et calcule la part URSSAF à mettre de côté pour les micro-entrepreneurs. Les données restent sur l'appareil de l'utilisateur.\n\n"
    llms += "## Produit\n\n" + f"- [Présentation et tarifs]({SITE}/): {prix}\n" + f"- [Application]({SITE}/app/): fonctionne dans le navigateur, installable sur l'écran d'accueil, utilisable hors connexion\n" + f"- [Confidentialité]({SITE}/confidentialite.html): aucune connexion bancaire, aucun cookie, aucun traceur, données stockées sur l'appareil\n\n"
    llms += "## Guides\n\n" + ''.join(f"- [{g['h1']}]({SITE}/guides/{g['slug']}.html): {g['tldr']}\n" for g in GUIDES)
    write(os.path.join(root, "llms.txt"), llms)
    print("pages générées :", len(GUIDES), "guides,", len(PAGES), "pages légales, 404, sitemap, robots, llms.txt")

if __name__ == "__main__":
    build()
