<script setup lang="ts">
import { onBeforeUnmount,reactive,ref,watch } from 'vue'
import { useRoute,useRouter } from 'vue-router'
import EnglishReview from '../translation/EnglishReview.vue'
import { api } from '../auth/client'
import { useDraft } from '../../shared/draft'
import { confirmAction } from '../../shared/confirm'
import { blankProduct,loadCategorySchema,saveProduct } from './editor'
import { flattenCategories } from './model'
import ProductAttributesPanel from './panels/ProductAttributesPanel.vue'
import ProductVariantsPanel from './panels/ProductVariantsPanel.vue'
import ProductImagesPanel from './panels/ProductImagesPanel.vue'
import ProductAttachmentsPanel from './panels/ProductAttachmentsPanel.vue'
import ProductBasicPanel from './panels/ProductBasicPanel.vue'
import ProductLocalePanel from './panels/ProductLocalePanel.vue'
import ProductSeoPanel from './panels/ProductSeoPanel.vue'
import ProductPublishPanel from './panels/ProductPublishPanel.vue'
import ProductRelationsPanel from './panels/ProductRelationsPanel.vue'
const route=useRoute(),router=useRouter(),model=reactive(blankProduct()),categories=ref<any[]>([]),schema=ref<any[]>([]),ready=ref(false),busy=ref(false),error=ref(''),message=ref(''),form=ref<HTMLFormElement>()
const draft=useDraft(model,()=>`product.${route.params.id}`)
let request = 0
onBeforeUnmount(() => { ++request })

async function category(id:number) {
  if (id === model.categoryId || busy.value || !ready.value) return
  const version = request
  busy.value = true
  error.value = ''
  try {
    const next = await loadCategorySchema(api, id)
    if (version !== request) return
    const allowed = new Set(next.map((field:any) => field.attributeId))
    const supported = (value:any) => allowed.has(value.attributeId)
    const incompatible = model.attributes.some((v:any) => !supported(v))
      || model.variants.some((v:any) => v.values.some((a:any) => !supported(a)))
    if (incompatible && !await confirmAction('新分类不支持部分现有参数。继续会移除这些产品和规格参数，其他信息保留。','切换产品分类','继续切换')) return
    if (version !== request) return
    model.attributes = model.attributes.filter(supported)
    model.variants.forEach((v:any) => { v.values = v.values.filter(supported) })
    schema.value = next
    model.categoryId = id
  } catch (e) {
    if (version === request) error.value = (e as Error).message
  } finally {
    if (version === request) busy.value = false
  }
}

async function load() {
  const version = ++request, id = route.params.id
  draft.suspend()
  ready.value = false
  busy.value = true
  error.value = ''
  schema.value = []
  Object.keys(model).forEach(key => delete model[key])
  Object.assign(model, blankProduct())
  try {
    const [tree, product] = await Promise.all([
      api.get('/categories/tree'),
      id === 'new' ? undefined : api.get(`/products/${id}`)
    ])
    if (version !== request) return
    categories.value = flattenCategories(tree)
    if (product) Object.assign(model, product)
    await draft.restore()
    if (version !== request) return
    // A local draft can belong to a different category than the last saved version.
    const fields = model.categoryId ? await loadCategorySchema(api, model.categoryId) : []
    if (version !== request) return
    schema.value = fields
    ready.value = true
  } catch (e) {
    if (version === request) error.value = (e as Error).message
  } finally {
    if (version === request) busy.value = false
  }
}

async function save(status:string) {
  if (busy.value || !ready.value || !form.value?.reportValidity()) return
  const version = request
  if (status === 'PUBLISHED' && !await confirmAction('发布后，中文和已确认的英文内容将公开展示。','发布产品','确认发布')) return
  if (model.status === 'PUBLISHED' && status !== 'PUBLISHED' && !await confirmAction('保存为草稿或下架会使此产品从网站隐藏。','变更发布状态','确认保存')) return
  if (version !== request || busy.value) return
  busy.value = true
  error.value = ''
  message.value = ''
  try {
    const result = await saveProduct(api, model, status)
    if (version !== request) return
    Object.assign(model, result)
    draft.saved()
    message.value = '产品已保存。'
    if (route.params.id === 'new') await router.replace(`/products/${result.id}`)
  } catch (e) {
    if (version === request) error.value = (e as Error).message
  } finally {
    if (version === request) busy.value = false
  }
}
watch(() => route.params.id, (id, oldId) => {
  if (oldId !== 'new' || String(model.id) !== id) message.value = ''
  void load()
}, {immediate:true})
</script>
<template><section><div class="page-heading"><div><RouterLink to="/products">返回产品列表</RouterLink><h1>{{model.id?'编辑产品':'新增产品'}}</h1></div><span class="muted">{{model.productCode}}</span></div>
<p v-if="error" class="error" role="alert">{{error}}</p><p v-if="message" role="status">{{message}}</p><p v-if="busy" role="status">正在处理产品资料…</p>
<p v-if="draft.dirty.value" class="muted">有未保存的修改<span v-if="draft.lastSaved.value"> · 本机草稿保存于 {{new Date(draft.lastSaved.value).toLocaleTimeString()}}</span></p><p v-if="draft.storageError.value" class="error" role="alert">{{draft.storageError.value}}</p>
<form ref="form" @submit.prevent="save('DRAFT')"><fieldset :disabled="busy||!ready" class="form-reset"><ProductBasicPanel :model="model" :categories="categories" @category="category"/><ProductLocalePanel :model="model" :busy="busy||!ready"/>
<ProductAttributesPanel :schema="schema" :values="model.attributes"/><ProductVariantsPanel :schema="schema" :variants="model.variants"/>
<ProductImagesPanel :key="'images-'+model.id" :product-id="model.id" @cover="model.coverImage=$event"/><ProductAttachmentsPanel :key="'attachments-'+model.id" :product-id="model.id"/><ProductRelationsPanel :product-id="model.id"/><ProductSeoPanel :model="model"/><ProductPublishPanel :model="model" :busy="busy" @save="save"/></fieldset></form><EnglishReview type="PRODUCT" :model="model" :dirty="draft.dirty.value" :busy="busy" @changed="load"/></section></template>
