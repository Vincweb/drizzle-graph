/**
 * The Drizzle mark, from drizzle-team/drizzle-orm (misc/readme/logo-github-sq-dark.svg).
 * The viewBox is the mark's own bounding box, so `className` only has to set a height.
 */
export const Logo = ({ className }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 63.94 34.25"
    fill="#C5F74F"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <g transform="translate(-13.03 -12.68)">
      <rect
        width="5.41766"
        height="22.979"
        transform="matrix(0.873028 0.48767 -0.497212 0.867629 24.459 24.3583)"
      />
      <rect
        width="5.41766"
        height="22.979"
        transform="matrix(0.873028 0.48767 -0.497212 0.867629 43.2793 12.6755)"
      />
      <rect
        width="5.41766"
        height="22.979"
        transform="matrix(0.873028 0.48767 -0.497212 0.867629 72.2383 12.676)"
      />
      <rect
        width="5.41766"
        height="22.979"
        transform="matrix(0.873028 0.48767 -0.497212 0.867629 53.4121 24.3583)"
      />
    </g>
  </svg>
)

/**
 * The mark on a dark chip. Its lime is drawn for a dark ground and all but disappears on a white
 * one, so it brings its own: the same in both themes, like an app icon.
 */
export const LogoMark = ({ large = false }: { large?: boolean }) => (
  <span
    className={
      large
        ? 'inline-grid size-14 place-items-center rounded-2xl bg-[#111318]'
        : 'inline-grid size-7 flex-none place-items-center rounded-lg bg-[#111318]'
    }
  >
    <Logo className={large ? 'h-5' : 'h-2.5'} />
  </span>
)
