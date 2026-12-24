import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.irfan.bayan',
  appName: 'Bayan',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
