import { StructuredProblem, UserSettings } from '../types';
import { ParsedProblem } from '../parser/codeforces';

// Helper to clean up markdown code block wrappers (e.g. ```json ... ```)
const cleanJSONString = (raw: string): string => {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    // Remove opening ```json or ```
    cleaned = cleaned.replace(/^```(json)?\n/, '');
    // Remove closing ```
    cleaned = cleaned.replace(/\n```$/, '');
  }
  return cleaned.trim();
};

// Safe JSON parser that extracts JSON object from text if extra text is present
const parseStructuredJSON = (text: string): any => {
  const cleanedText = cleanJSONString(text);
  try {
    return JSON.parse(cleanedText);
  } catch (e) {
    // Try to find JSON block using regex if it fails
    const match = cleanedText.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (err) {
        throw new Error('Regex matched block is not valid JSON: ' + err);
      }
    }
    throw e;
  }
};

const buildSystemPrompt = (): string => {
  return `You are CodeBridge, an expert developer-focused AI tool. Your task is to rewrite competitive programming problems into a premium, clean, story-free interview format.

Rules:
1. Under no circumstances should you generate code, complete solutions, or editorials.
2. Eliminate all fictional stories and names (e.g., remove Limak, Alice, Bob, Polycarp and their elaborate setups). 
3. State the core mathematical or algorithmic problem directly in concise developer-friendly language.
4. Keep all mathematical formulas, LaTeX, definitions, indices, and equations 100% intact.
5. Topics: Infer likely algorithm tags (e.g., Greedy, Binary Search, DP, Graphs, Math, Sorting, Two Pointers).
6. Pattern Recognition: Explain the logical deduction connecting the problem structure to the inferred algorithm in 1-2 sentences (e.g., "The monotonicity of the function allows us to binary search the answer").
7. Function Signatures: Generate appropriate signatures for all 5 languages:
   - cpp: e.g. "int solve(vector<int>& nums, int k)"
   - java: e.g. "public int solve(int[] nums, int k)"
   - python: e.g. "def solve(nums: List[int], k: int) -> int"
   - javascript: e.g. "function solve(nums, k)"
   - go: e.g. "func solve(nums []int, k int) int"
8. Constraints: List each constraint as a clean string and add an optimization insight explaining why it matters (e.g., "n <= 2*10^5 -> O(n log n) is required; O(n^2) will TLE.").
9. Hint: Create exactly ONE helpful guiding hint. Do NOT give away the solution code.
10. Expected Complexity: Specify time and space complexity in Big O notation (e.g. Time: O(N log N), Space: O(N)).
11. Return raw JSON matching the schema below. DO NOT add any markdown formatting or surrounding explanation outside the JSON object.

JSON Schema:
{
  "title": "Title of the problem",
  "difficulty": "Easy | Easy+ | Medium | Hard | Expert",
  "description": "Clean, story-free problem statement in developer language",
  "topics": ["Topic1", "Topic2"],
  "functionSignatures": {
    "cpp": "...",
    "java": "...",
    "python": "...",
    "javascript": "...",
    "go": "..."
  },
  "input": "Direct explanation of input format and arguments",
  "output": "Direct explanation of output format and expected values",
  "constraints": ["Constraint 1 -> explanation", "Constraint 2 -> explanation"],
  "examples": [
    {
      "input": "...",
      "output": "...",
      "explanation": "Brief explanation of this example",
      "visualization": "Optional text-based visualization of data transitions or indices"
    }
  ],
  "hint": "Single guiding hint",
  "expectedComplexity": "Time: O(N log N), Space: O(N)",
  "pattern": "Why the pattern fits the problem"
}`;
};

const buildUserMessage = (problem: ParsedProblem): string => {
  return `Here is the parsed Codeforces problem to rewrite:

Title: ${problem.title}
Rating: ${problem.rating || 'Unrated'}
Time Limit: ${problem.timeLimit}
Memory Limit: ${problem.memoryLimit}

Statement HTML:
${problem.statementHtml}

Input Specification HTML:
${problem.inputSpecificationHtml}

Output Specification HTML:
${problem.outputSpecificationHtml}

Sample Examples:
${JSON.stringify(problem.examples, null, 2)}

Note HTML:
${problem.noteHtml}

Please output the restructured JSON now:`;
};

// 1. Google Gemini API Service
const callGemini = async (problem: ParsedProblem, settings: UserSettings): Promise<StructuredProblem> => {
  const model = settings.modelName || 'gemini-2.5-flash';
  const apiKey = settings.apiKey;
  if (!apiKey) {
    throw new Error('Google Gemini API Key is missing. Configure it in Settings.');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: `${buildSystemPrompt()}\n\n${buildUserMessage(problem)}` }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API Error (${response.status}): ${errText || response.statusText}`);
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini API returned an empty response.');
  }

  const parsed = parseStructuredJSON(rawText);
  return { ...parsed, rating: problem.rating };
};

// 2. OpenAI API Service
const callOpenAI = async (problem: ParsedProblem, settings: UserSettings): Promise<StructuredProblem> => {
  const model = settings.modelName || 'gpt-4o-mini';
  const apiKey = settings.apiKey;
  if (!apiKey) {
    throw new Error('OpenAI API Key is missing. Configure it in Settings.');
  }

  const url = 'https://api.openai.com/v1/chat/completions';

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: model,
      messages: [
        {
          role: 'system',
          content: buildSystemPrompt()
        },
        {
          role: 'user',
          content: buildUserMessage(problem)
        }
      ],
      response_format: { type: 'json_object' }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenAI API Error (${response.status}): ${errText || response.statusText}`);
  }

  const data = await response.json();
  const rawText = data?.choices?.[0]?.message?.content;
  if (!rawText) {
    throw new Error('OpenAI API returned an empty response.');
  }

  const parsed = parseStructuredJSON(rawText);
  return { ...parsed, rating: problem.rating };
};

// 3. Chrome Local Prompt API (Gemini Nano)
const callChromePrompt = async (problem: ParsedProblem): Promise<StructuredProblem> => {
  // Check if window.ai is available
  const win = window as any;
  if (!win.ai || !win.ai.languageModel) {
    throw new Error('Chrome Prompt API is not supported in this browser. Please enable the Gemini Nano flag or configure an API Key.');
  }

  const capabilities = await win.ai.languageModel.capabilities();
  if (capabilities.available === 'no') {
    throw new Error('Chrome local Gemini Nano model is not downloaded or available.');
  }

  const session = await win.ai.languageModel.create({
    systemPrompt: buildSystemPrompt()
  });

  try {
    const rawResponse = await session.prompt(buildUserMessage(problem));
    const parsed = parseStructuredJSON(rawResponse);
    return { ...parsed, rating: problem.rating };
  } finally {
    session.destroy();
  }
};

export const generateStructuredProblem = async (
  problem: ParsedProblem,
  settings: UserSettings
): Promise<StructuredProblem> => {
  switch (settings.aiProvider) {
    case 'openai':
      return callOpenAI(problem, settings);
    case 'chrome-prompt':
      return callChromePrompt(problem);
    case 'gemini':
    default:
      return callGemini(problem, settings);
  }
};
