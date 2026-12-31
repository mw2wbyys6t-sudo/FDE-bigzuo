import { test, expect, type Page } from '@playwright/test'

async function login(page: Page, username = 'maintainer', password = 'issuepilot123') {
  await page.goto('/#/login')
  await page.getByPlaceholder('请输入用户名').fill(username)
  await page.getByPlaceholder('请输入密码').fill(password)
  await page.getByRole('button', { name: '登录工作台' }).click()
  await expect(page.getByRole('heading', { level: 1, name: '分诊总览' })).toBeVisible({ timeout: 20_000 })
}

test('未登录跳转登录页，维护者登录后进入总览并看到种子 Issue', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/#\/login/)
  await expect(page.getByRole('heading', { name: '登录维护者工作台' })).toBeVisible()
  await login(page)
  await expect(page.getByRole('heading', { name: '需要优先关注' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '智能体运行状态' })).toBeVisible()
  await expect(page.getByRole('button', { name: /查看 Issue #1287/ }).first()).toBeVisible()
})

test('Issue 工作台支持搜索、进入详情并下载 Markdown 报告', async ({ page }) => {
  await login(page)
  await page.getByRole('link', { name: 'Issue 工作台' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Issue 工作台' })).toBeVisible()
  const search = page.getByLabel('搜索 Issue')
  await search.fill('SQL')
  await expect(page.getByRole('button', { name: /查看 Issue #1287/ }).first()).toBeVisible()
  await page.getByRole('button', { name: /查看 Issue #1287/ }).first().click()
  await expect(page).toHaveURL(/#\/issues\/ISS-1287/)
  await expect(page.getByRole('heading', { level: 1, name: /登录接口疑似存在 SQL 注入/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Yuyi · 汇总与裁决' })).toBeVisible()
  await expect(page.getByText('4 个 dak 结果')).toBeVisible()
  await page.getByRole('button', { name: '导出报告' }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByText('下载 Markdown 报告').click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.md$/)
})

test('新建本地 Issue 后运行分诊，详情出现 Yuyi 裁决与 4 个 dak 结果', async ({ page }) => {
  await login(page)
  await page.getByRole('link', { name: 'Issue 工作台' }).first().click()
  await page.getByRole('button', { name: '新建本地 Issue' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByPlaceholder('标题：例如 导出报告时页面卡死').fill('导出报告时页面卡死')
  await dialog.getByPlaceholder('描述现象、复现步骤、环境信息…').fill('复现步骤：打开导出页；点击导出后页面卡死。环境：Windows 11，版本 v1.0.0。')
  await dialog.getByRole('button', { name: '创建并进入详情' }).click()
  await expect(page).toHaveURL(/#\/issues\/ISS-/)
  await expect(page.getByRole('heading', { level: 1, name: '导出报告时页面卡死' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '这条 Issue 还没有分诊' })).toBeVisible()
  await page.getByRole('button', { name: '运行分诊' }).first().click()
  await expect(page.getByRole('heading', { name: 'Yuyi · 汇总与裁决' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('4 个 dak 结果')).toBeVisible()
  await expect(page.getByRole('heading', { name: '人工确认' })).toBeVisible()
})

test('团队协作、运行轨迹、规则与数据、安全中心页面均可访问', async ({ page }) => {
  await login(page)

  await page.getByRole('link', { name: '团队协作' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: '团队协作中心' })).toBeVisible()
  await expect(page.getByText('分享链接管理').first()).toBeVisible()

  await page.getByRole('link', { name: '运行轨迹' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: '运行轨迹与审计' })).toBeVisible()
  await expect(page.getByText('分诊轨迹列表').first()).toBeVisible()
  await page.getByRole('button', { name: /查看轨迹 tr_/ }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: '运行轨迹详情' })).toBeVisible()
  await expect(page.getByText('执行时间线').first()).toBeVisible()

  await page.getByRole('link', { name: '规则与数据' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: '规则与数据' })).toBeVisible()
  await expect(page.getByText('智能体分工（Yuyi + 4 个 dak）').first()).toBeVisible()

  await page.getByRole('link', { name: '安全中心' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: '安全中心' })).toBeVisible()
  await expect(page.getByText('红线自检').first()).toBeVisible()
  await expect(page.getByText('安全漏报回归用例').first()).toBeVisible()
})

test('只读访客界面禁用写操作，服务端写接口返回 403', async ({ page }) => {
  await login(page, 'viewer', 'viewer123')
  await page.getByRole('link', { name: 'Issue 工作台' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Issue 工作台' })).toBeVisible()
  await expect(page.getByText('当前为只读访客账号').first()).toBeVisible()
  await expect(page.getByRole('button', { name: '新建本地 Issue' })).toBeDisabled()

  const token = await page.evaluate(() => {
    const raw = localStorage.getItem('issuepilot.auth.v1')
    return raw ? JSON.parse(raw).token : ''
  })
  expect(token).toBeTruthy()
  const response = await page.request.post('/api/issues', {
    headers: { Authorization: `Bearer ${token}` },
    data: { title: 'viewer 写入尝试', body: '应被服务端拒绝' },
  })
  expect(response.status()).toBe(403)
})
