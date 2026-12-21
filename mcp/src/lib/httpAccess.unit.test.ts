import { resolveListenConfig } from "./httpAccess";

describe("resolveListenConfig", () => {
  it("keeps loopback defaults for local use", () => {
    expect(resolveListenConfig({})).toEqual({
      host: "127.0.0.1",
      port: 3100,
      isLoopback: true,
      allowedHostnames: ["localhost", "127.0.0.1", "[::1]"],
    });
  });

  it("binds publicly in production when hosts are set", () => {
    expect(
      resolveListenConfig({
        NODE_ENV: "production",
        PORT: "8080",
        MCP_ALLOWED_HOSTS:
          "if-prod-mcp.osc-secnum-fr1.scalingo.io, mcp.example.fr",
      }),
    ).toEqual({
      host: "0.0.0.0",
      port: 8080,
      isLoopback: false,
      allowedHostnames: [
        "if-prod-mcp.osc-secnum-fr1.scalingo.io",
        "mcp.example.fr",
      ],
    });
  });

  it("refuses a public bind without MCP_ALLOWED_HOSTS", () => {
    expect(() =>
      resolveListenConfig({
        HOST: "0.0.0.0",
      }),
    ).toThrow("MCP_ALLOWED_HOSTS");
  });
});
