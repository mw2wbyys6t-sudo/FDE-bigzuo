import { ref } from 'vue'

// 轻量 Web Audio 音效：无需外部音频资源，服务端渲染/无 AudioContext 环境会自动降级为静默。
// 两个事件音效：
// - agent 执行中：轻柔的双音激活音 + 低音量周期脉冲
// - 任务完成：上行四音和弦，明确但不刺耳

const STORAGE_KEY = 'issuepilot.sound.enabled'

function loadPreference(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === '0') return false
    if (raw === '1') return true
  } catch {
    // ignore
  }
  return true
}

export const soundEnabledState = ref(loadPreference())

let audioCtx: AudioContext | null = null
let primed = false

function persistPreference(enabled: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    // ignore
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try {
    if (!audioCtx) audioCtx = new Ctor()
    if (audioCtx.state === 'suspended') void audioCtx.resume()
    return audioCtx
  } catch {
    return null
  }
}

export function primeAudio() {
  if (primed || typeof window === 'undefined') return
  primed = true
  const unlock = () => {
    const ctx = getAudioContext()
    if (ctx && ctx.state === 'suspended') void ctx.resume()
  }
  window.addEventListener('pointerdown', unlock, { once: true, passive: true })
  window.addEventListener('keydown', unlock, { once: true })
}

primeAudio()

export function setSoundEnabled(enabled: boolean) {
  soundEnabledState.value = enabled
  persistPreference(enabled)
  if (enabled) {
    const ctx = getAudioContext()
    if (ctx && ctx.state === 'suspended') void ctx.resume()
  }
}

export function toggleSound() {
  setSoundEnabled(!soundEnabledState.value)
  return soundEnabledState.value
}

interface ToneOptions {
  freq: number
  startAt: number
  duration: number
  type?: OscillatorType
  volume?: number
  slideTo?: number
}

function playTone(ctx: AudioContext, options: ToneOptions) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const t0 = ctx.currentTime + options.startAt
  osc.type = options.type || 'sine'
  osc.frequency.setValueAtTime(options.freq, t0)
  if (options.slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, options.slideTo), t0 + options.duration)
  }
  const peak = options.volume ?? 0.05
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.03, options.duration * 0.25))
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + options.duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + options.duration + 0.02)
}

function playActivationPulse(ctx: AudioContext, soft = false) {
  const v = soft ? 0.7 : 1
  // 柔和上行双音：像工作台/智能体被唤醒
  playTone(ctx, { freq: 440, startAt: 0, duration: 0.19, type: 'sine', volume: 0.045 * v, slideTo: 620 })
  playTone(ctx, { freq: 660, startAt: 0.1, duration: 0.22, type: 'triangle', volume: 0.032 * v })
}

function playCompletionArpeggio(ctx: AudioContext) {
  // E5 → G5 → B5 → E6 上行完成和弦
  const notes = [659.25, 783.99, 987.77, 1318.51]
  notes.forEach((freq, idx) => {
    playTone(ctx, { freq, startAt: idx * 0.085, duration: 0.42, type: 'triangle', volume: 0.04 })
    playTone(ctx, { freq: freq * 2, startAt: idx * 0.085, duration: 0.32, type: 'sine', volume: 0.014 })
  })
  playTone(ctx, { freq: 329.63, startAt: 0.02, duration: 0.5, type: 'sine', volume: 0.02 })
}

/** 播放一次“智能体开始执行”音效（也可直接用 startAgentExecutingSound 获取循环控制器） */
export function playAgentStartSound() {
  if (!soundEnabledState.value) return
  const ctx = getAudioContext()
  if (!ctx) return
  playActivationPulse(ctx, true)
}

/** 任务完成后的专属完成音效 */
export function playTaskCompleteSound() {
  if (!soundEnabledState.value) return
  const ctx = getAudioContext()
  if (!ctx) return
  playCompletionArpeggio(ctx)
}

/**
 * 智能体执行过程中的音效循环：开始播放激活音，随后每 2.4s 播放一次很轻的处理脉冲。
 * 返回 stop 函数；页面卸载/暂停/任务完成时必须调用。
 */
export function startAgentExecutingSound(): () => void {
  if (!soundEnabledState.value) return () => undefined
  const ctx = getAudioContext()
  if (!ctx) return () => undefined
  playActivationPulse(ctx, false)
  const timer = window.setInterval(() => {
    if (!soundEnabledState.value) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    const c = getAudioContext()
    if (!c) return
    playTone(c, { freq: 520, startAt: 0, duration: 0.16, type: 'sine', volume: 0.022, slideTo: 680 })
    playTone(c, { freq: 780, startAt: 0.14, duration: 0.16, type: 'sine', volume: 0.016 })
  }, 2400)
  return () => {
    window.clearInterval(timer)
  }
}
