import { RequirementProposal } from "../domain/requirement-proposal.entity.js";
export class HttpRequirementProposalRepository {
  constructor(http) {
    this.http = http;
  }
  async list(clarificationId, signal) {
    return (
      await this.http.request(
        `/technical-clarifications/${clarificationId}/requirement-proposals?page=1&pageSize=100`,
        { signal },
      )
    ).map((dto) => new RequirementProposal(dto));
  }
  async propose(clarification, request, proposed, reason) {
    return new RequirementProposal(
      await this.http.request(
        `/technical-clarifications/${clarification.id}/requirement-proposals`,
        {
          method: "POST",
          body: JSON.stringify({
            operator: proposed.operator,
            expectedValue: proposed.expectedValue,
            unitOfMeasure: proposed.unitOfMeasure,
            reason,
            expectedClarificationVersion: clarification.version,
            expectedRequestVersion: request.version,
          }),
        },
      ),
    );
  }
  async decide(proposal, accept, reason) {
    return new RequirementProposal(
      await this.http.request(
        `/technical-clarifications/${proposal.clarificationId}/requirement-proposals/${proposal.id}/decision`,
        {
          method: "POST",
          body: JSON.stringify({
            decision: accept ? "Accept" : "Reject",
            reason,
            expectedVersion: proposal.version,
          }),
        },
      ),
    );
  }
}
