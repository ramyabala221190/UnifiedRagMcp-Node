import { McpServer } from "@modelcontextprotocol/server";
import { z } from 'zod';
import geminiService from "../services/gemini.service.ts";


export function registerRagTool(server: McpServer) {
    server.registerTool(
        "useRagSearch",
        {
            title: "Using RAG to answer user query",
            description: "Retrieves information from uploaded documents and internal knowledge base chunks. Use for company/domain docs, guides, and reference notes.",
            inputSchema: {
                userMessage: z.string() // zod is used for validation. 
            },
            outputSchema: {
                result: z.string()
            }
        },
        async (message) => {
            console.log("async function handler");
            try {
                console.log(message);
            const embeddings = await geminiService.searchChunks(message.userMessage);
               const prompt:string= embeddings.length == 0 ? "No relevant documents found in the knowledge base." : embeddings.map((x) => x.text).join(`\n`);
                return {
                    content: [{ type: 'text', text: prompt }],
                    structuredContent: { result: prompt }
                }
            }
            catch (err: any) {
               throw new err instanceof Error ? err : new Error(String(err))
            }


        }
    )

}