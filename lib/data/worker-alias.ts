/**
 * The dataset ships worker ids, not names. A picker full of `W-0090` is
 * unreadable, so each id gets a stable display alias — same id, same name,
 * every render. It's a label, not data: occupation and city travel with it
 * everywhere it's shown.
 */

const FIRST_NAMES = [
  "Marcus", "Priya", "Dev", "Amara", "Tomas", "Leila", "Owen", "Nadia",
  "Reza", "Ines", "Kofi", "Hana", "Beatriz", "Yusuf", "Mira", "Diego",
  "Sana", "Elias", "Rosa", "Kwame", "Anika", "Luca", "Fatima", "Noor",
  "Andre", "Chidi", "Emine", "Rafael", "Thandi", "Jonas", "Mei", "Ivan",
];

const LAST_INITIALS = "ABCDEFGHIJKLMNOPRSTVWZ";

export function workerAlias(workerId: string): string {
  let hash = 2166136261;
  for (let i = 0; i < workerId.length; i++) {
    hash ^= workerId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash >>>= 0;
  const first = FIRST_NAMES[hash % FIRST_NAMES.length];
  const initial = LAST_INITIALS[(hash >>> 8) % LAST_INITIALS.length];
  return `${first} ${initial}.`;
}
