import { nanoid } from 'nanoid';
import { WIDGET_KEY_LENGTH } from '../config/constants';

export function generateWidgetKey(): string {
  return nanoid(WIDGET_KEY_LENGTH);
}

export function extractUsernameFromUrl(input: string): string {
  // Handle full URLs: https://www.tiktok.com/@username/live
  const urlMatch = input.match(/tiktok\.com\/@([^/?\s]+)/);
  if (urlMatch) return urlMatch[1];

  // Handle @username format
  const atMatch = input.match(/^@?([a-zA-Z0-9_.]+)$/);
  if (atMatch) return atMatch[1];

  // Treat as raw username
  return input.replace(/^@/, '').trim();
}

function cleanTextForTTS(text: string): string {
  let cleaned = text;

  // Remove URLs
  cleaned = cleaned.replace(/https?:\/\/[^\s]+/g, '');

  // Remove @mentions
  cleaned = cleaned.replace(/@[\w.]+/g, '');

  // Remove common emoji sequences (basic unicode emoji ranges)
  cleaned = cleaned.replace(
    /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE00}-\u{FE0F}\u{1F900}-\u{1F9FF}\u{200D}\u{20E3}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}]/gu,
    ''
  );

  // Remove zero-width characters
  cleaned = cleaned.replace(/[​-‍﻿]/g, '');

  // Collapse multiple spaces
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  return cleaned;
}

export function formatCommentForTTS(
  content: string,
  displayName: string | null,
  ttsReadName: boolean,
  ttsPrefix: string
): string {
  const cleanContent = cleanTextForTTS(content);
  if (!cleanContent) return '';

  const parts: string[] = [];

  if (ttsReadName && displayName) {
    parts.push(`${displayName} ${ttsPrefix}`);
  }

  parts.push(cleanContent);

  return parts.join(' ');
}

export function parseBlockedWords(jsonStr: string): string[] {
  try {
    const parsed = JSON.parse(jsonStr);
    if (Array.isArray(parsed)) {
      return parsed.filter((w): w is string => typeof w === 'string');
    }
  } catch {
    // ignore
  }
  return [];
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
