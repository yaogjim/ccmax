import { useEffect, useState } from 'react'
import { SettingsPageHeader, SettingsSection } from '@/components/settings/SettingsSection'
import { Input } from '@/components/ui/Input'
import { Switch } from '@/components/ui/Switch'
import { useTranslation, type TranslationKey } from '../../i18n'
import {
  OPTIONAL_SETTINGS_TABS,
  isLockedSettingsTab,
  parseSkillMarketUrl,
  type OptionalSettingsTab,
  useSettingsNavigationStore,
} from '../../stores/settingsNavigationStore'

/** Optional menus that are still real Settings panes, in rail order. */
const MENU_TABS = OPTIONAL_SETTINGS_TABS.filter(
  (tab): tab is Exclude<OptionalSettingsTab, 'trace' | 'about'> =>
    tab !== 'trace' && !isLockedSettingsTab(tab),
)

const MENU_LABELS: Record<Exclude<OptionalSettingsTab, 'trace' | 'about'>, TranslationKey> = {
  h5Access: 'settings.tab.h5Access',
  terminal: 'settings.tab.terminal',
  adapters: 'settings.tab.adapters',
  pets: 'settings.tab.pets',
  diagnostics: 'settings.tab.diagnostics',
}

/**
 * The switch rows that are not panes: 调用轨迹 gates the session's
 * 对话 / 轨迹 switch, and 关于 is shown disabled because the pane is closed for
 * good. Both stay listed so the choice is legible instead of invisible.
 */
const TRAJECTORY_SWITCH = {
  label: 'settings.system.trajectoryLabel',
  description: 'settings.system.trajectoryToggleDescription',
} as const satisfies Record<string, TranslationKey>

const LOCKED_SWITCH = {
  label: 'settings.tab.about',
  description: 'settings.system.aboutLockedDescription',
} as const satisfies Record<string, TranslationKey>

export function SystemSettings() {
  const t = useTranslation()
  const preferences = useSettingsNavigationStore((s) => s.preferences)
  const skillMarket = useSettingsNavigationStore((s) => s.skillMarket)
  const saveError = useSettingsNavigationStore((s) => s.saveError)
  const setTabVisible = useSettingsNavigationStore((s) => s.setTabVisible)
  const setSkillMarketVisible = useSettingsNavigationStore((s) => s.setSkillMarketVisible)
  const setSkillMarketUrl = useSettingsNavigationStore((s) => s.setSkillMarketUrl)
  const [marketUrlDraft, setMarketUrlDraft] = useState(skillMarket.url)
  const [marketUrlError, setMarketUrlError] = useState<string | null>(null)

  useEffect(() => {
    setMarketUrlDraft(skillMarket.url)
  }, [skillMarket.url])

  const persistMarketUrl = () => {
    const parsed = parseSkillMarketUrl(marketUrlDraft)
    if (parsed === null) {
      setMarketUrlError('settings.system.marketUrlInvalid')
      return
    }
    setMarketUrlError(null)
    void setSkillMarketUrl(parsed)
  }

  return (
    <div className="w-full min-w-0 max-w-2xl">
      <SettingsPageHeader
        title={t('settings.system.title')}
        description={t('settings.system.description')}
      />
      <SettingsSection
        title={t('settings.system.menusTitle')}
        description={t('settings.system.menusDescription')}
      >
        <div className="divide-y divide-[var(--color-border-separator)] rounded-[var(--radius-xl)] border border-[var(--color-border)]">
          {MENU_TABS.map((tab) => (
            <div key={tab} className="px-4 py-3">
              <Switch
                label={t(MENU_LABELS[tab])}
                description={t('settings.system.menuToggleDescription', { menu: t(MENU_LABELS[tab]) })}
                checked={preferences[tab]}
                onChange={(checked) => {
                  void setTabVisible(tab, checked)
                }}
              />
            </div>
          ))}
          <div className="px-4 py-3">
            <Switch
              label={t(TRAJECTORY_SWITCH.label)}
              description={t(TRAJECTORY_SWITCH.description)}
              checked={preferences.trace}
              onChange={(checked) => {
                void setTabVisible('trace', checked)
              }}
            />
          </div>
          <div className="px-4 py-3">
            {/* Locked off: the pane is closed, so the switch is a label for the
                removal rather than a control. No onChange path exists. */}
            <Switch
              label={t(LOCKED_SWITCH.label)}
              description={t(LOCKED_SWITCH.description)}
              checked={false}
              disabled
              onChange={() => {}}
            />
          </div>
        </div>
      </SettingsSection>
      <SettingsSection
        title={t('settings.system.marketTitle')}
        description={t('settings.system.marketDescription')}
      >
        <div className="divide-y divide-[var(--color-border-separator)] rounded-[var(--radius-xl)] border border-[var(--color-border)]">
          <div className="px-4 py-3">
            <Switch
              label={t('sidebar.market')}
              description={t('settings.system.marketToggleDescription')}
              checked={skillMarket.visible}
              onChange={(checked) => {
                void setSkillMarketVisible(checked)
              }}
            />
          </div>
          <div className="px-4 py-3">
            <Input
              label={t('settings.system.marketUrl')}
              value={marketUrlDraft}
              onChange={(event) => {
                setMarketUrlDraft(event.target.value)
                if (marketUrlError) setMarketUrlError(null)
              }}
              onBlur={persistMarketUrl}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  persistMarketUrl()
                }
              }}
              placeholder={t('settings.system.marketUrlPlaceholder')}
              hint={t('settings.system.marketUrlHint')}
              error={marketUrlError ? t(marketUrlError as TranslationKey) : undefined}
              inputMode="url"
              autoComplete="url"
            />
          </div>
        </div>
        {saveError ? (
          <p className="mt-3 text-sm text-[var(--color-error)]" role="alert">
            {t(saveError as TranslationKey)}
          </p>
        ) : null}
      </SettingsSection>
    </div>
  )
}