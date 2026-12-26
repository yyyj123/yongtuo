import { ElMessageBox } from 'element-plus/es/components/message-box/index'
import 'element-plus/theme-chalk/el-overlay.css'
import 'element-plus/theme-chalk/el-message-box.css'
export async function confirmAction(message: string, title='确认操作', confirmButtonText='确认') {
 try { await ElMessageBox.confirm(message,title,{confirmButtonText,cancelButtonText:'取消',type:'warning',distinguishCancelAndClose:true,closeOnClickModal:false}); return true }
 catch { return false }
}
