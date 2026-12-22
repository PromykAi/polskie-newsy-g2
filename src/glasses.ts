import {
  CreateStartUpPageContainer, OsEventTypeList as Ev, RebuildPageContainer, TextContainerProperty, TextContainerUpgrade,
  type EvenAppBridge, type EvenHubEvent,
} from '@evenrealities/even_hub_sdk'

export type Gesture = 'up' | 'down' | 'tap' | 'double' | 'wake' | 'exit'
export type Screen = { header?: string; body: string }

const WIDTH = 576
const HEIGHT = 288
const HEADER_HEIGHT = 30
const HEADER = { containerID: 1, containerName: 'header' }
const BODY = { containerID: 2, containerName: 'body' }
const CALL_TIMEOUT_MS = 4000

function page({ header, body }: Screen) {
  const top = header === undefined ? 0 : HEADER_HEIGHT
  const base = { xPosition: 0, width: WIDTH, borderWidth: 0, paddingLength: 0 }
  const textObject = [
    new TextContainerProperty({
      ...base, ...BODY, yPosition: top, height: HEIGHT - top, content: body, textColor: 4, isEventCapture: 1,
    }),
  ]
  if (header !== undefined) {
    textObject.unshift(
      new TextContainerProperty({
        ...base, ...HEADER, yPosition: 0, height: HEADER_HEIGHT, content: header, textColor: 2, isEventCapture: 0,
      }),
    )
  }
  return { containerTotalNum: textObject.length, textObject }
}

/** Shows screens one at a time. When several are requested during a transfer, only the newest is sent. */
export class Glasses {
  private started = false
  private shown: (Screen & { key: string }) | null = null
  private wanted: (Screen & { key: string }) | null = null
  private busy = false
  /** When the last full screen change ended; swipes still in flight belong to the previous screen. */
  changedAt = 0

  constructor(private bridge: EvenAppBridge) {}

  /** Screens with the same key differ only in text, which is sent without rebuilding the page. */
  show(key: string, screen: Screen): void {
    this.wanted = { key, ...screen }
    if (!this.busy) void this.pump()
  }

  private async pump(): Promise<void> {
    this.busy = true
    while (this.wanted) {
      const next = this.wanted
      this.wanted = null
      if (await this.send(next)) this.shown = next
      else {
        console.error('[newsy] screen rejected', next.key)
        this.shown = null
      }
    }
    this.busy = false
  }

  private async send(next: Screen & { key: string }): Promise<boolean> {
    const old = this.shown
    if (old && old.key === next.key) {
      if (old.header !== next.header && !(await this.text(HEADER, next.header ?? ''))) return false
      return old.body === next.body || this.text(BODY, next.body)
    }
    let ok = false
    if (!this.started) {
      this.started = true
      ok = (await this.call(this.bridge.createStartUpPageContainer(new CreateStartUpPageContainer(page(next))))) === 0
    }
    if (!ok) ok = (await this.call(this.bridge.rebuildPageContainer(new RebuildPageContainer(page(next))))) === true
    this.changedAt = Date.now()
    return ok
  }

  private async text(target: typeof HEADER, content: string): Promise<boolean> {
    return (await this.call(this.bridge.textContainerUpgrade(new TextContainerUpgrade({ ...target, content })))) === true
  }

  private call<T>(p: Promise<T>): Promise<T | undefined> {
    return Promise.race([
      p.catch((err) => (console.error('[newsy] bridge', err), undefined)),
      new Promise<undefined>((done) => setTimeout(() => done(undefined), CALL_TIMEOUT_MS)),
    ])
  }

  onGesture(handler: (g: Gesture) => void): void {
    this.bridge.onEvenHubEvent((event) => {
      const g = gestureOf(event)
      if (g) handler(g)
    })
  }
}

export function gestureOf(event: Pick<EvenHubEvent, 'sysEvent' | 'textEvent'>): Gesture | null {
  const source = event.sysEvent ?? event.textEvent
  if (!source) return null
  switch (source.eventType) {
    // The host leaves out the type of a single tap, because its value is 0.
    case undefined:
    case Ev.CLICK_EVENT: return 'tap'
    case Ev.DOUBLE_CLICK_EVENT: return 'double'
    case Ev.SCROLL_TOP_EVENT: return 'up'
    case Ev.SCROLL_BOTTOM_EVENT: return 'down'
    case Ev.FOREGROUND_ENTER_EVENT: return 'wake'
    case Ev.SYSTEM_EXIT_EVENT:
    case Ev.ABNORMAL_EXIT_EVENT: return 'exit'
    default: return null
  }
}
