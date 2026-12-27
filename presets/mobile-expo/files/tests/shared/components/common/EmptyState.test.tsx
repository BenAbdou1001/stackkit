import { render, screen } from '@testing-library/react-native'
import { EmptyState } from '@/shared/components/common/EmptyState'

describe('EmptyState', () => {
  it('shows the title and description', async () => {
    await render(<EmptyState title="Nothing" description="Not yet" />)

    expect(screen.getByText('Nothing')).toBeTruthy()
    expect(screen.getByText('Not yet')).toBeTruthy()
  })
})
