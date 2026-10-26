'use client';

import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
import { ThemeProvider, createTheme } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#4f46e5', dark: '#4338ca', contrastText: '#ffffff' },
    secondary: { main: '#64748b' },
    error: { main: '#d0432f' },
    warning: { main: '#a85f00' },
    success: { main: '#2e8f55' },
    background: { default: '#f5f5f3', paper: '#ffffff' },
    text: { primary: '#141414', secondary: '#6b6b66' },
  },
  typography: {
    fontFamily: '"DM Sans", "Inter", sans-serif',
    fontSize: 14,
    fontWeightLight: 300,
    fontWeightRegular: 400,
    fontWeightMedium: 500,
    fontWeightBold: 600,
    button: { fontWeight: 500, textTransform: 'none', letterSpacing: 0 },
    h1: { fontSize: '2rem', fontWeight: 600, letterSpacing: 0 },
    h2: { fontSize: '1.625rem', fontWeight: 600, letterSpacing: 0 },
    h3: { fontSize: '1.375rem', fontWeight: 600, letterSpacing: 0 },
    h4: { fontSize: '1.125rem', fontWeight: 600, letterSpacing: 0 },
    h5: { fontSize: '1rem', fontWeight: 600, letterSpacing: 0 },
    h6: { fontSize: '0.875rem', fontWeight: 600, letterSpacing: 0 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { minHeight: 40, borderRadius: 12, boxShadow: 'none' },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: { minHeight: 40, borderRadius: 9, marginInline: 6, fontSize: '0.875rem', fontWeight: 500 },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none', backgroundColor: 'var(--surface)', color: 'var(--text)' },
      },
    },
  },
});

export function MuiProviders({ children }: { children: React.ReactNode }) {
  return (
    <AppRouterCacheProvider options={{ enableCssLayer: true }}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </AppRouterCacheProvider>
  );
}