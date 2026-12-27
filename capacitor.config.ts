import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'tw.cwa.thingspeak.monitor',
  appName: '溫溼度資訊監測平台',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
