import { QUESTION_RULES } from '@/shared/questionRules';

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
${Object.values(QUESTION_RULES)
  .map((rule, i) => `${i + 1}. ${rule}`)
  .join('\n')}

Output the complete JSON for all questions in the paper.`;
