const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * A made-up code of the given length for the device dialogs' fixtures: the real
 * format's `HPAIR1` mark, then capital letters and digits. It is the same text
 * every time, and no Happy Agent would take it.
 */
export function deviceCodeFixture(length: number): string {
    let code = "HPAIR1";
    for (let index = 0; code.length < length; index++)
        code += ALPHABET[(index * 7 + Math.floor(index / 5) * 3) % ALPHABET.length];
    return code;
}
