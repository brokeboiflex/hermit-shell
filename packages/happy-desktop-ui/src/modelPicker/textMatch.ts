/**
 * Multi-tier ranked text matching ported directly from Paseo (`@getpaseo/protocol/search/text-match`).
 * Lower tier and offset values sort earlier (best match first).
 */

export interface MatchScore {
    tier: number;
    offset: number;
    spread?: number;
}

export interface FuzzyPolicy {
    maxEdits: number;
    transpositionsOnly: boolean;
}

export interface MatchOptions {
    fuzzy?: FuzzyPolicy | null;
    subsequence?: boolean;
}

export interface TextFieldsOptions {
    typoTolerant?: boolean;
    subsequence?: boolean;
}

const TIER_EXACT = 0;
const TIER_WHOLE_WORD = 1;
const TIER_PREFIX = 2;
const TIER_WORD_START = 3;
const TIER_SUBSTRING = 4;
const TIER_SUBSEQUENCE = 5;
const TIER_FUZZY = 6;

function isWordBoundaryChar(ch: string | undefined): boolean {
    if (ch === undefined) return true;
    return !/[a-z0-9]/.test(ch);
}

function scoreSubstringMatch(query: string, text: string): MatchScore | null {
    let best: MatchScore | null = null;
    let pos = 0;
    while (pos <= text.length - query.length) {
        const found = text.indexOf(query, pos);
        if (found === -1) break;
        const before = found > 0 ? text[found - 1] : undefined;
        const after = text[found + query.length];
        const startsAtBoundary = found === 0 || isWordBoundaryChar(before);
        const endsAtBoundary = after === undefined || isWordBoundaryChar(after);
        let tier: number;
        if (startsAtBoundary && endsAtBoundary) {
            tier = TIER_WHOLE_WORD;
        } else if (found === 0) {
            tier = TIER_PREFIX;
        } else if (startsAtBoundary) {
            tier = TIER_WORD_START;
        } else {
            tier = TIER_SUBSTRING;
        }
        if (!best || tier < best.tier || (tier === best.tier && found < best.offset)) {
            best = { tier, offset: found };
        }
        pos = found + 1;
    }
    return best;
}

function scoreSubsequenceMatch(query: string, text: string): MatchScore | null {
    let queryIndex = 0;
    let firstIndex = -1;
    let lastIndex = -1;
    for (let textIndex = 0; textIndex < text.length && queryIndex < query.length; textIndex += 1) {
        if (/\s/u.test(text[textIndex]!)) {
            queryIndex = 0;
            firstIndex = -1;
            lastIndex = -1;
            continue;
        }
        if (text[textIndex] !== query[queryIndex]) continue;
        if (firstIndex === -1) firstIndex = textIndex;
        lastIndex = textIndex;
        queryIndex += 1;
    }
    if (queryIndex !== query.length || firstIndex === -1) return null;
    return { tier: TIER_SUBSEQUENCE, offset: firstIndex, spread: lastIndex - firstIndex + 1 };
}

function boundedEditDistance(query: string, word: string, budget: number): number | null {
    if (Math.abs(query.length - word.length) > budget) return null;
    let twoRowsBack: number[] = [];
    let previousRow: number[] = Array.from({ length: word.length + 1 }, (_, index) => index);
    for (let queryIndex = 1; queryIndex <= query.length; queryIndex += 1) {
        const currentRow = [queryIndex];
        let rowBest = queryIndex;
        for (let wordIndex = 1; wordIndex <= word.length; wordIndex += 1) {
            const substitutionCost = query[queryIndex - 1] === word[wordIndex - 1] ? 0 : 1;
            let cost = Math.min(
                currentRow[wordIndex - 1]! + 1,
                previousRow[wordIndex]! + 1,
                previousRow[wordIndex - 1]! + substitutionCost,
            );
            const isTransposition =
                queryIndex > 1 &&
                wordIndex > 1 &&
                query[queryIndex - 1] === word[wordIndex - 2] &&
                query[queryIndex - 2] === word[wordIndex - 1];
            if (isTransposition) {
                cost = Math.min(cost, twoRowsBack[wordIndex - 2]! + 1);
            }
            currentRow.push(cost);
            rowBest = Math.min(rowBest, cost);
        }
        if (rowBest > budget) return null;
        twoRowsBack = previousRow;
        previousRow = currentRow;
    }
    const distance = previousRow[word.length]!;
    return distance <= budget ? distance : null;
}

function isAdjacentTransposition(query: string, word: string): boolean {
    if (query.length !== word.length) return false;
    let index = 0;
    while (index < query.length && query[index] === word[index]) index += 1;
    if (index >= query.length - 1) return false;
    if (query[index] !== word[index + 1] || query[index + 1] !== word[index]) return false;
    return query.slice(index + 2) === word.slice(index + 2);
}

export function fuzzyPolicyForToken(token: string): FuzzyPolicy | null {
    if (token.length <= 3) return null;
    if (token.length === 4) return { maxEdits: 1, transpositionsOnly: true };
    if (token.length <= 7) return { maxEdits: 1, transpositionsOnly: false };
    return { maxEdits: 2, transpositionsOnly: false };
}

function scoreFuzzyMatch(query: string, text: string, policy: FuzzyPolicy): MatchScore | null {
    if (policy.maxEdits <= 0 || query.length <= policy.maxEdits) return null;
    let best: MatchScore | null = null;
    const wordPattern = /[a-z0-9]+/g;
    let word = wordPattern.exec(text);
    while (word !== null) {
        const candidates = new Set([
            word[0],
            word[0].slice(0, query.length),
            word[0].slice(0, query.length + policy.maxEdits),
        ]);
        for (const candidate of candidates) {
            const distance = policy.transpositionsOnly
                ? isAdjacentTransposition(query, candidate)
                    ? 1
                    : null
                : boundedEditDistance(query, candidate, policy.maxEdits);
            if (distance === null) continue;
            const score: MatchScore = { tier: TIER_FUZZY, offset: word.index, spread: distance };
            if (!best || compareMatchScores(score, best) < 0) {
                best = score;
            }
        }
        word = wordPattern.exec(text);
    }
    return best;
}

export function scoreMatch(
    query: string,
    text: string,
    options: MatchOptions = {},
): MatchScore | null {
    if (!query) return { tier: TIER_EXACT, offset: 0 };
    const q = query.toLowerCase();
    const t = text.toLowerCase();
    if (t === q) return { tier: TIER_EXACT, offset: 0 };
    const substring = scoreSubstringMatch(q, t);
    const exact = substring ?? (options.subsequence === false ? null : scoreSubsequenceMatch(q, t));
    if (exact) return exact;
    const fuzzy = options.fuzzy;
    return fuzzy ? scoreFuzzyMatch(q, t, fuzzy) : null;
}

export function compareMatchScores(a: MatchScore, b: MatchScore): number {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.offset !== b.offset) return a.offset - b.offset;
    return (a.spread ?? 0) - (b.spread ?? 0);
}

export function tokenizeQuery(query: string): string[] {
    return query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter((token) => token.length > 0);
}

export function scoreTextFields(
    query: string,
    fields: readonly string[],
    options: TextFieldsOptions = {},
): MatchScore | null {
    const tokens = tokenizeQuery(query);
    if (tokens.length === 0) return { tier: TIER_EXACT, offset: 0 };
    const aggregate: MatchScore = { tier: TIER_EXACT, offset: 0, spread: 0 };
    for (const token of tokens) {
        const matchOptions: MatchOptions = {
            fuzzy: options.typoTolerant ? fuzzyPolicyForToken(token) : null,
            subsequence: options.subsequence,
        };
        let best: MatchScore | null = null;
        for (const field of fields) {
            const score = scoreMatch(token, field, matchOptions);
            if (score && (!best || compareMatchScores(score, best) < 0)) {
                best = score;
            }
        }
        if (!best) return null;
        aggregate.tier += best.tier;
        aggregate.offset += best.offset;
        aggregate.spread = (aggregate.spread ?? 0) + (best.spread ?? token.length);
    }
    return aggregate;
}
