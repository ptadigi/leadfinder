import type { ThemeConfig } from 'antd';
import { theme } from 'antd';

const commonTokens = {
  colorPrimary: '#E53935',
  colorLink: '#E53935',
  borderRadius: 8,
  fontFamily: "'Inter', 'Roboto', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
};

export const darkTheme: ThemeConfig = {
  algorithm: theme.darkAlgorithm,
  token: {
    ...commonTokens,
    colorBgContainer: '#141414',
    colorBgElevated: '#1F1F1F',
    colorBgLayout: '#0A0A0A',
    colorBorder: '#2A2A2A',
    colorBorderSecondary: '#1F1F1F',
    colorText: '#E0E0E0',
    colorTextSecondary: '#9E9E9E',
    colorBgSpotlight: '#0F0F0F',
  },
  components: {
    Layout: {
      siderBg: '#0F0F0F',
      headerBg: '#0F0F0F',
      bodyBg: '#0A0A0A',
    },
    Menu: {
      darkItemBg: '#0F0F0F',
      darkItemSelectedBg: '#2C0D0D',
      darkItemHoverBg: '#1A1A1A',
      darkItemSelectedColor: '#E53935',
    },
    Card: {
      colorBgContainer: '#141414',
      colorBorderSecondary: '#2A2A2A',
    },
    Table: {
      colorBgContainer: '#141414',
      headerBg: '#1A1A1A',
      rowHoverBg: '#1A1A1A',
    },
    Input: {
      colorBgContainer: '#1A1A1A',
      colorBorder: '#2A2A2A',
    },
    Select: {
      colorBgContainer: '#1A1A1A',
      colorBorder: '#2A2A2A',
    },
    Modal: {
      contentBg: '#1F1F1F',
      headerBg: '#1F1F1F',
    },
  },
};

export const lightTheme: ThemeConfig = {
  algorithm: theme.defaultAlgorithm,
  token: {
    ...commonTokens,
    colorBgContainer: '#FFFFFF',
    colorBgElevated: '#FFFFFF',
    colorBgLayout: '#F5F5F5',
    colorBorder: '#E8E8E8',
    colorBorderSecondary: '#F0F0F0',
    colorText: '#1A1A1A',
    colorTextSecondary: '#666666',
  },
  components: {
    Layout: {
      siderBg: '#FFFFFF',
      headerBg: '#FFFFFF',
      bodyBg: '#F5F5F5',
    },
    Menu: {
      itemSelectedBg: '#FFF1F0',
      itemSelectedColor: '#E53935',
      itemHoverBg: '#FFF1F0',
    },
    Card: {
      colorBgContainer: '#FFFFFF',
    },
    Table: {
      headerBg: '#FAFAFA',
      rowHoverBg: '#FFF1F0',
    },
  },
};
