export function randomString(length = 21): string {
  return Array.from({ length }, () => {
    const value = Math.floor(Math.random() * 256) & 63;

    return value < 36
      ? value.toString(36)
      : value < 62
        ? (value - 26).toString(36).toUpperCase()
        : value > 62 ? "-" : "_";
  }).join("");
}

export const randomNumber = (min: number, max: number): number => {
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

export const randomUniqueNumber = (min: number, max: number): () => number => {
  const mentionedNumber: number[] = [];

  return function () {
    while (true) {
      const random = Math.floor(Math.random() * (max - min + 1)) + min;

      if (!mentionedNumber.includes(random)) {
        mentionedNumber.push(random);
        return random;
      }
    }
  };
};

export const randomOnePick = <T>(arr: T[]): T | undefined => {
  return arr[Math.floor(Math.random() * arr.length)];
}; 

export const randomPicks = <T>(arr: T[], count: number): T[] => {
  if (!arr || arr.length === 0) return [];
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
};

