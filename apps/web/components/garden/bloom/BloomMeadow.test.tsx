import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildSampleEntries } from '@/lib/garden/bloom/sample-entries';

import { entry } from '@/test/fixtures/entry';
import {
  mockPush,
  mockRefreshEntries,
  mockSoftDelete,
  mockToggleFavourite,
  renderMeadow,
  resetMeadowMocks,
} from '@/test/render-meadow';

// CometVisual drives an rAF loop; test/setup.ts stubs requestAnimationFrame to call back
// synchronously, which recurses infinitely if the real component mounts under test.
vi.mock('@/components/garden/bloom/shooting-star-visual', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/garden/bloom/shooting-star-visual')>();
  return {
    ...actual,
    CometVisual: () => <div data-testid="comet-visual" />,
    ShootingStar: () => <div data-testid="shooting-star" />,
  };
});

vi.mock('@/components/garden/bloom/FireworksCanvas', () => ({
  FireworksCanvas: () => <div data-testid="fireworks" />,
}));

describe('BloomMeadow', () => {
  beforeEach(() => {
    resetMeadowMocks();
  });

  describe('render & chrome', () => {
    it('shows preview empty-state copy', () => {
      renderMeadow({ preview: true, entries: [] });
      expect(screen.getByText('Bloom')).toBeInTheDocument();
      expect(screen.getByText('sky & weather preview')).toBeInTheDocument();
    });

    it('shows memory count and explore hint when entries exist', () => {
      const entries = buildSampleEntries().slice(0, 3);
      renderMeadow({ preview: true, entries });
      expect(screen.getByText(/3 memories/)).toBeInTheDocument();
      expect(screen.getByText('drag to explore · tap a flower to open')).toBeInTheDocument();
    });

    it('renders timeline month abbreviations', () => {
      renderMeadow({
        preview: true,
        entries: [
          entry({ id: 'jan', createdAt: new Date(2026, 0, 5) }),
          entry({ id: 'mar', createdAt: new Date(2026, 2, 1) }),
        ],
      });
      expect(screen.getByText("Jan '26")).toBeInTheDocument();
      expect(screen.getByText('Mar')).toBeInTheDocument();
    });
  });

  describe('birthday night (live mode)', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.restoreAllMocks();
      vi.useRealTimers();
    });

    it('shows fireworks and exactly one star after three seconds on the default birthday', () => {
      vi.setSystemTime(new Date(2026, 11, 1, 21));
      renderMeadow({ live: true, birthday: '12-01', specialStar: true, liveSceneEffects: ['shootingStars'] });

      expect(screen.queryByTestId('fireworks')).not.toBeNull();
      act(() => vi.advanceTimersByTime(2999));
      expect(screen.queryByTestId('shooting-star')).toBeNull();
      act(() => vi.advanceTimersByTime(1));
      expect(screen.getAllByTestId('shooting-star')).toHaveLength(1);
      act(() => vi.advanceTimersByTime(40_000));
      expect(screen.queryByTestId('fireworks')).toBeNull();
      expect(screen.queryByTestId('shooting-star')).toBeNull();
    });

    it('cancels a hidden session and replays the celebration on the saved birthday', () => {
      vi.setSystemTime(new Date(2026, 6, 15, 23));
      const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
      renderMeadow({ live: true, birthday: '1990-07-15' });

      act(() => vi.advanceTimersByTime(2000));
      visibility.mockReturnValue('hidden');
      fireEvent(document, new Event('visibilitychange'));
      act(() => vi.advanceTimersByTime(5000));
      expect(screen.queryByTestId('fireworks')).toBeNull();
      expect(screen.queryByTestId('shooting-star')).toBeNull();

      visibility.mockReturnValue('visible');
      fireEvent(document, new Event('visibilitychange'));
      expect(screen.queryByTestId('fireworks')).not.toBeNull();
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.getAllByTestId('shooting-star')).toHaveLength(1);

      visibility.mockReturnValue('hidden');
      fireEvent(document, new Event('visibilitychange'));
      visibility.mockReturnValue('visible');
      fireEvent(document, new Event('visibilitychange'));
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.getAllByTestId('shooting-star')).toHaveLength(1);
    });

    it.each([
      ['daytime on the birthday', new Date(2026, 11, 1, 12), '12-01'],
      ['dusk on the birthday', new Date(2026, 11, 1, 19), '12-01'],
      ['December 1 with a different saved birthday', new Date(2026, 11, 1, 21), '1990-07-15'],
      ['the former January fallback', new Date(2027, 0, 1, 21), '12-01'],
    ])('skips the birthday celebration during %s', (_, date, birthday) => {
      vi.setSystemTime(date);
      renderMeadow({ live: true, birthday });
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.queryByTestId('fireworks')).toBeNull();
      expect(screen.queryByTestId('shooting-star')).toBeNull();
    });
  });

  describe('comet event (live mode)', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('does not render the comet during daytime hours even when a comet event is active', () => {
      vi.setSystemTime(new Date(2026, 5, 14, 12, 0, 0));
      renderMeadow({ live: true, liveSceneEffects: ['cometArc'] });
      expect(screen.queryByTestId('comet-visual')).not.toBeInTheDocument();
    });

    it('still renders the comet at night when a comet event is active', () => {
      vi.setSystemTime(new Date(2026, 5, 14, 23, 0, 0));
      renderMeadow({ live: true, liveSceneEffects: ['cometArc'] });
      expect(screen.getByTestId('comet-visual')).toBeInTheDocument();
    });
  });

  describe('meteor shower (live mode)', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('does not render meteors during daytime hours even when a shower is active', () => {
      vi.setSystemTime(new Date(2026, 7, 12, 12, 0, 0));
      renderMeadow({ live: true, liveSceneEffects: ['shootingStars'] });
      expect(screen.queryByTestId('shooting-star')).not.toBeInTheDocument();
    });

    it('renders meteors at night when a shower is active', () => {
      vi.setSystemTime(new Date(2026, 7, 12, 23, 0, 0));
      renderMeadow({ live: true, liveSceneEffects: ['shootingStars'] });
      expect(screen.getAllByTestId('shooting-star').length).toBeGreaterThan(0);
    });
  });

  describe('Santa on Christmas Eve (live mode)', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    const openAt = (now: Date) => {
      vi.setSystemTime(now);
      renderMeadow({ live: true });
      act(() => void vi.advanceTimersByTime(1_500));
    };

    it('flies as soon as the garden opens after 8pm, then comes back', () => {
      openAt(new Date(2026, 11, 24, 21, 0, 0));
      expect(screen.getByTestId('santa-flight')).toBeInTheDocument();
      act(() => void vi.advanceTimersByTime(60_000));
      expect(screen.queryByTestId('santa-flight')).not.toBeInTheDocument();
      let returned = false;
      for (let i = 0; i < 25 && !returned; i++) {
        act(() => void vi.advanceTimersByTime(10_000));
        returned = screen.queryByTestId('santa-flight') !== null;
      }
      expect(returned).toBe(true);
    });

    it('brings moonlit snow with him, and only that night', () => {
      openAt(new Date(2026, 11, 24, 21, 0, 0));
      expect(document.querySelector('path[fill="#4b5b88"]')).toBeInTheDocument();
      cleanup();
      openAt(new Date(2026, 11, 25, 21, 0, 0));
      expect(document.querySelector('path[fill="#4b5b88"]')).not.toBeInTheDocument();
    });

    it('sets off when the clock reaches 8pm in an already-open garden', () => {
      openAt(new Date(2026, 11, 24, 19, 58, 30));
      expect(screen.queryByTestId('santa-flight')).not.toBeInTheDocument();
      act(() => void vi.advanceTimersByTime(120_000));
      act(() => void vi.advanceTimersByTime(1_500));
      expect(screen.getByTestId('santa-flight')).toBeInTheDocument();
    });

    it('stays away on Christmas night', () => {
      openAt(new Date(2026, 11, 25, 21, 0, 0));
      expect(screen.queryByTestId('santa-flight')).not.toBeInTheDocument();
    });
  });

  describe('live event label', () => {
    const aug12 = [
      {
        id: 'meteor-PER-2026',
        type: 'meteorShower' as const,
        date: '2026-08-12',
        title: 'Perseids peak',
        subtitle: '~100/hr at peak',
        rarity: 'rare' as const,
      },
      {
        id: 'newMoon-2026-08-12',
        type: 'newMoon' as const,
        date: '2026-08-12',
        title: 'New Moon',
        rarity: 'common' as const,
      },
      {
        id: 'solarEclipse-2026-08-12',
        type: 'solarEclipse' as const,
        date: '2026-08-12',
        title: 'Solar Eclipse',
        rarity: 'epic' as const,
      },
    ];

    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('names Perseids at night even when a rarer daytime eclipse shares the date', () => {
      vi.setSystemTime(new Date(2026, 7, 12, 23, 0, 0));
      renderMeadow({ live: true, liveEvents: aug12 });
      expect(screen.getByText('Perseids peak')).toBeInTheDocument();
      expect(screen.queryByText('Solar Eclipse')).not.toBeInTheDocument();
    });

    it('names the solar eclipse during the day', () => {
      vi.setSystemTime(new Date(2026, 7, 12, 12, 0, 0));
      renderMeadow({ live: true, liveEvents: aug12 });
      expect(screen.getByText('Solar Eclipse')).toBeInTheDocument();
      expect(screen.queryByText('Perseids peak')).not.toBeInTheDocument();
    });
  });

  describe('meadow drag', () => {
    it('captures the pointer on drag start so a release outside the scroller still ends the drag', () => {
      const { container } = renderMeadow({ preview: true, entries: [] });
      const scroller = container.querySelector('.bj-scroll') as HTMLDivElement;
      const capture = vi.fn();
      scroller.setPointerCapture = capture;

      const event = new Event('pointerdown', { bubbles: true, cancelable: true });
      Object.assign(event, { pointerType: 'mouse', button: 0, clientX: 120, pointerId: 3 });
      fireEvent(scroller, event);

      expect(capture).toHaveBeenCalledWith(3);
    });

    it('does not capture a pointer that starts on a flower', () => {
      const e = entry({ id: 'clickable-flower', title: 'Clickable flower' });
      const { container } = renderMeadow({ preview: true, entries: [e] });
      const scroller = container.querySelector('.bj-scroll') as HTMLDivElement;
      const capture = vi.fn();
      scroller.setPointerCapture = capture;
      const flower = screen.getByRole('button', { name: /Clickable flower/ });

      const event = new Event('pointerdown', { bubbles: true, cancelable: true });
      Object.assign(event, { pointerType: 'mouse', button: 0, clientX: 120, pointerId: 4 });
      fireEvent(flower, event);

      expect(capture).not.toHaveBeenCalled();
    });
  });

  describe('wheel scroll', () => {
    it('ignores vertical wheel when the meadow has nothing to scroll horizontally', () => {
      const { container } = renderMeadow({ preview: true, entries: [] });
      const scroller = container.querySelector('.bj-scroll') as HTMLDivElement;
      Object.defineProperty(scroller, 'scrollWidth', { value: 500, configurable: true });
      Object.defineProperty(scroller, 'clientWidth', { value: 500, configurable: true });
      fireEvent.wheel(scroller, { deltaY: 80, deltaX: 0 });
      expect(scroller.scrollLeft).toBe(0);
    });

    it('redirects vertical wheel to horizontal scroll when the meadow overflows', () => {
      const { container } = renderMeadow({ preview: true, entries: [] });
      const scroller = container.querySelector('.bj-scroll') as HTMLDivElement;
      Object.defineProperty(scroller, 'scrollWidth', { value: 2000, configurable: true });
      Object.defineProperty(scroller, 'clientWidth', { value: 500, configurable: true });
      fireEvent.wheel(scroller, { deltaY: 80, deltaX: 0 });
      expect(scroller.scrollLeft).toBe(80);
    });
  });

  describe('ambient creature timers', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('clears the pending spawn timer on unmount right after a manual trigger', async () => {
      const { unmount } = renderMeadow({ preview: true, creatures: true, entries: [] });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Scenes' }));
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Shooting star' }));
      });
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    });

    it('clears the inner timer too once a spawn has already fired', async () => {
      const { unmount } = renderMeadow({ preview: true, creatures: true, entries: [] });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Scenes' }));
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Shooting star' }));
      });
      await act(async () => {
        vi.advanceTimersByTime(1600); // outer setTimeout(go, 1500|100) fires
      });
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('preview controls', () => {
    it('expands phase and weather sections from the rail in preview mode', async () => {
      const user = userEvent.setup();
      renderMeadow({ preview: true, entries: [] });

      // Controls start collapsed (meadow visible); expanding a section reveals its pills.
      await user.click(screen.getByRole('button', { name: 'Sky phase' }));
      expect(screen.getByRole('button', { name: 'Dawn' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Night' })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Weather' }));
      expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Snow' })).toBeInTheDocument();
    });

    it('hides manual controls in live mode', () => {
      renderMeadow({ live: true, entries: buildSampleEntries().slice(0, 2) });
      // The preview controls rail is not rendered in live mode.
      expect(screen.queryByRole('button', { name: 'Sky phase' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Weather' })).not.toBeInTheDocument();
    });

    it('shows the Ducks scene trigger only in creatures mode', async () => {
      const user = userEvent.setup();
      const { unmount } = renderMeadow({ preview: true, entries: [] });
      // No Scenes section in the rail when creatures are off.
      expect(screen.queryByRole('button', { name: 'Scenes' })).not.toBeInTheDocument();
      unmount();

      renderMeadow({ preview: true, creatures: true, entries: [] });
      await user.click(screen.getByRole('button', { name: 'Scenes' }));
      expect(screen.getByRole('button', { name: 'Ducks' })).toBeInTheDocument();
    });

    it('switches phase when a phase pill is clicked', async () => {
      const user = userEvent.setup();
      renderMeadow({ preview: true, entries: [] });
      await user.click(screen.getByRole('button', { name: 'Sky phase' }));
      const night = screen.getByRole('button', { name: 'Night' });
      await user.click(night);
      expect(night).toHaveStyle({ background: 'rgb(243, 236, 217)' });
    });
  });

  describe('flower interaction', () => {
    it('opens memory card when a bloom is tapped', async () => {
      const user = userEvent.setup();
      const e = entry({
        id: 'tap-me',
        title: 'Morning coffee',
        content: 'Quiet start before the day.',
        createdAt: new Date(2026, 1, 10, 9, 0, 0),
      });
      renderMeadow({ preview: true, entries: [e] });

      await user.click(screen.getByRole('button', { name: /Morning coffee/ }));
      expect(screen.getByText('Quiet start before the day.')).toBeInTheDocument();
    });

    it('closes memory card from close button', async () => {
      const user = userEvent.setup();
      const e = entry({
        id: 'close-me',
        title: 'Evening walk',
        content: 'Long shadows on the lane.',
        createdAt: new Date(2026, 2, 5, 18, 0, 0),
      });
      renderMeadow({ preview: true, entries: [e] });

      await user.click(screen.getByRole('button', { name: /Evening walk/ }));
      expect(screen.getByText('Long shadows on the lane.')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Close' }));
      await waitFor(() => {
        expect(screen.queryByText('Long shadows on the lane.')).not.toBeInTheDocument();
      });
    });

    it('hides action buttons in preview mode', async () => {
      const user = userEvent.setup();
      const e = entry({ id: 'preview-only', title: 'Preview entry', createdAt: new Date(2026, 0, 1) });
      renderMeadow({ preview: true, entries: [e] });

      await user.click(screen.getByRole('button', { name: /Preview entry/ }));
      expect(screen.queryByRole('button', { name: /Open full memory/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Favourite/i })).not.toBeInTheDocument();
    });

    it('shows action buttons outside preview and wires them up', async () => {
      const user = userEvent.setup();
      const e = entry({ id: 'live-entry', title: 'Live entry', createdAt: new Date(2026, 0, 1) });
      renderMeadow({ preview: false, entries: [e] });

      await user.click(screen.getByRole('button', { name: /Live entry/ }));
      await user.click(screen.getByRole('button', { name: /Open full memory/i }));
      expect(mockPush).toHaveBeenCalledWith('/entry/live-entry');

      await user.click(screen.getByRole('button', { name: /Favourite/i }));
      expect(mockToggleFavourite).toHaveBeenCalledWith('live-entry');
      expect(mockRefreshEntries).toHaveBeenCalled();

      // first Delete click only asks for confirmation, it does not delete yet
      await user.click(screen.getByRole('button', { name: 'Delete' }));
      expect(mockSoftDelete).not.toHaveBeenCalled();

      // confirming actually removes the entry
      await user.click(screen.getByRole('button', { name: 'Delete' }));
      expect(mockSoftDelete).toHaveBeenCalledWith('live-entry');
      expect(mockRefreshEntries).toHaveBeenCalledTimes(2);
      await waitFor(() => {
        expect(screen.queryByText('Live entry')).not.toBeInTheDocument();
      });
    });
  });

  describe('memory replay card', () => {
    beforeEach(() => {
      window.localStorage.clear();
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-06-14T12:00:00.000Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('shows replay card for same-day prior-year entry', async () => {
      const ann = entry({
        id: 'replay',
        title: 'One year ago',
        content: 'Anniversary memory.',
        createdAt: '2025-06-14T18:00:00.000Z',
      });
      renderMeadow({ preview: true, entries: [ann] });

      await act(async () => {
        vi.advanceTimersByTime(1200);
      });
      expect(screen.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
      expect(screen.getByText(/One year ago/)).toBeInTheDocument();

      await act(async () => {
        screen.getByRole('button', { name: 'Dismiss' }).click();
      });
      expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();
    });

    it('opens memory card from replay visit button', async () => {
      const ann = entry({
        id: 'visit-replay',
        title: 'Visit me',
        content: 'Replay body text.',
        createdAt: '2025-06-14T18:00:00.000Z',
      });
      renderMeadow({ preview: true, entries: [ann] });

      await act(async () => {
        vi.advanceTimersByTime(1200);
      });

      await act(async () => {
        screen.getByRole('button', { name: 'Open this memory' }).click();
        vi.advanceTimersByTime(700);
      });
      expect(screen.getByText('Replay body text.')).toBeInTheDocument();
    });

    it('does not re-show after entries array identity changes with the same content', async () => {
      const ann = entry({
        id: 'replay-stable',
        title: 'Stable memory',
        content: 'Anniversary memory.',
        createdAt: '2025-06-14T18:00:00.000Z',
      });
      const { rerenderMeadow } = renderMeadow({ preview: true, entries: [ann] });

      await act(async () => {
        vi.advanceTimersByTime(1200);
      });
      expect(screen.getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();

      await act(async () => {
        screen.getByRole('button', { name: 'Dismiss' }).click();
      });
      expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();

      // simulate a favourite-toggle-triggered refreshEntries(): new array reference, same content
      await act(async () => {
        rerenderMeadow({ preview: true, entries: [{ ...ann }] });
        vi.advanceTimersByTime(2000);
      });
      expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();
    });

    it('does not re-show a dismissed replay after remounting the same day', async () => {
      const ann = entry({
        id: 'replay-persist',
        title: 'Persisted memory',
        content: 'Anniversary memory.',
        createdAt: '2025-06-14T18:00:00.000Z',
      });
      const { unmount } = renderMeadow({ preview: true, entries: [ann] });
      await act(async () => {
        vi.advanceTimersByTime(1200);
      });
      await act(async () => {
        screen.getByRole('button', { name: 'Dismiss' }).click();
      });
      unmount();

      renderMeadow({ preview: true, entries: [{ ...ann }] });
      await act(async () => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();
    });
  });

  describe('weather chip', () => {
    const weather = {
      category: 'drizzle',
      windSpeed: 8,
      cloudCover: 80,
      visibility: 10000,
      precipitation: 0.4,
      temperature: 13.6,
      coords: { lat: 51.5, lon: -0.1 },
      locationName: 'London',
    };

    it('shows the live condition and rounded temperature', () => {
      renderMeadow({ live: true, entries: buildSampleEntries().slice(0, 2), liveWeather: weather });
      expect(screen.getByText('Light rain · 14°')).toBeInTheDocument();
    });

    it('is absent while live weather is still unknown', () => {
      renderMeadow({ live: true, entries: buildSampleEntries().slice(0, 2), liveWeather: null });
      expect(screen.queryByText(/· \d+°/)).not.toBeInTheDocument();
    });

    it('is absent in preview mode', () => {
      renderMeadow({ preview: true, entries: buildSampleEntries().slice(0, 2), liveWeather: weather });
      expect(screen.queryByText('Light rain · 14°')).not.toBeInTheDocument();
    });
  });

  describe('seasonal particles', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('renders falling leaves in autumn', () => {
      vi.setSystemTime(new Date(2026, 9, 15, 12, 0, 0));
      renderMeadow({ live: true, entries: [] });
      expect(screen.getByTestId('season-particles')).toHaveAttribute('data-kind', 'leaves');
    });

    it('renders drifting petals in spring', () => {
      vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
      renderMeadow({ live: true, entries: [] });
      expect(screen.getByTestId('season-particles')).toHaveAttribute('data-kind', 'petals');
    });

    it('renders no particles in winter or summer', () => {
      vi.setSystemTime(new Date(2026, 0, 15, 12, 0, 0));
      const { unmount } = renderMeadow({ live: true, entries: [] });
      expect(screen.queryByTestId('season-particles')).not.toBeInTheDocument();
      unmount();

      vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
      renderMeadow({ live: true, entries: [] });
      expect(screen.queryByTestId('season-particles')).not.toBeInTheDocument();
    });

    it('clears the sky while it snows (snow wins over the season)', () => {
      vi.setSystemTime(new Date(2026, 9, 15, 12, 0, 0));
      renderMeadow({
        live: true,
        entries: [],
        liveWeather: {
          category: 'snow',
          windSpeed: 5,
          cloudCover: 100,
          visibility: 4000,
          precipitation: 1,
          temperature: -1,
          coords: { lat: 51.5, lon: -0.1 },
          locationName: null,
        },
      });
      expect(screen.getByTestId('season-particles')).toHaveStyle({ opacity: '0' });
    });
  });

  describe('timeline scrubber', () => {
    it('marks year boundaries and repeats the year suffix there', () => {
      renderMeadow({
        preview: true,
        entries: [
          entry({ id: 'dec', createdAt: new Date(2025, 11, 5) }),
          entry({ id: 'jan', createdAt: new Date(2026, 0, 9) }),
        ],
      });
      expect(screen.getByText("Dec '25")).toBeInTheDocument();
      expect(screen.getByText("Jan '26")).toBeInTheDocument();
    });

    it('offers a Today jump that scrolls to the newest month', async () => {
      const user = userEvent.setup();
      const { container } = renderMeadow({
        preview: true,
        entries: [
          entry({ id: 'jan', createdAt: new Date(2026, 0, 5) }),
          entry({ id: 'mar', createdAt: new Date(2026, 2, 1) }),
        ],
      });
      const scroller = container.querySelector('.bj-scroll') as HTMLDivElement;
      const scrollTo = vi.fn();
      scroller.scrollTo = scrollTo;

      await user.click(screen.getByRole('button', { name: 'Jump to the newest memories' }));
      expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }));
    });

    it('hides the Today jump on a single-month garden', () => {
      renderMeadow({ preview: true, entries: [entry({ id: 'only', createdAt: new Date(2026, 0, 5) })] });
      expect(screen.queryByRole('button', { name: 'Jump to the newest memories' })).not.toBeInTheDocument();
    });
  });

  describe('memory card flower', () => {
    it("shows the entry's own flower on the card", async () => {
      const user = userEvent.setup();
      const e = entry({ id: 'flower-card', title: 'Flower card', createdAt: new Date(2026, 1, 10) });
      renderMeadow({ preview: true, entries: [e] });

      await user.click(screen.getByRole('button', { name: /Flower card/ }));
      const wrap = screen.getByTestId('memory-card-flower');
      expect(wrap.querySelector('svg')).toBeTruthy();
    });
  });

  describe('revisit links', () => {
    it('shows parent revisit link and navigates between entries', async () => {
      const user = userEvent.setup();
      const parent = entry({
        id: 'parent',
        title: 'Original memory',
        content: 'Parent content.',
        createdAt: new Date(2025, 10, 16, 21, 0, 0),
      });
      const child = entry({
        id: 'child',
        title: 'Follow-up',
        content: 'Child content.',
        revisitOf: 'parent',
        createdAt: new Date(2026, 2, 9, 9, 0, 0),
      });
      renderMeadow({ preview: true, entries: [parent, child] });

      await user.click(screen.getByRole('button', { name: /Follow-up/ }));
      const card = screen.getByText('Child content.').closest('div');
      expect(card).toBeTruthy();
      await user.click(within(card!.parentElement!).getByRole('button', { name: /revisits/i }));
      expect(screen.getByText('Parent content.')).toBeInTheDocument();
    });

    it('shows child revisit links on parent entry', async () => {
      const user = userEvent.setup();
      const parent = entry({
        id: 'parent2',
        title: 'Root memory',
        content: 'Root body.',
        createdAt: new Date(2025, 10, 16, 21, 0, 0),
      });
      const child = entry({
        id: 'child2',
        title: 'Later revisit',
        content: 'Later body.',
        revisitOf: 'parent2',
        createdAt: new Date(2026, 2, 9, 9, 0, 0),
      });
      renderMeadow({ preview: true, entries: [parent, child] });

      await user.click(screen.getByRole('button', { name: /Root memory/ }));
      expect(screen.getByRole('button', { name: /revisited on/i })).toBeInTheDocument();
    });
  });
});
