<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { api, ApiError } from '../auth/client'
import { confirmAction } from '../../shared/confirm'
import { productListUrl, flattenCategories, statusPayload, statusNames, englishNames, type ProductPage, type ProductRow } from './model'
const router = useRouter()
const categories = ref<any[]>([])
const categoryNames = computed(() => new Map(categories.value.map(c => [c.id, c.nameZh])))
const filter = reactive({keyword:'',category:'',status:''})
const emptyPage = (): ProductPage => ({items:[], page:1, total:0, totalPages:0})
const results = ref(emptyPage())
const loading = ref(false), saving = ref(false), error = ref(''), message = ref('')
const busy = computed(() => loading.value || saving.value)
let request = 0
let timer: ReturnType<typeof setTimeout> | undefined
let categoryRequest: Promise<void> | undefined

function loadCategories() {
  return categoryRequest ??= api.get('/categories/tree')
    .then(tree => { categories.value = flattenCategories(tree) })
    .catch(e => { categoryRequest = undefined; throw e })
}

async function load(page: number) {
  clearTimeout(timer)
  const id = ++request
  loading.value = true
  error.value = ''
  try {
    const [data] = await Promise.all([api.get<ProductPage>(productListUrl(page, filter)), loadCategories()])
    if (id !== request) return
    // Removing or unpublishing the final match can empty the current page.
    if (page > 1 && page > data.totalPages) {
      await load(Math.max(1, data.totalPages))
      return
    }
    results.value = data
  } catch (e) {
    if (id !== request) return
    results.value = emptyPage()
    error.value = (e as Error).message
  } finally {
    if (id === request) loading.value = false
  }
}

function search() {
  message.value = ''
  void load(1)
}
watch(() => filter.keyword.trim(), () => {
  ++request
  clearTimeout(timer)
  loading.value = true
  timer = setTimeout(search, 250)
})
watch([() => filter.category, () => filter.status], search)
onMounted(search)
onBeforeUnmount(() => { clearTimeout(timer); ++request })

async function act(row: ProductRow, action: 'delete' | 'duplicate' | 'status'){
 if(action==='delete'&&!await confirmAction(`删除“${row.nameZh}”后，产品将从网站隐藏，数据库保留记录。确定删除？`,'删除产品','删除产品'))return
 if(action==='status'&&!await confirmAction(row.status==='PUBLISHED'?'下架后，客户将无法在网站查看此产品。':'发布后，符合语言条件的内容将公开展示。','确认发布状态',row.status==='PUBLISHED'?'确认下架':'确认发布'))return
 saving.value=true;error.value='';message.value=''
 try{
  if(action==='delete')await api.delete(`/products/${row.id}`)
  else if(action==='duplicate'){const created=await api.post(`/products/${row.id}/duplicate`);await router.push(`/products/${created.id}`);return}
  else await api.put(`/products/${row.id}/status`,statusPayload(row))
  message.value='操作已保存。';await load(results.value.page)
 } catch(e) {
  if (e instanceof ApiError && e.code === 20006) {
    await load(results.value.page)
    message.value = '产品分类或状态已变更，请核对最新列表后再操作。'
  } else if (e instanceof ApiError && e.code === 20005) {
    error.value = '产品参数或规格不符合当前分类要求，请编辑并核对后再发布。'
  } else error.value = (e as Error).message
 } finally { saving.value=false }
}
</script>
<template><section><div class="page-heading"><div><h1>产品管理</h1><p class="muted">维护产品资料、发布状态与英文内容。</p></div><RouterLink class="primary-link" to="/products/new">新增产品</RouterLink></div>
<form class="toolbar" @submit.prevent="search"><input v-model="filter.keyword" maxlength="200" aria-label="搜索产品" placeholder="搜索名称或产品编号"><select v-model="filter.category" aria-label="分类"><option value="">全部分类</option><option v-for="c in categories" :key="c.id" :value="String(c.id)">{{ c.label }}</option></select><select v-model="filter.status" aria-label="发布状态"><option value="">全部状态</option><option v-for="(label,value) in statusNames" :key="value" :value="value">{{ label }}</option></select><button type="submit">搜索</button></form>
<p v-if="error" class="error" role="alert">{{ error }} <button @click="search">刷新列表</button></p><p v-if="message" role="status">{{ message }}</p><p v-if="busy" role="status">正在处理…</p>
<div class="surface table-scroll"><table class="product-table" :aria-busy="busy"><thead><tr><th>产品名称 / 编号</th><th>分类</th><th>状态</th><th>英文</th><th>排序</th><th>操作</th></tr></thead><tbody><tr v-for="row in results.items" :key="row.id"><td><RouterLink :to="`/products/${row.id}`">{{ row.nameZh }}</RouterLink><div class="muted small">{{ row.productCode }}</div></td><td data-label="分类">{{ categoryNames.get(row.categoryId) || '—' }}</td><td data-label="状态"><span class="status" :data-state="row.status">{{ statusNames[row.status] }}</span><small v-if="row.isFeatured"> · 推荐</small></td><td data-label="英文">{{ englishNames[row.englishStatus] }}</td><td data-label="排序">{{ row.sortOrder }}</td><td><div class="actions"><RouterLink :to="`/products/${row.id}`">编辑</RouterLink><button :disabled="busy" @click="act(row,'duplicate')">复制</button><button :disabled="busy" @click="act(row,'status')">{{row.status==='PUBLISHED'?'下架':'发布'}}</button><button :disabled="busy" @click="act(row,'delete')">删除</button></div></td></tr></tbody></table><p v-if="!busy&&!error&&!results.items.length" class="empty">没有符合条件的产品。可调整筛选，或新增产品。</p></div>
<div class="pagination">
  <span>共 {{ results.total }} 项</span>
  <button :disabled="busy || results.page <= 1" @click="load(results.page - 1)">上一页</button>
  <span>{{ results.page }} / {{ Math.max(1, results.totalPages) }}</span>
  <button :disabled="busy || results.page >= results.totalPages" @click="load(results.page + 1)">下一页</button>
</div>
</section></template>
