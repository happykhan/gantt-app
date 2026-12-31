import { useRef, useLayoutEffect } from 'react'

export function Modal({ title, close, children, wide, side }) {
  const dialog = useRef()
  useLayoutEffect(() => {
    const el = dialog.current
    const origin = document.activeElement
    const workspace = document.querySelector('.plan .workspace')
    function position() {
      const top = Math.max(0, Math.min(window.innerHeight * 0.35, workspace.getBoundingClientRect().top))
      el.style.setProperty('--panel-top', top + 'px')
    }
    if (side && workspace) {
      position()
      window.addEventListener('resize', position)
      window.addEventListener('scroll', position)
    }
    el.showModal()
    el.querySelector('input[name=name],input[name=title]')?.focus()
    return () => {
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position)
      el.close()
      if (origin?.isConnected) origin.focus({ preventScroll: true })
    }
  }, [title, side])
  return (
    <dialog
      className={wide ? 'wide' : side ? 'inspector' : ''}
      ref={dialog}
      aria-labelledby="modalTitle"
      onCancel={close}
    >
      <header>
        <h2 id="modalTitle">{title}</h2>
        <button onClick={close}>Close</button>
      </header>
      {children}
    </dialog>
  )
}
