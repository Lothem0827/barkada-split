export const AVATAR_TONES = [
  "bg-l2 text-foreground",
  "bg-brand text-brand-foreground",
  "bg-avatar-blue text-brand-foreground",
  "bg-l1 text-foreground",
  "bg-l3 text-foreground",
  "bg-l4 text-brand-foreground",
] as const

export function avatarToneAt(index: number) {
  return AVATAR_TONES[index % AVATAR_TONES.length]
}
