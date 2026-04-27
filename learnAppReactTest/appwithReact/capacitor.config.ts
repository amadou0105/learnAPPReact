import type { CapacitorConfig } from "@capacitor/cli";
import { KeyboardResize } from "@capacitor/keyboard";

const config: CapacitorConfig = {
  appId: "com.bahamadou.learnapp",
  appName: "Learn App",
  webDir: "dist",
  plugins: {
    Keyboard: {
      resize: KeyboardResize.None
    }
  },
  server: {
    androidScheme: "https"
  }
};

export default config;
