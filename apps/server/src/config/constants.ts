export const WIDGET_KEY_LENGTH = 16;

export const COMMENT_TYPES = {
  TEXT: 'text',
  GIFT: 'gift',
  LIKE: 'like',
  FOLLOW: 'follow',
  SHARE: 'share',
} as const;

export const SPAM_PATTERNS = [
  /(.)\1{5,}/i, // repeated characters: aaaaaaa
  /^(.)\1+$/i,  // entire message is one repeated char
  /(.{2,})\1{3,}/i, // repeated phrases
];

export const LINK_PATTERN = /https?:\/\/[^\s]+|www\.[^\s]+/i;
