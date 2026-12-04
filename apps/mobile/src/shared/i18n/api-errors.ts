import { RULES } from '@runmon/game-core';
import type { Locale } from './locale';

/**
 * Messages des erreurs métier de l'API, par code (jamais d'après le texte du serveur).
 * En français, le message du serveur est déjà le bon : il précise les chiffres (coût
 * en Essences, raison d'une évolution refusée). En anglais et en espagnol, ce
 * dictionnaire le remplace ; un code absent donne le message générique.
 */
type TranslatedCode =
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_ALREADY_REGISTERED'
  | 'INVALID_RESET_TOKEN'
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'CLIENT_UPGRADE_REQUIRED'
  | 'ACTIVITY_NOT_FOUND'
  | 'ACTIVITY_IMPORT_OUT_OF_RANGE'
  | 'DROP_NOT_FOUND'
  | 'DROP_ALREADY_RESOLVED'
  | 'DROP_NOT_CAPTURED'
  | 'BATTLE_NOT_FOUND'
  | 'BATTLE_STEP_MISMATCH'
  | 'BATTLE_NO_ACTIVE_CREATURE'
  | 'BATTLE_ENDED'
  | 'CREATURE_NOT_FOUND'
  | 'CREATURE_TEAM_FULL'
  | 'CREATURE_RESERVE_FULL'
  | 'CREATURE_ACTIVE_IN_RESERVE'
  | 'CREATURE_NOT_IN_TEAM'
  | 'CREATURE_CANNOT_EVOLVE'
  | 'CREATURE_NOT_ENOUGH_ESSENCES'
  | 'PLAYER_ALREADY_ONBOARDED'
  | 'PLAYER_NOT_ONBOARDED'
  | 'CREW_NOT_FOUND'
  | 'CREW_NAME_TAKEN'
  | 'CREW_ALREADY_MEMBER'
  | 'CREW_FULL'
  | 'CREW_NOT_MEMBER'
  | 'CREW_RAID_NOT_DONE'
  | 'CREW_NOT_OWNER'
  | 'CREW_MEMBER_NOT_FOUND'
  | 'CREW_CANNOT_EXCLUDE_SELF'
  | 'CREW_EXCLUDED'
  | 'CREW_INVITE_NOT_FOUND'
  | 'LEAGUE_NO_OPPONENT'
  | 'LEAGUE_INVALID_TEAM'
  | 'LEAGUE_INVALID_OPPONENT'
  | 'LEAGUE_DUEL_NOT_FOUND'
  | 'LEAGUE_REVENGE_UNAVAILABLE'
  | 'MISSION_NOT_FOUND'
  | 'MISSION_NOT_COMPLETED'
  | 'MISSION_ALREADY_CLAIMED'
  | 'MISSION_CANNOT_REROLL'
  | 'SEASON_LEGENDARY_NOT_READY'
  | 'SEASON_LEGENDARY_ALREADY_CLAIMED'
  | 'SEASON_NO_REWARD'
  | 'SHOP_NOT_ENOUGH_FOULEES'
  | 'STEPS_DISABLED'
  | 'STRAVA_UNAVAILABLE'
  | 'STRAVA_INVALID_RETURN_URL'
  | 'STRAVA_NOT_CONNECTED'
  | 'ZONE_NOT_FOUND'
  | 'SIEGE_NOT_FOUND'
  | 'TERRITORY_AREA_TOO_LARGE'
  | 'ZONE_SHIELDED'
  | 'ZONE_UNDEFENDED'
  | 'ZONE_GARRISON_DOWN'
  | 'ASSAULT_QUOTA_REACHED'
  | 'ASSAULT_ALREADY_DONE';

const importDays = RULES.import.maxAgeDays;
const exclusionDays = RULES.crew.exclusionDays;
const assaultsPerDay = RULES.territory.garrison.assaultsPerDay;

const MESSAGES: Record<Exclude<Locale, 'fr'>, Record<TranslatedCode, string>> = {
  en: {
    INVALID_CREDENTIALS: 'Incorrect email or password.',
    EMAIL_ALREADY_REGISTERED: 'An account already exists with this email.',
    INVALID_RESET_TOKEN: 'This reset link is invalid or has expired.',
    VALIDATION_FAILED: 'The request is invalid.',
    UNAUTHENTICATED: 'Your session has expired. Sign in again.',
    FORBIDDEN: 'You can’t do that.',
    NOT_FOUND: 'Not found.',
    CONFLICT: 'This action is no longer possible.',
    CLIENT_UPGRADE_REQUIRED: 'This version of the app is no longer supported. Please update it.',
    ACTIVITY_NOT_FOUND: 'Run not found.',
    ACTIVITY_IMPORT_OUT_OF_RANGE: `Only runs from the last ${importDays} days are accepted: check the phone’s date and time.`,
    DROP_NOT_FOUND: 'Encounter not found.',
    DROP_ALREADY_RESOLVED: 'This encounter is already settled.',
    DROP_NOT_CAPTURED: 'Fight and capture this creature before keeping it.',
    BATTLE_NOT_FOUND: 'Battle not found.',
    BATTLE_STEP_MISMATCH: 'The battle has moved on: reload it before playing.',
    BATTLE_NO_ACTIVE_CREATURE: 'Pick an active creature to fight.',
    BATTLE_ENDED: 'This battle is over.',
    CREATURE_NOT_FOUND: 'Creature not found.',
    CREATURE_TEAM_FULL: `Your team is full (${RULES.team.max}).`,
    CREATURE_RESERVE_FULL: `Your reserve is full (${RULES.reserve.max}).`,
    CREATURE_ACTIVE_IN_RESERVE:
      'Make another creature active before sending this one to the reserve.',
    CREATURE_NOT_IN_TEAM: 'Only a team creature can be active.',
    CREATURE_CANNOT_EVOLVE: 'This creature can’t evolve yet.',
    CREATURE_NOT_ENOUGH_ESSENCES: 'Not enough Essences to evolve without the run condition.',
    PLAYER_ALREADY_ONBOARDED: 'You’ve already chosen your starter.',
    PLAYER_NOT_ONBOARDED: 'Choose your starter first.',
    CREW_NOT_FOUND: 'No crew matches this code: check it with your club.',
    CREW_NAME_TAKEN: 'This crew name is already taken.',
    CREW_ALREADY_MEMBER: 'You’re already in a crew: leave it first.',
    CREW_FULL: 'This crew is full.',
    CREW_NOT_MEMBER: 'You’re not in a crew.',
    CREW_RAID_NOT_DONE: 'The weekly boss hasn’t been defeated yet.',
    CREW_NOT_OWNER: 'Only the crew leader can remove a member.',
    CREW_MEMBER_NOT_FOUND: 'This player isn’t in the crew.',
    CREW_CANNOT_EXCLUDE_SELF: 'You can’t remove yourself: leave the crew instead.',
    CREW_EXCLUDED: `You were removed from this crew: you can rejoin it after ${exclusionDays} days.`,
    CREW_INVITE_NOT_FOUND: 'This invitation is invalid or has expired.',
    LEAGUE_NO_OPPONENT: 'No opponent right now: come back a little later.',
    LEAGUE_INVALID_TEAM: 'Pick one to three of your creatures, with no duplicates.',
    LEAGUE_INVALID_OPPONENT: 'You can only challenge another member of your crew.',
    LEAGUE_DUEL_NOT_FOUND: 'Duel not found.',
    LEAGUE_REVENGE_UNAVAILABLE: 'No rematch available for this duel.',
    MISSION_NOT_FOUND: 'Mission not found.',
    MISSION_NOT_COMPLETED: 'This mission isn’t finished yet.',
    MISSION_ALREADY_CLAIMED: 'Reward already claimed.',
    MISSION_CANNOT_REROLL: 'Only a daily mission can be replaced.',
    SEASON_LEGENDARY_NOT_READY: 'The legendary quest isn’t finished.',
    SEASON_LEGENDARY_ALREADY_CLAIMED: 'You’ve already received this season’s legendary.',
    SEASON_NO_REWARD: 'No finished season to reward yet.',
    SHOP_NOT_ENOUGH_FOULEES: 'Not enough Strides for this purchase.',
    STEPS_DISABLED: 'Steps aren’t enabled.',
    STRAVA_UNAVAILABLE: 'Strava isn’t responding right now. Try again later.',
    STRAVA_INVALID_RETURN_URL: 'Return address to the app refused.',
    STRAVA_NOT_CONNECTED: 'No Strava account is linked.',
    ZONE_NOT_FOUND: 'Zone not found.',
    SIEGE_NOT_FOUND: 'Siege not found.',
    TERRITORY_AREA_TOO_LARGE: 'Map area too large: zoom in to see territories.',
    ZONE_SHIELDED: 'This zone is protected by a shield.',
    ZONE_UNDEFENDED: 'This zone has no defender: run through it to take it.',
    ZONE_GARRISON_DOWN:
      'The garrison has already fallen: all that’s left is to run through the zone.',
    ASSAULT_QUOTA_REACHED: `You’ve already launched ${assaultsPerDay} assaults today.`,
    ASSAULT_ALREADY_DONE: 'You’ve already attacked this zone today.',
  },
  es: {
    INVALID_CREDENTIALS: 'Correo o contraseña incorrectos.',
    EMAIL_ALREADY_REGISTERED: 'Ya existe una cuenta con este correo.',
    INVALID_RESET_TOKEN: 'Este enlace de restablecimiento no es válido o ha caducado.',
    VALIDATION_FAILED: 'La solicitud no es válida.',
    UNAUTHENTICATED: 'Tu sesión ha caducado. Vuelve a iniciar sesión.',
    FORBIDDEN: 'No puedes hacer esto.',
    NOT_FOUND: 'No encontrado.',
    CONFLICT: 'Esta acción ya no es posible.',
    CLIENT_UPGRADE_REQUIRED: 'Esta versión de la aplicación ya no es compatible. Actualízala.',
    ACTIVITY_NOT_FOUND: 'Salida no encontrada.',
    ACTIVITY_IMPORT_OUT_OF_RANGE: `Solo se aceptan salidas de los últimos ${importDays} días: comprueba la fecha y la hora del teléfono.`,
    DROP_NOT_FOUND: 'Encuentro no encontrado.',
    DROP_ALREADY_RESOLVED: 'Este encuentro ya está resuelto.',
    DROP_NOT_CAPTURED: 'Enfréntate a esta criatura y captúrala antes de quedártela.',
    BATTLE_NOT_FOUND: 'Combate no encontrado.',
    BATTLE_STEP_MISMATCH: 'El combate ha avanzado: recárgalo antes de jugar.',
    BATTLE_NO_ACTIVE_CREATURE: 'Elige una criatura activa para combatir.',
    BATTLE_ENDED: 'Este combate ha terminado.',
    CREATURE_NOT_FOUND: 'Criatura no encontrada.',
    CREATURE_TEAM_FULL: `Tu equipo está completo (${RULES.team.max}).`,
    CREATURE_RESERVE_FULL: `Tu reserva está llena (${RULES.reserve.max}).`,
    CREATURE_ACTIVE_IN_RESERVE: 'Activa otra criatura antes de enviar esta a la reserva.',
    CREATURE_NOT_IN_TEAM: 'Solo una criatura del equipo puede estar activa.',
    CREATURE_CANNOT_EVOLVE: 'Esta criatura aún no puede evolucionar.',
    CREATURE_NOT_ENOUGH_ESSENCES:
      'No tienes suficientes Esencias para evolucionar sin la condición de carrera.',
    PLAYER_ALREADY_ONBOARDED: 'Ya has elegido tu inicial.',
    PLAYER_NOT_ONBOARDED: 'Primero elige tu inicial.',
    CREW_NOT_FOUND: 'Ningún grupo con este código: compruébalo con tu club.',
    CREW_NAME_TAKEN: 'Este nombre de grupo ya está en uso.',
    CREW_ALREADY_MEMBER: 'Ya estás en un grupo: sal de él primero.',
    CREW_FULL: 'Este grupo está completo.',
    CREW_NOT_MEMBER: 'No estás en ningún grupo.',
    CREW_RAID_NOT_DONE: 'El jefe de la semana aún no ha sido derrotado.',
    CREW_NOT_OWNER: 'Solo el responsable del grupo puede expulsar a un miembro.',
    CREW_MEMBER_NOT_FOUND: 'Este jugador no está en el grupo.',
    CREW_CANNOT_EXCLUDE_SELF: 'No puedes expulsarte: sal del grupo.',
    CREW_EXCLUDED: `Te han expulsado de este grupo: podrás volver a unirte dentro de ${exclusionDays} días.`,
    CREW_INVITE_NOT_FOUND: 'Esta invitación no es válida o ha caducado.',
    LEAGUE_NO_OPPONENT: 'No hay rival por ahora: vuelve un poco más tarde.',
    LEAGUE_INVALID_TEAM: 'Elige de una a tres de tus criaturas, sin repetir.',
    LEAGUE_INVALID_OPPONENT: 'Solo puedes desafiar a otro miembro de tu grupo.',
    LEAGUE_DUEL_NOT_FOUND: 'Duelo no encontrado.',
    LEAGUE_REVENGE_UNAVAILABLE: 'No hay revancha posible en este duelo.',
    MISSION_NOT_FOUND: 'Misión no encontrada.',
    MISSION_NOT_COMPLETED: 'Esta misión aún no está terminada.',
    MISSION_ALREADY_CLAIMED: 'Recompensa ya reclamada.',
    MISSION_CANNOT_REROLL: 'Solo se puede sustituir una misión del día.',
    SEASON_LEGENDARY_NOT_READY: 'La búsqueda del legendario no ha terminado.',
    SEASON_LEGENDARY_ALREADY_CLAIMED: 'Ya has recibido el legendario de esta temporada.',
    SEASON_NO_REWARD: 'Aún no hay ninguna temporada terminada que recompensar.',
    SHOP_NOT_ENOUGH_FOULEES: 'No tienes suficientes Zancadas para esta compra.',
    STEPS_DISABLED: 'Los pasos no están activados.',
    STRAVA_UNAVAILABLE: 'Strava no responde en este momento. Inténtalo más tarde.',
    STRAVA_INVALID_RETURN_URL: 'Dirección de retorno a la aplicación rechazada.',
    STRAVA_NOT_CONNECTED: 'No hay ninguna cuenta de Strava vinculada.',
    ZONE_NOT_FOUND: 'Zona no encontrada.',
    SIEGE_NOT_FOUND: 'Asedio no encontrado.',
    TERRITORY_AREA_TOO_LARGE:
      'Zona del mapa demasiado grande: acerca el mapa para ver los territorios.',
    ZONE_SHIELDED: 'Esta zona está protegida por un escudo.',
    ZONE_UNDEFENDED: 'Esta zona no tiene defensor: atraviésala corriendo para tomarla.',
    ZONE_GARRISON_DOWN: 'La guarnición ya ha caído: solo queda atravesar la zona corriendo.',
    ASSAULT_QUOTA_REACHED: `Ya has lanzado ${assaultsPerDay} asaltos hoy.`,
    ASSAULT_ALREADY_DONE: 'Ya has atacado esta zona hoy.',
  },
};

/** Message traduit d'un code d'erreur de l'API, ou `null` (français, code inconnu). */
export function apiErrorMessage(code: string, locale: Locale): string | null {
  if (locale === 'fr') return null;
  const messages: Record<string, string> = MESSAGES[locale];
  return messages[code] ?? null;
}
