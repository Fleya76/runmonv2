/**
 * Clés de cache des données de jeu, partagées entre features : une sortie
 * enregistrée change les créatures, le profil et les rencontres, qu'il faut
 * invalider sans importer les fichiers internes des autres features.
 */
export const gameKeys = {
  player: ['player'] as const,
  creatures: ['creatures'] as const,
  creatureLists: () => [...gameKeys.creatures, 'list'] as const,
  creature: (id: string) => [...gameKeys.creatures, 'detail', id] as const,
  /** Sous `creatures` : invalidé par les captures, évolutions et sorties (rencontres). */
  bestiary: () => [...gameKeys.creatures, 'bestiary'] as const,
  activities: ['activities'] as const,
  activityList: () => [...gameKeys.activities, 'list'] as const,
  activity: (id: string) => [...gameKeys.activities, 'detail', id] as const,
  drops: ['drops'] as const,
  battles: ['battles'] as const,
  battle: (id: string) => [...gameKeys.battles, id] as const,
  territory: ['territory'] as const,
  territoryCells: (box: string) => [...gameKeys.territory, 'cells', box] as const,
  zones: () => [...gameKeys.territory, 'zones'] as const,
  sieges: () => [...gameKeys.territory, 'sieges'] as const,
  assaults: () => [...gameKeys.territory, 'assaults'] as const,
  rent: () => [...gameKeys.territory, 'rent'] as const,
  missions: ['missions'] as const,
  league: ['league'] as const,
  leagueProfile: () => [...gameKeys.league, 'profile'] as const,
  duels: () => [...gameKeys.league, 'duels'] as const,
  season: ['season'] as const,
  crew: ['crew'] as const,
  myCrew: () => [...gameKeys.crew, 'mine'] as const,
  crewList: (search: string) => [...gameKeys.crew, 'list', search] as const,
  crewInvite: (code: string) => [...gameKeys.crew, 'invite', code] as const,
  strava: ['strava'] as const,
  notificationSettings: ['notification-settings'] as const,
};
