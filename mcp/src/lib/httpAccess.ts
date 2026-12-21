const LOOPBACK_BIND_HOSTS = new Set(["127.0.0.1", "::1", "localhost"]);

const LOCALHOST_HOSTNAMES = ["localhost", "127.0.0.1", "[::1]"];

export type ListenConfig = {
  host: string;
  port: number;
  isLoopback: boolean;
  allowedHostnames: string[];
};

const splitAllowedHosts = (value: string | undefined): string[] =>
  (value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

const readOptionalEnv = (
  env: NodeJS.ProcessEnv,
  name: string,
): string | undefined => {
  const value = env[name]?.trim();
  return value ? value : undefined;
};

export const resolveListenConfig = (env: NodeJS.ProcessEnv): ListenConfig => {
  const host =
    readOptionalEnv(env, "HOST") ??
    (env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
  const port = Number(env.PORT ?? 3100);
  const isLoopback = LOOPBACK_BIND_HOSTS.has(host);
  const configuredHosts = splitAllowedHosts(env.MCP_ALLOWED_HOSTS);

  if (!isLoopback && configuredHosts.length === 0) {
    throw new Error(
      `MCP server refuses to bind to non-loopback HOST=${host} without MCP_ALLOWED_HOSTS.`,
    );
  }

  return {
    host,
    port,
    isLoopback,
    allowedHostnames: isLoopback ? LOCALHOST_HOSTNAMES : configuredHosts,
  };
};
