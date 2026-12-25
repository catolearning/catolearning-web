import 'server-only';

// What Claude reads never holds anyone's email, phone number or IP address (the owner's choice).
// Fields known to carry them are hidden by name everywhere; emails, phone numbers and IPs written
// inside other text are hidden too, except in the site's own content (`plain`), where the site's
// published contact details are fine and a hidden bit could be saved back over the real text.

const EMAIL = '[hidden email]';
const PHONE = '[hidden phone]';
const IP = '[hidden IP]';

const BY_NAME: Record<string, string> = {
  email: EMAIL,
  payerEmail: EMAIL,
  phone: PHONE,
  payerContact: PHONE,
  otherPhones: PHONE,
  ip: IP,
  to: '[hidden contact]',
};

// UPI addresses (name@bank) look like emails and are just as personal. %40 is an @ inside a link.
const EMAILS = /[\w.+-]+(?:@|%40)[\w-]+(?:\.[\w-]+)*/gi;
// Indian mobile numbers however they're spaced, and any number written with its + country code.
const PHONES = /(?<![\w./-])(?:(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}|\+\d[\d\s-]{7,15}\d)(?![\w-])/g;
const IPS = /(?<![\w./])(?:\d{1,3}\.){3}\d{1,3}(?![\w.])/g;

const hideInText = (text: string) => text.replace(EMAILS, EMAIL).replace(PHONES, PHONE).replace(IPS, IP);

export function mask(value: unknown, plain = false): unknown {
  if (typeof value === 'string') return plain ? value : hideInText(value);
  if (Array.isArray(value)) return value.map((item) => mask(item, plain));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => {
      const hidden = BY_NAME[key];
      // An empty one still says there's none on record.
      if (hidden) return [key, item == null || item === '' || (Array.isArray(item) && !item.length) ? item : hidden];
      return [key, mask(item, plain)];
    })
  );
}

/** Long text cut short in a list ends with this; like hidden details, it must never be saved back. */
export const SHORTENED = '[shortened]';
const MARKERS = [EMAIL, PHONE, IP, BY_NAME.to, SHORTENED];

/** The marker found in what Claude wants to save, if any: saving it would overwrite the real text. */
export const markerIn = (value: unknown) => {
  const text = JSON.stringify(value) ?? '';
  return MARKERS.find((marker) => text.includes(marker)) ?? null;
};
