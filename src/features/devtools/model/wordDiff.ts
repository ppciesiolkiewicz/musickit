/*
 * Which words of a text changed: the change previews (/admin/content/changes) compare what a page says now with what it
 * will say, and mark the words that go on one side and the new ones on the other. Pure.
 */

export interface WordDiff {
  /** one flag for each word of the old text: true when it goes */
  gone: boolean[];
  /** one flag for each word of the new text: true when it is new */
  added: boolean[];
}

/** Compares two lists of words. One kept word alone between two changes ("the", "a") counts as changed, so a rewritten sentence reads as one mark. */
export function wordDiff(before: string[], after: string[]): WordDiff {
  const n = before.length, m = after.length;
  // longest common run of words left from (i, j)
  const len = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) len[i][j] = before[i] === after[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  }
  const gone = new Array<boolean>(n).fill(true);
  const added = new Array<boolean>(m).fill(true);
  const kept: [number, number][] = [];
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (before[i] === after[j]) kept.push([i++, j++]);
    else if (len[i + 1][j] >= len[i][j + 1]) i++;
    else j++;
  }
  kept.forEach(([i, j], k) => {
    const prev = kept[k - 1], next = kept[k + 1];
    const joined = (prev && prev[0] === i - 1 && prev[1] === j - 1) || (next && next[0] === i + 1 && next[1] === j + 1);
    const atEdge = (i === 0 && j === 0) || (i === n - 1 && j === m - 1);
    if (joined || atEdge) gone[i] = added[j] = false;
  });
  return { gone, added };
}
