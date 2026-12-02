// US-TB09: a one-off purchase request can be saved as an incomplete draft and
// completed later, in one or more sittings, before it is submitted.
export class PurchaseRequestDraft {
  constructor(data) {
    Object.assign(this, data);
  }
  get submitted() {
    return Boolean(this.requestId);
  }
}
