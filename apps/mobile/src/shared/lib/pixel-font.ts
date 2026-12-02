/** Familles pixel (`font-pixel`, `font-pixel-bold`…, `font-micro`) dans une liste de classes. */
const PIXEL_FONT_CLASS = /(^|\s)font-(pixel|micro)(-[a-z]+)?(?=\s|$)/;

/** Agrandissement maximal de la police pixel (DA § 2.3) : la mise en page tient. */
export const PIXEL_MAX_FONT_SCALE = 1.3;

/** Le texte est-il en police pixel ? Son agrandissement doit alors être plafonné. */
export function hasPixelFont(classes: string): boolean {
  return PIXEL_FONT_CLASS.test(classes);
}
