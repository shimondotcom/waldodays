import { useTheme } from '@/lib/ThemeProvider';

// The wordmark is black; dark mode uses a copy with light lettering.
export default function Logo(props) {
  const { isDark } = useTheme();
  return <img src={isDark ? '/waldo-logo-dark.png' : '/waldo-logo.png'} alt="Waldo" {...props} />;
}
