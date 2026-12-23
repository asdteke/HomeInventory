/** "Çekmece" ile "cekmece", "IŞIK" ile "isik" aynı sayılır. */
export function foldText(value: unknown): string {
    return String(value ?? '')
        .toLocaleLowerCase('tr')
        .replace(/ı/g, 'i')
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .trim();
}

/** Her kelime, alanlardan en az birinde geçmeli. Ad eşleşmesi öne çıkar. */
export function matchScore(query: string, name: string, ...rest: Array<string | null | undefined>): number {
    const words = foldText(query).split(/\s+/).filter(Boolean);
    if (!words.length) return 0;
    const foldedName = foldText(name);
    const haystack = [foldedName, ...rest.map(foldText)].join(' ');
    if (!words.every((word) => haystack.includes(word))) return 0;
    const whole = words.join(' ');
    if (foldedName === whole) return 5;
    if (foldedName.startsWith(whole)) return 4;
    if (words.every((word) => foldedName.split(/\s+/).some((part) => part.startsWith(word)))) return 3;
    return words.every((word) => foldedName.includes(word)) ? 2 : 1;
}
