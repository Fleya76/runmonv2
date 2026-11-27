export { AuthModule } from './auth.module.js';
export { AuthService } from './application/auth.service.js';
export type { AuthenticatedSession } from './application/auth.service.js';
export { CurrentUser, Public } from './presentation/auth.decorators.js';
export type { UserRecord as AuthenticatedUser } from './infrastructure/auth.repository.js';
