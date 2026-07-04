export interface ExampleCase {
  input: string;
  output: string;
  explanation?: string;
  visualization?: string;
}

export interface FunctionSignatures {
  cpp: string;
  java: string;
  python: string;
  javascript: string;
  go: string;
}

// All supported editor languages
export type SupportedLanguage = 'cpp' | 'java' | 'python' | 'javascript' | 'go' | 'rust' | 'kotlin';

export type ThemeMode = 'dark' | 'light' | 'system';

export interface StructuredProblem {
  title: string;
  difficulty: string; // Easy, Easy+, Medium, Hard, Expert
  rating: number | null;
  description: string; // story-free description text
  topics: string[];
  functionSignatures: FunctionSignatures | null;
  input: string; // parameter descriptions
  output: string; // return value description
  constraints: string[]; // enhanced constraints with explanation
  examples: ExampleCase[];
  hint: string;
  expectedComplexity: string;
  pattern: string;
  
  // Offline parsed fields (directly from DOM)
  isEnhanced: boolean;
  originalDescriptionHtml: string;
  originalInputSpecHtml: string;
  originalOutputSpecHtml: string;
  originalNoteHtml: string;
  originalTags: string[];
  timeLimit: string;
  memoryLimit: string;
}

export type AIProvider = 'gemini' | 'openai' | 'chrome-prompt';

export interface UserSettings {
  theme: ThemeMode;
  sidebarWidth: number;
  defaultLanguage: SupportedLanguage;
  aiProvider: AIProvider;
  apiKey: string;
  modelName: string;
  fontSize: 'xs' | 'sm' | 'base' | 'lg';
  hintsEnabled: boolean;
  autoGenerate: boolean;
  editorFontSize: number;
  editorWordWrap: boolean;
  editorMinimap: boolean;
  editorTabSize: number;
}

export interface CachedProblem {
  problemKey: string; // e.g. "1234_a"
  problem: StructuredProblem;
  timestamp: number;
}

// Saved code per problem per language
export interface CodeSnapshot {
  code: string;
  language: SupportedLanguage;
  timestamp: number;
}

// Dummy runtime value to prevent bundlers from stripping type-only module exports
export const IS_TYPES_MODULE = true;
