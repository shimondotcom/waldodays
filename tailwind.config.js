/** @type {import('tailwindcss').Config} */
const twColors = require('tailwindcss/colors');

// ---------------------------------------------------------------------------
// Dark mode palette
//
// Most screens use plain Tailwind colours (bg-white, text-gray-900,
// bg-red-50...). Rather than adding a dark: variant to every class, the grey
// and tint palettes below resolve to CSS variables: in light mode they are
// Tailwind's exact default colours, and under .dark they swap to a dark
// palette (light text on dark surfaces, tinted panels become dim tints).
// White *surfaces* use the `surface` colour; text-white stays white.
// zinc/neutral/stone are deliberately left fixed for always-dark elements.
// ---------------------------------------------------------------------------
const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const NEUTRALS = ['gray', 'slate'];
const TINTS = ['red', 'orange', 'amber', 'yellow', 'green', 'emerald', 'teal', 'sky', 'blue', 'indigo', 'purple', 'pink', 'rose'];

const DARK_PAGE = '#0d1117';
const DARK_SURFACE = '#161b22';
const DARK_NEUTRAL = {
  50: DARK_PAGE, 100: '#21262d', 200: '#30363d', 300: '#484f58', 400: '#7d8590',
  500: '#9198a1', 600: '#b1bac4', 700: '#c9d1d9', 800: '#e6edf3', 900: '#f0f6fc', 950: '#ffffff',
};

const hexToRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgbVar = (rgb) => rgb.join(' ');
const mix = (hex, baseHex, amount) => {
  const a = hexToRgb(hex), b = hexToRgb(baseHex);
  return a.map((v, i) => Math.round(v * amount + b[i] * (1 - amount)));
};
// Tints in dark mode: pale backgrounds/borders become the colour blended into
// the dark surface; text shades flip so e.g. text-red-600 becomes red-400.
const darkTint = (c, shade) => {
  switch (shade) {
    case 50: return mix(c[500], DARK_SURFACE, 0.12);
    case 100: return mix(c[500], DARK_SURFACE, 0.2);
    case 200: return mix(c[500], DARK_SURFACE, 0.32);
    case 300: return mix(c[500], DARK_SURFACE, 0.5);
    case 600: return hexToRgb(c[400]);
    case 700: return hexToRgb(c[300]);
    case 800: return hexToRgb(c[200]);
    case 900: return hexToRgb(c[100]);
    case 950: return hexToRgb(c[50]);
    default: return hexToRgb(c[shade]);
  }
};

const themedColor = (name) =>
  Object.fromEntries(SHADES.map((s) => [s, `rgb(var(--tw-${name}-${s}) / <alpha-value>)`]));

// Light-mode greys are warm (Tailwind's stone) to sit on Waldo's paper
// background; slate stays cool.
const LIGHT_NEUTRAL = { gray: twColors.stone, slate: twColors.slate };

// Brand red, sampled from the logo and deepened slightly so white text on it
// stays readable. Dark mode lifts it so it reads on dark surfaces.
const BRAND = { light: '#E0243A', lightDark: '#BF1A2E', dark: '#FF4B5C', darkDark: '#E0243A' };

const themeVars = () => {
  const light = {
    '--surface': rgbVar(hexToRgb('#ffffff')),
    '--paper': rgbVar(hexToRgb('#F7F4EF')),
    '--ink': rgbVar(hexToRgb('#1C1917')),
    '--brand': rgbVar(hexToRgb(BRAND.light)),
    '--brand-dark': rgbVar(hexToRgb(BRAND.lightDark)),
  };
  const dark = {
    '--surface': rgbVar(hexToRgb(DARK_SURFACE)),
    '--paper': rgbVar(hexToRgb(DARK_PAGE)),
    '--ink': rgbVar(hexToRgb('#F0F6FC')),
    '--brand': rgbVar(hexToRgb(BRAND.dark)),
    '--brand-dark': rgbVar(hexToRgb(BRAND.darkDark)),
  };
  for (const name of NEUTRALS) {
    for (const s of SHADES) {
      light[`--tw-${name}-${s}`] = rgbVar(hexToRgb(LIGHT_NEUTRAL[name][s]));
      dark[`--tw-${name}-${s}`] = rgbVar(hexToRgb(DARK_NEUTRAL[s]));
    }
  }
  for (const name of TINTS) {
    for (const s of SHADES) {
      light[`--tw-${name}-${s}`] = rgbVar(hexToRgb(twColors[name][s]));
      dark[`--tw-${name}-${s}`] = rgbVar(darkTint(twColors[name], s));
    }
  }
  return { ':root': light, '.dark': dark };
};

module.exports = {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	extend: {
  		fontFamily: {
  			sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
  			display: ['var(--font-headline, "Instrument Serif")', '"Instrument Serif"', 'ui-serif', 'Georgia', 'serif']
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		colors: {
  			surface: 'rgb(var(--surface) / <alpha-value>)',
  			paper: 'rgb(var(--paper) / <alpha-value>)',
  			ink: 'rgb(var(--ink) / <alpha-value>)',
  			brand: {
  				DEFAULT: 'rgb(var(--brand) / <alpha-value>)',
  				dark: 'rgb(var(--brand-dark) / <alpha-value>)'
  			},
  			...Object.fromEntries([...NEUTRALS, ...TINTS].map((n) => [n, themedColor(n)])),
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			},
  			'fade-up': {
  				from: { opacity: '0', transform: 'translateY(12px)' },
  				to: { opacity: '1', transform: 'translateY(0)' }
  			},
  			'float': {
  				'0%, 100%': { transform: 'translateY(0)' },
  				'50%': { transform: 'translateY(-8px)' }
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out',
  			'fade-up': 'fade-up 0.6s ease-out both',
  			'float': 'float 6s ease-in-out infinite',
  			'ping-slow': 'ping 2.4s cubic-bezier(0, 0, 0.2, 1) infinite'
  		}
  	}
  },
  plugins: [
    require("tailwindcss-animate"),
    ({ addBase }) => addBase(themeVars()),
  ],
}