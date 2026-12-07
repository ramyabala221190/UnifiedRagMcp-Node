import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

class MCPClientService {

  private static instance: MCPClientService;
  private mcpClient!: Client;
  private clientInitialised:boolean=false;

  constructor() {
    this.mcpClient = new Client({
      name: 'mcp-client',
      version: '1.0.0',
    })
  }

  static getInstance() {
    if (!this.instance) {
      this.instance = new MCPClientService();
    }
    return this.instance;
  }

  // this will be called in the chat controller
  async init() {
    if(!this.clientInitialised){
    console.log("initialising mcp client");
    const mcpServerUrl: string | undefined = `http://${process.env.MCP_SERVER_URL}:${process.env.PORT}/mcp`;
    const transport = new StreamableHTTPClientTransport(new URL(mcpServerUrl));
    await this.mcpClient.connect(transport);
    this.clientInitialised=true;
    }
    const {tools} = await this.mcpClient.listTools();
    return {mcpClient: this.mcpClient, tools:tools};
  }

}

export default MCPClientService.getInstance();