import type { CopyWithPhotosWrite } from "@types";

export type TestResult = NonNullable<CopyWithPhotosWrite["test_events"]>[number]["data"]["result"];

export const testResultLabels = {
  pass: "Pass", fail: "Fail", intermittent: "Intermittent", untested: "Untested",
} satisfies Record<TestResult, string>;
