import { Module } from '@nestjs/common';
import { DatabaseModule } from './common/database/database.module.js';
import { LoggingModule } from './common/logging/logging.module.js';
import { MailModule } from './common/mail/mail.module.js';
import { PushModule } from './common/push/push.module.js';
import { SecurityModule } from './common/security/security.module.js';
import { ConfigModule } from './config/config.module.js';
import { ActivitiesModule } from './modules/activities/index.js';
import { AuthModule } from './modules/auth/index.js';
import { BattlesModule } from './modules/battles/index.js';
import { CreaturesModule } from './modules/creatures/index.js';
import { CrewsModule } from './modules/crews/index.js';
import { DocsModule } from './modules/docs/index.js';
import { EconomyModule } from './modules/economy/index.js';
import { HealthModule } from './modules/health/index.js';
import { LeagueModule } from './modules/league/index.js';
import { MissionsModule } from './modules/missions/index.js';
import { NotificationsModule } from './modules/notifications/index.js';
import { PlayerModule } from './modules/player/index.js';
import { ProjectsModule } from './modules/projects/index.js';
import { SeasonsModule } from './modules/seasons/index.js';
import { StepsModule } from './modules/steps/index.js';
import { StravaModule } from './modules/strava/index.js';
import { TerritoriesModule } from './modules/territories/index.js';

@Module({
  imports: [
    ConfigModule,
    LoggingModule,
    DatabaseModule,
    MailModule,
    PushModule,
    // Avant AuthModule : limitation de débit et version du client passent avant l'authentification.
    SecurityModule,
    AuthModule,
    HealthModule,
    DocsModule,
    ProjectsModule,
    CreaturesModule,
    ActivitiesModule,
    BattlesModule,
    TerritoriesModule,
    EconomyModule,
    LeagueModule,
    MissionsModule,
    CrewsModule,
    SeasonsModule,
    NotificationsModule,
    StravaModule,
    StepsModule,
    PlayerModule,
  ],
})
export class AppModule {}
