import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.irfan.bayan',
  appName: 'Bayan',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
  plugins: {
    CapacitorUpdater: {
      // Manual, self-hosted OTA only (GitHub Releases). No Capgo Cloud account.
      autoUpdate: false,
    },
  },
};

export default config;
