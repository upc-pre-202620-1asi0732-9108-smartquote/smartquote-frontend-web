import { PurchaseRequestDraft } from "../domain/purchase-request-draft.entity.js";
export class HttpPurchaseRequestDraftRepository {
  constructor(http) {
    this.http = http;
  }
  async list(signal) {
    return (
      await this.http.request("/purchase-request-drafts?page=1&pageSize=100", { signal })
    ).map((dto) => new PurchaseRequestDraft(dto));
  }
  async get(draftId, signal) {
    return new PurchaseRequestDraft(
      await this.http.request(`/purchase-request-drafts/${draftId}`, { signal }),
    );
  }
  async create(content) {
    return new PurchaseRequestDraft(
      await this.http.request("/purchase-request-drafts", {
        method: "POST",
        body: JSON.stringify(content),
      }),
    );
  }
  async edit(draft, content) {
    return new PurchaseRequestDraft(
      await this.http.request(`/purchase-request-drafts/${draft.draftId}`, {
        method: "PUT",
        body: JSON.stringify({ content, expectedVersion: draft.version }),
      }),
    );
  }
  submit(draft) {
    return this.http.request(`/purchase-request-drafts/${draft.draftId}/submit`, {
      method: "POST",
      body: JSON.stringify({ expectedVersion: draft.version }),
    });
  }
}
