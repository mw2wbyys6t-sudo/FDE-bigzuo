package main

import "net/http"

// p4RunRequest is the read-only input for the single-subagent debug endpoint.
// It mirrors P4SkillInput using snake_case JSON keys.
type p4RunRequest struct {
	Issue       map[string]any `json:"issue"`
	Precheck    map[string]any `json:"precheck"`
	TypeResult  map[string]any `json:"type_result"`
	Evidence    map[string]any `json:"evidence"`
	LabelResult map[string]any `json:"label_result"`
}

// p4SubAgentKeys returns the registered agent keys in registry order.
func p4SubAgentKeys() []string {
	keys := make([]string, 0, len(p4SubAgents))
	for _, agent := range p4SubAgents {
		keys = append(keys, agent.Key)
	}
	return keys
}

// handleP4Run runs exactly one P4 sub-agent for debugging and contract checks.
// It is deliberately read-only: no store mutation, no persistence, no LLM.
func (a *App) handleP4Run(w http.ResponseWriter, r *http.Request) {
	agentKey := r.PathValue("agentKey")
	if _, ok := p4SubAgentByKey[agentKey]; !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{
			"detail": "未知 P4 子 Agent: " + agentKey, "available": p4SubAgentKeys(),
		})
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	var req p4RunRequest
	if err := readJSON(r, &req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "请求体格式错误：" + err.Error()})
		return
	}

	result, inv, err := runP4SubAgent(agentKey, P4SkillInput{
		Issue:       req.Issue,
		Precheck:    req.Precheck,
		TypeResult:  req.TypeResult,
		Evidence:    req.Evidence,
		LabelResult: req.LabelResult,
	}, nil)
	if err != nil {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]any{
			"detail": err.Error(), "agent": agentKey, "skill": inv.SkillKey, "skill_calls": inv.SkillCalls,
		})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"agent": agentKey, "title": inv.AgentTitle, "owner": inv.Owner,
		"skill": inv.SkillKey, "skill_name": inv.SkillName,
		"skill_calls": inv.SkillCalls, "brain_used": inv.BrainUsed,
		"data_assets": inv.DataAssets, "read_only": true, "result": result,
	})
}
