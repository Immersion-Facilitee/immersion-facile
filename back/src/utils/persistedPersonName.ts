type PersonNameDirection = "to-persisted" | "from-persisted";

const personNameKeys = new Set([
  "firstName",
  "lastName",
  "firstname",
  "lastname",
]);

const isRecord = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const hasPersonNameKey = (record: Record<string, unknown>): boolean =>
  Object.keys(record).some((key) => personNameKeys.has(key));

const isNameOnlyRecord = (record: Record<string, unknown>): boolean => {
  const keys = Object.keys(record);
  return keys.length > 0 && keys.every((key) => personNameKeys.has(key));
};

const isEstablishmentExchange = (record: Record<string, unknown>): boolean =>
  record.sender === "establishment" && hasPersonNameKey(record);

const isCounsellorNamePayload = (record: Record<string, unknown>): boolean =>
  "conventionId" in record &&
  "triggeredBy" in record &&
  !("signatories" in record) &&
  !("convention" in record) &&
  hasPersonNameKey(record);

const shouldRenamePersonNameKeys = (record: Record<string, unknown>): boolean =>
  isNameOnlyRecord(record) ||
  isEstablishmentExchange(record) ||
  isCounsellorNamePayload(record);

const toPersistedNameKey = (key: string): string => {
  if (key === "firstName") return "firstname";
  if (key === "lastName") return "lastname";
  return key;
};

const fromPersistedNameKey = (key: string): string => {
  if (key === "firstname") return "firstName";
  if (key === "lastname") return "lastName";
  return key;
};

const renameKeys = (
  record: Record<string, unknown>,
  renameKey: (key: string) => string,
  mapValue: (value: unknown) => unknown,
): Record<string, unknown> => {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record))
    result[renameKey(key)] = mapValue(value);
  return result;
};

const mapPersonNames = (
  value: unknown,
  direction: PersonNameDirection,
): unknown => {
  if (Array.isArray(value))
    return value.map((item) => mapPersonNames(item, direction));
  if (!isRecord(value)) return value;

  const renameKey =
    direction === "to-persisted" ? toPersistedNameKey : fromPersistedNameKey;
  const mapValue = (child: unknown): unknown =>
    mapPersonNames(child, direction);

  if (shouldRenamePersonNameKeys(value))
    return renameKeys(value, renameKey, mapValue);
  return renameKeys(value, (key) => key, mapValue);
};

export function toPersistedPersonNames<T>(value: T): T;
export function toPersistedPersonNames(value: unknown): unknown {
  return mapPersonNames(value, "to-persisted");
}

export function fromPersistedPersonNames<T>(value: T): T;
export function fromPersistedPersonNames(value: unknown): unknown {
  return mapPersonNames(value, "from-persisted");
}
