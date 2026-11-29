import { MemoryRouter } from 'react-router'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import HomePage from './HomePage'
import i18n from '../i18n/index.ts'

describe('HomePage', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('shows the home and event creation flow in Japanese', async () => {
    await i18n.changeLanguage('ja')

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('region', { name: '世界時計' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '都市を追加' })).toBeInTheDocument()
    expect(screen.getByLabelText('イベント名')).toBeInTheDocument()
    expect(screen.getByText('選択日時')).toBeInTheDocument()
    expect(document.title).toBe('CrossTimely | グローバル日程調整ツール')
  })

  it('shows the World Clock and keeps the event form without showing AppIntro', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('region', { name: 'World Clock' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Plan an event' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Selected times' })).toBeInTheDocument()
    expect(screen.getByText(/No times selected yet/)).toBeInTheDocument()
    expect(screen.queryByText('Simple schedule coordination')).not.toBeInTheDocument()
    expect(document.title).toBe('CrossTimely | Schedule across time zones')
  })

  it('shows and consumes a navigation notice', () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/', state: { notice: 'Event deleted successfully.' } }]}>
        <HomePage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('status')).toHaveTextContent('Event deleted successfully.')
  })

  it('passes selected World Clock candidates to the event form', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )

    const firstTimeCell = within(screen.getAllByRole('row')[0]).getAllByRole('cell')[1]
    fireEvent.click(firstTimeCell)
    fireEvent.click(screen.getByRole('button', { name: 'Add this time' }))

    expect(screen.getByRole('region', { name: 'Selected times' })).toBeInTheDocument()
    expect(screen.queryByText('Event Date & Time Options')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add date and time option' })).not.toBeInTheDocument()
  })
})
