window.__ModuleLoader__.load({
  id: 'dsh-dianzhewan',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    /** Locale namespace for this package's own chrome text. */
    const NS = 'dianzhewan'

    // Lines live in a local Markdown document on the host. The view reads the
    // latest copy from /api/dianzhewan.lines and keeps none of its own.
    const API_LINES = '/api/dianzhewan.lines'

    const zh = {
      tab: '点着玩',
      eyebrow: '一句话',
      button: '换一句',
      hint: '点了没用，就是它的用处',
      a11y: '换一句，点着玩',
    }

    const en = {
      tab: 'Click to play',
      eyebrow: 'A line',
      button: 'Another one',
      hint: 'It does nothing. That is the point.',
      a11y: 'Another one, just for fun',
    }

    /** Fetch the latest lines from the host document; null means unavailable, [] means it is empty. */
    async function fetchLines() {
      try {
        const r = await fetch(API_LINES + '?t=' + Date.now(), {
          cache: 'no-store',
          headers: { accept: 'application/json' },
        })
        if (!r.ok) return null
        const data = await r.json()
        if (!data || data.ok === false || !Array.isArray(data.lines)) return null
        const lines = data.lines.map((s) => String(s == null ? '' : s).trim()).filter((s) => s.length > 0)
        return lines.length > 0 ? lines : []
      } catch (_) {
        return null
      }
    }

    const CSS = `
.dsh-ctp-root {
  box-sizing: border-box;
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
  align-items: center;
  justify-content: center;
  padding: 24px 20px 20px;
}
.dsh-ctp-card {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: min(440px, 100%);
  margin: 0;
  padding: 26px 24px 20px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, 0.18));
  border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-alias-bg-layer-1, rgba(128, 128, 128, 0.06));
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  text-align: center;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: border-color 160ms ease, background-color 160ms ease, transform 160ms ease;
}
.dsh-ctp-card:hover {
  border-color: var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.34));
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.1));
}
.dsh-ctp-card:active {
  transform: scale(0.995);
}
.dsh-ctp-card:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary, #4d6bfe);
  outline-offset: 3px;
}
.dsh-ctp-eyebrow {
  color: var(--dsw-alias-label-tertiary, currentColor);
  font-size: 12px;
  line-height: 16px;
  letter-spacing: 0.08em;
}
.dsh-ctp-line {
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 20px;
  line-height: 30px;
  font-weight: 600;
  overflow-wrap: anywhere;
  animation: dsh-ctp-reveal 200ms ease-out;
}
.dsh-ctp-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
  padding: 7px 15px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.34));
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 13px;
  line-height: 18px;
  transition: color 160ms ease, border-color 160ms ease;
}
.dsh-ctp-card:hover .dsh-ctp-action {
  border-color: var(--dsw-alias-state-business-primary, #4d6bfe);
  color: var(--dsw-alias-state-business-primary, #4d6bfe);
}
.dsh-ctp-actionIcon {
  display: inline-flex;
  width: 12px;
  height: 12px;
}
.dsh-ctp-hint {
  color: var(--dsw-alias-label-caption, currentColor);
  font-size: 12px;
  line-height: 16px;
}
@keyframes dsh-ctp-reveal {
  from { opacity: 0; transform: translateY(3px); }
  to { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-ctp-card,
  .dsh-ctp-line,
  .dsh-ctp-action {
    animation: none;
    transition: none;
  }
}
`

    /** Original 12px refresh mark for the change action. */
    function ActionIcon() {
      return h('svg', {
        viewBox: '0 0 12 12',
        width: 12,
        height: 12,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
      h('path', { d: 'M10.1 5.9a4.1 4.1 0 1 1-1.3-2.9' }),
      h('path', { d: 'M10.3 1.7v2.6H7.7' }))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'click-to-play: dictionaries')
        const t = ctx.locale.bind(NS)

        /**
         * One card: the current line, and the whole card is the button.
         * Lines come from the Markdown document through the host route;
         * clicking fetches the latest document and steps to the next line.
         */
        function ClickToPlayView(props) {
          const tr = typeof props.t === 'function' ? props.t : t
          const [line, setLine] = React.useState('')
          const [status, setStatus] = React.useState('loading')
          const busy = React.useRef(false)

          const load = React.useCallback(async (advance) => {
            if (busy.current) return
            busy.current = true
            const got = await fetchLines()
            busy.current = false
            if (got === null) {
              setStatus((prev) => (prev === 'ready' ? 'ready' : 'error'))
              return
            }
            if (got.length === 0) {
              setLine('')
              setStatus('empty')
              return
            }
            setLine((current) => {
              if (!advance) return got[0]
              const at = got.indexOf(current)
              return at >= 0 ? got[(at + 1) % got.length] : got[0]
            })
            setStatus('ready')
          }, [])

          React.useEffect(() => {
            load(false)
          }, [load])

          const advance = React.useCallback(() => {
            if (status === 'error') setStatus('loading')
            load(true)
          }, [load, status])

          const shown = status === 'ready' ? line : (status === 'loading' ? '…' : (status === 'empty' ? '话本里还没有话' : '话本没翻到，再点一下'))
          return h('div', { className: 'dsh-ctp-root' }, [
            h('style', { key: 'style' }, CSS),
            h('button', {
              key: 'card',
              type: 'button',
              className: 'dsh-ctp-card',
              onClick: advance,
              'aria-label': tr('a11y'),
            }, [
              h('span', { key: 'eyebrow', className: 'dsh-ctp-eyebrow' }, tr('eyebrow')),
              h('span', { key: shown, className: 'dsh-ctp-line', 'aria-live': 'polite' }, shown),
              h('span', { key: 'action', className: 'dsh-ctp-action' }, [
                h('span', { key: 'label', className: 'dsh-ctp-actionText' }, tr('button')),
                h('span', { key: 'icon', className: 'dsh-ctp-actionIcon', 'aria-hidden': 'true' }, h(ActionIcon)),
              ]),
              h('span', { key: 'hint', className: 'dsh-ctp-hint' }, tr('hint')),
            ]),
          ])
        }

        ctx.slots.inject('conversation.view', () => ctx.slots.register({
          name: 'conversation.view',
          id: 'dianzhewan',
          order: 40,
          locale: NS,
          label: () => t('tab'),
          inject: () => ({}),
        }, ClickToPlayView))
      },
    }
  },
})
