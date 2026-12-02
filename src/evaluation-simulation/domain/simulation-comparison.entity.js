export class SimulationComparison {
  constructor(data) {
    Object.assign(this, data);
    this.inputDifferences = data.inputDifferences ?? [];
    this.criteria = data.criteria ?? [];
    this.suppliers = data.suppliers ?? [];
  }
  // US-TB03: a leader change can only be attributed to the weights when every other input matches.
  get explainedByWeights() {
    return this.canAttributeChangesToWeights;
  }
}
