import { Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAuth, useCurrentUser } from '@/features/auth';
import { ProjectList } from '@/features/projects';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';

export default function HomeScreen() {
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const [pending, setPending] = useState(false);

  return (
    <>
      <Stack.Screen options={{ title: 'Projets' }} />
      <ProjectList
        header={
          <View className="gap-3">
            <Text variant="h1">{`Bonjour ${user.displayName}`}</Text>
            <Button
              variant="outline"
              pending={pending}
              onPress={() => {
                setPending(true);
                void signOut();
              }}
            >
              <Text>Se déconnecter</Text>
            </Button>
          </View>
        }
      />
    </>
  );
}
