import {
  sanitizeHtmlForPdf,
  stripUnsafeHtmlForPdf,
} from "./sanitizeHtmlForPdf";

const allowedDomain = "immersion-facile.beta.gouv.fr";

describe("sanitizeHtmlForPdf", () => {
  it.each([
    {
      case: "clean HTML unchanged",
      input: "<h1>Hello</h1>",
      expected: "<h1>Hello</h1>",
    },
    {
      case: "strips inline script",
      input: '<p>ok</p><script>console.log("x")</script><p>end</p>',
      expected: "<p>ok</p><p>end</p>",
    },
    {
      case: "strips script with src",
      input:
        '<p>ok</p><script type="text/javascript" src="https://ext.com/inject.js"></script><p>end</p>',
      expected: "<p>ok</p><p>end</p>",
    },
    {
      case: "strips nested/overlapping script injections",
      input:
        '<p>ok</p><scr<script>alert("x")</script>ipt>alert("y")</script><p>end</p>',
      expected: "<p>ok</p><p>end</p>",
    },
    {
      case: "keeps allowed-domain stylesheet, removes external stylesheet",
      input: `<link rel="stylesheet" href="https://${allowedDomain}/assets/dsfr.css"><link rel="stylesheet" href="https://external.com/inject.css">`,
      expected: `<link rel="stylesheet" href="https://${allowedDomain}/assets/dsfr.css">`,
    },
    {
      case: "keeps subdomain stylesheet",
      input: `<link rel="stylesheet" href="https://api.${allowedDomain}/assets/style.css">`,
      expected: `<link rel="stylesheet" href="https://api.${allowedDomain}/assets/style.css">`,
    },
    {
      case: "strips prefix-attack link",
      input: `<link rel="stylesheet" href="https://${allowedDomain}.evil.com/x.css">`,
      expected: "",
    },
    {
      case: "strips link with domain in path",
      input: `<link rel="stylesheet" href="https://www.evil.com/${allowedDomain}/x.css">`,
      expected: "",
    },
    {
      case: "removes dns-prefetch and preconnect links",
      input:
        '<link rel="dns-prefetch" href="https://client.crisp.chat"><link rel="preconnect" href="https://client.crisp.chat">',
      expected: "",
    },
    {
      case: "removes non-stylesheet links even on allowed domain",
      input: `<link rel="icon" href="https://${allowedDomain}/favicon.ico"><link rel="manifest" href="https://${allowedDomain}/manifest.webmanifest"><link rel="apple-touch-icon" href="https://${allowedDomain}/icon.png">`,
      expected: "",
    },
    {
      case: "removes link tags without href",
      input: '<link rel="icon" type="image/png">',
      expected: "",
    },
    {
      case: "strips chrome_annotation keeping content",
      input: "<p>Hello <chrome_annotation>world</chrome_annotation></p>",
      expected: "<p>Hello world</p>",
    },
    {
      case: "strips crossorigin attribute from tags",
      input: `<link rel="stylesheet" crossorigin href="https://${allowedDomain}/assets/dsfr.css">`,
      expected: `<link rel="stylesheet" href="https://${allowedDomain}/assets/dsfr.css">`,
    },
    {
      case: "strips crossorigin='anonymous' attribute",
      input: `<link rel="stylesheet" crossorigin="anonymous" href="https://${allowedDomain}/assets/dsfr.css">`,
      expected: `<link rel="stylesheet" href="https://${allowedDomain}/assets/dsfr.css">`,
    },
    {
      case: "removes relative-path links (not absolutized)",
      input: '<link rel="stylesheet" href="/assets/app.css">',
      expected: "",
    },
    {
      case: "strips noscript blocks",
      input: "<p>ok</p><noscript><h1>Enable JS</h1></noscript><p>end</p>",
      expected: "<p>ok</p><p>end</p>",
    },
    {
      case: "strips iframes",
      input:
        '<p>ok</p><iframe src="https://tally.so/popup/abc" title="Tally"></iframe><p>end</p>',
      expected: "<p>ok</p><p>end</p>",
    },
    {
      case: "keeps dsfr color scheme style, strips other style tags",
      input:
        '<style id="dsfr-root-color-scheme">:root { color-scheme: light; }</style><style>@keyframes spin{0%{transform:rotate(0)}}</style><style data-emotion="css"></style>',
      expected:
        '<style id="dsfr-root-color-scheme">:root { color-scheme: light; }</style>',
    },
    {
      case: "full document with all injection types",
      input: [
        "<html><head>",
        `<link rel="stylesheet" href="https://${allowedDomain}/assets/dsfr.css">`,
        `<link rel="icon" href="https://${allowedDomain}/favicon.ico">`,
        '<link rel="stylesheet" href="https://gc.kis.v2.scr.kaspersky-labs.com/main.css">',
        '<link rel="dns-prefetch" href="https://client.crisp.chat">',
        '<link rel="dns-prefetch" href="/local-assets/test.css">',
        '<style id="dsfr-root-color-scheme">:root { color-scheme: light; }</style>',
        "<style>@keyframes spin{0%{transform:rotate(0)}}</style>",
        "</head><body>",
        "<p>Hello <chrome_annotation>world</chrome_annotation></p>",
        '<script>console.log("injected")</script>',
        "<noscript>Enable JS</noscript>",
        '<iframe src="https://tally.so/popup/abc"></iframe>',
        "</body></html>",
      ].join(""),
      expected: [
        "<html><head>",
        `<link rel="stylesheet" href="https://${allowedDomain}/assets/dsfr.css">`,
        '<style id="dsfr-root-color-scheme">:root { color-scheme: light; }</style>',
        "</head><body>",
        "<p>Hello world</p>",
        "</body></html>",
      ].join(""),
    },
  ])("$case", ({ input, expected }) => {
    expect(sanitizeHtmlForPdf(input, allowedDomain)).toBe(expected);
  });
});

describe("stripUnsafeHtmlForPdf", () => {
  it.each([
    {
      case: "strips inline script",
      input: '<p>ok</p><script>console.log("x")</script><p>end</p>',
      expected: "<p>ok</p><p>end</p>",
    },
    {
      case: "strips chrome_annotation keeping content",
      input: "<p>Hello <chrome_annotation>world</chrome_annotation></p>",
      expected: "<p>Hello world</p>",
    },
    {
      case: "keeps all link tags regardless of origin",
      input:
        '<link rel="stylesheet" href="https://immersion-facile.beta.gouv.fr/assets/dsfr.css"><link rel="stylesheet" href="https://external.com/inject.css">',
      expected:
        '<link rel="stylesheet" href="https://immersion-facile.beta.gouv.fr/assets/dsfr.css"><link rel="stylesheet" href="https://external.com/inject.css">',
    },
    {
      case: "strips noscript, iframes and non-essential styles",
      input:
        '<style id="dsfr-root-color-scheme">:root{}</style><style>.tally{}</style><noscript>x</noscript><iframe src="https://x.test"></iframe><p>ok</p>',
      expected: '<style id="dsfr-root-color-scheme">:root{}</style><p>ok</p>',
    },
  ])("$case", ({ input, expected }) => {
    expect(stripUnsafeHtmlForPdf(input)).toBe(expected);
  });
});
