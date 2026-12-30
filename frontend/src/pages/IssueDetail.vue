<template>
  <div>
    <div style="margin-bottom: 16px">
      <el-button link @click="$router.push('/issues')"><el-icon><ArrowLeft /></el-icon>返回 Issue 工作台</el-button>
    </div>

    <div v-if="loading" style="padding: 60px 0; text-align: center"><el-icon class="is-loading" :size="24"><Loading /></el-icon></div>
    <el-empty v-else-if="error" :description="error"><el-button @click="load">重试</el-button></el-empty>
    <template v-else-if="issue">
      <div class="page-head" style="margin-bottom: 16px">
        <div style="min-width: 0">
          <div class="tag-row" style="margin-bottom: 8px">
            <span class="badge badge-gray mono">#{{ issue.number }}</span>
            <span v-if="triage" class="badge" :class="typeBadge(triage.type)">{{ typeLabel(triage.type) }}</span>
            <span v-if="triage?.priority && triage.priority !== '—'" class="badge" :class="priorityClass(triage.priority)">{{ triage.priority.toUpperCase() }}</span>
            <el-tag size="small" :type="statusTagType(issue.status)">{{ statusLabel(issue.status) }}</el-tag>
          </div>
          <h1 class="page-title font-display" style="font-size: 30px">{{ issue.title }}</h1>
          <div class="meta-line">{{ issue.author }} · {{ issue.repo }} · {{ timeAgo(issue.createdAt) }} · 创建于 {{ formatDateTime(issue.createdAt) }}<template v-if="issue.owner"> · <b style="color: var(--green)">负责人 {{ issue.owner }}</b></template></div>
        </div>
        <div class="page-actions">
          <el-button v-if="issue.github?.htmlUrl || issue.githubUrl" @click="openGithub"><el-icon><Link /></el-icon>在 {{ providerName }} 查看</el-button>
          <el-dropdown v-if="triage" trigger="click" @command="handleReport">
            <el-button :loading="exporting"><el-icon><Download /></el-icon>导出报告</el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="pdf"><el-icon><Document /></el-icon>下载 PDF 报告</el-dropdown-item>
                <el-dropdown-item command="md"><el-icon><Document /></el-icon>下载 Markdown 报告</el-dropdown-item>
                <el-dropdown-item command="json"><el-icon><Document /></el-icon>下载 JSON 数据</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
          <el-button
            link
            :title="soundEnabledState ? '关闭智能体执行 / 完成音效' : '开启智能体执行 / 完成音效'"
            :aria-label="soundEnabledState ? '关闭音效' : '开启音效'"
            @click="toggleSound"
          >
            <el-icon :size="16"><Bell v-if="soundEnabledState" /><Mute v-else /></el-icon>
          </el-button>
          <el-button :disabled="!!busy" @click="load"><el-icon><Refresh /></el-icon>刷新</el-button>
          <el-button :disabled="!!busy || !writable" :loading="busy === 'triage'" @click="runTriage"><el-icon><MagicStick /></el-icon>{{ triage ? '重新分诊' : '运行分诊' }}</el-button>
          <el-button v-if="issue.traceId" type="primary" @click="$router.push(`/traces/${issue.traceId}`)"><el-icon><Share /></el-icon>查看运行轨迹</el-button>
        </div>
      </div>

      <el-alert v-if="notice" :title="notice.text" :type="notice.type === 'success' ? 'success' : 'error'" show-icon style="margin-bottom: 14px" @close="notice = null" />
      <el-alert
        v-if="!writable"
        type="info"
        :closable="false"
        show-icon
        style="margin-bottom: 14px"
        title="当前为只读访客账号：可查看分诊结果、协作记录并下载报告，但不能分诊、评论、认领或写回。"
      />

      <div v-if="triage && liveRun" class="card" style="padding: 18px; margin-bottom: 16px">
        <AgentLiveStage :run="liveRun" live :sound="false" />
      </div>

      <div class="detail-grid">
        <div style="display: flex; flex-direction: column; gap: 16px; min-width: 0">
          <div class="card" style="padding: 18px">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px">
              <h2 class="section-title" style="font-size: 17px">Issue 原文</h2>
              <span class="badge badge-amber">不可信输入 · 已隔离处理</span>
            </div>
            <pre class="pre-box">{{ issue.body }}</pre>
            <div class="tag-row" style="margin-top: 10px">
              <span style="font-size: 11.5px; color: var(--muted)">当前已应用标签：</span>
              <span v-for="lb in issue.labels" :key="lb" class="badge" :class="labelBadgeClass(lb)">{{ lb }}</span>
              <span v-if="!issue.labels.length" style="font-size: 11.5px; color: var(--muted)">—</span>
            </div>
          </div>

          <div v-if="!triage" class="card" style="padding: 34px; text-align: center">
            <h2 class="section-title">这条 Issue 还没有分诊</h2>
            <p style="color: var(--muted); font-size: 13px; margin: 8px 0 18px">点击「运行分诊」后，Yuyi 会规划 4 个 dak 的任务，dak 协作分析后由 Yuyi 汇总裁决；所有写回都需要你确认。</p>
            <el-button type="primary" :loading="busy === 'triage'" :disabled="!writable" @click="runTriage">运行分诊</el-button>
          </div>

          <template v-else>
            <div class="card" style="padding: 18px; border-color: #dacdf6">
              <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 10px">
                <div style="display: flex; gap: 10px; align-items: center">
                  <img :src="MAIN_AGENT_ICON" class="agent-avatar-lg" alt="Yuyi" />
                  <div>
                    <h2 class="section-title" style="font-size: 17px">Yuyi · 汇总与裁决</h2>
                    <p class="section-sub">负责入口理解、任务分工、汇总裁决与最终建议</p>
                  </div>
                </div>
                <span class="badge badge-violet">{{ nextStepLabel(triage.mainAgent?.nextStep || triage.status) }}</span>
              </div>
              <div style="border-radius: 12px; padding: 14px; background: linear-gradient(110deg, #f6f2fd, #fffdf8); font-size: 13.5px; line-height: 1.75; color: #2d2440">{{ triage.summary }}</div>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px">
                <div v-for="d in triage.mainAgent?.decisions || []" :key="d.key" class="card-soft" style="padding: 10px 12px">
                  <div style="display: flex; justify-content: space-between; gap: 8px; font-size: 11.5px"><span style="color: var(--muted)">{{ d.label }}</span><b>{{ d.value }}</b></div>
                  <div style="font-size: 11.5px; color: var(--muted); margin-top: 4px">{{ d.reason }}</div>
                </div>
              </div>
              <el-collapse v-if="planSteps.length" style="margin-top: 12px">
                <el-collapse-item :title="`查看 Yuyi 的任务分工（${planSteps.length} 步，每个 dak 负责一项能力）`" name="plan">
                  <div v-for="p in planSteps" :key="p.ticket_id || p.step" class="card-soft" style="padding: 12px; margin: 8px 0; font-size: 12px">
                    <div style="display: flex; align-items: flex-start; gap: 8px">
                      <span class="badge badge-violet">{{ p.step }}</span>
                      <div style="min-width: 0">
                        <b>{{ displayAgentText(p.agent_title) || agentLabel(p.agent) }}</b>
                        <div style="color: var(--muted); margin-top: 3px">{{ p.goal }}</div>
                      </div>
                    </div>
                    <div v-if="p.skill" style="margin: 9px 0 0 28px; color: var(--muted)"><b>能力</b> · {{ skillLabel(p.skill) }}</div>
                    <div v-if="p.stage || p.parallel_group || p.depends_on?.length" style="margin: 6px 0 0 28px; font-size: 11px; color: var(--muted)">
                      <span v-if="p.stage">阶段 {{ p.stage }}</span>
                      <span v-if="p.parallel_group"> · 并行组 {{ parallelGroupLabel(p.parallel_group) }}</span>
                      <span v-if="p.depends_on?.length"> · 依赖 {{ p.depends_on.map(agentLabel).join('、') }}</span>
                    </div>
                  </div>
                </el-collapse-item>
              </el-collapse>
            </div>

            <div>
              <div class="section-head">
                <div><h2 class="section-title">4 个 dak 结果</h2><p class="section-sub">每个 dak 独立负责一类分析，输出结构化结论，互不越权</p></div>
                <el-button link type="primary" @click="$router.push(`/traces/${triage.traceId}`)">查看完整轨迹 →</el-button>
              </div>
              <div class="agent-grid">
                <div v-for="key in subKeys" :key="key" class="card agent-card">
                  <template v-if="agentOf(key)">
                    <div class="agent-head">
                      <div style="display: flex; gap: 10px; align-items: center">
                        <img :src="SUB_AGENT_ICON" class="agent-avatar-lg" alt="dak" />
                        <div>
                          <div style="display: flex; gap: 6px; align-items: center">
                            <span style="font-size: 10px; font-weight: 700; color: var(--muted)">{{ subMeta[key].index }}</span>
                            <b style="font-size: 13.5px">{{ displayAgentText(agentOf(key)!.title) }}</b>
                          </div>
                          <div style="font-size: 11px; color: var(--muted); margin-top: 2px; display: flex; gap: 6px; align-items: center">
                            <span>{{ agentOf(key)!.durationMs }} ms</span>
                          </div>
                        </div>
                      </div>
                      <span class="badge" :class="agentOf(key)!.status === 'completed' ? 'badge-green' : 'badge-gray'">{{ agentOf(key)!.status === 'completed' ? '已完成' : '已跳过' }}</span>
                    </div>
                    <p style="font-size: 12px; color: var(--muted); line-height: 1.65; margin: 0 0 10px">{{ agentOf(key)!.summary }}</p>

                    <div v-if="key === 'type_triage' && agentOf(key)!.status === 'completed'" style="display: flex; flex-direction: column; gap: 10px">
                      <div class="tag-row">
                        <span class="badge" :class="typeBadge(agentOf(key)!.data.type)">{{ typeLabel(agentOf(key)!.data.type) }}</span>
                        <span class="pill">置信度 {{ agentOf(key)!.data.confidence }}</span>
                      </div>
                      <div
                        v-if="agentOf(key)!.data.type === 'unknown' && agentOf(key)!.data.suggested_type && agentOf(key)!.data.suggested_type !== 'unknown'"
                        class="notice info"
                      >
                        模型建议归为「{{ typeLabel(agentOf(key)!.data.suggested_type) }}」，但置信度不足或无效，已转人工分诊。
                      </div>
                      <div v-for="(s, i) in agentOf(key)!.data.evidence_spans || []" :key="i" class="card-soft" style="padding: 8px 10px; font-size: 11.5px">
                        <span class="badge badge-violet" style="margin-right: 6px">{{ s.rule }}</span>{{ s.text || '—' }}
                      </div>
                      <div v-if="agentOf(key)!.data.security_signals?.length" style="border: 1px solid #f0c9c4; background: var(--red-soft); border-radius: 10px; padding: 10px">
                        <div style="font-size: 11.5px; font-weight: 600; color: var(--red); margin-bottom: 6px">安全信号（任一命中即安全路径）</div>
                        <div class="tag-row"><span v-for="(s, i) in agentOf(key)!.data.security_signals" :key="i" class="badge badge-red">{{ s.rule }} · {{ s.keyword }}</span></div>
                      </div>
                    </div>

                    <div v-if="key === 'evidence_check'" style="display: flex; flex-direction: column; gap: 8px">
                      <template v-if="agentOf(key)!.status === 'completed'">
                        <div class="tag-row">
                          <span class="badge" :class="agentOf(key)!.data.status === 'sufficient' ? 'badge-green' : agentOf(key)!.data.status === 'not_applicable' ? 'badge-gray' : 'badge-amber'">{{ agentOf(key)!.data.status === 'sufficient' ? '证据充分' : agentOf(key)!.data.status === 'not_applicable' ? '不适用' : '证据不足' }}</span>
                          <span v-if="agentOf(key)!.data.missing_labels?.length" style="font-size: 11.5px; color: var(--amber)">缺少：{{ agentOf(key)!.data.missing_labels.join('、') }}</span>
                        </div>
                        <div v-for="c in agentOf(key)!.data.checklist || []" :key="c.key" class="card-soft" style="padding: 8px 10px; font-size: 12px">
                          <div style="display: flex; gap: 6px; align-items: center">
                            <el-icon :color="c.present ? '#0f6b4f' : '#9a6700'"><component :is="c.present ? 'Check' : 'Close'" /></el-icon>
                            <b>{{ c.item }}</b>
                          </div>
                          <div v-if="c.evidence" style="font-size: 11px; color: var(--muted); margin-top: 3px">{{ c.evidence }}</div>
                        </div>
                      </template>
                      <div v-else class="card-soft" style="padding: 12px; font-size: 12px; color: var(--muted)">按路由跳过证据核查（提问类无需复现与日志）。</div>
                    </div>

                    <div v-if="key === 'label_owner' && agentOf(key)!.status === 'completed'" style="display: flex; flex-direction: column; gap: 10px">
                      <div class="tag-row">
                        <span class="badge" :class="agentOf(key)!.data.status === 'matched' ? 'badge-green' : 'badge-amber'">{{ agentOf(key)!.data.status === 'matched' ? '已匹配模块' : '待人工确认' }}</span>
                        <span v-if="agentOf(key)!.data.module" class="pill">{{ agentOf(key)!.data.module.name }}</span>
                      </div>
                      <div><div style="font-size: 11px; font-weight: 600; color: var(--muted); margin-bottom: 5px">建议标签</div>
                        <div class="tag-row"><span v-for="lb in agentOf(key)!.data.labels || []" :key="lb" class="badge" :class="labelBadgeClass(lb)">{{ lb }}</span></div>
                      </div>
                      <div><div style="font-size: 11px; font-weight: 600; color: var(--muted); margin-bottom: 5px">负责人候选</div>
                        <div class="tag-row"><span v-for="o in agentOf(key)!.data.owner_candidates || []" :key="o.name" class="pill"><b>{{ o.display_name }}</b><span class="mono" style="font-size: 11px">{{ o.name }}</span></span></div>
                      </div>
                    </div>

                    <div v-if="key === 'reply_draft' && agentOf(key)!.status === 'completed'" style="display: flex; flex-direction: column; gap: 10px">
                      <div class="tag-row">
                        <span v-if="agentOf(key)!.data.tone === 'internal_security'" class="badge badge-red">安全内部升级 · 不公开</span>
                        <span class="badge badge-amber">需人工复核</span>
                        <span class="badge" :class="agentOf(key)!.data.promise_check?.passed ? 'badge-green' : 'badge-red'">承诺词检查 {{ agentOf(key)!.data.promise_check?.passed ? '通过' : '拦截' }}</span>
                      </div>
                      <div v-if="agentOf(key)!.data.internal_note" style="border: 1px solid #f0c9c4; background: var(--red-soft); color: #7c1a12; border-radius: 10px; padding: 10px; font-size: 12px; line-height: 1.65">{{ agentOf(key)!.data.internal_note }}</div>
                      <template v-if="agentOf(key)!.data.draft_md">
                        <pre class="pre-box" style="font-size: 12.5px">{{ agentOf(key)!.data.draft_md }}</pre>
                        <el-button size="small" @click="copyDraft(agentOf(key)!.data.draft_md)">{{ copied ? '已复制' : '复制回复草稿' }}</el-button>
                      </template>
                      <div v-if="agentOf(key)!.data.follow_up_questions?.length">
                        <div style="font-size: 11px; font-weight: 600; color: var(--muted); margin-bottom: 4px">追问项</div>
                        <ul class="list-reset"><li v-for="q in agentOf(key)!.data.follow_up_questions" :key="q">{{ q }}</li></ul>
                      </div>
                    </div>

                    <div style="margin-top: auto; padding-top: 10px; border-top: 1px solid var(--line-soft); display: flex; justify-content: space-between; font-size: 10.5px; color: var(--muted)">
                      <span>契约校验通过</span><span>规则：{{ (agentOf(key)!.matchedRules || []).slice(0, 2).join(' / ') || '—' }}</span>
                    </div>
                  </template>
                </div>
              </div>
            </div>

            <div class="card" style="padding: 18px">
              <div class="section-head">
                <h2 class="section-title" style="font-size: 17px">分诊依据与治理红线</h2>
                <el-button link type="primary" @click="$router.push(`/traces/${triage.traceId}`)">完整审计轨迹 →</el-button>
              </div>
              <div class="grid-3">
                <div class="card-soft" style="padding: 12px"><div style="font-size: 11px; color: var(--muted)">自动关闭</div><b style="color: var(--green)">不存在此能力</b><div style="font-size: 11px; color: var(--muted); margin-top: 3px">动作白名单仅 {{ triage.actions?.allowed_writes?.join(' / ') || '空' }}</div></div>
                <div class="card-soft" style="padding: 12px"><div style="font-size: 11px; color: var(--muted)">写回确认</div><b>必须人工确认</b><div style="font-size: 11px; color: var(--muted); margin-top: 3px">未确认前只展示建议，不写回</div></div>
                <div class="card-soft" style="padding: 12px"><div style="font-size: 11px; color: var(--muted)">维护者承诺</div><b>草稿不承诺</b><div style="font-size: 11px; color: var(--muted); margin-top: 3px">承诺词拦截：{{ triage.replyDraft?.promise_check?.passed ? '通过' : '已拦截' }}</div></div>
              </div>
            </div>
          </template>
        </div>

        <aside class="sticky-side">
          <div class="card confirm-card">
            <div class="confirm-head">
              <div class="confirm-icon"><el-icon><User /></el-icon></div>
              <div><h2 class="section-title" style="font-size: 17px">人工确认</h2><div style="font-size: 11px; color: var(--muted)">维护者决定是否写回；系统只出建议</div></div>
            </div>
            <div class="confirm-body">
              <div v-if="!triage" class="card-soft" style="padding: 16px; text-align: center; font-size: 12.5px; color: var(--muted)">运行分诊后，这里会出现人工确认选项。</div>

              <template v-else-if="issue.status === 'approved' && triage.approval">
                <div class="notice success"><el-icon><CircleCheck /></el-icon><div><b>已由维护者确认</b><div style="font-size: 11.5px; margin-top: 2px">{{ formatDateTime(triage.approval.approvedAt) }} · {{ triage.approval.confirmedBy }}</div></div></div>
                <div style="font-size: 12px; display: flex; flex-direction: column; gap: 8px">
                  <div style="display: flex; justify-content: space-between"><span style="color: var(--muted)">应用动作</span><b>{{ triage.approval.actions.join(' / ') }}</b></div>
                  <div style="display: flex; justify-content: space-between"><span style="color: var(--muted)">应用标签</span><div class="tag-row" style="justify-content: flex-end"><span v-for="lb in triage.approval.appliedLabels" :key="lb" class="badge" :class="labelBadgeClass(lb)">{{ lb }}</span></div></div>
                  <div style="display: flex; justify-content: space-between"><span style="color: var(--muted)">指派负责人</span><b>{{ triage.approval.appliedOwner || '—' }}</b></div>
                  <div style="display: flex; justify-content: space-between"><span style="color: var(--muted)">公开回复</span><b>{{ triage.approval.commentPosted ? `已发布到 ${providerName}` : '未发布' }}</b></div>
                </div>
                <div class="card-soft" style="padding: 10px; font-size: 11.5px; color: var(--muted)"><b style="color: var(--green)">未执行任何 close 动作。</b> 系统没有关闭 Issue 的能力；安全类不允许公开回复。</div>
              </template>

              <template v-else>
                <div v-if="triage.security?.is_security" class="notice error" style="flex-direction: column; gap: 6px">
                  <div style="display: flex; gap: 6px; align-items: center; font-weight: 600"><el-icon><WarningFilled /></el-icon>安全升级 P0 · 仅内部处理</div>
                  <div style="font-size: 11.5px; line-height: 1.65">{{ triage.security.path || '安全类插队，走私有漏洞报告与安全负责人人工处置。' }}</div>
                  <div class="tag-row"><span v-for="(s, i) in triage.security.signals?.slice(0, 3)" :key="i" class="badge badge-red">{{ s.rule }}</span></div>
                </div>

                <div v-if="triage.type === 'unknown'" class="notice info" style="font-size: 12px; line-height: 1.65">
                  类型不明，已转人工分诊。未自动打标签、未生成回复、未关闭 Issue；你可以打回人工处理，或补充规则后重新分诊。
                </div>
                <div v-else-if="triage.security?.is_security && !triage.actions?.allowed_writes?.length" class="notice info">
                  分诊未完成，已暂停写回。请通过私有渠道联系安全负责人，并查看审计轨迹中的失败步骤。
                </div>
                <template v-else>
                  <div>
                    <div style="font-size: 11.5px; font-weight: 600; color: var(--muted); margin-bottom: 8px">选择写回动作（白名单）</div>
                    <div style="display: flex; flex-direction: column; gap: 8px">
                      <label v-for="action in triage.actions?.allowed_writes || []" :key="action" class="action-option" :class="{ checked: selected.includes(action) }">
                        <el-checkbox :model-value="selected.includes(action)" @change="toggleAction(action)" />
                        <div><div style="font-size: 12px; font-weight: 600">{{ actionLabels[action]?.label || action }}</div><div style="font-size: 11px; color: var(--muted)">{{ actionLabels[action]?.desc }}</div></div>
                      </label>
                    </div>
                  </div>
                  <div>
                    <div style="font-size: 11.5px; font-weight: 600; color: var(--muted); margin-bottom: 6px">确认备注（可选）</div>
                    <el-input v-model="note" type="textarea" :rows="2" placeholder="例如：已复核，按建议分派；或说明打回原因…" />
                  </div>
                  <div style="display: flex; flex-direction: column; gap: 8px">
                    <el-button type="primary" :disabled="!!busy || !repoState.status?.connected || !writable" :loading="busy === 'approve'" @click="approve">
                      {{ repoState.status?.connected ? `确认并写回 ${providerName}` : '确认写回（需先接入代码托管仓库）' }}
                    </el-button>
                    <el-button :disabled="!!busy || triage.status === 'human_queue' || !writable" :loading="busy === 'reject'" @click="reject">打回人工</el-button>
                    <div v-if="!repoState.status?.connected" style="font-size: 11px; color: var(--amber); line-height: 1.55">
                      当前未接入代码托管平台仓库，写回动作不可用；请先到「分诊总览」登录平台账号或填写仓库地址并同步。
                    </div>
                  </div>
                </template>
                <div class="card-soft" style="padding: 10px; font-size: 11px; line-height: 1.65; color: var(--muted)">
                  <b style="color: var(--ink)">治理红线：</b>未确认前不会写回；分诊流程不自动关闭 Issue（仅人工维护操作可关闭）；不替维护者承诺；回复草稿默认需人工复核。
                </div>
              </template>

              <el-button v-if="issue.traceId" style="width: 100%" @click="$router.push(`/traces/${issue.traceId}`)">查看完整审计轨迹 →</el-button>
            </div>
          </div>

          <CollaborationPanel :issue="issue" @updated="onIssueUpdated" />

          <div class="card" style="padding: 16px; margin-top: 14px">
            <div class="section-head" style="margin-bottom: 10px">
              <div>
                <h2 class="section-title" style="font-size: 15px">仓库维护操作</h2>
                <p class="section-sub">直接处理真实 Issue：追加评论、关闭或重新打开</p>
              </div>
            </div>
            <div v-if="!repoState.status?.connected" class="notice warn" style="font-size: 11.5px">
              请先接入真实代码托管仓库后再执行 Issue 操作。
            </div>
            <div v-else class="repo-ops">
              <el-button :loading="repoActionBusy === 'comment'" :disabled="!!repoActionBusy || !repoState.status?.hasToken || !writable" @click="commentIssue">
                <el-icon><ChatDotRound /></el-icon>追加评论
              </el-button>
              <el-button v-if="issue.github?.state !== 'closed'" type="danger" plain :loading="repoActionBusy === 'close'" :disabled="!!repoActionBusy || !repoState.status?.hasToken || !writable" @click="closeIssue">
                <el-icon><CircleClose /></el-icon>关闭 Issue
              </el-button>
              <el-button v-else :loading="repoActionBusy === 'reopen'" :disabled="!!repoActionBusy || !repoState.status?.hasToken || !writable" @click="reopenIssue">
                <el-icon><RefreshLeft /></el-icon>重新打开 Issue
              </el-button>
            </div>
            <div v-if="repoState.status?.connected && !repoState.status?.hasToken" class="repo-op-hint">当前令牌为只读，请重新授权或填写可写令牌后再执行维护操作。</div>
            <div v-if="repoState.status?.connected" class="repo-op-hint">所有操作会真实调用 {{ providerName }} API 并写入审计记录；安全类 Issue 请通过私有通道谨慎处置。</div>
          </div>
        </aside>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { api } from '../api'
import { MAIN_AGENT_ICON, SUB_AGENT_ICON, agentLabel, displayAgentText } from '../agentIdentity'
import AgentLiveStage from '../components/AgentLiveStage.vue'
import CollaborationPanel from '../components/CollaborationPanel.vue'
import { buildLiveRun } from '../agentRuns'
import { canWrite } from '../auth'
import { loadRepoStatus, repoState } from '../repo'
import { playTaskCompleteSound, soundEnabledState, startAgentExecutingSound, toggleSound } from '../sound'
import { downloadJsonReport, downloadMarkdownReport, downloadPdfReport } from '../report'
import type { DelegationTicket, Issue, TraceFull, TriageFull } from '../types'
import { formatDateTime, labelBadgeClass, statusLabel, timeAgo, TYPE_META } from '../utils'

const route = useRoute()
const issue = ref<Issue | null>(null)
const triage = ref<TriageFull | null>(null)
const trace = ref<TraceFull | null>(null)
const exporting = ref(false)
const repoActionBusy = ref<'' | 'comment' | 'close' | 'reopen'>('')
const writable = computed(() => canWrite())

function onIssueUpdated(updated: Issue) {
  issue.value = updated
}
const loading = ref(true)
const error = ref('')
const busy = ref<'' | 'triage' | 'approve' | 'reject'>('')
const note = ref('')
const selected = ref<string[]>([])
const notice = ref<{ type: 'success' | 'error'; text: string } | null>(null)
const copied = ref(false)

const liveRun = computed(() => (triage.value ? buildLiveRun(triage.value, issue.value) : null))

const subKeys = ['type_triage', 'evidence_check', 'label_owner', 'reply_draft']
const subMeta: Record<string, { index: string; icon: string }> = {
  type_triage: { index: '01', icon: 'PriceTag' },
  evidence_check: { index: '02', icon: 'Document' },
  label_owner: { index: '03', icon: 'User' },
  reply_draft: { index: '04', icon: 'ChatDotRound' },
}
const planSteps = computed<DelegationTicket[]>(() => {
  const p = triage.value?.mainAgent?.plan
  return p && Array.isArray(p.plan) ? p.plan : []
})
const providerName = computed(() => issue.value?.providerName || repoState.status?.providerName || '代码托管平台')
const actionLabels: Record<string, { label: string; desc: string }> = {
  add_labels: { label: '应用建议标签', desc: '在真实代码托管 Issue 上添加建议标签' },
  add_comment: { label: '发布回复草稿', desc: '在代码托管平台 Issue 上发布回复草稿；安全类禁止公开回复' },
  assign_owner: { label: '分配负责人候选', desc: '将 Issue 指派给首位负责人候选（需为仓库协作者）' },
}

function openGithub() {
  const url = issue.value?.github?.htmlUrl || issue.value?.githubUrl
  if (url) window.open(url, '_blank', 'noopener,noreferrer')
}

function agentOf(key: string) {
  return triage.value?.agentResults?.find((a) => a.agent === key)
}
function typeLabel(t: string) { return (TYPE_META as any)[t]?.label ?? t }
function typeBadge(t: string) { return (TYPE_META as any)[t]?.badge ?? 'badge-gray' }
function priorityClass(p: string) { return p === 'p0' ? 'badge-red' : p === 'p1' ? 'badge-orange' : 'badge-gray' }
function statusTagType(s: string) { return s === 'security_escalated' ? 'danger' : s === 'approved' ? 'success' : s === 'human_queue' ? 'warning' : 'primary' }

const SKILL_LABELS: Record<string, string> = {
  classify_issue: '类型识别',
  check_evidence: '证据核查',
  match_labels_and_owner: '标签与负责人匹配',
  draft_reply: '回复草稿',
}
function skillLabel(skill: string) { return SKILL_LABELS[skill] || skill }
const PARALLEL_LABELS: Record<string, string> = { classify: '类型识别', analyze: '分析阶段', respond: '回复阶段' }
function parallelGroupLabel(group: string) { return PARALLEL_LABELS[group] || group }
const NEXT_STEPS: Record<string, string> = {
  human_confirm: '待人工确认', security_escalation: '安全升级 P0', human_triage: '转人工分诊', approved: '已确认', triaged: '待人工确认', human_queue: '待人工',
}
function nextStepLabel(step: string) { return NEXT_STEPS[step] || step }

let loadVersion = 0
async function load() {
  const version = ++loadVersion
  const id = String(route.params.id)
  loading.value = true
  error.value = ''
  try {
    const data = await api.issue(id)
    if (version !== loadVersion) return
    if (triage.value?.id !== data.triage?.id) note.value = ''
    notice.value = null
    issue.value = data.issue
    triage.value = data.triage
    trace.value = (data as { trace?: TraceFull | null }).trace || null
    selected.value = []
  } catch (e) {
    if (version !== loadVersion) return
    error.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    if (version === loadVersion) loading.value = false
  }
}

async function handleReport(command: string) {
  if (!issue.value || !triage.value || exporting.value) return
  exporting.value = true
  notice.value = null
  try {
    if (command === 'md') downloadMarkdownReport(issue.value, triage.value, trace.value)
    else if (command === 'json') downloadJsonReport(issue.value, triage.value, trace.value)
    else await downloadPdfReport(issue.value, triage.value, trace.value)
    notice.value = { type: 'success', text: command === 'pdf' ? 'PDF 报告已开始下载。' : command === 'md' ? 'Markdown 报告已开始下载。' : 'JSON 数据已开始下载。' }
  } catch (e) {
    notice.value = { type: 'error', text: e instanceof Error ? e.message : '报告导出失败' }
  } finally {
    exporting.value = false
  }
}

async function commentIssue() {
  if (!issue.value || repoActionBusy.value) return
  try {
    const { value } = await ElMessageBox.prompt(`在 ${providerName.value} #${issue.value.number} 上追加评论`, '人工确认：追加评论', {
      confirmButtonText: '发布评论',
      cancelButtonText: '取消',
      inputType: 'textarea',
      inputPlaceholder: '输入评论内容（1–4000 字）',
      inputValidator: (v: string) => {
        const text = String(v || '').trim()
        if (text.length < 1) return '请输入评论内容'
        if (text.length > 4000) return '评论最多 4000 字'
        return true
      },
    })
    repoActionBusy.value = 'comment'
    notice.value = null
    const res = await api.issueAction(issue.value.id, { action: 'comment', body: value })
    notice.value = { type: 'success', text: res.message }
  } catch (e) {
    if (e === 'cancel' || e === 'close') return
    notice.value = { type: 'error', text: e instanceof Error ? e.message : '追加评论失败' }
  } finally {
    repoActionBusy.value = ''
  }
}

async function setIssueState(action: 'close' | 'reopen') {
  if (!issue.value || repoActionBusy.value) return
  const isClose = action === 'close'
  const securityTip = isClose && triage.value?.security?.is_security ? '当前为安全类 Issue：请确认已按私有漏洞报告 / 安全负责人流程处理，再人工关闭。' : ''
  try {
    await ElMessageBox.confirm(
      `即将以维护者身份${isClose ? '关闭' : '重新打开'} ${providerName.value} 仓库 ${repoState.status?.fullName || ''} 的 Issue #${issue.value.number}「${issue.value.title}」。${securityTip}`,
      `人工确认：${isClose ? '关闭' : '重新打开'} Issue`,
      { confirmButtonText: isClose ? '确认关闭' : '确认重新打开', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    return
  }
  repoActionBusy.value = action
  notice.value = null
  try {
    const res = await api.issueAction(issue.value.id, { action })
    issue.value = res.issue
    notice.value = { type: 'success', text: res.message }
  } catch (e) {
    notice.value = { type: 'error', text: e instanceof Error ? e.message : '操作失败' }
  } finally {
    repoActionBusy.value = ''
  }
}

function closeIssue() { void setIssueState('close') }
function reopenIssue() { void setIssueState('reopen') }

function toggleAction(action: string) {
  selected.value = selected.value.includes(action) ? selected.value.filter((a) => a !== action) : [...selected.value, action]
}

async function runTriage() {
  if (!issue.value || busy.value) return
  busy.value = 'triage'
  notice.value = null
  const stopExecSound = startAgentExecutingSound()
  try {
    const data = await api.triage(issue.value.id)
    note.value = ''
    issue.value = data.issue
    triage.value = data.triage
    trace.value = data.trace || null
    selected.value = []
    stopExecSound()
    playTaskCompleteSound()
    notice.value = { type: 'success', text: '已完成分诊：Yuyi 与 4 个 dak 的结果已更新，等待人工确认。' }
  } catch (e) {
    notice.value = { type: 'error', text: e instanceof Error ? e.message : '分诊失败' }
  } finally {
    stopExecSound()
    busy.value = ''
  }
}

async function approve() {
  if (!issue.value || !triage.value || busy.value) return
  if (selected.value.length === 0) {
    notice.value = { type: 'error', text: '至少选择一项白名单写回动作。' }
    return
  }
  // 人工确认二次确认（报告 5.7 体验细节）：明确列出即将写回的动作与治理红线，避免误点。
  const actionText = selected.value.map((a) => actionLabels[a]?.label || a).join('、')
  const redline = triage.value.security?.is_security
    ? '安全类仅走内部处置：不生成公开回复草稿、不自动关闭 Issue。'
    : `将在 ${providerName.value} 仓库 ${repoState.status?.fullName || ''} 上执行白名单写回：不自动关闭 Issue，不替维护者承诺。`
  const noteText = note.value.trim() ? `备注：${note.value.trim()}。` : '未填写备注。'
  try {
    await ElMessageBox.confirm(
      `即将以维护者身份确认写回 #${issue.value.number}「${issue.value.title}」。动作：${actionText}。${noteText}${redline}`,
      `二次确认：确认写回 ${providerName.value}？`,
      { confirmButtonText: '确认写回', cancelButtonText: '再想想', type: 'warning', distinguishCancelAndClose: true },
    )
  } catch {
    return
  }
  busy.value = 'approve'
  notice.value = null
  try {
    const data = await api.approve(issue.value.id, triage.value.id, selected.value, note.value)
    issue.value = data.issue
    triage.value = data.triage
    note.value = ''
    notice.value = { type: 'success', text: data.message }
  } catch (e) {
    notice.value = { type: 'error', text: e instanceof Error ? e.message : '确认失败' }
  } finally {
    busy.value = ''
  }
}

async function reject() {
  if (!issue.value || !triage.value || busy.value) return
  busy.value = 'reject'
  notice.value = null
  try {
    const data = await api.reject(issue.value.id, triage.value.id, note.value || '维护者打回人工复核')
    issue.value = data.issue
    if (data.triage) triage.value = data.triage
    note.value = ''
    notice.value = { type: 'success', text: data.message }
  } catch (e) {
    notice.value = { type: 'error', text: e instanceof Error ? e.message : '打回失败' }
  } finally {
    busy.value = ''
  }
}

async function copyDraft(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = true
    setTimeout(() => (copied.value = false), 1600)
  } catch {
    notice.value = { type: 'error', text: '当前环境不支持剪贴板，请手动复制。' }
  }
}

watch(() => route.params.id, () => {
  notice.value = null
  note.value = ''
  void load()
})
onMounted(async () => {
  await Promise.all([loadRepoStatus().catch(() => null), load()])
})
</script>
