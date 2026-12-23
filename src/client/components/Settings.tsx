import type { ReactNode } from 'react'
import { cx } from '../cx'
import { setLang, useLang, useT } from '../i18n'
import { LANGS, THEMES, type Theme } from '../settings'
import { setTheme, useTheme } from '../theme'

const THEME_ICON: Record<Theme, ReactNode> = {
  system: (
    <>
      <rect x="2" y="3" width="12" height="8" rx="1.5" />
      <path d="M5.5 13.5h5M8 11v2.5" />
    </>
  ),
  light: (
    <>
      <circle cx="8" cy="8" r="2.75" />
      <path d="M8 1.5v1.3M8 13.2v1.3M3.4 3.4l.9.9M11.7 11.7l.9.9M1.5 8h1.3M13.2 8h1.3M3.4 12.6l.9-.9M11.7 4.3l.9-.9" />
    </>
  ),
  dark: <path d="M13.4 9.7A5.6 5.6 0 0 1 6.3 2.6a5.6 5.6 0 1 0 7.1 7.1Z" />,
}

/** A few choices side by side, the one in force filled in. */
const Switch = <T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; name: string; content: ReactNode }[]
  value: T
  onChange: (value: T) => void
}) => (
  <span
    role="group"
    aria-label={label}
    className="flex flex-none rounded-[7px] border border-line bg-bg p-0.5"
  >
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={option.value === value}
        aria-label={option.name}
        title={option.name}
        onClick={() => onChange(option.value)}
        className={cx(
          'grid h-5 min-w-6 cursor-pointer place-items-center rounded-[5px] border-0 px-1.5 text-[11px] font-medium',
          option.value === value
            ? 'bg-line text-text'
            : 'bg-transparent text-muted hover:text-text',
        )}
      >
        {option.content}
      </button>
    ))}
  </span>
)

/** Each language under its own name, whichever one the page is in. */
const LANG_NAME = { en: 'English', fr: 'Français' }

/** The page's two settings, theme and language, both remembered in this browser. */
export const Settings = ({ className }: { className?: string }) => {
  const t = useT()
  const theme = useTheme()
  const lang = useLang()
  return (
    <span className={cx('flex flex-none items-center gap-2', className)}>
      <Switch
        label={t.settings.theme}
        value={theme}
        onChange={setTheme}
        options={THEMES.map((value) => ({
          value,
          name: t.settings.themes[value],
          content: (
            <svg
              viewBox="0 0 16 16"
              className="size-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {THEME_ICON[value]}
            </svg>
          ),
        }))}
      />
      <Switch
        label={t.settings.language}
        value={lang}
        onChange={setLang}
        options={LANGS.map((value) => ({
          value,
          name: LANG_NAME[value],
          content: value.toUpperCase(),
        }))}
      />
    </span>
  )
}
