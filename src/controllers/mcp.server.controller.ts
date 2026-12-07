import { type NextFunction, type Request, type Response } from "express";
import mcpServerService from "../services/mcp.server.service.ts";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";

class MCPController {

    async init(req: Request, res: Response, next: NextFunction) {
        try {
                const mcpServer = await mcpServerService.createMCPServer();
                const transport = new NodeStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
                res.on('close', () => {
                    transport.close().catch(err => { throw new Error("Error when closing transport ") });
                    //mcpServer.close();
                })
                await mcpServer.connect(transport);
                await transport.handleRequest(req, res, req.body);
        }
        catch (err) {
            next(err);
        }
    }
}

export default new MCPController();