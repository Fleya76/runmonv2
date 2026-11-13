import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthService } from './application/auth.service.js';
import { PasswordResetService } from './application/password-reset.service.js';
import { AuthRepository } from './infrastructure/auth.repository.js';
import { PasswordHasher } from './infrastructure/password-hasher.js';
import { AuthController } from './presentation/auth.controller.js';
import { AuthGuard } from './presentation/auth.guard.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordResetService,
    AuthRepository,
    PasswordHasher,
    // Appliquée à toutes les routes de l'application : protégé par défaut.
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AuthModule {}
