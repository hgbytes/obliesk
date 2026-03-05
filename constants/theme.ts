/**
 * Minimal black & white theme for Obliesk.
 */

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    textSecondary: '#666666',
    background: '#FFFFFF',
    surface: '#F5F5F5',
    border: '#E0E0E0',
    tint: '#000000',
    icon: '#666666',
    tabIconDefault: '#999999',
    tabIconSelected: '#000000',
    // status
    red: '#D32F2F',
    yellow: '#F9A825',
    green: '#388E3C',
    blue: '#1976D2',
    white: '#FFFFFF',
  },
  dark: {
    text: '#FFFFFF',
    textSecondary: '#999999',
    background: '#000000',
    surface: '#111111',
    border: '#222222',
    tint: '#FFFFFF',
    icon: '#999999',
    tabIconDefault: '#666666',
    tabIconSelected: '#FFFFFF',
    // status
    red: '#EF5350',
    yellow: '#FFEE58',
    green: '#66BB6A',
    blue: '#42A5F5',
    white: '#FFFFFF',
  },
};

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
