/**
 * Constantes d'équilibrage. Toute modification qui change un résultat de jeu
 * (XP, stats, drops, combats) incrémente `RULES_VERSION` : la version est
 * stockée avec chaque activité et chaque combat pour pouvoir rejouer ou
 * expliquer un résultat passé avec les règles de l'époque.
 */
export const RULES_VERSION = 7;

export const RULES = {
  /** Niveau maximal d'une créature (specs 3.2). */
  maxLevel: 50,
  /** XP (mètres) pour passer du niveau n à n+1 : `xpBase × n^xpExponent`. */
  xpBase: 500,
  xpExponent: 1.25,
  /** Croissance des stats par niveau : `base × (1 + statGrowthPerLevel × (niveau − 1))`. */
  statGrowthPerLevel: 0.04,

  /** Plafond d'XP comptabilisée par joueur et par jour (anti-triche, specs 5.5). */
  dailyXpCapM: 60_000,
  /**
   * Part de l'XP d'une sortie de marche. Question ouverte des specs (100 % ou 70 %) :
   * 100 % par défaut, pour ne pas pénaliser le persona « débutant / marcheur ».
   */
  walkXpFactor: 1,
  /** Part de l'XP d'une sortie partagée entre les autres membres de l'équipe (specs 3.5). */
  teamShareFactor: 0.25,

  team: { max: 5 },
  reserve: { max: 30 },

  /**
   * Import d'une trace enregistrée ailleurs (GPX, ADR 0015). Elle compte pour l'XP,
   * les ressources et les rencontres, jamais pour la carte : un fichier se fabrique,
   * et la carte engage d'autres joueurs.
   */
  import: {
    /** Une trace plus ancienne n'est plus acceptée. */
    maxAgeDays: 30,
    /**
     * XP créditée au plus par jour pour les traces importées d'un fichier ou d'une
     * application de santé (règles v6) : un fichier se fabrique. Strava et l'app gardent
     * le plafond général.
     */
    dailyXpCapM: 30_000,
  },

  /** Sorties de groupe (ADR 0016) : même moment, même parcours. */
  group: {
    /** Recouvrement dans le temps, rapporté à la sortie la plus courte. */
    minTimeOverlap: 0.6,
    /** Part du parcours de chacun faite à côté de l'autre. */
    minSharedRoute: 0.6,
    radiusM: 60,
  },

  track: {
    /** Au-delà, un segment n'a pas été parcouru à pied (specs 5.5). */
    maxSpeedKmh: 25,
    /**
     * Allure soutenue (règles v6) : au-delà de 20 km/h de moyenne sur 5 min, ce n'est
     * plus de la course à pied (vélo sous le plafond de 25 km/h par segment). Seule
     * l'élite mondiale court plus vite : un compromis assumé.
     */
    sustainedMaxKmh: 20,
    sustainedWindowS: 300,
    /** Saut GPS : plus de `jumpDistanceM` en moins de `jumpWindowS` secondes. */
    jumpDistanceM: 100,
    jumpWindowS: 5,
    /** Points moins précis que cela ignorés (précision horizontale annoncée par le GPS). */
    maxAccuracyM: 50,
    /** Hystérésis du dénivelé : filtre le bruit de l'altitude GPS. */
    elevationHysteresisM: 3,
    /** Part de distance rejetée au-delà de laquelle l'activité entière est refusée (vélo, voiture). */
    maxRejectedShare: 0.5,
  },

  drop: {
    /** Distance minimale pour qu'une rencontre soit possible. */
    minDistanceM: 1_000,
    baseChance: 0.3,
    chancePerKm: 0.04,
    maxBaseChance: 0.9,
    /** +2 % par semaine de streak, plafonné à +20 % (specs 6.4). */
    streakBonusPerWeek: 0.02,
    maxStreakBonus: 0.2,
    /**
     * Une rencontre par tranche de 5 km, 3 au plus (ADR 0013) : une sortie longue
     * vaut plus qu'une courte. Les tirages supplémentaires ont la chance d'une sortie de 5 km.
     */
    extraRollEveryM: 5_000,
    maxPerRun: 3,
    /**
     * Première sortie acceptée du joueur (règles v6) : une rencontre commune garantie
     * dès cette distance, pour que le premier jour se termine par une capture.
     */
    firstRunMinDistanceM: 500,
  },

  /**
   * Essences (ADR 0013) : ressource de type gagnée en courant, qui peut remplacer
   * la condition de sortie d'une évolution (pour qu'un climat ou un lieu ne bloque
   * jamais une ligne). Comptées sur la distance créditée, donc plafonnées comme l'XP.
   */
  essences: {
    /** Par km crédité, pour chaque type activé par la sortie. */
    perKmPerCategory: 5,
    /**
     * Affinité (règles v6) : chaque km crédité donne aussi une Essence du type de la
     * créature active. Aucune évolution ne reste bloquée par le climat ou le milieu
     * (Feu sans chaleur, Plante sans sentier) : 40 km pour un premier stade.
     */
    affinityPerKm: 1,
    /** Coût d'une évolution sans sa condition de sortie : × le stade de départ (40, puis 80). */
    evolutionCostPerStage: 40,
  },

  /**
   * Bonus de repos (ADR 0013) : chaque jour sans sortie avant celle-ci ajoute de l'XP,
   * pour valoriser la récupération plutôt que l'excès.
   */
  /**
   * Semaine de repos (ADR 0035, règles v7) : une semaine sous 2 sorties ne casse
   * pas la série si une semaine de repos est en réserve. Elle se gagne toutes les
   * 4 semaines actives, une au plus en réserve : blessure, vacances, maladie.
   */
  streak: {
    restWeekEveryActiveWeeks: 4,
    maxRestWeeks: 1,
  },

  restBonus: {
    perDay: 0.15,
    maxDays: 2,
  },

  /** Foulées : monnaie du jeu (ADR 0014). La course en rapporte par km crédité. */
  foulees: {
    perKm: 10,
    /**
     * Boutique (règles v6) : prix d'une Essence. 40 Essences (premier stade) valent
     * 400 Foulées, soit 40 km courus ou une vingtaine de duels gagnés.
     */
    essencePrice: 10,
  },

  /**
   * XP « Partout » (ADR 0014) : gagnée sans courir (duels, missions), plafonnée par
   * jour à l'équivalent de 3 km. Un coureur régulier progresse environ deux fois plus vite.
   */
  homeXp: {
    dailyCap: 3_000,
  },

  /**
   * Pas quotidiens (ADR 0028, règles v5) : ils remplissent l'XP « Partout » sans en
   * relever le plafond, avec leur propre sous-plafond.
   */
  steps: {
    stepsPerXp: 5,
    /** XP accordée au plus par jour au titre des pas (10 000 pas). */
    dailyXpCap: 2_000,
    /** Une tranche horaire est ramenée à cette valeur (au-dessus d'une heure de course). */
    maxPerHour: 12_000,
  },

  /** Ligue de duels asynchrones (ADR 0014). */
  league: {
    /** Toutes les créatures d'un duel sont ramenées à ce niveau. */
    level: 40,
    /**
     * Duels égalisés (règles v6) : toutes les créatures partent du même total de stats
     * de base (celui d'un stade final commun) et d'un même budget de points
     * d'entraînement, réparti selon leur profil. Les km courus ne pèsent plus.
     */
    baseTotal: 390,
    trainingBudget: 40,
    teamSize: 3,
    /** Au-delà, les duels du jour ne comptent plus pour le classement ni les récompenses. */
    rankedPerDay: 5,
    /**
     * Revanche (ADR 0024) : le défenseur battu en duel classé peut attaquer son
     * attaquant une fois, pendant ce délai, sans entamer son quota du jour.
     */
    revengeWindowH: 24,
    startRating: 1_000,
    kFactor: 32,
    win: { foulees: 20, xp: 600 },
    loss: { foulees: 5, xp: 200 },
    /** Foulées du défenseur quand son équipe tient. */
    defenseWinFoulees: 5,
  },

  /** Saisons de ligue et légendaire de saison (ADR 0020). */
  season: {
    weeks: 8,
    /** Part de l'écart au classement de départ gardée d'une saison à l'autre. */
    ratingKept: 0.5,
    /** Foulées de fin de saison, par division atteinte. */
    rewards: { bronze: 100, silver: 250, gold: 500, platinum: 800, master: 1_200 },
    legendary: { perKm: 1, perWin: 2, target: 150 },
  },

  /** Équipes de joueurs et raid hebdomadaire (ADR 0019). */
  crew: {
    maxMembers: 30,
    /** Un membre exclu ne peut pas revenir dans l'équipe avant ce délai (ADR 0023). */
    exclusionDays: 7,
    raid: {
      hpPerMember: 50,
      minHp: 100,
      /** Dégâts au boss par km couru dans la semaine. */
      perKm: 10,
      /** Dégâts par duel ou assaut gagné dans la semaine. */
      perWin: 5,
      reward: { foulees: 150, essences: 20 },
    },
  },

  /** Missions quotidiennes (ADR 0014). */
  missions: {
    perDay: 3,
    reward: { foulees: 30, xp: 500 },
    rerollsPerDay: 1,
    /** Une mission reste réclamable ce nombre de jours (aujourd'hui compris). */
    keepDays: 2,
    /** Missions de la semaine (ADR 0021) : 4 par semaine, coffre à partir de 3 terminées. */
    weekly: { perWeek: 4, chestNeeds: 3, chestFoulees: 150 },
    /**
     * Missions de course à la mesure du joueur (règles v6) : un débutant ne se voit pas
     * demander 5 km, un marathonien pas 1 km. Mesuré sur les 4 semaines précédentes.
     */
    adaptive: {
      lookbackDays: 28,
      /** Sorties nécessaires pour connaître la distance habituelle d'une sortie. */
      minRuns: 3,
      /** Cible au plus 20 % au-dessus de la sortie habituelle (1 km toujours permis)… */
      maxStretch: 1.2,
      /** …et au moins 30 % de celle-ci, pour rester un objectif. */
      minShare: 0.3,
      /** Semaine : au plus 30 % au-dessus de la moyenne ; 10 km sans historique. */
      weeklyStretch: 1.3,
      weeklyDefaultLimitM: 10_000,
    },
  },

  /**
   * Passifs des rôles de combat (ADR 0018), appliqués aux combats en règles v4 et plus :
   * un combat plus ancien se rejoue sans eux.
   */
  roles: {
    sinceRulesVersion: 4,
    strikerBonus: 0.1,
    scoutBonus: 0.15,
    bulwarkReduction: 0.1,
    guardianReduction: 0.15,
  },

  /** Spécialité d'une créature : stat la plus entraînée, si elle domine (ADR 0018). */
  specialty: {
    minPoints: 10,
    minShare: 0.4,
  },

  /** Combat (specs 4). */
  battle: {
    maxTurns: 15,
    /** Aléa de dégâts : facteur uniforme dans [1 − x, 1 + x]. */
    damageSpread: 0.1,
    critChance: 0.1,
    critMultiplier: 1.5,
    /** Esquive : base + max(0, VIT cible − VIT attaquant) / diviseur (en points de %), plafonnée. */
    dodgeBase: 0.05,
    dodgeSpeedDivisor: 1_000,
    dodgeMax: 0.25,
    /** Souffle max : 3 + PV de base / 50, plafonné à 8. */
    breathBase: 3,
    breathPerBaseHp: 50,
    breathMax: 8,
    breathRegen: 1,
    /** Crans de stats : de −2 à +2, ±20 % par cran. */
    maxStage: 2,
    stageStep: 0.2,
    /** Triangle des postures : +10 % de dégâts pour la posture gagnante. */
    postureWinBonus: 0.1,
    /** Capacité de type disponible à partir de ce niveau. */
    typeMoveLevel: 10,
    /** Temps de réponse avant que l'IA joue à la place du joueur. */
    turnTimeoutS: 30,
    /** Inactivité au-delà de laquelle le combat se termine en combat rapide. */
    idleTimeoutS: 300,
  },

  /**
   * Capture d'une créature sauvage (specs 4.5) : chance de base selon la rareté,
   * multipliée par 1 + (1 − part de PV restants), soit ×2 sur une créature K.O.
   * Les valeurs de base ne sont pas fixées par les specs (voir ADR 0010).
   */
  capture: {
    baseChance: { common: 0.5, rare: 0.4, epic: 0.3, legendary: 0.2 },
  },

  /** Territoires et sièges (specs 5.1 et 5.2). */
  territory: {
    /** Résolution H3 des cellules : environ 0,1 km², un pâté de maisons. */
    h3Resolution: 9,
    /** Distance minimale parcourue dans une cellule pour la capturer. */
    minCellDistanceM: 150,
    /** Part des cellules d'une zone ennemie à traverser pour déclencher un siège. */
    siegeMinShare: 0.3,
    /** Délai pour jouer un siège ; au-delà, il se règle en combat rapide. */
    siegeWindowH: 24,
    /** Un siège par zone et par attaquant sur cette durée. */
    siegeCooldownH: 24,
    /** Bouclier après une défense réussie. */
    defenseShieldH: 6,
    /** Bouclier d'une zone nouvellement formée. */
    newZoneShieldH: 24,
    /** Une cellule non recourue depuis ce délai redevient neutre. */
    cellDecayDays: 30,
    /**
     * Garnison d'une zone (ADR 0017) : les assauts à distance l'entament, la course du
     * propriétaire la restaure. À 0, la zone se prend en la traversant, sans combat.
     */
    garrison: {
      max: 100,
      regenPerDay: 25,
      /** Points retirés par un assaut à distance gagné. */
      assaultDamage: 30,
      /** Ce qu'une zone peut perdre à distance par jour, tous attaquants confondus. */
      remoteDailyCap: 60,
      /** Assauts à distance par joueur et par jour. */
      assaultsPerDay: 3,
      /** Sans passage du propriétaire depuis ce délai, la garnison est plafonnée. */
      vulnerableAfterDays: 7,
      vulnerableShare: 0.5,
      win: { foulees: 10, xp: 300 },
      loss: { foulees: 0, xp: 100 },
    },
    /** Rente quotidienne : `rentPerSqrtCell × √cellules` Foulées. */
    rentPerSqrtCell: 10,
  },

  categories: {
    /** « Forte chaleur ». */
    heatMinTemperatureC: 28,
    /** « Vent fort ». */
    windMinKmh: 30,
    /** Sortie de nuit : de 21 h à 6 h, heure locale. */
    nightStartHour: 21,
    nightEndHour: 6,
    /** Terrain accidenté : D+ absolu, ou D+ par kilomètre. */
    roughMinElevationGainM: 150,
    roughMinElevationPerKm: 20,
    /** Endurance : sortie de plus de 15 km. */
    enduranceMinDistanceM: 15_000,
    /** Sortie « en ligne » : arrivée à au moins cette part de la distance du départ. */
    linearMinStartEndShare: 0.4,
  },
} as const;
