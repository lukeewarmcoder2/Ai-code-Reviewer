import type { AIReviewResult } from "@/components/results/ResultsTabs";

export const SAMPLE_PREVIEW_CODE = `function findMax(arr) {
  let max = 0;
  for (let i = 0; i <= arr.length; i++) {
    if (arr[i] > max) {
      max = arr[i];
    }
  }
  return max;
}

function getUser(db, name) {
  return db.query("SELECT * FROM users WHERE name = '" + name + "'");
}
`;

export const SAMPLE_PREVIEW_RESULT: AIReviewResult = {
    qualityScore: 46,
    bugs: [
        "Off-by-one loop condition (i <= arr.length) reads arr[arr.length] as undefined on the final iteration.",
        "Initializing max = 0 returns the wrong result (0) for arrays containing only negative numbers, e.g. [-10, -3].",
        "Empty arrays are not guarded — returning 0 instead of throwing or returning undefined masks caller bugs.",
    ],
    complexity: {
        time: "O(n)",
        space: "O(1)",
        explanation:
            "findMax performs a single linear scan across all n elements while maintaining a single scalar accumulator (max), yielding linear time growth (2.0× per doubled input) and constant auxiliary memory.",
    },
    cleanCode: [
        "Prefer Math.max or Array.prototype.reduce with explicit empty-array handling over a manual index loop.",
        "Validate input types early (Array.isArray) so invalid inputs fail deterministically.",
        "Use parameterized repository methods instead of inline query assembly.",
    ],
    security: [
        "Critical SQL Injection risk in getUser(): concatenating unsanitized `name` directly into the SQL string allows arbitrary query execution.",
    ],
    optimization: [
        "Short-circuit empty arrays before iterating, and prefer a tight for..of loop (no spread stack overflow on large arrays > 100k items).",
    ],
    improvedCode: `function findMax(arr) {
  if (!Array.isArray(arr) || arr.length === 0) {
    return undefined;
  }

  let max = arr[0];
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] > max) {
      max = arr[i];
    }
  }
  return max;
}

function getUser(db, name) {
  return db.query("SELECT * FROM users WHERE name = ?", [name]);
}
`,
};
