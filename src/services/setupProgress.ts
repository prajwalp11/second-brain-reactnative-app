import * as SecureStore from 'expo-secure-store';

/**
 * On-device flag: first-time setup was submitted and its areas may still be building on the server.
 * While set, opening the app goes to the building screen. Set before the request is sent (so a
 * kill mid-request is covered), cleared when setup finishes or on sign-out.
 */
const KEY = 'setupInProgress';

export async function markSetupStarted(): Promise<void> {
  await SecureStore.setItemAsync(KEY, '1').catch(() => {});
}

export async function clearSetupProgress(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY).catch(() => {});
}

export async function isSetupInProgress(): Promise<boolean> {
  return (await SecureStore.getItemAsync(KEY).catch(() => null)) === '1';
}
