import type { DiscussionId, ExchangeRole } from "../discussion/discussion.dto";
import type { Email } from "../email/email.dto";
import { slugify } from "../utils/string";

type OpaqueEmailParams = {
  discussionId: DiscussionId;
  replyDomain: string;
  recipient: {
    kind: ExchangeRole;
    firstName?: string;
    lastName?: string;
  };
};

const MAX_EMAIL_LOCAL_PART = 64;

export const createOpaqueEmail = ({
  discussionId,
  replyDomain,
  recipient,
}: OpaqueEmailParams): Email => {
  const recipientLetter = recipient.kind === "establishment" ? "e" : "b";
  const firstName = recipient.firstName
    ? slugify(recipient.firstName)
    : undefined;
  const lastName = recipient.lastName ? slugify(recipient.lastName) : undefined;
  const separator = "__";
  const limit =
    MAX_EMAIL_LOCAL_PART -
    `${discussionId}_${recipientLetter}`.length -
    separator.length;
  const fullnameWithSeparator =
    firstName && lastName
      ? makeFullnameWithSeparator(firstName, lastName, separator, limit)
      : "";
  return `${fullnameWithSeparator}${discussionId}_${recipientLetter}@${replyDomain}`;
};

const makeFullnameWithSeparator = (
  firstName: string,
  lastName: string,
  separator: string,
  limit: number,
) => {
  const limitForParts = Math.ceil(limit / 2) - 1;
  const truncatedFirstname = firstName
    .slice(0, limitForParts)
    .replace(/-$/, "");
  const truncatedLastname = lastName.slice(0, limitForParts).replace(/-$/, "");
  const fullname = `${truncatedFirstname}_${truncatedLastname}`;
  return `${fullname}${separator}`;
};
