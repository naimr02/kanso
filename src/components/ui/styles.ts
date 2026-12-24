// Class names shared by plain HTML controls

const button =
  'inline-flex items-center justify-center gap-1.5 min-h-9 pointer-coarse:min-h-11 px-3.5 rounded-lg text-[13px] font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed'

export const primaryButton = `${button} bg-white text-canvas hover:bg-zinc-200`
export const secondaryButton = `${button} border border-control text-ink hover:bg-raised`
export const ghostButton = `${button} text-muted hover:text-ink hover:bg-raised`
export const dangerButton = `${button} bg-rose-700 text-white hover:bg-rose-800`
export const quietDangerButton = `${button} text-danger hover:bg-rose-500/15`

export const iconButton =
  'inline-flex items-center justify-center shrink-0 size-8 pointer-coarse:size-11 rounded-lg text-muted hover:text-ink hover:bg-raised transition-colors'

export const textField =
  'w-full min-h-9 pointer-coarse:min-h-11 bg-canvas border border-control rounded-lg px-3 py-1.5 text-[13px] pointer-coarse:text-base text-ink placeholder:text-muted'

export const fieldLabel = 'block mb-1.5 text-xs font-medium text-muted'

export const errorText = 'text-xs text-danger'

/** A short message at the bottom of the screen, and the button in it. */
export const messageCard =
  'pointer-events-auto flex items-center gap-2 max-w-md mt-2 pl-4 pr-1.5 py-1.5 bg-raised border border-control rounded-lg shadow-2xl text-[13px] animate-appear'
export const messageAction =
  'min-h-8 pointer-coarse:min-h-11 px-2.5 rounded-md font-semibold underline underline-offset-2 hover:bg-line-strong'
