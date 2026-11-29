import { describe, it, expect } from 'vitest';
import { InputRouter } from '../src/input/InputRouter';

describe('InputRouter touch pause button', () => {
  it('a tap reports pause for exactly one read', () => {
    InputRouter.read();
    InputRouter.tapPause();
    expect(InputRouter.read().pause).toBe(true);
    expect(InputRouter.read().pause).toBe(false);
  });
});
