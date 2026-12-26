/** Coupe un texte en lignes, sans jamais isoler une unité ou un signe de ponctuation en début de ligne. */
export function wrap(text: string, width: number): string {
  return text.split('\n').map((paragraph) => {
    const lines: string[] = [];
    let line = '';
    for (const word of paragraph.replace(/ (?=(%|s|[:;!?])([ .,"]|$))/g, '\u00a0').split(' ')) {
      if (line && line.length + 1 + word.length > width) {
        lines.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    return [...lines, line].join('\n');
  }).join('\n').replace(/\u00a0/g, ' ');
}
