import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom'

import { AboutSettings } from './AboutSettings'
import { useSettingsStore } from '../../stores/settingsStore'
import { useUpdateStore } from '../../stores/updateStore'
import type { UpdateProxySettings } from '../../types/settings'

const getVersionMock = vi.fn()

vi.mock('../../lib/desktopHost', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/desktopHost')>()
  return {
    ...actual,
    getDesktopHost: () => ({
      ...actual.getDesktopHost(),
      app: {
        ...actual.getDesktopHost().app,
        getVersion: getVersionMock,
      },
    }),
  }
})

describe('AboutSettings product identity', () => {
  beforeEach(() => {
    getVersionMock.mockReset()
    getVersionMock.mockResolvedValue('0.5.3')
    useSettingsStore.setState({ locale: 'en' })
    useUpdateStore.setState({
      status: 'idle',
      availableVersion: null,
      releaseNotes: null,
      progressPercent: 0,
      downloadedBytes: 0,
      totalBytes: null,
      error: null,
      checkedAt: null,
      checkForUpdates: vi.fn(),
      installUpdate: vi.fn(),
      initialize: vi.fn(),
    })
  })

  it('renders the app name, version and update card without legacy author or social entries', async () => {
    render(<AboutSettings />)

    expect(screen.getByRole('heading', { name: 'About' })).toBeInTheDocument()
    expect(screen.getByText('ccmax')).toBeInTheDocument()
    expect(screen.getByText('App Updates')).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText('Version 0.5.3')).toBeInTheDocument()
    })

    expect(screen.queryByText('程序员阿江-Relakkes')).not.toBeInTheDocument()
    expect(screen.queryByText('NanmiCoder')).not.toBeInTheDocument()
    expect(screen.queryByText('Bilibili')).not.toBeInTheDocument()
    expect(screen.queryByText('Douyin')).not.toBeInTheDocument()
    expect(screen.queryByText('Xiaohongshu')).not.toBeInTheDocument()
    expect(screen.queryByText('Social Media')).not.toBeInTheDocument()
    expect(screen.queryByText('Author')).not.toBeInTheDocument()
  })

  // The repository, release-notes and feedback rows were removed from this
  // panel. A test that only asserted the surviving copy would not notice them
  // being wired back in, so assert their absence directly.
  it('keeps the removed repository, release-notes and feedback entries out', async () => {
    render(<AboutSettings />)

    await waitFor(() => {
      expect(screen.getByText('App Updates')).toBeInTheDocument()
    })

    expect(screen.queryByText('yaogjim/ccmax')).not.toBeInTheDocument()
    expect(screen.queryByText('Release Notes')).not.toBeInTheDocument()
    expect(screen.queryByText('Report an Issue')).not.toBeInTheDocument()
    expect(screen.queryByText('If this project helps you, consider giving it a Star')).not.toBeInTheDocument()
    expect(screen.queryByText('Open a GitHub Issue for bugs or usage questions')).not.toBeInTheDocument()
    // The upstream cc-haha WeCom group entry is part of the removed social
    // section and must not come back with a later upstream merge.
    expect(screen.queryByText('Join the cc-haha group')).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'cc-haha WeCom user group QR code' })).not.toBeInTheDocument()
  })
})

/**
 * The update card lives inside 关于, and 关于 is closed for good: the rail never
 * opens it and its System switch is disabled. These render the pane directly so
 * the card keeps its coverage — it is the app's only manual update check.
 */
describe('AboutSettings update card', () => {
  beforeEach(() => {
    cleanup()
    getVersionMock.mockReset()
    getVersionMock.mockResolvedValue('0.5.3')
    useSettingsStore.setState({
      locale: 'en',
      updateProxy: { mode: 'system', url: '' },
      setUpdateProxy: vi.fn().mockImplementation(async (next: UpdateProxySettings) => {
        useSettingsStore.setState({ updateProxy: next })
      }),
    })
    useUpdateStore.setState({
      status: 'available',
      availableVersion: '0.1.5',
      releaseNotes: '# Claude Code Haha v0.1.5\n\n- Fixed updater rendering\n- Added markdown support',
      progressPercent: 0,
      downloadedBytes: 0,
      totalBytes: null,
      error: null,
      checkedAt: null,
      shouldPrompt: true,
      initialize: vi.fn().mockResolvedValue(undefined),
      checkForUpdates: vi.fn().mockResolvedValue(null),
      installUpdate: vi.fn().mockResolvedValue(undefined),
      dismissPrompt: vi.fn(),
    })
  })

  it('renders release notes with markdown formatting', async () => {
    render(<AboutSettings />)

    expect(await screen.findByRole('heading', { name: 'Claude Code Haha v0.1.5' })).toBeInTheDocument()
    expect(screen.getByText('Fixed updater rendering')).toBeInTheDocument()
    expect(screen.getByText('Added markdown support')).toBeInTheDocument()
  })

  it('does not show a fake fallback app version when the version IPC fails', async () => {
    getVersionMock.mockRejectedValue(new Error('version IPC failed'))
    useUpdateStore.setState({
      status: 'up-to-date',
      availableVersion: null,
      releaseNotes: null,
      checkedAt: Date.now(),
      shouldPrompt: false,
    })

    render(<AboutSettings />)

    expect(await screen.findByText('Unknown')).toBeInTheDocument()
    expect(screen.queryByText('0.1.0')).not.toBeInTheDocument()
  })

  it('shows downloaded bytes instead of a fake zero percent when total size is unknown', async () => {
    useUpdateStore.setState({
      status: 'downloading',
      availableVersion: '0.1.5',
      releaseNotes: '# Claude Code Haha v0.1.5',
      progressPercent: 0,
      downloadedBytes: 1536,
      totalBytes: null,
    })

    render(<AboutSettings />)

    expect(await screen.findByText('Downloading update... 1.5 KB downloaded')).toBeInTheDocument()
    expect(screen.queryByText('Downloading update... 0%')).not.toBeInTheDocument()
  })

  it('saves a manual update proxy from the advanced update controls', async () => {
    render(<AboutSettings />)

    fireEvent.click(screen.getByRole('button', { name: /Advanced update proxy/i }))
    expect(screen.getByRole('radio', { name: /System proxy/i })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText('This only affects app update checks and downloads.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: /Manual proxy/i }))
    const proxyInput = screen.getByLabelText('Proxy URL')
    const saveButton = screen.getByRole('button', { name: 'Save' })

    expect(screen.getByText('Enter a proxy URL.')).toBeInTheDocument()
    expect(saveButton).toBeDisabled()

    fireEvent.change(proxyInput, { target: { value: 'socks5://127.0.0.1:7890' } })
    expect(screen.getByText('Enter an HTTP or HTTPS proxy URL.')).toBeInTheDocument()
    expect(saveButton).toBeDisabled()

    fireEvent.change(proxyInput, { target: { value: '  http://127.0.0.1:7890  ' } })

    await act(async () => {
      fireEvent.click(saveButton)
    })

    expect(useSettingsStore.getState().setUpdateProxy).toHaveBeenCalledWith({
      mode: 'manual',
      url: 'http://127.0.0.1:7890',
    })
  })

  it('can switch update proxy settings back to system mode', async () => {
    useSettingsStore.setState({ updateProxy: { mode: 'manual', url: 'http://127.0.0.1:7890' } })
    render(<AboutSettings />)

    fireEvent.click(screen.getByRole('button', { name: /Advanced update proxy/i }))
    expect(screen.getByRole('radio', { name: /Manual proxy/i })).toHaveAttribute('aria-checked', 'true')

    fireEvent.click(screen.getByRole('radio', { name: /System proxy/i }))
    const saveButton = screen.getByRole('button', { name: 'Save' })

    await act(async () => {
      fireEvent.click(saveButton)
    })

    expect(useSettingsStore.getState().setUpdateProxy).toHaveBeenCalledWith({
      mode: 'system',
      url: 'http://127.0.0.1:7890',
    })
  })
})
