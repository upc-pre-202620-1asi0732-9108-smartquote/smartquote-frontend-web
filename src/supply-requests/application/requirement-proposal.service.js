import { RequirementProposal } from "../domain/requirement-proposal.entity.js";
// US-TB01: formalize a technical correction as a structured proposal that a
// purchasing manager must accept or reject, instead of a free-text revision.
export class RequirementProposalService {
  constructor(repository) {
    this.repository = repository;
  }
  list(clarificationId, signal) {
    return this.repository.list(clarificationId, signal);
  }
  propose(clarification, request, current, proposed, reason) {
    RequirementProposal.validateProposal(current, proposed, reason);
    return this.repository.propose(clarification, request, proposed, reason.trim());
  }
  decide(proposal, accept, reason) {
    RequirementProposal.validateDecision(reason);
    return this.repository.decide(proposal, accept, reason.trim());
  }
}
