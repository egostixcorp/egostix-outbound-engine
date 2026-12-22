import {
  DEFAULT_EMAIL_REVIEW_RULES,
  EmailReviewCategory,
  EmailReviewInput,
  EmailReviewRule,
  EmailRuleOutcome,
  ParsedEmailContext,
} from '@/lib/email-reviewer-rules';

export type EmailPlacementPrediction = 'Primary' | 'Promotions Risk' | 'Spam Risk';

export interface EvaluatedEmailRule extends EmailRuleOutcome {
  id: string;
  label: string;
  category: EmailReviewCategory;
  maxPenalty: number;
}

export interface EmailReviewReport {
  score: number;
  placement: EmailPlacementPrediction;
  stats: {
    wordCount: number;
    first20Words: string;
    linkCount: number;
    youCount: number;
    iWeCount: number;
    questionCount: number;
    unresolvedVarCount: number;
  };
  results: EvaluatedEmailRule[];
  groupedResults: Record<EmailReviewCategory, EvaluatedEmailRule[]>;
  failCount: number;
  warnCount: number;
  passCount: number;
}

export function parseEmailContext(input: EmailReviewInput): ParsedEmailContext {
  const subject = input.subject || '';
  const body = input.body || '';
  const combinedText = `${subject}\n${body}`.trim();

  const words = body
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  const first20Words = words.slice(0, 20).join(' ');

  const urlRegex = /https?:\/\/[^\s)>\]"']+|www\.[^\s)>\]"']+/gi;
  const urls = Array.from(new Set(combinedText.match(urlRegex) || []));

  const youMatches = body.match(/\b(you|your|yours|you're|you've|you'll)\b/gi) || [];
  const iWeMatches = body.match(/\b(i|we|our|ours|my|mine|us|i'm|we're|i've|we've)\b/gi) || [];

  const questionCount = (body.match(/\?/g) || []).length;
  const unresolvedVars = Array.from(new Set(combinedText.match(/\{\{[^}]+\}\}/g) || []));
  const htmlTagsDetected = Array.from(
    new Set(combinedText.match(/<\/?(?:img|table|tr|td|div|span|a|style|script|font)\b[^>]*>/gi) || [])
  );

  return {
    subject,
    body,
    combinedText,
    recipients: input.recipients || [],
    activeFromEmail: input.activeFromEmail || '',
    format: input.format || 'plain',
    viewer: input.viewer || 'mailbox',
    words,
    wordCount: words.length,
    first20Words,
    urls,
    youCount: youMatches.length,
    iWeCount: iWeMatches.length,
    questionCount,
    unresolvedVars,
    htmlTagsDetected,
  };
}

export function evaluateEmailRules(
  input: EmailReviewInput,
  rules: EmailReviewRule[] = DEFAULT_EMAIL_REVIEW_RULES
): EmailReviewReport {
  const ctx = parseEmailContext(input);
  const activeRules = rules.filter(
    (rule) => !rule.appliesTo || rule.appliesTo.includes(ctx.viewer)
  );

  const results: EvaluatedEmailRule[] = activeRules.map((rule) => {
    const outcome = rule.evaluate(ctx);
    return {
      id: rule.id,
      label: rule.label,
      category: rule.category,
      maxPenalty: rule.maxPenalty,
      ...outcome,
    };
  });

  const totalPenalty = results.reduce((sum, item) => sum + Math.max(0, item.penalty), 0);
  const score = Math.max(0, Math.min(100, 100 - totalPenalty));

  const failCount = results.filter((r) => r.status === 'fail').length;
  const warnCount = results.filter((r) => r.status === 'warn').length;
  const passCount = results.filter((r) => r.status === 'pass').length;

  const hasSpamOrDeliverabilityFail = results.some(
    (r) => (r.category === 'spam' || r.category === 'deliverability') && r.status === 'fail'
  );
  const hasPromotionsIssue = results.some(
    (r) => r.category === 'promotions' && (r.status === 'fail' || r.status === 'warn')
  );

  let placement: EmailPlacementPrediction = 'Primary';
  if (hasSpamOrDeliverabilityFail || score < 50) {
    placement = 'Spam Risk';
  } else if (hasPromotionsIssue || score < 75) {
    placement = 'Promotions Risk';
  }

  const groupedResults: Record<EmailReviewCategory, EvaluatedEmailRule[]> = {
    spam: [],
    promotions: [],
    deliverability: [],
    copy: [],
  };

  for (const item of results) {
    groupedResults[item.category].push(item);
  }

  return {
    score,
    placement,
    stats: {
      wordCount: ctx.wordCount,
      first20Words: ctx.first20Words,
      linkCount: ctx.urls.length,
      youCount: ctx.youCount,
      iWeCount: ctx.iWeCount,
      questionCount: ctx.questionCount,
      unresolvedVarCount: ctx.unresolvedVars.length,
    },
    results,
    groupedResults,
    failCount,
    warnCount,
    passCount,
  };
}
