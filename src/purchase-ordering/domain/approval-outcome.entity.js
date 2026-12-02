import { PurchaseOrder } from "./purchase-order.entity.js";
// US-TB10: lets a manager who lost the approval response after a disconnection
// check whether a specific decision already issued an order before retrying.
export class ApprovalOutcome {
  constructor(data) {
    Object.assign(this, data);
    this.orders = (data.orders ?? []).map((order) => new PurchaseOrder(order));
  }
  get issued() {
    return this.status === "Issued";
  }
}
