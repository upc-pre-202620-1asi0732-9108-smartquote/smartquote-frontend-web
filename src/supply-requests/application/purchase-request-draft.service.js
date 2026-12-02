// US-TB09: save and resume an incomplete purchase request as a private draft.
// Content is intentionally unvalidated here: a draft may be partial, and the
// server re-validates everything when it is submitted.
export class PurchaseRequestDraftService {
  constructor(repository) {
    this.repository = repository;
  }
  list(signal) {
    return this.repository.list(signal);
  }
  get(draftId, signal) {
    return this.repository.get(draftId, signal);
  }
  create(content) {
    return this.repository.create(content);
  }
  edit(draft, content) {
    return this.repository.edit(draft, content);
  }
  submit(draft) {
    return this.repository.submit(draft);
  }
}
