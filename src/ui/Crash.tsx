import { Component, type ErrorInfo, type ReactNode } from 'react'
import { t } from '../i18n'
import { downloadBackup } from '../services/download'
import { loadEntries } from '../services/logService'
import { loadProfile } from '../services/profileService'

/** Instead of a blank page when something breaks: what happened, a way back, and your data. */
export class Crash extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error(error, info.componentStack) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="crash" role="alert">
        <h1>{t('页面出错了')}</h1>
        <p>{t('你的记录还在这个浏览器里。先重新打开试试；要是还不行，下载一份备份。')}</p>
        <button type="button" className="primary" onClick={() => window.location.reload()}>{t('重新打开')}</button>
        <button type="button" className="chip" onClick={() => downloadBackup(loadEntries(), loadProfile())}>{t('下载备份')}</button>
      </main>
    )
  }
}
