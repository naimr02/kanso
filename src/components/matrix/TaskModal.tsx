// The dialog around TaskForm. Give it a `key` per task, so another task is a new form.

import { useRef, type ComponentProps } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { TaskForm } from './TaskForm'

type TaskModalProps = Omit<ComponentProps<typeof TaskForm>, 'titleRef' | 'onCancel'> & {
  onClose: () => void
}

export function TaskModal({ onClose, ...form }: TaskModalProps) {
  const titleRef = useRef<HTMLInputElement>(null)
  return (
    <Dialog
      title={form.task ? 'Edit task' : 'New task'}
      onClose={onClose}
      initialFocus={titleRef}
      className="max-w-[600px]"
    >
      <TaskForm {...form} titleRef={titleRef} onCancel={onClose} />
    </Dialog>
  )
}
