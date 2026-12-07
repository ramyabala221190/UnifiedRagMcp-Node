import express, { type NextFunction,type Request, type Response } from 'express';
import cors from 'cors';
import chatRouter from './routes/chat.router.ts';
import { connectToDb } from './services/db.connection.service.ts';
import mcpRouter from './routes/mcp.router.ts';
import mcpClientService from './services/mcp.client.service.ts';
import mcpServerService from './services/mcp.server.service.ts';

const app=express();

app.use(cors());

app.use(express.json());

app.use('/api',chatRouter);
app.use('/mcp',mcpRouter);

app.use((err:Error,req:Request,res:Response,next:NextFunction)=>{
    console.log(err);
    res.status(500).json({message:err})
})

connectToDb();

//Create singleton McpServer and register tools once before listening
mcpServerService.createMCPServer();

app.listen(process.env.PORT,async()=>{
    console.log(`listening on port ${process.env.PORT}`);
    try{
       await mcpClientService.init(); // this must be initialised only after MCP server is created and up
    }
    catch(err){
      throw err instanceof Error ? err : new Error(String(err));
    }
})

