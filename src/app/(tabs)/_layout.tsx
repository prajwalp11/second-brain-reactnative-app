import { Tabs } from 'expo-router';
import { TabBar } from '@/components/glass';

/** Same five tabs and routes as before; only the bar is replaced with the floating glass TabBar. */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        // Transparent so the root aurora shows through; lazy (the default) keeps unvisited tabs unmounted.
        sceneStyle: { backgroundColor: 'transparent' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="domains" options={{ title: 'Domains' }} />
      <Tabs.Screen name="log" options={{ title: 'Log' }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
      <Tabs.Screen name="ai" options={{ title: 'AI' }} />
    </Tabs>
  );
}
