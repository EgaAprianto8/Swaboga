import assert from "node:assert/strict";
import test from "node:test";

import {
  ONBOARDING_STEPS,
  suggestTargetWeightKg,
  validateOnboardingStep,
} from "./onboarding";

test("ONBOARDING_STEPS follows gender -> body -> activity -> goal -> target -> reveal sequence", () => {
  assert.deepEqual(
    ONBOARDING_STEPS.map((s) => s.id),
    ["gender", "body", "activity", "goal", "target", "reveal"]
  );
});

test("suggestTargetWeightKg computes sensible goal-aware defaults", () => {
  assert.equal(suggestTargetWeightKg(70, "lose"), 67);
  assert.equal(suggestTargetWeightKg(70, "maintain"), 70);
  assert.equal(suggestTargetWeightKg(70, "gain"), 73);
  assert.equal(suggestTargetWeightKg(36, "lose"), 35);
});

test("validateOnboardingStep validates body metrics on step 1 and target weight on step 4", () => {
  assert.equal(
    validateOnboardingStep(1, {
      age: 10,
      heightCm: 170,
      weightKg: 65,
      targetWeightKg: 65,
    }),
    "Usia harus antara 12 hingga 100 tahun."
  );
  assert.equal(
    validateOnboardingStep(1, {
      age: 24,
      heightCm: 170,
      weightKg: 65,
      targetWeightKg: 62,
    }),
    null
  );
  assert.equal(
    validateOnboardingStep(4, {
      age: 24,
      heightCm: 170,
      weightKg: 65,
      targetWeightKg: 20,
    }),
    "Target berat badan harus antara 30 hingga 250 kg."
  );
});
