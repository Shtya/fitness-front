import { Almarai, Cairo, IBM_Plex_Sans_Arabic, Inter, Readex_Pro, Space_Grotesk, Tajawal } from 'next/font/google';

/** The fonts the mobile app bundles, for the phone preview. Downloaded only when shown. */
const inter = Inter({ subsets: ['latin'], display: 'swap', preload: false });
const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], display: 'swap', preload: false });
const cairo = Cairo({ subsets: ['arabic', 'latin'], display: 'swap', preload: false });
const tajawal = Tajawal({ subsets: ['arabic', 'latin'], weight: ['400', '500', '700', '800'], display: 'swap', preload: false });
const almarai = Almarai({ subsets: ['arabic'], weight: ['400', '700', '800'], display: 'swap', preload: false });
const readexPro = Readex_Pro({ subsets: ['arabic', 'latin'], display: 'swap', preload: false });
const plexArabic = IBM_Plex_Sans_Arabic({ subsets: ['arabic', 'latin'], weight: ['400', '500', '600', '700'], display: 'swap', preload: false });

const FONTS = {
  Inter: inter,
  'Space Grotesk': spaceGrotesk,
  Cairo: cairo,
  Tajawal: tajawal,
  Almarai: almarai,
  'Readex Pro': readexPro,
  'IBM Plex Sans Arabic': plexArabic,
};

export const previewFont = name => FONTS[name]?.style.fontFamily;
