# Custo Print website

A static storefront for Custo Print in Rochester, NY. It includes services, pricing, FAQs, quotes, and a browser-based assistant.

## Build and preview

Requires Node.js 20 or newer. There are no package dependencies.

```sh
node scripts/build.mjs             # refresh the tracked HTML, sitemap, robots.txt, and llms.txt
node scripts/build.mjs --check     # verify the tracked pages match the source
node scripts/build.mjs --out dist  # produce a standalone static deploy directory
python3 -m http.server 3000 --directory dist
```

Edit `src/layout.html` for shared navigation, footer, and assistant markup, `src/pages/` for page content, and `src/shop.mjs` for shop details and apparel rates. The build generates the featured price on the homepage, the apparel table, and the assistant answer from the same tier. The shop facts page (`/ai-info/`), the printing guide (`/compare-rochester-printers/`), and `/llms.txt` use the same details, so update `src/shop.mjs` rather than those pages.

## Quotes and artwork

Quote links resolve to `/contact-us/#form` in the storefront. By default, the page prepares an email to the shop. Customers review it and attach artwork in their email app. The direct email link is always available.

To enable online artwork uploads, build with the shop's verified multipart quote endpoint:

```sh
QUOTE_FORM_ENDPOINT=https://YOUR-QUOTE-SERVICE/requests node scripts/build.mjs --out dist
```

The endpoint receives `name`, `email`, `product`, `quantity`, optional `deadline` and `details`, optional repeated `artwork` files (PDF, PNG, JPG or EPS), and `return_url`, the address of the page the form is on, so the service can link back to it. The service should only use `return_url` if it belongs to the storefront. It must validate input and uploads server-side, accept requests from the storefront, and give customers a success or retry response. Test delivery and attachment handling in staging before enabling the endpoint. Keep credentials on the server.

## Preview site (GitHub Pages)

Every push to `main` publishes the site to https://gamface.github.io/custoprintshop.com/ through `.github/workflows/pages.yml`. To connect the preview to the Custoprint web app, add these repository variables under **Settings → Secrets and variables → Actions → Variables**, then run the workflow again (or push to `main`):

- `PRODUCT_CATALOG_ENDPOINT`, for example `https://app.custoprintshop.com/api/catalog`
- `QUOTE_FORM_ENDPOINT`, for example `https://app.custoprintshop.com/api/public/storefront-quotes`

The web app must also allow the preview's origin: add `https://gamface.github.io` to `STOREFRONT_ORIGINS` in its settings. Without the variables, the preview builds the email-draft version.

## Hosting and migration

- Deploy `dist/` to the root of the storefront domain. Configure the host to serve `404.html` with HTTP 404 for unknown routes.
- The storefront keeps the public paths listed in the previous WordPress sitemap, including `/contact-us/`, `/about-us/`, `/custom-prints/`, and `/sitemap/`. Configure the hosting layer to normalize slashless paths with a permanent redirect if needed. Map any additional URLs found in analytics or Search Console before cutover.
- Submit `https://custoprintshop.com/sitemap.xml` after deployment and verify that canonical URLs match the production host.

## Product catalog

The Products page works with the built-in apparel categories until the shop exposes a public catalog. To connect the backend, build with a read-only HTTPS endpoint or a same-origin path:

```sh
PRODUCT_CATALOG_ENDPOINT=/api/catalog node scripts/build.mjs --out dist
```

The endpoint should return JSON in this shape:

```json
{
  "products": [
    {
      "id": "tee-2000",
      "name": "Heavy Cotton Tee",
      "description": "Crew-neck cotton T-shirt.",
      "imageUrl": "https://catalog.example.com/approved/tee-2000.webp",
      "designLabUrl": "https://app.example.com/#/product?variant=tee-2000:white",
      "variants": [
        {
          "id": "tee-2000-black-m",
          "color": "Black",
          "size": "M",
          "availability": "available",
          "designLabUrl": "https://app.example.com/#/product?variant=tee-2000:black"
        }
      ]
    }
  ]
}
```

Use stable public IDs from the backend. Variant availability supports `available`, `out_of_stock`, and `check_with_shop`. The browser sends a credential-free GET. If the endpoint is on a different origin, configure CORS for the storefront origin. Keep supplier credentials and internal pricing on the backend, and use images approved for public display.

`designLabUrl` is optional. A product that has one gets a **Design it online** button, and choosing a variant switches the button to that variant's link if it has one. Links must use HTTPS; plain HTTP works only for `localhost` during development.

The selected product and variant carry over to the quote form as `catalog_product_id` and `catalog_variant_id`. The quote endpoint should verify them against its catalog. The default email flow includes those references in the draft.
