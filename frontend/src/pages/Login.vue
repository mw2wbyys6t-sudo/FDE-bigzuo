<template>
  <div class="login-page">
    <section class="login-hero">
      <div class="login-hero-inner">
        <div class="hero-brand">
          <img class="hero-logo" src="/brand/logo.png" alt="IssuePilot" />
          <div>
            <div class="hero-brand-name font-display">IssuePilot</div>
            <div class="hero-brand-sub">智能分诊工作台</div>
          </div>
        </div>

        <div class="hero-copy">
          <div class="hero-kicker"><span />维护者协作入口</div>
          <h1 class="font-display">让每一条 Issue<br /><em>都被认真分诊</em></h1>
          <p>Yuyi 负责委托与汇总裁决，4 个 dak 按阶段并行协作，安全类问题优先升级、绝不静默关闭。</p>
        </div>

        <div class="hero-team">
          <div class="hero-agent main">
            <img src="/agents/yuyi.png" alt="Yuyi" />
            <div><b>Yuyi</b><span>主智能体 · 规划与裁决</span></div>
          </div>
          <div class="hero-agent">
            <img src="/agents/dak.png" alt="dak" />
            <div><b>dak</b><span>子智能体 × 4 · 并行分析</span></div>
          </div>
        </div>

        <div class="hero-flow" aria-label="分诊编排流程">
          <div class="hero-flow-row">
            <span class="hero-node">输入预检</span><span class="hero-arrow">→</span>
            <span class="hero-node">类型识别</span><span class="hero-arrow">→</span>
            <span class="hero-node parallel">证据核查 ∥ 标签负责人</span><span class="hero-arrow">→</span>
            <span class="hero-node">回复草稿</span><span class="hero-arrow">→</span>
            <span class="hero-node">Yuyi 汇总</span>
          </div>
        </div>

        <div class="hero-redlines">
          <span class="hero-redline">不自动关闭 Issue</span>
          <span class="hero-redline">不替维护者承诺</span>
          <span class="hero-redline">写回需人工确认</span>
          <span class="hero-redline">安全类不公开草稿</span>
        </div>

        <div class="hero-glow hero-glow-a" />
        <div class="hero-glow hero-glow-b" />
        <div class="hero-rings" aria-hidden="true"><span /><span /><span /></div>
      </div>
    </section>

    <section class="login-panel">
      <div class="login-card">
        <div class="login-head">
          <span class="login-badge">Maintainer Access</span>
          <h2 class="font-display">登录维护者工作台</h2>
          <p>使用维护者账号登录，所有 Issue、分诊结果与审计记录均由动态服务端实时提供。</p>
        </div>

        <form class="login-form" @submit.prevent="submit">
          <label class="login-field">
            <span>用户名</span>
            <el-input v-model="username" size="large" placeholder="请输入用户名" autocomplete="username" :prefix-icon="User" :disabled="submitting" />
          </label>
          <label class="login-field">
            <span>密码</span>
            <el-input v-model="password" size="large" type="password" show-password placeholder="请输入密码" autocomplete="current-password" :prefix-icon="Lock" :disabled="submitting" />
          </label>

          <div v-if="error" class="login-error" role="alert">
            <el-icon><WarningFilled /></el-icon>
            <span>{{ error }}</span>
          </div>

          <el-button type="primary" size="large" native-type="submit" :loading="submitting" class="login-submit">
            {{ submitting ? '正在验证身份…' : '登录工作台' }}
            <el-icon v-if="!submitting" style="margin-left: 6px"><Right /></el-icon>
          </el-button>
        </form>

        <div class="login-divider"><span>或使用代码托管平台账号</span></div>
        <div class="platform-login">
          <button v-for="p in platformProviders" :key="p.key" type="button" class="platform-login-btn" @click="openPlatform(p.key)">
            <span class="platform-login-glyph" :style="{ background: p.color }">{{ p.glyph }}</span>
            <span class="platform-login-copy"><b>{{ p.name }}</b><small>登录并同步我的仓库</small></span>
          </button>
        </div>

        <PlatformAuthDialog v-model="platformDialog" mode="login" :default-provider="platformProvider" @success="onPlatformLogin" />

        <div class="demo-accounts">
          <div class="demo-title">演示账号 <span>点击自动填充</span></div>
          <div class="demo-list">
            <button type="button" class="demo-account" @click="fill('maintainer', 'issuepilot123')">
              <b>维护者</b>
              <span class="mono">maintainer / issuepilot123</span>
            </button>
            <button type="button" class="demo-account" @click="fill('security', 'security123')">
              <b>安全负责人</b>
              <span class="mono">security / security123</span>
            </button>
            <button type="button" class="demo-account wide" @click="fill('viewer', 'viewer123')">
              <b>只读访客（协作查看）</b>
              <span class="mono">viewer / viewer123 · 只能查看与下载，不能写回</span>
            </button>
          </div>
        </div>

        <div class="login-foot">动态服务端 · 登录会话 24 小时有效 · 所有写回均由人工确认</div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Lock, Right, User, WarningFilled } from '@element-plus/icons-vue'
import PlatformAuthDialog from '../components/PlatformAuthDialog.vue'
import { loginRequest } from '../auth'
import { platformList } from '../platforms'
import type { PlatformLink } from '../types'

const route = useRoute()
const router = useRouter()
const username = ref('')
const password = ref('')
const submitting = ref(false)
const error = ref('')
const platformProviders = platformList()
const platformDialog = ref(false)
const platformProvider = ref('github')

function fill(user: string, pass: string) {
  username.value = user
  password.value = pass
  error.value = ''
}

function targetAfterLogin() {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
  return redirect.startsWith('/') && redirect !== '/login' && redirect !== '/loading' ? redirect : '/'
}

function openPlatform(key: string) {
  platformProvider.value = key
  platformDialog.value = true
}

async function onPlatformLogin(_platform: PlatformLink) {
  await router.replace({ path: '/loading', query: { to: targetAfterLogin() } })
}

async function submit() {
  if (submitting.value) return
  error.value = ''
  const user = username.value.trim()
  const pass = password.value
  if (!user || !pass) {
    error.value = '请输入用户名和密码'
    return
  }
  submitting.value = true
  try {
    await loginRequest(user, pass)
    await router.replace({ path: '/loading', query: { to: targetAfterLogin() } })
  } catch (e) {
    error.value = e instanceof Error ? e.message : '登录失败，请稍后重试'
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(420px, 0.92fr);
  background:
    radial-gradient(circle at 88% 8%, rgba(15, 107, 79, 0.07), transparent 34%),
    radial-gradient(circle at 62% 96%, rgba(200, 162, 74, 0.1), transparent 32%),
    var(--bg);
}
.login-hero {
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(circle at 14% 8%, rgba(120, 200, 168, 0.26), transparent 36%),
    radial-gradient(circle at 90% 86%, rgba(200, 162, 74, 0.18), transparent 34%),
    linear-gradient(152deg, #0a3126 0%, #0f4636 50%, #08261f 100%);
  color: #f1f7f3;
  padding: 48px 56px;
  display: flex;
  align-items: center;
}
.login-hero::before {
  content: "";
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(230, 242, 234, 0.14) 1px, transparent 1px);
  background-size: 24px 24px;
  mask-image: radial-gradient(circle at 30% 30%, rgba(0,0,0,.55), transparent 72%);
  -webkit-mask-image: radial-gradient(circle at 30% 30%, rgba(0,0,0,.55), transparent 72%);
  pointer-events: none;
}
.login-hero::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(120deg, rgba(255,255,255,.05), transparent 38%);
  pointer-events: none;
}
.login-hero-inner { position: relative; z-index: 2; width: 100%; max-width: 620px; }
.hero-brand { display: flex; align-items: center; gap: 14px; }
.hero-logo {
  width: 58px; height: 58px; border-radius: 17px; display: block; flex: none;
  border: 1px solid rgba(246, 221, 155, 0.45);
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.28), 0 0 0 4px rgba(255, 255, 255, 0.05);
}
.hero-brand-name { font-size: 24px; font-weight: 700; letter-spacing: 0.6px; line-height: 1.1; }
.hero-brand-sub { font-size: 11px; letter-spacing: 2px; color: rgba(215, 242, 227, 0.64); margin-top: 4px; }
.hero-copy { margin-top: 58px; }
.hero-kicker {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 5px 11px; border-radius: 999px;
  border: 1px solid rgba(230, 194, 106, 0.32);
  background: rgba(230, 194, 106, 0.09);
  color: #f0d795; font-size: 11px; letter-spacing: 1.2px; margin-bottom: 18px;
}
.hero-kicker span { width: 6px; height: 6px; border-radius: 999px; background: #e6c26a; box-shadow: 0 0 0 3px rgba(230, 194, 106, 0.18); }
.hero-copy h1 { margin: 0; font-size: clamp(34px, 4.4vw, 54px); line-height: 1.18; font-weight: 700; letter-spacing: 1.2px; }
.hero-copy h1 em {
  font-style: normal;
  background: linear-gradient(100deg, #f4e6c2, #e6c26a 55%, #f7efd8);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.hero-copy p { margin: 20px 0 0; max-width: 500px; font-size: 14px; line-height: 1.85; color: rgba(231, 244, 238, 0.76); }
.hero-team { margin-top: 34px; display: flex; flex-wrap: wrap; gap: 10px; }
.hero-agent {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 14px 10px 10px; border-radius: 15px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.07);
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
}
.hero-agent img { width: 40px; height: 40px; border-radius: 12px; display: block; flex: none; box-shadow: 0 5px 14px rgba(0, 0, 0, 0.24); }
.hero-agent b { display: block; font-size: 13px; color: #f4fbf7; line-height: 1.3; }
.hero-agent span { display: block; font-size: 10.5px; color: rgba(215, 242, 227, 0.62); margin-top: 2px; }
.hero-agent.main { border-color: rgba(230, 194, 106, 0.42); background: linear-gradient(120deg, rgba(230, 194, 106, 0.16), rgba(255, 255, 255, 0.06)); }
.hero-flow { margin-top: 26px; }
.hero-flow-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.hero-node {
  padding: 7px 11px; border-radius: 10px; font-size: 11.5px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #e7f4ee;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.hero-node.parallel { background: rgba(14, 116, 144, 0.3); border-color: rgba(120, 205, 225, 0.45); }
.hero-arrow { font-size: 11px; color: rgba(215, 242, 227, 0.46); }
.hero-redlines { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 28px; }
.hero-redline {
  font-size: 11px; padding: 5px 10px; border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: rgba(231, 244, 238, 0.72);
  background: rgba(0, 0, 0, 0.14);
}
.hero-glow { position: absolute; border-radius: 50%; filter: blur(2px); pointer-events: none; }
.hero-glow-a { width: 420px; height: 420px; right: -160px; top: -140px; background: radial-gradient(circle, rgba(120, 200, 168, 0.24), transparent 64%); }
.hero-glow-b { width: 360px; height: 360px; left: -120px; bottom: -160px; background: radial-gradient(circle, rgba(200, 162, 74, 0.2), transparent 64%); }
.hero-rings { position: absolute; right: -90px; bottom: -120px; width: 380px; height: 380px; pointer-events: none; z-index: 0; opacity: .5; }
.hero-rings span { position: absolute; inset: 0; border-radius: 50%; border: 1px solid rgba(230, 194, 106, 0.24); }
.hero-rings span:nth-child(2) { inset: 46px; border-color: rgba(215, 242, 227, 0.14); }
.hero-rings span:nth-child(3) { inset: 96px; border-color: rgba(230, 194, 106, 0.18); }

.login-panel { display: flex; align-items: center; justify-content: center; padding: 44px 36px; }
.login-card {
  width: 100%; max-width: 440px;
  padding: 34px 32px 28px; border-radius: 26px;
  background: linear-gradient(180deg, #fffefb, #fffcf5);
  border: 1px solid rgba(206, 197, 177, 0.7);
  box-shadow: 0 1px 0 rgba(255,255,255,.9) inset, 0 24px 60px -24px rgba(23, 36, 30, 0.22), 0 2px 8px rgba(23, 36, 30, 0.04);
}
.login-badge {
  display: inline-block; padding: 4px 10px; margin-bottom: 12px;
  border-radius: 999px; font-size: 10px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase;
  color: #7a5a16; background: var(--gold-soft, #f6edd8); border: 1px solid rgba(200, 162, 74, 0.32);
}
.login-head h2 { margin: 0; font-size: 29px; letter-spacing: 0.4px; }
.login-head p { margin: 10px 0 0; font-size: 13px; color: var(--muted); line-height: 1.75; }
.login-form { margin-top: 26px; display: flex; flex-direction: column; gap: 16px; }
.login-field { display: flex; flex-direction: column; gap: 7px; font-size: 12.5px; font-weight: 600; color: var(--ink); }
.login-field :deep(.el-input__wrapper) {
  border-radius: 12px; padding: 4px 14px; background: #fffefb;
  box-shadow: 0 0 0 1px var(--line) inset;
  transition: box-shadow .16s ease;
}
.login-field :deep(.el-input__wrapper:hover) { box-shadow: 0 0 0 1px var(--line-strong) inset; }
.login-field :deep(.el-input__wrapper.is-focus) { box-shadow: 0 0 0 1.5px var(--green) inset, 0 0 0 4px rgba(15, 107, 79, 0.1); }
.login-field :deep(.el-input__inner) { font-size: 14px; }
.login-error {
  display: flex; align-items: flex-start; gap: 7px;
  padding: 10px 12px; border-radius: 11px;
  border: 1px solid #f0c9c4; background: var(--red-soft); color: #8a1b12;
  font-size: 12.5px; line-height: 1.55;
}
.login-submit {
  width: 100%; height: 46px; border-radius: 12px; font-size: 14px; font-weight: 600;
  background: linear-gradient(135deg, #11805d, #0b523d) !important;
  border: 1px solid #0b4a37 !important;
  box-shadow: 0 10px 22px -8px rgba(11, 82, 61, 0.55), inset 0 1px 0 rgba(255,255,255,.18) !important;
}
.login-submit:hover { filter: brightness(1.06); transform: translateY(-1px); }
.login-divider { display: flex; align-items: center; gap: 10px; margin: 22px 0 12px; font-size: 11px; color: var(--muted); white-space: nowrap; }
.login-divider::before, .login-divider::after { content: ""; flex: 1; height: 1px; }
.login-divider::before { background: linear-gradient(90deg, transparent, var(--line)); }
.login-divider::after { background: linear-gradient(90deg, var(--line), transparent); }
.platform-login { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.platform-login-btn {
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 11px 8px; border-radius: 13px; border: 1px solid var(--line);
  background: linear-gradient(180deg, #fffefb, #fbf8f1); cursor: pointer; font-family: inherit;
  transition: transform .16s ease, border-color .16s ease, box-shadow .16s ease;
}
.platform-login-btn:hover { transform: translateY(-1px); border-color: var(--green); box-shadow: 0 12px 22px -16px rgba(23, 36, 30, 0.4); }
.platform-login-glyph {
  width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center;
  color: #fff; font-size: 11px; font-weight: 800; letter-spacing: .02em;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 6px 12px -8px rgba(0, 0, 0, 0.4);
}
.platform-login-copy { display: flex; flex-direction: column; align-items: center; gap: 1px; line-height: 1.3; }
.platform-login-copy b { font-size: 12px; color: var(--ink); }
.platform-login-copy small { font-size: 10px; color: var(--muted); }
.demo-accounts { margin-top: 18px; padding: 14px; border-radius: 15px; border: 1px dashed var(--line-strong); background: rgba(250, 247, 239, 0.8); }
.demo-title { display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; }
.demo-title span { color: var(--muted); font-weight: 400; }
.demo-list { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
.demo-account {
  display: flex; flex-direction: column; gap: 3px; align-items: flex-start;
  padding: 9px 10px; border-radius: 11px; border: 1px solid var(--line);
  background: #fffefb; cursor: pointer; text-align: left;
  transition: border-color 0.16s ease, background-color 0.16s ease, transform 0.16s ease;
}
.demo-account:hover { border-color: var(--green); background: #fff; transform: translateY(-1px); }
.demo-account.wide { grid-column: 1 / -1; }
.demo-account b { font-size: 12px; }
.demo-account span { font-size: 10.5px; color: var(--muted); }
.login-foot { margin-top: 18px; font-size: 11.5px; color: var(--muted); text-align: center; line-height: 1.65; }

@media (max-width: 960px) {
  .login-page { grid-template-columns: 1fr; }
  .login-hero { padding: 32px 26px 40px; }
  .hero-copy { margin-top: 36px; }
  .hero-flow { margin-top: 26px; }
  .login-panel { padding: 28px 20px 46px; }
  .login-card { padding: 28px 22px 24px; }
}
@media (max-width: 520px) {
  .demo-list { grid-template-columns: 1fr; }
  .hero-copy h1 { font-size: 32px; }
}
</style>
