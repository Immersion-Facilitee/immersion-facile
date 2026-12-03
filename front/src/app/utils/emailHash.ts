import type { Email, EmailHash } from "shared";
import SparkMD5 from "spark-md5";

export const isEmailMatchingEmailHash = ({
  email,
  emailHash,
}: {
  email: Email;
  emailHash: EmailHash;
}): boolean => SparkMD5.hash(email) === emailHash;
