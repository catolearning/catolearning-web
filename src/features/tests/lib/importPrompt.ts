// Pasted into ChatGPT, Claude or Gemini along with a question paper; the reply
// is a JSON file the Import window accepts (parseQuestionJson on the server).
export const AI_IMPORT_PROMPT = String.raw`You are converting an exam question paper into a JSON file for upload to a mock-test website.
Read the attached question paper and output ONLY valid JSON, with no commentary and no code fences.

FORMAT
{
  "questions": [
    {
      "section": "Paper 1",
      "question": "Question text here",
      "options": ["option A", "option B", "option C", "option D"],
      "answer": "A",
      "explanation": "Why the answer is correct"
    }
  ]
}

RULES
1. Every question has exactly 4 options, in the paper's order. Do not include the labels "(1)", "A)" etc. in the option text.
2. "answer" is one letter: A, B, C or D. If the paper has an answer key, use it. Otherwise solve the question carefully.
3. "section" is the paper or part name exactly as printed (e.g. "Paper 1", "Paper 2"). Use the same spelling for every question in that section.
4. "explanation": 1–4 sentences explaining why the correct answer is right (and, if useful, why a tempting option is wrong).
5. Keep the question wording exactly as printed. Fix only obvious OCR typos. Do not summarise.
6. TABLES: write them as Markdown tables, with a blank line before the table:
   "Study the table:\n\n| Year | Output |\n|---|---|\n| 2020 | 120 |\n| 2021 | 150 |"
7. EQUATIONS and symbols: write them in LaTeX between $ signs, e.g. $\\frac{a}{b}$, $x^2$, $\\alpha$, $\\sum_{i=1}^{n} x_i$.
   Use $$ ... $$ for a large equation on its own line.
8. IMPORTANT: inside JSON every backslash must be doubled. Write \\frac, \\theta, \\beta, \\times, never \frac or \theta.
9. A dollar sign meaning money (not maths) is written \\$ (e.g. "costs \\$50").
10. Line breaks inside text are written as \n. Statement lists ("Statement I: ... Statement II: ...") go on separate lines with \n.
11. "Match the following" / "List I – List II" questions: put the two lists in a Markdown table inside "question".
12. If a question depends on a diagram, graph or figure you cannot reproduce, still include it, and start its "question" with "[FIGURE NEEDED] ".
13. Use plain double quotes " for JSON strings. Escape any quote inside the text as \".

Output the complete JSON for all questions in the paper.`;
