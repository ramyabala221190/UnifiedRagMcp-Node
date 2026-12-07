import express from 'express';
import mcpServerController from '../controllers/mcp.server.controller.ts';

const mcpRouter=express.Router();
mcpRouter.post('/',mcpServerController.init);

export default mcpRouter;