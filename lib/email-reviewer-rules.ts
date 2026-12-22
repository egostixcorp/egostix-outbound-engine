export type EmailReviewCategory = 'spam' | 'promotions' | 'deliverability' | 'copy';

export type EmailReviewViewerContext = 'mailbox' | 'template' | 'campaign' | 'pipeline';

export type EmailRuleStatus = 'pass' | 'warn' | 'fail';

export interface EmailReviewInput {
  subject: string;
  body: string;
  recipients?: string[];
  activeFromEmail?: string;
  format?: 'plain' | 'html';
  viewer?: EmailReviewViewerContext;
}

export interface ParsedEmailContext {
  subject: string;
  body: string;
  combinedText: string;
  recipients: string[];
  activeFromEmail: string;
  format: 'plain' | 'html';
  viewer: EmailReviewViewerContext;
  words: string[];
  wordCount: number;
  first20Words: string;
  urls: string[];
  youCount: number;
  iWeCount: number;
  questionCount: number;
  unresolvedVars: string[];
  htmlTagsDetected: string[];
}

export interface EmailRuleOutcome {
  status: EmailRuleStatus;
  penalty: number;
  summary: string;
  matchedTerms?: string[];
  suggestion?: string;
}

export interface EmailReviewRule {
  id: string;
  label: string;
  category: EmailReviewCategory;
  maxPenalty: number;
  severityOnFail: 'fail' | 'warn';
  appliesTo?: EmailReviewViewerContext[];
  evaluate: (ctx: ParsedEmailContext) => EmailRuleOutcome;
}

const PROMOTIONAL_PHRASES = [
  'limited time',
  'special offer',
  'exclusive deal',
  'discount',
  'click here',
  'buy now',
  'free trial',
  'boost your revenue',
  'save big',
  'order now',
  'sign up today',
  'claim your',
];

const SPAM_TRIGGER_PHRASES = [
  'guaranteed',
  '100% free',
  'act now',
  'no risk',
  'urgent',
  'risk-free',
  'winner',
  'congratulations',
  'make money',
  'double your',
  'no obligation',
];

const GENERIC_OPENERS = [
  'hope you are doing well',
  "hope you're doing well",
  'hope this email finds you well',
  'i hope this finds you',
  'my name is',
  'i am reaching out because',
  "i'm reaching out because",
  'just wanted to reach out',
];

const MARKETING_FOOTER_PHRASES = [
  'unsubscribe here',
  'click to unsubscribe',
  'manage preferences',
  'opt out here',
  'update your preferences',
  'view in browser',
];

const TRACKING_LINK_PATTERNS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'bit.ly/',
  'tinyurl.com/',
  'linktr.ee/',
  'click.',
  'track.',
];

function findPhraseMatches(haystack: string, phrases: string[]): string[] {
  const lower = haystack.toLowerCase();
  return phrases.filter((phrase) => lower.includes(phrase));
}

export const DEFAULT_EMAIL_REVIEW_RULES: EmailReviewRule[] = [
  {
    id: 'word-count',
    label: 'Cold Email Length (35-75 words)',
    category: 'copy',
    maxPenalty: 15,
    severityOnFail: 'warn',
    evaluate: (ctx) => {
      if (ctx.wordCount === 0) {
        return {
          status: 'warn',
          penalty: 10,
          summary: 'Draft body is empty.',
          suggestion: 'Aim for 35-50 words (hard cap 75) for Email 1.',
        };
      }
      if (ctx.wordCount >= 35 && ctx.wordCount <= 50) {
        return {
          status: 'pass',
          penalty: 0,
          summary: `${ctx.wordCount} words — ideal Email 1 sweet spot (35-50).`,
        };
      }
      if (ctx.wordCount > 50 && ctx.wordCount <= 75) {
        return {
          status: 'pass',
          penalty: 2,
          summary: `${ctx.wordCount} words — within 75-word cap.`,
        };
      }
      if (ctx.wordCount > 75 && ctx.wordCount <= 125) {
        return {
          status: 'warn',
          penalty: 10,
          summary: `${ctx.wordCount} words — above the 75-word Email 1 cap.`,
          suggestion: 'Tighten to 35-50 words so mobile & AI summaries stay crisp.',
        };
      }
      if (ctx.wordCount > 125) {
        return {
          status: 'warn',
          penalty: 15,
          summary: `${ctx.wordCount} words — too long for cold outbound (>125 words).`,
          suggestion: 'Cut background pitch and keep only relevance + 1 question.',
        };
      }
      return {
        status: 'warn',
        penalty: 6,
        summary: `${ctx.wordCount} words — very short (<35 words).`,
        suggestion: 'Ensure you include clear context and a low-friction CTA.',
      };
    },
  },
  {
    id: 'ai-summary-opener',
    label: 'First 20 Words (AI Summary Opener)',
    category: 'copy',
    maxPenalty: 10,
    severityOnFail: 'warn',
    evaluate: (ctx) => {
      if (!ctx.first20Words.trim()) {
        return {
          status: 'warn',
          penalty: 5,
          summary: 'No opening sentence yet.',
        };
      }
      const matched = findPhraseMatches(ctx.first20Words, GENERIC_OPENERS);
      if (matched.length > 0) {
        return {
          status: 'warn',
          penalty: 10,
          summary: 'Generic opener weakens Gmail / Apple Mail AI summary preview.',
          matchedTerms: matched,
          suggestion: 'Lead with a specific observation about their company or role.',
        };
      }
      return {
        status: 'pass',
        penalty: 0,
        summary: 'Opening 20 words jump straight to relevance.',
      };
    },
  },
  {
    id: 'reader-focus-ratio',
    label: 'Reader Focus (You/Your vs I/We)',
    category: 'copy',
    maxPenalty: 10,
    severityOnFail: 'warn',
    evaluate: (ctx) => {
      if (ctx.wordCount < 15) {
        return {
          status: 'pass',
          penalty: 0,
          summary: 'Waiting for more copy to measure pronoun ratio.',
        };
      }
      if (ctx.youCount === 0 && ctx.iWeCount > 0) {
        return {
          status: 'warn',
          penalty: 10,
          summary: `0 "you/your" vs ${ctx.iWeCount} "I/we/our" mentions.`,
          suggestion: 'Reframe sentences around the prospect instead of your agency.',
        };
      }
      if (ctx.iWeCount > ctx.youCount + 1) {
        return {
          status: 'warn',
          penalty: 8,
          summary: `Self-focused (${ctx.iWeCount} I/we vs ${ctx.youCount} you/your).`,
          suggestion: 'Aim for you/your to equal or outnumber I/we.',
        };
      }
      return {
        status: 'pass',
        penalty: 0,
        summary: `Balanced reader focus (${ctx.youCount} you/your vs ${ctx.iWeCount} I/we).`,
      };
    },
  },
  {
    id: 'single-cta',
    label: 'Single Low-Friction CTA',
    category: 'copy',
    maxPenalty: 10,
    severityOnFail: 'warn',
    evaluate: (ctx) => {
      if (ctx.wordCount < 15) {
        return {
          status: 'pass',
          penalty: 0,
          summary: 'Add a clear single question before sending.',
        };
      }
      if (ctx.questionCount === 0) {
        return {
          status: 'warn',
          penalty: 8,
          summary: 'No question/CTA detected in body.',
          suggestion: 'End with one low-friction question (e.g., "Worth a quick look?").',
        };
      }
      if (ctx.questionCount > 2) {
        return {
          status: 'warn',
          penalty: 10,
          summary: `${ctx.questionCount} questions detected — competing CTAs reduce replies.`,
          suggestion: 'Keep exactly 1 clear question.',
        };
      }
      return {
        status: 'pass',
        penalty: 0,
        summary: `${ctx.questionCount} clear CTA question detected.`,
      };
    },
  },
  {
    id: 'link-count',
    label: 'Link Count & Redirects (0-1 max)',
    category: 'promotions',
    maxPenalty: 25,
    severityOnFail: 'fail',
    evaluate: (ctx) => {
      const trackingHits = findPhraseMatches(ctx.urls.join(' '), TRACKING_LINK_PATTERNS);
      if (ctx.urls.length > 1) {
        return {
          status: 'fail',
          penalty: 25,
          summary: `${ctx.urls.length} URLs found — strong Gmail Promotions trigger.`,
          matchedTerms: ctx.urls.slice(0, 4),
          suggestion: 'Use 0 links in Email 1 (or at most 1 plain domain link).',
        };
      }
      if (trackingHits.length > 0) {
        return {
          status: 'fail',
          penalty: 20,
          summary: 'Shortened or UTM-tracked URL detected.',
          matchedTerms: trackingHits,
          suggestion: 'Replace with a clean direct URL or remove the link.',
        };
      }
      if (ctx.urls.length === 1) {
        return {
          status: 'warn',
          penalty: 5,
          summary: '1 URL detected — acceptable, though 0 links maximizes Primary inbox.',
          matchedTerms: ctx.urls,
        };
      }
      return {
        status: 'pass',
        penalty: 0,
        summary: '0 links — optimal for Primary inbox placement.',
      };
    },
  },
  {
    id: 'plain-text-structure',
    label: 'Plain-Text Only (No HTML / Images)',
    category: 'promotions',
    maxPenalty: 20,
    severityOnFail: 'fail',
    evaluate: (ctx) => {
      if (ctx.format === 'html' || ctx.htmlTagsDetected.length > 0) {
        return {
          status: 'fail',
          penalty: 20,
          summary: 'HTML markup or image tags detected in draft.',
          matchedTerms: ctx.htmlTagsDetected,
          suggestion: 'Send pure plain text with zero images, buttons, or HTML layout.',
        };
      }
      return {
        status: 'pass',
        penalty: 0,
        summary: 'Clean plain-text payload (no embedded HTML or images).',
      };
    },
  },
  {
    id: 'promotional-buzzwords',
    label: 'Promotional Buzzwords',
    category: 'promotions',
    maxPenalty: 20,
    severityOnFail: 'fail',
    evaluate: (ctx) => {
      const matched = findPhraseMatches(ctx.combinedText, PROMOTIONAL_PHRASES);
      if (matched.length >= 2) {
        return {
          status: 'fail',
          penalty: 20,
          summary: `${matched.length} promotional phrases trigger Gmail Promotions tab.`,
          matchedTerms: matched,
          suggestion: 'Rewrite using conversational, peer-to-peer language.',
        };
      }
      if (matched.length === 1) {
        return {
          status: 'warn',
          penalty: 12,
          summary: `Promotional phrase detected: "${matched[0]}".`,
          matchedTerms: matched,
          suggestion: 'Remove salesy phrasing to stay in the Primary tab.',
        };
      }
      return {
        status: 'pass',
        penalty: 0,
        summary: 'No promotional buzzwords found.',
      };
    },
  },
  {
    id: 'marketing-footer',
    label: 'No Bulk Unsubscribe Footer',
    category: 'promotions',
    maxPenalty: 15,
    severityOnFail: 'warn',
    evaluate: (ctx) => {
      const matched = findPhraseMatches(ctx.body, MARKETING_FOOTER_PHRASES);
      if (matched.length > 0) {
        return {
          status: 'warn',
          penalty: 15,
          summary: 'Newsletter-style opt-out footer signals bulk/Promotions traffic.',
          matchedTerms: matched,
          suggestion: 'Use a plain-text line like "Let me know if this isn\'t relevant."',
        };
      }
      return {
        status: 'pass',
        penalty: 0,
        summary: 'No bulk-marketing footer detected.',
      };
    },
  },
  {
    id: 'spam-triggers',
    label: 'Spam Triggers, ALL-CAPS & Punctuation',
    category: 'spam',
    maxPenalty: 25,
    severityOnFail: 'fail',
    evaluate: (ctx) => {
      const spamHits = findPhraseMatches(ctx.combinedText, SPAM_TRIGGER_PHRASES);
      const shoutyWords = (ctx.combinedText.match(/\b[A-Z]{4,}\b/g) || []).filter(
        (w) => !['HTML', 'HTTP', 'HTTPS', 'SaaS', 'B2B', 'B2C', 'ROI', 'KPI'].includes(w)
      );
      const excessivePunct = ctx.combinedText.match(/[!?]{2,}/g) || [];
      const matched = [...spamHits, ...shoutyWords.slice(0, 3), ...excessivePunct.slice(0, 2)];

      if (spamHits.length > 0 || shoutyWords.length >= 2 || excessivePunct.length > 0) {
        return {
          status: 'fail',
          penalty: 25,
          summary: 'High-risk spam triggers, ALL-CAPS, or repeated punctuation.',
          matchedTerms: matched,
          suggestion: 'Use normal sentence casing, single punctuation, and remove hype claims.',
        };
      }
      if (shoutyWords.length === 1) {
        return {
          status: 'warn',
          penalty: 8,
          summary: `ALL-CAPS word "${shoutyWords[0]}" can look automated.`,
          matchedTerms: shoutyWords,
          suggestion: 'Switch to normal casing.',
        };
      }
      return {
        status: 'pass',
        penalty: 0,
        summary: 'No spam trigger words, ALL-CAPS, or excessive punctuation.',
      };
    },
  },
  {
    id: 'unresolved-variables',
    label: 'Unresolved Template Variables',
    category: 'deliverability',
    maxPenalty: 30,
    severityOnFail: 'fail',
    evaluate: (ctx) => {
      if (ctx.unresolvedVars.length > 0) {
        return {
          status: 'fail',
          penalty: 30,
          summary: `${ctx.unresolvedVars.length} unresolved {{variable}} token(s) left in draft.`,
          matchedTerms: ctx.unresolvedVars,
          suggestion: 'Select a lead or replace placeholder tokens before sending.',
        };
      }
      return {
        status: 'pass',
        penalty: 0,
        summary: 'All template variables resolved.',
      };
    },
  },
];
