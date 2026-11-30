# Mantine theme

Use this file as `src/theme.ts`. It is generated from `tokens.json`: when a token changes, change it here too. Every scale is a 10-shade `MantineColorsTuple` (index 0 lightest, 9 darkest); semantic tokens are exposed as `--haws-<token>` CSS variables through the resolver, light and dark.

```ts
import {
  createTheme, rem, type MantineColorsTuple, type CSSVariablesResolver,
} from '@mantine/core';

const petrol: MantineColorsTuple = [
  '#eef7fe', '#d9edfb', '#b5daf3', '#87c1e7', '#58a4d4', '#2b87bb', '#046fa0', '#025a83', '#024667', '#01334c',
];
const gray: MantineColorsTuple = [
  '#f8fafc', '#edf3fa', '#e0e7ee', '#d0d7de', '#b8bec5', '#878d93', '#6f757b', '#565b61', '#3b4046', '#1f2329',
];
const dark: MantineColorsTuple = [
  '#e2e9f0', '#c2c8cf', '#9fa5ac', '#757b81', '#484e54', '#32373d', '#262b30', '#1c2126', '#14191e', '#0d1116',
];
const green: MantineColorsTuple = [
  '#edf9f4', '#d7f0e6', '#b3e0cd', '#82cbaf', '#4cb18e', '#039571', '#017a5c', '#05634a', '#034d39', '#033829',
];
const yellow: MantineColorsTuple = [
  '#fff6ea', '#ffe9cd', '#fed59c', '#ffbf61', '#f9ac22', '#e79d01', '#cb8900', '#9c6900', '#7a5104', '#5e3e01',
];
const red: MantineColorsTuple = [
  '#fef3f1', '#fee2de', '#ffc3bc', '#fe998e', '#f36a5f', '#d9413a', '#bc2122', '#9e0c13', '#7f010a', '#5e0105',
];

export const theme = createTheme({
  primaryColor: 'petrol',
  primaryShade: { light: 6, dark: 7 },
  colors: { petrol, gray, dark, green, yellow, red },
  white: '#ffffff',
  black: '#1f2329',
  autoContrast: true,
  luminanceThreshold: 0.4,
  fontFamily: '"IBM Plex Sans", "Segoe UI", system-ui, -apple-system, sans-serif',
  fontFamilyMonospace: '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Consolas, monospace',
  headings: {
    fontFamily: '"IBM Plex Sans", "Segoe UI", system-ui, -apple-system, sans-serif',
    fontWeight: '600',
    sizes: {
      h1: { fontSize: rem(26), lineHeight: '1.23' },
      h2: { fontSize: rem(21), lineHeight: '1.33' },
      h3: { fontSize: rem(17), lineHeight: '1.41' },
      h4: { fontSize: rem(15), lineHeight: '1.47' },
      h5: { fontSize: rem(14), lineHeight: '1.43' },
      h6: { fontSize: rem(11), lineHeight: '1.45' },
    },
  },
  fontSizes: { xs: rem(12), sm: rem(13), md: rem(14), lg: rem(16), xl: rem(18) },
  lineHeights: { xs: '1.4', sm: '1.4', md: '1.45', lg: '1.5', xl: '1.4' },
  spacing: { xs: rem(4), sm: rem(8), md: rem(16), lg: rem(24), xl: rem(32) },
  radius: { xs: rem(2), sm: rem(4), md: rem(6), lg: rem(8), xl: rem(12) },
  defaultRadius: 'sm',
  shadows: {
    xs: '0 1px 2px rgba(17, 24, 32, 0.06)',
    sm: '0 1px 3px rgba(17, 24, 32, 0.08), 0 1px 2px rgba(17, 24, 32, 0.05)',
    md: '0 4px 12px rgba(17, 24, 32, 0.10), 0 1px 3px rgba(17, 24, 32, 0.06)',
    lg: '0 10px 24px rgba(17, 24, 32, 0.14), 0 2px 6px rgba(17, 24, 32, 0.08)',
    xl: '0 20px 40px rgba(17, 24, 32, 0.18), 0 4px 12px rgba(17, 24, 32, 0.10)',
  },
  breakpoints: { xs: '36em', sm: '48em', md: '62em', lg: '75em', xl: '88em' },
  focusRing: 'auto',
  focusClassName: 'haws-focus',
  cursorType: 'pointer',
  components: {
    Button: { defaultProps: { size: 'sm' } },
    TextInput: { defaultProps: { size: 'sm' } },
    Select: { defaultProps: { size: 'sm' } },
    DateInput: { defaultProps: { size: 'sm', valueFormat: 'DD MMM YYYY' } },
    Card: {
      defaultProps: { withBorder: true, padding: 'md', radius: 'md', shadow: undefined },
      styles: { root: { background: 'var(--haws-surface)', borderColor: 'var(--haws-border)' } },
    },
    Badge: { defaultProps: { variant: 'light', radius: 'sm', size: 'md' }, styles: { root: { textTransform: 'none', fontWeight: 600 } } },
    Table: { defaultProps: { verticalSpacing: 'xs', horizontalSpacing: 'sm', highlightOnHover: true, fz: 'sm' } },
    Tabs: { defaultProps: { variant: 'default' } },
    Modal: { defaultProps: { radius: 'lg', padding: 'lg', centered: true, overlayProps: { backgroundOpacity: 0.45 } } },
    Notification: { defaultProps: { radius: 'sm', withBorder: true } },
    Tooltip: { defaultProps: { withArrow: true, openDelay: 300 } },
  },
});

/** Semantic tokens as CSS variables (--haws-<token name>) and Mantine's own surface variables. */
export const resolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    '--haws-page': '#f8fafc',
    '--haws-surface': '#ffffff',
    '--haws-surface-raised': '#ffffff',
    '--haws-surface-muted': '#edf3fa',
    '--haws-border': '#e0e7ee',
    '--haws-border-control': '#878d93',
    '--haws-text': '#1f2329',
    '--haws-text-muted': '#565b61',
    '--haws-text-dimmed': '#6f757b',
    '--haws-primary': '#046fa0',
    '--haws-primary-hover': '#025a83',
    '--haws-on-primary': '#ffffff',
    '--haws-primary-soft': '#eef7fe',
    '--haws-primary-soft-text': '#024667',
    '--haws-link': '#025a83',
    '--haws-focus-ring': '#046fa0',
    '--haws-fit-surface': '#edf9f4',
    '--haws-fit-text': '#034d39',
    '--haws-fit-border': '#017a5c',
    '--haws-fit-solid': '#017a5c',
    '--haws-on-fit': '#ffffff',
    '--haws-review-surface': '#fff6ea',
    '--haws-review-text': '#7a5104',
    '--haws-review-border': '#9c6900',
    '--haws-review-solid': '#f9ac22',
    '--haws-on-review': '#1f2329',
    '--haws-unfit-surface': '#fef3f1',
    '--haws-unfit-text': '#7f010a',
    '--haws-unfit-border': '#bc2122',
    '--haws-unfit-solid': '#bc2122',
    '--haws-on-unfit': '#ffffff',
    '--haws-error-text': '#7f010a',
    '--haws-chart-series-1': '#046fa0',
    '--haws-chart-series-2': '#565b61',
    '--haws-chart-cutoff': '#bc2122',
    '--haws-chart-grid': '#e0e7ee',
    '--mantine-color-body': '#f8fafc',
    '--mantine-color-text': '#1f2329',
    '--mantine-color-dimmed': '#565b61',
    '--mantine-color-placeholder': '#6f757b',
    '--mantine-color-default': '#ffffff',
    '--mantine-color-default-border': '#878d93',
    '--mantine-color-anchor': '#025a83',
    '--mantine-color-error': '#7f010a',
  },
  dark: {
    '--haws-page': '#14191e',
    '--haws-surface': '#1c2126',
    '--haws-surface-raised': '#262b30',
    '--haws-surface-muted': '#262b30',
    '--haws-border': '#32373d',
    '--haws-border-control': '#757b81',
    '--haws-text': '#e2e9f0',
    '--haws-text-muted': '#c2c8cf',
    '--haws-text-dimmed': '#9fa5ac',
    '--haws-primary': '#025a83',
    '--haws-primary-hover': '#024667',
    '--haws-on-primary': '#ffffff',
    '--haws-primary-soft': '#01334c',
    '--haws-primary-soft-text': '#b5daf3',
    '--haws-link': '#87c1e7',
    '--haws-focus-ring': '#58a4d4',
    '--haws-fit-surface': '#033829',
    '--haws-fit-text': '#d7f0e6',
    '--haws-fit-border': '#4cb18e',
    '--haws-fit-solid': '#017a5c',
    '--haws-on-fit': '#ffffff',
    '--haws-review-surface': '#5e3e01',
    '--haws-review-text': '#ffe9cd',
    '--haws-review-border': '#e79d01',
    '--haws-review-solid': '#f9ac22',
    '--haws-on-review': '#1f2329',
    '--haws-unfit-surface': '#5e0105',
    '--haws-unfit-text': '#fee2de',
    '--haws-unfit-border': '#f36a5f',
    '--haws-unfit-solid': '#bc2122',
    '--haws-on-unfit': '#ffffff',
    '--haws-error-text': '#fe998e',
    '--haws-chart-series-1': '#58a4d4',
    '--haws-chart-series-2': '#c2c8cf',
    '--haws-chart-cutoff': '#f36a5f',
    '--haws-chart-grid': '#32373d',
    '--mantine-color-body': '#14191e',
    '--mantine-color-text': '#e2e9f0',
    '--mantine-color-dimmed': '#c2c8cf',
    '--mantine-color-placeholder': '#9fa5ac',
    '--mantine-color-default': '#1c2126',
    '--mantine-color-default-border': '#757b81',
    '--mantine-color-anchor': '#87c1e7',
    '--mantine-color-error': '#fe998e',
  },
});
```

## Wiring it up

```tsx
import '@mantine/core/styles.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import './global.css';
import { MantineProvider } from '@mantine/core';
import { theme, resolver } from './theme';

<MantineProvider theme={theme} cssVariablesResolver={resolver} defaultColorScheme="light">
  <App />
</MantineProvider>
```

`global.css` holds the focus ring and the number rule, because Mantine's default ring uses the filled primary, which is too dark on `dark-7`:

```css
.haws-focus:focus-visible { outline: 2px solid var(--haws-focus-ring); outline-offset: 2px; }
body { font-feature-settings: "tnum" 0; }
.haws-num, td[data-numeric], .mantine-Table-td[data-numeric] { font-variant-numeric: tabular-nums; }
```

## Token → Mantine map

| Token family | Mantine key | Notes |
| --- | --- | --- |
| `petrol-0…9`, `gray-*`, `dark-*`, `green-*`, `yellow-*`, `red-*` | `theme.colors` | `petrol` is `primaryColor`; `dark` drives dark-mode surfaces |
| semantic colors (`surface`, `text-muted`, `fit-surface`…) | `--haws-*` via `cssVariablesResolver` | read with `var(--haws-surface)` in `styles` / CSS modules |
| `spacing-xs…xl` | `theme.spacing` | 4 / 8 / 16 / 24 / 32 px |
| `radius-xs…xl` | `theme.radius`, `defaultRadius: 'sm'` | 2 / 4 / 6 / 8 / 12 px |
| `fs-*`, `lh-*` | `theme.fontSizes`, `theme.lineHeights` | md = 14px, the app default |
| type styles `h1…h4` | `theme.headings.sizes` | `overline` = `<Text size="xs" fw={600} tt="uppercase" lts="0.06em">` |
| `shadow-xs…xl` | `theme.shadows` | dark values come from `tokens.json` if you need per-scheme shadows |
| `bp-xs…xl` | `theme.breakpoints` | Mantine defaults |
