const LABELS: Record<string, string> = {
  danca: "Dança",
  trend: "Do momento",
  cinema: "Cinema",
  cenas: "Cenas",
  portugal: "Portugal",
  familia: "Família",
};

/** Categorias vêm do backend em texto livre: etiqueta amigável quando conhecemos, senão capitaliza. */
export function categoryLabel(category: string): string {
  const known = LABELS[category.toLowerCase()];
  if (known) return known;
  return category.charAt(0).toUpperCase() + category.slice(1).toLowerCase();
}
