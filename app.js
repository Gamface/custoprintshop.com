const nav = document.querySelector('#primary-nav');
const menu = document.querySelector('.menu-toggle');

if (nav && menu) {
  document.documentElement.classList.add('has-menu');
  function closeMenu() {
    menu.setAttribute('aria-expanded', 'false');
    nav.classList.remove('menu-open');
  }

  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') === 'false';
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('menu-open', open);
  });
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      menu.focus();
    }
  });
}

const assistant = document.querySelector('#assistant');
const launcher = document.querySelector('[data-ask]');
const draftKey = 'custoprint.quote-brief';

function isCatalogId(value) {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9._:-]{0,79}$/i.test(value);
}

function saveQuoteDraft(draft) {
  try {
    sessionStorage.setItem(draftKey, JSON.stringify(draft));
  } catch {
    // Quote links still work when browser storage is unavailable.
  }
}

const shopDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
});
const readableDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

function todayForShop() {
  const parts = Object.fromEntries(shopDate.formatToParts(new Date()).map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join('-');
}

for (const deadline of document.querySelectorAll('input[name="deadline"]')) {
  const refreshMinimum = () => { deadline.min = todayForShop(); };
  refreshMinimum();
  deadline.addEventListener('focus', refreshMinimum);
  deadline.form.addEventListener('submit', event => {
    refreshMinimum();
    if (!deadline.reportValidity()) event.preventDefault();
  });
}

function readProject(form) {
  const values = new FormData(form);
  return {
    product: values.get('product'),
    quantity: values.get('quantity'),
    deadline: values.get('deadline'),
    details: values.get('details').trim(),
    catalogProductId: values.get('catalog_product_id'),
    catalogVariantId: values.get('catalog_variant_id'),
  };
}

function projectLines({ product, quantity, deadline, details }) {
  const lines = ['Service: ' + product, 'Quantity: ' + quantity];
  if (deadline) {
    const [year, month, day] = deadline.split('-').map(Number);
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    lines.push('Needed by: ' + (Number.isNaN(date.getTime()) ? deadline : readableDate.format(date)));
  }
  if (details) lines.push('Details: ' + details);
  return lines;
}

if (assistant && launcher && typeof assistant.showModal === 'function') {
  const answers = {
    pricing: assistant.dataset.pricingAnswer,
    rush: 'Same-day pickup is available for eligible small orders. Typical turnaround is 1–5 business days after artwork approval. Let the shop know your deadline so they can confirm.',
    artwork: 'The shop accepts PDF, JPEG, Photoshop, and EPS files. Use the quote page to send the best-quality original you have.',
    hours: assistant.dataset.hoursAnswer,
    minimum: 'You can order a single custom printed item. Ask the shop about availability for your item and print method.',
    order: 'Use the quote page to send your project details and artwork. The shop will confirm your price and pickup time.',
    thanks: 'You’re welcome!',
    fallback: 'The shop can help with that. Prepare a quote brief below or call ' + assistant.dataset.phone + '.',
  };
  const topics = [
    ['thanks', /^(?:thanks|thank you)(?: so much| a lot)?[.!\s]*$/i],
    ['pricing', /\b(price|prices|pricing|cost|costs|how much|rate|rates|bulk|estimate)\b/i],
    ['minimum', /\b(minimum|one (?:item|shirt|piece)|single|just one)\b/i],
    ['artwork', /\b(artwork|file|files|upload|format|formats|pdf|jpeg|eps|photoshop)\b/i],
    ['rush', /\b(same.?day|rush|turnaround|ready|how (?:fast|long)|deadline|tomorrow)\b/i],
    ['hours', /\b(open|closed|hours|located|address|walk.?in|saturday|sunday|where)\b/i],
    ['order', /\b(order|quote|contact|send|submit)\b/i],
  ];

  const answer = assistant.querySelector('.assistant-answer');
  const question = assistant.querySelector('#question');
  const brief = assistant.querySelector('#project-brief');
  const briefForm = assistant.querySelector('#brief-form');
  const result = assistant.querySelector('#brief-result');
  const output = assistant.querySelector('#brief-text');
  const status = assistant.querySelector('#brief-status');
  let opener = launcher;

  function showAnswer(topic) {
    answer.textContent = answers[topic];
    answer.hidden = false;
  }

  function openAssistant(trigger) {
    opener = trigger;
    assistant.showModal();
  }

  launcher.hidden = false;
  launcher.addEventListener('click', () => openAssistant(launcher));
  assistant.querySelector('.assistant-close').addEventListener('click', () => assistant.close());
  assistant.addEventListener('close', () => opener.focus());
  assistant.querySelectorAll('[data-answer]').forEach(button => {
    button.addEventListener('click', () => showAnswer(button.dataset.answer));
  });
  assistant.querySelector('#assistant-question').addEventListener('submit', event => {
    event.preventDefault();
    const topic = topics.find(([, pattern]) => pattern.test(question.value.trim()));
    showAnswer(topic ? topic[0] : 'fallback');
    question.value = '';
  });

  document.querySelectorAll('[data-brief-product]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      brief.open = true;
      briefForm.elements.namedItem('product').value = link.dataset.briefProduct;
      result.hidden = true;
      openAssistant(link);
      briefForm.elements.namedItem('quantity').focus();
    });
  });

  briefForm.addEventListener('input', () => {
    result.hidden = true;
    status.textContent = '';
  });
  briefForm.addEventListener('submit', event => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    output.value = ['Print request', ...projectLines(readProject(briefForm))].join('\n');
    result.hidden = false;
    output.focus();
  });

  assistant.querySelector('#use-brief').addEventListener('click', event => {
    const draft = readProject(briefForm);
    const form = document.querySelector('#quote-request');
    if (!form || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      saveQuoteDraft(draft);
      return;
    }
    // Already on the quote page: a same-page link would only scroll, so fill the form directly.
    event.preventDefault();
    fillQuoteForm(form, draft);
    opener = form.elements.namedItem('quantity');
    assistant.close();
  });

  assistant.querySelector('#copy-brief').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(output.value);
      status.textContent = 'Brief copied.';
    } catch {
      output.focus();
      output.select();
      status.textContent = 'The brief is selected. Copy it using your browser or keyboard.';
    }
  });
}

function fillQuoteForm(form, draft) {
  for (const name of ['product', 'quantity', 'deadline', 'details']) {
    if (typeof draft[name] === 'string') form.elements.namedItem(name).value = draft[name];
  }
  const productId = isCatalogId(draft.catalogProductId) ? draft.catalogProductId : '';
  form.elements.namedItem('catalog_product_id').value = productId;
  form.elements.namedItem('catalog_variant_id').value =
    productId && isCatalogId(draft.catalogVariantId) ? draft.catalogVariantId : '';
  // Setting values from code fires no input event; send one so any prepared email draft is hidden.
  form.dispatchEvent(new Event('input', { bubbles: true }));
}

// Mail apps (Outlook on Windows in particular) can cut off or refuse links much longer than ~2,000 characters.
const mailtoLimit = 1900;

function mailtoHref(address, body) {
  return 'mailto:' + address + '?subject=' + encodeURIComponent('Print quote request') +
    '&body=' + encodeURIComponent(body.join('\r\n'));
}

function shortenedMailto(address, buildBody, details) {
  const full = mailtoHref(address, buildBody(details));
  if (full.length <= mailtoLimit || !details) return { href: full, shortened: false };
  const characters = Array.from(details);
  const note = '… (shortened to fit this email)';
  let low = 0;
  let high = characters.length;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const href = mailtoHref(address, buildBody(characters.slice(0, middle).join('').trimEnd() + note));
    if (href.length <= mailtoLimit) low = middle;
    else high = middle - 1;
  }
  const trimmed = low ? characters.slice(0, low).join('').trimEnd() + note : '';
  return { href: mailtoHref(address, buildBody(trimmed)), shortened: true };
}

const quoteForm = document.querySelector('#quote-request');
if (quoteForm) {
  // Lets the quote service link back to this page; browsers send only the site's origin across sites.
  const returnUrl = quoteForm.elements.namedItem('return_url');
  if (returnUrl) returnUrl.value = location.href.split('#')[0];

  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey));
    if (draft) {
      fillQuoteForm(quoteForm, draft);
      sessionStorage.removeItem(draftKey);
    }
  } catch {
    // A blocked browser storage setting still allows a manually entered quote.
  }

  quoteForm.elements.namedItem('product').addEventListener('change', () => {
    quoteForm.elements.namedItem('catalog_product_id').value = '';
    quoteForm.elements.namedItem('catalog_variant_id').value = '';
  });

  if (quoteForm.dataset.email) {
    const emailDraft = document.querySelector('#email-draft');
    const emailLink = document.querySelector('#open-quote-email');
    const fullText = document.querySelector('#quote-text');
    const shortenedNote = document.querySelector('#email-shortened');
    const copyButton = document.querySelector('#copy-quote');
    const copyStatus = document.querySelector('#quote-copy-status');
    quoteForm.hidden = false;
    quoteForm.addEventListener('input', () => {
      emailDraft.hidden = true;
      if (copyStatus) copyStatus.textContent = '';
    });
    quoteForm.addEventListener('submit', event => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      const values = new FormData(quoteForm);
      const project = readProject(quoteForm);
      const buildBody = details => {
        const productInfo = projectLines({ ...project, details });
        if (isCatalogId(project.catalogProductId)) productInfo.push('Catalog product: ' + project.catalogProductId);
        if (isCatalogId(project.catalogVariantId)) productInfo.push('Catalog variant: ' + project.catalogVariantId);
        return [
          'Hi Custo Print,', '', 'I’d like a quote for this project:', '',
          ...productInfo, '',
          'Name: ' + values.get('name').trim(), 'Email: ' + values.get('email').trim(),
        ];
      };
      const { href, shortened } = shortenedMailto(quoteForm.dataset.email, buildBody, project.details);
      emailLink.href = href;
      if (fullText) fullText.value = buildBody(project.details).join('\n');
      if (shortenedNote) shortenedNote.hidden = !shortened;
      emailDraft.hidden = false;
      emailLink.focus();
    });
    copyButton?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(fullText.value);
        copyStatus.textContent = 'Request copied. Paste it into an email to ' + quoteForm.dataset.email + '.';
      } catch {
        fullText.focus();
        fullText.select();
        copyStatus.textContent = 'The request is selected. Copy it using your browser or keyboard.';
      }
    });
  }
}
