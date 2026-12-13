import { MAX_AD_RETRIES, nextAdRetryDelayMs } from '@/utils/adRetry';

describe('adRetry', () => {
  it('30/60/120/240/300s 백오프', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(nextAdRetryDelayMs)).toEqual([30000, 60000, 120000, 240000, 300000, 300000, 300000]);
  });
  it('최대 5회', () => expect(MAX_AD_RETRIES).toBe(5));
});
