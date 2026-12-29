// Getting in touch. The links open the visitor's own email app with a message ready in it; nothing is sent until they send it there.
// No address is written in the code: the visitor types who it is for.

export function mailAbout(him: string) {
  const subject = 'I want a Keeply', body = `Hi! I saw Keeply and I want one.\r\n\r\nMine should be ${him}.\r\n\r\n`;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
