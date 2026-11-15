// LaTeX equations inside question text, for the equation editor: `$…$` sits in the sentence,
// `$$…$$` on its own line (components/RichText renders both with KaTeX). A money sign is `\$`.

export interface FoundEquation {
  /** Character positions in the text, end exclusive. */
  start: number;
  end: number;
  latex: string;
  /** On its own line (`$$…$$`) rather than in the sentence. */
  display: boolean;
}

/** Every equation in the text, in order. */
export function findEquations(text: string): FoundEquation[] {
  const found: FoundEquation[] = [];
  let i = 0;
  while (i < text.length) {
    if (text[i] === '\\') {
      i += 2;
      continue;
    }
    if (text[i] !== '$') {
      i++;
      continue;
    }
    const display = text[i + 1] === '$';
    const open = display ? 2 : 1;
    // The closing delimiter: the next unescaped $ (or $$).
    let j = i + open;
    while (j < text.length) {
      if (text[j] === '\\') j += 2;
      else if (text[j] === '$' && (!display || text[j + 1] === '$')) break;
      else j++;
    }
    if (j >= text.length) break;
    const latex = text.slice(i + open, j).trim();
    if (latex) found.push({ start: i, end: j + open, latex, display });
    i = j + open;
  }
  return found;
}

/** The equation as text: in the sentence, or on its own line with blank lines around it. */
const written = (latex: string, display: boolean) => (display ? `$$\n${latex.trim()}\n$$` : `$${latex.trim()}$`);

/**
 * The text with an equation put in place of `at`, or inserted at `cursor` (the end when it's
 * null), or removed when `latex` is null. Display equations get their own line.
 */
export function replaceEquation(text: string, at: Pick<FoundEquation, 'start' | 'end'> | null, latex: string | null, display: boolean, cursor: number | null = null) {
  const start = at ? at.start : (cursor ?? text.length);
  const end = at ? at.end : start;
  let before = text.slice(0, start);
  let after = text.slice(end);
  if (latex == null || !latex.trim()) return (before + after).replace(/\n{3,}/g, '\n\n');
  if (display) {
    before = before.replace(/[ \t]*\n?[ \t]*$/, '');
    after = after.replace(/^[ \t]*\n?/, '');
    return `${before}${before ? '\n\n' : ''}${written(latex, true)}${after ? `\n\n${after}` : ''}`;
  }
  // In the sentence: a space on each side when it touches a word.
  const pad = (s: string, side: 'before' | 'after') => (s && /\S/.test(side === 'before' ? s.slice(-1) : s[0]) ? ' ' : '');
  return `${before}${pad(before, 'before')}${written(latex, false)}${pad(after, 'after')}${after}`;
}

/** Ready-made pieces for the editor's buttons: what the button shows, and the LaTeX it adds. */
export const EQUATION_PIECES: { group: string; items: { label: string; latex: string; title?: string }[] }[] = [
  {
    group: 'Basics',
    items: [
      { label: 'a/b', latex: '\\frac{}{}', title: 'Fraction' },
      { label: 'xⁿ', latex: '^{}', title: 'Power' },
      { label: 'xᵢ', latex: '_{}', title: 'Subscript' },
      { label: '√x', latex: '\\sqrt{}', title: 'Square root' },
      { label: 'ⁿ√x', latex: '\\sqrt[n]{}', title: 'nth root' },
      { label: '( )', latex: '\\left(  \\right)', title: 'Brackets that grow with what’s inside' },
      { label: 'x̄', latex: '\\bar{}', title: 'Bar (mean)' },
      { label: 'x̂', latex: '\\hat{}', title: 'Hat (estimate)' },
      { label: 'abc', latex: '\\text{}', title: 'Plain words inside an equation' },
    ],
  },
  {
    group: 'Symbols',
    items: [
      { label: '×', latex: '\\times ' },
      { label: '÷', latex: '\\div ' },
      { label: '·', latex: '\\cdot ' },
      { label: '±', latex: '\\pm ' },
      { label: '≤', latex: '\\le ' },
      { label: '≥', latex: '\\ge ' },
      { label: '≠', latex: '\\ne ' },
      { label: '≈', latex: '\\approx ' },
      { label: '∞', latex: '\\infty ' },
      { label: '→', latex: '\\to ' },
      { label: '⇒', latex: '\\Rightarrow ' },
      { label: '∴', latex: '\\therefore ' },
      { label: '%', latex: '\\% ' },
      { label: 'Δ', latex: '\\Delta ' },
      { label: '∂', latex: '\\partial ' },
    ],
  },
  {
    group: 'Greek',
    items: ['alpha:α', 'beta:β', 'gamma:γ', 'delta:δ', 'epsilon:ε', 'theta:θ', 'lambda:λ', 'mu:μ', 'pi:π', 'rho:ρ', 'sigma:σ', 'tau:τ', 'phi:φ', 'omega:ω', 'Sigma:Σ', 'Pi:Π', 'Omega:Ω'].map((g) => {
      const [name, label] = g.split(':');
      return { label, latex: `\\${name} ` };
    }),
  },
  {
    group: 'Calculus and sums',
    items: [
      { label: 'dy/dx', latex: '\\frac{dy}{dx}' },
      { label: '∂y/∂x', latex: '\\frac{\\partial y}{\\partial x}' },
      { label: 'Σ', latex: '\\sum_{i=1}^{n} ', title: 'Sum' },
      { label: 'Π', latex: '\\prod_{i=1}^{n} ', title: 'Product' },
      { label: '∫', latex: '\\int_{a}^{b} ', title: 'Integral' },
      { label: 'lim', latex: '\\lim_{x \\to \\infty} ', title: 'Limit' },
      { label: '[ ]', latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', title: 'Matrix' },
    ],
  },
  {
    group: 'Economics',
    items: [
      { label: 'Elasticity', latex: 'e_d = \\frac{\\% \\Delta Q}{\\% \\Delta P}' },
      { label: 'Point elasticity', latex: 'e = \\frac{dQ}{dP} \\cdot \\frac{P}{Q}' },
      { label: 'MRS', latex: 'MRS_{xy} = \\frac{MU_x}{MU_y}' },
      { label: 'Cobb–Douglas', latex: 'Q = A L^{\\alpha} K^{\\beta}' },
      { label: 'Marginal cost', latex: 'MC = \\frac{\\Delta TC}{\\Delta Q}' },
      { label: 'Multiplier', latex: 'k = \\frac{1}{1 - MPC}' },
      { label: 'Present value', latex: 'PV = \\frac{FV}{(1 + r)^{n}}' },
      { label: 'Mean', latex: '\\bar{x} = \\frac{\\sum x}{n}' },
      { label: 'Std. deviation', latex: '\\sigma = \\sqrt{\\frac{\\sum (x - \\bar{x})^2}{n}}' },
      { label: 'Regression', latex: 'Y = \\beta_0 + \\beta_1 X + u' },
    ],
  },
];
