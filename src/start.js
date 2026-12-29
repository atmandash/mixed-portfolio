// The enquiry form.
// Sending is not connected yet. When it is, put the form service's address in ENDPOINT and every enquiry will reach
// the inbox by email. Until then the last screen says so, rather than telling people their enquiry was received.
const ENDPOINT = '';
const TO = ['astrovoyage388@gmail.com', 'suyash1527@gmail.com'];

const form = document.querySelector('#enquiry'), done = document.querySelector('#done'), failed = document.querySelector('#failed');
const button = form.querySelector('[type=submit]');
const LABELS = { name: 'Name', phone: 'Phone', email: 'Email', company: 'Business', need: 'Needs', budget: 'Budget', when: 'Timeline', link: 'Website', reply: 'Reply by', details: 'Details' };

const RULES = {
  name: (v) => v.length > 1 || 'Please enter your name.',
  phone: (v) => (/^[+\d][\d\s().-]*$/.test(v) && /^\d{8,15}$/.test(v.replace(/\D/g, ''))) || 'Please enter a full phone number, with the area or country code.',
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || 'Please enter an email address like name@example.com.',
  need: (v) => !!v || 'Please choose what you need.',
  details: (v) => v.length > 9 || 'Please add a sentence or two about the project.',
  budget: (v) => !!v || 'Please choose a budget, or “Not sure yet”.',
  when: (v) => !!v || 'Please choose a time.',
  reply: (v) => !!v || 'Please choose how we should reply.',
};
const value = (n) => (new FormData(form).get(n) || '').trim();

function check(name) {
  const ok = RULES[name](value(name)), bad = ok !== true, box = document.querySelector(`#f-${name}`), note = document.querySelector(`#e-${name}`);
  box.classList.toggle('bad', bad);
  note.hidden = !bad;
  note.textContent = bad ? ok : '';
  box.querySelectorAll('input, textarea').forEach((i) => i.setAttribute('aria-invalid', bad));
  return !bad;
}
// Problems show once someone leaves a field they filled in, and clear as soon as they are fixed.
form.addEventListener('focusout', (e) => { if (RULES[e.target.name] && e.target.type !== 'radio' && e.target.value) check(e.target.name); });
form.addEventListener('input', (e) => { if (RULES[e.target.name] && document.querySelector(`#f-${e.target.name}`).classList.contains('bad')) check(e.target.name); });

const summary = () => Object.entries(LABELS).filter(([n]) => value(n)).map(([n, l]) => (n === 'details' ? `\n${value(n)}` : `${l}: ${value(n)}`)).join('\n');

function finish(title, text) {
  form.hidden = true;
  done.hidden = false;
  done.querySelector('h2').textContent = title;
  done.querySelector('.lead').textContent = text;
  done.focus({ preventScroll: true });
  scrollTo({ top: 0 });
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  failed.hidden = true;
  const wrong = Object.keys(RULES).filter((n) => !check(n));
  if (wrong.length) {
    // The first problem in reading order gets the focus.
    const first = [...form.querySelectorAll('.bad')][0];
    first.querySelector('input, textarea').focus({ preventScroll: true });
    first.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    return;
  }
  if (value('website2')) return finish('Thank you.', 'Your enquiry has been sent.'); // only bots fill the hidden field
  const subject = `Project enquiry: ${value('need')}, from ${value('name')}`;

  if (!ENDPOINT) return finish('Thanks, that’s everything.', `Online sending isn’t switched on yet. To reach us now, email ${TO.join(' or ')}.`);

  button.disabled = true;
  button.firstElementChild.textContent = 'Sending';
  try {
    const data = Object.fromEntries(Object.entries(LABELS).filter(([n]) => value(n)).map(([n]) => [n, value(n)]));
    const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ subject, ...data }) });
    if (!res.ok) throw new Error(res.status);
    finish('Thank you. We’ve got it.', `We’ll read it and reply by ${value('reply') === 'WhatsApp' ? 'WhatsApp' : value('reply').toLowerCase()}.`);
  } catch {
    failed.textContent = `That didn’t send. Your answers are still here, so please try again, or email ${TO.join(' or ')}.`;
    failed.hidden = false;
  } finally {
    button.disabled = false;
    button.firstElementChild.textContent = 'Send enquiry';
  }
});

document.querySelector('#copy').addEventListener('click', async () => {
  const note = document.querySelector('#copied');
  try { await navigator.clipboard.writeText(summary()); note.textContent = 'Copied. Paste it into an email or message.'; } catch { note.textContent = summary(); }
});
