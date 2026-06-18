import { SPAM_PATTERNS, LINK_PATTERN } from '../../config/constants';

export interface FilterResult {
  passed: boolean;
  reason?: string;
}

export interface FilterConfig {
  filterSpam: boolean;
  filterLinks: boolean;
  filterMaxLen: number;
  blockedWords: string[];
}

/**
 * Check if a comment passes the configured filters.
 */
export function filterComment(content: string, config: FilterConfig): FilterResult {
  if (!content || content.trim().length === 0) {
    return { passed: false, reason: 'empty' };
  }

  // Max length check
  if (content.length > config.filterMaxLen) {
    return { passed: false, reason: `exceeds_max_length_${config.filterMaxLen}` };
  }

  // Link filter
  if (config.filterLinks && LINK_PATTERN.test(content)) {
    return { passed: false, reason: 'contains_link' };
  }

  // Spam filter
  if (config.filterSpam) {
    for (const pattern of SPAM_PATTERNS) {
      if (pattern.test(content)) {
        return { passed: false, reason: 'spam_detected' };
      }
    }
  }

  // Blocked words filter
  if (config.blockedWords.length > 0) {
    const lowerContent = content.toLowerCase();
    for (const word of config.blockedWords) {
      if (lowerContent.includes(word.toLowerCase())) {
        return { passed: false, reason: `blocked_word` };
      }
    }
  }

  return { passed: true };
}

/**
 * Clean display name for safe rendering (strip special chars).
 */
export function sanitizeDisplayName(name: string): string {
  return name
    .replace(/[<>]/g, '') // XSS prevention
    .trim()
    .slice(0, 50) // Max display name length
    || 'Anonymous';
}
