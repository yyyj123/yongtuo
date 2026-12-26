<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {api} from '../auth/client'
import {confirmAction} from '../../shared/confirm'
import {englishBadge,englishFields,confirmEnglish,generateDraft} from './workflow'
const props = defineProps<{type:string;model:Record<string,any>;dirty:boolean;busy:boolean}>()
const emit = defineEmits<{changed:[]}>()
type Action = 'generate' | 'confirm'
const working = ref<Action | null>(null)
const error = ref('')
const disabled = computed(() => props.busy || !!working.value || props.dirty || !props.model.id)
const hasChinese = computed(() => Object.keys(englishFields(props.type,props.model,'Zh')).length > 0)
const hasEnglish=computed(()=>Object.keys(englishFields(props.type,props.model,'En')).length>0)
watch(()=>JSON.stringify(englishFields(props.type,props.model,'En')),()=>{if(!props.busy)props.model.englishStatus=hasEnglish.value?'AI_DRAFT':'EMPTY'},{flush:'sync'})
async function run(action: Action) {
  if (disabled.value) return
  working.value = action
  error.value = ''
  const {type, model} = props
  const id = model.id
  const sameRecord = () => props.type === type && props.model.id === id
  const ask = async (message: string, title: string, label: string) =>
    await confirmAction(message, title, label) && sameRecord() && !props.dirty && !props.busy
  try {
    const changed = action === 'generate'
      ? await generateDraft(api, type, model, () => ask(
          '生成初稿会覆盖对应的英文内容。重新确认前，英文内容将不再公开显示。', '覆盖现有英文内容', '覆盖并生成'))
      : await confirmEnglish(api, type, model, () => ask(
          '请确认已核对英文内容的事实、术语和表达。确认后，已发布的双语内容可在英文网站显示。', '确认英文内容', '标记为已确认'))
    if (!changed || !sameRecord()) return
    if (props.dirty || props.busy) {
      error.value = '英文内容已更新。请保留本页修改并刷新页面，核对最新内容后再保存。'
    } else {
      emit('changed')
    }
  } catch (e) {
    if (sameRecord()) error.value = (e as Error).message
  } finally {
    working.value = null
  }
}
</script>
<template>
  <section class="surface">
    <div class="section-heading"><h2>英文审核</h2><span role="status">{{englishBadge(model.englishStatus)}}</span></div>
    <p class="muted">可手动填写英文，也可用已保存的中文生成初稿。英文内容须人工核对后确认。</p>
    <p v-if="!model.id || dirty" class="muted">请先保存当前修改，再生成或确认英文。</p>
    <p v-else-if="!hasChinese" class="muted">请先填写并保存中文内容，再生成英文初稿。</p>
    <p v-if="error" class="error" role="alert">{{error}}</p>
    <div class="actions">
      <el-button :loading="working === 'generate'" :disabled="disabled || !hasChinese" @click="run('generate')">生成英文初稿</el-button>
      <el-button :loading="working === 'confirm'" :disabled="disabled || !hasEnglish || model.englishStatus !== 'AI_DRAFT'" @click="run('confirm')">标记为已确认</el-button>
    </div>
  </section>
</template>
