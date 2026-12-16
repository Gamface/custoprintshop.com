(function () {
  const catalog = document.querySelector('#product-catalog');
  const status = catalog.querySelector('#catalog-status');
  const fallback = catalog.querySelector('#catalog-fallback');
  const live = catalog.querySelector('#catalog-live');

  const availability = {
    available: 'Available',
    out_of_stock: 'Out of stock',
    check_with_shop: 'Check with the shop',
  };

  function label(value, limit) {
    return typeof value === 'string' ? value.trim().slice(0, limit) : '';
  }

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }

  function setStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function addQuoteAction(link, product, getVariant = () => undefined) {
    link.addEventListener('click', () => {
      const variant = getVariant();
      const details = ['Product: ' + product.name];
      if (variant) details.push('Option: ' + variant.name);
      saveQuoteDraft({
        product: 'Custom apparel',
        details: details.join('\n'),
        catalogProductId: product.id,
        catalogVariantId: variant?.id,
      });
    });
  }

  for (const link of fallback.querySelectorAll('[data-product-quote]')) {
    addQuoteAction(link, { name: link.dataset.productQuote });
  }

  function normalize(item, base) {
    const name = label(item?.name, 120);
    if (!name || !isCatalogId(item?.id)) return;
    const variants = new Map();
    if (Array.isArray(item.variants)) {
      for (const option of item.variants) {
        if (!isCatalogId(option?.id) || variants.has(option.id)) continue;
        const name = [label(option.color, 60), label(option.size, 40)].filter(Boolean).join(' / ');
        if (!name) continue;
        variants.set(option.id, {
          id: option.id,
          name,
          designLabUrl: getLinkUrl(option.designLabUrl, base),
          availability: Object.hasOwn(availability, option.availability)
            ? availability[option.availability]
            : availability.check_with_shop,
        });
      }
    }
    return {
      id: item.id,
      name,
      description: label(item.description, 400),
      imageUrl: item.imageUrl,
      designLabUrl: getLinkUrl(item.designLabUrl, base),
      variants,
    };
  }

  function getImageUrl(value, base) {
    if (typeof value !== 'string' || !value.trim()) return;
    try {
      const url = new URL(value, base);
      if (url.protocol === 'https:' || url.origin === location.origin && url.protocol === 'http:') {
        return url.href;
      }
    } catch {
      // Leave the card text-only if its image URL is unusable.
    }
  }

  // Design Lab links must be https, except a local web app (http://localhost) during development.
  function getLinkUrl(value, base) {
    if (typeof value !== 'string' || !value.trim()) return;
    try {
      const url = new URL(value, base);
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
      if (url.protocol === 'https:' || url.protocol === 'http:' && local) return url.href;
    } catch {
      // Leave out the Design Lab button if the link is unusable.
    }
  }

  function renderProduct(product, base) {
    const card = element('article');
    card.className = 'service-card product-card';
    const imageUrl = getImageUrl(product.imageUrl, base);
    if (imageUrl) {
      const image = element('img');
      image.src = imageUrl;
      image.alt = '';
      image.width = 640;
      image.height = 640;
      image.loading = 'lazy';
      image.referrerPolicy = 'no-referrer';
      image.addEventListener('error', () => image.remove(), { once: true });
      card.append(image);
    }

    const body = element('div');
    body.append(element('h3', product.name));
    if (product.description) body.append(element('p', product.description));

    const select = element('select');
    if (product.variants.size) {
      const control = element('label', 'Color / size');
      control.className = 'product-option';
      control.append(select);
      select.append(new Option('Choose an option', ''));
      for (const option of product.variants.values()) {
        select.append(new Option(option.name + ' — ' + option.availability, option.id));
      }
      body.append(control);
    }

    const actions = element('div');
    actions.className = 'button-row';
    if (product.designLabUrl) {
      const design = element('a', 'Design it online');
      design.className = 'button button-primary';
      design.href = product.designLabUrl;
      const designContext = element('span', ': ' + product.name);
      designContext.className = 'visually-hidden';
      design.append(designContext);
      // Open the Design Lab on the chosen color when the feed gives a link for it.
      select.addEventListener('change', () => {
        design.href = product.variants.get(select.value)?.designLabUrl || product.designLabUrl;
      });
      actions.append(design);
    }

    const link = element('a', 'Request a quote');
    link.className = 'button button-outline';
    link.href = catalog.dataset.quoteUrl;
    const linkContext = element('span', ' for ' + product.name);
    linkContext.className = 'visually-hidden';
    link.append(linkContext);
    addQuoteAction(link, product, () => product.variants.get(select.value));
    actions.append(link);
    body.append(actions);
    card.append(body);
    return card;
  }

  async function loadCatalog(endpoint) {
    setStatus('Checking product availability…');
    try {
      const response = await fetch(endpoint, {
        credentials: 'omit',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(6500),
      });
      if (!response.ok) throw new Error('Catalog request failed.');
      const data = await response.json();
      if (!Array.isArray(data.products)) throw new Error('Invalid catalog response.');
      const products = new Map();
      for (const item of data.products) {
        const product = normalize(item, response.url);
        if (product && !products.has(product.id)) products.set(product.id, product);
      }
      if (products.size === 0) {
        setStatus('There are no catalog items to show right now. You can still request a quote below.');
        return;
      }

      const cards = Array.from(products.values(), product => renderProduct(product, response.url));
      live.replaceChildren(...cards);
      live.hidden = false;
      fallback.hidden = true;
      setStatus('');
    } catch {
      setStatus('Live availability is temporarily unavailable. You can still request a quote below.');
    }
  }

  if (catalog.dataset.endpoint) loadCatalog(catalog.dataset.endpoint);
})();
