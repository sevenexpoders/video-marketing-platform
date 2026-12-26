/**
 * Local blocklist of commonly used passwords. Extend it when a common choice
 * is missing: entries are lower case, and new passwords need 12 characters, so
 * a shorter word only matters together with the rules in isCommonPassword.
 */

/** Blocked alone, repeated, joined together, or with digits and symbols around them. */
const COMMON_WORDS = [
  'abc',
  'abcd',
  'abcdef',
  'abcdefgh',
  'abcdefghijkl',
  'admin',
  'administrator',
  'asdf',
  'asdfgh',
  'asdfghjkl',
  'baseball',
  'basketball',
  'changeme',
  'computer',
  'default',
  'dragon',
  'football',
  'freedom',
  'guest',
  'hello',
  'iloveyou',
  'internet',
  'letmein',
  'liverpool',
  'login',
  'master',
  'michael',
  'monkey',
  'pass',
  'passw',
  'password',
  'pokemon',
  'princess',
  'qazwsx',
  'qazwsxedc',
  'qwer',
  'qwert',
  'qwerty',
  'qwertyuiop',
  'secret',
  'shadow',
  'starwars',
  'sunshine',
  'superman',
  'temp',
  'temporary',
  'test',
  'trustno',
  'user',
  'welcome',
  'whatever',
  'zxcvbn',
  'zxcvbnm',

  // Predictable bases that people decorate with a year and symbols
  // ("Summer2026!!", "January-2026", "Monday123456").
  'spring',
  'summer',
  'autumn',
  'winter',
  'january',
  'february',
  'march',
  'april',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',

  // Very common choices in leaked-password lists.
  'angel',
  'ashley',
  'baby',
  'banana',
  'charlie',
  'chocolate',
  'cookie',
  'daniel',
  'family',
  'flower',
  'hunter',
  'jennifer',
  'jessica',
  'jordan',
  'killer',
  'love',
  'lovely',
  'matrix',
  'mustang',
  'ninja',
  'orange',
  'purple',
  'soccer',
  'thomas',

  // This product and its context: the first thing an attacker tries here.
  'business',
  'company',
  'marketing',
  'platform',
  'video',
  'videos',
];

/** Blocked exactly as written, in any mix of upper and lower case. */
const COMMON_PASSWORDS = new Set([
  '012345678901',
  '0123456789012',
  '098765432109',
  '0987654321098',
  '112233445566',
  '1234567890ab',
  '1234567890abc',
  '123456789abc',
  '1234567890qwe',
  '1234567890-=',
  '123456789012',
  '1234567890123',
  '12345678901234',
  '123456789012345',
  '1234567890123456',
  '123qweasdzxc',
  '1q2w3e4r5t6y',
  '1q2w3e4r5t6y7u',
  '1q2w3e4r5t6y7u8i',
  '1qaz2wsx3edc',
  '1qaz2wsx3edc4rfv',
  '1qazxsw23edc',
  '987654321098',
  'a1b2c3d4e5f6',
  'a1b2c3d4e5f6g7',
  'correcthorsebatterystaple',
  'ilovemyfamily',
  'iloveyousomuch',
  'mypassword123',
  'nopassword123',
  'opensesame123',
  'q1w2e3r4t5y6',
  'q1w2e3r4t5y6u7',
  'qwe123qwe123',
  'thisismypassword',
  'videomarketing',
  'videomarketing1',
  'videomarketingplatform',
  'zaq12wsxcde3',
  'zaq1zaq1zaq1',
]);

/** Common look-alikes, so "P@ssw0rd" counts as "password". */
const LOOK_ALIKES: Record<string, string> = {
  '@': 'a',
  '4': 'a',
  '3': 'e',
  '1': 'i',
  '!': 'i',
  '0': 'o',
  $: 's',
  '5': 's',
  '7': 't',
};

// Longest first is not needed: the pattern tries every way to split the text.
const ONLY_COMMON_WORDS = new RegExp(`^(?:${COMMON_WORDS.join('|')})+$`);

/** "aaaaaaaaaaaa", "121212121212", "abcabcabcabc": up to 4 characters, repeated. */
const SHORT_REPEAT = /^(.{1,4}?)\1+$/su;

export function isCommonPassword(password: string): boolean {
  const text = password.normalize('NFKC').toLowerCase();
  if (COMMON_PASSWORDS.has(text) || SHORT_REPEAT.test(text)) return true;

  // With digits and symbols removed ("Password-2026!") and with look-alikes
  // read as letters ("P@ssw0rd12345").
  const letters = text.replace(/[\d\p{P}\p{S}\s]/gu, '');
  const core = text.replace(/^[\d\p{P}\p{S}\s]+(?=\p{L})|(?<=\p{L})[\d\p{P}\p{S}\s]+$/gu, '');
  const read = core.replace(/[@431!0$57]/g, (character) => LOOK_ALIKES[character] ?? character);
  return [letters, read].some((candidate) => ONLY_COMMON_WORDS.test(candidate));
}
