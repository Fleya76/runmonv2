import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false'])
  .optional()
  .transform((value) => (value === undefined ? undefined : value === 'true'));

/** `minLat,minLon,maxLat,maxLon` en rectangle valide, sinon `null`. */
function parseBox(value: string) {
  const parts = value.split(',').map((part) => Number(part.trim()));
  const [minLat, minLon, maxLat, maxLon] = parts;
  if (
    parts.length !== 4 ||
    minLat === undefined ||
    minLon === undefined ||
    maxLat === undefined ||
    maxLon === undefined ||
    parts.some((n) => !Number.isFinite(n))
  ) {
    return null;
  }
  const inRange = minLat >= -90 && maxLat <= 90 && minLon >= -180 && maxLon <= 180;
  if (!inRange || maxLat <= minLat || maxLon <= minLon) return null;
  return { minLat, minLon, maxLat, maxLon };
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']),
    PORT: z.coerce.number().int().positive().default(3000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** Documentation interactive sur /api/docs. Désactivée par défaut en production. */
    API_DOCS_ENABLED: booleanString,
    /** Origines autorisées (CORS, et contrôle d'origine des requêtes authentifiées par cookie). */
    CORS_ORIGINS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter((origin) => origin.length > 0),
      ),
    /** Nombre de proxys de confiance devant l'API (adresse IP réelle pour la limitation de débit). */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),

    /** URL de l'application web, pour les liens envoyés par e-mail. */
    WEB_APP_URL: z.url(),
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    /** Domaine parent du cookie quand web et API sont sur des sous-domaines distincts. */
    COOKIE_DOMAIN: z.string().min(1).optional(),
    /** Cookie `Secure`. Obligatoire hors développement et test. */
    COOKIE_SECURE: booleanString,
    /** Tentatives par minute et par IP sur les routes d'authentification. */
    AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(10),

    /** Version minimale des applications mobiles (x.y.z) ; en dessous, réponse 426. */
    MOBILE_MIN_VERSION: z
      .string()
      .regex(/^\d+\.\d+\.\d+$/)
      .optional(),

    /** Météo des sorties : Open-Meteo (gratuit, sans clé) ou aucune (tests, hors ligne). */
    WEATHER_PROVIDER: z.enum(['open-meteo', 'none']).default('open-meteo'),

    /**
     * Milieux traversés par les sorties : OpenStreetMap par Overpass, ou aucun. Coupé par
     * défaut : le service public est limité en débit, à activer avec une instance dédiée.
     */
    TERRAIN_PROVIDER: z.enum(['overpass', 'none']).default('none'),
    TERRAIN_OVERPASS_URL: z.url().default('https://overpass-api.de/api/interpreter'),

    /**
     * Zone pilote de la bêta (stratégie § 6, règle 4), `minLat,minLon,maxLat,maxLon` :
     * hors d'elle, les sorties ne prennent pas de cellule et la carte reste vide.
     * Absente ou vide : territoires partout.
     */
    TERRITORY_PILOT_AREA: z
      .string()
      .optional()
      .transform((value, ctx) => {
        if (value === undefined || value.trim() === '') return null;
        const area = parseBox(value);
        if (!area) {
          ctx.addIssue({
            code: 'custom',
            message: 'attendu « minLat,minLon,maxLat,maxLon », bornes croissantes',
          });
          return z.NEVER;
        }
        return area;
      }),

    MAIL_TRANSPORT: z.enum(['smtp', 'log', 'memory']).default('log'),
    SMTP_URL: z.url({ protocol: /^smtps?$/ }).optional(),
    MAIL_FROM: z.string().min(3).default('RunMon <no-reply@localhost>'),

    /** Notifications push (ADR 0022) : service d'Expo, logs (développement) ou mémoire (tests). */
    PUSH_TRANSPORT: z.enum(['expo', 'log', 'memory']).default('log'),
    /** Jeton d'accès Expo, si la « sécurité renforcée des notifications » est activée. */
    EXPO_ACCESS_TOKEN: z.string().min(1).optional(),
    /** Intervalle d'envoi de la file des notifications ; 0 le coupe (tests). */
    PUSH_DISPATCH_INTERVAL_MS: z.coerce.number().int().min(0).default(10_000),
    /** Intervalle du tour des rappels (série en danger, créature reposée, ADR 0033) ; 0 le coupe. */
    REMINDER_INTERVAL_MS: z.coerce.number().int().min(0).default(1_800_000),

    /**
     * URL publique de l'API (sans `/api/v1`), vue par Strava et par le navigateur du
     * téléphone : adresse de retour OAuth et des webhooks.
     */
    API_PUBLIC_URL: z.url().optional(),
    /** Application Strava (ADR 0026). Sans identifiant ni secret, l'import Strava est coupé. */
    STRAVA_CLIENT_ID: z.string().regex(/^\d+$/).optional(),
    STRAVA_CLIENT_SECRET: z.string().min(1).optional(),
    /** Clé AES-256 (32 octets en base64) qui chiffre les jetons Strava en base. */
    STRAVA_TOKEN_KEY: z
      .string()
      .refine((value) => Buffer.from(value, 'base64').length === 32, '32 octets en base64')
      .optional(),
    /** `memory` : faux Strava, pour les tests ; interdit en staging et production. */
    STRAVA_TRANSPORT: z.enum(['http', 'memory']).default('http'),
    /** Jeton choisi à la création de l'abonnement aux webhooks Strava. */
    STRAVA_WEBHOOK_VERIFY_TOKEN: z.string().min(8).optional(),
    /** Identifiant de l'abonnement : les évènements d'un autre abonnement sont ignorés. */
    STRAVA_WEBHOOK_SUBSCRIPTION_ID: z.coerce.number().int().positive().optional(),
    /** Préfixes des adresses de retour vers l'app après l'autorisation, séparés par des virgules. */
    STRAVA_RETURN_URL_PREFIXES: z
      .string()
      .default('runmon://')
      .transform((value) =>
        value
          .split(',')
          .map((prefix) => prefix.trim())
          .filter((prefix) => prefix.length > 0),
      ),
    /** Intervalle de traitement de la file d'import Strava ; 0 la coupe (tests). */
    STRAVA_IMPORT_INTERVAL_MS: z.coerce.number().int().min(0).default(15_000),
  })
  .superRefine((env, ctx) => {
    const deployed = env.NODE_ENV === 'staging' || env.NODE_ENV === 'production';
    if (deployed && env.MAIL_TRANSPORT !== 'smtp') {
      ctx.addIssue({
        code: 'custom',
        path: ['MAIL_TRANSPORT'],
        message: 'doit valoir "smtp" en staging et production',
      });
    }
    if (deployed && env.PUSH_TRANSPORT !== 'expo') {
      ctx.addIssue({
        code: 'custom',
        path: ['PUSH_TRANSPORT'],
        message: 'doit valoir "expo" en staging et production',
      });
    }
    if (Boolean(env.STRAVA_CLIENT_ID) !== Boolean(env.STRAVA_CLIENT_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['STRAVA_CLIENT_SECRET'],
        message: 'STRAVA_CLIENT_ID et STRAVA_CLIENT_SECRET vont ensemble',
      });
    }
    if (env.STRAVA_CLIENT_ID) {
      for (const key of ['STRAVA_TOKEN_KEY', 'API_PUBLIC_URL'] as const) {
        if (!env[key]) {
          ctx.addIssue({ code: 'custom', path: [key], message: 'requis avec Strava' });
        }
      }
    }
    if (deployed && env.STRAVA_TRANSPORT !== 'http') {
      ctx.addIssue({
        code: 'custom',
        path: ['STRAVA_TRANSPORT'],
        message: 'doit valoir "http" en staging et production',
      });
    }
    if (env.MAIL_TRANSPORT === 'smtp' && !env.SMTP_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['SMTP_URL'],
        message: 'requis avec MAIL_TRANSPORT=smtp',
      });
    }
    if (deployed && env.COOKIE_SECURE === false) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'ne peut pas être désactivé en staging et production',
      });
    }
  });

type ParsedEnv = z.infer<typeof envSchema>;

export type Env = Omit<ParsedEnv, 'API_DOCS_ENABLED' | 'COOKIE_SECURE'> & {
  API_DOCS_ENABLED: boolean;
  COOKIE_SECURE: boolean;
};

/**
 * Valide les variables d'environnement au démarrage : une configuration
 * invalide arrête le processus immédiatement plutôt qu'à la première requête.
 * Le message liste les variables fautives, jamais leurs valeurs.
 */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Configuration invalide :\n${problems}`);
  }
  const env = result.data;
  const local = env.NODE_ENV === 'development' || env.NODE_ENV === 'test';
  return {
    ...env,
    API_DOCS_ENABLED: env.API_DOCS_ENABLED ?? env.NODE_ENV !== 'production',
    COOKIE_SECURE: env.COOKIE_SECURE ?? !local,
  };
}

/** Jeton d'injection Nest pour la configuration validée. */
export const ENV = Symbol('ENV');
