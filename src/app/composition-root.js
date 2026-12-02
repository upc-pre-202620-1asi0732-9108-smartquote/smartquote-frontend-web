import { HttpClient } from "../shared/infrastructure/http-client.js";
import { HttpPurchaseRequestRepository } from "../supply-requests/infrastructure/http-purchase-request.repository.js";
import { PurchaseRequestService } from "../supply-requests/application/purchase-request.service.js";
import { HttpQuotationRepository } from "../quotation-intake/infrastructure/http-quotation.repository.js";
import { QuotationService } from "../quotation-intake/application/quotation.service.js";
import { HttpEvaluationRepository } from "../evaluation-simulation/infrastructure/http-evaluation.repository.js";
import { EvaluationService } from "../evaluation-simulation/application/evaluation.service.js";
import { HttpPurchaseOrderRepository } from "../purchase-ordering/infrastructure/http-purchase-order.repository.js";
import { PurchaseOrderService } from "../purchase-ordering/application/purchase-order.service.js";
import { HttpPurchasingMetricsRepository } from "../purchase-ordering/infrastructure/http-purchasing-metrics.repository.js";
import { PurchasingMetricsService } from "../purchase-ordering/application/purchasing-metrics.service.js";
import { SessionService } from "../identity/application/session.service.js";
import { AuthApiRepository } from "../identity/infrastructure/auth-api.repository.js";
import { RegistrationService } from "../identity/application/registration.service.js";
import { RegistrationApprovalService } from "../identity/application/registration-approval.service.js";
import { HttpRegistrationApprovalRepository } from "../identity/infrastructure/http-registration-approval.repository.js";
import { AuditTrailService } from "../purchase-ordering/application/audit-trail.service.js";
import { HttpAuditTrailRepository } from "../purchase-ordering/infrastructure/http-audit-trail.repository.js";
import { SupplierPerformanceService } from "../purchase-ordering/application/supplier-performance.service.js";
import { HttpSupplierPerformanceRepository } from "../purchase-ordering/infrastructure/http-supplier-performance.repository.js";
import { RequestCollaborationService } from "../supply-requests/application/request-collaboration.service.js";
import { HttpRequestCollaborationRepository } from "../supply-requests/infrastructure/http-request-collaboration.repository.js";
import { RequirementProposalService } from "../supply-requests/application/requirement-proposal.service.js";
import { HttpRequirementProposalRepository } from "../supply-requests/infrastructure/http-requirement-proposal.repository.js";
import { RecurringScheduleService } from "../supply-requests/application/recurring-schedule.service.js";
import { HttpRecurringScheduleRepository } from "../supply-requests/infrastructure/http-recurring-schedule.repository.js";
import { PurchaseRequestDraftService } from "../supply-requests/application/purchase-request-draft.service.js";
import { HttpPurchaseRequestDraftRepository } from "../supply-requests/infrastructure/http-purchase-request-draft.repository.js";
import {
  PurchaseBudgetService,
  SupplierEligibilityService,
} from "../purchase-ordering/application/ordering-policy.service.js";
import { PurchaseAwardService } from "../purchase-ordering/application/purchase-award.service.js";
import {
  HttpPurchaseAwardRepository,
  HttpPurchaseBudgetRepository,
  HttpSupplierEligibilityRepository,
} from "../purchase-ordering/infrastructure/http-ordering-policy.repository.js";
export function createSessionService() {
  return new SessionService(new AuthApiRepository());
}
export function createRegistrationService() {
  return new RegistrationService(new AuthApiRepository());
}
export function createServices(session) {
  const http = new HttpClient(session);
  const evaluations = new EvaluationService(new HttpEvaluationRepository(http));
  return {
    requests: new PurchaseRequestService(
      new HttpPurchaseRequestRepository(http),
    ),
    quotations: new QuotationService(new HttpQuotationRepository(http)),
    evaluations,
    orders: new PurchaseOrderService(
      new HttpPurchaseOrderRepository(http),
      evaluations,
    ),
    metrics: new PurchasingMetricsService(new HttpPurchasingMetricsRepository(http)),
    audit: new AuditTrailService(new HttpAuditTrailRepository(http)),
    suppliers: new SupplierPerformanceService(new HttpSupplierPerformanceRepository(http)),
    collaboration: new RequestCollaborationService(
      new HttpRequestCollaborationRepository(http),
    ),
    requirementProposals: new RequirementProposalService(
      new HttpRequirementProposalRepository(http),
    ),
    schedules: new RecurringScheduleService(new HttpRecurringScheduleRepository(http)),
    drafts: new PurchaseRequestDraftService(new HttpPurchaseRequestDraftRepository(http)),
    eligibility: new SupplierEligibilityService(
      new HttpSupplierEligibilityRepository(http),
    ),
    budgets: new PurchaseBudgetService(new HttpPurchaseBudgetRepository(http)),
    awards: new PurchaseAwardService(new HttpPurchaseAwardRepository(http), evaluations),
    registrations: new RegistrationApprovalService(
      new HttpRegistrationApprovalRepository(http),
    ),
  };
}
