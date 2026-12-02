import { requireCondition } from "../../shared/domain/domain-error.js";
const operators = ["Equals", "Contains", "GreaterThanOrEqual", "LessThanOrEqual"];
const validReason = (value) => {
  const text = (value ?? "").trim();
  return text.length > 0 && text.length <= 2000;
};
// US-TB01: a specialist proposes a structured change to a requirement (operator,
// expected value, unit); a purchasing manager must accept or reject it before it
// is applied, instead of the specialist revising it directly.
export class RequirementProposal {
  constructor(data) {
    Object.assign(this, data);
  }
  get pending() {
    return this.status === "Pending";
  }
  canBeDecidedBy(session) {
    return this.pending && session.manager;
  }
  static validateProposal(current, proposed, reason) {
    const same = (a, b) => (a ?? "").trim() === (b ?? "").trim();
    requireCondition(
      !(
        proposed.operator === current.operator &&
        same(proposed.expectedValue, current.expectedValue) &&
        same(proposed.unitOfMeasure, current.unitOfMeasure)
      ),
      "unchangedRequirement",
    );
    requireCondition(
      operators.includes(proposed.operator) &&
        proposed.expectedValue.trim().length > 0 &&
        proposed.expectedValue.trim().length <= 250 &&
        (proposed.unitOfMeasure ?? "").trim().length <= 30,
      "invalidRequirement",
    );
    requireCondition(validReason(reason), "reasonRequired");
  }
  static validateDecision(reason) {
    requireCondition(validReason(reason), "reasonRequired");
  }
}
