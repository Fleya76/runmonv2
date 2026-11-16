import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { useRefreshAfterStrava } from '@/features/strava';

/**
 * Lien profond de retour de Strava (`runmon://strava?status=…`). D'ordinaire, le
 * navigateur d'autorisation le capte ; si le système l'ouvre comme un lien de
 * l'app, on rafraîchit l'état et on revient aux sorties.
 */
export default function StravaReturnScreen() {
  const refresh = useRefreshAfterStrava();
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return <Redirect href="/activities" />;
}
