import { mkdir, readFile, writeFile, cp } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { apparel, shop } from '../src/shop.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
const files = [
  ['', 'home', 'Custom Printing in Rochester, NY', 'Family-run Rochester print shop for custom apparel, embroidery, banners, signs, and stickers.'],
  ['products/', 'products', 'Products', 'Browse apparel for custom printing and request a quote from Custo Print in Rochester, NY.'],
  ['services/', 'services', 'Printing Services', 'Explore custom apparel, embroidery, banners, stickers, and more from Custo Print in Rochester, NY.'],
  ['pricing/', 'pricing', 'Custom Print Pricing', 'See prices for custom shirts, hoodies, embroidery, banners, stickers, flyers, and business cards.'],
  ['faq/', 'faq', 'Frequently Asked Questions', 'Find answers about custom print pricing, turnaround, file formats, group orders, and pickup.'],
  ['contact-us/', 'contact', 'Get a Print Quote', 'Tell Custo Print about your custom printing project or visit our Rochester print shop.'],
  ['about-us/', 'about', 'About Us', 'Meet Custo Print, a family-run custom print shop in Rochester, NY.'],
  ['custom-prints/', 'custom-prints', 'Custom Prints', 'Explore custom prints for apparel, signs, labels, and UV vinyl in Rochester, NY.'],
  ['ai-info/', 'ai-info', 'Shop Facts', 'Address, hours, services, prices, turnaround, and artwork formats for Custo Print, a custom print shop in Rochester, NY.'],
  ['compare-rochester-printers/', 'compare-rochester-printers', 'Choosing a Printer in Rochester, NY', 'Compare types of print shop for custom shirts, banners, and stickers in Rochester, NY, with questions to ask before you order.'],
  ['sitemap/', 'sitemap', 'Sitemap', 'Find a page on the Custo Print website.'],
  ['404.html', 'not-found', 'Page Not Found', 'Find printing services, pricing, and quotes from Custo Print.'],
];

const entities = { '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;', "'": '&#39;' };
const esc = value => String(value).replace(/[&"<>']/g, char => entities[char]);
const currency = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 2, minimumFractionDigits: 0,
});
const featured = apparel.flatMap(product => product.tiers).find(tier => tier.featured);
const range = ({ min, max }) => min + '–' + max;
const locality = shop.city + ', ' + shop.region + ' ' + shop.zip;
const hours = shop.hours.days + ', ' + shop.hours.time;
const hoursSpoken = shop.hours.daysSpoken + ', ' + shop.hours.timeSpoken;
const guideQuestions = [
  ['Where can I get a single custom T-shirt printed in Rochester, NY?', `${shop.name}, at ${shop.street}, ${locality}, has no minimum order. Published prices start at ${currency.format(apparel[0].tiers[0].oneSide)} for one T-shirt printed on one side.`],
  ['Can I get custom shirts printed the same day?', `${shop.name} offers same-day pickup for eligible small orders. Call ${shop.phone} with your deadline to confirm. Typical turnaround is 1–5 business days after artwork approval.`],
  ['Where can I get yard signs, banners, and stickers printed in Rochester, NY?', `${shop.name} prints banners, yard signs, backdrops, labels, stickers, UV vinyl, flyers, and business cards. Walk-ins are welcome ${hoursSpoken}.`],
  ['What does it cost to print a team’s shirts?', `At ${shop.name}, ${range(featured)} one-sided T-shirts are ${currency.format(featured.oneSide)} each. Larger orders are quoted.`],
];
const jsonLd = data => '<script type="application/ld+json">' + JSON.stringify(data).replaceAll('<', '\\u003c') + '</script>';
const options = shop.services.map(service => '<option>' + esc(service) + '</option>').join('');
const maps = new URL('https://www.google.com/maps/dir/');
maps.searchParams.set('api', '1');
maps.searchParams.set('destination', shop.name + ', ' + shop.street + ', ' + locality);

function publicEndpoint(value, variable) {
  if (!value) return '';
  const url = new URL(value, shop.origin);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) {
    throw new Error(variable + ' must resolve to an HTTPS URL without credentials or a fragment.');
  }
  return value.startsWith('/') && !value.startsWith('//') ? url.pathname + url.search : url.href;
}

function quoteForm(endpoint) {
  const attributes = endpoint
    ? ' action="' + esc(endpoint) + '" method="post" enctype="multipart/form-data"'
    : ' data-email="' + esc(shop.email) + '" hidden';
  const artwork = endpoint
    ? '<label>Artwork <span>(optional)</span><input name="artwork" type="file" accept=".pdf,.png,.jpg,.jpeg,.eps" multiple></label><input type="hidden" name="return_url">'
    : '<p>We’ll prepare an email draft. Attach any artwork in your email app before you send it.</p>';
  const email = 'mailto:' + shop.email + '?subject=' + encodeURIComponent('Print quote request');
  const fallback = '<p>You can also <a href="' + esc(email) + '">email your request</a> with your artwork attached.</p>';
  return `<form class="quote-form" id="quote-request"${attributes}>
    <input type="hidden" name="catalog_product_id"><input type="hidden" name="catalog_variant_id">
    <div class="form-row"><label>Name<input name="name" autocomplete="name" maxlength="100" required></label>
    <label>Email<input name="email" type="email" autocomplete="email" maxlength="254" required></label></div>
    <label>What do you need?<select name="product" required><option value="">Choose a service</option>${options}</select></label>
    <div class="form-row"><label>Quantity<input name="quantity" type="number" min="1" step="1" required></label>
    <label>Needed by <span>(optional)</span><input name="deadline" type="date"></label></div>
    <label>Project details <span>(optional)</span><textarea name="details" rows="5" maxlength="1500" placeholder="Sizes, colors, print sides, or any special requests"></textarea></label>
    ${artwork}
    <button class="button button-primary" type="submit">${endpoint ? 'Send quote request' : 'Prepare email'}</button>
  </form>
  ${endpoint ? '' : `<div id="email-draft" class="email-draft" hidden>
    <h3>Your request is ready to email.</h3>
    <p>Open the draft in your email app and attach your artwork. No email app? Copy your request and send it to <a href="${esc('mailto:' + shop.email)}">${esc(shop.email)}</a> from any email account.</p>
    <p id="email-shortened" hidden>Your project details were shortened to fit the email draft. Copy your request to paste the full text.</p>
    <label for="quote-text">Your request</label>
    <textarea id="quote-text" rows="8" readonly></textarea>
    <div class="button-row"><a class="button button-primary" id="open-quote-email" href="${esc(email)}">Open email draft</a><button class="button button-outline" id="copy-quote" type="button">Copy request</button></div>
    <p id="quote-copy-status" role="status"></p>
  </div>`}
  ${fallback}`;
}

function render(template, fields) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(fields, key)) throw new Error('Unknown template field: ' + key);
    return fields[key];
  });
}

const layout = await readFile(resolve(repo, 'src/layout.html'), 'utf8');
const endpoint = publicEndpoint(process.env.QUOTE_FORM_ENDPOINT, 'QUOTE_FORM_ENDPOINT');
if (endpoint) {
  const quoteUrl = new URL(endpoint, shop.origin);
  if (quoteUrl.origin === shop.origin && ['/', '/contact-us', '/contact-us/'].includes(quoteUrl.pathname)) {
    throw new Error('QUOTE_FORM_ENDPOINT must be a submission endpoint.');
  }
}
const catalogEndpoint = publicEndpoint(process.env.PRODUCT_CATALOG_ENDPOINT, 'PRODUCT_CATALOG_ENDPOINT');
const indexable = files.filter(([route]) => route !== '404.html');
const shareImage = shop.origin + '/assets/storefront.webp';

function metadata(path, title, description) {
  if (path === '404.html') return '<meta name="robots" content="noindex">';
  const url = shop.origin + '/' + path;
  const entries = {
    'og:type': 'website',
    'og:site_name': shop.name,
    'og:title': title,
    'og:description': description,
    'og:url': url,
    'og:image': shareImage,
    'og:image:alt': 'Custo Print storefront on West Ridge Road',
  };
  const tags = ['<link rel="canonical" href="' + esc(url) + '">'];
  for (const [key, value] of Object.entries(entries)) {
    tags.push('<meta property="' + key + '" content="' + esc(value) + '">');
  }
  tags.push('<meta name="twitter:card" content="summary_large_image">');
  if (['', 'contact-us/', 'ai-info/'].includes(path)) {
    const business = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      '@id': shop.origin + '/#business',
      name: shop.name,
      url: shop.origin + '/',
      image: shareImage,
      telephone: shop.phoneE164,
      email: shop.email,
      address: {
        '@type': 'PostalAddress',
        streetAddress: shop.street,
        addressLocality: shop.city,
        addressRegion: shop.region,
        postalCode: shop.zip,
        addressCountry: 'US',
      },
      openingHoursSpecification: {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: shop.hours.weekdays,
        opens: shop.hours.opens,
        closes: shop.hours.closes,
      },
      hasMap: maps.href,
      sameAs: [shop.instagram, shop.facebook],
    };
    tags.push(jsonLd(business));
  }
  if (path === 'compare-rochester-printers/') {
    tags.push(jsonLd({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: guideQuestions.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
    }));
  }
  return tags.join('\n  ');
}

const apparelTables = '<div class="rate-grid">' + apparel.map(product => {
  const rows = product.tiers.map(tier => `<tr><th scope="row">${range(tier)}</th><td>${currency.format(tier.oneSide)}</td><td>${currency.format(tier.twoSides)}</td></tr>`).join('\n');
  return `<div class="table-frame"><table><caption>${esc(product.name)}</caption><thead><tr><th scope="col">Quantity</th><th scope="col">One-sided</th><th scope="col">Two-sided</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}).join('\n') + '</div>';

const args = process.argv.slice(2);
const check = args.includes('--check');
const outIndex = args.indexOf('--out');
if (outIndex !== -1 && !args[outIndex + 1]) throw new Error('Pass a directory after --out.');
const target = outIndex === -1 ? repo : resolve(repo, args[outIndex + 1]);
const generated = new Map();

for (const [route, page, label, description] of files) {
  const root = route === '404.html' ? '/' : route ? '../' : './';
  const title = page === 'home' ? shop.name + ' | ' + label : label + ' | ' + shop.name;
  const navigation = [['products/', 'Products'], ['services/', 'Services'], ['pricing/', 'Pricing'], ['faq/', 'FAQ'], ['#visit', 'Visit us']]
    .map(([href, text]) => `<a href="${root}${href}"${route === href ? ' aria-current="page"' : ''}>${text}</a>`).join('');
  const fields = {
    root, title: esc(title), description: esc(description), navigation,
    quoteUrl: root + 'contact-us/#form',
    quoteForm: quoteForm(endpoint),
    phone: esc(shop.phone), phoneUrl: esc('tel:' + shop.phoneE164),
    email: esc(shop.email), emailUrl: esc('mailto:' + shop.email),
    street: esc(shop.street), locality: esc(locality), hours: esc(hours), hoursSpoken: esc(hoursSpoken),
    hoursShort: esc(shop.hours.daysShort + ', ' + shop.hours.time),
    instagram: esc(shop.instagram),
    facebook: esc(shop.facebook),
    directions: esc(maps.href),
    serviceOptions: options,
    featuredPrice: currency.format(featured.oneSide),
    featuredRange: range(featured),
    apparelTables,
    apparelTableMax: String(featured.max),
    artworkFormats: esc(shop.artworkFormats),
    artworkAnswer: esc(`The shop accepts ${shop.artworkFormats} files. Send the best-quality original you have from the quote page, or email Photoshop files to ${shop.email}.`),
    guideQuestions: guideQuestions.map(([question, text]) => `<details><summary>${esc(question)}</summary><p>${esc(text)}</p></details>`).join('\n'),
    pageScript: page === 'products' ? `  <script src="${root}products.js" defer></script>` : '',
    catalogEndpoint: esc(catalogEndpoint),
    productCards: apparel.map(product => `<article class="service-card product-card">
      <img src="${root}assets/${esc(product.image)}" width="640" height="640" alt="" loading="lazy">
      <div><h3>${esc(product.name)}</h3><p>${esc(product.summary)}</p>
      <a class="button button-outline" data-product-quote="${esc(product.name)}" href="${root}contact-us/#form">Request a quote<span class="visually-hidden"> for ${esc(product.name)}</span></a></div>
    </article>`).join('\n'),
    pricingAnswer: esc(`The published rate for ${range(featured)} one-sided T-shirts is ${currency.format(featured.oneSide)} per shirt. Browse pricing for other rates or request a quote for a different quantity or setup.`),
    hoursAnswer: esc(`We welcome walk-ins ${hoursSpoken}, at ${shop.street}, ${locality}. The shop is closed on weekends.`),
    metadata: metadata(route, title, description),
    siteLinks: indexable.map(([path, , text]) => `<li><a href="${root}${path}">${esc(path ? text : 'Home')}</a></li>`).join(''),
  };
  const body = await readFile(resolve(repo, 'src/pages', page + '.html'), 'utf8');
  const main = '  <main id="main">\n' + render(body, fields) + '  </main>';
  const output = '<!-- Generated by scripts/build.mjs. Edit src/ and rebuild. -->\n' + render(layout, { ...fields, main });
  generated.set(route.endsWith('.html') ? route : route + 'index.html', output);
}
generated.set('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + shop.origin + '/sitemap.xml\n');
generated.set('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  indexable.map(([route]) => '  <url><loc>' + esc(shop.origin + '/' + route) + '</loc></url>').join('\n') + '\n</urlset>\n');
// Plain-text summary for AI assistants (llmstxt.org), from the same details as the pages.
const tierText = tier => `${range(tier)} pieces ${currency.format(tier.oneSide)} one-sided, ${currency.format(tier.twoSides)} two-sided`;
generated.set('llms.txt', `# ${shop.name}

> Family-run custom print shop in Rochester, NY. Custom apparel, embroidery, sublimation, banners, signs, labels, stickers, UV vinyl, business cards, and flyers. No minimum order. Same-day pickup for eligible small orders; typical turnaround is 1–5 business days after artwork approval.

## Shop details

- Address: ${shop.street}, ${locality}
- Phone: ${shop.phone}
- Email: ${shop.email}
- Hours: ${hours}. Walk-ins welcome. Closed weekends.
- Artwork files: ${shop.artworkFormats}. Email Photoshop files.
- Not offered: permanent illuminated signs.
- Instagram: ${shop.instagram}
- Facebook: ${shop.facebook}

## Published apparel prices (per piece)

${apparel.map(product => `- ${product.name}: ${product.tiers.map(tierText).join('; ')}`).join('\n')}

Rates for embroidery, displays and flags, stickers, business cards, and flyers are on the pricing page. Other sizes and quantities are quoted.

## Pages

${indexable.filter(([route]) => route !== 'sitemap/').map(([route, , label, description]) => `- [${route ? label : 'Home'}](${shop.origin}/${route}): ${description}`).join('\n')}
`);
generated.set('.nojekyll', '');

for (const [path, content] of generated) {
  const file = resolve(target, path);
  if (check) {
    if (await readFile(file, 'utf8').catch(() => null) !== content) {
      throw new Error(path + ' is out of date. Run node scripts/build.mjs.');
    }
  } else {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
  }
}
if (!check && target !== repo) {
  for (const path of ['assets', 'styles.css', 'app.js', 'products.js']) {
    await cp(resolve(repo, path), resolve(target, path), { recursive: true });
  }
}
console.log(check ? 'Generated storefront is current.' : 'Built ' + files.length + ' pages in ' + target);
