// How a question paper is written down as questions: the wording shared by the Import window's
// "Copy AI prompt" (which asks for a JSON file) and the Claude connector's import action.

/** For a JSON file: backslashes doubled, line breaks as \n. */
export const QUESTION_RULES = {
  options: String.raw`Every question has exactly 4 options, in the paper's order. Do not include the labels "(1)", "A)" etc. in the option text.`,
  answer: String.raw`"answer" is one letter: A, B, C or D. If the paper has an answer key, use it. Otherwise solve the question carefully.`,
  section: String.raw`"section" is the paper or part name exactly as printed (e.g. "Paper 1", "Paper 2"). Use the same spelling for every question in that section.`,
  explanation: String.raw`"explanation": 1–4 sentences explaining why the correct answer is right (and, if useful, why a tempting option is wrong).`,
  wording: String.raw`Keep the question wording exactly as printed. Fix only obvious OCR typos. Do not summarize.`,
  tables: String.raw`TABLES: write them as Markdown tables, with a blank line before the table:
   "Study the table:\n\n| Year | Output |\n|---|---|\n| 2020 | 120 |\n| 2021 | 150 |"`,
  equations: String.raw`EQUATIONS and symbols: write them in LaTeX between $ signs, e.g. $\\frac{a}{b}$, $x^2$, $\\alpha$, $\\sum_{i=1}^{n} x_i$.
   Use $$ ... $$ for a large equation on its own line.`,
  backslashes: String.raw`IMPORTANT: inside JSON every backslash must be doubled. Write \\frac, \\theta, \\beta, \\times, never \frac or \theta.`,
  money: String.raw`A dollar sign meaning money (not math) is written \\$ (e.g. "costs \\$50").`,
  lines: String.raw`Line breaks inside text are written as \n. Statement lists ("Statement I: ... Statement II: ...") go on separate lines with \n.`,
  matching: String.raw`"Match the following" / "List I – List II" questions: put the two lists in a Markdown table inside "question".`,
  figures: String.raw`If a question depends on a diagram, graph or figure you cannot reproduce, still include it, and start its "question" with "[FIGURE NEEDED] ".`,
  quotes: String.raw`Use plain double quotes " for JSON strings. Escape any quote inside the text as \".`,
};

export const FIGURE_MARK = '[FIGURE NEEDED]';

/** The same rules for questions sent as real text, not as a JSON file: single backslashes. */
export const PLAIN_QUESTION_RULES = (['options', 'answer', 'section', 'explanation', 'wording', 'tables', 'equations', 'money', 'matching', 'figures'] as const).map((key) =>
  QUESTION_RULES[key].replaceAll('\\\\', '\\').replaceAll('\\n', '\n')
);
