package main

import (
	"strings"
	"testing"
)

func TestBuildMainPlanMockConformsToDelegationContract(t *testing.T) {
	const issueID = "ISS-42"
	const traceID = "tr_test"
	result := buildMainPlanMock(map[string]any{"id": issueID}, traceID)
	plan := toMaps(result["plan"])

	if err := validateDelegationPlan(plan, issueID, traceID, true); err != nil {
		t.Fatalf("mock plan should satisfy the delegation contract: %v", err)
	}
	if len(plan) != 4 {
		t.Fatalf("expected one ticket per sub-agent, got %d", len(plan))
	}
	for i, agent := range mainPlanAgentOrder {
		if got := str(plan[i]["agent"]); got != agent {
			t.Errorf("plan[%d].agent = %q, want %q", i, got, agent)
		}
	}
}

func TestValidateDelegationPlanRejectsMissingFailureBehavior(t *testing.T) {
	const issueID = "ISS-7"
	const traceID = "tr_test"
	plan := toMaps(buildMainPlanMock(map[string]any{"id": issueID}, traceID)["plan"])
	delete(plan[0], "failure_behavior")

	err := validateDelegationPlan(plan, issueID, traceID, true)
	if err == nil || !strings.Contains(err.Error(), "超时行为") {
		t.Fatalf("expected missing failure behavior to be rejected, got %v", err)
	}
}

func TestValidateDelegationPlanRejectsExpandedPermissions(t *testing.T) {
	const issueID = "ISS-8"
	const traceID = "tr_test"
	plan := toMaps(buildMainPlanMock(map[string]any{"id": issueID}, traceID)["plan"])
	permission := toMap(plan[0]["permission"])
	permission["allowed_inputs"] = append(toStrings(permission["allowed_inputs"]), "write_issue")

	err := validateDelegationPlan(plan, issueID, traceID, true)
	if err == nil || !strings.Contains(err.Error(), "allowed_inputs") {
		t.Fatalf("expected expanded permissions to be rejected, got %v", err)
	}
}

func TestValidateDelegationPlanRejectsDuplicateSubAgent(t *testing.T) {
	const issueID = "ISS-9"
	const traceID = "tr_test"
	plan := toMaps(buildMainPlanMock(map[string]any{"id": issueID}, traceID)["plan"])
	plan[1]["agent"] = plan[0]["agent"]

	err := validateDelegationPlan(plan, issueID, traceID, true)
	if err == nil || !strings.Contains(err.Error(), "重复分配") {
		t.Fatalf("expected duplicate sub-agent assignment to be rejected, got %v", err)
	}
}
