import './habit-card-fonts.css';

/**
 * Faces for the motivation cards on the Habits tab: Arabic sayings in Ruqʿah calligraphy
 * (Aref Ruqaa), English ones in an elegant italic serif (Playfair Display). The files are kept
 * in ./fonts, not fetched by next/font/google: when Google could not be reached, that broke the
 * build of every page that shows the chats.
 */
export const cardArabicFont = { variable: 'hb-font-ar' };

/** The Habits page title and date: a bold upright serif (Arabic falls back to Aref Ruqaa). */
export const boardTitleFont = { variable: 'hb-font-title' };

export const cardLatinFont = { variable: 'hb-font-latin' };
