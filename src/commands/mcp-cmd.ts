import { Command } from "commander";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { startMcpServer } from "../mcp/server.js";
import { registerTools } from "../mcp/tools.js";
import { output } from "../output/format.js";
import { cliError } from "../output/cli-error.js";

interface ToolInfo {
  name: string;
  description: string;
}

/**
 * 등록된 tool 목록을 실제 서버에 물어본다.
 * 하드코딩한 목록은 tools.ts가 늘어날 때마다 어긋나므로, 인메모리로 서버를
 * 띄우고 클라이언트를 붙여 MCP 클라이언트가 실제로 보게 될 목록을 그대로 가져온다.
 */
async function listRegisteredTools(): Promise<ToolInfo[]> {
  const server = new McpServer({ name: "nworks", version: "1.0.0" });
  registerTools(server);

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "nworks-list-tools", version: "1.0.0" });

  try {
    await Promise.all([
      client.connect(clientTransport),
      server.connect(serverTransport),
    ]);

    const { tools } = await client.listTools();
    return tools.map((t) => ({ name: t.name, description: t.description ?? "" }));
  } finally {
    await client.close();
    await server.close();
  }
}

/** 표 출력용 한 줄 요약 — 설명은 여러 줄인 경우가 많아 첫 줄만 쓴다. */
function summarize(description: string): string {
  const firstLine = description.split("\n")[0]?.trim() ?? "";
  return firstLine.length > 80 ? `${firstLine.slice(0, 79)}…` : firstLine;
}

export const mcpCommand = new Command("mcp")
  .description("Start MCP server (stdio transport)")
  .option("--list-tools", "List available MCP tools")
  .option("--json", "JSON output")
  .action(async (_opts, cmd: Command) => {
    const opts = cmd.optsWithGlobals();

    if (opts.listTools) {
      try {
        const tools = await listRegisteredTools();
        output(
          opts.json
            ? { tools, count: tools.length }
            : tools.map((t) => ({
                tool: t.name,
                description: summarize(t.description),
              })),
          opts
        );
      } catch (err) {
        cliError(err, opts, "mcp");
      }
      return;
    }

    await startMcpServer();
  });
