import { describe, expect, it } from 'vitest';
import { isPushBlocked } from './push-permission';

describe('isPushBlocked', () => {
  it('signale un refus dans les réglages du téléphone', () => {
    expect(isPushBlocked({ status: 'denied', granted: false })).toBe(true);
  });

  it('ne signale ni une autorisation ni une demande encore à faire', () => {
    expect(isPushBlocked({ status: 'granted', granted: true })).toBe(false);
    expect(isPushBlocked({ status: 'undetermined', granted: false })).toBe(false);
  });
});
