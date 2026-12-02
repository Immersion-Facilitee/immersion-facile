const isSecretKey = (key: string): boolean =>
  /password|secret|token|authorization|api[-_]?key/i.test(key);

const redact = <T>(entries: [string, T][]): [string, T | string][] =>
  entries.map(([key, value]) => [key, isSecretKey(key) ? "[REDACTED]" : value]);

export const redactSecrets = (value: unknown): unknown => {
  if (typeof value === "string") {
    const params = [...new URLSearchParams(value).entries()];
    return params.some(([key]) => isSecretKey(key))
      ? new URLSearchParams(redact(params)).toString()
      : value;
  }
  if (value !== null && typeof value === "object")
    return Object.fromEntries(redact(Object.entries(value)));
  return value;
};
