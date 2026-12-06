import { theme } from 'antd';

// Design tokens for the compact UI (docs/wireframes/README.md, "Tokens").
// Grayscale by default, one accent for the next action, colour only where it carries meaning.
export const FONT_FAMILY = "Inter, 'Segoe UI', system-ui, -apple-system, sans-serif";

// compactAlgorithm always takes fontSizeSM as the base size, which turns 13px text into 10px.
// Run after it, this puts back the default font sizes and line heights for the seed fontSize,
// so controls and spacing stay compact while text stays at 13px.
const keepFontSizes = ( seedToken, mapToken ) => {
  const regular = theme.defaultAlgorithm( seedToken );
  const fontTokens = Object.entries( regular ).filter( ( [ key ] ) => /^(fontSize|lineHeight|fontHeight)/.test( key ) );
  return { ...mapToken, ...Object.fromEntries( fontTokens ) };
};

export const appTheme = {
  algorithm: [ theme.compactAlgorithm, keepFontSizes ],
  token: {
    colorPrimary: '#2563eb',
    colorText: '#18181b',
    colorTextSecondary: '#71717a',
    colorTextTertiary: '#a1a1aa',
    colorBorder: '#e4e4e7',
    colorBorderSecondary: '#e4e4e7',
    colorBgLayout: '#ffffff',
    colorSuccess: '#16a34a',
    colorWarning: '#d97706',
    colorError: '#dc2626',
    borderRadius: 6,
    fontSize: 13,
    fontFamily: FONT_FAMILY,
  },
  components: {
    Layout: {
      headerHeight: 44,
      headerPadding: '0 20px',
      headerBg: '#ffffff',
      siderBg: '#fafafa',
      bodyBg: '#ffffff',
    },
    Menu: {
      itemHeight: 30,
      itemBorderRadius: 6,
      itemMarginInline: 8,
      itemBg: 'transparent',
      itemColor: '#3f3f46',
      itemHoverBg: '#f4f4f5',
      itemSelectedBg: '#ffffff',
      itemSelectedColor: '#18181b',
      groupTitleColor: '#a1a1aa',
      groupTitleFontSize: 11,
      iconSize: 15,
      collapsedIconSize: 16,
      collapsedWidth: 56,
    },
    // size="small" tables: 7px block padding gives 36px rows (13px text, 21px line box, 1px border)
    Table: {
      headerBg: '#fafafa',
      headerColor: '#71717a',
      headerSplitColor: 'transparent',
      cellPaddingBlockSM: 7,
      cellPaddingInlineSM: 12,
      rowHoverBg: '#fafafa',
      footerBg: '#fafafa',
      headerSortActiveBg: '#f4f4f5',
      headerSortHoverBg: '#f4f4f5',
      bodySortBg: '#ffffff',
    },
    Segmented: {
      itemSelectedColor: '#18181b',
    },
  },
};
