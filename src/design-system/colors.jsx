// CSS owns the palette so the rendered site and JS consumers share the same tokens.
export const colors = {
  background: { primary: 'var(--paper)', card: 'var(--paper-light)' },
  text: { primary: 'var(--ink)', secondary: 'var(--muted)' },
  accent: { primary: 'var(--rust)', secondary: 'var(--gold)' },
  border: { default: 'var(--rule)' },
};

export default colors;
