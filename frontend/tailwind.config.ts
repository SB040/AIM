import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ── Brand ───────────────────────────────────────
        motive: {
          blue:  '#005BE2',
          cyan:  '#00B4FF',
          navy:  '#02154D',
        },

        // ── Surfaces (3-layer dark system) ──────
        surface: {
          base:    '#09090B',   // page background
          panel:   '#0F0F12',   // sidebar, section bg
          overlay: '#16161A',   // cards on page
          raised:  '#1C1C22',   // elevated / hover
          sunken:  '#07070A',   // inset / code blocks
        },

        // ── Borders ────────────────────────────────────
        border: {
          subtle:  '#1A1A20',
          default: '#27272E',
          strong:  '#38383F',
        },

        // ── Text ───────────────────────────────────────
        ink: {
          primary:   '#F4F4F5',
          secondary: '#A1A1AA',
          tertiary:  '#71717A',
          muted:     '#52525B',
          disabled:  '#3F3F46',
        },

        // ── Legacy aliases (keep existing pages working) ─
        bg: {
          primary:   '#09090B',
          secondary: '#0F0F12',
          card:      '#16161A',
          elevated:  '#1C1C22',
          border:    '#27272E',
        },

        // ── Semantic ──────────────────────────────────
        success: { DEFAULT: '#10B981', muted: '#10B98115', subtle: '#10B98125' },
        warning: { DEFAULT: '#F59E0B', muted: '#F59E0B15', subtle: '#F59E0B25' },
        error:   { DEFAULT: '#EF4444', muted: '#EF444415', subtle: '#EF444425' },
        info:    { DEFAULT: '#3B82F6', muted: '#3B82F615', subtle: '#3B82F625' },
      },

      // ── Typography scale ──────────────────────────────
      fontSize: {
        '2xs': ['10px', { lineHeight: '14px', letterSpacing: '0.02em' }],
        xs:    ['11px', { lineHeight: '16px' }],
        sm:    ['12px', { lineHeight: '18px' }],
        base:  ['13px', { lineHeight: '20px' }],
        md:    ['14px', { lineHeight: '20px' }],
        lg:    ['15px', { lineHeight: '22px' }],
        xl:    ['16px', { lineHeight: '24px' }],
        '2xl': ['18px', { lineHeight: '26px' }],
        '3xl': ['20px', { lineHeight: '28px' }],
        '4xl': ['24px', { lineHeight: '32px' }],
        '5xl': ['28px', { lineHeight: '36px' }],
      },

      // ── Spacing (4px base scale) ────────────────────
      spacing: {
        px:   '1px',
        0:    '0',
        0.5:  '2px',
        1:    '4px',
        1.5:  '6px',
        2:    '8px',
        2.5:  '10px',
        3:    '12px',
        3.5:  '14px',
        4:    '16px',
        5:    '20px',
        6:    '24px',
        7:    '28px',
        8:    '32px',
        9:    '36px',
        10:   '40px',
        12:   '48px',
        14:   '56px',
        16:   '64px',
        20:   '80px',
        24:   '96px',
      },

      // ── Border radius ───────────────────────────────
      borderRadius: {
        none:   '0',
        xs:     '3px',
        sm:     '4px',
        DEFAULT:'6px',
        md:     '8px',
        lg:     '10px',
        xl:     '12px',
        '2xl':  '16px',
        full:   '9999px',
        // aliases
        card:    '10px',
        button:  '6px',
        badge:   '4px',
        input:   '6px',
      },

      // ── Shadows ─────────────────────────────────────
      boxShadow: {
        xs:      '0 1px 2px rgba(0,0,0,0.4)',
        sm:      '0 1px 3px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.3)',
        DEFAULT: '0 2px 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.4)',
        md:      '0 4px 12px rgba(0,0,0,0.5)',
        lg:      '0 8px 24px rgba(0,0,0,0.6)',
        xl:      '0 16px 40px rgba(0,0,0,0.7)',
        inner:   'inset 0 1px 2px rgba(0,0,0,0.4)',
        // aliases
        card:     '0 1px 3px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.3)',
        elevated: '0 4px 16px rgba(0,0,0,0.6)',
        overlay:  '0 8px 32px rgba(0,0,0,0.7)',
      },

      // ── Font family ─────────────────────────────────
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Cascadia Code', 'monospace'],
      },

      // ── Background images ───────────────────────────
      backgroundImage: {
        'motive-gradient':
          'linear-gradient(135deg, #00b4ff 0%, #005be2 50%, #02154d 100%)',
        'surface-gradient':
          'linear-gradient(180deg, rgba(255,255,255,0.02) 0%, transparent 100%)',
      },

      // ── Animations ─────────────────────────────────
      transitionDuration: {
        fast:    '100ms',
        DEFAULT: '150ms',
        slow:    '200ms',
        slower:  '300ms',
      },
      animation: {
        'fade-in':   'fadeIn 0.15s ease-out',
        'fade-up':   'fadeUp 0.2s ease-out',
        'slide-in':  'slideIn 0.2s ease-out',
        'pulse-slow':'pulse 2s cubic-bezier(0.4,0,0.6,1) infinite',
      },
      keyframes: {
        fadeIn:  { from: { opacity: '0' }, to: { opacity: '1' } },
        fadeUp:  { from: { opacity: '0', transform: 'translateY(4px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        slideIn: { from: { opacity: '0', transform: 'translateX(-4px)' }, to: { opacity: '1', transform: 'translateX(0)' } },
      },

      // ── Layout ─────────────────────────────────────
      width: {
        sidebar: '220px',
        'sidebar-collapsed': '52px',
      },
      height: {
        header: '48px',
      },
      maxWidth: {
        content: '1280px',
      },

      // ── Z-index scale ───────────────────────────────
      zIndex: {
        hide:    '-1',
        auto:    'auto',
        base:    '0',
        raised:  '1',
        dropdown:'100',
        sticky:  '200',
        overlay: '300',
        modal:   '400',
        toast:   '500',
      },
    },
  },
  plugins: [],
};

export default config;
