import { useEffect, useRef, useState } from 'react'
import { Download, LoaderCircle } from 'lucide-react'
import type { Report } from '../types'
import { useApp } from '../context/AppContext'
import { canExport, fetchWorkbook } from '../services/api'

export function Export({ report, demo }: { report: Report; demo: boolean }) {
  const { t, notify } = useApp()
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const enabled = demo || canExport

  async function download() {
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    try {
      const blob = demo
        ? (await import('../services/workbook')).demoWorkbook(report,t)
        : await fetchWorkbook(report, controller.signal)
      if (controller.signal.aborted) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `ZLedger-${demo ? 'demo-' : ''}${report.period.start}_${report.period.end}.xlsx`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      notify('ready')
    } catch {
      if (!controller.signal.aborted) notify('exportError')
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  return <button className="btn ink-btn export-btn" disabled={!enabled || !report.payments.length || busy}
    title={!enabled ? t('noExport') : !report.payments.length ? t('empty') : undefined} onClick={download}>
    {busy ? <><LoaderCircle size={16} className="spin"/>{t('preparing')}</> : <><Download size={16}/>{t('export')}</>}
  </button>
}
