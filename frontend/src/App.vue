<template>
  <router-view v-slot="{ Component }">
    <component :is="Component" v-if="bare" />
    <Layout v-else>
      <component :is="Component" />
    </Layout>
  </router-view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Layout from './components/Layout.vue'

const route = useRoute()
const bare = computed(() => route.meta?.bare === true)
</script>
