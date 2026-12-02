import { useNextRunStake } from '@/features/camp';
import { RunRecorder } from '@/features/run';

/**
 * L'enregistreur compose son écran : ses commandes sont ancrées en bas (`Screen` `footer`).
 * L'enjeu de la sortie vient du Camp, qui dépend déjà de `run` : la route les assemble.
 */
export default function RunScreen() {
  const stake = useNextRunStake();
  return <RunRecorder stake={stake} />;
}
