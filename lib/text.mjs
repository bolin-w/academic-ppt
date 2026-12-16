import { runs } from './base.mjs';

// Split numeric fragments only when the project selects a number font.
// Preserve emphasis and keep the paragraph break on the final fragment.
export function textRuns(theme, text, options) {
  const original = runs(theme, text, options);
  const face = theme.font.number;
  if (!face || options.font) return original;
  return original.flatMap(run => {
    const chunks = run.text.split(/(\d+(?:[.,]\d+)*%?)/).filter(Boolean);
    return chunks.map((part, i) => {
      const style = { ...run.options };
      if (/^\d/.test(part)) style.fontFace = face;
      if (i !== chunks.length - 1) delete style.breakLine;
      return { text: part, options: style };
    });
  });
}
