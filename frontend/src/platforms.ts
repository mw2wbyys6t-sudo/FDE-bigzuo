export interface PlatformMeta {
  key: string
  name: string
  glyph: string
  color: string
  tokenUrl: string
  tokenHint: string
}

export const PLATFORM_ORDER = ['github', 'gitlab', 'gitee']

export const PLATFORM_META: Record<string, PlatformMeta> = {
  github: {
    key: 'github',
    name: 'GitHub',
    glyph: 'GH',
    color: '#24292f',
    tokenUrl: 'https://github.com/settings/tokens/new?scopes=repo,read:org&description=IssuePilot',
    tokenHint: '创建 Personal Access Token，勾选 repo（读取私有仓库、Issues 与写回）',
  },
  gitlab: {
    key: 'gitlab',
    name: 'GitLab',
    glyph: 'GL',
    color: '#fc6d26',
    tokenUrl: 'https://gitlab.com/-/user_settings/personal_access_tokens',
    tokenHint: '创建 Personal Access Token，勾选 api（或 read_api + read_repository）',
  },
  gitee: {
    key: 'gitee',
    name: 'Gitee',
    glyph: 'G',
    color: '#c71d23',
    tokenUrl: 'https://gitee.com/profile/personal_access_tokens',
    tokenHint: '创建私人令牌，勾选 projects、issues、pull_requests 权限',
  },
}

export function platformMeta(key?: string): PlatformMeta {
  const normalized = String(key || '').toLowerCase()
  if (PLATFORM_META[normalized]) return PLATFORM_META[normalized]
  const label = key ? String(key) : '代码托管平台'
  return {
    key: normalized,
    name: label,
    glyph: label.slice(0, 2).toUpperCase(),
    color: '#0f6b4f',
    tokenUrl: '',
    tokenHint: '使用代码托管平台的个人访问令牌',
  }
}

export function platformList(): PlatformMeta[] {
  return PLATFORM_ORDER.map((key) => PLATFORM_META[key])
}
