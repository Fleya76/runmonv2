export { BattlesModule } from './battles.module.js';
export {
  type BattleFinishedHandler,
  BattlesService,
  type BattleView,
} from './application/battles.service.js';
export { battleRewardKey } from './domain/battle-session.js';
export type { BattleRecord } from './infrastructure/battles.repository.js';
export { toBattleDto } from './presentation/battle.mapper.js';
