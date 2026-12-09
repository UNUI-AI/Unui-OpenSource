export const LIBRARY_ORIGIN = "";

export function expressionCover(id: string) {
  return LIBRARY_ORIGIN + "/public/prompt-media/expressions/" + encodeURIComponent(id) + ".webp";
}
