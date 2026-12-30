import { useState, useSyncExternalStore } from 'react'
import { CircleAlert, CircleCheck, Copy, X } from 'lucide-react'
import { Button } from './Button'
import ChangeNameDialog from './ChangeNameDialog'
import GroupPickerDialog from './GroupPickerDialog'
import HandOverDateDialog from './HandOverDateDialog'
import HandOverDialog from './HandOverDialog'
import RunScriptDialog from './RunScriptDialog'
import Modal, { ConfirmDialog, ModalActions, ModalDescription, ModalPresence, ModalTitle } from './Modal'
import {
  askRunScript, changeGroup, currentConfirm, currentMoving, currentOnboarding, currentScripting, currentSecret, currentToasts, runAction, setPending, setToasts, showOnboardingWindow, showSecret,
  subscribeConfirm, subscribeMoving, subscribeOnboarding, subscribeScripting, subscribeSecret, subscribeToasts, toast,
} from '../utils/feedback'

// Toasts, the confirm step and the other windows of utils/feedback, drawn once in Root.
export function FeedbackHost() {
  const list = useSyncExternalStore(subscribeToasts, currentToasts)
  const confirm = useSyncExternalStore(subscribeConfirm, currentConfirm)
  const moving = useSyncExternalStore(subscribeMoving, currentMoving)
  const scripting = useSyncExternalStore(subscribeScripting, currentScripting)
  const onboarding = useSyncExternalStore(subscribeOnboarding, currentOnboarding)
  const secret = useSyncExternalStore(subscribeSecret, currentSecret)
  const [busy, setBusy] = useState(false)
  const closeToast = (id: number) => setToasts(currentToasts().filter((t) => t.id !== id))

  return (
    <>
      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-200 flex w-full max-w-sm flex-col gap-2">
        {list.map((t) => (
          <div key={t.id} role={t.error ? 'alert' : 'status'} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-border bg-bg p-3 text-sm text-text-1 shadow-md">
            {t.error ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" strokeWidth={1.5} /> : <CircleCheck className="mt-0.5 size-4 shrink-0 text-green-600" strokeWidth={1.5} />}
            <span className="min-w-0 flex-1 wrap-break-word">{t.text}</span>
            {t.action && (
              <button type="button" onClick={() => { closeToast(t.id); t.action?.run() }} className="shrink-0 cursor-pointer text-accent transition hover:text-accent-hover">
                {t.action.label}
              </button>
            )}
            <button type="button" aria-label="Close" onClick={() => closeToast(t.id)} className="cursor-pointer text-text-3 hover:text-text-1">
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>
        ))}
      </div>
      <ModalPresence>
      {confirm && (
      <ConfirmDialog
        open
        title={confirm.title}
        description={confirm.description}
        confirmLabel={confirm.confirmLabel}
        keepLabel={confirm.keepLabel}
        loading={busy}
        onClose={() => !busy && setPending(null)}
        onConfirm={async () => {
          if (!confirm) return
          setBusy(true)
          await runAction(confirm.run, confirm.done)
          setBusy(false)
          setPending(null)
        }}
      />
      )}
      </ModalPresence>
      <ModalPresence>{moving && <GroupPickerDialog hostIds={moving} onClose={() => changeGroup(null)} />}</ModalPresence>
      <ModalPresence>{onboarding?.kind === 'hand_over' && <HandOverDialog devices={onboarding.devices} onClose={() => showOnboardingWindow(null)} />}</ModalPresence>
      <ModalPresence>{onboarding?.kind === 'date' && <HandOverDateDialog hostIds={onboarding.hostIds} onClose={() => showOnboardingWindow(null)} />}</ModalPresence>
      <ModalPresence>{onboarding?.kind === 'name' && <ChangeNameDialog hostId={onboarding.hostId} onClose={() => showOnboardingWindow(null)} />}</ModalPresence>
      <ModalPresence>{scripting && <RunScriptDialog key={scripting.hostIds.join()} {...scripting} onClose={() => askRunScript(null)} />}</ModalPresence>
      <ModalPresence>
      {secret && (
      <Modal open onClose={() => showSecret(null)}>
        <div className="flex flex-col gap-3">
          <ModalTitle>{secret.title}</ModalTitle>
          <ModalDescription>{secret.note}</ModalDescription>
          <code className="rounded-lg border border-border bg-hover p-3 font-mono text-[13px] break-all text-text-1 select-all">{secret.text}</code>
        </div>
        <ModalActions>
          <Button variant="outlined" size="sm" icon={<Copy />} onClick={() => navigator.clipboard.writeText(secret.text).then(() => toast('Copied.'))}>Copy</Button>
          <Button size="sm" onClick={() => showSecret(null)}>Done</Button>
        </ModalActions>
      </Modal>
      )}
      </ModalPresence>
    </>
  )
}
