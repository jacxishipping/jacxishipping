import { describe, it, before, after, beforeEach, mock } from 'node:test';
import assert from 'node:assert';
import { useInView } from './useInView.ts';

// Types for better clarity (optional in stripped environment but good for docs)
type ObserverCallback = (entries: Partial<IntersectionObserverEntry>[], observer: IntersectionObserver) => void;
type ObserverInstance = { observe: ReturnType<typeof mock.fn>; unobserve: ReturnType<typeof mock.fn>; disconnect: ReturnType<typeof mock.fn> };
type HookHarnessOptions = Parameters<typeof useInView>[0];
type HookHarnessHooks = NonNullable<Parameters<typeof useInView>[1]>;

describe('useInView Hook', () => {
  let originalIntersectionObserver: typeof global.IntersectionObserver;
  let mockObserverInstance: ObserverInstance | null;
  let observerCallback: ObserverCallback | null = null;

  // Setup Mock IntersectionObserver
  before(() => {
    originalIntersectionObserver = global.IntersectionObserver;

    global.IntersectionObserver = class MockIntersectionObserver {
      root = null;
      rootMargin = '0px';
      thresholds = [0];

      constructor(callback: ObserverCallback) {
        observerCallback = callback;
        mockObserverInstance = this as unknown as ObserverInstance;
      }

      observe = mock.fn();
      unobserve = mock.fn();
      disconnect = mock.fn();
      takeRecords = mock.fn(() => [] as IntersectionObserverEntry[]);
    } as unknown as typeof IntersectionObserver;
  });

  after(() => {
    global.IntersectionObserver = originalIntersectionObserver;
  });

  beforeEach(() => {
    mockObserverInstance = null;
    observerCallback = null;
  });

  // Helper to simulate hook execution
  function useHookHarness(options?: HookHarnessOptions) {
    const setState = mock.fn();
    const useState = mock.fn(<T,>(initial: T) => [initial, setState] as [T, typeof setState]);

    let effectCleanup: (() => void) | undefined;
    const useEffect = mock.fn((cb: () => void | (() => void)) => {
      effectCleanup = cb() ?? undefined;
    });

    const ref = { current: { tagName: 'DIV' } as { tagName: string } | null }; // Mock element
    let refIndex = 0;
    // Each useRef call must get its own ref object: the hook keeps a second ref
    // for the `once` option, and sharing one object would clobber ref.current.
    const useRef = mock.fn((initial?: unknown) => {
      const next = refIndex === 0 ? ref : { current: initial ?? null };
      refIndex += 1;
      return next;
    });

    const hooks = { useState, useEffect, useRef } as unknown as HookHarnessHooks;

    // 1. Render hook
    const result = useInView(options, hooks);

    // 2. Return tools to interact with the hook instance
    return {
      result,
      setState,
      useEffect,
      useRef,
      ref,
      unmount: () => {
        if (effectCleanup) effectCleanup();
      },
      triggerIntersection: (isIntersecting: boolean) => {
        if (observerCallback && mockObserverInstance) {
          observerCallback(
            [{ isIntersecting, target: ref.current as unknown as Element } as Partial<IntersectionObserverEntry>],
            mockObserverInstance as unknown as IntersectionObserver
          );
        }
      }
    };
  }

  it('should initialize with false state', () => {
    const { result } = useHookHarness();
    assert.strictEqual(result.isInView, false);
    assert.ok(result.ref.current);
  });

  it('should start observing on mount', () => {
    const { useEffect, ref } = useHookHarness();

    // useEffect is called twice: once to sync the `once` ref, once for the observer.
    assert.strictEqual(useEffect.mock.calls.length, 2);

    // Observer should be instantiated (implied by setup) and observe called
    assert.ok(mockObserverInstance);
    assert.strictEqual(mockObserverInstance.observe.mock.calls.length, 1);
    assert.strictEqual(mockObserverInstance.observe.mock.calls[0].arguments[0], ref.current);
  });

  it('should set state to true when intersecting', () => {
    const { setState, triggerIntersection } = useHookHarness();

    triggerIntersection(true);

    assert.strictEqual(setState.mock.calls.length, 1);
    assert.strictEqual(setState.mock.calls[0].arguments[0], true);
  });

  it('should set state to false when not intersecting', () => {
    const { setState, triggerIntersection } = useHookHarness();

    // First intersect to set true (though our mock useState doesn't update state returned by hook, we check calls)
    triggerIntersection(true);
    assert.strictEqual(setState.mock.calls.length, 1);

    // Then exit
    triggerIntersection(false);
    assert.strictEqual(setState.mock.calls.length, 2);
    assert.strictEqual(setState.mock.calls[1].arguments[0], false);
  });

  it('should respect "once" option', () => {
    const { setState, triggerIntersection } = useHookHarness({ once: true });

    triggerIntersection(true);

    assert.strictEqual(setState.mock.calls.length, 1);
    assert.strictEqual(setState.mock.calls[0].arguments[0], true);

    // Should verify disconnect was called
    assert.ok(mockObserverInstance);
    assert.strictEqual(mockObserverInstance.disconnect.mock.calls.length, 1);

    // Subsequent intersection changes shouldn't matter if disconnected,
    // but our triggerIntersection simulates the observer calling back.
    // In reality, disconnect stops callbacks.
    // We can verify that "once" logic prevents setting state to false if we manually triggered it again?
    // The code says:
    // if (entry.isIntersecting) { ... disconnect() }
    // else if (!options?.once) { setIsInView(false) }

    // So if we trigger false, it shouldn't set state because options.once is true
    setState.mock.resetCalls();
    triggerIntersection(false);
    assert.strictEqual(setState.mock.calls.length, 0);
  });

  it('should disconnect observer on unmount', () => {
    const { unmount } = useHookHarness();

    assert.ok(mockObserverInstance);
    // Initial disconnect might be called if we had previous tests leaking, but beforeEach handles it.
    // Actually, disconnect is called in cleanup.

    unmount();

    assert.strictEqual(mockObserverInstance.disconnect.mock.calls.length, 1);
  });
});
