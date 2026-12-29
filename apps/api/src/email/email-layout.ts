/**
 * The branded HTML layout shared by the account emails. Each email supplies
 * its words; this file owns the look, so a change here restyles them all.
 * The password reset stays plain text (see account-emails.ts for why, and for
 * what email providers may still do to HTML links).
 *
 * Email clients are not browsers: layout uses tables and inline styles, and
 * nothing is loaded from elsewhere (no images, web fonts or scripts). The logo
 * is drawn with HTML, so it shows even when the inbox blocks pictures. The
 * template itself reports nothing, but providers may add tracking of their own:
 * Brevo adds an open-tracking pixel.
 *
 * Works without the <style> block, which some clients drop (the Gmail app with
 * a non-Google account): the card is fluid (width 100%, at most 600px) and the
 * spacing suits a phone; the block only adds roomier desktop spacing.
 * Outlook on Windows ignores max-width, so it gets a fixed 600px table of its
 * own inside conditional comments, and a solid colour where others show the
 * gradient.
 *
 * Every piece of text is escaped, and every link must point into the site
 * itself (`webAppUrl`). Keep personal data such as names out of the content:
 * anyone can register someone else's address.
 */

/** The brand as the web app shows it (apps/web/src/lib/site-config.ts and components/brand/logo.tsx). */
export const EMAIL_BRAND = {
  name: 'Postframe',
  tagline: 'Turn raw videos into marketing content',
  violet: '#6a3df0',
  rose: '#d63a5e',
} as const;

export interface EmailAction {
  label: string;
  /** An absolute address on the site itself (`webAppUrl`'s origin); anything else is refused. */
  url: string;
}

export interface EmailContent {
  /** Shown by inboxes next to the subject, hidden in the email itself. */
  preview: string;
  /** Small label above the heading. */
  eyebrow: string;
  heading: string;
  /** Paragraphs above the button. */
  intro: readonly string[];
  /**
   * The main button. Its address appears in the HTML once, in the button's
   * link, and is never printed: it may carry a token. Readers who cannot use
   * the button copy its link, or use the plain-text version.
   */
  action?: EmailAction;
  /** Short facts shown next to the button. */
  facts?: readonly string[];
  /** A secondary panel, e.g. what to do if the email was unexpected. */
  notice?: { title: string; text: string; action?: EmailAction };
  /** The last line of the message. */
  closing?: string;
}

/** The widest the card gets, in pixels. Also Outlook's fixed width. */
export const EMAIL_MAX_WIDTH = 600;

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
const INK = '#1b1530';
const MUTED = '#5e5873';
const GRADIENT = `linear-gradient(135deg,${EMAIL_BRAND.violet} 0%,${EMAIL_BRAND.rose} 100%)`;
/** Button padding: on the link for a full-size tap target, on its cell for Outlook. */
const BUTTON_PADDING = '15px 34px';

/**
 * Renders a complete HTML document for one email. `webAppUrl` is the site's
 * address; every link in `content` must be on its origin. Throws otherwise.
 */
export function renderEmail(content: EmailContent, webAppUrl: string): string {
  const origin = trustedOrigin(webAppUrl);
  for (const action of [content.action, content.notice?.action]) {
    if (action) checkLink(action.url, origin);
  }
  const { name } = EMAIL_BRAND;
  const host = new URL(origin).host;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escape(content.heading)}</title>
<!--[if mso]><style>table,td,a,p,h1,strong{font-family:Arial,sans-serif!important}</style><![endif]-->
<style>
@media (min-width:640px){.pf-pad{padding-left:48px!important;padding-right:48px!important}.pf-body{padding-top:40px!important}.pf-h1{font-size:28px!important;line-height:34px!important}}
</style>
</head>
<body style="margin:0;padding:0;width:100%;background:#f2effa;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${escape(content.preview)}${'&#8199;&#847;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f2effa" style="width:100%;background:#f2effa;">
<tr><td align="center" style="padding:24px 12px;">
<!--[if mso]><table role="presentation" width="${EMAIL_MAX_WIDTH}" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" class="pf-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:${EMAIL_MAX_WIDTH}px;margin:0 auto;">
<tr><td bgcolor="#140f29" style="background:#140f29;border-radius:20px 20px 0 0;">${header(name)}</td></tr>
<tr><td height="4" bgcolor="${EMAIL_BRAND.violet}" style="height:4px;line-height:4px;font-size:0;background:${EMAIL_BRAND.violet};background-image:${GRADIENT};">&nbsp;</td></tr>
<tr><td bgcolor="#ffffff" class="pf-pad pf-body" style="background:#ffffff;padding:32px 24px 32px;border-radius:0 0 20px 20px;font-family:${FONT};color:${INK};">
${body(content)}
</td></tr>
<tr><td align="center" class="pf-pad" style="padding:24px 24px 8px;font-family:${FONT};font-size:12px;line-height:19px;color:#8a849c;">
<strong style="color:${MUTED};">${escape(name)}</strong> &middot; ${escape(EMAIL_BRAND.tagline)}<br>
<a href="${escape(origin)}" target="_blank" rel="noopener" style="color:#8a849c;text-decoration:underline;">${escape(host)}</a><br>
You received this email because this address was used on ${escape(name)}.<br>
${escape(name)} never asks for your password by email.
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
}

/** The dark band at the top: a filmstrip edge, then the logo. */
function header(name: string): string {
  // 10 holes of 24px: 240px, narrower than the smallest phone screens.
  const hole =
    '<td width="14" style="padding:0 5px;"><div style="width:14px;height:6px;border-radius:2px;background:#2a2347;font-size:0;line-height:6px;mso-line-height-rule:exactly;">&nbsp;</div></td>';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center" style="padding:14px 0 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${hole.repeat(10)}</tr></table></td></tr>
<tr><td align="center" style="padding:22px 16px 26px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td>${logoMark()}</td>
<td style="padding-left:12px;font-family:${FONT};font-size:22px;line-height:44px;font-weight:700;letter-spacing:-0.4px;color:#ffffff;">${escape(name)}</td>
</tr></table>
</td></tr>
</table>`;
}

/**
 * The brand mark in HTML: corner brackets framing a play sign, on the
 * gradient. Same idea as app/icon.svg, which email clients do not show.
 */
function logoMark(): string {
  const corner = (sides: string) =>
    `<td width="6" height="6" style="width:6px;height:6px;font-size:0;line-height:0;${sides}">&nbsp;</td>`;
  const line = '2px solid #ffffff';
  const gap = '<td width="10" style="width:10px;font-size:0;line-height:0;">&nbsp;</td>';
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="44" height="44" align="center" valign="middle" bgcolor="${EMAIL_BRAND.violet}" style="width:44px;height:44px;border-radius:11px;background:${EMAIL_BRAND.violet};background-image:${GRADIENT};">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
<tr>${corner(`border-top:${line};border-left:${line};border-top-left-radius:2px;`)}${gap}${corner(`border-top:${line};border-right:${line};border-top-right-radius:2px;`)}</tr>
<tr><td></td><td align="center" valign="middle" style="height:10px;font-family:Arial,sans-serif;font-size:9px;line-height:10px;color:#ffffff;">&#9654;&#xFE0E;</td><td></td></tr>
<tr>${corner(`border-bottom:${line};border-left:${line};border-bottom-left-radius:2px;`)}${gap}${corner(`border-bottom:${line};border-right:${line};border-bottom-right-radius:2px;`)}</tr>
</table>
</td>
</tr></table>`;
}

function body({ eyebrow, heading, intro, action, facts, notice, closing }: EmailContent): string {
  const parts = [
    `<p style="margin:0 0 10px;font-size:12px;line-height:16px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${EMAIL_BRAND.violet};">${escape(eyebrow)}</p>`,
    `<h1 class="pf-h1" style="margin:0 0 18px;font-size:24px;line-height:30px;font-weight:800;letter-spacing:-0.5px;color:${INK};">${escape(heading)}</h1>`,
    ...intro.map(
      (text) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:26px;color:${MUTED};">${escape(text)}</p>`,
    ),
  ];
  if (action || facts?.length) parts.push(actionPanel(action, facts));
  if (notice) parts.push(noticePanel(notice));
  if (closing) {
    parts.push(
      `<p style="margin:24px 0 0;padding-top:20px;border-top:1px solid #ece8f5;font-size:14px;line-height:22px;color:#8a849c;">${escape(closing)}</p>`,
    );
  }
  return parts.join('\n');
}

/** The framed panel holding the button, its facts and a hint for when the button does not work. */
function actionPanel(action: EmailAction | undefined, facts: readonly string[] = []): string {
  const rows: string[] = [];
  if (action) {
    rows.push(`<tr><td align="center" style="padding:4px 0 18px;">${button(action)}</td></tr>`);
  }
  if (facts.length) {
    const items = facts
      .map(
        (fact) =>
          `<tr><td width="18" valign="top" style="padding:3px 0;font-size:14px;line-height:22px;color:${EMAIL_BRAND.rose};">&#9679;&#xFE0E;</td><td style="padding:3px 0;font-size:14px;line-height:22px;color:${INK};">${escape(fact)}</td></tr>`,
      )
      .join('');
    rows.push(
      `<tr><td align="center"><table role="presentation" cellpadding="0" cellspacing="0" border="0">${items}</table></td></tr>`,
    );
  }
  if (action) {
    // A hint only: the address itself appears once, in the button's link.
    rows.push(
      `<tr><td align="center" style="padding:18px 0 0;font-size:12px;line-height:18px;color:#8a849c;">Button not working? Press and hold it, or right-click it, to copy its link into your browser.</td></tr>`,
    );
  }
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0;">
<tr><td bgcolor="#f7f4ff" style="background:#f7f4ff;border:1px solid #e4dcfb;border-radius:16px;padding:24px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.join('')}</table>
</td></tr>
</table>`;
}

/**
 * A gradient button that degrades to a solid one. Outlook on Windows ignores
 * padding on links, so the cell carries it there (mso-padding-alt, read only
 * by Outlook); other clients keep it on the link, which makes the whole button
 * clickable. Either way the spacing is the same.
 */
function button({ label, url }: EmailAction): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td class="pf-button" align="center" valign="middle" bgcolor="${EMAIL_BRAND.violet}" style="border-radius:999px;background:${EMAIL_BRAND.violet};background-image:${GRADIENT};mso-padding-alt:${BUTTON_PADDING};">
<a href="${escape(url)}" target="_blank" rel="noopener" style="display:inline-block;padding:${BUTTON_PADDING};font-family:${FONT};font-size:16px;line-height:20px;mso-line-height-rule:exactly;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;">${escape(label)}&nbsp;&rarr;</a>
</td>
</tr></table>`;
}

function noticePanel({ title, text, action }: NonNullable<EmailContent['notice']>): string {
  const link = action
    ? `<br><a href="${escape(action.url)}" target="_blank" rel="noopener" style="display:inline-block;margin-top:8px;font-weight:700;color:${EMAIL_BRAND.violet};text-decoration:none;">${escape(action.label)} &rarr;</a>`
    : '';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0;">
<tr><td width="4" bgcolor="${EMAIL_BRAND.rose}" style="width:4px;background:${EMAIL_BRAND.rose};background-image:linear-gradient(180deg,${EMAIL_BRAND.violet},${EMAIL_BRAND.rose});border-radius:4px;font-size:0;">&nbsp;</td>
<td style="padding:4px 0 4px 16px;font-size:14px;line-height:22px;color:${MUTED};"><strong style="color:${INK};">${escape(title)}</strong><br>${escape(text)}${link}</td></tr>
</table>`;
}

/** The origin of the site's address, which must be http(s). */
function trustedOrigin(webAppUrl: string): string {
  const url = new URL(webAppUrl);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('The site address must be an http(s) address');
  }
  return url.origin;
}

/**
 * Accepts only an absolute address on the site itself, written plainly:
 * starting with the exact origin and a slash, with nothing a browser would
 * quietly remove or reinterpret. Refuses other domains, protocol-relative
 * (//host) and relative addresses, javascript: and data: links, user:password@
 * tricks and look-alike hosts such as https://site.example.evil.test.
 */
function checkLink(link: string, origin: string): void {
  // eslint-disable-next-line no-control-regex
  const plain = !/[\s\u0000-\u001f\u007f\\]/.test(link);
  let sameOrigin = false;
  try {
    sameOrigin = new URL(link).origin === origin;
  } catch {
    // Not an absolute address.
  }
  if (!plain || !sameOrigin || !(link === origin || link.startsWith(`${origin}/`))) {
    throw new Error('Email links must point to the site itself');
  }
}

function escape(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
