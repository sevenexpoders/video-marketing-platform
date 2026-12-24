import { redisConnectionFromUrl } from './redis-connection.js';

describe('redisConnectionFromUrl', () => {
  it('parses host, port and defaults', () => {
    expect(redisConnectionFromUrl('redis://localhost:6380')).toEqual({
      host: 'localhost',
      port: 6380,
      db: 0,
      maxRetriesPerRequest: null,
    });
  });

  it('uses port 6379 when none is given', () => {
    expect(redisConnectionFromUrl('redis://redis')).toMatchObject({ host: 'redis', port: 6379 });
  });

  it('parses credentials, database and TLS', () => {
    expect(redisConnectionFromUrl('rediss://app:p%40ss@cache.internal:6390/2')).toEqual({
      host: 'cache.internal',
      port: 6390,
      db: 2,
      username: 'app',
      password: 'p@ss',
      tls: {},
      maxRetriesPerRequest: null,
    });
  });

  it('rejects other schemes and bad database indexes', () => {
    expect(() => redisConnectionFromUrl('http://localhost')).toThrow(/scheme/);
    expect(() => redisConnectionFromUrl('redis://localhost/abc')).toThrow(/database index/);
  });
});
