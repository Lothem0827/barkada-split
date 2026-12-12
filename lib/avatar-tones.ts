const AVATAR_FILL_600 = [
  "bg-red-600 text-white",
  "bg-orange-600 text-white",
  "bg-amber-600 text-white",
  "bg-yellow-600 text-white",
  "bg-lime-600 text-white",
  "bg-green-600 text-white",
  "bg-emerald-600 text-white",
  "bg-teal-600 text-white",
  "bg-cyan-600 text-white",
  "bg-sky-600 text-white",
  "bg-blue-600 text-white",
  "bg-indigo-600 text-white",
  "bg-violet-600 text-white",
  "bg-purple-600 text-white",
  "bg-fuchsia-600 text-white",
  "bg-pink-600 text-white",
  "bg-rose-600 text-white",
] as const

const AVATAR_FILL_800 = [
  "bg-red-800 text-white",
  "bg-orange-800 text-white",
  "bg-amber-800 text-white",
  "bg-yellow-800 text-white",
  "bg-lime-800 text-white",
  "bg-green-800 text-white",
  "bg-emerald-800 text-white",
  "bg-teal-800 text-white",
  "bg-cyan-800 text-white",
  "bg-sky-800 text-white",
  "bg-blue-800 text-white",
  "bg-indigo-800 text-white",
  "bg-violet-800 text-white",
  "bg-purple-800 text-white",
  "bg-fuchsia-800 text-white",
  "bg-pink-800 text-white",
  "bg-rose-800 text-white",
] as const

export const AVATAR_TONES = [...AVATAR_FILL_600, ...AVATAR_FILL_800] as const

export function avatarToneAt(index: number) {
  const count = AVATAR_TONES.length
  const slot = ((index % count) + count) % count
  return AVATAR_TONES[slot]
}

export function avatarToneForName(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  }
  return AVATAR_FILL_600[hash % AVATAR_FILL_600.length]
}
