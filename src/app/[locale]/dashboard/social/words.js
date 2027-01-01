// A link to Facebook inside a post makes Facebook share the other post under it. What he brings is a copy, so these go.

const SOURCE = /^[ \t]*(المصدر|Source): .*https?:\/\/(\S+\.)?facebook\.com\/\S*[ \t]*$/m;
const ONLY_LINK = /^[ \t]*https?:\/\/(\S+\.)?(facebook\.com|fb\.watch|fb\.com|fb\.me)\/\S*[ \t]*$/gim;

/** Takes off the line with the source that this page used to add by itself. */
export const noSource = text => (text && SOURCE.test(text) ? text.replace(new RegExp(SOURCE, 'gm'), '').trim() : text);

/** The words of a post that was brought, as its owner wrote them. */
export const copied = text => String(text || '').replace(ONLY_LINK, '').trim();

/** A link is shared only when there is nothing else to copy. */
export const linkOf = p => (p.text || p.ids?.length || p.photos?.length || p.clip ? '' : p.link || '');
