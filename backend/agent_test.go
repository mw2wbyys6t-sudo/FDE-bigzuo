package main

import (
	"strings"
	"testing"
)

func TestBuildMainPlanAssignsOneSkillPerSubAgent(t *testing.T) {
	const issueID = "ISS-42"
	const traceID = "tr_test"
	result := buildMainPlanMock(map[string]any{"id": issueID}, traceID)
	plan := toMaps(result["plan"])

	if err := validateDelegationPlan(plan, issueID, traceID, true); err != nil {
		t.Fatalf("simple plan should be valid: %v", err)
	}
	if len(plan) != len(mainPlanAgentOrder) {
		t.Fatalf("got %d tickets, want %d", len(plan), len(mainPlanAgentOrder))
	}
	for i, agent := range mainPlanAgentOrder {
		if got := str(plan[i]["agent"]); got != agent {
			t.Errorf("plan[%d].agent = %q, want %q", i, got, agent)
		}
		if got := str(plan[i]["skill"]); got != mainPlanAgentSkills[agent] {
			t.Errorf("plan[%d].skill = %q, want %q", i, got, mainPlanAgentSkills[agent])
		}
		if _, exists := plan[i]["permission"]; exists {
			t.Errorf("plan[%d] should not require a detailed permission contract", i)
		}
	}
}

func TestValidateDelegationPlanRejectsWrongSkill(t *testing.T) {
	plan := toMaps(buildMainPlanMock(map[string]any{"id": "ISS-7"}, "tr_test")["plan"])
	plan[0]["skill"] = "draft_reply"

	err := validateDelegationPlan(plan, "ISS-7", "tr_test", true)
	if err == nil || !strings.Contains(err.Error(), "必须只调用 Skill") {
		t.Fatalf("expected wrong skill to be rejected, got %v", err)
	}
}

func TestValidateDelegationPlanRejectsDuplicateSubAgent(t *testing.T) {
	plan := toMaps(buildMainPlanMock(map[string]any{"id": "ISS-9"}, "tr_test")["plan"])
	plan[1]["agent"] = plan[0]["agent"]

	err := validateDelegationPlan(plan, "ISS-9", "tr_test", true)
	if err == nil || !strings.Contains(err.Error(), "重复分配") {
		t.Fatalf("expected duplicate sub-agent assignment to be rejected, got %v", err)
	}
}

func TestNormalizeModeDefaultsToLocalSkills(t *testing.T) {
	for _, tc := range []struct {
		value string
		want  string
	}{
		{"", "mock"},
		{"mock", "mock"},
		{"invalid", "mock"},
		{"API", "api"},
	} {
		if got := normalizeMode(tc.value); got != tc.want {
			t.Errorf("normalizeMode(%q) = %q, want %q", tc.value, got, tc.want)
		}
	}
}

func TestRunPipelineUsesAllFourLocalSkills(t *testing.T) {
	issue := map[string]any{
		"id": "ISS-42", "number": 42,
		"title": "Bug: login page crashes after sign in",
		"body":  "Steps to reproduce: click sign in. Environment: macOS 14. Expected: dashboard. Actual: the page crashes. Logs: stack trace available.",
	}
	triage, trace, _, err := runPipeline(issue, Settings{Mode: "mock"})
	if err != nil {
		t.Fatalf("runPipeline returned error: %v", err)
	}
	if str(trace["mode"]) != "mock" {
		t.Fatalf("trace mode = %q, want mock", trace["mode"])
	}

	statusByAgent := map[string]string{}
	for _, result := range toMaps(triage["agentResults"]) {
		statusByAgent[str(result["agent"])] = str(result["status"])
	}
	for _, agent := range mainPlanAgentOrder {
		if got := statusByAgent[agent]; got != "completed" {
			t.Errorf("agent %s status = %q, want completed", agent, got)
		}
	}

	mainAgent := toMap(triage["mainAgent"])
	plan := toMaps(toMap(mainAgent["plan"])["plan"])
	for _, ticket := range plan {
		if str(ticket["skill"]) != mainPlanAgentSkills[str(ticket["agent"])] {
			t.Errorf("agent %s is not mapped to its single Skill", ticket["agent"])
		}
	}
}
