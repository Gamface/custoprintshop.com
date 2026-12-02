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

if (assistant && launcher && typeof assistant.showModal === 'function') {
  const answers = {
    pricing: 'The published rate for 10–25 one-sided T-shirts is $18 per shirt. See the pricing page for other quantities and products. The shop can confirm a quote for 26 or more shirts or a different print setup.',
    rush: 'Same-day pickup is available for eligible small orders. Typical turnaround is 1–5 business days after artwork approval. Let the shop know your deadline so they can confirm.',
    artwork: 'The shop accepts PDF, JPEG, Photoshop, and EPS files. Attach the best-quality original you have to the Design Request Form.',
    hours: 'We welcome walk-ins Monday through Friday, 11 AM to 6 PM, at 1600 W Ridge Rd, Suite 5, Rochester, NY. The shop is closed on weekends.',
    minimum: 'You can order a single custom printed item. Ask the shop about availability for your item and print method.',
    order: 'Use the Design Request Form to send details and upload artwork. The shop will confirm your price and pickup time.',
    fallback: 'The shop can help with that. Prepare a quote brief below or call 585-434-5015.',
  };
  const topics = [
    ['minimum', /\b(minimum|one (?:item|shirt|piece)|single|just one)\b/i],
    ['pricing', /\b(price|prices|pricing|cost|costs|much|rate|rates|bulk|estimate)\b/i],
    ['rush', /\b(same.?day|rush|turnaround|ready|how (?:fast|long)|deadline|tomorrow)\b/i],
    ['artwork', /\b(artwork|file|files|upload|format|formats|pdf|jpeg|eps|photoshop)\b/i],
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
    event.preventDefault();
    const values = new FormData(briefForm);
    const project = ['Print request', 'Service: ' + values.get('product'), 'Quantity: ' + values.get('quantity')];
    if (values.get('deadline')) project.push('Needed by: ' + values.get('deadline'));
    const notes = values.get('details').trim();
    if (notes) project.push('Details: ' + notes);
    output.value = project.join('\n');
    result.hidden = false;
    output.focus();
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
