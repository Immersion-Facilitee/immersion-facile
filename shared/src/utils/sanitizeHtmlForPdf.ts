const scriptTagRegex =
  /<script\b[^<]*(?:(?!<\/script[^>]*>)<[^<]*)*<\/script[^>]*>/gi;
const linkTagRegex = /<link\b[^>]*>/gi;
const hrefRegex = /\bhref=["']([^"']*)["']/i;
const relStylesheetRegex = /\brel=["']stylesheet["']/i;
const chromeAnnotationRegex =
  /<chrome_annotation\b[^>]*>([\s\S]*?)<\/chrome_annotation>/gi;
const noscriptTagRegex = /<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi;
const iframeTagRegex = /<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi;
const styleTagRegex = /<style\b([^>]*)>([\s\S]*?)<\/style>/gi;
const dsfrColorSchemeStyleIdRegex = /\bid=["']dsfr-root-color-scheme["']/i;
const crossoriginRegex = /\s+crossorigin(?:=["'][^"']*["'])?/gi;

const isAllowedLinkHref = (href: string, allowedDomain: string): boolean => {
  try {
    const hostname = new URL(href).hostname;
    return hostname === allowedDomain || hostname.endsWith(`.${allowedDomain}`);
  } catch {
    return false;
  }
};

const replaceUntilStable = (input: string, regex: RegExp): string => {
  const next = input.replace(regex, "");
  return next === input ? next : replaceUntilStable(next, regex);
};

const keepEssentialStyleTags = (htmlContent: string): string =>
  htmlContent.replace(styleTagRegex, (fullMatch, attributes: string) =>
    dsfrColorSchemeStyleIdRegex.test(attributes) ? fullMatch : "",
  );

export const stripUnsafeHtmlForPdf = (htmlContent: string): string =>
  keepEssentialStyleTags(
    replaceUntilStable(htmlContent, scriptTagRegex)
      .replace(chromeAnnotationRegex, "$1")
      .replace(noscriptTagRegex, "")
      .replace(iframeTagRegex, ""),
  );

export const sanitizeHtmlForPdf = (
  htmlContent: string,
  allowedDomain: string,
): string =>
  stripUnsafeHtmlForPdf(htmlContent)
    .replace(linkTagRegex, (fullMatch) => {
      if (!relStylesheetRegex.test(fullMatch)) return "";
      const hrefMatch = hrefRegex.exec(fullMatch);
      if (!hrefMatch) return "";
      return isAllowedLinkHref(hrefMatch[1], allowedDomain) ? fullMatch : "";
    })
    .replace(crossoriginRegex, "");
