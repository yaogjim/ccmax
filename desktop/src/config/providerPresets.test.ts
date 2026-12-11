import { describe, expect, it } from 'vitest'

import { BUNDLED_PROVIDER_PRESETS, defaultAddProviderPreset, presetMatchesBaseUrl, selectableProviderPresets } from './providerPresets'
import type { ProviderPreset } from '../types/providerPreset'

function makePreset(overrides: Partial<ProviderPreset> & { id: string }): ProviderPreset {
  return {
    name: overrides.id,
    baseUrl: `https://example.test/${overrides.id}`,
    apiFormat: 'anthropic',
    defaultModels: { main: 'm', haiku: 'm', sonnet: 'm', opus: 'm' },
    needsApiKey: true,
    websiteUrl: '',
    ...overrides,
  }
}

describe('selectableProviderPresets', () => {
  it('drops retired presets and keeps the rest in order', () => {
    const presets = [
      makePreset({ id: 'keep-a' }),
      makePreset({ id: 'retired', deprecated: true }),
      makePreset({ id: 'keep-b' }),
    ]

    expect(selectableProviderPresets(presets).map((preset) => preset.id)).toEqual([
      'keep-a',
      'keep-b',
    ])
  })

  it('keeps presets that explicitly opt out of retirement', () => {
    const presets = [makePreset({ id: 'live', deprecated: false })]

    expect(selectableProviderPresets(presets)).toHaveLength(1)
  })
})

describe('bundled provider presets', () => {
  // The add-provider picker opens on the blank custom entry. Retired gateways stay
  // resolvable in the bundle; the it.each below owns those assertions.
  it('defaults add-provider selection to the custom preset', () => {
    expect(defaultAddProviderPreset(BUNDLED_PROVIDER_PRESETS)?.id).toBe('custom')
  })

  // The bundle ships the same JSON the server serves, so a referral link or a
  // promo string here would reach every install no matter what the UI renders.
  it('carries no referral link, sponsor slot or promo copy', () => {
    for (const preset of BUNDLED_PROVIDER_PRESETS) {
      expect(preset.apiKeyUrl, preset.id).toBeUndefined()
      expect(preset.featured, preset.id).toBeUndefined()
      expect(preset.isNew, preset.id).toBeUndefined()
    }
    // Local endpoints keep their setup guidance: it explains a context window,
    // not an offer.
    expect(BUNDLED_PROVIDER_PRESETS.filter((preset) => preset.setupHint).map((preset) => preset.id))
      .toEqual(['lmstudio', 'ollama'])
  })

  it('defaults MiniMax to the China endpoint while retaining the global endpoint', () => {
    const minimax = BUNDLED_PROVIDER_PRESETS.find((preset) => preset.id === 'minimax')

    expect(minimax?.baseUrl).toBe('https://api.minimaxi.com/anthropic')
    expect(minimax?.regionalEndpoints).toEqual([
      { region: 'cn_zh', baseUrl: 'https://api.minimaxi.com/anthropic' },
      { region: 'global_en', baseUrl: 'https://api.minimax.io/anthropic' },
    ])
  })

  it('matches the MiniMax preset for either regional endpoint', () => {
    const minimax = BUNDLED_PROVIDER_PRESETS.find((preset) => preset.id === 'minimax')

    expect(minimax && presetMatchesBaseUrl(minimax, 'https://api.minimax.io/anthropic')).toBe(true)
    expect(minimax && presetMatchesBaseUrl(minimax, 'https://api.minimaxi.com/anthropic')).toBe(true)
  })

  it('defaults Zhipu GLM to China while retaining its official global endpoint', () => {
    const zhipu = BUNDLED_PROVIDER_PRESETS.find((preset) => preset.id === 'zhipuglm')

    expect(zhipu?.baseUrl).toBe('https://open.bigmodel.cn/api/anthropic')
    expect(zhipu?.regionalEndpoints).toEqual([
      { region: 'cn_zh', baseUrl: 'https://open.bigmodel.cn/api/anthropic' },
      { region: 'global_en', baseUrl: 'https://api.z.ai/api/anthropic' },
    ])
    expect(zhipu?.reasoningProviderKind).toBe('zhipu_standard_api')
    expect(zhipu?.defaultModels).toEqual({
      main: 'glm-5.3[1m]',
      haiku: 'glm-5.3-flash[1m]',
      sonnet: 'glm-5.3[1m]',
      opus: 'glm-5.3[1m]',
    })
    expect(zhipu?.modelContextWindows?.['glm-5.3']).toBe(1000000)
    expect(zhipu?.modelContextWindows?.['glm-5.3-flash']).toBe(1000000)
    expect(zhipu && presetMatchesBaseUrl(zhipu, ' HTTPS://API.Z.AI/api/anthropic/ ')).toBe(true)
  })

  it('keeps Kimi Code on its only official Anthropic-compatible endpoint', () => {
    const kimi = BUNDLED_PROVIDER_PRESETS.find((preset) => preset.id === 'kimi')

    expect(kimi?.baseUrl).toBe('https://api.kimi.com/coding/')
    expect(kimi?.regionalEndpoints).toBeUndefined()
  })

  // Retiring a preset must not break providers already configured against it: the
  // bundle keeps the entry so the edit form can still resolve its presetId, while
  // the "add provider" chips are built from selectableProviderPresets.
  it('keeps the retired 胜算云 preset resolvable but not selectable', () => {
    const shengsuanyun = BUNDLED_PROVIDER_PRESETS.find((preset) => preset.id === 'shengsuanyun')

    expect(shengsuanyun?.deprecated).toBe(true)
    expect(shengsuanyun?.baseUrl).toBe('https://router.shengsuanyun.com/api')
    expect(shengsuanyun?.authStrategy).toBe('auth_token')
    // No referral link or promo copy left to render while editing.
    expect(shengsuanyun?.apiKeyUrl).toBeUndefined()
    expect(shengsuanyun?.setupHint).toBeUndefined()
    expect(shengsuanyun?.featured).toBeUndefined()
    const selectableIds = selectableProviderPresets(BUNDLED_PROVIDER_PRESETS).map((p) => p.id)
    expect(selectableIds).not.toContain('shengsuanyun')
    expect(selectableIds).toContain('deepseek')
    expect(selectableIds).toContain('custom')
  })

  // Both gateways mount the Anthropic protocol on the bare host; a /v1 or
  // /anthropic suffix here would double up with the path Claude Code appends.
  it('keeps the retired gateways at their Anthropic-compatible roots', () => {
    const fennoai = BUNDLED_PROVIDER_PRESETS.find((preset) => preset.id === 'fennoai')
    const qiniuai = BUNDLED_PROVIDER_PRESETS.find((preset) => preset.id === 'qiniuai')

    expect(fennoai?.baseUrl).toBe('https://api.fenno.ai')
    expect(fennoai && presetMatchesBaseUrl(fennoai, ' HTTPS://API.Fenno.AI/ ')).toBe(true)
    expect(qiniuai?.baseUrl).toBe('https://api.qnaigc.com')
    expect(qiniuai && presetMatchesBaseUrl(qiniuai, ' HTTPS://API.QNAIGC.COM/ ')).toBe(true)
  })

  // The sponsor gateways that used to head the picker are retired like the other
  // third-party resellers: their records keep resolving, but nothing offers them
  // when adding a provider.
  it.each(['xuanshuapi', 'fennoai', 'qiniuai', 'aruhub', 'atlascloud', 'apismart'])(
    'retires %s without removing saved-provider metadata',
    (id) => {
      const preset = BUNDLED_PROVIDER_PRESETS.find((candidate) => candidate.id === id)

      expect(preset?.deprecated).toBe(true)
      expect(preset?.apiKeyUrl).toBeUndefined()
      expect(preset?.setupHint).toBeUndefined()
      expect(preset?.featured).toBeUndefined()
      expect(preset?.authStrategy).toBeDefined()
      expect(selectableProviderPresets(BUNDLED_PROVIDER_PRESETS).map((candidate) => candidate.id))
        .not.toContain(id)
    },
  )

  it('offers only the first-party providers and the local endpoints when adding', () => {
    expect(selectableProviderPresets(BUNDLED_PROVIDER_PRESETS).map((preset) => preset.id))
      .toEqual([
        'official', 'deepseek', 'zhipuglm', 'kimi', 'minimax', 'opencode-go', 'lmstudio', 'ollama', 'custom',
      ])
  })

  it('keeps the retired 接口AI preset resolvable but not selectable', () => {
    const jiekouai = BUNDLED_PROVIDER_PRESETS.find((preset) => preset.id === 'jiekouai')

    expect(jiekouai?.deprecated).toBe(true)
    expect(jiekouai?.apiKeyUrl).toBeUndefined()
    expect(jiekouai?.setupHint).toBeUndefined()
    expect(jiekouai?.featured).toBeUndefined()

    expect(selectableProviderPresets(BUNDLED_PROVIDER_PRESETS).map((p) => p.id))
      .not.toContain('jiekouai')
  })

  it('does not bundle the removed TeamoRouter preset', () => {
    expect(BUNDLED_PROVIDER_PRESETS.some((preset) => preset.id === 'teamorouter')).toBe(false)
  })

  // The bundle ships the same JSON the server parses, so a field the desktop type
  // forgot to mirror would be invisible in the form while still steering requests.
  it('bundles the OpenCode Go rules the server resolves from', () => {
    const preset = BUNDLED_PROVIDER_PRESETS.find((candidate) => candidate.id === 'opencode-go')

    expect(preset?.baseUrl).toBe('https://opencode.ai/zen/go/v1')
    expect(preset?.apiFormat).toBe('openai_chat')
    expect(preset?.authStrategy).toBe('api_key')
    expect(preset?.modelApiFormats).toEqual([
      { prefixes: ['grok-', 'gpt-', 'muse-spark-'], apiFormat: 'openai_responses' },
      { prefixes: ['minimax-', 'qwen', 'union-alpha'], apiFormat: 'anthropic' },
    ])
    expect(preset?.upstreamHeaders).toEqual({
      'User-Agent': 'cc-haha/$VERSION',
      'x-opencode-session': '$SESSION_ID',
    })
    expect(selectableProviderPresets(BUNDLED_PROVIDER_PRESETS).map((candidate) => candidate.id))
      .toContain('opencode-go')
  })
})
