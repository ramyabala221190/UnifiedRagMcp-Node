import { type Request, type Response, type NextFunction } from 'express';
import geminiService from "../services/gemini.service.ts";
import { type IConversation } from '../models/model.ts';
import mcpClientService from '../services/mcp.client.service.ts';

class ChatController {



  async fetchChatDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const chat_details: IConversation[] = await geminiService.fetchAllConversations();
      res.status(200).json({ chat_details: chat_details });
    }
    catch (err) {
      next(err);
    }
  }

  async respondToMessage(req: Request, res: Response, next: NextFunction) {
    try {

      const message: string | undefined = req.body['message'];
      const conversation_id: string | undefined = req.body['conversation_id'];

      if (!message) {
        res.status(400).json({ message: "Message is required" });
        return;
      }

      // const results = await geminiService.searchChunks(message);
      // prompt = await ragService.prepareRagPrompt(message, results);

      const mcpClientDetails = await mcpClientService.init();
      

      const functionTools= mcpClientDetails.tools.map((tool) => ({
        type: 'function' as const,
        name: tool.name,
        description: tool.description ?? '',
        parameters: tool.inputSchema,
      }));

      const response = await geminiService.generateResponse(mcpClientDetails.mcpClient,functionTools,message, conversation_id);
      res.status(200).json({ reply: response });
    }
    catch (err) {
      console.log(err);
      next(err);
    }


  }

}

export default new ChatController();