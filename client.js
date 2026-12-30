/**
 * Client half of dsh-balance-reminder.
 *
 * - `shell.bottom`: an always-visible balance bar (recharge + granted bonus).
 * - `shell.overlay`: low-balance cards, a top-up confirmation, and the
 *   per-browser reminder settings / burn-rate panel.
 *
 * Everything is stored locally in this browser profile. No balance history or
 * preference is sent anywhere, and the plugin never reads or stores the login
 * token itself: the host route or the signed-in account remote does that.
 */
window.__ModuleLoader__.load({
  id: 'dsh-balance-reminder',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'balance-reminder'
    const TOP_UP_URL = 'https://platform.deepseek.com/top_up'
    const SETTINGS_KEY = 'dsh-balance-reminder:settings:v1'
    const GUARD_KEY = 'dsh-balance-reminder:guard:v1'
    const HISTORY_KEY = 'dsh-balance-reminder:history:v1'
    const INTERVAL_OPTIONS = [30, 60, 120, 300, 600]
    const SAMPLE_MS = 2 * 60 * 1000
    const MAX_HISTORY = 5040
    const MAX_AGE_MS = 24 * 60 * 60 * 1000
    const HISTORY_KEEP_MS = 7 * 24 * 60 * 60 * 1000
    const TOP_UP_WINDOW_MS = 2 * 60 * 60 * 1000
    const CLOCK_MS = 15 * 1000
    const ALERT_RANK = { ok: 0, warn: 1, critical: 2 }
    const WHATS_NEW_SEEN_KEY = 'dsh-balance-reminder:whats-new-seen:v2'
    const WHATS_NEW = {
      '0.2.1': {
        lines: ['whatsNewNotify', 'whatsNewSettings', 'whatsNewSnooze', 'whatsNewRunway'],
      },
    }

    const DEFAULT_SETTINGS = {
      warnBelow: 20,
      criticalBelow: 5,
      intervalSec: 60,
      dndEnabled: false,
      dndStart: '22:00',
      dndEnd: '08:00',
      notify: false,
    }

    const zh = {
      label: '余额',
      bonus: '赠金',
      loading: '余额加载中…',
      signedOut: '未登录，无法读取余额',
      failed: '余额获取失败',
      retry: '重试',
      refresh: '刷新',
      refreshing: '刷新中…',
      updated: '更新于',
      autoRefreshLabel: '自动刷新',
      topUp: '去充值',
      warnTitle: '余额提醒',
      criticalTitle: '余额严重不足',
      warnBodyBefore: 'DeepSeek 账户可用余额为 ',
      warnBodyAfter: '，建议及时充值，以免任务中断。',
      later: '稍后提醒',
      neverMind: '知道了',
      noGrant: '请先在「设置 → 账号」登录 DeepSeek',
      settingsButton: '提醒设置',
      settingsTitle: '余额守护设置',
      close: '关闭',
      save: '保存',
      cancel: '取消',
      resetDefaults: '恢复默认',
      thresholds: '提醒阈值（人民币）',
      warnLabel: '轻度提醒（低于）',
      criticalLabel: '严重提醒（低于）',
      thresholdHint: '余额低于严重线时，即使之前忽略了轻度提醒，也会再次弹出。',
      intervalLabel: '自动刷新间隔',
      notifyLabel: '桌面通知',
      notifyHint: '仅在 DSH 窗口打开时有效；首次开启需要允许通知权限。',
      notifyPermission: '通知权限：',
      permGranted: '已允许',
      permDenied: '已拒绝',
      permDefault: '未授权',
      permUnsupported: '不支持',
      notifyUnsupported: '当前环境不支持桌面通知。',
      notifyDenied: '通知权限已被拒绝，请在系统或浏览器设置中允许后重试。',
      notifyNotGranted: '需要先允许通知权限，才能开启桌面通知。',
      testNotification: '发送测试通知',
      testSent: '已发送测试通知。',
      testFailed: '测试通知发送失败，请检查通知权限。',
      dndLabel: '免打扰时段',
      dndFrom: '开始',
      dndTo: '结束',
      dndHint: '时段内只保留底栏变色，不弹出提醒，也不发送桌面通知。',
      dndOn: '开启免打扰',
      settingsBadThreshold: '请填写大于 0 的提醒阈值，且严重线必须低于轻度提醒线。',
      settingsBadTime: '请输入有效的起止时间。',
      settingsBadInterval: '请选择有效的刷新间隔。',
      burnTitle: '消耗速度与续航',
      burnLoading: '正在积累数据：插件会记录最近 24 小时的余额变化。',
      burnSpanPrefix: '最近 ',
      burnSpent: ' 消耗 ',
      burnRate: '，约 ',
      burnPerHourSuffix: '/小时',
      burnEstimate: '按近期消耗速度，预计还能用约 ',
      burnEstimateSuffix: '。',
      burnNoDrop: '近期未观察到余额下降。',
      burnInsufficient: '数据积累中，继续运行一会儿即可估算。',
      burnNote: '续航根据本机余额快照估算，仅供参考；充值会让消耗速率暂时偏低。',
      rechargeTitle: '余额已补充',
      rechargeFrom: '余额从 ',
      rechargeTo: ' 变为 ',
      rechargeDelta: '（增加 ',
      rechargeDeltaEnd: '）',
      rechargeStillLow: '当前余额仍低于提醒线。',
      rechargeGotIt: '知道了',
      snoozeTitle: '稍后提醒我',
      snooze15: '15 分钟后',
      snooze60: '1 小时后',
      snoozeMorning: '明早 9 点',
      muteLevel: '本轮不再提醒',
      unitDay: '天',
      unitHour: '小时',
      unitMin: '分钟',
      unitSec: '秒',
      lessThanMinute: '不到 1 分钟',
      notifyTestTitle: 'DSH 余额提醒',
      notifyTestBody: '桌面通知工作正常。',
      whatsNewTitle: '新功能提示',
      whatsNewDismiss: '我知道了',
      whatsNewNotify: '桌面通知：余额偏低时，即使离开 DSH 窗口也能收到提醒',
      whatsNewSettings: '自定义提醒：阈值、刷新间隔、免打扰时段都能在底栏齿轮里调整',
      whatsNewSnooze: '稍后提醒与确认：支持 15 分钟、1 小时、明早 9 点，充值到账后会确认',
      whatsNewRunway: '续航预估：按最近消耗速度，显示预计还能用多久',
    }

    const en = {
      label: 'Balance',
      bonus: 'Bonus',
      loading: 'Loading balance…',
      signedOut: 'Signed out — no balance available',
      failed: 'Balance unavailable',
      retry: 'Retry',
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      updated: 'updated',
      autoRefreshLabel: 'auto-refresh',
      topUp: 'Top up',
      warnTitle: 'Low balance',
      criticalTitle: 'Balance critically low',
      warnBodyBefore: 'Your DeepSeek balance is ',
      warnBodyAfter: '. Top up soon to keep tasks running.',
      later: 'Later',
      neverMind: 'Dismiss',
      noGrant: 'Sign in under Settings → Account first',
      settingsButton: 'Reminder settings',
      settingsTitle: 'Balance guard settings',
      close: 'Close',
      save: 'Save',
      cancel: 'Cancel',
      resetDefaults: 'Reset defaults',
      thresholds: 'Alert thresholds (CNY)',
      warnLabel: 'Warning below',
      criticalLabel: 'Critical below',
      thresholdHint: 'Dropping below the critical line pops a new alert even if you dismissed the warning.',
      intervalLabel: 'Auto-refresh interval',
      notifyLabel: 'Desktop notifications',
      notifyHint: 'Only while DSH is open; enabling it asks for browser notification permission.',
      notifyPermission: 'Notification permission:',
      permGranted: 'granted',
      permDenied: 'denied',
      permDefault: 'not requested',
      permUnsupported: 'unsupported',
      notifyUnsupported: 'Desktop notifications are not supported here.',
      notifyDenied: 'Notification permission is denied. Allow it in browser or system settings and try again.',
      notifyNotGranted: 'Allow notification permission before enabling desktop notifications.',
      testNotification: 'Send test notification',
      testSent: 'Test notification sent.',
      testFailed: 'Could not send the test notification. Check notification permission.',
      dndLabel: 'Quiet hours',
      dndFrom: 'From',
      dndTo: 'To',
      dndHint: 'During quiet hours the bar still changes colour, but no card or desktop notification is shown.',
      dndOn: 'Enable quiet hours',
      settingsBadThreshold: 'Enter thresholds above 0; the critical line must be below the warning line.',
      settingsBadTime: 'Enter valid start and end times.',
      settingsBadInterval: 'Choose a valid refresh interval.',
      burnTitle: 'Burn rate & runway',
      burnLoading: 'Collecting data: recent 24 hours of balance changes are kept only in this browser.',
      burnSpanPrefix: 'Last ',
      burnSpent: ' spent ',
      burnRate: ', about ',
      burnPerHourSuffix: '/h',
      burnEstimate: 'At the recent burn rate, about ',
      burnEstimateSuffix: ' left.',
      burnNoDrop: 'No balance decrease observed recently.',
      burnInsufficient: 'Still collecting data — run DSH a little longer to estimate runway.',
      burnNote: 'Runway is estimated from local balance snapshots; for reference only. Top-ups can briefly lower the measured rate.',
      rechargeTitle: 'Balance replenished',
      rechargeFrom: 'Balance went from ',
      rechargeTo: ' to ',
      rechargeDelta: ' (up ',
      rechargeDeltaEnd: ')',
      rechargeStillLow: 'The balance is still below your alert line.',
      rechargeGotIt: 'Got it',
      snoozeTitle: 'Remind me again',
      snooze15: 'In 15 minutes',
      snooze60: 'In 1 hour',
      snoozeMorning: 'Tomorrow 9:00',
      muteLevel: 'Mute this alert',
      unitDay: 'd',
      unitHour: 'h',
      unitMin: 'min',
      unitSec: 's',
      lessThanMinute: '<1 min',
      notifyTestTitle: 'DSH balance reminder',
      notifyTestBody: 'Desktop notifications are working.',
      whatsNewTitle: "What's new",
      whatsNewDismiss: 'Got it',
      whatsNewNotify: 'Desktop notifications — get a low-balance alert even when DSH is out of sight',
      whatsNewSettings: 'Custom reminders — adjust thresholds, refresh interval and quiet hours from the gear menu',
      whatsNewSnooze: 'Snooze and confirmations — 15 minutes, 1 hour or 9:00 tomorrow; top-ups are confirmed on arrival',
      whatsNewRunway: 'Runway estimate — see roughly how long your balance will last at the recent burn rate',
    }

    function readStorage(key, fallback) {
      try {
        const text = localStorage.getItem(key)
        if (!text) return fallback
        const value = JSON.parse(text)
        return value === null || value === undefined ? fallback : value
      } catch (error) {
        return fallback
      }
    }

    function writeStorage(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value))
      } catch (error) {
        // Private mode or a full quota must not break the reminder UI.
      }
    }

    function normalizeSettings(raw) {
      const input = raw && typeof raw === 'object' ? raw : {}
      let warnBelow = Number(input.warnBelow)
      let criticalBelow = Number(input.criticalBelow)
      if (!Number.isFinite(warnBelow) || warnBelow <= 0 || !Number.isFinite(criticalBelow) || criticalBelow <= 0 || criticalBelow >= warnBelow) {
        warnBelow = DEFAULT_SETTINGS.warnBelow
        criticalBelow = DEFAULT_SETTINGS.criticalBelow
      }
      let intervalSec = Number(input.intervalSec)
      if (!INTERVAL_OPTIONS.includes(intervalSec)) intervalSec = DEFAULT_SETTINGS.intervalSec
      return {
        warnBelow: warnBelow,
        criticalBelow: criticalBelow,
        intervalSec: intervalSec,
        dndEnabled: input.dndEnabled === true,
        dndStart: parseClockMinutes(input.dndStart) === null ? DEFAULT_SETTINGS.dndStart : String(input.dndStart),
        dndEnd: parseClockMinutes(input.dndEnd) === null ? DEFAULT_SETTINGS.dndEnd : String(input.dndEnd),
        notify: input.notify === true,
      }
    }

    function validateSettingsDraft(raw) {
      const input = raw && typeof raw === 'object' ? raw : {}
      const warnBelow = Number(input.warnBelow)
      const criticalBelow = Number(input.criticalBelow)
      if (!Number.isFinite(warnBelow) || warnBelow <= 0 || !Number.isFinite(criticalBelow) || criticalBelow <= 0 || criticalBelow >= warnBelow) {
        return { ok: false, error: 'settingsBadThreshold' }
      }
      const intervalSec = Number(input.intervalSec)
      if (!INTERVAL_OPTIONS.includes(intervalSec)) return { ok: false, error: 'settingsBadInterval' }
      if (parseClockMinutes(input.dndStart) === null || parseClockMinutes(input.dndEnd) === null) {
        return { ok: false, error: 'settingsBadTime' }
      }
      return {
        ok: true,
        settings: {
          warnBelow: warnBelow,
          criticalBelow: criticalBelow,
          intervalSec: intervalSec,
          dndEnabled: input.dndEnabled === true,
          dndStart: String(input.dndStart),
          dndEnd: String(input.dndEnd),
          notify: input.notify === true,
        },
      }
    }

    function normalizeLevel(value) {
      return value === 'warn' || value === 'critical' ? value : 'ok'
    }

    function emptyGuard() {
      return {
        snoozeUntil: 0,
        snoozeLevel: 'ok',
        dismissedLevel: 'ok',
        notifiedLevel: 'ok',
        pendingTopUpAt: 0,
        pendingBaseline: null,
        recharge: null,
      }
    }

    function normalizeGuard(raw) {
      const input = raw && typeof raw === 'object' ? raw : {}
      const guard = emptyGuard()
      if (Number.isFinite(Number(input.snoozeUntil)) && Number(input.snoozeUntil) >= 0) guard.snoozeUntil = Number(input.snoozeUntil)
      guard.snoozeLevel = normalizeLevel(input.snoozeLevel)
      guard.dismissedLevel = normalizeLevel(input.dismissedLevel)
      guard.notifiedLevel = normalizeLevel(input.notifiedLevel)
      if (Number.isFinite(Number(input.pendingTopUpAt)) && Number(input.pendingTopUpAt) > 0) guard.pendingTopUpAt = Number(input.pendingTopUpAt)
      if (input.pendingBaseline !== null && Number.isFinite(Number(input.pendingBaseline))) guard.pendingBaseline = Number(input.pendingBaseline)
      const r = input.recharge
      if (r && typeof r === 'object' && Number.isFinite(Number(r.at)) && Number.isFinite(Number(r.from)) && Number.isFinite(Number(r.to))) {
        guard.recharge = {
          at: Number(r.at),
          from: Number(r.from),
          to: Number(r.to),
          delta: Number.isFinite(Number(r.delta)) ? Number(r.delta) : Number(r.to) - Number(r.from),
        }
      }
      return guard
    }

    function normalizeHistory(raw, now) {
      if (!Array.isArray(raw)) return []
      const minimum = now - HISTORY_KEEP_MS
      const points = []
      for (const item of raw) {
        if (!item || typeof item !== 'object') continue
        const t = Number(item.t)
        const v = Number(item.v)
        if (!Number.isFinite(t) || !Number.isFinite(v) || v < 0 || t < minimum || t > now + 60000) continue
        points.push({ t: t, v: v })
      }
      points.sort(function (a, b) { return a.t - b.t })
      return points.slice(-MAX_HISTORY)
    }

    function loadSettings() {
      const raw = readStorage(SETTINGS_KEY, null)
      return normalizeSettings(raw)
    }

    function loadGuard() {
      return normalizeGuard(readStorage(GUARD_KEY, null))
    }

    function loadHistory() {
      return normalizeHistory(readStorage(HISTORY_KEY, []), Date.now())
    }

    /** Build a tiny observable whose snapshot identity is stable until a change. */
    function createSource(initial) {
      let value = initial
      const listeners = new Set()
      return {
        getSnapshot: function () {
          return value
        },
        subscribe: function (listener) {
          listeners.add(listener)
          return function () {
            listeners.delete(listener)
          }
        },
        set: function (next) {
          value = next
          for (const listener of Array.from(listeners)) {
            try {
              listener()
            } catch (error) {
              console.error('[balance-reminder] subscriber failed', error)
            }
          }
        },
      }
    }

    /** Group wallet rows by currency, keeping the decimal strings as numbers. */
    function sumWallets(wallets) {
      const totals = new Map()
      if (!Array.isArray(wallets)) return totals
      for (const wallet of wallets) {
        if (!wallet || typeof wallet.balance !== 'string' || typeof wallet.currency !== 'string') continue
        const amount = Number(wallet.balance)
        if (!Number.isFinite(amount)) continue
        totals.set(wallet.currency, (totals.get(wallet.currency) || 0) + amount)
      }
      return totals
    }

    function symbolFor(currency) {
      return currency === 'USD' ? '$' : '¥'
    }

    /** Platform Web style: two decimals, grouped digits, sub-cent shown as <¥0.01. */
    function formatAbs(value) {
      const roundedDown = Math.floor(value * 100) / 100
      const text = roundedDown.toFixed(2)
      const parts = text.split('.')
      return Number(parts[0]).toLocaleString('en-US') + '.' + parts[1]
    }

    function formatAmount(amount, symbol) {
      const value = Number(amount)
      if (!Number.isFinite(value)) return symbol + '--'
      if (value === 0) return symbol + '0.00'
      if (value < 0) return '-' + symbol + formatAbs(Math.abs(value))
      if (value < 0.01) return '<' + symbol + '0.01'
      return symbol + formatAbs(value)
    }

    function derive(state, settingsArg) {
      const settings = settingsArg || DEFAULT_SETTINGS
      const normal = sumWallets(state.normal)
      const bonus = sumWallets(state.bonus)
      const currencies = []
      for (const currency of ['CNY', 'USD']) {
        if (normal.has(currency) || bonus.has(currency)) currencies.push(currency)
      }
      const hasCny = normal.has('CNY') || bonus.has('CNY')
      const cny = (normal.get('CNY') || 0) + (bonus.get('CNY') || 0)
      let level = 'ok'
      if (state.phase === 'ready' && hasCny) {
        if (cny < settings.criticalBelow) level = 'critical'
        else if (cny < settings.warnBelow) level = 'warn'
      }
      return { normal: normal, bonus: bonus, currencies: currencies, hasCny: hasCny, cny: cny, level: level }
    }

    function amountText(view) {
      const parts = []
      for (const currency of view.currencies) {
        const total = (view.normal.get(currency) || 0) + (view.bonus.get(currency) || 0)
        parts.push(formatAmount(total, symbolFor(currency)))
      }
      return parts.length > 0 ? parts.join(' · ') : '¥0.00'
    }

    function bonusText(view) {
      const parts = []
      for (const currency of view.currencies) {
        const bonus = view.bonus.get(currency) || 0
        if (bonus > 0) parts.push(formatAmount(bonus, symbolFor(currency)))
      }
      return parts.join(' · ')
    }

    function levelColor(level) {
      if (level === 'critical') return 'var(--dsw-alias-state-error-primary)'
      if (level === 'warn') return 'var(--dsw-alias-state-warn-primary)'
      if (level === 'ok') return 'var(--dsw-alias-label-primary)'
      return 'var(--dsw-alias-label-tertiary)'
    }

    function dotStyle(level) {
      return {
        width: '7px',
        height: '7px',
        borderRadius: '50%',
        flex: 'none',
        background: levelColor(level),
        boxShadow: level === 'critical' ? '0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-error-primary) 18%, transparent)' : undefined,
      }
    }

    function parseClockMinutes(text) {
      if (typeof text !== 'string') return null
      const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim())
      if (!match) return null
      const hour = Number(match[1])
      const minute = Number(match[2])
      if (hour > 23 || minute > 59) return null
      return hour * 60 + minute
    }

    function isDndAt(now, settings) {
      if (!settings || !settings.dndEnabled) return false
      const start = parseClockMinutes(settings.dndStart)
      const end = parseClockMinutes(settings.dndEnd)
      if (start === null || end === null || start === end) return false
      const date = new Date(now)
      const minute = date.getHours() * 60 + date.getMinutes()
      return start < end ? minute >= start && minute < end : minute >= start || minute < end
    }

    function snoozeUntilFor(choice, now) {
      const date = new Date(now)
      if (choice === '1h') return now + 60 * 60 * 1000
      if (choice === 'morning') {
        const target = new Date(now)
        target.setHours(9, 0, 0, 0)
        if (target.getTime() <= now) target.setDate(target.getDate() + 1)
        return target.getTime()
      }
      return now + 15 * 60 * 1000
    }

    function isReminderVisible(level, guard, settings, now) {
      if (level !== 'warn' && level !== 'critical') return false
      if (isDndAt(now, settings)) return false
      const rank = ALERT_RANK[level]
      if (ALERT_RANK[guard.dismissedLevel] >= rank) return false
      if (guard.snoozeUntil > now && ALERT_RANK[guard.snoozeLevel] >= rank) return false
      return true
    }

    function computeBurn(history, current, now) {
      if (!Array.isArray(history) || !Number.isFinite(current)) return null
      const cutoff = now - MAX_AGE_MS
      const points = []
      for (const item of history) {
        if (item && Number.isFinite(item.t) && Number.isFinite(item.v) && item.t >= cutoff && item.t <= now) {
          points.push({ t: item.t, v: item.v })
        }
      }
      points.push({ t: now, v: current })
      points.sort(function (a, b) { return a.t - b.t })
      if (points.length < 2) return null
      const spanMs = points[points.length - 1].t - points[0].t
      if (spanMs < 2 * 60 * 1000) return null
      let spent = 0
      let drops = 0
      for (let i = 1; i < points.length; i++) {
        const delta = points[i - 1].v - points[i].v
        if (delta > 0.00001) {
          spent += delta
          drops++
        }
      }
      const ratePerHour = spent / (spanMs / 3600000)
      const remainingMs = ratePerHour > 0 ? (current / ratePerHour) * 3600000 : Infinity
      return {
        spanMs: spanMs,
        spent: spent,
        drops: drops,
        ratePerHour: ratePerHour,
        remainingMs: remainingMs,
      }
    }

    function formatSpan(ms, t) {
      const totalMin = Math.max(1, Math.round(ms / 60000))
      if (totalMin < 60) return totalMin + ' ' + t('unitMin')
      const totalHours = Math.floor(totalMin / 60)
      const mins = totalMin % 60
      if (totalHours < 24) return totalHours + ' ' + t('unitHour') + (mins > 0 ? ' ' + mins + ' ' + t('unitMin') : '')
      const days = Math.floor(totalHours / 24)
      const hours = totalHours % 24
      return days + ' ' + t('unitDay') + (hours > 0 ? ' ' + hours + ' ' + t('unitHour') : '')
    }

    function formatRemaining(ms, t) {
      if (!Number.isFinite(ms) || ms <= 0) return null
      if (ms < 60000) return t('lessThanMinute')
      if (ms > 365 * 24 * 3600000) return '365+ ' + t('unitDay')
      return formatSpan(ms, t)
    }

    function intervalText(sec, t) {
      if (sec >= 60) return (sec / 60) + ' ' + t('unitMin')
      return sec + ' ' + t('unitSec')
    }

    function timeText(at) {
      if (!at) return ''
      try {
        return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      } catch (error) {
        return ''
      }
    }

    function notificationPermission() {
      try {
        if (typeof Notification === 'undefined') return 'unsupported'
        return Notification.permission || 'default'
      } catch (error) {
        return 'unsupported'
      }
    }

    function permissionText(value, t) {
      if (value === 'granted') return t('permGranted')
      if (value === 'denied') return t('permDenied')
      if (value === 'unsupported') return t('permUnsupported')
      return t('permDefault')
    }

    const barStyle = {
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      width: '100%',
      minHeight: '28px',
      padding: '0 14px',
      borderTop: '0.5px solid var(--dsw-alias-border-l3)',
      background: 'var(--dsw-alias-bg-base)',
      color: 'var(--dsw-alias-label-secondary)',
      fontSize: '12px',
      lineHeight: '20px',
      fontFamily: 'inherit',
      userSelect: 'none',
      overflow: 'hidden',
      whiteSpace: 'nowrap',
    }

    const buttonStyle = {
      boxSizing: 'border-box',
      border: 'none',
      borderRadius: '5px',
      background: 'transparent',
      color: 'var(--dsw-alias-label-secondary)',
      font: 'inherit',
      fontSize: '12px',
      lineHeight: '18px',
      padding: '2px 7px',
      cursor: 'pointer',
    }

    const iconButtonStyle = {
      boxSizing: 'border-box',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '24px',
      height: '24px',
      padding: '0',
      border: 'none',
      borderRadius: '5px',
      background: 'transparent',
      color: 'var(--dsw-alias-label-secondary)',
      cursor: 'pointer',
      flex: 'none',
    }

    const primaryButtonStyle = {
      boxSizing: 'border-box',
      border: '1px solid transparent',
      borderRadius: '8px',
      background: 'var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary))',
      color: 'var(--dsw-alias-label-primary-foreground, #ffffff)',
      font: 'inherit',
      fontSize: '12px',
      fontWeight: '500',
      lineHeight: '18px',
      padding: '6px 14px',
      cursor: 'pointer',
    }

    const secondaryButtonStyle = {
      boxSizing: 'border-box',
      border: '0.5px solid var(--dsw-alias-border-l3)',
      borderRadius: '8px',
      background: 'transparent',
      color: 'var(--dsw-alias-label-primary)',
      font: 'inherit',
      fontSize: '12px',
      lineHeight: '18px',
      padding: '6px 12px',
      cursor: 'pointer',
    }

    const textButtonStyle = {
      boxSizing: 'border-box',
      border: 'none',
      borderRadius: '6px',
      background: 'transparent',
      color: 'var(--dsw-alias-label-tertiary)',
      font: 'inherit',
      fontSize: '11px',
      lineHeight: '18px',
      padding: '5px 6px',
      cursor: 'pointer',
    }

    function cardStyle() {
      return {
        position: 'fixed',
        right: '16px',
        bottom: '44px',
        zIndex: '40',
        boxSizing: 'border-box',
        width: '348px',
        maxWidth: 'calc(100vw - 32px)',
        padding: '14px 16px',
        border: '0.5px solid var(--dsw-alias-border-l2)',
        borderRadius: '12px',
        background: 'var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base))',
        color: 'var(--dsw-alias-label-primary)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.18)',
        pointerEvents: 'auto',
        fontFamily: 'inherit',
      }
    }

    function alertIcon(color) {
      return h(
        'svg',
        {
          width: '16',
          height: '16',
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: color,
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          style: { flex: 'none' },
        },
        h('path', { d: 'M12 3.2 2.6 20.2h18.8L12 3.2Z' }),
        h('path', { d: 'M12 9.2v5' }),
        h('path', { d: 'M12 17.4h.01' }),
      )
    }

    function gearIcon() {
      return h(
        'svg',
        {
          width: '14',
          height: '14',
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
        },
        h('circle', { cx: '12', cy: '12', r: '3' }),
        h('path', { d: 'M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21h-4v-.09A1.7 1.7 0 0 0 8.5 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3v-4h.09A1.7 1.7 0 0 0 4.6 8.5a1.7 1.7 0 0 0-.34-1.87l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3h4v.09A1.7 1.7 0 0 0 15.5 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.1.4.3.7.6 1 .3.25.7.4 1.1.4H21v4h-.09a1.7 1.7 0 0 0-1.51.6Z' }),
      )
    }

    const inputStyle = {
      boxSizing: 'border-box',
      width: '100%',
      border: '0.5px solid var(--dsw-alias-border-l3)',
      borderRadius: '7px',
      background: 'var(--dsw-alias-bg-base)',
      color: 'var(--dsw-alias-label-primary)',
      font: 'inherit',
      fontSize: '12px',
      lineHeight: '18px',
      padding: '6px 8px',
      outline: 'none',
    }

    const smallButtonStyle = Object.assign({}, secondaryButtonStyle, { padding: '4px 10px', fontSize: '11px' })

    /** Always-visible wallet bar rendered into the shell's bottom row. */
    function BalanceBar(props) {
      const state = props.useBalance(function (value) {
        return value
      })
      const settings = props.useSettings(function (value) {
        return value
      })
      const history = props.useHistory(function (value) {
        return value
      })
      const view = derive(state, settings)
      const t = props.t || function (key) { return key }
      const actions = props.actions
      const [busy, setBusy] = React.useState(false)

      const runRefresh = function () {
        if (busy) return
        setBusy(true)
        Promise.resolve(props.refresh && props.refresh()).catch(function () {}).finally(function () {
          setBusy(false)
        })
      }

      const titleParts = []
      if (state.phase === 'ready') {
        titleParts.push(t('label') + ' ' + amountText(view))
        const bonus = bonusText(view)
        if (bonus) titleParts.push(t('bonus') + ' ' + bonus)
        if (view.hasCny) {
          const burn = computeBurn(history, view.cny, state.at || Date.now())
          if (burn && burn.spent > 0.00001 && Number.isFinite(burn.remainingMs)) {
            titleParts.push(t('burnEstimate') + formatSpan(burn.remainingMs, t))
          }
        }
        titleParts.push(t('updated') + ' ' + timeText(state.at))
      } else if (state.phase === 'failed') {
        titleParts.push(state.error || t('failed'))
      }

      const children = [
        h('span', { key: 'dot', style: dotStyle(view.level) }),
        h('span', { key: 'label', style: { color: 'var(--dsw-alias-label-secondary)', flex: 'none' } }, t('label')),
      ]

      if (state.phase === 'ready') {
        children.push(
          h(
            'span',
            {
              key: 'amount',
              style: {
                color: levelColor(view.level),
                fontWeight: '600',
                fontVariantNumeric: 'tabular-nums',
                flex: 'none',
              },
            },
            amountText(view),
          ),
        )
        const bonus = bonusText(view)
        if (bonus) {
          children.push(
            h(
              'span',
              { key: 'bonus', style: { color: 'var(--dsw-alias-label-tertiary)', flex: 'none' } },
              t('bonus') + ' ' + bonus,
            ),
          )
        }
      } else if (state.phase === 'loading') {
        children.push(h('span', { key: 'state' }, t('loading')))
      } else if (state.phase === 'signed-out') {
        children.push(h('span', { key: 'state' }, t('signedOut')))
        children.push(
          h(
            'span',
            { key: 'hint', style: { color: 'var(--dsw-alias-label-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis' } },
            t('noGrant'),
          ),
        )
      } else {
        children.push(h('span', { key: 'state', style: { color: 'var(--dsw-alias-state-error-primary)' } }, t('failed')))
      }

      children.push(h('span', { key: 'spacer', style: { flex: '1 1 auto', minWidth: '4px' } }))

      if (state.phase === 'ready') {
        children.push(
          h(
            'span',
            {
              key: 'meta',
              style: {
                color: 'var(--dsw-alias-label-tertiary)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                minWidth: '0',
              },
            },
            t('autoRefreshLabel') + ' ' + intervalText(settings.intervalSec, t) + ' · ' + t('updated') + ' ' + timeText(state.at),
          ),
        )
      }

      if (view.level === 'critical' || view.level === 'warn') {
        children.push(
          h(
            'button',
            {
              key: 'topup',
              type: 'button',
              style: Object.assign({}, buttonStyle, { color: levelColor(view.level), fontWeight: '600', flex: 'none' }),
              onClick: actions.goTopUp,
            },
            t('topUp'),
          ),
        )
      }

      children.push(
        h(
          'button',
          {
            key: 'settings',
            type: 'button',
            style: iconButtonStyle,
            onClick: actions.toggleSettings,
            title: t('settingsButton'),
            'aria-label': t('settingsButton'),
            'data-dsh-balance-settings-toggle': 'true',
          },
          gearIcon(),
        ),
      )

      children.push(
        h(
          'button',
          {
            key: 'refresh',
            type: 'button',
            style: Object.assign({}, buttonStyle, { flex: 'none' }),
            disabled: busy || state.phase === 'loading',
            onClick: runRefresh,
            title: t('refresh'),
          },
          busy ? t('refreshing') : t('refresh'),
        ),
      )

      return h('div', { style: barStyle, title: titleParts.join(' · '), 'data-dsh-balance-bar': 'true' }, children)
    }

    /** Settings panel rendered inside the overlay layer. */
    function SettingsPanel(props) {
      const t = props.t
      const [draft, setDraft] = React.useState(function () { return Object.assign({}, props.settings) })
      const [error, setError] = React.useState('')
      const [notice, setNotice] = React.useState('')
      const [permission, setPermission] = React.useState(function () { return notificationPermission() })

      const update = function (key, value) {
        const next = Object.assign({}, draft)
        next[key] = value
        setDraft(next)
      }

      const toggleNotify = async function (event) {
        const checked = event.target.checked
        if (!checked) {
          setError('')
          setNotice('')
          update('notify', false)
          return
        }
        let current = notificationPermission()
        if (current === 'unsupported') {
          setError(t('notifyUnsupported'))
          return
        }
        if (current === 'default') {
          try {
            current = await Notification.requestPermission()
          } catch (requestError) {
            current = 'denied'
          }
          setPermission(current)
        }
        if (current !== 'granted') {
          setError(current === 'denied' ? t('notifyDenied') : t('notifyNotGranted'))
          update('notify', false)
          return
        }
        setError('')
        update('notify', true)
      }

      const save = function () {
        if (draft.notify && notificationPermission() !== 'granted') {
          setError(t('notifyNotGranted'))
          return
        }
        const result = props.onSave(draft)
        if (!result || !result.ok) {
          setError(t((result && result.error) || 'settingsBadThreshold'))
          return
        }
        props.onClose()
      }

      const test = function () {
        const sent = props.onTest()
        if (sent) {
          setError('')
          setNotice(t('testSent'))
        } else {
          setNotice('')
          setError(t('testFailed'))
        }
      }

      const labelStyle = { display: 'block', fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary)', marginBottom: '4px' }
      const sectionStyle = { marginTop: '12px' }
      const hintStyle = { margin: '4px 0 0', fontSize: '11px', lineHeight: '17px', color: 'var(--dsw-alias-label-tertiary)' }
      const rowStyle = { display: 'flex', alignItems: 'flex-end', gap: '10px' }

      const burn = props.burn
      let burnLines
      if (!burn) {
        burnLines = [h('div', { key: 'empty', style: { fontSize: '11px', lineHeight: '17px', color: 'var(--dsw-alias-label-tertiary)' } }, t('burnInsufficient'))]
      } else if (burn.spent <= 0.00001) {
        burnLines = [h('div', { key: 'flat', style: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary)' } }, t('burnNoDrop'))]
      } else {
        const spentText = formatAmount(burn.spent, '¥')
        const rateText = formatAmount(burn.ratePerHour, '¥') + t('burnPerHourSuffix')
        const remaining = formatRemaining(burn.remainingMs, t)
        burnLines = [
          h('div', { key: 'spent', style: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary)' } },
            t('burnSpanPrefix') + formatSpan(burn.spanMs, t) + t('burnSpent') + spentText + t('burnRate') + rateText),
        ]
        if (remaining) {
          burnLines.push(h('div', { key: 'left', style: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-primary)', marginTop: '2px', fontWeight: '500' } }, t('burnEstimate') + remaining))
        }
      }

      return h(
        'div',
        {
          style: Object.assign({}, cardStyle(), {
            zIndex: '45',
            width: '372px',
            maxHeight: 'calc(100vh - 72px)',
            overflowY: 'auto',
            padding: '14px 16px',
          }),
          role: 'dialog',
          'aria-label': t('settingsTitle'),
          'data-dsh-balance-settings': 'true',
        },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' } },
          h('div', { style: { fontSize: '13px', fontWeight: '600', lineHeight: '20px' } }, t('settingsTitle')),
          h('button', {
            type: 'button',
            style: Object.assign({}, iconButtonStyle, { width: '22px', height: '22px', fontSize: '16px', lineHeight: '16px' }),
            onClick: props.onClose,
            title: t('close'),
            'aria-label': t('close'),
          }, '×'),
        ),
        h(
          'div',
          { style: sectionStyle },
          h('div', { style: { fontSize: '12px', fontWeight: '600', lineHeight: '18px', marginBottom: '6px' } }, t('thresholds')),
          h(
            'div',
            { style: rowStyle },
            h('div', { style: { flex: '1 1 0' } },
              h('label', { style: labelStyle, htmlFor: 'dsh-balance-warn-input' }, t('warnLabel')),
              h('input', { id: 'dsh-balance-warn-input', type: 'number', min: '0.01', step: '0.01', value: draft.warnBelow, onChange: function (event) { update('warnBelow', event.target.value) }, style: inputStyle })),
            h('div', { style: { flex: '1 1 0' } },
              h('label', { style: labelStyle, htmlFor: 'dsh-balance-critical-input' }, t('criticalLabel')),
              h('input', { id: 'dsh-balance-critical-input', type: 'number', min: '0.01', step: '0.01', value: draft.criticalBelow, onChange: function (event) { update('criticalBelow', event.target.value) }, style: inputStyle })),
          ),
          h('p', { style: hintStyle }, t('thresholdHint')),
        ),
        h(
          'div',
          { style: sectionStyle },
          h('div', { style: rowStyle },
            h('div', { style: { flex: '1 1 0' } },
              h('label', { style: labelStyle, htmlFor: 'dsh-balance-interval-select' }, t('intervalLabel')),
              h('select', { id: 'dsh-balance-interval-select', value: draft.intervalSec, onChange: function (event) { update('intervalSec', Number(event.target.value)) }, style: inputStyle },
                INTERVAL_OPTIONS.map(function (sec) { return h('option', { key: sec, value: sec }, intervalText(sec, t)) }))),
          ),
        ),
        h(
          'div',
          { style: sectionStyle },
          h('label', { style: { display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-primary)', cursor: 'pointer' } },
            h('input', { type: 'checkbox', checked: draft.notify === true, onChange: toggleNotify }),
            t('notifyLabel'),
            h('span', { style: { color: 'var(--dsw-alias-label-tertiary)', fontSize: '11px' } }, t('notifyPermission') + permissionText(permission, t))),
          h('p', { style: hintStyle }, t('notifyHint')),
          draft.notify && permission === 'granted'
            ? h('button', { type: 'button', style: Object.assign({}, smallButtonStyle, { marginTop: '6px' }), onClick: test }, t('testNotification'))
            : null,
        ),
        h(
          'div',
          { style: sectionStyle },
          h('label', { style: { display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-primary)', cursor: 'pointer' } },
            h('input', { type: 'checkbox', checked: draft.dndEnabled === true, onChange: function (event) { update('dndEnabled', event.target.checked) } }),
            t('dndLabel'),
          ),
          h(
            'div',
            { style: Object.assign({}, rowStyle, { alignItems: 'center', marginTop: '6px' }) },
            h('div', { style: { flex: '1 1 0' } },
              h('label', { style: labelStyle, htmlFor: 'dsh-balance-dnd-start' }, t('dndFrom')),
              h('input', { id: 'dsh-balance-dnd-start', type: 'time', value: draft.dndStart, disabled: !draft.dndEnabled, onChange: function (event) { update('dndStart', event.target.value) }, style: Object.assign({}, inputStyle, { opacity: draft.dndEnabled ? 1 : 0.55 }) })),
            h('div', { style: { flex: '1 1 0' } },
              h('label', { style: labelStyle, htmlFor: 'dsh-balance-dnd-end' }, t('dndTo')),
              h('input', { id: 'dsh-balance-dnd-end', type: 'time', value: draft.dndEnd, disabled: !draft.dndEnabled, onChange: function (event) { update('dndEnd', event.target.value) }, style: Object.assign({}, inputStyle, { opacity: draft.dndEnabled ? 1 : 0.55 }) })),
          ),
          h('p', { style: hintStyle }, t('dndHint')),
        ),
        h(
          'div',
          { style: Object.assign({}, sectionStyle, { paddingTop: '10px', borderTop: '0.5px solid var(--dsw-alias-border-l3)' }) },
          h('div', { style: { fontSize: '12px', fontWeight: '600', lineHeight: '18px', marginBottom: '4px' } }, t('burnTitle')),
          burnLines,
          h('p', { style: hintStyle }, t('burnNote')),
        ),
        error ? h('div', { style: { marginTop: '9px', color: 'var(--dsw-alias-state-error-primary)', fontSize: '11px', lineHeight: '17px' } }, error) : null,
        notice ? h('div', { style: { marginTop: '9px', color: 'var(--dsw-alias-label-secondary)', fontSize: '11px', lineHeight: '17px' } }, notice) : null,
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px' } },
          h('button', { type: 'button', style: Object.assign({}, secondaryButtonStyle, { padding: '5px 9px', fontSize: '11px' }), onClick: function () { setDraft(Object.assign({}, DEFAULT_SETTINGS)); setError(''); setNotice('') } }, t('resetDefaults')),
          h('span', { style: { flex: '1 1 auto' } }),
          h('button', { type: 'button', style: secondaryButtonStyle, onClick: props.onClose }, t('cancel')),
          h('button', { type: 'button', style: primaryButtonStyle, onClick: save }, t('save')),
        ),
      )
    }

    /** Versioned, dismissible update notice shown in the plugin manager's Settings tab. */
    function WhatsNewNotice(props) {
      const t = typeof props.t === 'function' ? props.t : function (key) { return key }
      const subject = props.subject
      const pkg = subject && subject.kind === 'bundle' ? subject.pkg : null
      const version = pkg && pkg.name === 'dsh-balance-reminder' ? String(pkg.version || '') : ''
      const entry = version && Object.prototype.hasOwnProperty.call(WHATS_NEW, version) ? WHATS_NEW[version] : null
      const [seenVersion, setSeenVersion] = React.useState(function () {
        return readStorage(WHATS_NEW_SEEN_KEY, '')
      })
      if (!entry || seenVersion === version) return null

      const accent = 'var(--dsw-alias-state-success-primary, #16a36a)'
      const dismiss = function () {
        writeStorage(WHATS_NEW_SEEN_KEY, version)
        setSeenVersion(version)
      }
      return h(
        'div',
        {
          style: {
            boxSizing: 'border-box',
            margin: '0 0 14px',
            padding: '12px 14px',
            border: '1px solid ' + accent,
            borderLeft: '4px solid ' + accent,
            borderRadius: '10px',
            background: 'color-mix(in srgb, ' + accent + ' 12%, transparent)',
            color: 'var(--dsw-alias-label-primary)',
            fontFamily: 'inherit',
          },
          role: 'status',
          'data-dsh-balance-whats-new': version,
        },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'flex-start', gap: '10px' } },
          h(
            'div',
            { style: { flex: '1 1 auto', minWidth: '0' } },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' } },
              h('span', { style: { color: accent, fontSize: '13px', fontWeight: '700', lineHeight: '20px' } }, t('whatsNewTitle')),
              h('span', { style: { color: accent, fontSize: '11px', fontWeight: '600', lineHeight: '18px', padding: '1px 6px', border: '1px solid ' + accent, borderRadius: '999px' } }, 'v' + version),
            ),
            h(
              'ul',
              { style: { margin: '6px 0 0', paddingLeft: '18px', fontSize: '12px', lineHeight: '19px' } },
              entry.lines.map(function (key) { return h('li', { key: key }, t(key)) }),
            ),
          ),
          h('button', {
            type: 'button',
            style: Object.assign({}, smallButtonStyle, { flex: 'none', borderColor: accent, color: accent, fontWeight: '600' }),
            onClick: dismiss,
          }, t('whatsNewDismiss')),
        ),
      )
    }

    /** Low-balance reminder card. */
    function ReminderCard(props) {
      const t = props.t
      const [menuOpen, setMenuOpen] = React.useState(false)
      const view = props.view
      const iconColor = levelColor(view.level)
      const burn = props.burn
      const showBurn = burn && burn.spent > 0.00001 && Number.isFinite(burn.remainingMs)
      const remaining = showBurn ? formatRemaining(burn.remainingMs, t) : null

      const chooseSnooze = function (choice) {
        setMenuOpen(false)
        props.onSnooze(choice)
      }

      return h(
        'div',
        { style: cardStyle(), role: 'status', 'data-dsh-balance-reminder': 'true' },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
          alertIcon(iconColor),
          h('div', { style: { fontSize: '13px', fontWeight: '600', lineHeight: '20px' } }, view.level === 'critical' ? t('criticalTitle') : t('warnTitle')),
        ),
        h(
          'div',
          { style: { marginTop: '8px', fontSize: '12px', lineHeight: '20px', color: 'var(--dsw-alias-label-secondary)' } },
          t('warnBodyBefore'),
          h('strong', { style: { color: iconColor, fontWeight: '600' } }, amountText(view)),
          t('warnBodyAfter'),
        ),
        showBurn && remaining
          ? h('div', { style: { marginTop: '5px', fontSize: '11px', lineHeight: '17px', color: 'var(--dsw-alias-label-tertiary)' } }, t('burnEstimate') + remaining + t('burnEstimateSuffix'))
          : null,
        menuOpen
          ? h(
            'div',
            { style: { marginTop: '10px', padding: '8px', borderRadius: '8px', background: 'var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-hover))' } },
            h('div', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-tertiary)', marginBottom: '5px' } }, t('snoozeTitle')),
            h(
              'div',
              { style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } },
              h('button', { type: 'button', style: smallButtonStyle, onClick: function () { chooseSnooze('15m') } }, t('snooze15')),
              h('button', { type: 'button', style: smallButtonStyle, onClick: function () { chooseSnooze('1h') } }, t('snooze60')),
              h('button', { type: 'button', style: smallButtonStyle, onClick: function () { chooseSnooze('morning') } }, t('snoozeMorning')),
            ),
          )
          : null,
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginTop: '12px' } },
          h('button', { type: 'button', style: textButtonStyle, onClick: props.onDismiss }, t('muteLevel')),
          h('span', { style: { flex: '1 1 auto' } }),
          h('button', { type: 'button', style: secondaryButtonStyle, onClick: function () { setMenuOpen(!menuOpen) } }, t('later') + ' ▾'),
          h('button', { type: 'button', style: primaryButtonStyle, onClick: props.goTopUp }, t('topUp')),
        ),
      )
    }

    /** Confirmation shown after the balance rises following a top-up click. */
    function RechargeCard(props) {
      const t = props.t
      const recharge = props.recharge
      const color = 'var(--dsw-alias-state-success-primary, var(--dsw-alias-brand-primary))'
      const check = h(
        'svg',
        {
          width: '16',
          height: '16',
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: color,
          strokeWidth: '1.8',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          style: { flex: 'none' },
        },
        h('circle', { cx: '12', cy: '12', r: '9' }),
        h('path', { d: 'm8 12 2.6 2.7L16 9' }),
      )
      return h(
        'div',
        { style: cardStyle(), role: 'status', 'data-dsh-balance-recharge': 'true' },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
          check,
          h('div', { style: { fontSize: '13px', fontWeight: '600', lineHeight: '20px' } }, t('rechargeTitle'))),
        h(
          'div',
          { style: { marginTop: '8px', fontSize: '12px', lineHeight: '20px', color: 'var(--dsw-alias-label-secondary)' } },
          t('rechargeFrom'),
          h('strong', { style: { fontWeight: '600' } }, formatAmount(recharge.from, '¥')),
          t('rechargeTo'),
          h('strong', { style: { color: color, fontWeight: '600' } }, formatAmount(recharge.to, '¥')),
          t('rechargeDelta'),
          formatAmount(recharge.delta, '¥'),
          t('rechargeDeltaEnd'),
          '。',
        ),
        props.stillLow ? h('div', { style: { marginTop: '4px', fontSize: '11px', lineHeight: '17px', color: 'var(--dsw-alias-state-warn-primary)' } }, t('rechargeStillLow')) : null,
        h(
          'div',
          { style: { display: 'flex', justifyContent: 'flex-end', marginTop: '12px' } },
          h('button', { type: 'button', style: primaryButtonStyle, onClick: props.onDismiss }, t('rechargeGotIt')),
        ),
      )
    }

    /** Root overlay that chooses which card to show. */
    function BalanceOverlay(props) {
      const state = props.useBalance(function (value) { return value })
      const settings = props.useSettings(function (value) { return value })
      const guard = props.useGuard(function (value) { return value })
      const ui = props.useUi(function (value) { return value })
      const clock = props.useClock(function (value) { return value })
      const history = props.useHistory(function (value) { return value })
      const t = props.t || function (key) { return key }
      const now = Number.isFinite(clock) ? clock : Date.now()
      const view = derive(state, settings)
      const burn = state.phase === 'ready' && view.hasCny ? computeBurn(history, view.cny, now) : null

      if (ui && ui.settingsOpen) {
        return h(SettingsPanel, {
          t: t,
          settings: settings,
          burn: burn,
          onSave: props.actions.saveSettings,
          onClose: props.actions.closeSettings,
          onTest: props.actions.testNotification,
        })
      }
      if (state.phase === 'ready' && guard.recharge) {
        return h(RechargeCard, {
          t: t,
          recharge: guard.recharge,
          stillLow: view.level !== 'ok',
          onDismiss: props.actions.dismissRecharge,
        })
      }
      if (state.phase === 'ready' && isReminderVisible(view.level, guard, settings, now)) {
        return h(ReminderCard, {
          t: t,
          view: view,
          burn: burn,
          onSnooze: props.actions.snooze,
          onDismiss: props.actions.dismissReminder,
          goTopUp: props.actions.goTopUp,
        })
      }
      return null
    }

    const inject = ['slots', 'locale', 'remote', 'remote.account', 'remoteAccess']

    function apply(ctx) {
      const source = createSource({ phase: 'loading', at: 0, normal: [], bonus: [], error: null })
      const settingsSource = createSource(loadSettings())
      const guardSource = createSource(loadGuard())
      const historySource = createSource(loadHistory())
      const uiSource = createSource({ settingsOpen: false })
      const clockSource = createSource(Date.now())
      let inFlight
      let disposed = false
      let pollTimer
      let tickTimer

      const setSettings = function (next) {
        settingsSource.set(next)
        writeStorage(SETTINGS_KEY, next)
      }

      const setGuard = function (next) {
        guardSource.set(next)
        writeStorage(GUARD_KEY, next)
      }

      const dictionaryForLocale = function () {
        let locale = 'zh'
        try {
          locale = ctx.locale.getSnapshot().active || 'zh'
        } catch (error) {
          locale = 'zh'
        }
        return String(locale).toLowerCase().startsWith('zh') ? zh : en
      }

      const clientMeta = function () {
        let locale = 'zh'
        try {
          locale = ctx.locale.getSnapshot().active || 'zh'
        } catch (error) {
          locale = 'zh'
        }
        let version = '0.4.0-rc.2'
        try {
          const boot = globalThis.__DSH_BOOT__
          if (boot && boot.release && boot.release.version) version = boot.release.version
        } catch (error) {
          version = '0.4.0-rc.2'
        }
        return { version: version, locale: locale, timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60 }
      }

      const createNotification = function (title, body, tag) {
        if (notificationPermission() !== 'granted') return false
        try {
          const notification = new Notification(title, { body: body, tag: tag, renotify: true })
          notification.onclick = function () {
            try { window.focus() } catch (error) { /* ignore */ }
            try { notification.close() } catch (error) { /* ignore */ }
          }
          return true
        } catch (error) {
          try {
            const fallback = new Notification(title, { body: body, tag: tag })
            fallback.onclick = function () {
              try { window.focus() } catch (focusError) { /* ignore */ }
              try { fallback.close() } catch (closeError) { /* ignore */ }
            }
            return true
          } catch (fallbackError) {
            console.error('[balance-reminder] desktop notification failed', fallbackError)
            return false
          }
        }
      }

      const syncAlerts = function () {
        const state = source.getSnapshot()
        if (!state || state.phase !== 'ready') return
        const settings = settingsSource.getSnapshot()
        const view = derive(state, settings)
        if (view.level === 'ok') return
        const guard = guardSource.getSnapshot()
        if (guard.recharge) return
        const now = Date.now()
        if (!isReminderVisible(view.level, guard, settings, now)) return
        if (!settings.notify || notificationPermission() !== 'granted') return
        if (guard.notifiedLevel === view.level) return
        const dict = dictionaryForLocale()
        const title = view.level === 'critical' ? dict.criticalTitle : dict.warnTitle
        const body = dict.warnBodyBefore + amountText(view) + dict.warnBodyAfter
        if (createNotification(title, body, 'dsh-balance-reminder-' + view.level)) {
          setGuard(Object.assign({}, guard, { notifiedLevel: view.level }))
        }
      }

      const recordBalance = function (next) {
        const settings = settingsSource.getSnapshot()
        const view = derive(next, settings)
        if (!view.hasCny) return
        const now = Date.now()
        const cny = view.cny
        const current = guardSource.getSnapshot()
        const nextGuard = Object.assign({}, current)
        let changed = false

        if (nextGuard.pendingTopUpAt) {
          if (now - nextGuard.pendingTopUpAt > TOP_UP_WINDOW_MS) {
            nextGuard.pendingTopUpAt = 0
            nextGuard.pendingBaseline = null
            changed = true
          } else if (nextGuard.pendingBaseline !== null && cny > nextGuard.pendingBaseline + 0.009) {
            nextGuard.recharge = {
              at: now,
              from: nextGuard.pendingBaseline,
              to: cny,
              delta: cny - nextGuard.pendingBaseline,
            }
            nextGuard.pendingTopUpAt = 0
            nextGuard.pendingBaseline = null
            nextGuard.snoozeUntil = 0
            nextGuard.snoozeLevel = 'ok'
            nextGuard.dismissedLevel = 'ok'
            nextGuard.notifiedLevel = view.level
            changed = true
          }
        }

        if (view.level === 'ok') {
          if (nextGuard.snoozeUntil !== 0 || nextGuard.snoozeLevel !== 'ok' || nextGuard.dismissedLevel !== 'ok' || nextGuard.notifiedLevel !== 'ok') {
            nextGuard.snoozeUntil = 0
            nextGuard.snoozeLevel = 'ok'
            nextGuard.dismissedLevel = 'ok'
            nextGuard.notifiedLevel = 'ok'
            changed = true
          }
        }

        if (changed) setGuard(nextGuard)

        const history = historySource.getSnapshot()
        const last = history[history.length - 1]
        if (!last || now - last.t >= SAMPLE_MS) {
          const nextHistory = history.concat({ t: now, v: cny }).slice(-MAX_HISTORY)
          historySource.set(nextHistory)
          writeStorage(HISTORY_KEY, nextHistory)
        }
      }

      const publishState = function (next) {
        source.set(next)
        if (next.phase === 'ready') recordBalance(next)
        syncAlerts()
      }

      const readHostBalance = async function () {
        try {
          const response = await fetch('/balance-reminder/summary', {
            cache: 'no-store',
            credentials: 'same-origin',
            headers: { accept: 'application/json' },
          })
          if (!response.ok) return null
          const data = await response.json()
          if (!data || data.ok !== true) return data && data.signedOut ? { signedOut: true } : null
          return data
        } catch (error) {
          return null
        }
      }

      const refresh = function () {
        if (inFlight) return inFlight
        const account = ctx.remote && ctx.remote.account
        if (!account || typeof account.getBalance !== 'function') {
          publishState({ phase: 'failed', at: Date.now(), normal: [], bonus: [], error: 'account remote unavailable' })
          return Promise.resolve()
        }
        const request = (async function () {
          try {
            const host = await readHostBalance()
            if (host && host.signedOut) {
              publishState({ phase: 'signed-out', at: Date.now(), normal: [], bonus: [], error: null })
              return
            }
            if (host && host.ok === true) {
              publishState({
                phase: 'ready',
                at: Date.now(),
                normal: Array.isArray(host.normal) ? host.normal : [],
                bonus: Array.isArray(host.bonus) ? host.bonus : [],
                error: null,
              })
              return
            }

            const result = await account.getBalance(clientMeta())
            if (!result || result.ok !== true) {
              const message = result && result.error && result.error.message ? String(result.error.message) : 'request failed'
              publishState({ phase: 'failed', at: Date.now(), normal: [], bonus: [], error: message })
              return
            }
            const value = result.value
            if (value === null || value === undefined) {
              publishState({ phase: 'signed-out', at: Date.now(), normal: [], bonus: [], error: null })
              return
            }
            if (value.status !== 'ready') {
              publishState({ phase: 'failed', at: Date.now(), normal: [], bonus: [], error: 'balance unavailable' })
              return
            }
            publishState({
              phase: 'ready',
              at: Date.now(),
              normal: Array.isArray(value.value) ? value.value : [],
              bonus: Array.isArray(value.bonusWallets) ? value.bonusWallets : [],
              error: null,
            })
          } catch (error) {
            publishState({
              phase: 'failed',
              at: Date.now(),
              normal: [],
              bonus: [],
              error: error && error.message ? String(error.message) : String(error),
            })
          }
        })()
        inFlight = request
        request.then(
          function () {
            if (inFlight === request) inFlight = undefined
          },
          function () {
            if (inFlight === request) inFlight = undefined
          },
        )
        return request
      }

      const openTopUp = function () {
        try {
          window.open(TOP_UP_URL, '_blank', 'noopener,noreferrer')
        } catch (error) {
          console.error('[balance-reminder] cannot open the top-up page', error)
        }
      }

      const schedulePoll = function () {
        if (pollTimer !== undefined) {
          clearTimeout(pollTimer)
          pollTimer = undefined
        }
        if (disposed) return
        const delay = settingsSource.getSnapshot().intervalSec * 1000
        pollTimer = setTimeout(async function () {
          if (disposed) return
          if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
            await refresh()
          }
          schedulePoll()
        }, delay)
      }

      const actions = {
        toggleSettings: function () {
          const current = uiSource.getSnapshot()
          uiSource.set({ settingsOpen: !current.settingsOpen })
        },
        closeSettings: function () {
          uiSource.set({ settingsOpen: false })
        },
        saveSettings: function (draft) {
          const checked = validateSettingsDraft(draft)
          if (!checked.ok) return checked
          if (checked.settings.notify && notificationPermission() !== 'granted') {
            return { ok: false, error: 'notifyNotGranted' }
          }
          setSettings(checked.settings)
          schedulePoll()
          syncAlerts()
          return { ok: true }
        },
        testNotification: function () {
          const dict = dictionaryForLocale()
          return createNotification(dict.notifyTestTitle, dict.notifyTestBody, 'dsh-balance-reminder-test')
        },
        snooze: function (choice) {
          const view = derive(source.getSnapshot(), settingsSource.getSnapshot())
          if (view.level === 'ok') return
          const guard = guardSource.getSnapshot()
          setGuard(Object.assign({}, guard, {
            snoozeUntil: snoozeUntilFor(choice, Date.now()),
            snoozeLevel: view.level,
            notifiedLevel: 'ok',
          }))
        },
        dismissReminder: function () {
          const view = derive(source.getSnapshot(), settingsSource.getSnapshot())
          if (view.level === 'ok') return
          const guard = guardSource.getSnapshot()
          setGuard(Object.assign({}, guard, { dismissedLevel: view.level }))
        },
        dismissRecharge: function () {
          const guard = guardSource.getSnapshot()
          setGuard(Object.assign({}, guard, { recharge: null }))
        },
        goTopUp: function () {
          const view = derive(source.getSnapshot(), settingsSource.getSnapshot())
          const guard = guardSource.getSnapshot()
          const next = Object.assign({}, guard)
          if (view.hasCny) {
            next.pendingTopUpAt = Date.now()
            next.pendingBaseline = view.cny
          }
          setGuard(next)
          openTopUp()
        },
      }

      ctx.effect(function () {
        return ctx.locale.register(NS, { zh: zh, en: en })
      }, 'balance-reminder: dictionaries')

      ctx.slots.inject('plugins.bundle.settings', function () {
        return ctx.slots.register(
          {
            name: 'plugins.bundle.settings',
            id: 'balance-reminder-whats-new',
            order: 10,
            locale: NS,
          },
          WhatsNewNotice,
        )
      })

      ctx.remoteAccess.whenAccess('account/watch', function () {
        disposed = false
        void refresh()
        schedulePoll()
        const unsubscribeSettings = settingsSource.subscribe(schedulePoll)
        tickTimer = setInterval(function () {
          clockSource.set(Date.now())
          syncAlerts()
        }, CLOCK_MS)
        const onVisibility = function () {
          if (typeof document !== 'undefined' && document.visibilityState === 'visible') void refresh()
        }
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility)

        const injected = {
          hooks: {
            balance: source,
            settings: settingsSource,
            guard: guardSource,
            history: historySource,
            ui: uiSource,
            clock: clockSource,
          },
          refresh: refresh,
          actions: actions,
        }

        const disposers = [
          ctx.slots.inject('shell.bottom', function () {
            return ctx.slots.register(
              {
                name: 'shell.bottom',
                locale: NS,
                inject: function () { return injected },
              },
              BalanceBar,
            )
          }),
          ctx.slots.inject('shell.overlay', function () {
            return ctx.slots.register(
              {
                name: 'shell.overlay',
                id: 'balance-reminder',
                order: 50,
                locale: NS,
                inject: function () { return injected },
              },
              BalanceOverlay,
            )
          }),
        ]

        return function () {
          disposed = true
          if (pollTimer !== undefined) {
            clearTimeout(pollTimer)
            pollTimer = undefined
          }
          if (tickTimer !== undefined) {
            clearInterval(tickTimer)
            tickTimer = undefined
          }
          if (typeof unsubscribeSettings === 'function') unsubscribeSettings()
          if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility)
          for (const dispose of disposers) {
            if (typeof dispose === 'function') dispose()
          }
        }
      })
    }

    return { inject: inject, apply: apply }
  },
})
