import { Quotation } from "../domain/quotation.entity.js";
import { requireCondition } from "../../shared/domain/domain-error.js";
export class QuotationService {
  constructor(repository) {
    this.repository = repository;
  }
  list(id, signal) {
    return this.repository.list(id, signal);
  }
  get(id) {
    return this.repository.get(id);
  }
  upload(id, supplier, file) {
    Quotation.validateUpload(supplier, file);
    return this.repository.upload(id, supplier, file);
  }
  process(id) {
    return this.repository.process(id);
  }
  correct(quote, fieldId, value, reason, evidence = null) {
    const field = quote.fields.find((f) => f.fieldId === fieldId);
    requireCondition(
      field && Quotation.editable(field.fieldPath),
      "fieldReadOnly",
    );
    requireCondition(String(value).trim(), "valueRequired");
    requireCondition(reason.trim(), "reasonRequired");
    if (evidence) requireCondition(String(evidence.fragment ?? "").trim(), "evidenceRequired");
    return this.repository.correct(quote, fieldId, String(value), reason, evidence);
  }
  // US-TB07
  documentPage(quotationId, pageNumber) {
    return this.repository.documentPage(quotationId, pageNumber);
  }
  addSpecification(quote, lineId, data) {
    requireCondition(quote.lines.some((line) => line.lineId === lineId), "mappingRequired");
    requireCondition(data.name.trim() && data.value.trim() && data.sourceTextReference.trim() &&
      data.reason.trim() && Number(data.sourcePageNumber) > 0, "invalidRequirement");
    return this.repository.addSpecification(quote, lineId, data);
  }
  // US-TB06
  resolveConflict(quote, fieldId, candidateId, reason) {
    const field = quote.fields.find((f) => f.fieldId === fieldId);
    requireCondition(field?.hasPendingConflict, "fieldReadOnly");
    requireCondition(
      field.candidates.some((c) => c.id === candidateId),
      "invalidRequirement",
    );
    Quotation.validateConflictResolution(reason);
    return this.repository.resolveConflict(quote, fieldId, candidateId, reason.trim());
  }
  // US17
  expiryAlerts(unreadOnly = false, signal) {
    return this.repository.expiryAlerts(unreadOnly, signal);
  }
  readExpiryAlert(id) {
    return this.repository.readExpiryAlert(id);
  }
  confirm(quote, mappings) {
    new Quotation(quote).assertMappings(mappings);
    return this.repository.confirm(quote, mappings);
  }
}
