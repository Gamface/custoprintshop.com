# Custo Print website

A static storefront for Custo Print in Rochester, NY. The site includes the homepage, services, pricing, FAQ, and a browser-based assistant for common questions and quote briefs.

## Run locally

Serve the repository root with any static HTTP server. For example:

```sh
python3 -m http.server 3000
```

The site uses relative asset and navigation links, so it can be hosted at a domain root or under a repository subpath.

## Shop operations

- Quote links open the shop's current Design Request Form at `https://custoprintshop.com/contact-us/#form`. Leave that route and its artwork uploader available when changing hosting.
- A visitor can create and copy a project brief in the assistant before opening the live form. The brief stays in the browser until the visitor copies or submits it.
- Update the pricing page and the assistant's pricing answer together when the shop changes rates. The published source is `https://custoprintshop.com/services/#pricing`.
- This build uses local FAQ answers and has no hosted AI service or Design Lab code.
