import { router } from 'expo-router';

import { EmptyState, PrimaryButton, Screen } from '../src/components/ui';

export default function NotFoundScreen() {
  return (
    <Screen>
      <EmptyState
        icon="compass-outline"
        title="המסך לא נמצא"
        message="הקישור הזה לא מוביל לשום מקום באפליקציה."
      />
      <PrimaryButton label="חזרה לבית" icon="home-outline" onPress={() => router.replace('/')} />
    </Screen>
  );
}
