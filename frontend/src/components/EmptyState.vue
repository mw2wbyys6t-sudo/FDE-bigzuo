<template>
  <div class="card empty-panel" :class="variant">
    <div class="empty-art" aria-hidden="true">
      <svg v-if="variant === 'issues'" viewBox="0 0 260 160" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="esIssuesBlob" x1="40" y1="20" x2="220" y2="150" gradientUnits="userSpaceOnUse">
            <stop stop-color="#e7f4ee" />
            <stop offset="1" stop-color="#f6edd8" />
          </linearGradient>
          <linearGradient id="esIssuesCard" x1="90" y1="36" x2="214" y2="122" gradientUnits="userSpaceOnUse">
            <stop stop-color="#fffefb" />
            <stop offset="1" stop-color="#fbf7ee" />
          </linearGradient>
          <linearGradient id="esIssuesBadge" x1="190" y1="24" x2="220" y2="58" gradientUnits="userSpaceOnUse">
            <stop stop-color="#12805d" />
            <stop offset="1" stop-color="#0b523d" />
          </linearGradient>
        </defs>
        <circle cx="130" cy="82" r="70" fill="url(#esIssuesBlob)" opacity=".75" />
        <circle cx="130" cy="82" r="90" stroke="#dcd4e3" stroke-opacity=".55" stroke-dasharray="2 6" />
        <g transform="rotate(-7 98 76)">
          <rect x="42" y="42" width="116" height="70" rx="12" fill="#faf7ef" stroke="#e2dccd" />
          <rect x="54" y="54" width="36" height="9" rx="4.5" fill="#efe9db" />
          <rect x="54" y="72" width="76" height="6" rx="3" fill="#efe9db" />
          <rect x="54" y="84" width="54" height="6" rx="3" fill="#efe9db" />
        </g>
        <g transform="rotate(5 156 80)">
          <rect x="92" y="40" width="126" height="78" rx="14" fill="url(#esIssuesCard)" stroke="#d8cfba" />
          <circle cx="112" cy="62" r="9" fill="#e7f4ee" />
          <path d="M108.5 62l2.4 2.4 4.4-4.6" stroke="#0f6b4f" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          <rect x="128" y="56" width="56" height="9" rx="4.5" fill="#dbe6df" />
          <rect x="128" y="72" width="76" height="6" rx="3" fill="#efe9db" />
          <rect x="128" y="84" width="60" height="6" rx="3" fill="#efe9db" />
          <rect x="108" y="98" width="28" height="9" rx="4.5" fill="#fff7e0" />
          <rect x="142" y="98" width="32" height="9" rx="4.5" fill="#eaf1fe" />
        </g>
        <circle cx="205" cy="42" r="17" fill="url(#esIssuesBadge)" />
        <path d="M198.5 42.2l4.4 4.4 8.2-8.6" stroke="#f4fbf7" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M58 36l2.4 6.4 6.4 2.4-6.4 2.4L58 53.6l-2.4-6.4L49.2 44.8l6.4-2.4L58 36z" fill="#d9b25a" />
        <path d="M228 108l1.8 4.8 4.8 1.8-4.8 1.8-1.8 4.8-1.8-4.8-4.8-1.8 4.8-1.8 1.8-4.8z" fill="#c8a24a" opacity=".8" />
      </svg>

      <svg v-else viewBox="0 0 260 160" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="esTracesBlob" x1="36" y1="24" x2="224" y2="140" gradientUnits="userSpaceOnUse">
            <stop stop-color="#e7f4ee" />
            <stop offset="1" stop-color="#eaf1fe" />
          </linearGradient>
          <linearGradient id="esTracesNode" x1="0" y1="0" x2="1" y2="1">
            <stop stop-color="#12805d" />
            <stop offset="1" stop-color="#0b523d" />
          </linearGradient>
          <linearGradient id="esTracesCard" x1="0" y1="0" x2="1" y2="1">
            <stop stop-color="#fffefb" />
            <stop offset="1" stop-color="#fbf7ee" />
          </linearGradient>
        </defs>
        <circle cx="130" cy="82" r="70" fill="url(#esTracesBlob)" opacity=".72" />
        <circle cx="130" cy="82" r="90" stroke="#dcd4e3" stroke-opacity=".55" stroke-dasharray="2 6" />
        <path d="M38 92h184" stroke="#ddd5c4" stroke-width="2" stroke-linecap="round" />
        <path d="M38 92h72" stroke="#0f6b4f" stroke-width="2.4" stroke-linecap="round" />
        <path d="M110 92h66" stroke="#c8a24a" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="4 6" />

        <g>
          <rect x="34" y="42" width="62" height="34" rx="10" fill="url(#esTracesCard)" stroke="#d8cfba" />
          <circle cx="47" cy="54" r="4" fill="#e7f4ee" />
          <rect x="56" y="51" width="28" height="6" rx="3" fill="#dbe6df" />
          <rect x="47" y="63" width="37" height="5" rx="2.5" fill="#efe9db" />
        </g>
        <g>
          <rect x="116" y="102" width="68" height="34" rx="10" fill="url(#esTracesCard)" stroke="#d8cfba" />
          <circle cx="129" cy="114" r="4" fill="#f6edd8" />
          <rect x="138" y="111" width="34" height="6" rx="3" fill="#e6ddc9" />
          <rect x="129" y="123" width="42" height="5" rx="2.5" fill="#efe9db" />
        </g>
        <g>
          <rect x="176" y="44" width="52" height="30" rx="9" fill="url(#esTracesCard)" stroke="#d8cfba" />
          <rect x="186" y="54" width="30" height="6" rx="3" fill="#dbe6df" />
          <rect x="186" y="64" width="20" height="4.5" rx="2.25" fill="#efe9db" />
        </g>

        <circle cx="70" cy="92" r="11" fill="url(#esTracesNode)" />
        <circle cx="70" cy="92" r="4" fill="#f4fbf7" />
        <circle cx="118" cy="92" r="11" fill="#fffefb" stroke="#c8a24a" stroke-width="3" />
        <circle cx="118" cy="92" r="4" fill="#c8a24a" />
        <circle cx="166" cy="92" r="11" fill="#fffefb" stroke="#bfe3d6" stroke-width="3" />
        <circle cx="166" cy="92" r="4" fill="#0f6b4f" />
        <circle cx="210" cy="92" r="11" fill="url(#esTracesNode)" />
        <path d="M205.4 92.2l3.2 3.2 5.6-6" stroke="#f4fbf7" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />

        <path d="M228 34l2.2 5.8 5.8 2.2-5.8 2.2-2.2 5.8-2.2-5.8-5.8-2.2 5.8-2.2 2.2-5.8z" fill="#d9b25a" />
        <path d="M36 118l1.8 4.8 4.8 1.8-4.8 1.8-1.8 4.8-1.8-4.8-4.8-1.8 4.8-1.8 1.8-4.8z" fill="#c8a24a" opacity=".75" />
      </svg>
    </div>

    <h2 class="empty-title font-display">{{ title }}</h2>
    <p class="empty-desc">{{ description }}</p>

    <div v-if="steps?.length" class="empty-steps">
      <div v-for="(step, i) in steps" :key="step" class="empty-step">
        <span class="empty-step-index mono">{{ String(i + 1).padStart(2, '0') }}</span>
        <span>{{ step }}</span>
      </div>
    </div>

    <div v-if="$slots.default" class="empty-actions">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'issues' | 'traces'
    title: string
    description: string
    steps?: string[]
  }>(),
  { variant: 'issues', steps: undefined },
)
</script>

<style scoped>
.empty-panel {
  position: relative;
  overflow: hidden;
  padding: 42px 24px 40px;
  text-align: center;
  background:
    radial-gradient(circle at 50% 0%, rgba(15, 107, 79, 0.06), transparent 46%),
    radial-gradient(circle at 88% 88%, rgba(200, 162, 74, 0.08), transparent 38%),
    linear-gradient(180deg, #fffefb, #fdfaf3);
}
.empty-panel::before {
  content: "";
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(23, 36, 30, 0.055) 1px, transparent 1px);
  background-size: 22px 22px;
  mask-image: radial-gradient(circle at 50% 34%, rgba(0, 0, 0, 0.55), transparent 72%);
  -webkit-mask-image: radial-gradient(circle at 50% 34%, rgba(0, 0, 0, 0.55), transparent 72%);
  pointer-events: none;
}
.empty-art { position: relative; z-index: 1; width: 236px; max-width: 72%; margin: 0 auto 14px; }
.empty-art svg { display: block; width: 100%; height: auto; }
.empty-title { position: relative; z-index: 1; margin: 0; font-size: 21px; font-weight: 700; color: var(--ink); letter-spacing: .1px; }
.empty-desc { position: relative; z-index: 1; max-width: 500px; margin: 9px auto 0; font-size: 13px; line-height: 1.75; color: var(--muted); }
.empty-steps {
  position: relative; z-index: 1;
  display: flex; flex-wrap: wrap; justify-content: center; gap: 8px;
  max-width: 720px; margin: 22px auto 0;
}
.empty-step {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 8px 12px 8px 9px; border-radius: 12px;
  border: 1px solid var(--line-soft);
  background: rgba(255, 254, 251, 0.9);
  box-shadow: 0 6px 14px -12px rgba(23, 36, 30, 0.35);
  font-size: 12px; font-weight: 500; color: var(--ink);
}
.empty-step-index {
  width: 21px; height: 21px; border-radius: 7px; flex: none;
  display: grid; place-items: center; font-size: 10px; font-weight: 700;
  color: #0b4a37; background: linear-gradient(135deg, #e7f4ee, #f6edd8);
  border: 1px solid rgba(200, 162, 74, 0.26);
}
.empty-actions { position: relative; z-index: 1; display: flex; justify-content: center; flex-wrap: wrap; gap: 9px; margin-top: 24px; }
@media (max-width: 640px) {
  .empty-panel { padding: 32px 16px 30px; }
  .empty-art { width: 190px; margin-bottom: 10px; }
  .empty-title { font-size: 18px; }
  .empty-steps { flex-direction: column; align-items: center; }
}
</style>
