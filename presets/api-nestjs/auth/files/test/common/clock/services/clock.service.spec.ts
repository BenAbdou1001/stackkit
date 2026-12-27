import { ClockService } from '@common/clock/services/clock.service';

describe('ClockService', () => {
    it('reads the system clock', () => {
        vi.useFakeTimers({ now: new Date('2026-12-02T10:00:00Z') });
        expect(new ClockService().now().toISOString()).toBe('2026-12-02T10:00:00.000Z');
        vi.useRealTimers();
    });
});
