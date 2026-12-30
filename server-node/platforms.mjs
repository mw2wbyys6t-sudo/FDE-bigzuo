// 代码托管平台适配层：GitHub / GitLab / Gitee
// 仅使用平台官方 REST API 与访问令牌，不引入任何第三方依赖。

export const PROVIDERS = {
  github: {
    key: 'github',
    name: 'GitHub',
    color: '#24292f',
    tokenUrl: 'https://github.com/settings/tokens/new?scopes=repo,read:org&description=IssuePilot',
    tokenHint: '创建 Personal Access Token，勾选 repo（读取私有仓库、Issues 与写回）',
  },
  gitlab: {
    key: 'gitlab',
    name: 'GitLab',
    color: '#fc6d26',
    tokenUrl: 'https://gitlab.com/-/user_settings/personal_access_tokens',
    tokenHint: '创建 Personal Access Token，勾选 api（或 read_api + read_repository）',
  },
  gitee: {
    key: 'gitee',
    name: 'Gitee',
    color: '#c71d23',
    tokenUrl: 'https://gitee.com/profile/personal_access_tokens',
    tokenHint: '创建私人令牌，勾选 projects、issues、pull_requests 权限',
  },
}

export function providerList() {
  return Object.values(PROVIDERS).map((p) => ({
    key: p.key,
    name: p.name,
    color: p.color,
    tokenUrl: p.tokenUrl,
    tokenHint: p.tokenHint,
  }))
}

export function getProvider(key) {
  const provider = PROVIDERS[String(key || '').toLowerCase()]
  if (!provider) throw new Error('暂不支持该代码托管平台，可选 GitHub / GitLab / Gitee')
  return provider
}

function apiBase(providerKey) {
  if (providerKey === 'github') return 'https://api.github.com'
  if (providerKey === 'gitlab') return 'https://gitlab.com/api/v4'
  if (providerKey === 'gitee') return 'https://gitee.com/api/v5'
  throw new Error('暂不支持该代码托管平台')
}

function buildHeaders(providerKey, token) {
  const headers = { Accept: 'application/json', 'User-Agent': 'IssuePilot' }
  if (providerKey === 'github') {
    headers.Accept = 'application/vnd.github+json'
    headers['X-GitHub-Api-Version'] = '2022-11-28'
    if (token) headers.Authorization = `Bearer ${token}`
  } else if (providerKey === 'gitlab') {
    if (token) headers['PRIVATE-TOKEN'] = token
  } else if (providerKey === 'gitee') {
    if (token) headers.Authorization = `token ${token}`
  }
  return headers
}

async function platformRequest(providerKey, apiPath, token, options = {}) {
  const provider = getProvider(providerKey)
  let url = `${apiBase(providerKey)}${apiPath}`
  if (providerKey === 'gitee' && token) {
    url += `${url.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20000)
  try {
    const headers = buildHeaders(providerKey, token)
    if (options.body !== undefined) headers['Content-Type'] = 'application/json'
    const res = await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    })
    const text = await res.text()
    let data = null
    try { data = text ? JSON.parse(text) : null } catch { data = null }
    if (!res.ok) {
      const raw = data?.message || data?.error || data?.error_description || ''
      const msg = typeof raw === 'string' ? raw : JSON.stringify(raw)
      if (res.status === 401) throw new Error(`${provider.name} 访问令牌无效或已过期，请重新授权`)
      if (res.status === 403) {
        if (/rate limit/i.test(msg)) throw new Error(`${provider.name} API 触发访问频率限制，请稍后重试或更换令牌`)
        throw new Error(`${provider.name} 拒绝访问，请确认令牌已勾选所需权限（${provider.tokenHint}）`)
      }
      if (res.status === 404) throw new Error(`${provider.name} 仓库或资源不存在（私有仓库需要有效令牌）`)
      throw new Error(`${provider.name} API 请求失败（HTTP ${res.status}）${msg ? `：${msg}` : ''}`)
    }
    return data
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw new Error(`${provider.name} API 请求超时，请检查网络后重试`)
    throw e
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchAccount(providerKey, token) {
  const provider = getProvider(providerKey)
  if (!token || !String(token).trim()) throw new Error(`请填写 ${provider.name} 访问令牌`)
  const data = await platformRequest(providerKey, '/user', token)
  if (providerKey === 'github') {
    return {
      provider: providerKey,
      providerName: provider.name,
      login: data?.login || '',
      name: data?.name || data?.login || '',
      avatarUrl: data?.avatar_url || '',
      htmlUrl: data?.html_url || '',
    }
  }
  if (providerKey === 'gitlab') {
    return {
      provider: providerKey,
      providerName: provider.name,
      login: data?.username || '',
      name: data?.name || data?.username || '',
      avatarUrl: data?.avatar_url || '',
      htmlUrl: data?.web_url || '',
    }
  }
  return {
    provider: providerKey,
    providerName: provider.name,
    login: data?.login || '',
    name: data?.name || data?.login || '',
    avatarUrl: data?.avatar_url || '',
    htmlUrl: data?.html_url || '',
  }
}

function normalizeUpdatedAt(value) {
  return value || ''
}

export async function fetchUserRepos(providerKey, token) {
  const provider = getProvider(providerKey)
  const items = []
  const seen = new Set()
  const maxPages = 3
  for (let page = 1; page <= maxPages; page++) {
    let rows = []
    if (providerKey === 'github') {
      rows = await platformRequest(providerKey, `/user/repos?per_page=100&page=${page}&sort=updated&affiliation=owner,collaborator,organization_member`, token)
      for (const r of Array.isArray(rows) ? rows : []) {
        const owner = r.owner?.login || String(r.full_name || '').split('/')[0] || ''
        const repo = r.name || String(r.full_name || '').split('/')[1] || ''
        const fullName = r.full_name || `${owner}/${repo}`
        const id = `github:${fullName}`
        if (seen.has(id)) continue
        seen.add(id)
        items.push({
          id,
          provider: providerKey,
          providerName: provider.name,
          repoId: String(r.id ?? ''),
          owner,
          repo,
          fullName,
          description: r.description || '',
          htmlUrl: r.html_url || `https://github.com/${fullName}`,
          defaultBranch: r.default_branch || '',
          private: Boolean(r.private),
          stars: Number(r.stargazers_count || 0),
          openIssues: Number(r.open_issues_count || 0),
          hasIssues: Boolean(r.has_issues !== false),
          updatedAt: normalizeUpdatedAt(r.updated_at || r.pushed_at),
        })
      }
    } else if (providerKey === 'gitlab') {
      rows = await platformRequest(providerKey, `/projects?membership=true&per_page=100&page=${page}&order_by=last_activity_at&sort=desc`, token)
      for (const r of Array.isArray(rows) ? rows : []) {
        const fullName = r.path_with_namespace || ''
        const owner = r.namespace?.full_path || fullName.split('/').slice(0, -1).join('/')
        const repo = r.path || fullName.split('/').slice(-1)[0] || ''
        const id = `gitlab:${fullName || r.id}`
        if (seen.has(id)) continue
        seen.add(id)
        items.push({
          id,
          provider: providerKey,
          providerName: provider.name,
          repoId: String(r.id ?? ''),
          owner,
          repo,
          fullName: fullName || `${owner}/${repo}`,
          description: r.description || '',
          htmlUrl: r.web_url || `https://gitlab.com/${fullName}`,
          defaultBranch: r.default_branch || '',
          private: r.visibility ? r.visibility !== 'public' : Boolean(r.visibility_level === 0),
          stars: Number(r.star_count || 0),
          openIssues: Number(r.open_issues_count || 0),
          hasIssues: r.issues_enabled !== false,
          updatedAt: normalizeUpdatedAt(r.last_activity_at || r.updated_at),
        })
      }
    } else {
      rows = await platformRequest(providerKey, `/user/repos?type=all&per_page=100&page=${page}&sort=updated&direction=desc`, token)
      for (const r of Array.isArray(rows) ? rows : []) {
        const fullName = r.full_name || `${r.owner?.login || ''}/${r.path || r.name || ''}`
        const fullSegments = fullName.split('/').filter(Boolean)
        const repo = fullSegments.length > 1 ? fullSegments[fullSegments.length - 1] : (r.path || r.name || '')
        const owner = fullSegments.length > 1 ? fullSegments.slice(0, -1).join('/') : (r.namespace?.path || r.owner?.login || '')
        const id = `gitee:${fullName}`
        if (seen.has(id)) continue
        seen.add(id)
        items.push({
          id,
          provider: providerKey,
          providerName: provider.name,
          repoId: String(r.id ?? ''),
          owner,
          repo,
          fullName,
          description: r.description || '',
          htmlUrl: (r.html_url || `https://gitee.com/${fullName}`).replace(/\.git$/, ''),
          defaultBranch: r.default_branch || '',
          private: Boolean(r.private),
          stars: Number(r.stargazers_count || 0),
          openIssues: Number(r.open_issues_count || 0),
          hasIssues: r.has_issues !== false,
          updatedAt: normalizeUpdatedAt(r.updated_at || r.pushed_at),
        })
      }
    }
    if (!Array.isArray(rows) || rows.length < 100) break
  }
  items.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
  return items
}

function normalizeIssue({ providerKey, providerName, number, externalNumber, title, body, author, repo, createdAt, updatedAt, labels, assignees, htmlUrl, comments, state }) {
  return {
    id: `ISS-${number}`,
    number,
    externalNumber: externalNumber !== undefined ? String(externalNumber) : String(number),
    provider: providerKey,
    providerName,
    title: title || '',
    body: body || '',
    author: author || 'unknown',
    repo,
    createdAt: createdAt || new Date().toISOString(),
    updatedAt: updatedAt || new Date().toISOString(),
    status: 'pending',
    labels,
    owner: assignees[0] || null,
    appliedActions: [],
    triageId: null,
    traceId: null,
    github: {
      number,
      state: state || 'open',
      htmlUrl: htmlUrl || '',
      labels,
      assignees,
      comments: Number(comments || 0),
    },
  }
}

function namesOf(list) {
  return (Array.isArray(list) ? list : [])
    .map((item) => (typeof item === 'string' ? item : item?.name))
    .filter(Boolean)
}

function loginsOf(list) {
  return (Array.isArray(list) ? list : [])
    .map((item) => (typeof item === 'string' ? item : item?.login || item?.username))
    .filter(Boolean)
}

export async function fetchRepoSnapshot(providerKey, target, token) {
  const provider = getProvider(providerKey)
  let owner = target.owner || ''
  let repo = target.repo || ''
  const fullNameInput = target.fullName || (owner && repo ? `${owner}/${repo}` : '')
  const repoId = target.repoId ? String(target.repoId) : ''

  if (providerKey === 'github') {
    if (!owner || !repo) {
      const parsed = String(fullNameInput || '').split('/')
      owner = parsed[0] || ''
      repo = parsed[1] || ''
    }
    if (!owner || !repo) throw new Error('GitHub 仓库名称不完整')
    const repoInfo = await platformRequest(providerKey, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, token)
    let labels = []
    try {
      const labelItems = await platformRequest(providerKey, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/labels?per_page=100`, token)
      labels = namesOf(labelItems)
    } catch { /* labels 读取失败不阻断主流程 */ }
    let assignees = []
    try {
      const assigneeItems = await platformRequest(providerKey, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/assignees?per_page=50`, token)
      assignees = loginsOf(assigneeItems)
    } catch { /* assignees 读取失败不阻断主流程 */ }
    const fetched = []
    for (let page = 1; page <= 5; page++) {
      const items = await platformRequest(providerKey, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues?state=open&per_page=100&page=${page}&sort=updated&direction=desc`, token)
      if (!Array.isArray(items) || items.length === 0) break
      for (const item of items) {
        if (item.pull_request) continue
        fetched.push(item)
      }
      if (items.length < 100) break
    }
    const fullName = repoInfo?.full_name || `${owner}/${repo}`
    const issues = fetched.map((item) => {
      const labelNames = namesOf(item.labels)
      const assigneeLogins = loginsOf(item.assignees)
      return normalizeIssue({
        providerKey, providerName: provider.name,
        number: item.number,
        externalNumber: item.number,
        title: item.title,
        body: item.body,
        author: item.user?.login,
        repo: fullName,
        createdAt: item.created_at,
        updatedAt: item.updated_at,
        labels: labelNames,
        assignees: assigneeLogins,
        htmlUrl: item.html_url || `https://github.com/${fullName}/issues/${item.number}`,
        comments: item.comments,
        state: item.state,
      })
    })
    return {
      repo: {
        provider: providerKey,
        providerName: provider.name,
        repoId: String(repoInfo?.id ?? repoId),
        owner: repoInfo?.owner?.login || owner,
        repo: repoInfo?.name || repo,
        fullName,
        name: fullName,
        description: repoInfo?.description || '',
        stars: Number(repoInfo?.stargazers_count || 0),
        openIssues: Number(repoInfo?.open_issues_count || 0),
        defaultBranch: repoInfo?.default_branch || '',
        htmlUrl: repoInfo?.html_url || `https://github.com/${fullName}`,
        labels,
        assignees,
        assigneeIds: {},
      },
      issues,
    }
  }

  if (providerKey === 'gitlab') {
    const ref = repoId || encodeURIComponent(fullNameInput || `${owner}/${repo}`)
    const project = await platformRequest(providerKey, `/projects/${ref}`, token)
    const fullName = project?.path_with_namespace || fullNameInput
    owner = project?.namespace?.full_path || fullName.split('/').slice(0, -1).join('/')
    repo = project?.path || fullName.split('/').slice(-1)[0] || ''
    let labels = []
    try {
      labels = namesOf(await platformRequest(providerKey, `/projects/${ref}/labels?per_page=100`, token))
    } catch { /* labels 读取失败不阻断主流程 */ }
    let assignees = []
    const assigneeIds = {}
    try {
      const members = await platformRequest(providerKey, `/projects/${ref}/members/all?per_page=100`, token)
      for (const m of Array.isArray(members) ? members : []) {
        if (m?.username) {
          assignees.push(m.username)
          if (m.id !== undefined) assigneeIds[m.username.toLowerCase()] = m.id
        }
      }
    } catch { /* members 读取失败不阻断主流程 */ }
    if (project?.namespace?.kind === 'user' && project?.namespace?.name && !assignees.includes(project.namespace.name)) {
      assignees.push(project.namespace.name)
    }
    const fetched = []
    for (let page = 1; page <= 5; page++) {
      const items = await platformRequest(providerKey, `/projects/${ref}/issues?state=opened&per_page=100&page=${page}&order_by=updated_at&sort=desc`, token)
      if (!Array.isArray(items) || items.length === 0) break
      fetched.push(...items)
      if (items.length < 100) break
    }
    const issues = fetched.map((item) => {
      const labelNames = namesOf(item.labels)
      const assigneeLogins = loginsOf(item.assignees)
      return normalizeIssue({
        providerKey, providerName: provider.name,
        number: item.iid ?? item.id,
        externalNumber: item.iid ?? item.id,
        title: item.title,
        body: item.description,
        author: item.author?.username,
        repo: fullName,
        createdAt: item.created_at,
        updatedAt: item.updated_at,
        labels: labelNames,
        assignees: assigneeLogins,
        htmlUrl: item.web_url || `https://gitlab.com/${fullName}/-/issues/${item.iid}`,
        comments: item.user_notes_count,
        state: item.state === 'closed' ? 'closed' : 'open',
      })
    })
    return {
      repo: {
        provider: providerKey,
        providerName: provider.name,
        repoId: String(project?.id ?? repoId),
        owner,
        repo,
        fullName,
        name: fullName,
        description: project?.description || '',
        stars: Number(project?.star_count || 0),
        openIssues: Number(project?.open_issues_count || 0),
        defaultBranch: project?.default_branch || '',
        htmlUrl: project?.web_url || `https://gitlab.com/${fullName}`,
        labels,
        assignees,
        assigneeIds,
      },
      issues,
    }
  }

  // Gitee
  if (!owner || !repo) {
    const parsed = String(fullNameInput || '').split('/')
    owner = parsed[0] || ''
    repo = parsed[1] || ''
  }
  if (!owner || !repo) throw new Error('Gitee 仓库名称不完整')
  const repoInfo = await platformRequest(providerKey, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, token)
  const fullName = repoInfo?.full_name || `${owner}/${repo}`
  const fullSegments = fullName.split('/').filter(Boolean)
  const canonicalRepo = fullSegments.length > 1 ? fullSegments[fullSegments.length - 1] : (repoInfo?.path || repoInfo?.name || repo)
  const canonicalOwner = fullSegments.length > 1 ? fullSegments.slice(0, -1).join('/') : (repoInfo?.namespace?.path || repoInfo?.owner?.login || owner)
  const canonicalHtmlUrl = (repoInfo?.html_url || `https://gitee.com/${fullName}`).replace(/\.git$/, '')
  let labels = []
  try {
    labels = namesOf(await platformRequest(providerKey, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/labels?per_page=100`, token))
  } catch { /* labels 读取失败不阻断主流程 */ }
  let assignees = []
  try {
    assignees = loginsOf(await platformRequest(providerKey, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/collaborators?per_page=100`, token))
  } catch { /* collaborators 读取失败不阻断主流程 */ }
  const ownerLogin = repoInfo?.owner?.login
  if (ownerLogin && !assignees.includes(ownerLogin)) assignees.push(ownerLogin)
  const fetched = []
  for (let page = 1; page <= 5; page++) {
    const items = await platformRequest(providerKey, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues?state=open&per_page=100&page=${page}&sort=updated&direction=desc`, token)
    if (!Array.isArray(items) || items.length === 0) break
    fetched.push(...items)
    if (items.length < 100) break
  }
  const issues = fetched.map((item, idx) => {
    const ext = String(item.number ?? item.id ?? idx + 1)
    const numeric = typeof item.number === 'number' && Number.isFinite(item.number) ? item.number : idx + 1
    const labelNames = namesOf(item.labels)
    const assigneeLogins = loginsOf(item.assignees)
    return normalizeIssue({
      providerKey, providerName: provider.name,
      number: numeric,
      externalNumber: ext,
      title: item.title,
      body: item.body,
      author: item.user?.login,
      repo: fullName,
      createdAt: item.created_at,
      updatedAt: item.updated_at,
      labels: labelNames,
      assignees: assigneeLogins,
      htmlUrl: item.html_url || `https://gitee.com/${fullName}/issues/${ext}`,
      comments: item.comments,
      state: item.state === 'closed' ? 'closed' : 'open',
    })
  })
  return {
    repo: {
      provider: providerKey,
      providerName: provider.name,
      repoId: String(repoInfo?.id ?? repoId),
      owner: canonicalOwner,
      repo: canonicalRepo,
      fullName,
      name: fullName,
      description: repoInfo?.description || '',
      stars: Number(repoInfo?.stargazers_count || 0),
      openIssues: Number(repoInfo?.open_issues_count || 0),
      defaultBranch: repoInfo?.default_branch || '',
      htmlUrl: canonicalHtmlUrl,
      labels,
      assignees,
      assigneeIds: {},
    },
    issues,
  }
}

export async function writeBackIssue({ providerKey, repoConfig, issue, labels = [], owner = '', commentBody = '' }) {
  const provider = getProvider(providerKey)
  const token = repoConfig.token
  if (!token) throw new Error(`未配置 ${provider.name} 写回令牌：请重新授权平台账号或填写具有写权限的访问令牌`)
  const issueNumber = issue.externalNumber || issue.number
  let htmlUrl = issue.github?.htmlUrl || repoConfig.htmlUrl || ''

  if (providerKey === 'github') {
    const base = `/repos/${encodeURIComponent(repoConfig.owner)}/${encodeURIComponent(repoConfig.repo)}/issues/${issueNumber}`
    if (labels.length > 0) {
      await platformRequest(providerKey, `${base}/labels`, token, { method: 'POST', body: { labels } })
    }
    if (owner) {
      await platformRequest(providerKey, `${base}/assignees`, token, { method: 'POST', body: { assignees: [owner] } })
    }
    if (commentBody) {
      await platformRequest(providerKey, `${base}/comments`, token, { method: 'POST', body: { body: commentBody } })
    }
    if (labels.length > 0 || owner || commentBody) {
      try {
        const latest = await platformRequest(providerKey, `/repos/${encodeURIComponent(repoConfig.owner)}/${encodeURIComponent(repoConfig.repo)}/issues/${issueNumber}`, token)
        htmlUrl = latest?.html_url || htmlUrl
      } catch { /* 读取最新链接失败不阻断写回结果 */ }
    }
    return { labels, owner: owner || null, commentPosted: Boolean(commentBody), htmlUrl }
  }

  if (providerKey === 'gitlab') {
    const ref = repoConfig.repoId || encodeURIComponent(repoConfig.fullName || `${repoConfig.owner}/${repoConfig.repo}`)
    const base = `/projects/${ref}/issues/${issueNumber}`
    if (labels.length > 0 || owner) {
      const body = {}
      if (labels.length > 0) {
        const merged = [...new Set([...(issue.labels || []), ...labels])]
        body.labels = merged.join(',')
      }
      if (owner) {
        const assigneeId = repoConfig.assigneeIds?.[String(owner).toLowerCase()]
        if (!assigneeId) {
          throw new Error(`负责人 ${owner} 不是 GitLab 项目成员；请先邀请该成员或取消指派后再确认`)
        }
        body.assignee_ids = [assigneeId]
      }
      await platformRequest(providerKey, base, token, { method: 'PUT', body })
    }
    if (commentBody) {
      await platformRequest(providerKey, `${base}/notes`, token, { method: 'POST', body: { body: commentBody } })
    }
    if (labels.length > 0 || owner || commentBody) {
      try {
        const latest = await platformRequest(providerKey, base, token)
        htmlUrl = latest?.web_url || htmlUrl
      } catch { /* 读取最新链接失败不阻断写回结果 */ }
    }
    return { labels, owner: owner || null, commentPosted: Boolean(commentBody), htmlUrl }
  }

  // Gitee
  const base = `/repos/${encodeURIComponent(repoConfig.owner)}/${encodeURIComponent(repoConfig.repo)}/issues/${encodeURIComponent(issueNumber)}`
  if (labels.length > 0 || owner) {
    const body = {}
    if (labels.length > 0) {
      const merged = [...new Set([...(issue.labels || []), ...labels])]
      body.labels = merged.join(',')
    }
    if (owner) body.assignee = owner
    await platformRequest(providerKey, base, token, { method: 'PATCH', body })
  }
  if (commentBody) {
    await platformRequest(providerKey, `${base}/comments`, token, { method: 'POST', body: { body: commentBody } })
  }
  if (labels.length > 0 || owner || commentBody) {
    try {
      const latest = await platformRequest(providerKey, base, token)
      htmlUrl = latest?.html_url || htmlUrl
    } catch { /* 读取最新链接失败不阻断写回结果 */ }
  }
  return { labels, owner: owner || null, commentPosted: Boolean(commentBody), htmlUrl }
}

export function publicPlatform(session) {
  const p = session?.platform
  if (!p) return null
  return {
    provider: p.provider,
    providerName: p.providerName,
    account: {
      provider: p.account?.provider || p.provider,
      providerName: p.account?.providerName || p.providerName,
      login: p.account?.login || '',
      name: p.account?.name || p.account?.login || '',
      avatarUrl: p.account?.avatarUrl || '',
      htmlUrl: p.account?.htmlUrl || '',
    },
  }
}

function repoProjectRef(repoConfig) {
  const providerKey = repoConfig.provider || 'github'
  if (providerKey === 'gitlab') {
    return repoConfig.repoId || encodeURIComponent(repoConfig.fullName || `${repoConfig.owner}/${repoConfig.repo}`)
  }
  return `${encodeURIComponent(repoConfig.owner)}/${encodeURIComponent(repoConfig.repo)}`
}

export async function fetchRepoPulls(providerKey, target, token) {
  const provider = getProvider(providerKey)
  const owner = target.owner || ''
  const repo = target.repo || ''
  const fullName = target.fullName || (owner && repo ? `${owner}/${repo}` : '')
  const repoId = target.repoId ? String(target.repoId) : ''
  const pulls = []
  if (providerKey === 'github') {
    for (let page = 1; page <= 3; page++) {
      const items = await platformRequest(providerKey, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls?state=open&per_page=100&page=${page}&sort=updated&direction=desc`, token)
      if (!Array.isArray(items) || items.length === 0) break
      for (const item of items) {
        pulls.push({
          id: `PR-${item.number}`,
          provider: providerKey,
          providerName: provider.name,
          number: item.number,
          externalNumber: String(item.number),
          title: item.title || '',
          body: item.body || '',
          author: item.user?.login || 'unknown',
          repo: fullName,
          state: item.state === 'closed' ? 'closed' : 'open',
          draft: Boolean(item.draft),
          labels: namesOf(item.labels),
          htmlUrl: item.html_url || `https://github.com/${fullName}/pull/${item.number}`,
          sourceBranch: item.head?.ref || '',
          targetBranch: item.base?.ref || '',
          updatedAt: item.updated_at || item.created_at || '',
          createdAt: item.created_at || '',
        })
      }
      if (items.length < 100) break
    }
  } else if (providerKey === 'gitlab') {
    const ref = repoId || encodeURIComponent(fullName)
    for (let page = 1; page <= 3; page++) {
      const items = await platformRequest(providerKey, `/projects/${ref}/merge_requests?state=opened&per_page=100&page=${page}&order_by=updated_at&sort=desc`, token)
      if (!Array.isArray(items) || items.length === 0) break
      for (const item of items) {
        pulls.push({
          id: `PR-${item.iid ?? item.id}`,
          provider: providerKey,
          providerName: provider.name,
          number: item.iid ?? item.id,
          externalNumber: String(item.iid ?? item.id),
          title: item.title || '',
          body: item.description || '',
          author: item.author?.username || 'unknown',
          repo: fullName,
          state: item.state === 'closed' ? 'closed' : item.state === 'merged' ? 'merged' : 'open',
          draft: Boolean(item.draft || item.work_in_progress),
          labels: namesOf(item.labels),
          htmlUrl: item.web_url || `https://gitlab.com/${fullName}/-/merge_requests/${item.iid}`,
          sourceBranch: item.source_branch || '',
          targetBranch: item.target_branch || '',
          updatedAt: item.updated_at || item.created_at || '',
          createdAt: item.created_at || '',
        })
      }
      if (items.length < 100) break
    }
  } else if (providerKey === 'gitee') {
    for (let page = 1; page <= 3; page++) {
      const items = await platformRequest(providerKey, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls?state=open&per_page=100&page=${page}&sort=updated&direction=desc`, token)
      if (!Array.isArray(items) || items.length === 0) break
      items.forEach((item) => {
        const ext = String(item.number ?? item.id ?? pulls.length + 1)
        const numeric = typeof item.number === 'number' && Number.isFinite(item.number) ? item.number : pulls.length + 1
        pulls.push({
          id: `PR-${numeric}`,
          provider: providerKey,
          providerName: provider.name,
          number: numeric,
          externalNumber: ext,
          title: item.title || '',
          body: item.body || '',
          author: item.user?.login || 'unknown',
          repo: fullName,
          state: item.state === 'closed' ? 'closed' : item.state === 'merged' ? 'merged' : 'open',
          draft: Boolean(item.draft),
          labels: namesOf(item.labels),
          htmlUrl: item.html_url || `https://gitee.com/${fullName}/pulls/${ext}`,
          sourceBranch: item.head?.ref || item.head?.label || '',
          targetBranch: item.base?.ref || item.base?.label || '',
          updatedAt: item.updated_at || item.created_at || '',
          createdAt: item.created_at || '',
        })
      })
      if (items.length < 100) break
    }
  }
  return pulls
}

export async function performIssueAction(providerKey, repoConfig, issue, action, payload = {}) {
  const provider = getProvider(providerKey)
  const token = repoConfig.token
  if (!token) throw new Error(`未配置 ${provider.name} 令牌，无法执行仓库操作`)
  const number = encodeURIComponent(String(issue.externalNumber || issue.number))
  let htmlUrl = issue.github?.htmlUrl || ''
  if (providerKey === 'github') {
    const base = `/repos/${repoProjectRef(repoConfig)}/issues/${number}`
    if (action === 'comment') {
      await platformRequest(providerKey, `${base}/comments`, token, { method: 'POST', body: { body: payload.body } })
    } else if (action === 'close' || action === 'reopen') {
      await platformRequest(providerKey, base, token, { method: 'PATCH', body: { state: action === 'close' ? 'closed' : 'open' } })
    } else throw new Error('不支持的 Issue 操作')
  } else if (providerKey === 'gitlab') {
    const base = `/projects/${repoProjectRef(repoConfig)}/issues/${number}`
    if (action === 'comment') {
      await platformRequest(providerKey, `${base}/notes`, token, { method: 'POST', body: { body: payload.body } })
    } else if (action === 'close' || action === 'reopen') {
      await platformRequest(providerKey, base, token, { method: 'PUT', body: { state_event: action === 'close' ? 'close' : 'reopen' } })
    } else throw new Error('不支持的 Issue 操作')
  } else {
    const base = `/repos/${repoProjectRef(repoConfig)}/issues/${number}`
    if (action === 'comment') {
      await platformRequest(providerKey, `${base}/comments`, token, { method: 'POST', body: { body: payload.body } })
    } else if (action === 'close' || action === 'reopen') {
      await platformRequest(providerKey, base, token, { method: 'PATCH', body: { state: action === 'close' ? 'closed' : 'open' } })
    } else throw new Error('不支持的 Issue 操作')
  }
  try {
    if (providerKey === 'gitlab') {
      const latest = await platformRequest(providerKey, `/projects/${repoProjectRef(repoConfig)}/issues/${number}`, token)
      htmlUrl = latest?.web_url || htmlUrl
    } else {
      const latest = await platformRequest(providerKey, `/repos/${repoProjectRef(repoConfig)}/issues/${number}`, token)
      htmlUrl = latest?.html_url || htmlUrl
    }
  } catch { /* 读取最新链接失败不阻断操作 */ }
  return { action, htmlUrl, state: action === 'close' ? 'closed' : action === 'reopen' ? 'open' : (issue.github?.state || 'open') }
}

export async function performPullAction(providerKey, repoConfig, pull, action, payload = {}) {
  const provider = getProvider(providerKey)
  const token = repoConfig.token
  if (!token) throw new Error(`未配置 ${provider.name} 令牌，无法执行 PR 操作`)
  const number = encodeURIComponent(String(pull.externalNumber || pull.number))
  let htmlUrl = pull.htmlUrl || ''
  if (providerKey === 'github') {
    const repoPath = `/repos/${repoProjectRef(repoConfig)}`
    if (action === 'comment') {
      await platformRequest(providerKey, `${repoPath}/issues/${number}/comments`, token, { method: 'POST', body: { body: payload.body } })
    } else if (action === 'close' || action === 'reopen') {
      await platformRequest(providerKey, `${repoPath}/pulls/${number}`, token, { method: 'PATCH', body: { state: action === 'close' ? 'closed' : 'open' } })
    } else if (action === 'merge') {
      await platformRequest(providerKey, `${repoPath}/pulls/${number}/merge`, token, { method: 'PUT', body: { merge_method: payload.mergeMethod || 'merge' } })
    } else throw new Error('不支持的 PR 操作')
    try {
      const latest = await platformRequest(providerKey, `${repoPath}/pulls/${number}`, token)
      htmlUrl = latest?.html_url || htmlUrl
    } catch { /* ignore */ }
  } else if (providerKey === 'gitlab') {
    const ref = repoProjectRef(repoConfig)
    const base = `/projects/${ref}/merge_requests/${number}`
    if (action === 'comment') {
      await platformRequest(providerKey, `${base}/notes`, token, { method: 'POST', body: { body: payload.body } })
    } else if (action === 'close' || action === 'reopen') {
      await platformRequest(providerKey, base, token, { method: 'PUT', body: { state_event: action === 'close' ? 'close' : 'reopen' } })
    } else if (action === 'merge') {
      await platformRequest(providerKey, `${base}/merge`, token, { method: 'PUT', body: {} })
    } else throw new Error('不支持的 PR 操作')
  } else {
    const base = `/repos/${repoProjectRef(repoConfig)}/pulls/${number}`
    if (action === 'comment') {
      await platformRequest(providerKey, `${base}/comments`, token, { method: 'POST', body: { body: payload.body } })
    } else if (action === 'close' || action === 'reopen') {
      await platformRequest(providerKey, base, token, { method: 'PATCH', body: { state: action === 'close' ? 'closed' : 'open' } })
    } else if (action === 'merge') {
      await platformRequest(providerKey, `${base}/merge`, token, { method: 'PUT', body: {} })
    } else throw new Error('不支持的 PR 操作')
  }
  return { action, htmlUrl, state: action === 'close' ? 'closed' : action === 'reopen' ? 'open' : action === 'merge' ? 'merged' : pull.state }
}
