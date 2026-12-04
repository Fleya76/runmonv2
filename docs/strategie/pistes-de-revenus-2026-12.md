# Pistes de revenus et de croissance au-delà du jeu

**Date** : 4 décembre 2026. **Statut** : exploration, aucune décision. Rien ici ne se construit avant la
décision de fin de bêta ([stratégie § 6](strategie-de-lancement.md#6-règles-pour-le-produit), règle 1).
**Légende** : **[O]** source officielle · **[S]** source secondaire ou estimation tierce · **[E]** estimation
de ce document · **[À vérifier]** règle juridique ou de store à confirmer avant d'agir.

## Le cadre : pourquoi chercher ailleurs

Le scénario réaliste du jeu seul rapporte environ 800 € nets par mois (ARPU d'environ 0,21 € par joueur
actif) ([audit § 8.2](audit-marketing-2026-11.md#82-trois-scénarios-à-12-mois-après-le-lancement-france)).
Deux leviers peuvent changer cet ordre de grandeur : **plus de joueurs** (international) ou **plus de
revenu par coureur** (services liés à la course, que les coureurs paient déjà ailleurs). Les cinq pistes
sont jugées sur ces deux leviers, et sur leur coût pour un fondateur seul.

## 1. Partenaires running (marques, magasins, courses)

**Ce que ça rapporte vraiment.** À quelques milliers de joueurs, une marque paie peu en argent : surtout
des dotations, des codes de réduction et de la visibilité [E]. La vraie valeur est **l'acquisition à coût
quasi nul** : une course partenaire met RunMon devant des centaines ou des milliers de coureurs ciblés en
une journée, quand un CPI payé coûte 2 à 4 € ([audit § 6.2](audit-marketing-2026-11.md#62-acquisition-payante)).

**Comment l'intégrer sans nouveau système** (tout passe par ce qui existe déjà) :

- **Créature ou apparence sponsorisée** (« édition i-Run Rouen ») : cosmétique, donc compatible avec la
  règle 2.
- **Mission hebdomadaire sponsorisée** (missions de l'ADR 0021) avec une récompense réelle offerte par le
  partenaire (bon d'achat, tirage au sort de dotations).
- **Défi de club** (déjà codé) porté par un magasin ou un club partenaire.
- **Code promo** du partenaire dans l'écran de fin de sortie.

**Potentiel** [E] : 0 à 5 000 € la première année, surtout en nature ; 2 000 à 10 000 € par campagne de
marque au-delà de 10 000 joueurs mensuels. **Verdict : à lancer dès la bêta comme canal d'acquisition**
(magasins et boutiques de cartes déjà listés dans la stratégie), à monétiser plus tard.

## 2. Ouverture à l'international

**C'est le levier le plus puissant de la liste.** Le segment français visé compte environ 0,6 à 1,3 M de
personnes [E] ; il plafonne le jeu, quelle que soit la qualité de la monétisation. Le comparable le plus
proche le montre : INTVL rapporterait environ 205 000 $ par mois pour environ 92 000 téléchargements
mensuels, avec 74 % de ses dépenses Meta aux États-Unis et des classements organiques forts dans les pays
nordiques (estimations tierces d'Airbridge, octobre 2026) [S].

**Ce que ça coûte** :

- **Traduction** : l'app n'a pas d'i18n aujourd'hui ([audit § 2.3](audit-marketing-2026-11.md#23-marché-géographique-initial)).
  Extraire les textes est un chantier technique de 2 à 3 semaines [E], plus les fiches des stores, les
  noms des créatures et le support.
- **Densité** : les territoires et les équipes ont besoin de joueurs proches. L'international disperse
  la base ; la règle 4 (limiter les territoires à des villes pilotes) devient alors indispensable.
- **CPI plus élevé** dans les pays anglophones (8,95 $ contre 4,13 $ en France pour un RPG Android) [S, AppsFlyer].

**Ordre proposé** : francophonie (Belgique, Suisse, Québec), qui ne coûte presque rien ; puis anglais,
**seulement après une rétention prouvée en France**. Cibles à tester : Royaume-Uni, pays nordiques,
Pays-Bas (forte pratique de la course, bon niveau d'anglais) [E].

**Test bon marché dès maintenant** : une page de liste d'attente en anglais et 100 € de Meta au
Royaume-Uni, pour comparer le coût d'une inscription qualifiée avec la France.

## 3. Coachs locaux payants, avec commission

**Le calcul** [E] : 20 coachs × 10 élèves × 50 € par mois × 15 % de commission ≈ 1 500 € par mois. Il
faut donc environ 200 coureurs qui paient un coach via RunMon, soit plusieurs milliers de joueurs actifs
**dans la même ville**. Les coachs en ligne facturent couramment 100 à 300 $ par mois aux États-Unis [S].

**Les obstacles** :

- **Réglementation** : en France, encadrer une activité sportive contre rémunération exige un diplôme
  reconnu et une carte professionnelle (Code du sport, article L212-1) [À vérifier]. La plateforme devrait
  vérifier chaque coach.
- **Paiements** : une place de marché qui encaisse pour des tiers passe par un prestataire (type Stripe
  Connect) et doit déclarer les revenus des vendeurs au fisc (directive DAC7) [À vérifier]. Bonne
  nouvelle : un service consommé hors de l'app n'a pas à passer par l'achat intégré d'Apple (règle 3.1.3(e))
  [À vérifier].
- **Contournement** : après la première séance, le coach et le coureur échangent leurs numéros et la
  commission disparaît.
- **Nouveau système** et **écart d'identité** : RunMon devient une place de marché, plus un jeu.

**Variante plus réaliste** : le coach comme **partenaire de contenu**, pas comme vendeur. Il conçoit des
plans ou des défis pour RunMon (voir piste 5) contre un partage de revenus, et anime un groupe de sortie
(sorties de groupe de l'ADR 0016) qui lui amène des élèves. **Verdict : place de marché écartée ; coach
partenaire à garder.**

## 4. Événementiel

| Forme                                                                 | Revenu [E]                                                                                                           | Effort                                                                                                                                              | Verdict                                           |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **Créature de finisher avec une course existante**                    | Faible en argent, forte en acquisition                                                                               | Faible : un code ou une mission géolocalisée le jour J                                                                                              | **Oui, dès le lancement**                         |
| **Course virtuelle payante** (inscription, médaille physique envoyée) | 10 à 20 € d'inscription, environ 4 à 7 € de médaille et d'envoi : marge de 5 à 10 € par coureur                      | Moyen : logistique d'envoi, sans sécurité routière                                                                                                  | **Meilleure piste de revenu événementiel**        |
| **Sortie RunMon gratuite et mensuelle** (run club)                    | Nul                                                                                                                  | Faible                                                                                                                                              | Oui : communauté et contenu                       |
| **Course RunMon physique et chronométrée**                            | 500 coureurs × 20 € = 10 000 € de recettes, mais une marge mince après chronométrage, secours, assurance et dossards | Élevé : déclaration en mairie ou en préfecture, assurance d'organisateur, contrôle santé des non-licenciés (Parcours Prévention Santé) [À vérifier] | Pas avant l'an 2, et avec un club co-organisateur |

**Point de vigilance pour la course virtuelle** : la médaille physique peut se vendre hors de l'achat
intégré, mais une récompense numérique débloquée dans l'app est soumise aux règles des stores [À vérifier].
La version simple : inscription vendue en achat intégré, médaille offerte.

## 5. Plans d'entraînement et préparation de course payants

**La concurrence est forte et installée** : Runna coûte environ 19,99 $ par mois, ou 149,99 $ par an en
offre groupée avec Strava [O, site Strava] ; Garmin Coach et Nike Run Club sont gratuits. L'audit
déconseille de devenir une app d'entraînement ([§ 3.2](audit-marketing-2026-11.md#32-ce-que-runmon-ne-doit-surtout-pas-reproduire)).

**L'angle qui reste ouvert : l'objectif de course gamifié.** Le coureur choisit une course (« 10 km de
Rouen, le 12 avril ») ; les missions hebdomadaires deviennent sa préparation, et sa créature atteint son
évolution finale le jour de la course. Personne ne fait ça, et c'est cohérent avec la promesse « tes
kilomètres font évoluer tes créatures ».

**Comment le faire bien** :

- **Dans RunMon+**, pas en offre séparée : c'est la raison de payer qui manque à l'abonnement.
- **Plans écrits par un coach diplômé** partenaire (piste 3), pour la crédibilité et la responsabilité
  en cas de blessure.
- **Réutiliser les missions** (ADR 0021) plutôt qu'un moteur d'entraînement. Le générateur de plan reste
  un nouveau système : **après la bêta**.

**Potentiel** [E] : si la préparation de course fait passer la conversion RunMon+ de 3 % à 5 %, l'ARPU
gagne environ 40 %. **Verdict : la piste de monétisation la plus cohérente avec le produit.**

## Synthèse

| Piste                            | Effet sur les joueurs | Effet sur le revenu par joueur | Coût pour un fondateur seul | Quand                       |
| -------------------------------- | --------------------- | ------------------------------ | --------------------------- | --------------------------- |
| **International**                | **Très fort**         | —                              | Moyen                       | Après une rétention prouvée |
| **Objectif de course (RunMon+)** | Moyen (rétention)     | **Fort**                       | Moyen                       | Après la bêta               |
| **Partenaires running**          | Fort (acquisition)    | Faible au début                | Faible                      | **Dès la bêta**             |
| **Course virtuelle payante**     | Moyen                 | Moyen, ponctuel                | Moyen                       | Après le lancement          |
| Place de marché de coachs        | Faible                | Faible avant une forte densité | Élevé, juridique            | Écartée                     |
| Course physique                  | Moyen                 | Faible (marge mince)           | Élevé                       | An 2, avec un club          |

## Tests à faire pendant la bêta (sans code, compatibles avec le gel)

1. **Entretiens** : « Prépares-tu une course cette année ? Avec quoi ? Paierais-tu pour que le jeu te
   prépare ? Combien ? »
2. **Partenaires** : obtenir une créature de finisher avec une course locale du printemps 2027 et une
   dotation d'un magasin.
3. **International** : page de liste d'attente en anglais et 100 € de Meta au Royaume-Uni.
4. **Coachs** : rencontrer deux coachs diplômés de Rouen ; leur proposer d'écrire un plan contre un
   partage de revenus, pas de les mettre en vente.
