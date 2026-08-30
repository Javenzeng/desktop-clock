import { describe, expect, it } from 'vitest';
import {
  buildWorldLocationOptions,
  findWorldLocation,
  searchWorldLocations,
} from '../src/data/worldLocations';

describe('world location search', () => {
  const zhOptions = buildWorldLocationOptions('zh-CN');

  it('searches a country and returns only locations in that country', () => {
    const results = searchWorldLocations(zhOptions, '美国', 12);
    expect(results.length).toBeGreaterThan(3);
    expect(results.every(result => result.countryNames.includes('美国'))).toBe(true);
    expect(results[0]?.timezone).toBe('America/New_York');
  });

  it('matches localized and English city names', () => {
    expect(searchWorldLocations(zhOptions, '北京', 1)[0]?.timezone).toBe('Asia/Shanghai');
    expect(searchWorldLocations(zhOptions, 'New York', 1)[0]?.timezone).toBe('America/New_York');
  });

  it('keeps distinct cities that share the same timezone', () => {
    const results = searchWorldLocations(zhOptions, '中国', 20);
    const cities = results.map(result => result.city);
    expect(cities).toContain('北京');
    expect(cities).toContain('上海');
  });

  it('restores a stored city using its stable English name', () => {
    const result = findWorldLocation(zhOptions, 'Asia/Shanghai', 'Beijing');
    expect(result?.city).toBe('北京');
  });
});
