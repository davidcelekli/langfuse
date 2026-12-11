// @vitest-environment node

import { describe, expect, it } from "vitest";
import { type AggregatedScoreData } from "@langfuse/shared";
import Decimal from "decimal.js";
import { calculateNumericDiff } from "./calculateBaselineDiff";
import { computeScoreDiffs } from "./computeScoreDiffs";

const numeric = (value: number, id = "score-id"): AggregatedScoreData => ({
  type: "NUMERIC",
  values: [value],
  average: value,
  id,
});

const categorical = (
  values: string[],
  id: string | null = "score-id",
): AggregatedScoreData => ({
  type: "CATEGORICAL",
  values,
  valueCounts: values.map((value) => ({ value, count: 1 })),
  id,
});

describe("computeScoreDiffs", () => {
  it("reports the signed distance of a numeric score from the baseline", () => {
    expect(
      computeScoreDiffs(
        { up: numeric(0.75), down: numeric(0.25) },
        { up: numeric(0.5), down: numeric(0.5) },
      ),
    ).toEqual({
      up: { type: "NUMERIC", absoluteDifference: 0.25, direction: "+" },
      down: { type: "NUMERIC", absoluteDifference: 0.25, direction: "-" },
    });
  });

  it("reports a categorical move as from baseline to current", () => {
    expect(
      computeScoreDiffs(
        { verdict: categorical(["pass"]) },
        { verdict: categorical(["fail"]) },
      ),
    ).toEqual({
      verdict: {
        type: "CATEGORICAL",
        isDifferent: true,
        from: "fail",
        to: "pass",
      },
    });
  });

  it("shows no diff when a side has no score, values are equal, or types differ", () => {
    // A score missing from the baseline is not a move from zero.
    expect(computeScoreDiffs({ a: numeric(1) }, {})).toEqual({});
    expect(computeScoreDiffs({ a: numeric(1) }, null)).toEqual({});
    expect(
      computeScoreDiffs(
        { a: numeric(0.5), b: categorical(["pass"]) },
        { a: numeric(0.5), b: categorical(["pass"]) },
      ),
    ).toEqual({});
    expect(
      computeScoreDiffs({ a: numeric(1) }, { a: categorical(["1"]) }),
    ).toEqual({});
  });

  it("shows no diff for an aggregate of several scores", () => {
    // Multi-value aggregates carry no id; their first value does not stand for
    // the item, so no move is reported.
    expect(
      computeScoreDiffs(
        { a: categorical(["pass", "fail"], null) },
        { a: categorical(["fail"]) },
      ),
    ).toEqual({});
  });
});

describe("calculateNumericDiff", () => {
  it("compares Decimal costs by value", () => {
    const diff = calculateNumericDiff(
      new Decimal("0.0001"),
      new Decimal("0.0003"),
    );
    expect(diff).toMatchObject({ type: "NUMERIC", direction: "-" });
    expect(diff?.type === "NUMERIC" && diff.absoluteDifference).toBeCloseTo(
      0.0002,
      12,
    );
    expect(calculateNumericDiff(new Decimal("1.50"), 1.5)).toBeNull();
  });
});
