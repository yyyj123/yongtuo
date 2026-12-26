<script setup lang="ts">
import { ref, watch } from 'vue'

interface Suggestion {label:string; slug:string; productCode:string}
const props = defineProps<{open:boolean}>()
const emit = defineEmits<{close:[]}>()
const {t,link,locale} = useLocale()
const config = useRuntimeConfig()
const keyword = ref(''), rows = ref<Suggestion[]>([]), busy = ref(false), error = ref('')

watch([() => keyword.value.trim(), () => props.open, () => locale.value] as const, ([q,open,language], _, onCleanup) => {
  rows.value = []
  error.value = ''
  busy.value = false
  if (!open || !q) return

  const controller = new AbortController()
  const {signal} = controller
  const timer = setTimeout(async () => {
    busy.value = true
    try {
      const result = await $fetch<{data:Suggestion[]}>('/public/search/suggestions', {
        baseURL:config.public.apiBase, query:{q}, headers:{'Accept-Language':language}, signal
      })
      if (!signal.aborted) rows.value = result.data
    } catch {
      if (!signal.aborted) error.value = t('联想暂时不可用，可按回车搜索。','Suggestions are unavailable. Press Enter to search.')
    } finally {
      if (!signal.aborted) busy.value = false
    }
  }, 300)
  onCleanup(() => {
    clearTimeout(timer)
    controller.abort()
  })
})

async function search() {
  const value = keyword.value.trim()
  if (!value) return
  emit('close')
  await navigateTo({path:link('/search'),query:{keyword:value}})
}
</script>
<style scoped>
.search-form{gap:10px;align-items:stretch;border-bottom:0}
.search-form input{flex:1 1 0;width:0;min-width:0;min-height:48px;border:1px solid var(--silver);border-radius:4px;font-size:16px}
.search-form .button{flex:0 0 auto;white-space:nowrap;word-break:normal;min-height:48px;padding:12px 20px;border-radius:4px;line-height:1.5}
.suggestions strong{font-size:16px;line-height:1.5;overflow-wrap:anywhere}
.suggestions span{overflow-wrap:anywhere}
</style>
<template><OverlayPanel :open="open" :label="t('搜索产品','Search products')" kind="search-panel" @close="emit('close')"><div class="panel-heading"><h2>{{t('查找产品','Find a product')}}</h2><button class="icon-button" :aria-label="t('关闭搜索','Close search')" @click="emit('close')"><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div><p class="muted">{{t('输入产品名称、编号、材质或标准。','Search by product name, code, material or standard.')}}</p><form class="search-form" @submit.prevent="search"><label class="sr-only" for="search-keyword">{{t('搜索关键词','Search keyword')}}</label><input id="search-keyword" v-model="keyword" autofocus maxlength="200" :placeholder="t('搜索产品','Search products')"><button class="button" type="submit">{{t('搜索','Search')}}</button></form><p v-if="busy" role="status" class="notice">{{t('正在查找…','Searching…')}}</p><p v-if="error" role="status" class="notice">{{error}}</p><ul v-if="rows.length" class="suggestions"><li v-for="row in rows" :key="row.slug"><NuxtLink :to="link('/products/'+row.slug)" @click="emit('close')"><strong>{{row.label}}</strong><span>{{row.productCode}}</span></NuxtLink></li></ul><p v-else-if="keyword.trim()&&!busy&&!error" class="notice">{{t('按回车查看全部搜索结果。','Press Enter to view all results.')}}</p></OverlayPanel></template>
