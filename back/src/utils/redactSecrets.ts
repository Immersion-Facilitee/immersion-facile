const secretKeyPattern = /password|secret|token|authorization|api[-_]?key/i;

export const redactedValue = "[REDACTED]";

const isSecretKey = (key: string): boolean => secretKeyPattern.test(key);

const redactUrlEncodedSecrets = (body: string): string => {
  const params = new URLSearchParams(body);
  if (![...params.keys()].some(isSecretKey)) return body;

  return new URLSearchParams(
    [...params.entries()].map(([key, value]): [string, string] => [
      key,
      isSecretKey(key) ? redactedValue : value,
    ]),
  ).toString();
};

export const redactSecrets = (value: unknown): unknown => {
  if (typeof value === "string") return redactUrlEncodedSecrets(value);
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (value !== null && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [
        key,
        isSecretKey(key) ? redactedValue : redactSecrets(nestedValue),
      ]),
    );
  return value;
};
