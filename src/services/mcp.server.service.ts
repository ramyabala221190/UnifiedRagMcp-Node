import { McpServer } from "@modelcontextprotocol/server";
import { registerProductTool } from "../tools/product.tool.ts";
import { registerRagTool } from "../tools/rag.tool.ts";

class MCPServerService {

    mcpServer: McpServer | null = null;

    createMCPServer() {
        if (!this.mcpServer) {
            console.log("creating new mcp server");
            this.mcpServer = new McpServer({ name: 'mcp-server', version: '1.0.0' });
            registerProductTool(this.mcpServer);
            registerRagTool(this.mcpServer);
        }
        return this.mcpServer;
    }

}

export default new MCPServerService();