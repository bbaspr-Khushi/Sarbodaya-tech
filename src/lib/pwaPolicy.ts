export const PWA_CACHE_NAMES = {
  staticAssets: 'aisikau-static-assets-v1',
  googleFontsCss: 'aisikau-google-fonts-css-v1',
  googleFontsFiles: 'aisikau-google-fonts-files-v1',
} as const;

export const PWA_REQUIRED_ICON_SIZES = [
  { file: '/apple-touch-icon.png', sizes: '180x180', purpose: 'apple-touch-icon' },
  { file: '/pwa-192x192.png', sizes: '192x192', purpose: 'any' },
  { file: '/pwa-512x512.png', sizes: '512x512', purpose: 'any' },
  { file: '/pwa-maskable-512x512.png', sizes: '512x512', purpose: 'maskable' },
  { file: '/icon.svg', sizes: 'any', purpose: 'any' },
] as const;

export const PWA_MANIFEST_CONFIG = {
  id: '/',
  name: 'Ai Sikau',
  short_name: 'Ai Sikau',
  description: 'AI सिकौँ, बुझौँ र प्रयोग गरौँ',
  lang: 'ne',
  start_url: '/',
  scope: '/',
  display: 'standalone' as const,
  theme_color: '#080E1C',
  background_color: '#080E1C',
  icons: [
    {
      src: '/pwa-192x192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-maskable-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
    {
      src: '/icon.svg',
      sizes: 'any',
      type: 'image/svg+xml',
      purpose: 'any',
    },
  ],
};

const SENSITIVE_FIREBASE_AND_AUTH_HOSTS = [
  'accounts.google.com',
  'apis.google.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'oauth2.googleapis.com',
  'firestore.googleapis.com',
  'firebase.googleapis.com',
  'firebaseinstallations.googleapis.com',
];

const EXCLUDED_LARGE_MEDIA_PATTERN = /\.(?:mp4|webm|ogg|mov|avi|pdf|zip)$/i;
const SAFE_STATIC_ASSET_PATTERN = /\.(?:png|jpe?g|webp|svg|ico|woff2?)$/i;

/**
 * Determines whether a request must NEVER be cached in Cache Storage:
 * - Non-GET requests (POST, PUT, DELETE, PATCH)
 * - Firebase Auth, Google Sign-In, Firestore, and backend API requests
 * - Course videos, large PDFs, or archive downloads
 */
export function isNeverCacheRequest(urlString: string, method = 'GET'): boolean {
  if (method.toUpperCase() !== 'GET') {
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(urlString, 'https://aisikau.local');
  } catch {
    return true;
  }

  const host = parsed.hostname.toLowerCase();
  if (
    SENSITIVE_FIREBASE_AND_AUTH_HOSTS.includes(host) ||
    host.endsWith('.firebaseio.com')
  ) {
    return true;
  }

  if (parsed.pathname.startsWith('/__/') || parsed.pathname.startsWith('/api/')) {
    return true;
  }

  if (EXCLUDED_LARGE_MEDIA_PATTERN.test(parsed.pathname)) {
    return true;
  }

  return false;
}

/**
 * Determines whether a request is an eligible same-origin static asset for CacheFirst.
 */
export function isCacheableSameOriginStaticAsset(
  urlString: string,
  appOrigin: string,
  method = 'GET'
): boolean {
  if (isNeverCacheRequest(urlString, method)) {
    return false;
  }

  try {
    const parsed = new URL(urlString, appOrigin);
    if (parsed.origin !== appOrigin) {
      return false;
    }
    return SAFE_STATIC_ASSET_PATTERN.test(parsed.pathname);
  } catch {
    return false;
  }
}
