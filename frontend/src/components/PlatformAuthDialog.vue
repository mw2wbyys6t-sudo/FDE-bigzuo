<template>
  <el-dialog
    v-model="visible"
    width="540px"
    :close-on-click-modal="false"
    class="platform-dialog"
    append-to-body
  >
    <template #header>
      <div class="pd-head">
        <div class="pd-head-mark" :style="{ background: meta.color }">{{ meta.glyph }}</div>
        <div>
          <div class="pd-title font-display">{{ mode === 'login' ? '使用代码托管平台账号登录' : '绑定代码托管平台账号' }}</div>
          <div class="pd-sub">授权后自动列出你账户下的仓库，一键连接并同步 Issues</div>
        </div>
      </div>
    </template>

    <div class="pd-body">
      <div class="pd-label">选择代码托管平台</div>
      <div class="pd-providers">
        <button
          v-for="p in providers"
          :key="p.key"
          type="button"
          class="pd-provider"
          :class="{ active: activeProvider === p.key }"
          :style="activeProvider === p.key ? { borderColor: p.color, boxShadow: `0 0 0 3px ${p.color}1f` } : undefined"
          @click="selectProvider(p.key)"
        >
          <span class="pd-glyph" :style="{ background: p.color }">{{ p.glyph }}</span>
          <span class="pd-provider-name">{{ p.name }}</span>
          <span v-if="activeProvider === p.key" class="pd-check"><el-icon :size="12"><Check /></el-icon></span>
        </button>
      </div>

      <div class="pd-field">
        <div class="pd-field-head">
          <span>{{ meta.name }} 访问令牌</span>
          <a v-if="meta.tokenUrl" :href="meta.tokenUrl" target="_blank" rel="noopener noreferrer" class="pd-token-link">
            去 {{ meta.name }} 创建令牌 <el-icon :size="11"><TopRight /></el-icon>
          </a>
        </div>
        <el-input
          v-model="token"
          type="password"
          show-password
          size="large"
          :placeholder="`粘贴 ${meta.name} 个人访问令牌`"
          :prefix-icon="Key"
          :disabled="loading"
          @keyup.enter="submit"
        />
        <div class="pd-hint">
          <el-icon :size="13"><InfoFilled /></el-icon>
          <span>{{ meta.tokenHint }}</span>
        </div>
      </div>

      <div v-if="error" class="pd-error" role="alert">
        <el-icon><WarningFilled /></el-icon>
        <span>{{ error }}</span>
      </div>

      <div class="pd-security">
        <el-icon :size="13"><Lock /></el-icon>
        <span>令牌仅保存在服务端内存，用于读取你的仓库与授权写回，不会写入浏览器存储，也不会提交到代码仓库。</span>
      </div>
    </div>

    <template #footer>
      <div class="pd-footer">
        <el-button :disabled="loading" @click="visible = false">取消</el-button>
        <el-button type="primary" :loading="loading" @click="submit">
          <el-icon v-if="!loading"><Connection /></el-icon>
          {{ loading ? '正在验证账号…' : mode === 'login' ? '登录并读取我的仓库' : '绑定账号并读取仓库' }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, Connection, InfoFilled, Key, Lock, TopRight, WarningFilled } from '@element-plus/icons-vue'
import { api } from '../api'
import { loginWithPlatformRequest } from '../auth'
import { platformList, platformMeta } from '../platforms'
import type { PlatformLink } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    mode?: 'login' | 'connect'
    defaultProvider?: string
  }>(),
  { mode: 'connect', defaultProvider: 'github' },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'success', platform: PlatformLink): void
}>()

const providers = platformList()
const activeProvider = ref(props.defaultProvider || 'github')
const token = ref('')
const loading = ref(false)
const error = ref('')

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})

const meta = computed(() => platformMeta(activeProvider.value))

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      activeProvider.value = props.defaultProvider || 'github'
      token.value = ''
      error.value = ''
    }
  },
)

function selectProvider(key: string) {
  activeProvider.value = key
  error.value = ''
}

async function submit() {
  if (loading.value) return
  const value = token.value.trim()
  if (!value) {
    error.value = `请填写 ${meta.value.name} 访问令牌`
    return
  }
  loading.value = true
  error.value = ''
  try {
    let platform: PlatformLink | null = null
    if (props.mode === 'login') {
      const res = await loginWithPlatformRequest(activeProvider.value, value)
      platform = res.platform
    } else {
      const res = await api.connectPlatform(activeProvider.value, value)
      platform = res.platform
    }
    if (platform) emit('success', platform)
    visible.value = false
  } catch (e) {
    error.value = e instanceof Error ? e.message : '平台账号验证失败，请检查令牌后重试'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.pd-head { display: flex; align-items: center; gap: 12px; padding-right: 24px; }
.pd-head-mark {
  width: 42px; height: 42px; border-radius: 13px; flex: none;
  display: grid; place-items: center; color: #fff; font-size: 13px; font-weight: 800; letter-spacing: .02em;
  box-shadow: 0 10px 20px -10px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.25);
}
.pd-title { font-size: 19px; font-weight: 700; color: var(--ink); line-height: 1.2; }
.pd-sub { margin-top: 3px; font-size: 11.5px; color: var(--muted); }
.pd-body { display: flex; flex-direction: column; gap: 14px; padding-top: 4px; }
.pd-label { font-size: 12px; font-weight: 600; color: var(--ink); }
.pd-providers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.pd-provider {
  position: relative; display: flex; align-items: center; gap: 8px;
  padding: 10px 11px; border-radius: 13px; border: 1px solid var(--line);
  background: linear-gradient(180deg, #fffefb, #fbf8f1); cursor: pointer; font-family: inherit;
  transition: border-color .16s ease, box-shadow .16s ease, transform .16s ease;
}
.pd-provider:hover { transform: translateY(-1px); border-color: var(--line-strong); }
.pd-provider.active { background: #fffefb; }
.pd-glyph {
  width: 28px; height: 28px; border-radius: 9px; flex: none;
  display: grid; place-items: center; color: #fff; font-size: 10.5px; font-weight: 800;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
}
.pd-provider-name { font-size: 12.5px; font-weight: 600; color: var(--ink); }
.pd-check {
  position: absolute; top: -6px; right: -6px; width: 18px; height: 18px; border-radius: 50%;
  display: grid; place-items: center; background: var(--green); color: #fff; border: 2px solid #fffefb;
}
.pd-field { display: flex; flex-direction: column; gap: 7px; }
.pd-field-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; font-weight: 600; color: var(--ink); }
.pd-token-link { display: inline-flex; align-items: center; gap: 2px; font-size: 11.5px; font-weight: 500; color: var(--green); text-decoration: none; }
.pd-token-link:hover { text-decoration: underline; }
.pd-hint { display: flex; align-items: flex-start; gap: 6px; font-size: 11.5px; line-height: 1.6; color: var(--muted); }
.pd-hint .el-icon { color: var(--gold-deep); margin-top: 2px; flex: none; }
.pd-error {
  display: flex; align-items: flex-start; gap: 7px; padding: 10px 12px; border-radius: 11px;
  border: 1px solid #f0c9c4; background: var(--red-soft); color: #8a1b12; font-size: 12px; line-height: 1.55;
}
.pd-security {
  display: flex; align-items: flex-start; gap: 7px; padding: 10px 12px; border-radius: 11px;
  border: 1px dashed var(--line-strong); background: var(--surface-2); color: var(--muted); font-size: 11.5px; line-height: 1.65;
}
.pd-security .el-icon { color: var(--green); margin-top: 2px; flex: none; }
.pd-footer { display: flex; justify-content: flex-end; gap: 8px; }
@media (max-width: 560px) {
  .pd-providers { grid-template-columns: 1fr; }
}
</style>
