import { describe, expect, it } from 'vitest';
import { InputRouter } from '../src/input/InputRouter';

const idle = { moveX: 0, moveY: 0, fire: false, action: false, pause: false };

describe('InputRouter press latch (t36)', () => {
  it('sees a tap that went down and up between two reads, exactly once', () => {
    InputRouter.setKeyboard(idle);
    InputRouter.read();
    InputRouter.press('fire');          // key down…
    InputRouter.setKeyboard(idle);      // …and already up before the frame polls
    expect(InputRouter.read().fire).toBe(true);
    expect(InputRouter.read().fire).toBe(false);
  });

  it('keeps action, interact and item taps apart', () => {
    InputRouter.read();
    InputRouter.press('action');
    const r = InputRouter.read();
    expect(r.action).toBe(true);
    expect(r.fire).toBe(false);
    expect(r.interact).toBe(false);
    expect(r.item).toBe(false);
  });

  it('a held key still reads as held', () => {
    InputRouter.setKeyboard({ ...idle, fire: true });
    expect(InputRouter.read().fire).toBe(true);
    expect(InputRouter.read().fire).toBe(true);
    InputRouter.setKeyboard(idle);
  });
});
