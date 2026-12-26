import {cleanPublicImageCopy} from '../utils/public-image-copy'
export async function useContent(endpoint:()=>string) {
  const config=useRuntimeConfig(),{locale}=useLocale()
  const key=computed(()=>endpoint()+':'+locale.value)
  const result=await useAsyncData(key,async(_app: unknown, {signal}: {signal: AbortSignal})=>{
    const baseURL=import.meta.server?config.apiInternal:config.public.apiBase
    const path = endpoint()
    async function read(language:string) {
      try {
        const {data} = await $fetch<any>(path, {baseURL, headers:{'Accept-Language':language}, signal})
        return path.startsWith('/public/categories/') && !data?.name?.trim() ? null : data
      } catch(error:any) {
        if(signal.aborted) throw error
        if(error.statusCode===404 || error.response?.status===404) return null
        throw createError({statusCode:503,statusMessage:'Content temporarily unavailable'})
      }
    }
    const language = locale.value
    const alternate = language === 'en' ? 'zh-CN' : 'en'
    let item, alternateAvailable
    if (path.startsWith('/public/products/')) {
      // English products are a subset of published Chinese products. The detail includes translation status.
      item = await read(language)
      alternateAvailable = item && typeof item.englishAvailable === 'boolean'
        ? language === 'en' || item.englishAvailable
        : !!(await read(alternate))
    } else {
      const [current, other] = await Promise.all([read(language), read(alternate)])
      item = current
      alternateAvailable = !!other
    }
    if(!item&&!alternateAvailable)throw createError({statusCode:404,statusMessage:'Page not found'})
    return {item:cleanPublicImageCopy(item),unavailable:!item,alternateAvailable}
  })
  if(result.error.value)throw createError(result.error.value)
  watch(result.error,(error:any)=>{if(error)showError(error)})
  return {data:computed(()=>result.data.value?.item),unavailable:computed(()=>result.data.value?.unavailable),alternateAvailable:computed(()=>result.data.value?.alternateAvailable)}
}
