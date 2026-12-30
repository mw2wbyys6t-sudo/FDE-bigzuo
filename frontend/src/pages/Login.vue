<template>
  <div class="login-page">
    <section class="login-hero">
      <div class="login-hero-inner">
        <div class="hero-brand">
          <div class="hero-mark"><el-icon :size="22"><List /></el-icon></div>
          <div>
            <div class="hero-brand-name font-display">IssuePilot</div>
            <div class="hero-brand-sub">智能分诊工作台</div>
          </div>
        </div>

        <div class="hero-copy">
          <h1 class="font-display">让每一条 Issue<br />都被认真分诊</h1>
          <p>Yuyi 负责委托与汇总裁决，4 个 dak 按阶段并行协作，安全类问题优先升级、绝不静默关闭。</p>
        </div>

        <div class="hero-team">
          <div class="hero-agent main">
            <img src="/agents/yuyi.svg" alt="Yuyi" />
            <div><b>Yuyi</b><span>主智能体 · 规划与裁决</span></div>
          </div>
          <div class="hero-agent">
            <img src="/agents/dak.svg" alt="dak" />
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
      </div>
    </section>

    <section class="login-panel">
      <div class="login-card">
        <div class="login-head">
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
import { loginRequest } from '../auth'

const route = useRoute()
const router = useRouter()
const username = ref('')
const password = ref('')
const submitting = ref(false)
const error = ref('')

function fill(user: string, pass: string) {
  username.value = user
  password.value = pass
  error.value = ''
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
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
    const target = redirect.startsWith('/') && redirect !== '/login' && redirect !== '/loading' ? redirect : '/'
    await router.replace({ path: '/loading', query: { to: target } })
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
  background: var(--bg);
}
.login-hero {
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(circle at 15% 10%, rgba(120, 200, 168, 0.22), transparent 34%),
    radial-gradient(circle at 88% 82%, rgba(180, 35, 24, 0.16), transparent 32%),
    linear-gradient(150deg, #0b3529 0%, #0f4636 52%, #0a2b22 100%);
  color: #f1f7f3;
  padding: 48px 56px;
  display: flex;
  align-items: center;
}
.login-hero-inner { position: relative; z-index: 1; width: 100%; max-width: 620px; }
.hero-brand { display: flex; align-items: center; gap: 12px; }
.hero-mark {
  width: 42px; height: 42px; border-radius: 13px;
  display: grid; place-items: center;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #d7f2e3;
}
.hero-brand-name { font-size: 22px; font-weight: 700; letter-spacing: 0.4px; }
.hero-brand-sub { font-size: 11px; letter-spacing: 1.6px; color: rgba(215, 242, 227, 0.66); }
.hero-copy { margin-top: 64px; }
.hero-copy h1 { margin: 0; font-size: clamp(34px, 4.4vw, 52px); line-height: 1.16; font-weight: 700; letter-spacing: 1px; }
.hero-copy p { margin: 20px 0 0; max-width: 500px; font-size: 14px; line-height: 1.85; color: rgba(231, 244, 238, 0.78); }
.hero-team { margin-top: 34px; display: flex; flex-wrap: wrap; gap: 10px; }
.hero-agent {
  display: flex; align-items: center; gap: 10px;
  padding: 9px 12px 9px 9px; border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.07);
}
.hero-agent img { width: 38px; height: 38px; border-radius: 11px; display: block; flex: none; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18); }
.hero-agent b { display: block; font-size: 13px; color: #f4fbf7; line-height: 1.3; }
.hero-agent span { display: block; font-size: 10.5px; color: rgba(215, 242, 227, 0.62); margin-top: 2px; }
.hero-agent.main { border-color: rgba(230, 194, 106, 0.38); background: rgba(230, 194, 106, 0.1); }
.hero-flow { margin-top: 26px; }
.hero-flow-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.hero-node {
  padding: 7px 11px; border-radius: 10px; font-size: 11.5px;
  background: rgba(255, 255, 255, 0.09);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #e7f4ee;
}
.hero-node.parallel { background: rgba(14, 116, 144, 0.28); border-color: rgba(120, 205, 225, 0.45); }
.hero-arrow { font-size: 11px; color: rgba(215, 242, 227, 0.48); }
.hero-redlines { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 28px; }
.hero-redline {
  font-size: 11px; padding: 5px 9px; border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: rgba(231, 244, 238, 0.72);
  background: rgba(0, 0, 0, 0.12);
}
.hero-glow { position: absolute; border-radius: 50%; filter: blur(2px); pointer-events: none; }
.hero-glow-a { width: 420px; height: 420px; right: -160px; top: -140px; background: radial-gradient(circle, rgba(120, 200, 168, 0.22), transparent 64%); }
.hero-glow-b { width: 360px; height: 360px; left: -120px; bottom: -160px; background: radial-gradient(circle, rgba(180, 35, 24, 0.18), transparent 64%); }

.login-panel { display: flex; align-items: center; justify-content: center; padding: 40px 32px; }
.login-card { width: 100%; max-width: 430px; }
.login-head h2 { margin: 0; font-size: 30px; letter-spacing: 0.5px; }
.login-head p { margin: 10px 0 0; font-size: 13px; color: var(--muted); line-height: 1.75; }
.login-form { margin-top: 28px; display: flex; flex-direction: column; gap: 16px; }
.login-field { display: flex; flex-direction: column; gap: 7px; font-size: 12.5px; font-weight: 600; color: var(--ink); }
.login-field :deep(.el-input__wrapper) {
  border-radius: 12px; padding: 4px 14px; background: var(--surface);
  box-shadow: 0 0 0 1px var(--line) inset;
}
.login-field :deep(.el-input__wrapper.is-focus) { box-shadow: 0 0 0 1.5px var(--green) inset; }
.login-field :deep(.el-input__inner) { font-size: 14px; }
.login-error {
  display: flex; align-items: flex-start; gap: 7px;
  padding: 10px 12px; border-radius: 11px;
  border: 1px solid #f0c9c4; background: var(--red-soft); color: #8a1b12;
  font-size: 12.5px; line-height: 1.55;
}
.login-submit {
  width: 100%; height: 46px; border-radius: 12px; font-size: 14px; font-weight: 600;
  background: var(--green); border-color: var(--green);
}
.login-submit:hover { background: #0c5a42; border-color: #0c5a42; }
.demo-accounts { margin-top: 26px; padding: 14px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface-2); }
.demo-title { display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; }
.demo-title span { color: var(--muted); font-weight: 400; }
.demo-list { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
.demo-account {
  display: flex; flex-direction: column; gap: 3px; align-items: flex-start;
  padding: 9px 10px; border-radius: 10px; border: 1px solid var(--line);
  background: var(--surface); cursor: pointer; text-align: left;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}
.demo-account:hover { border-color: var(--green); background: #fff; }
.demo-account b { font-size: 12px; }
.demo-account span { font-size: 10.5px; color: var(--muted); }
.login-foot { margin-top: 18px; font-size: 11.5px; color: var(--muted); text-align: center; line-height: 1.65; }

@media (max-width: 960px) {
  .login-page { grid-template-columns: 1fr; }
  .login-hero { padding: 32px 26px; }
  .hero-copy { margin-top: 36px; }
  .hero-flow { margin-top: 26px; }
  .login-panel { padding: 30px 20px 46px; }
}
@media (max-width: 520px) {
  .demo-list { grid-template-columns: 1fr; }
  .hero-copy h1 { font-size: 32px; }
}
</style>
