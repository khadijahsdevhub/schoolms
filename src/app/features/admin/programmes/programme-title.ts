export function programmeTitle({ name, degreeType }: { name: string; degreeType: string }): string {
  const title = name.trim();
  const degree = degreeType.trim();
  if (!degree) return title;

  const firstSpace = title.search(/\s/);
  const prefix = firstSpace === -1 ? title : title.slice(0, firstSpace);
  if (prefix.replaceAll('.', '').toLowerCase() === degree.replaceAll('.', '').toLowerCase()) {
    return firstSpace === -1 ? degree : `${degree} ${title.slice(firstSpace).trimStart()}`;
  }
  return `${degree} ${title}`;
}
