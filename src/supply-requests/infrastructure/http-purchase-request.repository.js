import { PurchaseRequestRepository } from "../domain/purchase-request.repository.js";
import { toPurchaseRequest, toRequestPage } from "./purchase-request.mapper.js";
import { PurchaseRequestDraft } from "../domain/purchase-request-draft.entity.js";
export class HttpPurchaseRequestRepository extends PurchaseRequestRepository {
  constructor(http) {
    super();
    this.http = http;
  }
  async list(status = "", page = 1, signal, assignedToMe = false) {
    return toRequestPage(
      await this.http.request(
        "/purchase-requests?" +
          new URLSearchParams({
            ...(status ? { status } : {}),
            ...(assignedToMe ? { assignedToMe: "true" } : {}),
            page: String(page),
            pageSize: "12",
          }),
        { signal },
      ),
    );
  }
  async get(id, signal) {
    return toPurchaseRequest(
      await this.http.request("/purchase-requests/" + encodeURIComponent(id), {
        signal,
      }),
    );
  }
  async create(payload) {
    return toPurchaseRequest(
      await this.http.request("/purchase-requests", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    );
  }
  async editDraft(request, payload) {
    return toPurchaseRequest(
      await this.http.request(`/purchase-requests/${request.requestId}/draft`, {
        method: "PUT",
        body: JSON.stringify({ ...payload, expectedVersion: request.version }),
      }),
    );
  }
  async submitDraft(request) {
    return toPurchaseRequest(
      await this.http.request(`/purchase-requests/${request.requestId}/submit`, {
        method: "POST",
        body: JSON.stringify({ expectedVersion: request.version }),
      }),
    );
  }
  // US-TB02: a partial adjustment to a schedule-generated draft, kept out of the full validation.
  async captureDraft(request, content) {
    return new PurchaseRequestDraft(
      await this.http.request(`/purchase-requests/${request.requestId}/draft/capture`, {
        method: "PUT",
        body: JSON.stringify({ content, expectedVersion: request.version }),
      }),
    );
  }
  // US-TB02: the occurrence's last saved progress, so reopening it resumes where it was left.
  getDraftProgress(request) {
    return this.http.request(`/purchase-requests/${request.requestId}/draft`);
  }
  history(id, signal) {
    return this.http.request(`/purchase-requests/${id}/history`, { signal });
  }
  changeStatus(request, nextStatus, reason) {
    return this.http.request(`/purchase-requests/${request.requestId}/status`, {
      method: "PUT",
      body: JSON.stringify({
        nextStatus,
        reason,
        expectedVersion: request.version,
      }),
    });
  }
  attach(request, file) {
    const body = new FormData();
    body.set("file", file);
    body.set("expectedVersion", String(request.version));
    return this.http.request(
      `/purchase-requests/${request.requestId}/attachments`,
      { method: "POST", body },
    );
  }
  notifications(signal) {
    return this.http.request("/notifications", { signal });
  }
  readNotification(id) {
    return this.http.request(`/notifications/${id}/read`, { method: "PUT" });
  }
}
