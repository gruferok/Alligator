import React from 'react';
import type { CustomEmojiItem } from '../core/rbac';

interface EmojiTokenProps {
  value: string;
  customEmojis?: CustomEmojiItem[];
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'w-4 h-4',
  sm: 'w-5 h-5',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
};

const TEXT_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'text-sm leading-none',
  sm: 'text-base leading-none',
  md: 'text-xl leading-none',
  lg: 'text-2xl leading-none',
};

export function findCustomEmoji(
  token: string,
  customEmojis: CustomEmojiItem[] = []
): CustomEmojiItem | undefined {
  if (!token) return undefined;
  const normalized = token.startsWith(':') && token.endsWith(':')
    ? token.slice(1, -1)
    : token;
  return customEmojis.find(
    (e) => e.name.toLowerCase() === normalized.toLowerCase() || e.id === token
  );
}

export const EmojiToken: React.FC<EmojiTokenProps> = ({
  value,
  customEmojis = [],
  size = 'sm',
}) => {
  const custom = findCustomEmoji(value, customEmojis);
  if (custom) {
    return (
      <img
        src={custom.imageDataUrl}
        alt={`:${custom.name}:`}
        title={`:${custom.name}:`}
        className={`${SIZE_CLASSES[size]} object-contain rounded inline-block align-middle shrink-0 select-none`}
      />
    );
  }
  return (
    <span className={`${TEXT_CLASSES[size]} inline-flex items-center justify-center select-none`}>
      {value}
    </span>
  );
};
